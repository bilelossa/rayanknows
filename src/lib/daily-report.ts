import "server-only";
import { REVIEW_PROMO_ACTIVE } from "./promo";
import { AB_START, AB_TEST, parseAb } from "./ab";
import { isFileMistake, isNoise } from "./issue-noise";
import { formatMoney, priceOf } from "./pricing";
import { sourceLabel, type Source } from "./source";
import { listIssuesSince, type IssueRow } from "./issues";
import Stripe from "stripe";
import { db } from "./store";

// The founder's evening Telegram recap (api/cron/daily-report) and Claude's daily check (scripts/daily-check.mts):
// what visitors did in the last 24 h, where they dropped, and every problem they ran into.

const FOUNDER = "bilelosa@gmail.com";

type ChatRow = {
  id: string;
  created_at: string;
  paid: boolean;
  payment: { method?: string; amount?: number; currency?: string } | null;
  preview: string | null;
  report_status: string;
  email: string | null;
  owner_session: string | null;
  lang: string | null;
  country: string | null;
};

type IssueGroup = { area: string; code: string; count: number; people: number; devices: string; countries: string; example: string };

type AbArm = { previews: number; sales: number; perHundred: number };

type SourceRow = { label: string; previews: number; sales: number };

export type DailyReport = {
  /** Today's previews and card sales per source (Meta ads, a story, an email…) */
  sources: SourceRow[];
  /** Influencer and other tagged campaigns since they started (not Meta ads, not direct) */
  campaigns: SourceRow[];
  /** Report A/B test since it started (not just today): previews, card sales, revenue per 100 previews */
  ab: { low: AbArm; high: AbArm; shown: AbArm; hidden: AbArm } | null;
  since: string;
  funnel: {
    chats: number;
    previews: number;
    previewMissing: number;
    checkoutsOpened: number | null;
    checkoutsPaid: number | null;
    checkoutsAbandoned: number | null;
    sales: number;
    revenue: Record<string, number>;
    promo: number;
    portraits: number;
    portraitsPaid: number;
    /** Jokers played, and packs of 10 bought by card */
    jokersUsed: number;
    jokerPacks: number;
    jokerRevenue: Record<string, number>;
  };
  reportErrors: number;
  /** Real problems on our side (failed upload, payment that won't open, crash…) */
  issues: IssueGroup[];
  issueCount: number;
  issuePeople: number;
  /** The visitor's file wasn't usable (a photo, an empty file, under 100 messages): told on screen what to do */
  mistakes: IssueGroup[];
  mistakePeople: number;
  /** Second free previews refused (already had theirs, never paid) */
  blockedPreviews: number;
  inApp: { issues: number; total: number };
};

const isReal = (r: { email: string | null; owner_session: string | null }) => r.owner_session !== "creator-kit" && r.email?.trim().toLowerCase() !== FOUNDER;

function top(values: (string | null | undefined)[], n = 3) {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([v, c]) => `${v} ×${c}`)
    .join(", ");
}

/** Stripe checkouts opened since then (live only): paid, abandoned (expired or open for over an hour) */
async function checkouts(since: Date) {
  // Its own client: lib/payments pulls in the report writer and the PDF, not needed here
  if (!process.env.STRIPE_SECRET_KEY) return null;
  const client = new Stripe(process.env.STRIPE_SECRET_KEY);
  let opened = 0;
  let paid = 0;
  let abandoned = 0;
  const hourAgo = Date.now() / 1000 - 3600;
  for await (const s of client.checkout.sessions.list({ created: { gte: Math.floor(since.getTime() / 1000) }, limit: 100 })) {
    if (!s.livemode) continue;
    opened++;
    if (s.status === "complete") paid++;
    else if (s.status === "expired" || s.created < hourAgo) abandoned++;
  }
  return { opened, paid, abandoned };
}

