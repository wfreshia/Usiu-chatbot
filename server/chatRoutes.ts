// ── Chat routes: categories, chat (FAQ search + auto-escalation), conversations, feedback
import express from "express";
import { z } from "zod";
import { User } from "../db/userModel.js";
import {
  createConversation,
  createFeedback,
  createMessage,
  getAllCategories,
  getConversationsBySession,
  getConversationWithMessages,
  incrementFAQViewCount,
  searchKnowledge,
  touchConversation,
} from "../db/queries.js";
import { createEscalation, escalationRef, EscalationRateLimitError } from "./escalation.js";
import { excerpt } from "../db/search.js";
import { detectAutoEscalation, isWorthEscalating, smallTalk, type AutoReason } from "./triage.js";
import { optionalAuth, type AuthedRequest } from "./middleware.js";

export const chatRouter = express.Router();

// ── Validation ───────────────────────────────────────────────────────────────

const ChatSchema = z.object({
  message: z.string().min(1).max(2000),
  conversationId: z.string().optional(),
  categoryId: z.string().optional(),
  sessionId: z.string().min(1).max(255),
});

const FeedbackSchema = z.object({
  messageId: z.string().min(1),
  faqId: z.string().optional(),
  type: z.enum(["positive", "negative"]),
  comment: z.string().max(1000).optional(),
});

// ── Bot reply text ───────────────────────────────────────────────────────────

type Found = Awaited<ReturnType<typeof searchKnowledge>>;

function buildBotResponse(found: Found, query: string): { content: string; faqId: string | null } {
  const { results, mode } = found;
  if (results.length === 0) {
    return {
      content:
        "I'm sorry, I couldn't find that in the information I have. Here is what I can help with:\n\n" +
        "• **Admissions** — requirements, applications, deadlines\n" +
        "• **Academics** — programs, grading, transcripts\n" +
        "• **Finance** — fees, scholarships, payment options\n" +
        "• **Registration** — course registration, add/drop policy\n" +
        "• **Campus Life** — housing, clubs, facilities\n" +
        "• **Library & IT** — resources, technical support\n\n" +
        "If you would like a person to help, type **speak to a person**.",
      faqId: null,
    };
  }
  const primary = results[0] as any;
  let content = excerpt(primary.answer, query);
  if (typeof primary.source === "string" && primary.source.startsWith("http")) {
    content += `\n\n🔗 Source: ${primary.source}`;
  }
  if (mode === "faq" && results.length > 1) {
    const related = results.slice(1, 3).map((f: any) => `• ${f.question}`).join("\n");
    content += `\n\n---\n**Related questions:**\n${related}`;
  }
  return { content, faqId: String(primary._id) };
}

type Why = AutoReason | "no_answer";

function escalationNotice(why: Why, ref: string, email: string, urgent: boolean): string {
  const tail = `Reference: **#${ref}**\nA staff member will contact you at **${email}**.`;
  switch (why) {
    case "personal":
      return `That question is about your own records, which I can't see, so I've passed it to the **USIU-Africa student support team**.\n\n${tail}`;
    case "abusive":
      return `I understand you may be frustrated, and I'm sorry I couldn't help the way you wanted. Please keep our chat respectful so I can assist you. I've also let the support team know so someone can follow up.\n\n${tail}`;
    case "no_answer":
      return `I couldn't find that in the university information I have, so I've sent your question to the **USIU-Africa student support team**.\n\n${tail}`;
    default: {
      let text = `✅ I've passed your request to the **USIU-Africa student support team**.\n\n${tail}`;
      if (urgent) {
        text += `\n\n🚨 This looks urgent, so it was flagged as **high priority**. If you are in danger or this is an emergency, please call **999** or **112** right away.`;
      }
      return text;
    }
  }
}

// ── Routes ───────────────────────────────────────────────────────────────────

chatRouter.get("/categories", async (_req, res) => {
  try {
    res.json(await getAllCategories());
  } catch {
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

chatRouter.post("/chat", optionalAuth, async (req: AuthedRequest, res) => {
  const parsed = ChatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { message, conversationId, categoryId, sessionId } = parsed.data;
  try {
    let convId = conversationId;
    if (!convId) {
      const conv = await createConversation({
        sessionId,
        categoryId: categoryId ?? null,
        title: message.slice(0, 80),
      });
      convId = String(conv._id);
    }

    const userMsg = await createMessage({ conversationId: convId, role: "user", content: message });
    await touchConversation(convId, message.slice(0, 80));

    const user = req.userId ? await User.findById(req.userId).lean() : null;

    // 1. Small talk (hello, thanks...) never goes to staff.
    const talk = smallTalk(message);
    // 2. Rules that send a message straight to staff: urgent, abusive, wants a person, personal records.
    const detection = talk ? null : detectAutoEscalation(message);
    // 3. Look the answer up (not for personal/abusive/human requests, where staff must reply).
    const skipSearch = Boolean(talk) || (detection !== null && detection.reason !== "urgent");
    const found: Found = skipSearch ? { results: [], mode: "none" } : await searchKnowledge(message, categoryId);
    const answered = found.results.length > 0;

    let content = talk ? talk.reply : buildBotResponse(found, message).content;
    const faqId = talk || !answered ? null : String((found.results[0] as any)._id);
    let escalation: { id: string; ref: string; priority: string } | null = null;

    // 4. Nothing answered it and it is a real question: send it to staff automatically.
    let why: { reason: Why; priority: "normal" | "high" } | null = detection;
    if (!why && !talk && !answered && isWorthEscalating(message)) why = { reason: "no_answer", priority: "normal" };

    if (why && user) {
      try {
        const { escalation: esc } = await createEscalation({
          user: user as any,
          question: message,
          conversationId: convId,
          categoryId: categoryId ?? null,
          reason: why.reason,
          priority: why.priority,
        });
        const ref = escalationRef(esc._id);
        escalation = { id: String(esc._id), ref, priority: esc.priority };
        const notice = escalationNotice(why.reason, ref, (user as any).email, why.priority === "high");
        content = answered && why.reason === "urgent" ? `${content}\n\n---\n${notice}` : notice;
      } catch (err) {
        if (!(err instanceof EscalationRateLimitError)) console.error("Auto-escalation failed:", err);
      }
    }

    if (faqId) await incrementFAQViewCount(faqId);
    const assistantMsg = await createMessage({
      conversationId: convId,
      role: "assistant",
      content,
      faqId,
    });
    await touchConversation(convId);

    res.json({
      conversationId: convId,
      userMessageId: String(userMsg._id),
      assistantMessageId: String(assistantMsg._id),
      content,
      faqId,
      escalation,
      // Offer the "Send this to staff" button when nothing answered and nothing was sent automatically.
      canEscalate: !escalation && !answered && !talk && Boolean(user),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Chat processing failed" });
  }
});

chatRouter.get("/conversations", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  if (!sessionId) return res.status(400).json({ error: "sessionId required" });
  try {
    res.json(await getConversationsBySession(sessionId));
  } catch {
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
});

chatRouter.get("/conversations/:id", async (req, res) => {
  try {
    const conv = await getConversationWithMessages(req.params.id);
    if (!conv) return res.status(404).json({ error: "Not found" });
    res.json(conv);
  } catch {
    res.status(500).json({ error: "Failed to fetch conversation" });
  }
});

chatRouter.post("/feedback", async (req, res) => {
  const parsed = FeedbackSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try {
    res.json(await createFeedback(parsed.data));
  } catch {
    res.status(500).json({ error: "Failed to save feedback" });
  }
});
