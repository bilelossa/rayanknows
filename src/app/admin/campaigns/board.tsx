"use client";

import Link from "next/link";
import { useState } from "react";
import type { CampaignId } from "@/lib/campaigns";

export type CampaignView = {
  id: CampaignId;
  recipients: { chatId: string; email: string; lang: string; country: string | null; createdAt: string; title: string; others: number; subject: string; html: string; skip: string | null }[];
};

const LABELS: Record<CampaignId, { name: string; who: string }> = {
  hesitation: { name: "Pourquoi tu as hésité ?", who: "Ont vu un aperçu gratuit (conv ou portrait) avec leur e-mail, n'ont jamais rien payé, ni par carte ni avec un code : ils répondent par e-mail" },
  comeBack: { name: "Relance aperçus", who: "Ont vu un aperçu gratuit avec leur e-mail, n'ont jamais rien payé" },
  review: { name: "Avis contre -50 %", who: "Ont payé un rapport par carte et n'ont pas encore laissé d'avis" },
};

export function CampaignsBoard({
  campaigns,
  defaultTest,
  sendTest,
  sendAll,
}: {
  campaigns: CampaignView[];
  defaultTest: string;
  sendTest: (campaign: CampaignId, chatId: string, to: string) => Promise<{ error: string | null }>;
  sendAll: (campaign: CampaignId, chatIds: string[]) => Promise<{ email: string; error: string | null }[]>;
}) {
  // Ticks are per campaign: the same person can be in two lists
  const key = (c: CampaignId, chatId: string) => `${c}:${chatId}`;
  const [tab, setTab] = useState<CampaignId>(campaigns[0].id);
  const campaign = campaigns.find((c) => c.id === tab)!;
  const [unticked, setUnticked] = useState<Set<string>>(() => new Set(campaigns.flatMap((c) => c.recipients.filter((r) => r.skip).map((r) => key(c.id, r.chatId)))));
  const [shown, setShown] = useState<string | null>(campaign.recipients[0]?.chatId ?? null);
  const [testTo, setTestTo] = useState(defaultTest);
  const [status, setStatus] = useState<string>("");
  const [results, setResults] = useState<{ email: string; error: string | null }[] | null>(null);
  const [busy, setBusy] = useState(false);

  const current = campaign.recipients.find((r) => r.chatId === shown) ?? campaign.recipients[0];
  const selected = campaign.recipients.filter((r) => !unticked.has(key(tab, r.chatId)));

  function toggle(chatId: string) {
    const id = key(tab, chatId);
    setUnticked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function test() {
    if (!current) return;
    setBusy(true);
    setStatus("Envoi du test…");
    const res = await sendTest(tab, current.chatId, testTo);
    setStatus(res.error ? `Échec du test : ${res.error}` : `Test envoyé à ${testTo} ✓ (vérifie ta boîte, et les spams)`);
    setBusy(false);
  }

  async function sendEveryone() {
    if (!selected.length || !confirm(`Envoyer « ${LABELS[tab].name} » à ${selected.length} personne(s) ? Impossible d'annuler.`)) return;
    setBusy(true);
    setStatus(`Envoi en cours à ${selected.length} personne(s)… ne ferme pas la page.`);
    const res = await sendAll(
      tab,
      selected.map((r) => r.chatId),
    );
    setResults(res);
    const failed = res.filter((r) => r.error).length;
    setStatus(`${res.length - failed} envoyé(s), ${failed} échec(s).`);
    setBusy(false);
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 font-sans">
      <Link href="/admin" className="text-sm underline">
        ← Tableau de bord
      </Link>
      <h1 className="mt-2 text-3xl font-bold">Campagnes e-mail</h1>
      <div className="mt-5 flex gap-2">
        {campaigns.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setTab(c.id);
              setShown(c.recipients[0]?.chatId ?? null);
              setResults(null);
              setStatus("");
            }}
            className={`rounded-full px-4 py-2 font-semibold ${tab === c.id ? "bg-ink text-white" : "bg-soft"}`}
          >
            {LABELS[c.id].name} ({c.recipients.length})
          </button>
        ))}
      </div>
      <p className="mt-3 text-muted">{LABELS[tab].who}. Un seul e-mail par adresse, jamais deux fois. {"Décoche ceux à qui il ne faut pas l'envoyer (toi, tes tests)."}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <ul className="divide-y rounded-2xl bg-white">
            {campaign.recipients.map((r) => (
              <li key={r.chatId} className={`flex items-start gap-3 p-3 ${shown === r.chatId ? "bg-soft" : ""}`}>
                <input type="checkbox" checked={!unticked.has(key(tab, r.chatId))} onChange={() => toggle(r.chatId)} className="mt-1 h-4 w-4" />
                <button type="button" onClick={() => setShown(r.chatId)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate font-semibold">{r.email}</span>
                  <span className="block truncate text-sm text-muted">
                    {r.lang.toUpperCase()} · {r.country ?? "?"} · {new Date(r.createdAt).toLocaleDateString("fr-FR")} · {r.title || "(sans titre)"}
                    {r.others ? ` · +${r.others} autre(s) conv` : ""}
                  </span>
                  {r.skip && <span className="mt-1 inline-block rounded-full bg-[#fff3ec] px-2 py-0.5 text-xs font-semibold text-[#c2410c]">décoché : {r.skip}</span>}
                </button>
              </li>
            ))}
            {!campaign.recipients.length && <li className="p-4 text-muted">{"Personne pour l'instant."}</li>}
          </ul>

          <div className="mt-5 rounded-2xl bg-white p-4">
            <p className="font-semibold">1. Teste sur ta boîte</p>
            <div className="mt-2 flex gap-2">
              <input value={testTo} onChange={(e) => setTestTo(e.target.value)} className="min-w-0 flex-1 rounded-xl border px-3 py-2" />
              <button type="button" disabled={busy || !current} onClick={test} className="rounded-xl bg-soft px-4 py-2 font-semibold">
                Envoyer ce test
              </button>
            </div>
            <p className="mt-1 text-sm text-muted">{"Envoie l'e-mail affiché à droite, à cette adresse seulement. Ses liens marchent vraiment (ils ouvrent la conv de cette personne : ne les partage pas)."}</p>
            <p className="mt-4 font-semibold">2. Envoi réel</p>
            <button type="button" disabled={busy || !selected.length} onClick={sendEveryone} className="mt-2 w-full rounded-xl bg-ink px-4 py-3 font-semibold text-white disabled:opacity-40">
              Envoyer à {selected.length} personne(s)
            </button>
            {status && <p className="mt-3 text-sm">{status}</p>}
            {results && (
              <ul className="mt-2 text-sm">
                {results.map((r) => (
                  <li key={r.email}>
                    {r.error ? "✗" : "✓"} {r.email} {r.error ?? ""}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div>
          {current ? (
            <>
              <p className="text-sm text-muted">Objet</p>
              <p className="font-semibold">{current.subject}</p>
              <iframe title="Aperçu de l'e-mail" srcDoc={current.html} className="mt-3 h-[760px] w-full rounded-2xl border bg-white" />
            </>
          ) : null}
        </div>
      </div>
    </main>
  );
}