export async function buildDailyReport(since: Date): Promise<DailyReport> {
  const iso = since.toISOString();
  const [{ data: chatData }, { data: portraitData }, issuesAll, stripe] = await Promise.all([
    db().from("chats").select("id,created_at,paid,payment,preview,report_status,email,owner_session,lang,country").gte("created_at", iso).limit(5000),
    db().from("portraits").select("id,paid,email,owner_session,payment").gte("created_at", iso).limit(2000),
    listIssuesSince(since).catch((e) => {
      console.error("daily report issues", e);
      return [] as IssueRow[];
    }),
    checkouts(since).catch((e) => {
      console.error("daily report stripe", e);
      return null;
    }),
  ]);
  const chats = ((chatData ?? []) as ChatRow[]).filter(isReal);
  const portraits = ((portraitData ?? []) as { paid: boolean; email: string | null; owner_session: string | null; payment: ChatRow["payment"] }[]).filter(isReal);
  // Paid reports of the day, whenever the chat was sent
  const { data: paidData } = await db().from("chats").select("id,payment,email,owner_session,report_status").gte("payment->>at", iso).limit(2000);
  const paidToday = ((paidData ?? []) as (Pick<ChatRow, "payment" | "email" | "owner_session" | "report_status"> & { id: string })[]).filter(isReal);
  const cards = [...paidToday.map((c) => c.payment), ...portraits.filter((p) => p.paid).map((p) => p.payment)].filter((p) => p?.method === "card");
  const revenue: Record<string, number> = {};
  for (const p of cards) revenue[(p!.currency ?? "EUR").toUpperCase()] = Math.round(((revenue[(p!.currency ?? "EUR").toUpperCase()] ?? 0) + (p!.amount ?? 0)) * 100) / 100;

  // Issues from the founder's own tests are kept: they are real bugs too. In-app browser noise is not ours.
  // A refused second free preview is the rule working, not a bug: counted apart
  const blockedRows = issuesAll.filter((i) => i.area === "preview.blocked");
  const blockedChats = new Set(blockedRows.map((i) => i.chatId).filter(Boolean));
  const kept = issuesAll.filter((i) => !isNoise(i) && i.area !== "preview.blocked");
  // Only when the browser itself refused the file: the same code coming back from the server, after the
  // browser had read the chat fine, is a bug (the two disagreed)
  const mistake = (i: IssueRow) => /\.(file|instagramThreads?)$/.test(i.area) && isFileMistake(i.code);
  const bugRows = kept.filter((i) => !mistake(i));
  const mistakeRows = kept.filter(mistake);
  const people = (rows: IssueRow[]) => new Set(rows.map((r) => r.session ?? r.id)).size;
  const grouped = (list: IssueRow[], key = (i: IssueRow) => `${i.area}|${i.code}`): IssueGroup[] => {
    const groups = new Map<string, IssueRow[]>();
    for (const i of list) groups.set(key(i), [...(groups.get(key(i)) ?? []), i]);
    return [...groups.values()]
    .map((rows) => ({
      area: rows[0].area,
      code: rows[0].code,
      count: rows.length,
      people: new Set(rows.map((r) => r.session ?? r.id)).size,
      devices: top(rows.map((r) => r.device)),
      countries: top(rows.map((r) => r.country)),
      example: (rows.find((r) => r.message)?.message ?? "").slice(0, 160),
    }))
    .sort((a, b) => b.people - a.people || b.count - a.count);
  };
  const inAppRows = bugRows.filter((i) => /^(instagram|facebook|tiktok|snapchat)-/.test(i.device ?? ""));
  const quarterAgo = Date.now() - 15 * 60_000;

  const [{ count: jokersUsed }, { data: packData }] = await Promise.all([
    db().from("jokers").select("id", { count: "exact", head: true }).gte("created_at", iso),
    db().from("joker_credits").select("payment").eq("reason", "pack").gte("created_at", iso).limit(2000),
  ]);
  const packs = (packData ?? []).map((r) => r.payment as ChatRow["payment"]).filter((p) => p?.method === "card");
  const jokerRevenue: Record<string, number> = {};
  for (const p of packs) jokerRevenue[(p!.currency ?? "EUR").toUpperCase()] = Math.round(((jokerRevenue[(p!.currency ?? "EUR").toUpperCase()] ?? 0) + (p!.amount ?? 0)) * 100) / 100;
  const [sources, campaigns] = await Promise.all([sourceResults(since).catch(() => []), sourceResults(null).catch(() => [])]);
  return {
    sources,
    campaigns: campaigns.filter((c) => c.label !== "Direct" && c.label !== "Pub Meta"),
    ab: AB_TEST ? await abResults().catch((e) => (console.error("daily report ab", e), null)) : null,
    since: iso,
    funnel: {
      chats: chats.length,
      previews: chats.filter((c) => c.preview).length,
      // A chat whose free preview was refused on purpose isn't missing one
      previewMissing: chats.filter((c) => !c.preview && !c.paid && !blockedChats.has(c.id) && new Date(c.created_at).getTime() < quarterAgo).length,
      checkoutsOpened: stripe?.opened ?? null,
      checkoutsPaid: stripe?.paid ?? null,
      checkoutsAbandoned: stripe?.abandoned ?? null,
      sales: cards.length,
      revenue,
      promo: paidToday.filter((c) => c.payment?.method === "promo").length,
      portraits: portraits.length,
      portraitsPaid: portraits.filter((p) => p.payment?.method === "card").length,
      jokersUsed: jokersUsed ?? 0,
      jokerPacks: packs.length,
      jokerRevenue,
    },
    reportErrors: paidToday.filter((c) => c.report_status === "error").length,
    issues: grouped(bugRows),
    issueCount: bugRows.length,
    issuePeople: people(bugRows),
    mistakes: grouped(mistakeRows, (i) => i.code),
    mistakePeople: people(mistakeRows),
    blockedPreviews: blockedRows.length,
    inApp: { issues: inAppRows.length, total: bugRows.length },
  };
}

