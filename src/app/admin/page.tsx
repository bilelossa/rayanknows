import { redirect } from "next/navigation";
import { adminLogin, adminLogout, isAdmin } from "@/lib/admin";
import { paymentOf, payments } from "@/lib/payments";
import { addDays, daysBetween, dayStart, isDay, parisDay } from "@/lib/paris";
import { listPortraitsSince } from "@/lib/portrait/store";
import { listChatsSince, listFollowUpsSince, listAllReviews, readMetaSpendFile, savePayment, setReviewApproved, type Payment } from "@/lib/store";
import { Dashboard, type DashboardData } from "./dashboard";

// The founder's dashboard: sales, AI costs, and anything that went wrong.
// The server gathers raw events for the chosen dates, the period before and the last 60 days;
// the client buckets them, switches dates instantly when it already has the data, and animates.

export const metadata = { title: "Rayan · Tableau de bord", robots: { index: false, follow: false } };

const DAY = 86_400_000;
/** emailSentAt has been recorded since then; older reports have none */
const EMAIL_TRACKED_SINCE = Date.parse("2026-10-01T21:24:18+02:00");

async function login(formData: FormData) {
  "use server";
  const ok = await adminLogin(String(formData.get("password") ?? ""));
  redirect(ok ? "/admin" : "/admin?e=1");
}

async function setApproved(id: string, approved: boolean) {
  "use server";
  if (!(await isAdmin())) return;
  await setReviewApproved(id, approved);
}

async function logout() {
  "use server";
  await adminLogout();
  redirect("/admin");
}

/** Payments (with Stripe's fees) and completed checkouts, including 100 % promo codes.
 * Buyers pay in their own currency; amounts here are what reached the Stripe balance, in euros. */
async function stripeSince(since: Date): Promise<Pick<DashboardData, "fees" | "checkouts" | "starts"> & { error: string | null }> {
  const client = payments();
  if (!client) return { fees: [], checkouts: [], starts: [], error: "Stripe non configuré" };
  try {
    const gte = Math.floor(since.getTime() / 1000);
    const [charges, sessions] = await Promise.all([
      client.balanceTransactions.list({ created: { gte }, type: "charge", limit: 100, expand: ["data.source"] }).autoPagingToArray({ limit: 5000 }),
      client.checkout.sessions.list({ created: { gte }, limit: 100 }).autoPagingToArray({ limit: 5000 }),
    ]);
    const eurByIntent = new Map<string, number>();
    for (const c of charges) {
      const intent = typeof c.source === "object" && c.source && "payment_intent" in c.source ? c.source.payment_intent : null;
      if (intent) eurByIntent.set(typeof intent === "string" ? intent : intent.id, c.amount / 100);
    }
    return {
      fees: charges.map((c) => ({ t: c.created * 1000, fee: c.fee / 100 })),
      // Every report checkout opened, paid or not: who saw the price on Stripe and who left
      starts: sessions
        .filter((s) => s.metadata?.type === "report" && s.metadata.chatId)
        .map((s) => ({ t: s.created * 1000, chatId: s.metadata!.chatId, country: s.metadata!.country || null, done: s.status === "complete" })),
      checkouts: sessions.filter((s) => s.status === "complete").map((s) => {
        const intent = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
        return {
          t: s.created * 1000,
          // Euro sales before the balance transaction exists still count
          amount: (intent ? eurByIntent.get(intent) : undefined) ?? (s.currency === "eur" ? (s.amount_total ?? 0) / 100 : 0),
          type: s.metadata?.type === "followup" ? ("followup" as const) : s.metadata?.type === "portrait" ? ("portrait" as const) : ("report" as const),
          free: s.payment_status === "no_payment_required",
          country: s.metadata?.country || null,
          chatId: s.metadata?.chatId || null,
          // What the customer actually paid, in their currency (13,90 CHF), for the activity list
          paid: { amount: (s.amount_total ?? 0) / 100, currency: (s.currency ?? "eur").toUpperCase() },
        };
      }),
      error: null,
    };
  } catch (error) {
    return { fees: [], checkouts: [], starts: [], error: error instanceof Error ? error.message : String(error) };
  }
}

/** Meta ad spend per day and country (ad account in euros, Paris time): live with META_ADS_TOKEN (ads_read),
 * otherwise the copy that scripts/push-meta-spend.mjs saves every hour */
