import { after } from "next/server";
import { ipHash } from "@/lib/abuse";
import { sendAlert, sendCreatorApplicationEmails } from "@/lib/email";
import { countRecentCreatorApplications, saveCreatorApplication } from "@/lib/store";
import { countWords, FOLLOWER_OPTIONS, isCreatorLocale, LANGUAGE_OPTIONS, normalizeWhatsapp, PROGRAM } from "@/i18n/creators";

// Applications from the /creators page. Applying again with the same email updates the application.

const APPLICATIONS_PER_DAY = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "@Name", "name", "tiktok.com/@name?lang=en" -> "name" */
function handle(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const fromUrl = raw.match(/(?:tiktok\.com\/@|instagram\.com\/)([\w.]+)/i)?.[1];
  const name = (fromUrl ?? raw).replace(/^@+/, "").replace(/[/?#].*$/, "").trim();
  return /^[\w.]{1,40}$/.test(name) ? name : null;
}

/** Optional link (older form versions sent a video) */
function link(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes(".") ? url.toString().slice(0, 500) : null;
  } catch {
    return null;
  }
}

const text = (value: unknown, max: number) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  // Bots fill every field, people never see this one: pretend it worked
  if (body.website) return Response.json({ ok: true });

  const firstName = text(body.firstName, 60);
  const email = text(body.email, 200).toLowerCase();
  const country = text(body.country, 60) || null;
  const languages = (Array.isArray(body.languages) ? body.languages : []).filter((l): l is string => (LANGUAGE_OPTIONS as readonly string[]).includes(String(l)));
  const tiktok = handle(body.tiktok);
  const instagram = handle(body.instagram);
  const whatsapp = normalizeWhatsapp(String(body.whatsapp ?? ""));
  const videoUrl = link(body.videoUrl);
  const followers = (FOLLOWER_OPTIONS as readonly string[]).includes(String(body.followers)) ? String(body.followers) : null;
  const pitch = String(body.pitch ?? "").trim().slice(0, 3000);
  const lang = isCreatorLocale(String(body.lang)) ? String(body.lang) : "en";

  const errors: Record<string, string> = {};
  if (!firstName) errors.firstName = "required";
  if (!EMAIL.test(email)) errors.email = "email";
  if (!whatsapp) errors.whatsapp = "whatsapp";
  if (!country) errors.country = "required";
  if (!languages.length) errors.languages = "languages";
  if (!tiktok && !instagram) errors.handles = "handle";
  if (!followers) errors.followers = "required";
  if (countWords(pitch) < 8) errors.pitch = "pitchShort";
  else if (countWords(pitch) > PROGRAM.pitchMaxWords + 20) errors.pitch = "pitchLong";
  if (body.adult !== true) errors.adult = "adult";
  if (body.consent !== true) errors.consent = "consent";
  if (Object.keys(errors).length) return Response.json({ error: "invalid", fields: errors }, { status: 400 });

  let saved: Awaited<ReturnType<typeof saveCreatorApplication>>;
  try {
    const ip = await ipHash();
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    if ((await countRecentCreatorApplications(ip, since)) >= APPLICATIONS_PER_DAY) return Response.json({ error: "rateLimited" }, { status: 429 });
    saved = await saveCreatorApplication({
      firstName,
      email,
      country,
      ipCountry: request.headers.get("x-vercel-ip-country"),
      languages,
      tiktok,
      instagram,
      whatsapp,
      videoUrl,
      followers,
      pitch,
      lang,
      ipHash: ip,
    });
  } catch (error) {
    // Never lose an application silently: the founder gets it by email with the error
    console.error("creator application", error);
    after(() => sendAlert("Candidature créateur non enregistrée", `${firstName} <${email}>, WhatsApp ${whatsapp}, ${country}\nTikTok ${tiktok ?? "—"} · Insta ${instagram ?? "—"} · ${videoUrl ?? "—"}\n\n${pitch}\n\nErreur : ${JSON.stringify(error)}`));
    return Response.json({ error: "generic" }, { status: 500 });
  }
  const { application, again } = saved;

  // The applicant's confirmation and the founder's heads-up go out after the response
  after(() => sendCreatorApplicationEmails(application, again));
  return Response.json({ ok: true });
}
