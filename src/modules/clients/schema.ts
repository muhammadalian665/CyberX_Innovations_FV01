import { z } from "zod";

/** Client and contact fields, shared by the forms (client) and the client service (server). */

const PHONE = /^[+()\-\s\d]*$/;

const phone = z
  .string()
  .trim()
  .max(40, "Keep the phone number under 40 characters")
  .regex(PHONE, "Phone can contain digits, spaces, +, - and brackets")
  .transform((v) => v || null);

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(191)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address")
  .transform((v) => v || null);

/** "example.com" is stored as "https://example.com"; anything that isn't a web address is refused. */
const website = z
  .string()
  .trim()
  .max(255, "Keep the web address under 255 characters")
  .transform((value, ctx) => {
    if (!value) return null;
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      if (!url.hostname.includes(".")) throw new Error("no domain");
      return url.pathname === "/" && !url.search && !url.hash ? url.origin : url.toString();
    } catch {
      ctx.addIssue({ code: "custom", message: "Enter a web address such as example.com" });
      return z.NEVER;
    }
  });

export const clientSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Enter the company name")
    .max(160, "Keep the name under 160 characters"),
  primaryEmail: z.string().trim().toLowerCase().max(191).email("Enter a valid email address"),
  phone,
  website,
});

export type ClientInput = z.input<typeof clientSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(120, "Keep the name under 120 characters"),
  title: z
    .string()
    .trim()
    .max(120, "Keep the job title under 120 characters")
    .transform((v) => v || null),
  email: optionalEmail,
  phone,
});

export type ContactInput = z.input<typeof contactSchema>;
