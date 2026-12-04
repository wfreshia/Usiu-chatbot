// ── Mongoose models: Defines schemas and models for categories, FAQs, conversations, messages, and feedback
import { mongoose } from "./connection";
const { Schema, model, models } = mongoose;


const categorySchema = new Schema(
  {
    _id: { type: String },
    label: { type: String, required: true },
    icon: { type: String, required: true },
    color: { type: String, required: true },
    description: { type: String, required: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Category =
  models.Category || model("Category", categorySchema, "categories");

// ── FAQ ───────────────────────────────────────────────────────────────────────

const faqSchema = new Schema(
  {
    categoryId: { type: String, ref: "Category", required: true, index: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    keywords: [{ type: String, lowercase: true, trim: true }],
    isActive: { type: Boolean, default: true, index: true },
    source: { type: String, default: null }, // file the entry was imported from
    viewCount: { type: Number, default: 0 },
    helpfulCount: { type: Number, default: 0 },
    notHelpfulCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

faqSchema.index({ question: "text", answer: "text", keywords: "text" });

export const FAQ = models.FAQ || model("FAQ", faqSchema, "faqs");

// ── Conversation ──────────────────────────────────────────────────────────────

const conversationSchema = new Schema(
  {
    sessionId: { type: String, required: true, index: true },
    categoryId: { type: String, ref: "Category", default: null },
    title: { type: String, default: null },
    messageCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Conversation =
  models.Conversation ||
  model("Conversation", conversationSchema, "conversations");

// ── Message ───────────────────────────────────────────────────────────────────

const messageSchema = new Schema(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    faqId: { type: Schema.Types.ObjectId, ref: "FAQ", default: null },
  },
  { timestamps: true }
);

export const Message =
  models.Message || model("Message", messageSchema, "messages");

// ── Feedback ──────────────────────────────────────────────────────────────────

const feedbackSchema = new Schema(
  {
    messageId: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      required: true,
    },
    faqId: { type: Schema.Types.ObjectId, ref: "FAQ", default: null },
    type: { type: String, enum: ["positive", "negative"], required: true },
    comment: { type: String, default: null },
  },
  { timestamps: true }
);

export const Feedback =
  models.Feedback || model("Feedback", feedbackSchema, "feedback");

// ── Escalation ────────────────────────────────────────────────────────────────
// A question the chatbot could not resolve (or that is urgent) and that staff must follow up on.

export const ESCALATION_REASONS = [
  "human_requested",
  "urgent",
  "no_answer",
  "negative_feedback",
  "manual",
  "personal",
  "abusive",
] as const;
export const ESCALATION_STATUSES = ["open", "in_progress", "resolved"] as const;

const escalationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    studentName: { type: String, required: true },
    studentEmail: { type: String, required: true },
    studentId: { type: String, default: null },
    program: { type: String, default: null },
    question: { type: String, required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", default: null },
    categoryId: { type: String, default: null },
    reason: { type: String, enum: ESCALATION_REASONS, default: "manual" },
    department: { type: String, enum: ["it", "library", "admission", "general"], default: "general", index: true },
    priority: { type: String, enum: ["normal", "high"], default: "normal" },
    status: { type: String, enum: ESCALATION_STATUSES, default: "open", index: true },
    adminNote: { type: String, default: null },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null },
    emailStatus: { type: String, enum: ["sent", "skipped", "failed"], default: "skipped" },
    emailError: { type: String, default: null },
  },
  { timestamps: true }
);

export const Escalation =
  models.Escalation || model("Escalation", escalationSchema, "escalations");

// ── TypeScript interfaces ─────────────────────────────────────────────────────

export interface ICategory {
  _id: string;
  label: string;
  icon: string;
  color: string;
  description: string;
  sortOrder: number;
}

export interface IFAQ {
  _id: string;
  categoryId: string;
  question: string;
  answer: string;
  keywords: string[];
  isActive: boolean;
  viewCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
}

export interface IConversation {
  _id: string;
  sessionId: string;
  categoryId: string | null;
  title: string | null;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessage {
  _id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  faqId: string | null;
  createdAt: Date;
}

export interface IEscalation {
  _id: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  studentId: string | null;
  program: string | null;
  question: string;
  conversationId: string | null;
  categoryId: string | null;
  reason: (typeof ESCALATION_REASONS)[number];
  department: "it" | "library" | "admission" | "general";
  priority: "normal" | "high";
  status: (typeof ESCALATION_STATUSES)[number];
  adminNote: string | null;
  resolvedAt: Date | null;
  emailStatus: "sent" | "skipped" | "failed";
  createdAt: Date;
  updatedAt: Date;
}
