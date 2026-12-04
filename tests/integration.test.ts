// Integration tests: real HTTP calls to the RUNNING API (Express + MongoDB together).
// 1) start the app:   pnpm dev            2) in another terminal:   pnpm test:integration
// Optional: BASE_URL=http://localhost:5000  ADMIN_EMAIL=...  ADMIN_PASSWORD=... (enables the admin checks)
// ESCALATION_TEST_EMAIL in .env keeps test emails away from real staff.
import { describe, it, before } from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:5000";
const stamp = Date.now();
const student = { firstName: "Test", lastName: "Student", email: `it.${stamp}@example.com`, password: "Passw0rd!123", confirmPassword: "Passw0rd!123" };
let token = "";
let convId = "";
let msgId = "";

async function api(path: string, opts: { method?: string; body?: unknown; token?: string } = {}) {
  const res = await fetch(BASE + path, {
    method: opts.method ?? "GET",
    headers: { "Content-Type": "application/json", ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let json: any = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

describe("INTEGRATION 1 — Authentication (API + database)", () => {
  it("registers a new student", async () => {
    const r = await api("/api/auth/register", { method: "POST", body: student });
    assert.ok([200, 201].includes(r.status), JSON.stringify(r.json));
  });
  it("rejects duplicate email (409)", async () => {
    assert.equal((await api("/api/auth/register", { method: "POST", body: student })).status, 409);
  });
  it("rejects mismatched passwords (400)", async () => {
    const r = await api("/api/auth/register", { method: "POST", body: { ...student, email: `x${stamp}@example.com`, confirmPassword: "different" } });
    assert.equal(r.status, 400);
  });
  it("rejects short password (400)", async () => {
    const r = await api("/api/auth/register", { method: "POST", body: { ...student, email: `y${stamp}@example.com`, password: "123", confirmPassword: "123" } });
    assert.equal(r.status, 400);
  });
  it("rejects wrong password (401)", async () => {
    assert.equal((await api("/api/auth/login", { method: "POST", body: { email: student.email, password: "wrong-password" } })).status, 401);
  });
  it("logs in and returns a token", async () => {
    const r = await api("/api/auth/login", { method: "POST", body: { email: student.email, password: student.password } });
    assert.equal(r.status, 200);
    token = r.json.token;
    assert.ok(token);
  });
  it("/me works with token and is blocked without it", async () => {
    assert.equal((await api("/api/auth/me", { token })).status, 200);
    assert.equal((await api("/api/auth/me")).status, 401);
  });
});

describe("INTEGRATION 2 — Chat flow (question → FAQ search → saved conversation)", () => {
  const sessionId = `sess-${stamp}`;
  it("categories load", async () => {
    const r = await api("/api/categories");
    assert.equal(r.status, 200);
    assert.ok(Array.isArray(r.json) && r.json.length >= 6);
  });
  it("a known question returns an FAQ answer", async () => {
    const r = await api("/api/chat", { method: "POST", token, body: { message: "What are the tuition fees?", sessionId } });
    assert.equal(r.status, 200);
    assert.ok(r.json.faqId && /fee|tuition/i.test(r.json.content));
    convId = r.json.conversationId; msgId = r.json.assistantMessageId;
  });
  it("an unknown question gets no FAQ and is handed to staff (auto, or via 'Send to staff')", async () => {
    const r = await api("/api/chat", { method: "POST", token, body: { message: "weather in Paris", sessionId } });
    assert.equal(r.json.faqId, null, `bot matched an FAQ: ${JSON.stringify(r.json).slice(0, 300)}`);
    // Depending on the version, the server either creates the staff case itself (escalation) or offers the button (canEscalate).
    assert.ok(r.json.escalation || r.json.canEscalate === true, `response was: ${JSON.stringify(r.json).slice(0, 400)}`);
  });
  it("conversation history is saved with both messages", async () => {
    const r = await api(`/api/conversations/${convId}`);
    assert.equal(r.status, 200);
    assert.ok(r.json.messages.length >= 2);
  });
  it("empty message is rejected (400)", async () => {
    assert.equal((await api("/api/chat", { method: "POST", token, body: { message: "", sessionId } })).status, 400);
  });
  it("message over 2000 characters is rejected (400)", async () => {
    assert.equal((await api("/api/chat", { method: "POST", token, body: { message: "a".repeat(2001), sessionId } })).status, 400);
  });
  it("feedback is stored", async () => {
    const r = await api("/api/feedback", { method: "POST", body: { messageId: msgId, type: "positive" } });
    assert.equal(r.status, 200);
  });
});

describe("INTEGRATION 3 — Escalation flow (chat → case → email → student view)", () => {
  it("urgent message auto-creates a HIGH priority case with a reference", async () => {
    const r = await api("/api/chat", { method: "POST", token, body: { message: "I am being harassed on campus", sessionId: `s-${stamp}` } });
    assert.equal(r.status, 200);
    assert.equal(r.json.escalation?.priority, "high");
    assert.match(r.json.content, /Reference/);
  });
  it("manual 'Send to staff' creates a case", async () => {
    const r = await api("/api/escalations", { method: "POST", token, body: { question: `Question for staff ${stamp}`, reason: "manual" } });
    assert.ok([200, 201].includes(r.status));
  });
  it("the same question twice is not filed twice (idempotent)", async () => {
    const body = { question: `Question for staff ${stamp}`, reason: "manual" };
    assert.equal((await api("/api/escalations", { method: "POST", token, body })).status, 200);
  });
  it("student sees their cases", async () => {
    const r = await api("/api/escalations/mine", { token });
    assert.equal(r.status, 200);
    assert.ok(r.json.length >= 2);
  });
  it("escalation requires login (401)", async () => {
    assert.equal((await api("/api/escalations", { method: "POST", body: { question: "hello staff" } })).status, 401);
  });
});

describe("INTEGRATION 4 — Access control (students must not reach admin features)", () => {
  for (const p of ["/api/admin/stats", "/api/admin/users", "/api/admin/faqs", "/api/admin/escalations"]) {
    it(`student token blocked from ${p}`, async () => {
      assert.ok([401, 403].includes((await api(p, { token })).status));
    });
    it(`no token blocked from ${p}`, async () => {
      assert.ok([401, 403].includes((await api(p)).status));
    });
  }
});

describe("INTEGRATION 5 — Admin knowledge base (needs ADMIN_EMAIL / ADMIN_PASSWORD)", { skip: !process.env.ADMIN_EMAIL }, () => {
  let adminToken = ""; let faqId = "";
  before(async () => {
    const r = await api("/api/auth/login", { method: "POST", body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    adminToken = r.json?.token;
  });
  it("admin adds an FAQ", async () => {
    const r = await api("/api/admin/faqs", { method: "POST", token: adminToken, body: { categoryId: "campus", question: "Where is the zebra parking lot?", answer: "Behind the Chandaria building.", keywords: "zebra, parking" } });
    assert.equal(r.status, 201);
    faqId = r.json._id;
  });
  it("the chatbot answers the new FAQ immediately", async () => {
    const r = await api("/api/chat", { method: "POST", token, body: { message: "zebra parking lot", sessionId: `a-${stamp}` } });
    assert.match(r.json.content, /Chandaria/);
  });
  it("admin deletes the FAQ and the bot stops answering it", async () => {
    assert.equal((await api(`/api/admin/faqs/${faqId}`, { method: "DELETE", token: adminToken })).status, 200);
    const r = await api("/api/chat", { method: "POST", token, body: { message: "zebra parking lot", sessionId: `a-${stamp}` } });
    assert.equal(r.json.faqId, null);
  });
  it("admin sees escalations and can resolve one", async () => {
    const list = await api("/api/admin/escalations", { token: adminToken });
    assert.equal(list.status, 200);
    const first = (list.json.items ?? list.json)[0];
    const r = await api(`/api/admin/escalations/${first._id ?? first.id}`, { method: "PATCH", token: adminToken, body: { status: "resolved", adminNote: "Test resolved" } });
    assert.equal(r.status, 200);
  });
});

describe("PERFORMANCE — response time of the live API", () => {
  it("chat answers in under 1 second on average (20 requests)", async () => {
    const times: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t = performance.now();
      await api("/api/chat", { method: "POST", token, body: { message: "How do I apply?", sessionId: `perf-${stamp}` } });
      times.push(performance.now() - t);
    }
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    console.log(`    avg ${avg.toFixed(0)} ms · max ${Math.max(...times).toFixed(0)} ms`);
    assert.ok(avg < 1000, `average ${avg.toFixed(0)} ms`);
  });
  it("10 simultaneous users all get an answer", async () => {
    const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => api("/api/chat", { method: "POST", token, body: { message: "tuition fees", sessionId: `par-${stamp}-${i}` } })));
    assert.ok(rs.every((r) => r.status === 200));
  });
});
