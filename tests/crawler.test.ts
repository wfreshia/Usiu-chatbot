import http from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { rankFaqs } from "../db/search";
import { entriesFromText } from "../server/knowledgeImport";
import { crawlSite, parseRobots, robotsDecision } from "../server/siteCrawler";

const PAGES: Record<string, string> = {
  "/": `<html><title>Home</title><body><main><h1>Welcome</h1><p>${"University of the future. ".repeat(12)}</p>
    <a href="/admissions">Admissions</a> <a href="/student-life/clinic">Clinic</a> <a href="/private/secret">Secret</a>
    <a href="https://example.org/external">External</a> <a href="/logo.png">img</a></main></body></html>`,
  "/admissions": `<html><title>Admissions | USIU</title><body><main>
    <h2>Application deadlines</h2><p>September intake closes on 31 July. January intake closes on 30 November. May intake closes on 31 March. Apply early to secure a place.</p>
    <h2>Entry requirements</h2><p>You need KCSE mean grade C plus or equivalent. Submit transcripts, a copy of your national ID and two passport photos with the application form.</p></main></body></html>`,
  "/student-life/clinic": `<html><title>Health Clinic</title><body><main>
    <h2>Medical clinic</h2><p>The campus clinic is open from 8am to 5pm on weekdays. Students can see a nurse or doctor and get first aid, basic treatment and referrals. Bring your student ID card.</p>
    <h2>Counselling services</h2><p>Free confidential counselling is available for all students. Book an appointment at the student affairs office or by email to the counselling team.</p></main></body></html>`,
  "/private/secret": `<html><title>Secret</title><body><main><p>${"Hidden staff only content. ".repeat(20)}</p></main></body></html>`,
  "/robots.txt": "User-agent: *\nDisallow: /private\n",
};

let server: http.Server, base = "";
beforeAll(async () => {
  server = http.createServer((req, res) => {
    const body = PAGES[req.url ?? "/"];
    if (!body) { res.writeHead(404); return res.end("nope"); }
    res.writeHead(200, { "Content-Type": req.url === "/robots.txt" ? "text/plain" : "text/html" });
    res.end(body);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("site crawler", () => {
  it("parses robots.txt groups, Allow rules, wildcards and Crawl-delay", () => {
    const r = parseRobots("User-agent: Bad\nDisallow: /x\n\nUser-agent: *\nCrawl-delay: 3\nDisallow: /private\nDisallow: /*.pdf$\nAllow: /private/public\n");
    expect(r.crawlDelay).toBe(3);
    expect(robotsDecision(r, "/x").allowed).toBe(true); // rule belongs to another bot
    expect(robotsDecision(r, "/private/secret")).toMatchObject({ allowed: false, rule: "Disallow: /private" });
    expect(robotsDecision(r, "/private/public/page").allowed).toBe(true); // longer Allow wins
    expect(robotsDecision(r, "/files/fees.pdf").allowed).toBe(false);
    expect(robotsDecision(r, "/files/fees.pdf?x=1").allowed).toBe(true); // $ anchors the end
    expect(robotsDecision(r, "/").allowed).toBe(true);
  });

  it("treats Disallow: / with Allow: /$ like search engines do", () => {
    const r = parseRobots("User-agent: *\nDisallow: /\nAllow: /$\n");
    expect(robotsDecision(r, "/").allowed).toBe(true);
    expect(robotsDecision(r, "/admissions")).toMatchObject({ allowed: false, rule: "Disallow: /" });
  });

  it("follows internal links, skips images, external sites and robots-blocked pages", async () => {
    const pages = await crawlSite([base + "/"], { allowPrivate: true, delayMs: 0, minTextLength: 50 });
    const paths = pages.map((p) => new URL(p.url).pathname).sort();
    expect(paths).toEqual(["/", "/admissions", "/student-life/clinic"]);
  });

  it("turns crawled pages into answers the chatbot can find", async () => {
    const pages = await crawlSite([base + "/"], { allowPrivate: true, delayMs: 0, minTextLength: 50 });
    const faqs = pages.flatMap((p) =>
      entriesFromText(p.text, p.title).map((e) => ({ ...e, categoryId: "campus", answer: `${e.answer}\n\nSource: ${p.url}` }))
    );
    expect(faqs.length).toBeGreaterThanOrEqual(4);
    const ask = (q: string) => rankFaqs(q, faqs as any[], undefined, 1)[0]?.answer ?? "";
    expect(ask("when does the september intake close")).toMatch(/31 July/);
    expect(ask("is there a medical clinic on campus")).toMatch(/8am to 5pm/);
    expect(ask("do you have counselling")).toMatch(/counselling/i);
    expect(ask("what is the best pizza in nairobi")).toBe("");
  });
});
