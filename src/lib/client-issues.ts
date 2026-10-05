// Browser side of the issue log: everything a visitor sees go wrong is reported to /api/issues
// (lib/issues.ts). Never send chat content here: a stable code, a short technical message, sizes.

const MAX_PER_PAGE = 25;
let sent = 0;

export function logIssue(area: string, code: string, opts: { message?: string; chatId?: string | null; extra?: Record<string, unknown> } = {}) {
  try {
    if (typeof window === "undefined" || sent >= MAX_PER_PAGE) return;
    sent++;
    const body = JSON.stringify({
      area,
      code,
      message: opts.message?.slice(0, 500),
      path: location.pathname,
      lang: document.documentElement.lang,
      chatId: opts.chatId ?? undefined,
      extra: opts.extra,
    });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/issues", blob)) fetch("/api/issues", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
  } catch {}
}

/** What a failed API answer tells us: its error key, else its HTTP status */
export function httpCode(status: number, error: unknown) {
  return typeof error === "string" && error ? error : `http_${status}`;
}

/** File facts that help without revealing anything: extension, size, type */
export function fileFacts(file: File | null | undefined) {
  if (!file) return undefined;
  return { ext: file.name.split(".").pop()?.toLowerCase().slice(0, 8), kb: Math.round(file.size / 1024), type: file.type.slice(0, 40) };
}
