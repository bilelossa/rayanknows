import { describe, expect, it } from "vitest";
import { redactText } from "./redact";

describe("redactText", () => {
  it("removes links, emails, codes and passwords", () => {
    expect(redactText("regarde https://instagram.com/p/xyz et www.site.fr")).toBe("regarde [lien] et [lien]");
    expect(redactText("écris-moi sur sarah.b@gmail.com")).toBe("écris-moi sur [e-mail]");
    expect(redactText("ton code c'est 482913")).toBe("ton code c'est [code]");
    expect(redactText("ma carte 4970 1234 5678 9012")).toBe("ma carte [code]");
    expect(redactText("le wifi c'est Xk9pLm2qR7!")).toBe("le wifi c'est [code]");
    expect(redactText("IBAN FR76 3000 6000 0112 3456 7890 189")).toBe("IBAN [code]");
    expect(redactText("```const a = 1```")).toBe("[code]");
    expect(redactText("le code c'est 4821")).toBe("le code c'est [code]");
    expect(redactText("mdp : soleil")).toBe("mdp : [code]");
    expect(redactText("mot de passe c'est chatbleu")).toBe("mot de passe c'est [code]");
    expect(redactText("tape 58213 stp")).toBe("tape [code] stp");
  });
  it("keeps what matters to the story", () => {
    for (const s of ["je rentre à 23h30", "rdv 18h30-19h45", "de 2023-2024 on était ensemble", "le 12/03/2024", "j'ai 25 ans", "on se voit samedi 😍", "[média] [numéro]", "en 2019 on s'est rencontrés", "le loyer c'est 1200 €", "1500 euros", "3000 balles", "12000 vues", "1.250 de plus", "le 12/03/2024 à 14:30"]) expect(redactText(s)).toBe(s);
  });
});
