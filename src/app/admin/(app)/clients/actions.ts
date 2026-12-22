"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ClientStatus } from "@/generated/prisma/enums";
import { clientIp } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { toActionError, type ActionResult } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { requireUser } from "@/modules/auth/dal";
import type { ClientInput, ContactInput } from "@/modules/clients/schema";
import {
  addClientNote,
  addContact,
  archiveClient,
  convertLeadToClient,
  createClient,
  removeContact,
  setClientStatus,
  setPrimaryContact,
  updateClient,
  updateContact,
} from "@/modules/clients/service";

const idSchema = z.string().min(1).max(191);

async function requestIp() {
  return clientIp(await headers(), env.TRUSTED_PROXY_HOPS);
}

type Failure = Extract<ActionResult, { ok: false }>;

function failure(err: unknown): Failure {
  if (err instanceof z.ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of err.issues) {
      (fields[issue.path.length ? issue.path.join(".") : "form"] ??= []).push(issue.message);
    }
    return { ok: false, code: "VALIDATION", message: "Please check the highlighted fields.", fields };
  }
  const result = toActionError(err);
  if (result.code === "INTERNAL") logger.error("clients.action_failed", err);
  return result;
}

function refreshCrm() {
  revalidatePath("/admin", "layout");
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

/* requireUser() stays outside the try blocks: it redirects to sign-in by throwing. */

export type FormState = { error?: Failure } | undefined;

export async function createClientFromForm(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  let id: string;
  try {
    const contactName = text(formData, "contactName").trim();
    id = await createClient(
      user,
      {
        client: {
          companyName: text(formData, "companyName"),
          primaryEmail: text(formData, "primaryEmail"),
          phone: text(formData, "phone"),
          website: text(formData, "website"),
        },
        contact: contactName
          ? {
              name: contactName,
              title: text(formData, "contactTitle"),
              email: text(formData, "contactEmail") || text(formData, "primaryEmail"),
              phone: text(formData, "contactPhone"),
            }
          : null,
      },
      { ip: await requestIp() },
    );
  } catch (err) {
    return { error: failure(err) };
  }
  refreshCrm();
  redirect(`/admin/clients/${id}`);
}

export async function saveClientDetails(clientId: string, input: ClientInput): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await updateClient(user, idSchema.parse(clientId), input, { ip: await requestIp() });
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function changeClientStatus(clientId: string, status: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await setClientStatus(user, idSchema.parse(clientId), z.enum(ClientStatus).parse(status), {
      ip: await requestIp(),
    });
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function archiveClientAndReturn(clientId: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await archiveClient(user, idSchema.parse(clientId), { ip: await requestIp() });
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  redirect("/admin/clients");
}

export async function addClientContact(clientId: string, input: ContactInput): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await addContact(user, idSchema.parse(clientId), input);
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function saveClientContact(contactId: string, input: ContactInput): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await updateContact(user, idSchema.parse(contactId), input);
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function makePrimaryContact(contactId: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await setPrimaryContact(user, idSchema.parse(contactId));
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function deleteClientContact(contactId: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await removeContact(user, idSchema.parse(contactId));
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function addNoteToClient(clientId: string, body: string): Promise<ActionResult> {
  const user = await requireUser();
  try {
    await addClientNote(user, idSchema.parse(clientId), z.string().max(20_000).parse(body));
  } catch (err) {
    return failure(err);
  }
  refreshCrm();
  return { ok: true, data: undefined };
}

export async function convertLeadFromForm(
  leadId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  let clientId: string;
  try {
    const mode = text(formData, "mode");
    const result = await convertLeadToClient(
      user,
      idSchema.parse(leadId),
      mode === "existing"
        ? { mode: "existing", clientId: idSchema.parse(text(formData, "clientId")) }
        : { mode: "new", companyName: text(formData, "companyName") },
      { ip: await requestIp() },
    );
    clientId = result.clientId;
  } catch (err) {
    return { error: failure(err) };
  }
  refreshCrm();
  redirect(`/admin/clients/${clientId}`);
}
