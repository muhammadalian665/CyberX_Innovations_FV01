"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { hitRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/modules/auth/dal";
import { readSessionCookie } from "@/modules/auth/session-cookie";
import { changeOwnPassword } from "@/modules/users/service";

export type ChangePasswordState =
  | { status: "idle" }
  | { status: "saved" }
  | { status: "error"; message: string; fields?: Record<string, string> };

export async function changePassword(
  _prev: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const user = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("password") ?? "");
  if (next !== String(formData.get("confirm") ?? "")) {
    return {
      status: "error",
      message: "The new passwords don't match.",
      fields: { confirm: "Type the same password again" },
    };
  }

  try {
    // Guessing the current password from a stolen session is slowed to five tries per 15 minutes.
    const { allowed } = await hitRateLimit(`password-change:${user.id}`, 5, 15 * 60 * 1000);
    if (!allowed)
      return { status: "error", message: "Too many attempts. Please wait 15 minutes and try again." };
    const token = await readSessionCookie();
    if (!token) return { status: "error", message: "Your session has ended. Sign in again." };
    await changeOwnPassword(user, current, next, token, {
      ip: clientIp(await headers(), env.TRUSTED_PROXY_HOPS),
    });
    return { status: "saved" };
  } catch (err) {
    if (err instanceof z.ZodError) {
      return {
        status: "error",
        message: "Please choose a longer password.",
        fields: { password: err.issues[0]?.message ?? "" },
      };
    }
    if (err instanceof AppError) return { status: "error", message: err.message };
    logger.error("account.password_change_failed", err);
    return { status: "error", message: "We couldn't change your password right now. Please try again." };
  }
}
