import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { logger } from "./logger";

export type AuditEntry = {
  action: string;
  actorId?: string | null;
  entity: string;
  entityId?: string | null;
  ip?: string | null;
  diff?: Prisma.InputJsonValue;
};

/**
 * Appends to the audit log. A failed write is logged rather than thrown, so
 * auditing never breaks the action it records.
 */
export async function audit(entry: AuditEntry): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        action: entry.action,
        actorId: entry.actorId ?? null,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        ip: entry.ip ? entry.ip.slice(0, 45) : null,
        diff: entry.diff,
      },
    });
  } catch (err) {
    logger.error("audit.write_failed", err, { action: entry.action });
  }
}