async function metaSince(since: string): Promise<{ spend: DashboardData["spend"]; error: string | null; updatedAt: number | null }> {
  const token = process.env.META_ADS_TOKEN;
  if (!token) {
    const file = await readMetaSpendFile().catch(() => null);
    if (!file) return { spend: [], error: null, updatedAt: null };
    const spend = file.rows.filter((r) => r.day >= since).map((r) => ({ t: dayStart(r.day), country: r.country, spend: r.spend, clicks: r.clicks }));
    return { spend, error: null, updatedAt: Date.parse(file.updatedAt) };
  }
  const account = process.env.META_AD_ACCOUNT_ID ?? "1099645462577216";
  const params = new URLSearchParams({
    level: "account",
    breakdowns: "country",
    time_increment: "1",
    fields: "spend,impressions,clicks",
    time_range: JSON.stringify({ since, until: parisDay(Date.now()) }),
    limit: "500",
    access_token: token,
  });
  const spend: DashboardData["spend"] = [];
  try {
    let url: string | undefined = `https://graph.facebook.com/v24.0/act_${account}/insights?${params}`;
    while (url) {
      const res: Response = await fetch(url, { cache: "no-store" });
      const body = (await res.json()) as {
        data?: { date_start: string; country: string; spend: string; impressions?: string; clicks?: string }[];
        paging?: { next?: string };
        error?: { message: string };
      };
      if (body.error) throw new Error(body.error.message);
      for (const r of body.data ?? []) {
        spend.push({ t: dayStart(r.date_start), country: r.country === "unknown" ? null : r.country, spend: Number(r.spend), clicks: Number(r.clicks ?? 0) });
      }
      url = body.paging?.next;
    }
    return { spend, error: null, updatedAt: Date.now() };
  } catch (error) {
    return { spend, error: error instanceof Error ? error.message : String(error), updatedAt: null };
  }
}

/**
 * Purchases made before payments were recorded: ask Stripe once how they were paid and store it.
 * A test-mode session can't be read with the live key: its id says it was a test.
 */
async function backfillPayment(table: "chats" | "follow_ups" | "portraits", id: string, sessionId: string | null): Promise<Payment | null> {
  const none = (method: Payment["method"]): Payment => ({ method, amount: 0, currency: "EUR", code: null, discount: 0, sessionId, at: new Date().toISOString() });
  try {
    let payment: Payment;
    if (!sessionId) payment = none("none");
    else if (sessionId.startsWith("cs_test")) payment = none("test");
    else {
      const client = payments();
      if (!client) return null;
      payment = paymentOf(await client.checkout.sessions.retrieve(sessionId, { expand: ["discounts.promotion_code"] }));
    }
    await savePayment(table, id, payment);
    return payment;
  } catch (error) {
    console.error("backfill payment", id, error);
    return null;
  }
}

/** Dates from the URL (?last=N days up to today, or ?from=YYYY-MM-DD&to=YYYY-MM-DD, Paris days); the last 7 days by default */
function rangeOf(sp: Record<string, string | string[] | undefined>) {
  const today = parisDay(Date.now());
  const last = Number(sp.last);
  if (Number.isInteger(last) && last >= 1 && last <= 400) return { from: addDays(today, 1 - last), to: today };
  if (isDay(sp.from) && isDay(sp.to) && sp.from <= sp.to && sp.to <= today) return { from: sp.from, to: sp.to };
  return { from: addDays(today, -6), to: today };
}

