"use server";

import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/modules/auth/dal";
import { deleteSession } from "@/modules/auth/session";
import { clearSessionCookie, readSessionCookie } from "@/modules/auth/session-cookie";

/** Ends this browser's session: the database row and the cookie. */
export async function logout(): Promise<void> {
  const token = await readSessionCookie();
  if (token) {
    const user = await getCurrentUser();
    await deleteSession(token);
    if (user) await audit({ action: "auth.logout", actorId: user.id, entity: "user", entityId: user.id });
  }
  await clearSessionCookie();
  redirect("/admin/login");
}
