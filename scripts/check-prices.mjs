// Prints every zone's prices in euros at today's ECB rates and flags anything under the 7 € floor.
// Run: node scripts/check-prices.mjs
import { PRICE_ZONES } from "../src/lib/pricing.ts";

const FLOOR_EUR = 7;
const { rates } = await (await fetch("https://api.frankfurter.app/latest?from=EUR")).json();
rates.EUR = 1;
rates.AED ??= rates.USD * 3.6725; // pegged to the dollar, not published by the ECB

let ok = true;
for (const [id, z] of Object.entries(PRICE_ZONES)) {
  const rate = rates[z.currency.toUpperCase()];
  const line = ["report", "followUp"].map((p) => {
    const local = z[p] / 100;
    const eur = local / rate;
    if (eur < FLOOR_EUR) ok = false;
    return `${p} ${local} ${z.currency.toUpperCase()} = ${eur.toFixed(2)} €${eur < FLOOR_EUR ? " ⚠️ under the floor" : ""}`;
  });
  console.log(id.padEnd(11), line.join("  ·  "));
}
console.log(ok ? `\nEverything is at or above ${FLOOR_EUR} €.` : `\nSome prices are under ${FLOOR_EUR} €.`);
