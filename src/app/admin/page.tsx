import { redirect } from "next/navigation";
import { adminLogin, adminLogout, isAdmin } from "@/lib/admin";
import { payments } from "@/lib/payments";
import { listChatsSince, listFollowUpsSince, type AdminChat } from "@/lib/store";

// The founder's dashboard: sales, AI costs, and anything that went wrong.

export const metadata = { title: "Rayan · Tableau de bord", robots: { index: false, follow: false } };

const DAY = 86_400_000;
/** emailSentAt has been recorded since then; older reports have none */
const EMAIL_TRACKED_SINCE = Date.parse("2026-10-01T21:24:18+02:00");

async function login(formData: FormData) {
  "use server";
  const ok = await adminLogin(String(formData.get("password") ?? ""));
  redirect(ok ? "/admin" : "/admin?e=1");
}

async function logout() {
  "use server";
  await adminLogout();
  redirect("/admin");
}

type Sale = { at: number; gross: number; net: number };
type Stripe = { sales: Sale[]; freeCodes: number[]; error: string | null };

/** Card payments (with Stripe's fees) and 100 % promo-code checkouts over the last 30 days */
async function stripeSince(since: Date): Promise<Stripe> {
  const client = payments();
  if (!client) return { sales: [], freeCodes: [], error: "Stripe non configuré" };
  try {
    const gte = Math.floor(since.getTime() / 1000);
    const [charges, sessions] = await Promise.all([
      client.balanceTransactions.list({ created: { gte }, type: "charge", limit: 100 }).autoPagingToArray({ limit: 2000 }),
      client.checkout.sessions.list({ created: { gte }, status: "complete", limit: 100 }).autoPagingToArray({ limit: 2000 }),
    ]);
    return {
      sales: charges.map((c) => ({ at: c.created * 1000, gross: c.amount / 100, net: c.net / 100 })),
      freeCodes: sessions.filter((s) => s.payment_status === "no_payment_required").map((s) => s.created * 1000),
      error: null,
    };
  } catch (error) {
    return { sales: [], freeCodes: [], error: error instanceof Error ? error.message : String(error) };
  }
}

