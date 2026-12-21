"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { hashIp, hitRateLimit } from "@/lib/rate-limit";
import { authenticate } from "@/modules/auth/service";
import { createSession } from "@/modules/auth/session";
import { setSessionCookie } from "@/modules/auth/session-cookie";

export type LoginState = { error: string } | undefined;

const credentials = z.object({
  email: z.string().trim().min(1).max(191),
  password: z.string().min(1).max(256),
  next: z.string().max(300).optional(),
});

const ATTEMPTS_PER_IP = 10;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

/** Only paths inside the CRM are allowed after sign-in, so the link can't send anyone to another site. */
function safeNext(next: string | undefined): string {
  if (!next || !/^\/admin(?:[/?#]|$)/.test(next) || next.startsWith("/admin/login")) return "/admin";
  return next;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = credentials.safeParse({
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
    next: formData.get("next") || undefined,
  });
  if (!parsed.success) return { error: "Enter your email and password." };

  const h = await headers();
  const ip = clientIp(h, env.TRUSTED_PROXY_HOPS);

  try {
    const rl = await hitRateLimit(`login:${hashIp(ip)}`, ATTEMPTS_PER_IP, ATTEMPT_WINDOW_MS);
    if (!rl.allowed) return { error: "Too many sign-in attempts. Please wait 15 minutes and try again." };

    const result = await authenticate(parsed.data.email, parsed.data.password, { ip });
    if (!result.ok) {
      return {
        error:
          result.reason === "locked"
            ? "This account is locked for 15 minutes after too many failed attempts."
            : "Incorrect email or password.",
      };
    }

    const { token, cookieExpiresAt } = await createSession(result.userId, {
      ip,
      userAgent: h.get("user-agent") ?? undefined,
    });
    await setSessionCookie(token, cookieExpiresAt);
  } catch (err) {
    logger.error("auth.login_error", err);
    return { error: "We couldn't sign you in right now. Please try again in a moment." };
  }

  // Outside the try: redirect() works by throwing.
  redirect(safeNext(parsed.data.next));
}
