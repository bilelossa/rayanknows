import { NextResponse, type NextRequest } from "next/server";
import { serializeSource, SOURCE_COOKIE, SOURCE_DAYS, sourceFromQuery } from "./lib/source";
import { AB_COOKIE, AB_TEST, parseAb, randomAb, serializeAb } from "./lib/ab";
import { isTrybeVid, TRYBE_VID_PARAM, trybeVidCookie } from "./lib/trybe";
import { browserLocale, isLocale, LOCALE_COOKIE, localePath, pickLocale } from "./i18n/locales";

// Every page lives under /fr, /en, /es, /it, /pt, /de. A bare path (/, /c/123, links in old
// emails, Stripe's return) is sent to the visitor's language: the one they picked before, else
// their browser's, else their country's (Vercel geolocation), else English.

const YEAR = 60 * 60 * 24 * 365;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  if (isLocale(first)) {
    // The English ads run in many countries but link to /en: a visitor whose phone speaks another of our
    // languages (German, Italian, Portuguese, Turkish…) lands in it, utm and fbclid kept. Only ad clicks,
    // so someone who picks English on purpose stays in English.
    const fromAd = request.nextUrl.searchParams.get("utm_source") === "meta" || request.nextUrl.searchParams.has("fbclid");
    const spoken = first === "en" && fromAd ? browserLocale(request.headers.get("accept-language")) : null;
    if (spoken && spoken !== "en") {
      const url = request.nextUrl.clone();
      url.pathname = localePath(spoken, pathname.slice(3) || "/");
      return NextResponse.redirect(url);
    }
    const headers = new Headers(request.headers);
    headers.set("x-rk-locale", first);
    // A/B test: a new visitor gets their arm on the first page, already visible to that page's render
    const ab = AB_TEST && !parseAb(request.cookies.get(AB_COOKIE)?.value) ? serializeAb(randomAb()) : null;
    if (ab) headers.set("cookie", [request.headers.get("cookie"), `${AB_COOKIE}=${ab}`].filter(Boolean).join("; "));
    const response = NextResponse.next({ request: { headers } });
    // Where they came from (an ad, an influencer's story, an email): the last tagged link wins
    const source = sourceFromQuery(request.nextUrl.searchParams);
    if (source) response.cookies.set(SOURCE_COOKIE, encodeURIComponent(serializeSource(source)), { path: "/", maxAge: SOURCE_DAYS * 86400, sameSite: "lax" });
    if (ab) response.cookies.set(AB_COOKIE, ab, { path: "/", maxAge: YEAR, sameSite: "lax" });
    // Reopened in Safari/Chrome from Instagram or TikTok: same Trybe visitor, so a creator's click still counts
    const vid = request.nextUrl.searchParams.get(TRYBE_VID_PARAM);
    if (isTrybeVid(vid)) {
      const c = trybeVidCookie(vid);
      response.cookies.set(c.name, c.value, c.options);
    }
    // The language of the last page visited becomes the default (ads link straight to /de, /es…)
    if (request.cookies.get(LOCALE_COOKIE)?.value !== first) {
      response.cookies.set(LOCALE_COOKIE, first, { path: "/", maxAge: YEAR, sameSite: "lax" });
    }
    return response;
  }

  const locale = pickLocale({
    cookie: request.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: request.headers.get("accept-language"),
    country: request.headers.get("x-vercel-ip-country"),
  });
  const url = request.nextUrl.clone();
  url.pathname = localePath(locale, pathname);
  url.search = search;
  return NextResponse.redirect(url);
}

export const config = {
  // Pages only: not the API, the dashboard, dev tools, Next internals or files (images, video, icons)
  matcher: ["/((?!api|admin|dev|_next|.*\\..*).*)"],
};
