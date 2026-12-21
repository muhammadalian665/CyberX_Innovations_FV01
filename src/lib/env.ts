import "server-only";
import { z } from "zod";

/**
 * Validates environment variables once, when this module is first imported.
 * The app refuses to start with a missing or invalid required setting
 * instead of failing later at random.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .url()
    .refine((v) => v.startsWith("mysql://"), "must be a mysql:// URL"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(32, "must be at least 32 characters"),
  // Reverse proxies between the visitor and the app; decides which X-Forwarded-For entry is trusted.
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).max(5).default(1),

  // Optional: email alerts are switched off until these are set.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  // Comma-separated fallback recipients for new-lead alerts (used when no CRM users exist yet).
  LEAD_ALERT_TO: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

export const env = load();

export const mailEnabled = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS && env.MAIL_FROM);
