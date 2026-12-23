import { z } from "zod";
import { site } from "@/config/site";
import { optionalDay } from "@/modules/projects/schema";

/** Deal fields, shared by the forms (client) and the deal service (server). */

/** A money amount up to 9,999,999,999.99 (DECIMAL(12,2)), kept as a string so no precision is lost. */
export const amountSchema = (label: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/,/g, ""))
    .refine((v) => /^\d{1,10}(\.\d{1,2})?$/.test(v), `Enter the ${label} as a number, e.g. 12500`)
    .refine((v) => Number(v) > 0, `The ${label} must be more than zero`);

export const currencySchema = z.enum(site.currencies as unknown as [string, ...string[]], {
  error: "Choose a currency",
});

export const dealSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Enter what the deal is for")
      .max(160, "Keep the title under 160 characters"),
    clientId: z
      .string()
      .trim()
      .max(191)
      .transform((v) => v || null),
    leadId: z
      .string()
      .trim()
      .max(191)
      .transform((v) => v || null),
    ownerId: z
      .string()
      .trim()
      .max(191)
      .transform((v) => v || null),
    estimatedValue: amountSchema("estimated value"),
    currency: currencySchema,
    expectedCloseAt: optionalDay,
  })
  .refine((d) => d.clientId || d.leadId, {
    message: "Link the deal to a client or a lead",
    path: ["clientId"],
  });

export type DealInput = z.input<typeof dealSchema>;