/**
 * Each arm since the test began. Revenue is compared in "euro-zone euros": a sale counts its share of the
 * regular report price of its zone times the euro-zone one (at 12,99 €: a 10,99 € sale = 10,99, a $16.99 US
 * sale = 12,99…), so a dollar, lira or pound sale weighs like the euro one. Only previews from real visitors.
 */
async function abResults() {
  const { data, error } = await db().from("chats").select("ab,paid,payment,country,email,owner_session,preview").gte("created_at", AB_START).not("ab", "is", null).limit(5000);
  if (error) throw error;
  const rows = ((data ?? []) as (Pick<ChatRow, "paid" | "payment" | "country" | "email" | "owner_session" | "preview"> & { ab: string })[]).filter(isReal).filter((r) => r.preview);
  const arm = (keep: (ab: NonNullable<ReturnType<typeof parseAb>>) => boolean): AbArm => {
    const list = rows.filter((r) => {
      const ab = parseAb(r.ab);
      return ab && keep(ab);
    });
    const sales = list.filter((r) => r.payment?.method === "card");
    const euro = priceOf("report", "FR").amount;
    const euros = sales.reduce((sum, r) => sum + ((r.payment?.amount ?? 0) * euro) / priceOf("report", r.country).amount, 0);
    return { previews: list.length, sales: sales.length, perHundred: list.length ? Math.round((euros / list.length) * 100) : 0 };
  };
  return { low: arm((a) => a.price === "low"), high: arm((a) => a.price === "high"), shown: arm((a) => a.display === "shown"), hidden: arm((a) => a.display === "hidden") };
}

/** Previews and card sales per source, since a date (null: since sources were recorded) */
async function sourceResults(since: Date | null): Promise<SourceRow[]> {
  const base = () => db().from("chats").select("source,paid,payment,preview,email,owner_session").not("preview", "is", null).limit(5000);
  const { data, error } = since ? await base().gte("created_at", since.toISOString()) : await base().not("source", "is", null);
  if (error) throw error;
  const rows = ((data ?? []) as (Pick<ChatRow, "paid" | "payment" | "email" | "owner_session"> & { source: Source | null })[]).filter(isReal);
  const by = new Map<string, SourceRow>();
  for (const r of rows) {
    const label = sourceLabel(r.source);
    const row = by.get(label) ?? { label, previews: 0, sales: 0 };
    row.previews++;
    if (r.payment?.method === "card") row.sales++;
    by.set(label, row);
  }
  return [...by.values()].sort((a, b) => b.previews - a.previews);
}

const sourceLine = (s: SourceRow) => `${s.label} : ${s.previews} aperçu${s.previews > 1 ? "s" : ""} · ${s.sales} vente${s.sales > 1 ? "s" : ""}`;

function sourceSection(r: DailyReport, bold: (s: string) => string) {
  return [
    ...(r.sources.length ? ["", bold("📣 D'où viennent les aperçus du jour"), ...r.sources.map(sourceLine)] : []),
    ...(r.campaigns.length ? ["", bold("🎥 Campagnes influenceurs (depuis le début)"), ...r.campaigns.map(sourceLine)] : []),
  ];
}

const abLine = (label: string, a: AbArm) =>
  `${label} : ${a.previews} aperçu${a.previews > 1 ? "s" : ""} · ${a.sales} vente${a.sales > 1 ? "s" : ""}${a.previews ? ` (${Math.round((a.sales / a.previews) * 100)} %)` : ""} · ${a.perHundred} € / 100 aperçus`;

