// ── Escalation service: decides when a question needs a human, stores the case,
// and emails staff (and a confirmation to the student).
import { Escalation, ESCALATION_REASONS } from "../db/model.js";
import { User } from "../db/userModel.js";
import { escapeHtml, sendMail } from "./email.js";
import { DEPARTMENT_LABEL, DEPARTMENT_MAILBOX, routeDepartment, type Department } from "./routing.js";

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

// ── Detection (rules live in triage.ts) ──────────────────────────────────────

export { detectAutoEscalation, type Detection } from "./triage.js";

export function escalationRef(id: unknown): string {
  return String(id).slice(-6).toUpperCase();
}

// ── Recipients ───────────────────────────────────────────────────────────────

const splitList = (value?: string) =>
  (value || "").split(",").map((e) => e.trim()).filter(Boolean);

/**
 * Who gets the email for a department:
 *  - the department's admin account (it@, library@, admission@, general@ ...), or the general
 *    account when that department has no admin, or ESCALATION_EMAIL / every admin as a last resort;
 *  - general@ is copied on every case so it sees all escalations;
 *  - ESCALATION_TEST_EMAIL (testing) redirects everything to one inbox instead.
 */
async function resolveRecipients(department: Department) {
  const admins = await User.find({ role: "admin", isActive: true }).select("email").lean();
  const emails: string[] = admins.map((a: any) => a.email);
  const withMailbox = (name: string) => emails.filter((e) => e.split("@")[0] === name);

  const general = withMailbox(DEPARTMENT_MAILBOX.general);
  const own = withMailbox(DEPARTMENT_MAILBOX[department]);
  const fallback = splitList(process.env.ESCALATION_EMAIL);

  const to = own.length ? own : general.length ? general : fallback.length ? fallback : emails;
  const cc = general.filter((g) => !to.includes(g));

  const testInbox = splitList(process.env.ESCALATION_TEST_EMAIL);
  if (testInbox.length) return { to: testInbox, cc: [] as string[], intended: [...to, ...cc] };
  return { to, cc, intended: null as string[] | null };
}

// ── Create + notify ──────────────────────────────────────────────────────────

const REASON_LABEL: Record<Reason, string> = {
  human_requested: "Student asked for a human",
  urgent: "Urgent / sensitive topic",
  no_answer: "Chatbot had no answer",
  negative_feedback: "Student marked answer as unhelpful",
  manual: "Student sent question to staff",
  personal: "Question about the student's own records",
  abusive: "Abusive language reported",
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
    department: routeDepartment(question, input.categoryId),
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
  const department = (escalation.department ?? "general") as Department;
  const { to, cc, intended } = await resolveRecipients(department);
  const ref = escalationRef(escalation._id);
  const high = escalation.priority === "high";
  const adminUrl = `${process.env.APP_URL || "http://localhost:3000"}/admin`;

  const testTag = intended ? `[TEST → ${intended.join(", ") || "no admin accounts yet"}] ` : "";
  const subject = `${testTag}${high ? "🚨 URGENT " : ""}[${DEPARTMENT_LABEL[department]}] Chatbot escalation #${ref} — ${escalation.studentName}`;
  const text =
    `A student needs help from staff.\n\n` +
    `Department: ${DEPARTMENT_LABEL[department]}\n` +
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
    `<tr><td style="padding:4px 12px 4px 0"><b>Department</b></td><td>${escapeHtml(DEPARTMENT_LABEL[department])}</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Reason</b></td><td>${escapeHtml(REASON_LABEL[escalation.reason as Reason])}</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Student</b></td><td>${escapeHtml(escalation.studentName)} &lt;${escapeHtml(escalation.studentEmail)}&gt;</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Student ID</b></td><td>${escapeHtml(escalation.studentId ?? "—")}</td></tr>` +
    `<tr><td style="padding:4px 12px 4px 0"><b>Program</b></td><td>${escapeHtml(escalation.program ?? "—")}</td></tr>` +
    `</table>` +
    `<p style="background:#f8fafc;border-left:4px solid #c9a84c;padding:10px 14px;white-space:pre-wrap">${escapeHtml(escalation.question)}</p>` +
    `<p><a href="${escapeHtml(adminUrl)}">Open the admin panel</a></p></div>`;

  return sendMail({ to, cc, subject, text, html, replyTo: escalation.studentEmail });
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
