import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env, mailEnabled } from "./env";
import { logger } from "./logger";

let transporter: Transporter | null = null;

function transport(): Transporter {
  if (!transporter) {
    const port = env.SMTP_PORT ?? 465;
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  return transporter;
}

export type MailMessage = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
};

/**
 * Sends an email if SMTP is configured. Never throws: email is best-effort and
 * must not break the request that triggered it. Returns whether it was sent.
 */
export async function sendMail(msg: MailMessage): Promise<boolean> {
  if (!mailEnabled) {
    logger.warn("mail.skipped_not_configured", { subject: msg.subject });
    return false;
  }
  try {
    await transport().sendMail({ from: env.MAIL_FROM, ...msg });
    return true;
  } catch (err) {
    logger.error("mail.send_failed", err, { subject: msg.subject });
    return false;
  }
}

/** Escapes user text for safe inclusion in an HTML email. */
export function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}
