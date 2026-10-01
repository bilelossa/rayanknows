import { loadExport, MAX_UPLOAD_BYTES } from "@/lib/chat/load";
import { renameParticipants } from "@/lib/chat/rename";
import { computeStats } from "@/lib/chat/stats";
import { REPORT_LANGS, type ChatKind, type ReportLang } from "@/lib/chat/types";
import { ipHash, uploadAllowed } from "@/lib/abuse";
import { ensureSession } from "@/lib/session";
import { createRecord } from "@/lib/store";

const KINDS: ChatKind[] = ["couple", "group", "friend", "family", "work", "other"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const maxDuration = 60;

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "other") as ChatKind;
  const lang = String(form.get("lang") ?? "fr") as ReportLang;

  if (!(file instanceof File)) return Response.json({ error: "Aucun fichier reçu." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "Fichier trop lourd. Exporte la discussion « sans médias »." }, { status: 413 });
  if (!KINDS.includes(kind) || !REPORT_LANGS.includes(lang)) return Response.json({ error: "Paramètres invalides." }, { status: 400 });
  const ip = await ipHash();
  if (!(await uploadAllowed(ip))) return Response.json({ error: "Trop d'envois depuis ce réseau. Réessaie dans une heure." }, { status: 429 });

  let chat;
  try {
    chat = await loadExport(new Uint8Array(await file.arrayBuffer()));
    // Same renaming as in the wizard (aliases come from the same parser, so they match)
    const names = JSON.parse(String(form.get("names") ?? "{}")) as Record<string, string>;
    if (names && typeof names === "object") chat = renameParticipants(chat, names).chat;
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Fichier illisible." }, { status: 422 });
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
  });
  return Response.json({ id: record.id });
}
