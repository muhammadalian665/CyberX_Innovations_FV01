import { z } from "zod";

/** Shared between the contact form (client) and the server action. */
export const DOMAIN_OPTIONS = [
  { value: "DEVELOPMENT", label: "Development" },
  { value: "GROWTH_SALES", label: "Growth & Sales" },
  { value: "MARKETING", label: "Marketing" },
  { value: "NOT_SURE", label: "Not sure yet" },
] as const;

export const BUDGET_OPTIONS = [
  "Under $2,000",
  "$2,000 – $5,000",
  "$5,000 – $15,000",
  "$15,000 – $50,000",
  "$50,000+",
  "Not sure yet",
] as const;

const FREE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "10minutemail.com",
  "guerrillamail.com",
]);

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(191)
    .email("Please enter a valid email address")
    .refine((v) => !FREE_EMAIL_DOMAINS.has(v.split("@")[1] ?? ""), "Please use a permanent email address"),
  company: z.string().trim().max(160).optional().default(""),
  phone: z
    .string()
    .trim()
    .max(40)
    .regex(/^[+()\-\s\d]*$/, "Phone can contain digits, spaces, +, - and brackets")
    .optional()
    .default(""),
  domain: z.enum(["DEVELOPMENT", "GROWTH_SALES", "MARKETING", "NOT_SURE"], {
    error: "Please choose what you need help with",
  }),
  budget: z.enum(BUDGET_OPTIONS).optional(),
  message: z
    .string()
    .trim()
    .min(20, "Please tell us a little more (at least 20 characters)")
    .max(5000, "Please keep it under 5,000 characters"),
  consent: z.literal(true, { error: "Please accept the privacy policy" }),
  // Spam signals, checked on the server only.
  website: z.string().max(0).optional().default(""), // honeypot: must stay empty
  startedAt: z.coerce.number().int().positive(),
});

export type ContactInput = z.input<typeof contactSchema>;
export type ContactData = z.output<typeof contactSchema>;

/** A real person takes more than a few seconds to fill the form. */
export const MIN_FILL_MS = 3000;

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
