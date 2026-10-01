import { generatePreview } from "@/lib/ai/pipeline";
import { ipHash, previewAllowed } from "@/lib/abuse";
import { ownedRecord } from "@/lib/access";
import { loadChat, updateRecord } from "@/lib/store";

export const maxDuration = 120;

export async function POST(_request: Request, ctx: RouteContext<"/api/chats/[id]/preview">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record) return Response.json({ error: "Conversation introuvable." }, { status: 404 });

  // One preview per upload: regenerating would let people farm free reads
  if (record.preview) return Response.json({ preview: record.preview });
  if (!(await previewAllowed(record.ownerSession, await ipHash()))) {
    return Response.json(
      { error: "Tu as déjà demandé beaucoup d'aperçus aujourd'hui. Reviens demain, ou débloque directement le rapport complet." },
      { status: 429 },
    );
  }
  try {
    const { text, usage } = await generatePreview({ ...record, chat: await loadChat(id) });
    await updateRecord(id, { preview: text, usage: [...record.usage, usage] });
    return Response.json({ preview: text });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Rayan n'a pas réussi à lire cette conversation. Réessaie dans un instant." }, { status: 502 });
  }
}
