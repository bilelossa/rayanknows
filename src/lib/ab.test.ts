import { describe, expect, it } from "vitest";
import { parseAb, priceArmOf, randomAb, serializeAb, showsPrice } from "./ab";
import { PRICE_ZONES, portraitPriceOf, priceOf, reportLaunchOf } from "./pricing";

describe("A/B arms", () => {
  it("round-trips and rejects junk", () => {
    for (let i = 0; i < 50; i++) {
      const ab = randomAb();
      expect(parseAb(serializeAb(ab))).toEqual(ab);
    }
    expect(parseAb("cheap.shown")).toBeNull();
    expect(parseAb("")).toBeNull();
    expect(parseAb(null)).toBeNull();
  });
  it("chats from before the test keep the regular price, shown", () => {
    expect(priceArmOf(null)).toBeNull();
    expect(showsPrice(null)).toBe(true);
    expect(showsPrice(parseAb("low.hidden"))).toBe(false);
  });
  it("while the test is off, chats sent during it pay the regular price too", () => {
    expect(priceArmOf(parseAb("high.shown"))).toBeNull();
    expect(priceArmOf(parseAb("low.hidden"))).toBeNull();
  });
  it("both arms come up", () => {
    const seen = new Set(Array.from({ length: 200 }, () => serializeAb(randomAb())));
    expect(seen.size).toBe(4);
  });
});

describe("report prices per arm", () => {
  it("euro zone since the 15 Oct 2026 price cut: 8,49 / 9,99 / 11,49, no struck price", () => {
    expect(priceOf("report", "FR", "low").amount).toBe(849);
    expect(priceOf("report", "FR").amount).toBe(999);
    expect(priceOf("report", "FR", "high").amount).toBe(1149);
    expect(reportLaunchOf("FR").was).toBe(999);
  });
  it("every zone: low < regular < high, and no struck price", () => {
    for (const [id, z] of Object.entries(PRICE_ZONES)) {
      expect(z.reportLow, id).toBeLessThan(z.report);
      expect(z.report, id).toBeLessThan(z.reportHigh);
      expect(z.reportWas, id).toBe(z.report);
    }
  });
  it("follow-ups are not part of the test", () => {
    expect(priceOf("followUp", "FR", "high").amount).toBe(priceOf("followUp", "FR").amount);
  });
  it("the portrait takes off the report price this person was offered", () => {
    expect(portraitPriceOf("FR", true, "low").amount).toBe(2499 - 849);
    expect(portraitPriceOf("FR", true, "high").amount).toBe(2499 - 1149);
    expect(portraitPriceOf("FR", true).amount).toBe(2499 - 999);
    expect(portraitPriceOf("FR", false, "high").amount).toBe(2499);
  });
});
