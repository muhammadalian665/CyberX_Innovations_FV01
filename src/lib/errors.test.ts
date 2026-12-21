import { describe, expect, it } from "vitest";
import { AppError, toActionError } from "./errors";

describe("toActionError", () => {
  it("passes AppError details through", () => {
    const r = toActionError(new AppError("VALIDATION", "Bad input", { email: ["Invalid"] }));
    expect(r).toEqual({
      ok: false,
      code: "VALIDATION",
      message: "Bad input",
      fields: { email: ["Invalid"] },
    });
  });

  it("hides unknown error details", () => {
    const r = toActionError(new Error("db password is hunter2"));
    expect(r.code).toBe("INTERNAL");
    expect(r.message).not.toContain("hunter2");
  });

  it("maps codes to HTTP status", () => {
    expect(new AppError("RATE_LIMITED", "x").status).toBe(429);
  });
});
