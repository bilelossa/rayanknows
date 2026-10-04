import { randomUUID } from "node:crypto";
import { ipHash, uploadAllowed } from "@/lib/abuse";
import { MAX_CHATS } from "@/lib/portrait/types";
import { ensureSession } from "@/lib/session";
import { db } from "@/lib/store";

// Several big conversations together exceed what a request may carry (4.5 MB on Vercel), so the
// browser puts each file straight into storage with a one-time signed URL, then sends only the keys.
export async function POST(request: Request) {
  const { count } = (await request.json().catch(() => ({}))) as { count?: number };
  if (!Number.isInteger(count) || count! < 1 || count! > MAX_CHATS) return Response.json({ error: "badParams" }, { status: 400 });
  if (!(await uploadAllowed(await ipHash()))) return Response.json({ error: "tooManyUploads" }, { status: 429 });
  const session = await ensureSession();
  const uploads = [];
  for (let i = 0; i < count!; i++) {
    const key = `incoming/${session}/${randomUUID()}`;
    const { data, error } = await db().storage.from("chats").createSignedUploadUrl(key);
    if (error || !data) return Response.json({ error: "uploadFailed" }, { status: 500 });
    uploads.push({ key, url: data.signedUrl });
  }
  return Response.json({ uploads });
}
