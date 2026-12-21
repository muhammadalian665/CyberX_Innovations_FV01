import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { site } from "@/config/site";
import type { ContactData } from "./contact-schema";
import { DOMAIN_OPTIONS } from "./contact-schema";

/** An identical enquiry from the same email within this window is treated as a resubmit. */
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

export type CreatedLead = { id: string; duplicate: boolean };

/**
 * Stores a website enquiry as a NEW lead and records the activity in one
 * transaction, then sends alert emails (best effort, after commit).
 */
export async function createWebsiteLead(data: ContactData): Promise<CreatedLead> {
  const existing = await db.lead.findFirst({
    where: {
      email: data.email,
      message: data.message,
      createdAt: { gte: new Date(Date.now() - DUPLICATE_WINDOW_MS) },
    },
    select: { id: true },
  });
  if (existing) return { id: existing.id, duplicate: true };

  const lead = await db.$transaction(async (tx) => {
    const created = await tx.lead.create({
      data: {
        name: data.name,
        email: data.email,
        company: data.company || null,
        phone: data.phone || null,
        domain: data.domain === "NOT_SURE" ? null : data.domain,
        budgetRange: data.budget ?? null,
        message: data.message,
        source: "WEBSITE",
        status: "NEW",
      },
    });
    await tx.activity.create({
      data: {
        type: "lead.created",
        subjectType: "LEAD",
        subjectId: created.id,
        data: { source: "WEBSITE" },
      },
    });
    return created;
  });

  logger.info("lead.created", { leadId: lead.id, source: "WEBSITE" });

  // Fire and forget: alerts must never fail or delay the visitor's submission.
  void sendNewLeadAlert(lead.id, data).catch((err) =>
    logger.error("lead.alert_failed", err, { leadId: lead.id }),
  );

  return { id: lead.id, duplicate: false };
}

async function alertRecipients(): Promise<string[]> {
  const users = await db.user.findMany({
    where: { isActive: true, role: { in: ["SUPER_ADMIN", "ADMIN", "SALES_MANAGER"] } },
    select: { email: true },
  });
  const fallback = (env.LEAD_ALERT_TO ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([...users.map((u) => u.email), ...fallback])];
}

async function sendNewLeadAlert(leadId: string, data: ContactData) {
  const to = await alertRecipients();
  if (to.length === 0) {
    logger.warn("lead.alert_no_recipients", { leadId });
    return;
  }
  const domainLabel = DOMAIN_OPTIONS.find((d) => d.value === data.domain)?.label ?? data.domain;
  const url = `${env.APP_URL}/admin/leads/${leadId}`;
  const rows: Array<[string, string]> = [
    ["Name", data.name],
    ["Email", data.email],
    ["Company", data.company || "—"],
    ["Phone", data.phone || "—"],
    ["Interested in", domainLabel],
    ["Budget", data.budget ?? "—"],
  ];

  await sendMail({
    to,
    replyTo: data.email,
    subject: `New lead: ${data.name}${data.company ? ` (${data.company})` : ""}`,
    text: `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${data.message}\n\nOpen in CRM: ${url}`,
    html: `<h2 style="margin:0 0 12px">New website enquiry</h2>
<table cellpadding="4">${rows.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${escapeHtml(v)}</td></tr>`).join("")}</table>
<p style="white-space:pre-wrap">${escapeHtml(data.message)}</p>
<p><a href="${url}">Open in ${escapeHtml(site.name)} CRM</a></p>`,
  });
}
