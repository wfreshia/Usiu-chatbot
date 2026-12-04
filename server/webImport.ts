// ── Website import: an admin pastes a link (web page or PDF) and the page is fetched,
// cleaned to plain text and split into FAQ entries by the same code used for file uploads.
import dns from "dns/promises";
import net from "net";
import { entriesFromText, extractText, ImportError, type ImportedEntry } from "./knowledgeImport.js";

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 3;
const MAX_WEB_ENTRIES = 80;
const MAX_PDF_ENTRIES = 200;

// ── Safety: never let the server be pointed at internal addresses ────────────

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 || a === 127 || a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  const v6 = ip.toLowerCase();
  return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6.startsWith("::ffff:127.") || v6.startsWith("::ffff:10.") || v6.startsWith("::ffff:192.168.");
}

async function assertPublicUrl(raw: string, allowPrivate = false): Promise<URL> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new ImportError("That is not a valid link. It must start with http:// or https://", 400); }
  if (!["http:", "https:"].includes(url.protocol)) throw new ImportError("Only http and https links are allowed.", 400);

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!allowPrivate && (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal"))) {
    throw new ImportError("Links to this computer or an internal network are not allowed.", 400);
  }
  const addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  if (addresses.length === 0) throw new ImportError("Could not find that website. Check the link and your internet connection.");
  if (!allowPrivate && addresses.some((a) => isPrivateIp(a.address))) {
    throw new ImportError("Links to this computer or an internal network are not allowed.", 400);
  }
  return url;
}

// ── HTML → text ──────────────────────────────────────────────────────────────

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", bull: "•", copy: "©",
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

export function htmlToText(html: string): { title: string; text: string } {
  const title = decodeEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim());

  let body = html.replace(/<!--[\s\S]*?-->/g, "");
  body = body.replace(/<(script|style|noscript|svg|nav|footer|aside|form|iframe|button|select)\b[\s\S]*?<\/\1>/gi, " ");
  // Prefer the main content area when the page marks one.
  const main = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ?? body.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (main) body = main[1];

  body = body
    .replace(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi, (_, h) => `\n\n## ${h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}\n\n`)
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<\/(p|div|section|tr|ul|ol|table|h[5-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(td|th)>/gi, " — ")
    .replace(/<[^>]+>/g, " ");

  const lines = decodeEntities(body)
    .split("\n")
    .map((l) => l.replace(/[ \t\u00a0]+/g, " ").replace(/( — )+$/, "").trim());
  const text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title, text };
}

// ── Fetch ────────────────────────────────────────────────────────────────────

async function download(startUrl: string): Promise<{ buffer: Buffer; contentType: string; finalUrl: string }> {
  let url = await assertPublicUrl(startUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "USIU-Chatbot-Importer/1.0 (student project)", Accept: "text/html,application/pdf,text/plain" },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        url = await assertPublicUrl(new URL(res.headers.get("location")!, url).toString());
        continue;
      }
      if (!res.ok) throw new ImportError(`The website answered with an error (HTTP ${res.status}). Check the link opens in your browser.`);
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > MAX_BYTES) throw new ImportError("That page is too large (maximum 8 MB).");
      return { buffer, contentType: res.headers.get("content-type") ?? "", finalUrl: url.toString() };
    } catch (err: any) {
      if (err instanceof ImportError) throw err;
      if (err?.name === "AbortError") throw new ImportError("The website took too long to respond. Try again.");
      throw new ImportError("Could not reach that website. Check the link and your internet connection.");
    } finally {
      clearTimeout(timer);
    }
  }
  throw new ImportError("Too many redirects.");
}

/** Links on the page that stay on the same website (used when crawling). */
export function extractLinks(html: string, baseUrl: string): string[] {
  let base: URL;
  try { base = new URL(baseUrl); } catch { return []; }
  const host = base.hostname.replace(/^www\./, "");
  const skipExt = /\.(jpe?g|png|gif|svg|webp|ico|css|js|zip|rar|docx?|xlsx?|pptx?|mp[34]|avi|mov)(\?|$)/i;
  const skipPath = /(login|logout|wp-admin|wp-login|cart|checkout|\/feed|replytocom|\/tag\/|\/author\/|mailto:|tel:|javascript:)/i;
  const found = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)) {
    try {
      const u = new URL(m[1].trim(), base);
      if (!["http:", "https:"].includes(u.protocol)) continue;
      if (u.hostname.replace(/^www\./, "") !== host) continue;
      u.hash = "";
      const href = u.toString().replace(/\/$/, "");
      if (skipExt.test(href) || skipPath.test(href)) continue;
      found.add(href);
    } catch { /* ignore bad links */ }
  }
  return Array.from(found);
}