function abSection(r: DailyReport, bold: (s: string) => string) {
  if (!r.ab) return [];
  return [
    "",
    bold(`🧪 Test A/B depuis le ${new Date(AB_START).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`),
    abLine(`Prix bas (${formatMoney(priceOf("report", "FR", "low").amount, "eur", "fr-FR")})`, r.ab.low),
    abLine(`Prix haut (${formatMoney(priceOf("report", "FR", "high").amount, "eur", "fr-FR")})`, r.ab.high),
    abLine("Prix affiché avant Stripe", r.ab.shown),
    abLine("Prix découvert sur Stripe", r.ab.hidden),
  ];
}

const MISTAKE: Record<string, string> = {
  notWhatsApp: "Pas une conv (photo, vidéo, fichier vide…)",
  tooShort: "Conv trop courte (moins de 100 messages)",
  noTxtInZip: "Zip sans conversation dedans",
  htmlExport: "Export Instagram au format HTML au lieu de JSON",
  noConversation: "Export Instagram sans conversation",
  tooBig: "Fichier trop lourd",
  duplicate: "Même conv ajoutée deux fois",
};

const AREA: Record<string, string> = {
  "start.file": "Lecture du fichier (envoi d'une conv)",
  "start.instagramThread": "Choix d'une conv Instagram",
  "start.upload": "Envoi de la conv au serveur",
  "start.preview": "Écriture de l'aperçu",
  "start.comeBack": "« Envoie-moi le lien »",
  "chat.preview": "Aperçu (page de la conv)",
  "chat.checkout": "Ouverture du paiement (rapport)",
  "followup.checkout": "Ouverture du paiement (approfondi)",
  "portrait.file": "Portrait : lecture d'un fichier",
  "portrait.instagramThreads": "Portrait : convs Instagram",
  "portrait.upload": "Portrait : envoi des fichiers",
  "portrait.submit": "Portrait : création",
  "portrait.preview": "Portrait : aperçu",
  "portrait.checkout": "Portrait : ouverture du paiement",
  js: "Plantage JavaScript",
};

export function dailyReportText(r: DailyReport) {
  const f = r.funnel;
  const money = Object.entries(f.revenue)
    .map(([c, v]) => `${v.toFixed(2)} ${c}`)
    .join(" + ") || "0";
  const lines = [
    `Depuis le ${new Date(r.since).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })} (heure de Paris)`,
    "",
    "PARCOURS",
    `- Convs envoyées : ${f.chats}`,
    `- Aperçus prêts : ${f.previews}${f.previewMissing ? ` (⚠️ ${f.previewMissing} sans aperçu)` : ""}`,
    f.checkoutsOpened === null ? "- Pages de paiement : (Stripe indisponible)" : `- Pages de paiement ouvertes : ${f.checkoutsOpened} → payées ${f.checkoutsPaid}, abandonnées ${f.checkoutsAbandoned}`,
    `- Ventes par carte : ${f.sales} (${money})${f.promo ? ` · codes promo : ${f.promo}` : ""}`,
    `- Portraits : ${f.portraits} commencés, ${f.portraitsPaid} payés`,
    `- 2ᵉ aperçus gratuits refusés : ${r.blockedPreviews}`,
    `- Jokers : ${f.jokersUsed} utilisés · ${f.jokerPacks} pack${f.jokerPacks > 1 ? "s" : ""} vendu${f.jokerPacks > 1 ? "s" : ""}`,
    ...(r.reportErrors ? [`- ⚠️ Rapports payés en échec : ${r.reportErrors}`] : []),
    "",
    `BLOQUÉS PAR UN BUG : ${r.issuePeople} personne${r.issuePeople > 1 ? "s" : ""} (${r.issueCount} erreur${r.issueCount > 1 ? "s" : ""})`,
    ...(r.issues.length
      ? r.issues.map(
          (i) =>
            `- ${AREA[i.area] ?? i.area} · ${i.code} : ${i.count}× (${i.people} pers.) · ${i.devices}${i.countries ? ` · ${i.countries}` : ""}${i.example ? `\n    « ${i.example} »` : ""}`,
        )
      : ["- Aucun 🎉"]),
    "",
    `MAUVAIS FICHIER OU CONV TROP COURTE (pas un bug) : ${r.mistakePeople} personne${r.mistakePeople > 1 ? "s" : ""}`,
    ...r.mistakes.map((i) => `- ${AREA[i.area] ?? i.area} · ${i.code} : ${i.people} pers. · ${i.devices}`),
    ...sourceSection(r, (t) => t.toUpperCase()),
    ...abSection(r, (t) => t.toUpperCase()),
  ];
  return lines.join("\n");
}

