// ── Email service: sends escalation emails through SMTP (nodemailer).
// If SMTP is not configured (or nodemailer is not installed) the email is logged
// to the server console instead, so the rest of the system keeps working in a demo.

export interface MailInput {
  to: string | string[];
  cc?: string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface MailResult {
  status: "sent" | "skipped" | "failed";
  error?: string;
}

let transporter: any = null;

function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

async function getTransporter() {
  if (transporter) return transporter;
  const nodemailer = (await import("nodemailer")).default;
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // true for 465, STARTTLS for 587
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendMail(input: MailInput): Promise<MailResult> {
  const recipients = Array.isArray(input.to) ? input.to : [input.to];
  if (recipients.length === 0) return { status: "skipped", error: "No recipients" };

  if (!smtpConfigured()) {
    console.log(
      `\n📧 [email skipped — SMTP not configured]\n   To: ${recipients.join(", ")}${input.cc?.length ? "\n   Cc: " + input.cc.join(", ") : ""}\n   Subject: ${input.subject}\n   ${input.text.split("\n").join("\n   ")}\n`
    );
    return { status: "skipped", error: "SMTP not configured" };
  }

  try {
    const mailer = await getTransporter();
    await mailer.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: recipients.join(", "),
      cc: input.cc?.length ? input.cc.join(", ") : undefined,
      subject: input.subject,
      text: input.text,
      html: input.html,
      replyTo: input.replyTo,
    });
    return { status: "sent" };
  } catch (err: any) {
    console.error("Email send failed:", err?.message ?? err);
    return { status: "failed", error: String(err?.message ?? err) };
  }
}