/** Data from the start of the period before the chosen dates (or 60 days ago, if earlier) up to now */
async function load(range: { from: string; to: string }): Promise<DashboardData> {
  const now = Date.now();
  const today = parisDay(now);
  const prevFrom = addDays(range.from, -daysBetween(range.from, range.to));
  const sinceDay = [prevFrom, addDays(today, -60)].sort()[0];
  const since = new Date(dayStart(sinceDay));
  const [chats, followUps, stripe, meta, portraits] = await Promise.all([
    listChatsSince(since),
    listFollowUpsSince(since),
    stripeSince(since),
    metaSince(sinceDay),
    listPortraitsSince(since).catch(() => []),
  ]);
  for (const p of portraits.filter((p) => p.paid && !p.payment)) p.payment = await backfillPayment("portraits", p.id, p.stripe_session_id);
  for (const c of chats.filter((c) => c.paid && !c.payment)) c.payment = await backfillPayment("chats", c.id, c.stripeSessionId);
  for (const f of followUps.filter((f) => !["awaiting_payment"].includes(f.status) && !f.payment)) f.payment = await backfillPayment("follow_ups", f.id, f.stripeSessionId);

  const stuckAfter = 20 * 60_000;
  const problems: DashboardData["problems"] = [];
  for (const c of chats) {
    const who = { names: c.names, t: Date.parse(c.createdAt), email: c.email, id: c.id.slice(0, 8) };
    if (now - who.t > 60 * DAY) continue;
    if (c.reportStatus === "error") problems.push({ ...who, what: "Rapport en erreur" });
    if (c.reportStatus === "writing" && now - who.t > stuckAfter) problems.push({ ...who, what: "Rapport bloqué en écriture" });
    if (c.reportStatus === "done" && c.email && !c.emailSentAt && who.t > EMAIL_TRACKED_SINCE) problems.push({ ...who, what: "E-mail non envoyé" });
  }
  for (const f of followUps.filter((f) => f.status === "error")) {
    const c = chats.find((x) => x.id === f.chatId);
    problems.push({ names: c?.names ?? "—", t: Date.parse(f.createdAt), email: c?.email ?? null, id: f.id.slice(0, 8), what: "Approfondissement en erreur" });
  }

  return {
    now,
    range,
    loadedFrom: sinceDay,
    stripeError: stripe.error,
    metaError: meta.error,
    metaUpdatedAt: meta.updatedAt,
    spend: meta.spend,
    fees: stripe.fees,
    checkouts: stripe.checkouts,
    starts: stripe.starts,
    chats: chats.map((c) => ({
      id: c.id,
      t: Date.parse(c.createdAt),
      names: c.names,
      email: c.email,
      kind: c.kind,
      messages: c.messages,
      preview: c.previewDone,
      paid: c.paid,
      country: c.country,
      source: c.source,
      payment: c.payment,
      status: c.reportStatus,
      reader: c.usage.filter((u) => u.model.includes("haiku")).reduce((a, u) => a + u.costUsd, 0),
      writer: c.usage.filter((u) => !u.model.includes("haiku")).reduce((a, u) => a + u.costUsd, 0),
    })),
    portraits: portraits.map((p) => ({
      id: p.id,
      t: Date.parse(p.created_at),
      names: p.chats.map((c) => c.label).join(", "),
      chats: p.chats.length,
      sources: [...new Set(p.chats.map((c) => c.source))],
      messages: p.chats.reduce((a, c) => a + c.stats.totalMessages, 0),
      preview: !!p.has_preview,
      payment: p.payment,
      country: p.country,
      cost: (p.usage ?? []).reduce((a, u) => a + u.costUsd, 0),
    })),
    followUps: followUps
      .filter((f) => f.status !== "awaiting_payment")
      .map((f) => ({ id: f.id, chatId: f.chatId, t: Date.parse(f.createdAt), status: f.status, payment: f.payment })),
    problems: problems.sort((a, b) => b.t - a.t),
    reviews: (await listAllReviews().catch(() => [])).map((r) => ({
      id: r.id,
      t: Date.parse(r.createdAt),
      rating: r.rating,
      text: r.text,
      name: r.name,
      country: r.country,
      consent: r.consent,
      approved: r.approved,
    })),
  };
}

export default async function AdminPage(props: PageProps<"/admin">) {
  if (!(await isAdmin())) {
    const { e } = await props.searchParams;
    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center bg-[#0b0b0c] px-5 text-[#f4f4f5]">
        <form action={login} className="flex w-full max-w-sm flex-col gap-3">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#ff5a1f]">Rayan · Pilotage</p>
          <h1 className="mb-3 font-serif text-[2.4rem] leading-tight">Tableau de bord</h1>
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Mot de passe"
            className="rounded-2xl border border-[#2a2a2e] bg-[#141416] px-4 py-3 text-lg outline-none focus:border-[#ff5a1f]"
            autoFocus
          />
          {e && <p className="text-sm text-[#f87171]">Mot de passe incorrect.</p>}
          <button className="rounded-2xl bg-[#ff5a1f] py-3 text-lg font-medium text-white">Entrer</button>
        </form>
      </main>
    );
  }
  return <Dashboard data={await load(rangeOf(await props.searchParams))} logout={logout} setApproved={setApproved} />;
}
