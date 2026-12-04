import express from "express";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  faqs: [] as any[],
  signedIn: true,
  created: [] as any[],
  rateLimited: false,
}));

vi.mock("../db/queries.js", () => ({
  createConversation: async () => ({ _id: "conv1" }),
  createFeedback: async () => ({}),
  createMessage: async (d: any) => ({ _id: `${d.role}-msg` }),
  getAllCategories: async () => [],
  getConversationsBySession: async () => [],
  getConversationWithMessages: async () => null,
  incrementFAQViewCount: async () => {},
  searchFAQs: async () => state.faqs,
  touchConversation: async () => {},
}));
vi.mock("../db/userModel.js", () => ({
  User: { findById: () => ({ lean: async () => ({ _id: "u1", firstName: "Amina", lastName: "Otieno", email: "amina@student.usiu.ac.ke" }) }) },
}));
vi.mock("../server/middleware.js", () => ({
  optionalAuth: (req: any, _res: any, next: any) => { if (state.signedIn) req.userId = "u1"; next(); },
}));
vi.mock("../server/escalation.js", () => {
  class EscalationRateLimitError extends Error {}
  return {
    EscalationRateLimitError,
    escalationRef: (id: unknown) => String(id).slice(-6).toUpperCase(),
    createEscalation: async (input: any) => {
      if (state.rateLimited) throw new EscalationRateLimitError("slow down");
      state.created.push(input);
      return { escalation: { _id: "abc123def456", priority: input.priority ?? "normal" }, duplicate: false };
    },
  };
});

import { chatRouter } from "../server/chatRoutes";

let server: any, url = "";
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api", chatRouter);
  await new Promise<void>((r) => { server = app.listen(0, "127.0.0.1", r); });
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/chat`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { state.faqs = []; state.signedIn = true; state.created = []; state.rateLimited = false; });

const ask = async (message: string) => {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, sessionId: "s1" }) });
  return res.json() as Promise<any>;
};
const FEES = { _id: "f1", question: "How can I pay my fees?", answer: "Pay by bank transfer or M-Pesa." };

describe("chat route", () => {
  it("answers a normal question from the knowledge base without escalating", async () => {
    state.faqs = [FEES];
    const r = await ask("how do I pay my fees");
    expect(r.content).toContain("M-Pesa");
    expect(r.escalation).toBeNull();
    expect(state.created).toHaveLength(0);
  });

  it("sends a question with no answer at all to staff automatically", async () => {
    const r = await ask("is there parking for students on campus");
    expect(state.created[0].reason).toBe("no_answer");
    expect(r.escalation?.ref).toBe("DEF456");
    expect(r.content).toContain("passed your question");
    expect(r.canEscalate).toBe(false);
  });

  it("sends a personal question to staff and still shows the general answer", async () => {
    state.faqs = [FEES];
    const r = await ask("I paid my fees last week but my balance still shows owing");
    expect(state.created[0].reason).toBe("personal");
    expect(r.content).toContain("M-Pesa");
    expect(r.content).toContain("your own record or case");
  });

  it("flags insults for staff and replies politely", async () => {
    const r = await ask("you are useless");
    expect(state.created[0].reason).toBe("abusive");
    expect(r.content).toContain("respectful");
  });

  it("marks urgent topics as high priority with emergency numbers", async () => {
    const r = await ask("I am being harassed and need urgent help");
    expect(state.created[0]).toMatchObject({ reason: "urgent", priority: "high" });
    expect(r.content).toContain("999");
  });

  it("replies to a greeting without escalating", async () => {
    const r = await ask("hello");
    expect(r.content).toContain("student assistant");
    expect(r.escalation).toBeNull();
    expect(r.canEscalate).toBe(false);
    expect(state.created).toHaveLength(0);
  });

  it("does not escalate gibberish", async () => {
    const r = await ask("asd");
    expect(state.created).toHaveLength(0);
    expect(r.content).toContain("couldn't find");
  });

  it("asks guests to sign in instead of escalating", async () => {
    state.signedIn = false;
    const r = await ask("is there parking for students on campus");
    expect(state.created).toHaveLength(0);
    expect(r.content).toContain("Sign in");
    expect(r.canEscalate).toBe(false);
  });

  it("falls back to the Send-to-staff button when the escalation limit is hit", async () => {
    state.rateLimited = true;
    const r = await ask("is there parking for students on campus");
    expect(r.escalation).toBeNull();
    expect(r.canEscalate).toBe(true);
    expect(r.content).toContain("Send this to staff");
  });
});
