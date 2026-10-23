// ── Escalation service: decides when a question needs a human, stores the case,
// and emails staff (and a confirmation to the student).
import { Escalation, ESCALATION_REASONS } from "../db/model.js";
import { User } from "../db/userModel.js";
import { escapeHtml, sendMail } from "./email.js";

type Reason = (typeof ESCALATION_REASONS)[number];
type Priority = "normal" | "high";

export interface EscalationUser {
  _id: unknown;
  firstName: string;
  lastName: string;
  email: string;
  studentId?: string | null;
  program?: string | null;
}

export class EscalationRateLimitError extends Error {}

// ── Detection ────────────────────────────────────────────────────────────────

const HUMAN_REQUEST =
  /\b(talk|speak|chat|connect|transfer)\b.{0,25}\b(human|person|agent|staff|someone|advis[eo]r|counsel+or|representative|officer)\b|\b(real|live) (person|human|agent)\b|\bescalate\b|\bhuman (agent|support|help)\b/i;

const URGENT =
  /\b(urgent(ly)?|emergency|asap|harass\w*|abus\w*|assault\w*|threat\w*|bully\w*|discriminat\w*|complain\w*|fraud\w*|scam\w*|stolen|suicid\w*|self[- ]?harm|unsafe|rape\w*|expelled|suspended)\b/i;

export interface Detection {
  reason: Reason;
  priority: Priority;
}

/**
 * Returns an escalation that should be created automatically, or null.
 * Questions that simply have no FAQ answer are NOT auto-escalated; the student is
 * offered a "send to staff" button instead (see canEscalate in the chat route).
 */
export function detectAutoEscalation(message: string): Detection | null {
  if (URGENT.test(message)) return { reason: "urgent", priority: "high" };
  if (HUMAN_REQUEST.test(message)) return { reason: "human_requested", priority: "normal" };
  return null;
}

export function escalationRef(id: unknown): string {
  return String(id).slice(-6).toUpperCase();
}

// ── Recipients ───────────────────────────────────────────────────────────────

async function staffRecipients(): Promise<string[]> {
  const configured = (process.env.ESCALATION_EMAIL || "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  if (configured.length > 0) return configured;

  const admins = await User.find({ role: "admin", isActive: true }).select("email").lean();
  return admins.map((a: any) => a.email);
}

// ── Create + notify ──────────────────────────────────────────────────────────

const REASON_LABEL: Record<Reason, string> = {
  human_requested: "Student asked for a human",
  urgent: "Urgent / sensitive topic",
  no_answer: "Chatbot had no answer",
  negative_feedback: "Student marked answer as unhelpful",
  manual: "Student sent question to staff",
};

export async function createEscalation(input: {
  user: EscalationUser;
  question: string;
  conversationId?: string | null;
  categoryId?: string | null;
  reason: Reason;
  priority?: Priority;
}) {
  const { user, question } = input;

  // Idempotent: the same unresolved question from the same student is not filed twice.
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const existing = await Escalation.findOne({
    userId: user._id,
    question,
    status: { $ne: "resolved" },
    createdAt: { $gte: oneHourAgo },
  });
  if (existing) return { escalation: existing, duplicate: true };

  // Simple abuse guard: at most 5 new cases per student every 10 minutes.
  const recent = await Escalation.countDocuments({
    userId: user._id,
    createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
  });
  if (recent >= 5) {
    throw new EscalationRateLimitError("Too many escalation requests. Please wait a few minutes.");
  }

  const escalation = await Escalation.create({
    userId: user._id,
    studentName: `${user.firstName} ${user.lastName}`,
    studentEmail: user.email,
    studentId: user.studentId ?? null,
    program: user.program ?? null,
    question,
    conversationId: input.conversationId ?? null,
    categoryId: input.categoryId ?? null,
    reason: input.reason,
    priority: input.priority ?? "normal",
  });

  const mail = await notifyStaff(escalation);
  escalation.emailStatus = mail.status;
  escalation.emailError = mail.error ?? null;
  await escalation.save();

  // Confirmation to the student (failure here must never break the flow).
  void sendMail({
    to: user.email,
    subject: `[USIU-Africa] We received your request (#${escalationRef(escalation._id)})`,
    text:
      `Hello ${user.firstName},\n\n` +
      `Your question has been forwarded to the USIU-Africa student support team:\n\n` +
      `"${question}"\n\n` +
      `Reference: #${escalationRef(escalation._id)}\n` +
      `A staff member will contact you by email.\n\nUSIU-Africa Student Assistant`,
  });

  return { escalation, duplicate: false };
}

async function notifyStaff(escalation: any) {
  const to = await staffRecipients();
  const ref = escalationRef(escalation._id);
  const high = escalation.priority === "high";
  const adminUrl = `${process.env.APP_URL || "http://localhost:3000"}/admin`;

  const subject = `${high ? "🚨 URGENT " : ""}[Chatbot escalation #${ref}] ${escalation.studentName}`;
  const text =
    `A student needs help from staff.\n\n` +
    `Priority: ${high ? "HIGH" : "Normal"}\n` +
    `Reason: ${REASON_LABEL[escalation.reason as Reason]}\n` +
    `Student: ${escalation.studentName} <${escalation.studentEmail}>\n` +
    `Student ID: ${escalation.studentId ?? "—"}\n` +
    `Program: ${escalation.program ?? "—"}\n\n` +
    `Question:\n${escalation.question}\n\n` +
    `Review and respond in the admin panel: ${adminUrl}`;

  const html =
    `<div style="font-family:Arial,sans-serif;max-width:560px">` +
    `<h2 style="color:${high ? "#dc2626" : "#0f172a"}">${high ? "🚨 Urgent " : ""}Chatbot escalation #${ref}</h2>` +
    `<table style="border-collapse:collapse;font-size:14px">` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Reason</b></td><td>${escapeHtml(REASON_LABEL[escalation.reason as Reason])}</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Student</b></td><td>${escapeHtml(escalation.studentName)} &lt;${escapeHtml(escalation.studentEmail)}&gt;</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Student ID</b></td><td>${escapeHtml(escalation.studentId ?? "—")}</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Program</b></td><td>${escapeHtml(escalation.program ?? "—")}</td></tr>` +
    `</table>` +
    `<p style="background:#f8fafc;border-left:4px solid #c9a84c;padding:10px 14px;white-space:pre-wrap">${escapeHtml(escalation.question)}</p>` +
    `<p><a href="${escapeHtml(adminUrl)}">Open the admin panel</a></p></div>`;

  return sendMail({ to, subject, text, html, replyTo: escalation.studentEmail });
}

/** Tells the student their case was resolved, including the staff note. */
export async function notifyStudentResolved(escalation: any) {
  const ref = escalationRef(escalation._id);
  return sendMail({
    to: escalation.studentEmail,
    subject: `[USIU-Africa] Your request #${ref} has been resolved`,
    text:
      `Hello ${escalation.studentName},\n\n` +
      `Your request "${escalation.question}" has been marked as resolved.\n\n` +
      (escalation.adminNote ? `Message from staff:\n${escalation.adminNote}\n\n` : "") +
      `If you still need help, reply to this email or ask the chatbot again.\n\nUSIU-Africa Student Support`,
  });
}
