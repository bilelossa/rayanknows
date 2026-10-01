import { redirect } from "next/navigation";
import { setSession } from "@/lib/session";
import { getRecord } from "@/lib/store";

// Magic link from the email: recognises this device as the owner, then opens the report
export async function GET(request: Request) {
  const url = new URL(request.url);
  const record = await getRecord(url.searchParams.get("c") ?? "");
  if (!record || url.searchParams.get("k") !== record.accessKey) redirect("/");
  await setSession(record.ownerSession);
  redirect(`/c/${record.id}`);
}
