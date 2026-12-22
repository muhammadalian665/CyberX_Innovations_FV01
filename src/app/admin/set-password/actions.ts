"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { hashIp, hitRateLimit } from "@/lib/rate-limit";
import { inspectToken, setPasswordWithToken } from "@/modules/users/service";

const tokenSchema = z.string().min(20).max(100);

/** Links are long random tokens, but every check is still rate limited per address. */
async function allowAttempt(): Promise<{ ip: string; allowed: boolean }> {
  const ip = clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
  const { allowed } = await hitRateLimit(`set-password:${hashIp(ip)}`, 30, 15 * 60 * 1000);
  return { ip, allowed };
}

export type LinkInfo = { name: string; email: string; purpose: "INVITE" | "PASSWORD_RESET" } | null;

export async function checkSetPasswordLink(token: string): Promise<LinkInfo> {
  const parsed = tokenSchema.safeParse(token);
  if (!parsed.success) return null;
  const { allowed } = await allowAttempt();
  if (!allowed) return null;
  return inspectToken(parsed.data);
}

export type SetPasswordState = { error: string; fields?: Record<string, string> } | undefined;

export async function setPasswordFromLink(
  _prev: SetPasswordState,
  formData: FormData,
): Promise<SetPasswordState> {
  const token = tokenSchema.safeParse(formData.get("token"));
  const password = String(formData.get("password") ?? "");
  if (!token.success) return { error: "This link isn't valid. Ask an administrator to send you a new one." };
  if (password !== String(formData.get("confirm") ?? "")) {
    return { error: "The passwords don't match.", fields: { confirm: "Type the same password again" } };
  }

  try {
    const { ip, allowed } = await allowAttempt();
    if (!allowed) return { error: "Too many attempts. Please wait 15 minutes and try again." };
    await setPasswordWithToken(token.data, password, { ip });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return {
        error: "Please choose a longer password.",
        fields: { password: err.issues[0]?.message ?? "" },
      };
    }
    if (err instanceof AppError) return { error: err.message };
    logger.error("auth.set_password_failed", err);
    return { error: "We couldn't save your password right now. Please try again in a moment." };
  }
  redirect("/admin/login?password=set");
}
