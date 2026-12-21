/**
 * Creates the first SUPER_ADMIN when none exists; does nothing once one does,
 * so it is safe to run on every deploy. The credentials come from the
 * environment of the shell running it and are never stored in the repository:
 *
 *   SEED_ADMIN_EMAIL     the administrator's email
 *   SEED_ADMIN_PASSWORD  at least 12 characters; change it after first sign-in
 *   SEED_ADMIN_NAME      optional display name
 *
 * Run with: npm run db:seed
 */
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";
import { poolConfigFromUrl } from "../src/lib/db-config";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/password";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const db = new PrismaClient({ adapter: new PrismaMariaDb(poolConfigFromUrl(url, 1)) });

  try {
    if ((await db.user.count({ where: { role: "SUPER_ADMIN" } })) > 0) {
      console.log("A super admin already exists. Nothing to do.");
      return;
    }

    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ?? "";
    const password = process.env.SEED_ADMIN_PASSWORD ?? "";
    const name = process.env.SEED_ADMIN_NAME?.trim() || "Administrator";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Set SEED_ADMIN_EMAIL to the first administrator's email address.");
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Set SEED_ADMIN_PASSWORD to at least ${MIN_PASSWORD_LENGTH} characters.`);
    }

    const user = await db.user.create({
      data: { email, name, passwordHash: await hashPassword(password), role: "SUPER_ADMIN" },
      select: { id: true, email: true },
    });
    await db.auditLog.create({ data: { action: "user.seeded", entity: "user", entityId: user.id } });
    console.log(`Created super admin ${user.email}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