/** Last 30 days of data, read at request time */
async function load() {
  const now = Date.now();
  const since = new Date(now - 30 * DAY);
  const [chats, followUps, stripe] = await Promise.all([listChatsSince(since), listFollowUpsSince(since), stripeSince(since)]);
  // Midnight in Paris (summer and winter time)
  const paris = new Date(new Date(now).toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const today = now - (paris.getHours() * 3600 + paris.getMinutes() * 60 + paris.getSeconds()) * 1000;
  return { chats, followUps, stripe, now, today };
}

const eur = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const usd = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const costOf = (c: AdminChat) => c.usage.reduce((a, u) => a + u.costUsd, 0);
const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export default async function AdminPage(props: PageProps<"/admin">) {
  if (!(await isAdmin())) {
    const { e } = await props.searchParams;
    return (
      <main className="mx-auto w-full max-w-sm px-5 pb-16 pt-24">
        <h1 className="font-serif text-[2.2rem]">Tableau de bord</h1>
        <form action={login} className="mt-6 flex flex-col gap-3">
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Mot de passe"
            className="rounded-2xl border border-line px-4 py-3 text-lg"
            autoFocus
          />
          {e && <p className="text-sm text-[#d93025]">Mot de passe incorrect.</p>}
          <button className="rounded-2xl bg-ink py-3 text-lg text-white">Entrer</button>
        </form>
      </main>
    );
  }

  const { chats, followUps, stripe, now, today } = await load();
  const periods = [
    { label: "Aujourd'hui", from: today },
    { label: "7 jours", from: now - 7 * DAY },
    { label: "30 jours", from: now - 30 * DAY },
  ].map(({ label, from }) => {
    const c = chats.filter((x) => Date.parse(x.createdAt) >= from);
    const sales = stripe.sales.filter((s) => s.at >= from);
    const paid = c.filter((x) => x.paid);
    return {
      label,
      uploads: c.length,
      previews: c.filter((x) => x.previewDone).length,
      paid: paid.length,
      followUps: followUps.filter((f) => Date.parse(f.createdAt) >= from && f.status !== "awaiting_payment").length,
      gross: sales.reduce((a, s) => a + s.gross, 0),
      net: sales.reduce((a, s) => a + s.net, 0),
      sales: sales.length,
      free: stripe.freeCodes.filter((t) => t >= from).length,
      ai: c.reduce((a, x) => a + costOf(x), 0),
      aiFree: c.filter((x) => !x.paid).reduce((a, x) => a + costOf(x), 0),
    };
  });

  // Paid but stuck, failed, or the email never left
  const stuck = (x: AdminChat) => x.reportStatus === "writing" && now - Date.parse(x.createdAt) > 20 * 60_000;
  const problems = [
    ...chats.filter((x) => x.reportStatus === "error").map((x) => ({ chat: x, what: "Rapport en erreur" })),
    ...chats.filter(stuck).map((x) => ({ chat: x, what: "Rapport bloqué en écriture" })),
    ...chats
      .filter((x) => x.reportStatus === "done" && x.email && !x.emailSentAt && Date.parse(x.createdAt) > EMAIL_TRACKED_SINCE)
      .map((x) => ({ chat: x, what: `E-mail non envoyé (${x.email})` })),
    ...followUps
      .filter((f) => f.status === "error")
      .map((f) => ({ chat: chats.find((x) => x.id === f.chatId), what: "Approfondissement en erreur" })),
  ];
  const reports = chats.filter((x) => x.paid && x.reportStatus === "done");
  const avgReport = reports.length ? reports.reduce((a, x) => a + costOf(x), 0) / reports.length : 0;

  return (
    <main className="mx-auto w-full max-w-3xl px-5 pb-20 pt-10">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-[2.2rem]">Tableau de bord</h1>
        <form action={logout}>
          <button className="text-sm text-muted underline">Se déconnecter</button>
        </form>
      </div>
      {stripe.error && <p className="mt-2 text-sm text-[#d93025]">Stripe : {stripe.error}</p>}

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {periods.map((p) => (
          <section key={p.label} className="rounded-2xl border border-line p-5">
            <h2 className="text-sm uppercase tracking-wider text-muted">{p.label}</h2>
            <p className="mt-2 text-[2rem] font-semibold tabular-nums">{eur(p.gross)}</p>
            <p className="text-sm text-muted tabular-nums">
              {p.sales} vente{p.sales > 1 ? "s" : ""} · {eur(p.net)} après frais Stripe
            </p>
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1 text-[0.95rem] tabular-nums">
              <dt className="text-muted">Conversations envoyées</dt>
              <dd>{p.uploads}</dd>
              <dt className="text-muted">Aperçus</dt>
              <dd>{p.previews}</dd>
              <dt className="text-muted">Rapports payés</dt>
              <dd>{p.paid}</dd>
              <dt className="text-muted">Approfondissements</dt>
              <dd>{p.followUps}</dd>
              <dt className="text-muted">Codes 100 %</dt>
              <dd>{p.free}</dd>
              <dt className="text-muted">Coût Claude</dt>
              <dd>{usd(p.ai)}</dd>
              <dt className="text-muted">dont gratuits</dt>
              <dd>{usd(p.aiFree)}</dd>
            </dl>
          </section>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">
        Coût Claude moyen d&apos;un rapport payé (aperçu + lecture + écriture + approfondissements) : {usd(avgReport)}
      </p>

      <h2 className="mt-10 text-xl font-semibold">À regarder {problems.length ? `(${problems.length})` : ""}</h2>
      {problems.length ? (
        <ul className="mt-3 flex flex-col gap-2">
          {problems.map((p, i) => (
            <li key={i} className="rounded-2xl bg-[#fdecea] px-4 py-3">
              <span className="font-medium">{p.what}</span>
              {p.chat && (
                <span className="block text-sm text-muted">
                  {p.chat.names} · {when(p.chat.createdAt)} · {p.chat.email ?? "sans e-mail"} · {p.chat.id.slice(0, 8)}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">Rien à signaler sur 30 jours.</p>
      )}

      <h2 className="mt-10 text-xl font-semibold">Dernières conversations</h2>
      <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">
        {chats.slice(0, 60).map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-3">
            <span className="flex-1">
              <span className="block">{c.names || "—"}</span>
              <span className="block text-sm text-muted">
                {when(c.createdAt)} · {c.messages.toLocaleString("fr-FR")} messages{c.email ? ` · ${c.email}` : ""}
              </span>
            </span>
            <span className="text-right text-sm tabular-nums">
              <span className="block">
                {c.paid ? (c.reportStatus === "done" ? "✅ Payé" : c.reportStatus === "error" ? "❌ Erreur" : "✍️ En cours") : c.previewDone ? "Aperçu" : "Envoyé"}
              </span>
              <span className="block text-muted">{usd(costOf(c))}</span>
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
