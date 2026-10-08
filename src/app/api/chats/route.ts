import { ExportError, loadExport, MAX_UPLOAD_BYTES } from "@/lib/chat/load";
import { visitorSource } from "@/lib/source-server";
import { armForNewChat } from "@/lib/ab-server";
import { renameParticipants } from "@/lib/chat/rename";
import { computeStats } from "@/lib/chat/stats";
import { OFFERED_REPORT_LANGS, type ChatKind, type ReportLang } from "@/lib/chat/types";
import { ipHash, uploadAllowed } from "@/lib/abuse";
import { ensureSession } from "@/lib/session";
import { visitor } from "@/lib/visitor";
import { createRecord } from "@/lib/store";

const KINDS: ChatKind[] = ["couple", "group", "friend", "family", "work", "other"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const maxDuration = 60;

// Errors are keys of the translated messages (messages.errors), shown in the visitor's language
export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "other") as ChatKind;
  const lang = String(form.get("lang") ?? "fr") as ReportLang;

  if (!(file instanceof File)) return Response.json({ error: "noFile" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "tooBig" }, { status: 413 });
  if (!KINDS.includes(kind) || !OFFERED_REPORT_LANGS.includes(lang)) return Response.json({ error: "badParams" }, { status: 400 });
  const ip = await ipHash();
  if (!(await uploadAllowed(ip))) return Response.json({ error: "tooManyUploads" }, { status: 429 });

  let chat;
  try {
    chat = await loadExport(new Uint8Array(await file.arrayBuffer()));
    // Same renaming as in the wizard (aliases come from the same parser, so they match)
    const names = JSON.parse(String(form.get("names") ?? "{}")) as Record<string, string>;
    if (names && typeof names === "object") chat = renameParticipants(chat, names).chat;
  } catch (error) {
    return Response.json({ error: error instanceof ExportError ? error.code : "unreadable" }, { status: 422 });
  }
  const me = String(form.get("me") ?? "");
  const note = String(form.get("note") ?? "").trim().slice(0, 500);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const record = await createRecord({
    chat,
    stats: computeStats(chat),
    kind,
    lang,
    uploaderAlias: chat.participants[me] ? me : null,
    userNote: note || null,
    ownerSession: await ensureSession(),
    email: EMAIL.test(email) ? email : null,
    ipHash: ip,
    country: (await visitor()).country,
    // A/B test arm, kept on the chat for good (lib/ab.ts)
    ab: await armForNewChat(),
    // The ad, story or email that brought them (lib/source.ts)
    source: await visitorSource(),
  });
  return Response.json({ id: record.id });
}
