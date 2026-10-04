import { generatePortraitPreview } from "@/lib/ai/portrait";
import { ipHash } from "@/lib/abuse";
import { ownedPortrait } from "@/lib/access";
import { portraitInput } from "@/lib/portrait/jobs";
import { countPortraitPreviews, updatePortrait } from "@/lib/portrait/store";

export const maxDuration = 120;

/** A portrait preview reads several conversations: fewer free ones a day than single reports */
const PER_DAY = 3;

export async function POST(_request: Request, ctx: RouteContext<"/api/portraits/[id]/preview">) {
  const { id } = await ctx.params;
  const portrait = await ownedPortrait(id);
  if (!portrait) return Response.json({ error: "notFound" }, { status: 404 });
  if (portrait.preview) return Response.json({ preview: portrait.preview });
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [bySession, byIp] = await Promise.all([countPortraitPreviews({ ownerSession: portrait.ownerSession, since }), countPortraitPreviews({ ipHash: await ipHash(), since })]);
  if (bySession >= PER_DAY || byIp >= PER_DAY * 2) return Response.json({ error: "tooManyPreviews" }, { status: 429 });
  try {
    const { text, usage } = await generatePortraitPreview(await portraitInput(portrait));
    await updatePortrait(id, { preview: text, usage: [...portrait.usage, usage] });
    return Response.json({ preview: text });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "previewFailed" }, { status: 502 });
  }
}
