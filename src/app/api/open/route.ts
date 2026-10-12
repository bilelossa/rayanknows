import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { keepAbCookie } from "@/lib/ab-server";
import { siteLocale } from "@/i18n";
import { setSession } from "@/lib/session";
import { getPortrait } from "@/lib/portrait/store";
import { getRecord, sessionAb } from "@/lib/store";
import { isTrybeVid, TRYBE_VID_PARAM, trybeVidCookie } from "@/lib/trybe";

// Magic link from the email: recognises this device as the owner, then opens the report
export async function GET(request: Request) {
  const url = new URL(request.url);
  // Opened in Safari/Chrome from an in-app browser: same Trybe visitor, so a creator's click still counts
  const vid = url.searchParams.get(TRYBE_VID_PARAM);
  if (isTrybeVid(vid)) {
    const c = trybeVidCookie(vid);
    (await cookies()).set(c.name, c.value, c.options);
  }
  // A portrait: same idea, its own page
  const portraitId = url.searchParams.get("p");
  if (portraitId) {
    const portrait = await getPortrait(portraitId);
    if (!portrait || url.searchParams.get("k") !== portrait.accessKey) redirect("/");
    await setSession(portrait.ownerSession);
    await keepAbCookie(await sessionAb(portrait.ownerSession));
    redirect(`/${siteLocale(portrait.lang)}/p/${portrait.id}`);
  }
  const record = await getRecord(url.searchParams.get("c") ?? "");
  if (!record || url.searchParams.get("k") !== record.accessKey) redirect("/");
  await setSession(record.ownerSession);
  // This device now shows the chat's A/B arm (its price), like the device it was sent from
  await keepAbCookie(record.ab);
  // "&to=avis" (review email): the review page that unlocks -50 %; "&to=review" (older emails): the form under the report
  const to = url.searchParams.get("to");
  if (to === "avis") redirect(`/${siteLocale(record.lang)}/c/${record.id}/avis`);
  // "&to=joker" (Joker emails): straight to the Joker under the report
  if (to === "joker") redirect(`/${siteLocale(record.lang)}/c/${record.id}#joker`);
  redirect(`/${siteLocale(record.lang)}/c/${record.id}${to === "review" ? "#review" : ""}`);
}
