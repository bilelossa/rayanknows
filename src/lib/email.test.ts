import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
// Tests have no "@/" alias: the real copy, by its relative path
vi.mock("@/i18n", () => import("../i18n"));
vi.mock("@/i18n/campaigns", () => import("../i18n/campaigns"));
vi.mock("@/i18n/creators", () => import("../i18n/creators"));
import { comeBackEmail, hesitationEmail } from "./email";

describe("hesitation email", () => {
  it("asks one question, answered by replying: no button, the four choices one per line, an unsubscribe link", () => {
    const { subject, html, text } = hesitationEmail({ to: "lea@example.com", lang: "fr" });
    expect(subject).toBe("Je peux te poser une question ?");
    expect(html).not.toContain("<a href=\"http://localhost:3000/api/open");
    expect(html).toContain("Tu peux juste me répondre avec un chiffre :<br>1. Le prix<br>2. L'aperçu m'a suffi");
    expect(html).toContain("/api/unsubscribe?e=lea%40example.com");
    expect(text).toContain("1. Le prix\n2. L'aperçu m'a suffi\n3. Je voulais juste tester\n4. Autre chose (dis-moi quoi)");
    expect(text).not.toContain("ChatGPT");
    expect(text).not.toContain("api/open");
  });
  it("speaks the person's language, English for the others", () => {
    expect(hesitationEmail({ to: "a@b.co", lang: "tr" }).subject).toBe("Sana bir şey sorabilir miyim?");
    expect(hesitationEmail({ to: "a@b.co", lang: "es" }).subject).toBe("¿Te puedo hacer una pregunta?");
    expect(hesitationEmail({ to: "a@b.co", lang: "en" }).subject).toBe("Can I ask you something?");
    expect(hesitationEmail({ to: "a@b.co", lang: "it" }).subject).toBe("Can I ask you something?");
  });
});

describe("emails with a button", () => {
  it("still have it", () => {
    const { html, text } = comeBackEmail({ to: "a@b.co", chatId: "c1", accessKey: "k1", names: "Léa & Yanis", lang: "fr", preview: "# Titre\n\nTexte", totalMessages: 1200, price: "9,99 €", was: null });
    expect(html).toContain("/api/open?c=c1&k=k1");
    expect(text).toContain("/api/open?c=c1&k=k1");
  });
});