interface LoadedPage { entries: ImportedEntry[]; source: string; links: string[] }

async function loadPage(rawUrl: string): Promise<LoadedPage> {
  const { buffer, contentType, finalUrl } = await download(rawUrl.trim());
  const isPdf = /pdf/i.test(contentType) || /\.pdf($|\?)/i.test(finalUrl);

  let text: string;
  let title = new URL(finalUrl).hostname;
  let links: string[] = [];
  if (isPdf) {
    text = await extractText("page.pdf", buffer);
    title = decodeURIComponent(finalUrl.split("/").pop()?.split("?")[0] ?? title);
  } else {
    const html = buffer.toString("utf8");
    const page = htmlToText(html);
    text = page.text;
    if (page.title) title = page.title;
    links = extractLinks(html, finalUrl);
  }
  if (text.trim().length < 40) {
    throw new ImportError("No readable text was found on that page. Some sites build their content with JavaScript; try a PDF link or upload a file instead.");
  }
  const entries = entriesFromText(text, title)
    .slice(0, isPdf ? MAX_PDF_ENTRIES : MAX_WEB_ENTRIES)
    .map((e) => ({ ...e, source: finalUrl }));
  return { entries, source: finalUrl, links };
}

export interface CrawlResult {
  entries: ImportedEntry[];
  pages: number;
  failed: { url: string; reason: string }[];
}

/**
 * Imports one or more links. With crawl on, the links found on the first pages (same website only)
 * are imported too, up to maxPages pages, a total entry cap, and a time limit.
 */
export async function buildEntriesFromUrls(
  urls: string[],
  opts: { crawl?: boolean; maxPages?: number; maxEntries?: number; deadlineMs?: number } = {}
): Promise<CrawlResult> {
  const maxPages = opts.crawl ? Math.min(opts.maxPages ?? 20, 40) : urls.length;
  const maxEntries = opts.maxEntries ?? 400;
  const deadline = Date.now() + (opts.deadlineMs ?? 90_000);

  const queue: { url: string; depth: number }[] = urls.map((url) => ({ url, depth: 0 }));
  const seen = new Set<string>();
  const entries: ImportedEntry[] = [];
  const failed: CrawlResult["failed"] = [];
  let pages = 0;

  while (queue.length > 0 && pages < maxPages && entries.length < maxEntries && Date.now() < deadline) {
    const { url, depth } = queue.shift()!;
    const key = url.replace(/\/$/, "").replace(/#.*$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      const page = await loadPage(url);
      pages++;
      entries.push(...page.entries);
      if (opts.crawl && depth === 0) {
        for (const link of page.links.slice(0, 80)) if (!seen.has(link)) queue.push({ url: link, depth: 1 });
      }
    } catch (err) {
      // A bad single link is reported as the error; a bad crawled link is just skipped.
      if (depth === 0 && urls.length === 1 && !opts.crawl) throw err;
      failed.push({ url, reason: err instanceof Error ? err.message : String(err) });
    }
  }

  if (entries.length === 0) {
    throw new ImportError(failed[0]?.reason ?? "No question/answer content could be built from those links.");
  }
  return { entries: entries.slice(0, maxEntries), pages, failed };
}

export interface FetchedPage {
  url: string;
  title: string;
  text: string;
  links: string[];
  isPdf: boolean;
}

export async function fetchPage(rawUrl: string, allowPrivate = false): Promise<FetchedPage> {
  let url = await assertPublicUrl(rawUrl, allowPrivate);
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "User-Agent": "USIU-Chatbot-Importer/1.0 (student project)",
      Accept: "text/html,application/pdf,text/plain",
    },
  });
  if (!response.ok) throw new ImportError(`The website answered with an HTTP ${response.status} error.`, 502);

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_BYTES) throw new ImportError("That page is too large (maximum 8 MB).");

  const finalUrl = response.url || url.toString();
  const contentType = response.headers.get("content-type") ?? "";
  const isPdf = /pdf/i.test(contentType) || /\.pdf($|\?)/i.test(finalUrl);

  if (isPdf) {
    return {
      url: finalUrl,
      title: decodeURIComponent(finalUrl.split("/").pop()?.split("?")[0] ?? "PDF"),
      text: await extractText("page.pdf", buffer),
      links: [],
      isPdf: true,
    };
  }

  const html = buffer.toString("utf8");
  const page = htmlToText(html);
  return {
    url: finalUrl,
    title: page.title || new URL(finalUrl).hostname,
    text: page.text,
    links: extractLinks(html, finalUrl),
    isPdf: false,
  };
}
