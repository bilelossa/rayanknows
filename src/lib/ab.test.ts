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
  it("both arms come up", () => {
    const seen = new Set(Array.from({ length: 200 }, () => serializeAb(randomAb())));
    expect(seen.size).toBe(4);
  });
});

describe("report prices per arm", () => {
  it("euro zone: 10,99 / 12,99 / 14,99, struck at 16,99", () => {
    expect(priceOf("report", "FR", "low").amount).toBe(1099);
    expect(priceOf("report", "FR").amount).toBe(1299);
    expect(priceOf("report", "FR", "high").amount).toBe(1499);
    expect(reportLaunchOf("FR", "high").was).toBe(1699);
  });
  it("every zone: low < regular < high < struck price, same currency", () => {
    for (const [id, z] of Object.entries(PRICE_ZONES)) {
      expect(z.reportLow, id).toBeLessThan(z.report);
      expect(z.report, id).toBeLessThan(z.reportHigh);
      expect(z.reportHigh, id).toBeLessThan(z.reportWas);
    }
  });
  it("follow-ups are not part of the test", () => {
    expect(priceOf("followUp", "FR", "high").amount).toBe(priceOf("followUp", "FR").amount);
  });
  it("the portrait takes off the report price this person was offered", () => {
    expect(portraitPriceOf("FR", true, "low").amount).toBe(2999 - 1099);
    expect(portraitPriceOf("FR", true, "high").amount).toBe(2999 - 1499);
    expect(portraitPriceOf("FR", false, "high").amount).toBe(2999);
  });
});
