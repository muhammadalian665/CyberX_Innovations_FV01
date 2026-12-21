import { describe, expect, it } from "vitest";
import { contactSchema, fieldErrors } from "./contact-schema";

const valid = {
  name: "Ayesha Khan",
  email: "Ayesha@Example.com",
  company: "Example Ltd",
  phone: "+92 300 1234567",
  domain: "DEVELOPMENT",
  budget: "$5,000 – $15,000",
  message: "We need a customer portal connected to our existing ERP system.",
  consent: true,
  website: "",
  startedAt: Date.now() - 10_000,
};

describe("contactSchema", () => {
  it("accepts a complete enquiry and normalises email", () => {
    const r = contactSchema.parse(valid);
    expect(r.email).toBe("ayesha@example.com");
  });

  it("allows optional company, phone and budget to be empty", () => {
    const r = contactSchema.safeParse({ ...valid, company: "", phone: "", budget: undefined });
    expect(r.success).toBe(true);
  });

  it("rejects missing required fields with field-level messages", () => {
    const r = contactSchema.safeParse({
      ...valid,
      name: "",
      email: "nope",
      message: "short",
      domain: undefined,
    });
    expect(r.success).toBe(false);
    const f = fieldErrors(r.error!);
    expect(Object.keys(f).sort()).toEqual(["domain", "email", "message", "name"]);
  });

  it("requires consent", () => {
    expect(contactSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });

  it("rejects a filled honeypot", () => {
    expect(contactSchema.safeParse({ ...valid, website: "http://spam" }).success).toBe(false);
  });

  it("rejects disposable email domains and bad phone characters", () => {
    expect(contactSchema.safeParse({ ...valid, email: "x@mailinator.com" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, phone: "call me<script>" }).success).toBe(false);
  });

  it("rejects an unknown budget value", () => {
    expect(contactSchema.safeParse({ ...valid, budget: "a million" }).success).toBe(false);
  });
});
