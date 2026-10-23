// ── Database queries: Functions for interacting with MongoDB collections for categories, FAQs, conversations, messages, and feedback
import { Category, FAQ, Conversation, Message, Feedback, Escalation } from "./model";
import { User } from "./userModel";

// ── Categories 

export async function getAllCategories() {
  return Category.find().sort({ sortOrder: 1 }).lean();
}

// ── FAQ Search

export async function searchFAQs(query: string, categoryId?: string) {
  const baseFilter: Record<string, unknown> = { isActive: true };
  if (categoryId) baseFilter.categoryId = categoryId;

  // Pass 1 — full text search
  const textResults = await FAQ.find(
    { ...baseFilter, $text: { $search: query } },
    { score: { $meta: "textScore" } }
  )
    .sort({ score: { $meta: "textScore" } })
    .limit(3)
    .lean();

  if (textResults.length > 0) return textResults;

  // Pass 2 — keyword regex fallback
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 8);

  if (words.length === 0) return [];

  return FAQ.find({
    ...baseFilter,
    $or: words.map((w) => ({ keywords: { $regex: w, $options: "i" } })),
  })
    .limit(3)
    .lean();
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
