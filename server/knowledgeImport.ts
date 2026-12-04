// ── Knowledge import: turns an uploaded file into FAQ entries.
// Supported: .csv / .json (structured Q&A), .txt / .md (text), .docx and .pdf (text is extracted first).
// .docx needs the "mammoth" package and .pdf needs "pdf-parse@1.1.1" (see README); the rest needs nothing extra.
import { tokenize } from "../db/search.js";

export interface ImportedEntry {
  question: string;
  answer: string;
  keywords: string[];
  categoryId?: string;
  source?: string; // where the entry came from (file name or link)
}

export class ImportError extends Error {
  constructor(message: string, public status = 422) {
    super(message);
  }
}

const MAX_ANSWER_CHARS = 1500;
const MAX_ENTRIES = 200;

// ── 1. Text extraction ───────────────────────────────────────────────────────

export async function extractText(fileName: string, buffer: Buffer): Promise<string> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";

  if (["txt", "md", "csv", "json"].includes(ext)) return buffer.toString("utf8").replace(/^\uFEFF/, "");

  if (ext === "docx") {
    try {
      const mammoth: any = await import("mammoth");
      const result = await (mammoth.default ?? mammoth).extractRawText({ buffer });
      return result.value as string;
    } catch (err: any) {
      if (err?.code === "ERR_MODULE_NOT_FOUND" || /Cannot find (module|package)/i.test(String(err?.message))) {
        throw new ImportError("Word files need an extra package. Stop the server, run:  pnpm add mammoth  then start again.");
      }
      throw new ImportError("Could not read this Word file. Make sure it is a .docx (not .doc) and not password protected.");
    }
  }

  if (ext === "pdf") {
    try {
      // Import the library file directly: the package index runs a debug test when imported from ESM.
      const mod: any = await import("pdf-parse/lib/pdf-parse.js");
      const parse = mod.default ?? mod;
      const result = await parse(buffer);
      return result.text as string;
    } catch (err: any) {
      if (err?.code === "ERR_MODULE_NOT_FOUND" || /Cannot find (module|package)/i.test(String(err?.message))) {
        throw new ImportError("PDF files need an extra package. Stop the server, run:  pnpm add pdf-parse@1.1.1  then start again.");
      }
      throw new ImportError("Could not read this PDF. Scanned (image-only) PDFs have no text to extract; use a text-based PDF.");
    }
  }

  throw new ImportError(`Unsupported file type ".${ext}". Upload a .pdf, .docx, .txt, .md, .csv or .json file.`, 415);
}

// ── 2. Structured formats ────────────────────────────────────────────────────

/** Small RFC-4180 style CSV parser (quotes, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

function splitKeywords(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((k) => String(k).trim().toLowerCase()).filter(Boolean);
  return String(value ?? "").split(/[;,|]/).map((k) => k.trim().toLowerCase()).filter(Boolean);
}

export function entriesFromCsv(text: string): ImportedEntry[] {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new ImportError("The CSV needs a header row and at least one data row.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const qi = col("question", "q"), ai = col("answer", "a"), ki = col("keywords", "keyword", "tags"), ci = col("category", "categoryid");
  if (qi < 0 || ai < 0) throw new ImportError('The CSV must have "question" and "answer" columns (optional: "category", "keywords").');

  return rows.slice(1).map((r) => ({
    question: (r[qi] ?? "").trim(),
    answer: (r[ai] ?? "").trim(),
    keywords: ki >= 0 ? splitKeywords(r[ki]) : [],
    categoryId: ci >= 0 ? (r[ci] ?? "").trim().toLowerCase() || undefined : undefined,
  })).filter((e) => e.question && e.answer);
}

export function entriesFromJson(text: string): ImportedEntry[] {
  let data: any;
  try { data = JSON.parse(text); } catch { throw new ImportError("This file is not valid JSON."); }
  const list: any[] = Array.isArray(data) ? data : Array.isArray(data?.faqs) ? data.faqs : [];
  if (list.length === 0) throw new ImportError('JSON must be a list of {"question", "answer"} objects (or {"faqs": [...]}).');
  return list.map((x) => ({
    question: String(x?.question ?? "").trim(),
    answer: String(x?.answer ?? "").trim(),
    keywords: splitKeywords(x?.keywords),
    categoryId: String(x?.categoryId ?? x?.category ?? "").trim().toLowerCase() || undefined,
  })).filter((e) => e.question && e.answer);
}

// ── 3. Free text → FAQ entries ───────────────────────────────────────────────

function topKeywords(text: string, extra = "", max = 10): string[] {
  const counts = new Map<string, number>();
  for (const w of tokenize(text)) if (w.length >= 4) counts.set(w, (counts.get(w) ?? 0) + 1);
  const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).map(([w]) => w);
  return Array.from(new Set([...tokenize(extra), ...ranked])).slice(0, max);
}

function cleanLines(lines: string[]): string {
  return lines
    .map((l) => l.replace(/^\s*[-*•●▪]\s+/, "• ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Cuts long text into pieces of at most MAX_ANSWER_CHARS, preferring paragraph then sentence boundaries. */
