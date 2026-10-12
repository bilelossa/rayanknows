// Where a visitor came from, for per-campaign results (Meta ads, influencer stories, emails…).
// proxy.ts keeps the utm of the last tagged link they clicked in the rk_src cookie (30 days, last click
// wins); the chat or portrait they send records it (chats.source / portraits.source). The raw fbclid is
// never kept, only the fact that the click came from a Meta ad.

export const SOURCE_COOKIE = "rk_src";
export const SOURCE_DAYS = 30;

export type Source = { source: string | null; medium: string | null; campaign: string | null; ad: boolean };

const clean = (v: string | null) => (v ? v.trim().toLowerCase().replace(/[^\w.-]+/g, "-").slice(0, 60) || null : null);

/** From a landing URL's query; null when the link carries no tag */
export function sourceFromQuery(params: URLSearchParams): Source | null {
  const src: Source = { source: clean(params.get("utm_source")), medium: clean(params.get("utm_medium")), campaign: clean(params.get("utm_campaign")), ad: params.has("fbclid") };
  // A Trybe creator's link (?trybe=<their link id>) without utm of its own
  if (!src.source && params.get("trybe")) Object.assign(src, { source: "trybe", campaign: clean(params.get("trybe")) });
  return src.source || src.medium || src.campaign || src.ad ? src : null;
}

export const serializeSource = (s: Source) => [s.source ?? "", s.medium ?? "", s.campaign ?? "", s.ad ? "1" : ""].join("|");

export function parseSource(value: string | null | undefined): Source | null {
  if (!value) return null;
  const [source, medium, campaign, ad] = decodeURIComponent(value).split("|");
  const s: Source = { source: source || null, medium: medium || null, campaign: campaign || null, ad: ad === "1" };
  return s.source || s.medium || s.campaign || s.ad ? s : null;
}

/** "Pub Meta", "Story · queenie", "E-mail · comeback", "Direct"… for the founder's recap */
export function sourceLabel(s: Source | null | undefined): string {
  if (!s) return "Direct";
  if (s.source === "meta" || (s.ad && !s.source)) return "Pub Meta";
  const kind = s.medium === "story" ? "Story" : s.medium === "email" || s.source === "email" ? "E-mail" : s.medium === "paid" ? "Pub" : s.source ? s.source.charAt(0).toUpperCase() + s.source.slice(1) : "Lien";
  return s.campaign ? `${kind} · ${s.campaign}` : kind;
}
