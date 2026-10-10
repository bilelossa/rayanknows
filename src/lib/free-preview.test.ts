import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("./store", () => ({ db: () => ({}) }));
import { normalizeEmail } from "./free-preview";

describe("normalizeEmail", () => {
  it("one mailbox, whatever the spelling", () => {
    expect(normalizeEmail(" Sarah.B+test@Gmail.com ")).toBe("sarahb@gmail.com");
    expect(normalizeEmail("sarahb@googlemail.com")).toBe("sarahb@gmail.com");
    expect(normalizeEmail("sarah.b+x@outlook.fr")).toBe("sarah.b@outlook.fr");
  });
  it("nothing usable", () => {
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail("nope")).toBeNull();
  });
});
