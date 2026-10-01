"use client";

import { useMemo, useRef, useState } from "react";
import { Avatar, colorFor, CountUp } from "@/app/components/motion";
import { loadExport } from "@/lib/chat/load";
import { computeStats, type ChatStats } from "@/lib/chat/stats";
import { renameParticipants, suggestedName } from "@/lib/chat/rename";
import type { ChatKind, ParsedChat, ReportLang } from "@/lib/chat/types";
import { Story } from "./story";

const KINDS: { id: ChatKind; emoji: string; title: string; hint: string }[] = [
  { id: "couple", emoji: "💌", title: "Romantique", hint: "Couple, crush, situationship, ex…" },
  { id: "group", emoji: "😂", title: "Groupe d'amis", hint: "Les potes, la promo, le club, la team…" },
  { id: "friend", emoji: "🫶", title: "Un·e ami·e", hint: "Meilleur·e ami·e, ami·e d'enfance…" },
  { id: "family", emoji: "🏠", title: "Famille", hint: "Le groupe famille, ta mère, tes frères et sœurs…" },
  { id: "work", emoji: "📋", title: "Travail / équipe", hint: "Collègues, projet, associés…" },
  { id: "other", emoji: "🤷", title: "Autre", hint: "Colocs, voisins ou autre chose…" },
];

const LANGS: { id: ReportLang; flag: string; label: string }[] = [
  { id: "fr", flag: "🇫🇷", label: "Français" },
  { id: "en", flag: "🇬🇧", label: "Anglais" },
  { id: "es", flag: "🇪🇸", label: "Espagnol" },
  { id: "pt", flag: "🇧🇷", label: "Portugais" },
  { id: "it", flag: "🇮🇹", label: "Italien" },
  { id: "ar", flag: "🇲🇦", label: "Arabe" },
];

const STEPS = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Draft = {
  file: File;
  chat: ParsedChat;
  stats: ChatStats;
  kind: ChatKind;
  me: string | null;
  lang: ReportLang;
  note: string;
  email: string;
  /** original alias -> cleaned name, re-applied by the server on the uploaded file */
  names: Record<string, string>;
};

