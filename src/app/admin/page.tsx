import { redirect } from "next/navigation";
import { adminLogin, adminLogout, isAdmin } from "@/lib/admin";
import { payments } from "@/lib/payments";
import { listChatsSince, listFollowUpsSince, listAllReviews, setReviewApproved } from "@/lib/store";
import { Dashboard, type DashboardData } from "./dashboard";

// The founder's dashboard: sales, AI costs, and anything that went wrong.
// The server gathers 60 days of raw events; the client buckets them per period and animates.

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
          type: s.metadata?.type === "followup" ? ("followup" as const) : ("report" as const),
          free: s.payment_status === "no_payment_required",
          country: s.metadata?.country || null,
        };
      }),
      error: null,
    };
  } catch (error) {
    return { fees: [], checkouts: [], starts: [], error: error instanceof Error ? error.message : String(error) };
  }
}

/** 60 days of data (the current period and the one before it), read at request time */
async function load(): Promise<DashboardData> {
  const now = Date.now();
  const since = new Date(now - 60 * DAY);
  const [chats, followUps, stripe] = await Promise.all([listChatsSince(since), listFollowUpsSince(since), stripeSince(since)]);
  // Midnight in Paris (summer and winter time)
  const paris = new Date(new Date(now).toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const todayStart = now - (paris.getHours() * 3600 + paris.getMinutes() * 60 + paris.getSeconds()) * 1000;

  const stuckAfter = 20 * 60_000;
  const problems: DashboardData["problems"] = [];
  for (const c of chats) {
    const who = { names: c.names, t: Date.parse(c.createdAt), email: c.email, id: c.id.slice(0, 8) };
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
    todayStart,
    stripeError: stripe.error,
    fees: stripe.fees,
    checkouts: stripe.checkouts,
    starts: stripe.starts,
    chats: chats.map((c) => ({
      t: Date.parse(c.createdAt),
      names: c.names,
      email: c.email,
      kind: c.kind,
      messages: c.messages,
      preview: c.previewDone,
      paid: c.paid,
      country: c.country,
      status: c.reportStatus,
      reader: c.usage.filter((u) => u.model.includes("haiku")).reduce((a, u) => a + u.costUsd, 0),
      writer: c.usage.filter((u) => !u.model.includes("haiku")).reduce((a, u) => a + u.costUsd, 0),
    })),
    followUps: followUps.filter((f) => f.status !== "awaiting_payment").map((f) => ({ t: Date.parse(f.createdAt), status: f.status })),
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
  return <Dashboard data={await load()} logout={logout} setApproved={setApproved} />;
}