function chunkText(text: string): string[] {
  if (text.length <= MAX_ANSWER_CHARS) return [text];
  const chunks: string[] = [];
  let current = "";
  const push = () => { if (current.trim()) chunks.push(current.trim()); current = ""; };
  const pieces = text.split(/\n\s*\n/).flatMap((p) =>
    p.length <= MAX_ANSWER_CHARS ? [p] : p.split(/(?<=[.!?])\s+/));
  for (const piece of pieces) {
    if ((current + "\n\n" + piece).length > MAX_ANSWER_CHARS) push();
    current += (current ? "\n\n" : "") + piece;
  }
  push();
  return chunks;
}

const looksLikeHeading = (line: string): boolean => {
  const t = line.trim();
  if (t.length < 3 || t.length > 90) return false;
  if (/^[-*•●▪]\s/.test(t)) return false;
  if (/^#{1,6}\s+\S/.test(t)) return true;
  if (/[.,;]$/.test(t)) return false;
  const words = t.replace(/:$/, "").split(/\s+/);
  if (words.length > 12) return false;
  const letters = t.replace(/[^A-Za-z]/g, "");
  const allCaps = letters.length > 2 && letters === letters.toUpperCase();
  const startsUpper = /^[("'“‘]*[A-Z0-9]/.test(t);
  const titleCase = words.filter((w) => /^[("'“‘]*[A-Z0-9]/.test(w) || ["of", "and", "for", "to", "the", "in", "on", "a"].includes(w.toLowerCase())).length === words.length;
  // Short sentence-case lines such as "How to apply" or "Required documents" are headings too.
  const shortLine = startsUpper && words.length <= 8 && t.length <= 60;
  return allCaps || titleCase || shortLine || t.endsWith("?") || /^\d+(\.\d+)*[.)]?\s+[A-Z]/.test(t);
};

const stripHeadingMarks = (h: string) =>
  h.replace(/^#{1,6}\s+/, "").replace(/^\d+(\.\d+)*[.)]?\s+/, "").replace(/:$/, "").trim();

function questionFromHeading(heading: string): string {
  const h = stripHeadingMarks(heading);
  if (h.endsWith("?")) return h;
  if (/^(how|what|when|where|why|who|which|can|is|are|do|does|will|should)\b/i.test(h)) return `${h}?`;
  return `What do I need to know about ${h}?`;
}

function prettyTitle(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
}

export function entriesFromText(text: string, fileName: string): ImportedEntry[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");

  // (a0) FAQ tables / numbered questions: "1 — How do I apply? — You can apply online..." (answer may be on the next lines)
  const numberedQ = /^\s*\d{1,3}\s*(?:—|\||\.|\))\s*(.+?\?)\s*(?:—|\|)?\s*(.*)$/;
  if (lines.filter((l) => numberedQ.test(l)).length >= 2) {
    const out: ImportedEntry[] = [];
    let q = "", a: string[] = [];
    const flush = () => {
      const answer = cleanLines(a).replace(/(\s*[—|]\s*)+$/g, "").trim();
      if (q && answer.length > 10) out.push({ question: q, answer, keywords: topKeywords(q + " " + answer, q) });
      q = ""; a = [];
    };
    for (const line of lines) {
      const m = line.match(numberedQ);
      if (m) { flush(); q = m[1].trim(); if (m[2].trim()) a.push(m[2].trim()); }
      else if (q) a.push(line.replace(/^\s*[—|]\s*/, ""));
    }
    flush();
    if (out.length >= 2) return out;
  }

  // (a) Explicit "Q: ... A: ..." pairs
  if (lines.some((l) => /^\s*(Q|Question)\s*[:.)-]\s*\S/i.test(l)) && lines.some((l) => /^\s*(A|Answer)\s*[:.)-]\s*\S/i.test(l))) {
    const out: ImportedEntry[] = [];
    let q = "", a: string[] = [], inAnswer = false;
    const flush = () => {
      if (q && a.join("").trim()) out.push({ question: q, answer: cleanLines(a), keywords: topKeywords(q + " " + a.join(" "), q) });
      q = ""; a = []; inAnswer = false;
    };
    for (const line of lines) {
      const qm = line.match(/^\s*(?:Q|Question)\s*[:.)-]\s*(.+)$/i);
      const am = line.match(/^\s*(?:A|Answer)\s*[:.)-]\s*(.*)$/i);
      if (qm) { flush(); q = qm[1].trim(); }
      else if (am && q) { inAnswer = true; a.push(am[1]); }
      else if (inAnswer) a.push(line);
      else if (q) q += " " + line.trim();
    }
    flush();
    if (out.length) return out;
  }

  // (b) Heading-based sections
  const sections: { heading: string; body: string[] }[] = [];
  let current: { heading: string; body: string[] } | null = null;
  const preamble: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const prevBlank = i === 0 || lines[i - 1].trim() === "";
    const next = lines.slice(i + 1).find((l) => l.trim() !== "");
    const nextText = (next ?? "").trim();
    const heading =
      /^#{1,6}\s+\S/.test(line) ||
      (line.trim() !== "" && prevBlank && looksLikeHeading(line) && nextText !== "" &&
        (nextText.length >= 15 || /^[-*•●▪]\s/.test(nextText)));
    if (heading) { current = { heading: line.trim(), body: [] }; sections.push(current); }
    else if (current) current.body.push(line);
    else preamble.push(line);
  }
  const usable = sections.filter((s) => s.body.join("").trim().length > 20);
  if (usable.length >= 2) {
    const out: ImportedEntry[] = [];
    for (const s of usable) {
      const body = cleanLines(s.body);
      const parts = chunkText(body);
      parts.forEach((part, i) => {
        const q = questionFromHeading(s.heading);
        out.push({
          question: parts.length > 1 ? `${q} (part ${i + 1})` : q,
          answer: part,
          keywords: topKeywords(part, stripHeadingMarks(s.heading)),
        });
      });
    }
    return out;
  }

  // (c) No structure: split into paragraph groups titled after the file
  const title = prettyTitle(fileName) || "this document";
  const parts = chunkText(cleanLines(lines));
  return parts.filter((p) => p.length > 20).map((part, i) => ({
    question: `What does ${title} say? (part ${i + 1})`,
    answer: part,
    keywords: topKeywords(part, title),
  }));
}

// ── 4. Entry point ───────────────────────────────────────────────────────────

export async function buildEntries(fileName: string, buffer: Buffer): Promise<ImportedEntry[]> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const text = await extractText(fileName, buffer);
  if (!text.trim()) throw new ImportError("No readable text was found in this file.");

  let entries: ImportedEntry[];
  if (ext === "csv") entries = entriesFromCsv(text);
  else if (ext === "json") entries = entriesFromJson(text);
  else entries = entriesFromText(text, fileName);

  if (entries.length === 0) throw new ImportError("No question/answer content could be built from this file.");
  if (entries.length > MAX_ENTRIES) throw new ImportError(`This file produces ${entries.length} entries (limit ${MAX_ENTRIES}). Split it into smaller files.`);
  return entries.map((e) => ({ ...e, answer: e.answer.slice(0, 4000) }));
}
