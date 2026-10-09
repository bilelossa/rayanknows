import { ownedRecord } from "@/lib/access";
import { playJoker } from "@/lib/ai/joker";
import { countJokerUses, jokerBalance, listJokers, moveJokers, saveJoker, walletOf } from "@/lib/joker/store";
import { JOKER_LIMITS, type JokerMode } from "@/lib/joker/types";
import { loadChat } from "@/lib/store";

// The Joker on a bought report (lib/ai/joker.ts): GET the balance and past Jokers, POST to use one.
// A Joker is only taken once Rayan's answer is saved: a failure costs nothing.
export const maxDuration = 120;

/** A runaway day (a script, a bug in a client) stops here, far above any real use */
const PER_DAY = 40;
const busy = new Set<string>();

const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function GET(_request: Request, ctx: RouteContext<"/api/chats/[id]/joker">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.paid) return Response.json({ error: "notFound" }, { status: 404 });
  const w = walletOf(record);
  const [balance, history] = await Promise.all([jokerBalance(w), listJokers(id)]);
  return Response.json({ balance, history });
}

export async function POST(request: Request, ctx: RouteContext<"/api/chats/[id]/joker">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  // Only on a report that exists: the Joker never replaces it
  if (!record?.paid || record.reportStatus !== "done" || !record.report) return Response.json({ error: "notFound" }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const mode = body.mode === "send" ? "send" : body.mode === "reply" ? "reply" : null;
  const input = { message: clip(body.message, JOKER_LIMITS.message), goal: clip(body.goal, JOKER_LIMITS.goal) || undefined, recent: clip(body.recent, JOKER_LIMITS.recent) || undefined };
  if (!mode || input.message.length < 2) return Response.json({ error: "badParams" }, { status: 400 });

  const w = walletOf(record);
  if ((await jokerBalance(w)) < 1) return Response.json({ error: "noJoker" }, { status: 402 });
  if ((await countJokerUses(w, new Date(Date.now() - 24 * 3600_000))) >= PER_DAY) return Response.json({ error: "tooManyUploads" }, { status: 429 });
  // One at a time per buyer: a double tap never spends two
  const lock = w.email ?? w.session;
  if (busy.has(lock)) return Response.json({ error: "busy" }, { status: 409 });
  busy.add(lock);
  try {
    const { answer, usage } = await playJoker(record, await loadChat(id), mode as JokerMode, input);
    const saved = await saveJoker({ chatId: id, wallet: w, mode: mode as JokerMode, input, answer, usage });
    await moveJokers(w, -1, "use", `use:${saved.id}`);
    return Response.json({ joker: { id: saved.id, createdAt: saved.createdAt, mode, input, answer }, balance: await jokerBalance(w) });
  } catch (error) {
    console.error("joker", id, error);
    return Response.json({ error: "jokerFailed" }, { status: 502 });
  } finally {
    busy.delete(lock);
  }
}
