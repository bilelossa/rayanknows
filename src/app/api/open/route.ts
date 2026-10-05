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
  // "&to=review" (review request email) lands directly on the review form
  const anchor = url.searchParams.get("to") === "review" ? "#review" : "";
  redirect(`/${siteLocale(record.lang)}/c/${record.id}${anchor}`);
}
