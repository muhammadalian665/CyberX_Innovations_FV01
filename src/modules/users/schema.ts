import { z } from "zod";
import { RoleKey } from "@/generated/prisma/enums";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

/** Team member fields, shared by the forms (client) and the user service (server). */
export const teamMemberSchema = z.object({
  name: z.string().trim().min(2, "Enter their name").max(120, "Keep the name under 120 characters"),
  email: z.string().trim().toLowerCase().max(191).email("Enter a valid email address"),
  role: z.enum(RoleKey, { error: "Choose a role" }),
});

export type TeamMemberInput = z.input<typeof teamMemberSchema>;

export const newPasswordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH, "That password is too long");
