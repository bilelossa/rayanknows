import "server-only";
import { redactChat } from "./chat/redact";
import { streamReport, suggestFollowUps, usageOf, type ReportInput } from "./ai/pipeline";
import { fixQuotes } from "./ai/quotes";
import { sendAlert, sendReportReady } from "./email";
import { pdfFileName, renderReportPdf } from "./pdf/report-pdf";
import { getFollowUp, getRecord, listFollowUps, loadChat, updateFollowUp, updateRecord, type ChatRecord } from "./store";

// Generations run in the background (Next `after()`), detached from the browser:
// the page polls /api/chats/[id]/status and shows the text as it is written.
// Partial text is saved every FLUSH_MS so a reload picks up where it was.

const FLUSH_MS = 1200;

async function inputFor(record: ChatRecord): Promise<ReportInput> {
  return {
    // Links, codes and account details never reach the model (see chat/redact.ts)
    chat: redactChat(await loadChat(record.id)),
    stats: record.stats,
    kind: record.kind,
    lang: record.lang,
    uploaderAlias: record.uploaderAlias,
    userNote: record.userNote,
  };
}

async function writeWithFlush(
  run: Awaited<ReturnType<typeof streamReport>>,
  flush: (text: string) => Promise<void>,
): Promise<{ text: string; final: Awaited<ReturnType<typeof run.stream.finalMessage>> }> {
  let text = "";
  let last = 0;
  let pending: Promise<void> | null = null;
  run.stream.on("text", (t) => {
    text += t;
    if (Date.now() - last > FLUSH_MS && !pending) {
      last = Date.now();
      pending = flush(text).finally(() => (pending = null));
    }
  });
  const final = await run.stream.finalMessage();
  await pending;
  if (final.stop_reason === "refusal") throw new Error("refusal");
  const handovers = final.content.filter((b) => (b as { type: string }).type === "fallback");
  if (handovers.length) console.log("report fallback", final.model, JSON.stringify(handovers).slice(0, 300));
  // Text before and after a mid-stream handover is in separate blocks: never glue two words together
  const joined = final.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .reduce((all, part) => (all && /\w$/.test(all) && /^\w/.test(part) ? `${all} ${part}` : all + part), "");
  return { text: joined, final };
}

/** Writes the paid report. Caller must have claimed it (claimReport). */
export async function runReport(chatId: string) {
  const record = await getRecord(chatId);
  if (!record) return;
  try {
    const input = await inputFor(record);
    const run = await streamReport(input, { notes: record.notes ?? undefined });
    if (run.notes) await updateRecord(chatId, { notes: run.notes });
    const written = await writeWithFlush(run, (partial) => updateRecord(chatId, { report: partial }));
    const final = written.final;
    const text = checked(written.text, input, chatId);
    await updateRecord(chatId, {
      report: text,
      reportStatus: "done",
      usage: [...record.usage, ...run.notesUsage, usageOf(final)],
    });
    // Deep-dive ideas, ready for when they reach the bottom
    const s = await suggestFollowUps(text, record.lang).catch(() => null);
    if (s) await updateRecord(chatId, { suggestions: s.topics });
    if (record.email) {
      const pdf = await pdfFor(record, text, false);
      const sent = await sendReportReady({ to: record.email, chatId, accessKey: record.accessKey, names: names(record), lang: record.lang, pdf });
      if (!sent.error) await updateRecord(chatId, { emailSentAt: new Date().toISOString() });
      else await sendAlert("E-mail du rapport non envoyé", `${names(record)} → ${record.email}\n${String(sent.error)}`);
    }
  } catch (error) {
    console.error("runReport", chatId, error);
    await updateRecord(chatId, { reportStatus: "error" });
    await sendAlert("Un rapport payé a échoué", `${names(record)} (${record.stats.totalMessages} messages, ${record.email ?? "sans e-mail"})\nchat ${chatId}\n\n${describe(error)}`);
  }
}

/** Writes a paid follow-up report. Caller must have claimed it (claimFollowUp). */
export async function runFollowUp(followUpId: string) {
  const followUp = await getFollowUp(followUpId);
  if (!followUp) return;
  const record = await getRecord(followUp.chatId);
  if (!record?.report) return;
  try {
    const earlier = (await listFollowUps(record.id)).filter((f) => f.id !== followUpId && f.report).map((f) => f.report!);
    const input = await inputFor(record);
    const run = await streamReport(input, {
      notes: record.notes ?? undefined,
      followUp: { request: followUp.request, previousReports: [record.report, ...earlier] },
    });
    if (run.notes && !record.notes) await updateRecord(record.id, { notes: run.notes });
    const written = await writeWithFlush(run, (partial) => updateFollowUp(followUpId, { report: partial }));
    const final = written.final;
    const text = checked(written.text, input, followUpId);
    await updateFollowUp(followUpId, { report: text, status: "done" });
    await updateRecord(record.id, { usage: [...record.usage, ...run.notesUsage, usageOf(final)] });
    if (record.email) {
      const pdf = await pdfFor(record, text, true);
      const sent = await sendReportReady({ to: record.email, chatId: record.id, accessKey: record.accessKey, names: names(record), lang: record.lang, followUp: true, pdf });
      if (sent.error) await sendAlert("E-mail d'approfondissement non envoyé", `${names(record)} → ${record.email}\n${String(sent.error)}`);
    }
  } catch (error) {
    console.error("runFollowUp", followUpId, error);
    await updateFollowUp(followUpId, { status: "error" });
    await sendAlert("Un approfondissement payé a échoué", `${names(record)} (${record.email ?? "sans e-mail"})\nfollow-up ${followUpId}\n\n${describe(error)}`);
  }
}

/** A failed PDF must not block the email: it then goes out with the link only */
async function pdfFor(record: ChatRecord, markdown: string, followUp: boolean) {
  try {
    const content = await renderReportPdf({
      markdown,
      participants: record.participants,
      uploaderAlias: record.uploaderAlias,
      lang: record.lang,
      followUp,
      date: new Date(record.createdAt),
      look: record.stats.source === "instagram" ? "instagram" : "whatsapp",
    });
    return { filename: pdfFileName(record.participants, record.lang, followUp), content };
  } catch (error) {
    console.error("pdf", record.id, error);
    return undefined;
  }
}

function names(record: ChatRecord) {
  return Object.keys(record.participants).slice(0, 3).join(" & ");
}

/** Every quote checked against the chat before the report is final (see ai/quotes.ts) */
function checked(text: string, input: ReportInput, id: string) {
  const fix = fixQuotes(text, input.chat);
  if (fix.replaced || fix.dropped || fix.unquoted) console.log("quotes", id, { replaced: fix.replaced, dropped: fix.dropped, unquoted: fix.unquoted });
  return fix.text;
}

function describe(error: unknown) {
  return error instanceof Error ? `${error.message}\n${error.stack ?? ""}`.slice(0, 2000) : String(error);
}
