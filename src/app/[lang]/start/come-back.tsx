"use client";

import { useState } from "react";
import { landingQuery } from "@/app/components/landing-params";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { logIssue } from "@/lib/client-issues";

// Shown with the Instagram export steps only: Meta can take a while to prepare the file, so the
// visitor may leave an email to get the link back. Optional, never asked anywhere else.

export function ComeBack() {
  const { t, locale } = useI18n();
  const c = t.wizard.comeBack;
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem("rk_email") ?? "";
    } catch {
      return "";
    }
  });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/come-back", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), lang: locale, query: landingQuery() }),
      });
      if (!res.ok) {
        logIssue("start.comeBack", `http_${res.status}`);
        setError(errorText(t, (await res.json().catch(() => ({}))).error));
        return setState("idle");
      }
      try {
        localStorage.setItem("rk_email", email.trim());
      } catch {}
      setState("sent");
    } catch {
      setError(t.errors.connection);
      setState("idle");
    }
  }

  if (state === "sent") return <p className="flow-pop mt-4 rounded-2xl bg-soft px-4 py-3 font-medium">{c.sent}</p>;

  return (
    <form onSubmit={submit} className="mt-4 rounded-2xl bg-soft p-4">
      <p className="font-semibold">{c.title}</p>
      <p className="mt-1 text-sm text-muted">{c.hint}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.wizard.emailPlaceholder}
          autoComplete="email"
          className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2.5 text-base"
        />
        <button type="submit" disabled={state === "sending"} className="shrink-0 rounded-xl bg-ink px-4 py-2.5 font-semibold text-white disabled:opacity-50">
          {c.send}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </form>
  );
}
