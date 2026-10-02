import { NextResponse, type NextRequest } from "next/server";
import { isLocale, LOCALE_COOKIE, localePath, pickLocale } from "./i18n/locales";

// Every page lives under /fr, /en, /es, /it, /pt, /de. A bare path (/, /c/123, links in old
// emails, Stripe's return) is sent to the visitor's language: the one they picked before, else
// their browser's, else their country's (Vercel geolocation), else English.

const YEAR = 60 * 60 * 24 * 365;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const first = pathname.split("/")[1];

  if (isLocale(first)) {
    const headers = new Headers(request.headers);
    headers.set("x-rk-locale", first);
    const response = NextResponse.next({ request: { headers } });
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
