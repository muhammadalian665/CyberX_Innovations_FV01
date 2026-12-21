"use server";

import { headers } from "next/headers";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { hashIp, hitRateLimit } from "@/lib/rate-limit";
import { contactSchema, fieldErrors, MIN_FILL_MS, type ContactInput } from "@/modules/leads/contact-schema";
import { createWebsiteLead } from "@/modules/leads/service";

export type ContactResult = { ok: true } | { ok: false; message: string; fields?: Record<string, string[]> };

const LIMIT = 5; // submissions
const WINDOW_MS = 60 * 60 * 1000; // per hour per IP

export async function submitContact(input: ContactInput): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error);
    // A filled honeypot means a bot: answer like a success so it learns nothing.
    if (fields.website) return { ok: true };
    return { ok: false, message: "Please check the highlighted fields.", fields };
  }
  const data = parsed.data;

  // Submitted faster than a person could type: silently accept, store nothing.
  if (Date.now() - data.startedAt < MIN_FILL_MS) {
    logger.warn("contact.too_fast");
    return { ok: true };
  }

  try {
    const ip = clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
    const rl = await hitRateLimit(`contact:${hashIp(ip)}`, LIMIT, WINDOW_MS);
    if (!rl.allowed) {
      return {
        ok: false,
        message: "You've sent several messages recently. Please try again later or email us directly.",
      };
    }

    await createWebsiteLead(data);
    return { ok: true };
  } catch (err) {
    logger.error("contact.submit_failed", err);
    return {
      ok: false,
      message: "We couldn't send your message right now. Please try again in a moment or email us directly.",
    };
  }
}
