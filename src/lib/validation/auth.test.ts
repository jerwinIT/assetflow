import { describe, expect, it } from "vitest";

import { toFieldErrors } from "@/lib/action-result";

import { signInSchema, signUpSchema, workspaceSchema } from "./auth";

function errorsOf(result: { success: boolean; error?: Parameters<typeof toFieldErrors>[0] }) {
  return result.success ? {} : toFieldErrors(result.error!);
}

describe("signUpSchema", () => {
  it("accepts valid input and normalizes the email", () => {
    const parsed = signUpSchema.parse({
      name: "  Ada Demo ",
      email: "  Ada.Demo@Northwind.EXAMPLE ",
      password: "long-enough",
    });
    expect(parsed).toEqual({ name: "Ada Demo", email: "ada.demo@northwind.example", password: "long-enough" });
  });

  it("explains every missing field", () => {
    expect(errorsOf(signUpSchema.safeParse({ name: "", email: "", password: "" }))).toEqual({
      name: "Enter your name.",
      email: "Enter your email address.",
      password: "Password must be at least 8 characters.",
    });
  });

  it("rejects a malformed email and an over-long password", () => {
    const errors = errorsOf(
      signUpSchema.safeParse({ name: "Ada", email: "not-an-email", password: "x".repeat(129) }),
    );
    expect(errors.email).toMatch(/valid email/);
    expect(errors.password).toMatch(/128 characters or fewer/);
  });
});

describe("signInSchema", () => {
  it("does not reveal the password policy", () => {
    expect(errorsOf(signInSchema.safeParse({ email: "a@b.example", password: "short" }))).toEqual({});
    expect(errorsOf(signInSchema.safeParse({ email: "a@b.example", password: "" }))).toEqual({
      password: "Enter your password.",
    });
  });
});

describe("workspaceSchema", () => {
  it("trims and bounds the name", () => {
    expect(workspaceSchema.parse({ name: "  Northwind  " })).toEqual({ name: "Northwind" });
    expect(errorsOf(workspaceSchema.safeParse({ name: " a " })).name).toMatch(/at least 2/);
    expect(errorsOf(workspaceSchema.safeParse({ name: "x".repeat(81) })).name).toMatch(/80 characters/);
  });

  it("has no organizationId field (it never comes from the client)", () => {
    const parsed = workspaceSchema.parse({ name: "Northwind", organizationId: "someone-else" });
    expect(parsed).not.toHaveProperty("organizationId");
  });
});
