// ── Crawl the USIU-Africa website into the chatbot's knowledge base.
//
//   pnpm db:crawl                                   crawl https://www.usiu.ac.ke (150 pages)
//   pnpm db:crawl https://www.usiu.ac.ke/admissions start from one section only
//   pnpm db:crawl -- --max 400                      keep up to 400 pages
//   pnpm db:crawl -- --dry-run                      show what would be imported, save nothing
//   pnpm db:crawl -- --replace                      first delete FAQs previously crawled from this site
//
// Entries are saved with source = the page address, and every answer ends with a "Source:" line,
// so students can open the original page. Run it again any time to refresh the answers.
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./connection";
import { FAQ } from "./model";
import { detectCategory, tokenize } from "./search";
import { entriesFromText } from "../server/knowledgeImport.js";
import { crawlSite } from "../server/siteCrawler.js";

const args = process.argv.slice(2).filter((a) => a !== "--");
const flag = (name: string) => args.includes(name);
const opt = (name: string, fallback: number) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? Number(args[i + 1]) || fallback : fallback;
};
const startUrl = args.find((a) => /^https?:\/\//i.test(a)) ?? process.env.SITE_URL ?? "https://www.usiu.ac.ke";
const maxPages = opt("--max", 150);
const dryRun = flag("--dry-run");
const replace = flag("--replace");

const MAX_ENTRIES_PER_PAGE = 40;
const MIN_ANSWER_CHARS = 60;

async function main() {
  console.log(`Crawling ${startUrl} (up to ${maxPages} pages${dryRun ? ", dry run" : ""})...`);
  const pages = await crawlSite([startUrl], {
    maxPages,
    onRobots: (r) => {
      if (r.rules.length === 0) return console.log("  robots.txt: no restrictions for this crawler.");
      console.log(`  robots.txt rules that apply (${r.rules.length}):`);
      r.rules.slice(0, 12).forEach((x) => console.log(`    ${x.allow ? "Allow" : "Disallow"}: ${x.pattern}`));
    },
    onPage: (p, n) => console.log(`  [${n}] ${p.title.slice(0, 70)}  ${p.url}`),
    onSkip: (u, why) => console.log(`  skipped ${u}  (${why})`),
  });
  if (pages.length === 0) {
    console.error("No pages could be read. Check the address and your internet connection.");
    process.exit(1);
  }

  const host = new URL(pages[0].url).hostname.replace(/^www\./, "");
  const docs: { categoryId: string; question: string; answer: string; keywords: string[]; source: string }[] = [];
  const seenQuestions = new Set<string>();
  for (const page of pages) {
    const pathWords = new URL(page.url).pathname.split(/[/_-]+/).filter(Boolean).join(" ");
    const category = detectCategory(tokenize(`${page.title} ${pathWords} ${page.text.slice(0, 800)}`)) ?? "campus";
    for (const e of entriesFromText(page.text, page.title).slice(0, MAX_ENTRIES_PER_PAGE)) {
      if (e.answer.length < MIN_ANSWER_CHARS) continue;
      const key = `${category}|${e.question.toLowerCase()}|${page.url}`;
      if (seenQuestions.has(key)) continue;
      seenQuestions.add(key);
      docs.push({
        categoryId: e.categoryId ?? category,
        question: e.question.slice(0, 300),
        answer: `${e.answer}\n\n_Source: ${page.url}_`,
        keywords: Array.from(new Set([...e.keywords, ...tokenize(`${page.title} ${pathWords}`)])).slice(0, 14),
        source: page.url,
      });
    }
  }
  console.log(`\nRead ${pages.length} pages, built ${docs.length} answers.`);

  if (dryRun) {
    docs.slice(0, 15).forEach((d) => console.log(`  [${d.categoryId}] ${d.question}`));
    console.log("\nDry run: nothing was saved.");
    return;
  }

  await connectDB();
  if (replace) {
    const del = await FAQ.deleteMany({ source: { $regex: `^https?://(www\\.)?${host.replace(/\./g, "\\.")}` } });
    console.log(`Removed ${del.deletedCount} earlier crawled answers.`);
  }
  let created = 0, skipped = 0;
  for (const d of docs) {
    const exists = await FAQ.findOne({ source: d.source, question: d.question }).lean();
    if (exists) { skipped++; continue; }
    await FAQ.create({ ...d, isActive: true });
    created++;
  }
  console.log(`Saved ${created} new answers (${skipped} already existed).`);
}

main()
  .catch((err) => {
    console.error("Crawl failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
    process.exit(process.exitCode ?? 0);
  });
