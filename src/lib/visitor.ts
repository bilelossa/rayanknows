import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, siteLocale } from "@/i18n";
import { currencyFor } from "./pricing";

/** Where the visitor pays from (Vercel geolocation) and the site language they use */
export async function visitor() {
  const country = (await headers()).get("x-vercel-ip-country");
  return { country, currency: currencyFor(country), locale: siteLocale((await cookies()).get(LOCALE_COOKIE)?.value) };
}
