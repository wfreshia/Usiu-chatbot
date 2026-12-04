// ── FAQ ranking: pure functions (no database access) so they are easy to test.
// Scores every FAQ against the question using weighted fields instead of Mongo's
// equal-weight $text search, which let long answers about other topics outrank the right FAQ.

const STOPWORDS = new Set((
  "a an the and or but if of to in on at by for with from as is are was were be been am do does did " +
  "i me my we our you your he she it its they them their this that these those what which who whom how when where why " +
  "can could should would will shall may might must about please tell give show want need know help info information " +
  "usiu africa university student students get got there here any some more also just " +
  "hi hello hey thanks thank"
).split(" "));

// Words that mean the same thing are mapped to one canonical token.
const CANON: Record<string, string> = {
  admission: "admission", admissions: "admission", admit: "admission", admitted: "admission", admitting: "admission",
  apply: "apply", applying: "apply", application: "apply", applications: "apply", applied: "apply", applicant: "apply",
  register: "register", registering: "register", registration: "register", registered: "register",
  enrol: "enrol", enroll: "enrol", enrolling: "enrol", enrolment: "enrol", enrollment: "enrol",
  fee: "fee", fees: "fee", tuition: "fee", charges: "fee", cost: "fee", costs: "fee",
  pay: "pay", paying: "pay", payment: "pay", payments: "pay", paid: "pay",
  scholarship: "scholarship", scholarships: "scholarship", bursary: "scholarship", bursaries: "scholarship",
  requirement: "requirement", requirements: "requirement", eligibility: "requirement", eligible: "requirement", qualify: "requirement",
  program: "program", programs: "program", programme: "program", programmes: "program", degree: "program", degrees: "program",
  course: "course", courses: "course", unit: "course", units: "course",
  grade: "grade", grades: "grade", grading: "grade", gpa: "grade", marks: "grade",
  transcript: "transcript", transcripts: "transcript",
  deadline: "deadline", deadlines: "deadline", intake: "intake", intakes: "intake",
  hostel: "housing", hostels: "housing", housing: "housing", accommodation: "housing", dormitory: "housing", residence: "housing",
  club: "club", clubs: "club", society: "club", societies: "club", organisation: "club", organization: "club", organizations: "club",
  facility: "facility", facilities: "facility",
  international: "international", foreign: "international", overseas: "international",
  journal: "journal", journals: "journal", database: "journal", databases: "journal",
  wifi: "wifi", internet: "wifi", password: "password", portal: "portal",
  exam: "exam", exams: "exam", examination: "exam", examinations: "exam", test: "exam", tests: "exam", cat: "exam",
  timetable: "timetable", timetables: "timetable", schedule: "timetable", schedules: "timetable",
  lecturer: "lecturer", lecturers: "lecturer", professor: "lecturer", professors: "lecturer", faculty: "lecturer",
  graduate: "graduate", graduation: "graduate", graduating: "graduate", convocation: "graduate",
  calendar: "calendar", semester: "semester", semesters: "semester", trimester: "semester", term: "semester",
  contact: "contact", phone: "contact", telephone: "contact", number: "contact",
  location: "location", located: "location", directions: "location", address: "location", map: "location",
  clinic: "health", hospital: "health", medical: "health", health: "health", counselling: "counsel", counseling: "counsel",
};

// Which category each word points to, used to boost FAQs from the right topic.
const CATEGORY_HINTS: Record<string, string[]> = {
  admissions: ["admission", "apply", "requirement", "intake", "deadline", "international", "kcse"],
  academics: ["program", "grade", "transcript", "major", "curriculum", "exam", "semester"],
  finance: ["fee", "pay", "scholarship", "helb", "mpesa", "installment", "loan", "balance"],
  registration: ["register", "timetable", "add", "drop", "withdraw", "course", "enrol"],
  campus: ["housing", "club", "sport", "campus", "cafeteria", "facility"],
  library: ["library", "journal", "wifi", "password", "portal", "email", "computer", "support", "it"],
};

export function normalizeToken(raw: string): string {
  const w = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!w) return "";
  if (CANON[w]) return CANON[w];
  // light stemming for everything else: books → book, studying → study
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map(normalizeToken)
    .filter(Boolean);
}

export interface SearchableFaq {
  _id?: unknown;
  categoryId: string;
  question: string;
  answer: string;
  keywords?: string[];
}

