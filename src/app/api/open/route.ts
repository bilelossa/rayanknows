import { redirect } from "next/navigation";
import { siteLocale } from "@/i18n";
import { setSession } from "@/lib/session";
import { getPortrait } from "@/lib/portrait/store";
import { getRecord } from "@/lib/store";

// Magic link from the email: recognises this device as the owner, then opens the report
export async function GET(request: Request) {
  const url = new URL(request.url);
  // A portrait: same idea, its own page
  const portraitId = url.searchParams.get("p");
  if (portraitId) {
    const portrait = await getPortrait(portraitId);
    if (!portrait || url.searchParams.get("k") !== portrait.accessKey) redirect("/");
    await setSession(portrait.ownerSession);
    redirect(`/${siteLocale(portrait.lang)}/p/${portrait.id}`);
  }
  const record = await getRecord(url.searchParams.get("c") ?? "");
  if (!record || url.searchParams.get("k") !== record.accessKey) redirect("/");
  await setSession(record.ownerSession);
  // "&to=avis" (review email): the review page that unlocks -50 %; "&to=review" (older emails): the form under the report
  const to = url.searchParams.get("to");
  if (to === "avis") redirect(`/${siteLocale(record.lang)}/c/${record.id}/avis`);
  redirect(`/${siteLocale(record.lang)}/c/${record.id}${to === "review" ? "#review" : ""}`);
}
