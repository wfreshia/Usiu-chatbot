// ── Site crawler: walks a website (same host only) and returns the readable text of each page.
// Used by db/crawlSite.ts to load the whole USIU-Africa website into the chatbot's knowledge base.
import { fetchPage, type FetchedPage } from "./webImport.js";

export interface CrawlOptions {
  maxPages?: number; // total pages to keep (default 150)
  maxPdfs?: number; // PDFs are slower to read; keep at most this many (default 20)
  delayMs?: number; // pause between requests, to be polite to the website (default 400)
  minTextLength?: number; // skip pages with almost no text (default 200)
  allowPrivate?: boolean; // tests only
  onPage?: (page: FetchedPage, count: number) => void;
  onSkip?: (url: string, reason: string) => void;
  onRobots?: (robots: Robots) => void; // called once with the rules that apply to this crawler
}

const SKIP_EXT = /\.(jpe?g|png|gif|webp|svg|ico|css|js|json|xml|zip|rar|7z|mp3|mp4|avi|mov|docx?|xlsx?|pptx?|woff2?|ttf)(\?.*)?$/i;
// Pages that are lists of news/events/people or login screens rarely hold lasting answers.
const SKIP_PATH = /\/(wp-admin|wp-login|login|logout|cart|checkout|tag|author|feed|search)(\/|$)|[?&](s|replytocom|share|print)=/i;

export function normalizeUrl(raw: string): string {
  const u = new URL(raw);
  u.hash = "";
  // Drop tracking parameters but keep real ones such as ?id=12.
  for (const k of Array.from(u.searchParams.keys())) if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
  let s = u.toString();
  if (s.endsWith("/") && u.pathname !== "/") s = s.slice(0, -1);
  return s;
}

// ── robots.txt ───────────────────────────────────────────────────────────────

export interface RobotsRule { allow: boolean; pattern: string }
export interface Robots { rules: RobotsRule[]; crawlDelay: number | null }

const BOT_NAME = "usiu-chatbot-importer";

/**
 * Reads robots.txt the way search engines do: rules apply to the group that names this crawler,
 * otherwise to the "*" group; Allow and Disallow both count; the longest matching pattern wins.
 */
export function parseRobots(txt: string): Robots {
  type Group = { agents: string[]; rules: RobotsRule[]; delay: number | null };
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [], delay: null }; groups.push(current); }
      current.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "disallow") { if (val) current.rules.push({ allow: false, pattern: val }); }
    else if (key === "allow") { if (val) current.rules.push({ allow: true, pattern: val }); }
    else if (key === "crawl-delay") { const d = Number(val); if (Number.isFinite(d)) current.delay = d; }
  }
  const named = groups.filter((g) => g.agents.some((a) => a !== "*" && BOT_NAME.includes(a)));
  const chosen = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  return {
    rules: chosen.flatMap((g) => g.rules),
    crawlDelay: chosen.map((g) => g.delay).find((d) => d !== null) ?? null,
  };
}

function patternToRegExp(pattern: string): RegExp {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp("^" + body + (anchored ? "$" : ""));
}

/** Is this path allowed? Also returns the rule that decided, so it can be shown to the user. */
export function robotsDecision(robots: Robots, pathAndQuery: string): { allowed: boolean; rule?: string } {
  let best: RobotsRule | null = null;
  for (const r of robots.rules) {
    if (!patternToRegExp(r.pattern).test(pathAndQuery)) continue;
    if (!best || r.pattern.length > best.pattern.length || (r.pattern.length === best.pattern.length && r.allow)) best = r;
  }
  if (!best) return { allowed: true };
  return { allowed: best.allow, rule: `${best.allow ? "Allow" : "Disallow"}: ${best.pattern}` };
}

const sameSite = (host: string, base: string) => host === base || host === `www.${base}` || `www.${host}` === base;

export async function crawlSite(startUrls: string[], opts: CrawlOptions = {}): Promise<FetchedPage[]> {
  const { maxPages = 150, maxPdfs = 20, delayMs = 400, minTextLength = 200, allowPrivate = false } = opts;
  const starts = startUrls.map(normalizeUrl);
  const host = new URL(starts[0]).hostname.toLowerCase();

  let robots: Robots = { rules: [], crawlDelay: null };
  try {
    const fetched = await fetchPage(new URL("/robots.txt", starts[0]).toString(), allowPrivate);
    robots = parseRobots(fetched.text);
  } catch { /* no robots.txt: nothing is disallowed */ }
  opts.onRobots?.(robots);
  // Be at least as polite as the site asks (capped, so a huge Crawl-delay cannot freeze the run).
  const pause = Math.max(delayMs, Math.min((robots.crawlDelay ?? 0) * 1000, 10_000));

  const queue = [...starts];
  const seen = new Set(queue);
  const pages: FetchedPage[] = [];
  let pdfs = 0, fetched = 0;

  while (queue.length && pages.length < maxPages && fetched < maxPages * 3) {
    const url = queue.shift()!;
    const parsed = new URL(url);
    const isPdfUrl = /\.pdf($|\?)/i.test(url);
    if (isPdfUrl && pdfs >= maxPdfs) { opts.onSkip?.(url, "PDF limit reached"); continue; }
    const decision = robotsDecision(robots, parsed.pathname + parsed.search);
    if (!decision.allowed) { opts.onSkip?.(url, `blocked by robots.txt (${decision.rule})`); continue; }

    if (fetched > 0 && pause) await new Promise((r) => setTimeout(r, pause));
    fetched++;
    let page: FetchedPage;
    try {
      page = await fetchPage(url, allowPrivate);
    } catch (err: any) {
      opts.onSkip?.(url, err?.message ?? "could not be fetched");
      continue;
    }

    for (const link of page.links) {
      let norm: string;
      try { norm = normalizeUrl(link); } catch { continue; }
      const u = new URL(norm);
      if (!sameSite(u.hostname.toLowerCase(), host) || seen.has(norm)) continue;
      if (SKIP_EXT.test(u.pathname) || SKIP_PATH.test(norm)) continue;
      seen.add(norm);
      queue.push(norm);
    }

    if (page.text.trim().length < minTextLength) { opts.onSkip?.(url, "almost no text"); continue; }
    if (page.isPdf) pdfs++;
    pages.push(page);
    opts.onPage?.(page, pages.length);
  }
  return pages;
}
