import { defineConfig } from "vitest/config";
import path from "node:path";
import { config as loadEnv } from "dotenv";

// Integration tests hit a real MySQL database: DATABASE_URL with "_test" appended to the name.
loadEnv();
const url = new URL(process.env.DATABASE_URL ?? "mysql://root@localhost:3306/cyberx");
if (!url.pathname.endsWith("_test")) url.pathname = `${url.pathname}_test`;
process.env.DATABASE_URL = url.toString();
process.env.SESSION_SECRET ??= "integration-test-secret-integration-test-secret";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["tests/integration/global-setup.ts"],
    fileParallelism: false,
    alias: { "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts") },
  },
});
