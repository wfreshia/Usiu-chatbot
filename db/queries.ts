// ── Database queries: Functions for interacting with MongoDB collections for categories, FAQs, conversations, messages, and feedback
import { Category, FAQ, Conversation, Message, Feedback, Escalation } from "./model";
import { User } from "./userModel";
import { rankFaqs, rankPassages } from "./search";

// ── Categories 

export async function getAllCategories() {
  return Category.find().sort({ sortOrder: 1 }).lean();
}

// ── FAQ Search

// Ranking lives in db/search.ts (weighted question/keyword/answer matching + topic boost).
// The category chosen in the sidebar only boosts matching FAQs; it no longer hides the right answer.
export async function searchKnowledge(query: string, categoryId?: string) {
  const faqs = (await FAQ.find({ isActive: true }).lean()) as any[];
  const strict = rankFaqs(query, faqs, categoryId, 3);
  if (strict.length > 0) return { results: strict, mode: "faq" as const };
  const passages = rankPassages(query, faqs, 3);
  return { results: passages, mode: passages.length > 0 ? ("passage" as const) : ("none" as const) };
}

export async function searchFAQs(query: string, categoryId?: string) {
  return (await searchKnowledge(query, categoryId)).results;
}

export async function getFAQById(id: string) {
  return FAQ.findById(id).lean();
}

export async function incrementFAQViewCount(id: string) {
  await FAQ.findByIdAndUpdate(id, { $inc: { viewCount: 1 } });
}

// ── Conversations ─────────────────────────────────────────────────────────────

export async function createConversation(data: {
  sessionId: string;
  categoryId?: string | null;
  title?: string;
}) {
  return Conversation.create(data);
}

export async function getConversationsBySession(sessionId: string) {
  return Conversation.find({ sessionId })
    .sort({ updatedAt: -1 })
    .limit(20)
    .lean();
}

export async function getConversationWithMessages(conversationId: string) {
  const conv = await Conversation.findById(conversationId).lean();
  if (!conv) return null;
  const msgs = await Message.find({ conversationId })
    .sort({ createdAt: 1 })
    .lean();
  return { ...conv, messages: msgs };
}

export async function touchConversation(
  conversationId: string,
  title?: string
) {
  const update: Record<string, unknown> = {
    $inc: { messageCount: 1 },
    $set: { updatedAt: new Date() },
  };
  if (title) (update.$set as Record<string, unknown>).title = title;
  await Conversation.findByIdAndUpdate(conversationId, update);
}

// ── Messages ──────────────────────────────────────────────────────────────────

export async function createMessage(data: {
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  faqId?: string | null;
}) {
  return Message.create(data);
}

// ── Feedback ──────────────────────────────────────────────────────────────────

export async function createFeedback(data: {
  messageId: string;
  faqId?: string | null;
  type: "positive" | "negative";
  comment?: string;
}) {
  const fb = await Feedback.create(data);
  if (data.faqId) {
    const field =
      data.type === "positive" ? "helpfulCount" : "notHelpfulCount";
    await FAQ.findByIdAndUpdate(data.faqId, { $inc: { [field]: 1 } });
  }
  return fb;
}

// ── Analytics ─────────────────────────────────────────────────────────────────


export async function getStats() {
  const [
    totalConversations,
    totalMessages,
    totalFeedback,
    totalUsers,
    openEscalations,
    totalEscalations,
    topFAQs,
  ] = await Promise.all([
    Conversation.countDocuments(),
    Message.countDocuments(),
    Feedback.countDocuments(),
    User.countDocuments(),
    Escalation.countDocuments({ status: { $ne: "resolved" } }),
    Escalation.countDocuments(),
    FAQ.find({ isActive: true }).sort({ viewCount: -1 }).limit(10).lean(),
  ]);
  return {
    totalConversations,
    totalMessages,
    totalFeedback,
    totalUsers,
    openEscalations,
    totalEscalations,
    topFAQs,
  };
}
