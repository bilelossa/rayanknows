import { redirect } from "next/navigation";
import { siteLocale } from "@/i18n";
import { setSession } from "@/lib/session";
import { getRecord } from "@/lib/store";

// Magic link from the email: recognises this device as the owner, then opens the report
export async function GET(request: Request) {
  const url = new URL(request.url);
  const record = await getRecord(url.searchParams.get("c") ?? "");
  if (!record || url.searchParams.get("k") !== record.accessKey) redirect("/");
  await setSession(record.ownerSession);
  // "&to=review" (review request email) lands directly on the review form
  const anchor = url.searchParams.get("to") === "review" ? "#review" : "";
  redirect(`/${siteLocale(record.lang)}/c/${record.id}${anchor}`);
}
