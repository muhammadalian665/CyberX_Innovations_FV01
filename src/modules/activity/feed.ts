import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { SubjectType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";

/** Notes and recorded history for one CRM record, merged into a single feed. */
export type FeedItem =
  | { kind: "note"; id: string; at: Date; author: string; body: string }
  | { kind: "activity"; id: string; at: Date; actor: string | null; type: string; data: Prisma.JsonValue };

export const NOTE_MAX_LENGTH = 5000;

/** Trims a note and checks its length; throws VALIDATION for an empty or oversized note. */
export function cleanNoteBody(body: string): string {
  const text = body.trim();
  if (!text) throw new AppError("VALIDATION", "Write something before saving the note.");
  if (text.length > NOTE_MAX_LENGTH) {
    throw new AppError(
      "VALIDATION",
      `Keep notes under ${NOTE_MAX_LENGTH.toLocaleString("en-GB")} characters.`,
    );
  }
  return text;
}

/** The latest notes and activity of a record, newest first. Callers check access first. */
export async function loadFeed(subjectType: SubjectType, subjectId: string, take = 200): Promise<FeedItem[]> {
  const subject = { subjectType, subjectId };
  const [notes, activities] = await Promise.all([
    db.note.findMany({
      where: subject,
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, body: true, createdAt: true, author: { select: { name: true } } },
    }),
    db.activity.findMany({
      where: subject,
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, type: true, data: true, createdAt: true, actor: { select: { name: true } } },
    }),
  ]);

  return [
    ...notes.map((n) => ({
      kind: "note" as const,
      id: n.id,
      at: n.createdAt,
      author: n.author.name,
      body: n.body,
    })),
    ...activities.map((a) => ({
      kind: "activity" as const,
      id: a.id,
      at: a.createdAt,
      actor: a.actor?.name ?? null,
      type: a.type,
      data: a.data,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
}
