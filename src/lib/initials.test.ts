import { describe, expect, it } from "vitest";

import { initials } from "./initials";

describe("initials", () => {
  it("takes the first letters of the first and last words", () => {
    expect(initials("Maya Santos")).toBe("MS");
    expect(initials("Ana Maria de la Cruz")).toBe("AC");
  });

  it("gives one letter for a single word and uppercases", () => {
    expect(initials("maya")).toBe("M");
  });

  it("ignores extra whitespace", () => {
    expect(initials("  grace   hopper ")).toBe("GH");
  });

  it("keeps non-ASCII letters whole", () => {
    expect(initials("Élodie Ørsted")).toBe("ÉØ");
  });

  it("falls back to ? for an empty name", () => {
    expect(initials("   ")).toBe("?");
  });
});
