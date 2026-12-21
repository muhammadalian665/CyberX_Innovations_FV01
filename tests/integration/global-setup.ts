import { execSync } from "node:child_process";

/**
 * Brings the test database up to date with the migrations before the run.
 * The database is never dropped: each test cleans up the rows it creates.
 */
export default function setup() {
  const name = new URL(process.env.DATABASE_URL ?? "mysql://invalid").pathname.slice(1);
  if (!name.endsWith("_test")) {
    throw new Error(
      `Refusing to run integration tests against "${name}": the database name must end with _test.`,
    );
  }
  execSync("npx prisma migrate deploy", { stdio: "inherit", env: { ...process.env } });
}