export function Wizard() {
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<ChatKind | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rawChat, setRawChat] = useState<ParsedChat | null>(null);
  /** original alias -> name typed in "Mets les noms au propre" */
  const [names, setNames] = useState<Record<string, string>>({});
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [lang, setLang] = useState<ReportLang>("fr");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // Everything after the rename step sees the cleaned names
  const chat = useMemo(() => (rawChat ? renameParticipants(rawChat, names).chat : null), [rawChat, names]);
  const stats = useMemo<ChatStats | null>(() => (chat ? computeStats(chat) : null), [chat]);
  const rawStats = useMemo<ChatStats | null>(() => (rawChat ? computeStats(rawChat) : null), [rawChat]);
  const order = useMemo(() => stats?.participants.map((p) => p.alias) ?? [], [stats]);

  async function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    setReading(true);
    try {
      const parsed = await loadExport(new Uint8Array(await f.arrayBuffer()));
      setFile(f);
      setRawChat(parsed);
      setNames(Object.fromEntries(Object.entries(parsed.participants).map(([alias, display]) => [alias, suggestedName(alias, display)])));
      setMe(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fichier illisible.");
      setRawChat(null);
    }
    setReading(false);
  }

  if (draft) return <Story draft={draft} />;

  const canContinue = [!!kind, !!stats, true, true, !!me && !!stats?.participants.some((p) => p.alias === me), true, true, EMAIL.test(email.trim())][step];
  const next = () => {
    // Names may have changed: forget a "me" that no longer exists
    if (step === 3 && me && !stats?.participants.some((p) => p.alias === me)) setMe(null);
    if (step === STEPS - 2 && !email) {
      // Prefill the email step from a previous visit
      try {
        setEmail(localStorage.getItem("rk_email") ?? "");
      } catch {}
    }
    if (step < STEPS - 1) setStep(step + 1);
    else {
      try {
        localStorage.setItem("rk_email", email.trim());
      } catch {}
      setDraft({ file: file!, chat: chat!, stats: stats!, kind: kind!, me, lang, note: note.trim(), email: email.trim(), names });
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-line bg-paper px-4 py-4">
        <button
          type="button"
          aria-label="Retour"
          onClick={() => (step ? setStep(step - 1) : history.back())}
          className="text-2xl leading-none text-muted"
        >
          ←
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
          <div className="h-full rounded-full bg-ink transition-all duration-500" style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
        </div>
        <span className="text-sm text-muted tabular-nums">
          {step + 1} sur {STEPS}
        </span>
      </header>

      <main key={step} className="rise mx-auto w-full max-w-xl flex-1 px-5 pb-32 pt-8">
        {step === 0 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Quel type de conversation veux-tu que Rayan lise ?</h1>
            <div className="mt-7 flex flex-col gap-3">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${
                    kind === k.id ? "border-ink bg-soft" : "border-line hover:border-ink/40"
                  }`}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-soft text-2xl">{k.emoji}</span>
                  <span>
                    <span className="block text-lg font-medium">{k.title}</span>
                    <span className="block text-muted">{k.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Importe ta discussion WhatsApp</h1>
            <button
              type="button"
              onClick={() => input.current?.click()}
              className={`mt-7 flex aspect-square max-h-[420px] w-full flex-col items-center justify-center rounded-3xl border-2 p-6 transition ${
                stats ? "border-[#9cc0f0] bg-[#e3eefc]" : "border-dashed border-line bg-soft"
              }`}
            >
              {reading ? (
                <span className="text-lg">Lecture en privé…</span>
              ) : stats ? (
                <>
                  <CountUp value={stats.totalMessages} className="text-6xl font-bold text-[#1d3f7a] sm:text-7xl" />
                  <span className="mt-2 text-xl text-[#5577a8]">messages</span>
                  <span className={`mt-5 font-semibold ${signal(stats.totalMessages).color}`}>{signal(stats.totalMessages).label}</span>
                  <span className="mt-auto text-sm text-[#5577a8]">Touche pour changer de conversation</span>
                </>
              ) : (
                <>
                  <span className="text-5xl">📄</span>
                  <span className="mt-4 text-xl font-medium">Choisis le fichier</span>
                  <span className="mt-1 text-muted">.zip ou .txt exporté depuis WhatsApp</span>
                  <span className="mt-8 text-sm text-muted">🛡️ Lu sur ton téléphone. Personne dans la conv n&apos;est prévenu.</span>
                </>
              )}
            </button>
            <input ref={input} type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
            <details className="mt-4 rounded-2xl border border-line p-4">
              <summary className="cursor-pointer font-medium">Comment exporter ma discussion ?</summary>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted">
                <li>Ouvre la conversation dans WhatsApp.</li>
                <li>iPhone : touche le nom en haut. Android : ⋮ puis Plus.</li>
                <li>
                  Choisis <b>Exporter la discussion</b>, puis <b>Sans les médias</b>.
                </li>
                <li>Enregistre le fichier dans « Fichiers », puis reviens ici le choisir.</li>
              </ol>
            </details>
          </>
        )}

        {step === 2 && stats && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Qui parle le plus</h1>
            <div className="mt-8 flex flex-col gap-6">
              {stats.participants.slice(0, 8).map((p, i) => (
                <div key={p.alias}>
                  <div className="flex items-center gap-2 text-lg">
                    <span className="h-3 w-3 rounded-full" style={{ background: colorFor(p.alias, order) }} />
                    <span className="flex-1 truncate">{p.alias}</span>
                    <span className="text-muted">
                      <CountUp value={p.messages} delayMs={i * 120} /> 💬 {Math.round(p.share * 100)} %
                    </span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-soft">
                    <div
                      className="h-full rounded-full"
                      style={{
                        background: colorFor(p.alias, order),
                        width: `${(p.messages / stats.participants[0].messages) * 100}%`,
                        animation: `grow 1.2s cubic-bezier(0.2,0.7,0.2,1) ${i * 120}ms both`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <style>{`@keyframes grow{from{width:0}}`}</style>
          </>
        )}

        {step === 3 && rawStats && rawChat && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Mets les noms au propre</h1>
            <p className="mt-2 text-muted">Remplace les pseudos et les emojis par des prénoms simples, pour que Rayan sache qui est qui.</p>
            <div className="mt-7 flex flex-col gap-3">
              {rawStats.participants.slice(0, 15).map((p) => (
                <label key={p.alias} className="flex items-center gap-4 rounded-2xl border border-line p-3 focus-within:border-ink">
                  <Avatar name={names[p.alias] || p.alias} color={colorFor(p.alias, rawStats.participants.map((x) => x.alias))} size={44} />
                  <span className="flex-1">
                    {rawChat.participants[p.alias] !== names[p.alias] && (
                      <span className="block text-xs text-muted line-through">{rawChat.participants[p.alias]}</span>
                    )}
                    <input
                      value={names[p.alias] ?? ""}
                      onChange={(e) => setNames((n) => ({ ...n, [p.alias]: e.target.value }))}
                      placeholder={p.alias}
                      maxLength={30}
                      className="w-full bg-transparent text-lg outline-none"
                    />
                  </span>
                  <span className="text-sm text-muted">✏️</span>
                </label>
              ))}
            </div>
          </>
        )}

        {step === 4 && stats && chat && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Qui es-tu dans cette conversation ?</h1>
            <div className="mt-7 flex flex-col gap-3">
              {stats.participants.slice(0, 12).map((p) => (
                <button
                  key={p.alias}
                  type="button"
                  onClick={() => setMe(p.alias)}
                  className={`flex items-center gap-4 rounded-2xl border p-4 text-left text-lg transition ${
                    me === p.alias ? "border-ink bg-soft" : "border-line hover:border-ink/40"
                  }`}
                >
                  <Avatar name={p.alias} color={colorFor(p.alias, order)} />
                  <span className="flex-1">{chat.participants[p.alias] ?? p.alias}</span>
                  {me === p.alias && <span>✓</span>}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Choisis la langue de ton rapport</h1>
            <p className="mt-2 text-muted">Elle peut être différente de celle de ta conversation.</p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLang(l.id)}
                  className={`rounded-full border px-4 py-2.5 text-lg transition ${
                    lang === l.id ? "border-ink bg-ink text-paper" : "border-line hover:border-ink/40"
                  }`}
                >
                  {l.flag} {l.label}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 7 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Ton rapport sera envoyé ici</h1>
            <p className="mt-2 text-muted">Pas de compte, pas de mot de passe. Juste ton e-mail pour recevoir le rapport.</p>
            <label className="mt-7 flex items-center gap-3 rounded-2xl border border-line bg-soft px-4 py-4 focus-within:border-ink">
              <span className="text-xl">✉️</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ton@email.com"
                className="w-full bg-transparent text-lg outline-none"
              />
            </label>
          </>
        )}

        {step === 6 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">Un truc à dire à Rayan avant qu&apos;il lise ?</h1>
            <p className="mt-2 text-muted">Facultatif. Le contexte qu&apos;il ne peut pas deviner.</p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={5}
              placeholder="Ex : on s'est séparés en mars, je veux comprendre ce qui a coincé."
              className="mt-6 w-full rounded-2xl border border-line bg-soft p-4 text-lg outline-none focus:border-ink"
            />
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-paper via-paper to-transparent px-5 pb-6 pt-8">
        <div className="mx-auto max-w-xl">
          <button
            type="button"
            disabled={!canContinue}
            onClick={next}
            className={`w-full rounded-2xl px-6 py-4 text-lg font-medium text-white transition disabled:bg-[#9a9a9a] ${
              step === STEPS - 1 ? "bg-ink shadow-[0_10px_30px_-8px_rgba(255,90,31,0.7)]" : "bg-ink"
            }`}
          >
            {step === STEPS - 1 ? "✨ Créer mon rapport" : "Continuer →"}
          </button>
        </div>
      </div>
    </div>
  );
}

function signal(total: number) {
  if (total >= 2000) return { label: "📶 Signal excellent", color: "text-green-700" };
  if (total >= 300) return { label: "📶 Bon signal", color: "text-green-700" };
  return { label: "📶 Conversation courte, Rayan aura moins de matière", color: "text-amber-700" };
}
