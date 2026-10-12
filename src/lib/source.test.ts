import { describe, expect, it } from "vitest";
import { parseSource, serializeSource, sourceFromQuery, sourceLabel } from "./source";

describe("visitor source", () => {
  it("an influencer story link", () => {
    const s = sourceFromQuery(new URLSearchParams("utm_source=instagram&utm_medium=story&utm_campaign=Queenie"));
    expect(s).toEqual({ source: "instagram", medium: "story", campaign: "queenie", ad: false });
    expect(parseSource(encodeURIComponent(serializeSource(s!)))).toEqual(s);
    expect(sourceLabel(s)).toBe("Story · queenie");
  });
  it("a Meta ad, with or without utm; the fbclid itself is never kept", () => {
    expect(sourceLabel(sourceFromQuery(new URLSearchParams("utm_source=meta&utm_medium=paid&utm_campaign=fr-test2&fbclid=AbC")))).toBe("Pub Meta");
    const bare = sourceFromQuery(new URLSearchParams("fbclid=AbC"));
    expect(sourceLabel(bare)).toBe("Pub Meta");
    expect(serializeSource(bare!)).not.toContain("AbC");
  });
  it("a Trybe creator's link", () => {
    expect(sourceLabel(sourceFromQuery(new URLSearchParams("trybe=AB12cd34")))).toBe("Trybe · ab12cd34");
  });

  it("no tag: direct", () => {
    expect(sourceFromQuery(new URLSearchParams("lang=fr"))).toBeNull();
    expect(sourceLabel(null)).toBe("Direct");
    expect(parseSource("")).toBeNull();
  });
});