export function dailyReportSubject(r: DailyReport) {
  const f = r.funnel;
  const warn = r.issuePeople || r.reportErrors || f.previewMissing ? ` · ⚠️ ${r.issuePeople} client${r.issuePeople > 1 ? "s" : ""} bloqué${r.issuePeople > 1 ? "s" : ""} par un bug` : " · aucun bug";
  return `📊 Rayan : ${f.sales} vente${f.sales > 1 ? "s" : ""}, ${f.chats} conv${f.chats > 1 ? "s" : ""}${warn}`;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

/** The evening Telegram recap (HTML parse mode): sales first, then the funnel, then who got stuck */
export function dailyReportTelegram(r: DailyReport, day: string) {
  const f = r.funnel;
  const money =
    Object.entries(f.revenue)
      .map(([c, v]) => v.toLocaleString("fr-FR", { style: "currency", currency: c }))
      .join(" + ") || "0 €";
  const lines = [
    `📊 <b>RayanKnows · ${esc(day)}</b>`,
    "",
    // The founder wants a daily reminder while this one-off promo runs (src/lib/promo.ts)
    ...(REVIEW_PROMO_ACTIVE ? ["⚠️ <b>PROMO -50% DEUXIÈME RAPPORT TOUJOURS EN COURS</b>", ""] : []),
    `💰 <b>${plural(f.sales, "vente")} · ${money}</b>${f.promo ? `  (+${plural(f.promo, "code promo", "codes promo")})` : ""}`,
    ...(f.portraits ? [`👥 Portraits : ${f.portraits} commencé${f.portraits > 1 ? "s" : ""}, ${f.portraitsPaid} payé${f.portraitsPaid > 1 ? "s" : ""}`] : []),
    ...(f.jokersUsed || f.jokerPacks
      ? [`🃏 Jokers : ${f.jokersUsed} utilisé${f.jokersUsed > 1 ? "s" : ""}${f.jokerPacks ? ` · ${plural(f.jokerPacks, "pack vendu", "packs vendus")} (${Object.entries(f.jokerRevenue).map(([c, v]) => v.toLocaleString("fr-FR", { style: "currency", currency: c })).join(" + ")})` : ""}`]
      : []),
    "",
    "<b>Parcours</b>",
    `Convs envoyées : ${f.chats}`,
    `Aperçus prêts : ${f.previews}${f.previewMissing ? `  ⚠️ ${f.previewMissing} sans aperçu` : ""}`,
    ...(r.blockedPreviews ? [`2ᵉ aperçus refusés : ${r.blockedPreviews} <i>(déjà eu le leur, jamais payé)</i>`] : []),
    f.checkoutsOpened === null
      ? "Paiements : Stripe indisponible"
      : `Paiements ouverts : ${f.checkoutsOpened} → ${f.checkoutsPaid} payé${f.checkoutsPaid === 1 ? "" : "s"}, ${f.checkoutsAbandoned} abandonné${f.checkoutsAbandoned === 1 ? "" : "s"}`,
    ...(r.reportErrors ? ["", `🚨 <b>${plural(r.reportErrors, "rapport payé", "rapports payés")} en échec</b>`] : []),
    "",
    r.issuePeople ? `🐞 <b>${plural(r.issuePeople, "client bloqué", "clients bloqués")} par un bug</b>` : "✅ Aucun client bloqué par un bug",
    ...r.issues
      .slice(0, 8)
      .map((i) => `• ${esc(AREA[i.area] ?? i.area)} · <code>${esc(i.code)}</code> · ${plural(i.people, "pers.", "pers.")}${i.devices ? ` · ${esc(i.devices.replace(/ ×\d+/g, ""))}` : ""}`),
    ...(r.issues.length > 8 ? [`• … et ${r.issues.length - 8} autres`] : []),
    ...(r.mistakePeople
      ? [
          "",
          `📁 ${plural(r.mistakePeople, "personne a", "personnes ont")} envoyé un mauvais fichier ou une conv trop courte <i>(pas un bug, le site leur dit quoi faire)</i>`,
          ...r.mistakes.slice(0, 5).map((i) => `• ${esc(MISTAKE[i.code] ?? i.code)} · ${plural(i.people, "pers.", "pers.")}`),
        ]
      : []),
    ...sourceSection(r, (t) => `<b>${esc(t)}</b>`).map((l) => (l.startsWith("<b>") || !l ? l : esc(l))),
    ...abSection(r, (t) => `<b>${esc(t)}</b>`),
  ];
  return lines.join("\n");
}