export function detectCategory(queryTokens: string[]): string | null {
  let best: string | null = null;
  let bestHits = 0;
  for (const [cat, hints] of Object.entries(CATEGORY_HINTS)) {
    const hintSet = new Set(hints.map(normalizeToken));
    const hits = queryTokens.filter((t) => hintSet.has(t)).length;
    if (hits > bestHits) { best = cat; bestHits = hits; }
  }
  return best;
}

/** Returns the best matching FAQs (max `limit`), or [] when nothing is relevant enough. */
export function rankFaqs<T extends SearchableFaq>(
  query: string,
  faqs: T[],
  selectedCategory?: string,
  limit = 3
): T[] {
  const qTokens = Array.from(new Set(tokenize(query)));
  if (qTokens.length === 0) return [];

  const detected = detectCategory(qTokens);
  const scored: { faq: T; score: number }[] = [];

  for (const faq of faqs) {
    const qSet = new Set(tokenize(faq.question));
    const kSet = new Set(tokenize((faq.keywords ?? []).join(" ")));
    const aSet = new Set(tokenize(faq.answer));

    let score = 0;
    let strongHits = 0; // hits in the question or keywords
    for (const t of qTokens) {
      const inQ = qSet.has(t), inK = kSet.has(t);
      if (inQ) score += 6;
      if (inK) score += 5;
      if (inQ || inK) strongHits++;
      else if (aSet.has(t)) score += 1;
    }
    // A match that only appears inside a long answer is not good enough, and an FAQ must
    // cover most of what was asked ("exam timetable" must not return "How do I register?").
    if (strongHits === 0) continue;
    if (strongHits / qTokens.length < 0.6) continue;

    if (detected && faq.categoryId === detected) score += 5;
    if (selectedCategory && faq.categoryId === selectedCategory) score += 3;
    scored.push({ faq, score });
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) return [];
  const top = scored[0].score;
  return scored.filter((s) => s.score >= top * 0.55).slice(0, limit).map((s) => s.faq);
}

// ── Passage retrieval (fallback) ─────────────────────────────────────────────
// Used when no FAQ matches strictly. Treats every saved entry (including long chunks imported from
// the website) as a document and ranks with BM25, counting words anywhere in the entry.

export function rankPassages<T extends SearchableFaq>(query: string, docs: T[], limit = 3): T[] {
  const qTokens = Array.from(new Set(tokenize(query)));
  if (qTokens.length === 0 || docs.length === 0) return [];

  const info = docs.map((d) => {
    const tf = new Map<string, number>();
    const add = (tokens: string[], weight: number) => tokens.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + weight));
    const q = tokenize(d.question), k = tokenize((d.keywords ?? []).join(" ")), a = tokenize(d.answer);
    add(q, 3); add(k, 2); add(a, 1);
    return { d, tf, len: q.length * 3 + k.length * 2 + a.length };
  });
  const df = new Map<string, number>();
  info.forEach((i) => i.tf.forEach((_, t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const N = info.length;
  const avgLen = info.reduce((sum, i) => sum + i.len, 0) / N || 1;
  const k1 = 1.4, b = 0.75;

  const scored = info.map((i) => {
    let score = 0, hits = 0;
    for (const t of qTokens) {
      const f = i.tf.get(t) ?? 0;
      if (!f) continue;
      hits++;
      const n = df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * i.len) / avgLen));
    }
    return { d: i.d, score, hits };
  }).filter((x) => x.hits > 0 && x.hits / qTokens.length >= 0.6);

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) return [];
  const top = scored[0].score;
  return scored.filter((x) => x.score >= top * 0.55).slice(0, limit).map((x) => x.d);
}

/** Shortens a long answer to the part that best matches the question (sentence level). */
export function excerpt(answer: string, query: string, max = 900): string {
  if (answer.length <= max) return answer;
  const qTokens = new Set(tokenize(query));
  const sentences = answer.split(/(?<=[.!?])\s+|\n+/).filter((x) => x.trim());
  let best = 0, bestHits = -1;
  sentences.forEach((sent, i) => {
    const hits = tokenize(sent).filter((t) => qTokens.has(t)).length;
    if (hits > bestHits) { best = i; bestHits = hits; }
  });
  const start = Math.max(0, best - 1);
  let out = "";
  for (let i = start; i < sentences.length && out.length + sentences[i].length <= max; i++) out += (out ? " " : "") + sentences[i];
  if (!out) out = sentences[best].slice(0, max);
  return (start > 0 ? "… " : "") + out + (out.length < answer.length ? " …" : "");
}
