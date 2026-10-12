// Trybe (creator platform): creators are paid a share of the sales their links bring.
// The pixel (components/trybe-pixel.tsx) gives each browser a visitor id in the ugc_vid_<store> cookie and
// tells Trybe when it arrived through a creator's link (?trybe=…). The checkout carries that id in its
// metadata, and a confirmed card payment is sent to Trybe's orders API with it (lib/payments.ts): Trybe
// matches it to the creator's click and pays their commission. Visitors who refused ad cookies are left out.

export const TRYBE_PIXEL_CODE = "px_c9615b7c660f";
export const TRYBE_STORE_ID = "db1cbd0a-6d0b-4a5c-af6e-b0bcd6d2b35a";
/** Served from our own subdomain (CNAME to Trybe), so ad blockers leave it alone */
export const TRYBE_DOMAIN = "track.rayanknows.com";
export const TRYBE_VID_COOKIE = `ugc_vid_${TRYBE_STORE_ID}`;
/** Query parameter that carries the visitor id when the site reopens in Safari/Chrome from an in-app browser */
export const TRYBE_VID_PARAM = "tv";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isTrybeVid = (v: string | null | undefined): v is string => !!v && UUID.test(v);

/** The pixel's own cookie, set again on the browser the visitor moved to (same id: the creator's click follows) */
export const trybeVidCookie = (vid: string) =>
  ({ name: TRYBE_VID_COOKIE, value: vid, options: { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" as const, domain: ".rayanknows.com" } });
