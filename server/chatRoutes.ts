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
  searchFAQs,
  touchConversation,
} from "../db/queries.js";
import {
  createEscalation,
  detectAutoEscalation,
  escalationRef,
  EscalationRateLimitError,
} from "./escalation.js";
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

type FaqList = Awaited<ReturnType<typeof searchFAQs>>;

function buildBotResponse(faqs: FaqList): { content: string; faqId: string | null } {
  if (faqs.length === 0) {
    return {
      content:
        "I'm sorry, I couldn't find specific information about that. Here are some things I can help you with:\n\n" +
        "• **Admissions** — requirements, applications, deadlines\n" +
        "• **Academics** — programs, grading, transcripts\n" +
        "• **Finance** — fees, scholarships, payment options\n" +
        "• **Registration** — course registration, add/drop policy\n" +
        "• **Campus Life** — housing, clubs, facilities\n" +
        "• **Library & IT** — resources, technical support\n\n" +
        "You can also tap **Send this to staff** below and a staff member will follow up by email.",
      faqId: null,
    };
  }
  const primary = faqs[0];
  let content = primary.answer;
  if (faqs.length > 1) {
    const related = faqs
      .slice(1, 3)
      .map((f) => `• ${f.question}`)
      .join("\n");
    content += `\n\n---\n**Related questions:**\n${related}`;
  }
  return { content, faqId: String(primary._id) };
}

function escalationNotice(ref: string, email: string, urgent: boolean): string {
  let text =
    `✅ I've passed your request to the **USIU-Africa student support team**.\n\n` +
    `Reference: **#${ref}**\nA staff member will contact you at **${email}**.`;
  if (urgent) {
    text +=
      `\n\n🚨 This looks urgent, so it was flagged as **high priority**. ` +
      `If you are in danger or this is an emergency, please call **999** or **112** right away.`;
  }
  return text;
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

    const matchedFaqs = await searchFAQs(message, categoryId);
    const answered = matchedFaqs.length > 0;
    const bot = buildBotResponse(matchedFaqs);
    let content = bot.content;
    let escalation: { id: string; ref: string; priority: string } | null = null;

    // Auto-escalation: urgent topics or an explicit request for a human.
    const detection = detectAutoEscalation(message);
    const user = req.userId ? await User.findById(req.userId).lean() : null;

    if (detection && user) {
      try {
        const { escalation: esc } = await createEscalation({
          user: user as any,
          question: message,
          conversationId: convId,
          categoryId: categoryId ?? null,
          reason: detection.reason,
          priority: detection.priority,
        });
        const ref = escalationRef(esc._id);
        escalation = { id: String(esc._id), ref, priority: esc.priority };
        const notice = escalationNotice(ref, (user as any).email, detection.priority === "high");
        content = answered && detection.reason === "urgent" ? `${content}\n\n---\n${notice}` : notice;
      } catch (err) {
        if (!(err instanceof EscalationRateLimitError)) console.error("Auto-escalation failed:", err);
      }
    }

    if (bot.faqId) await incrementFAQViewCount(bot.faqId);
    const assistantMsg = await createMessage({
      conversationId: convId,
      role: "assistant",
      content,
      faqId: bot.faqId,
    });
    await touchConversation(convId);

    res.json({
      conversationId: convId,
      userMessageId: String(userMsg._id),
      assistantMessageId: String(assistantMsg._id),
      content,
      faqId: bot.faqId,
      escalation,
      // Offer the "Send this to staff" button when the bot had no answer.
      canEscalate: !escalation && !answered && Boolean(user),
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
