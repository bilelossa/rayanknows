import "server-only";
import { redactChat } from "../chat/redact";
import { usageOf } from "../ai/pipeline";
import { mergedChat, portraitNotes, streamPortrait, type PortraitInput } from "../ai/portrait";
import { fixQuotes } from "../ai/quotes";
import { sendAlert, sendReportReady } from "../email";
import { pdfFileName, renderReportPdf } from "../pdf/report-pdf";
import { facetOf, portraitNames } from "./compare";
import { getPortrait, loadPortraitChats, updatePortrait } from "./store";
import type { PortraitRecord } from "./types";

// Writes a paid portrait in the background (Next `after()`), like runReport: the page polls
// /api/portraits/[id]/status and shows the text as it comes. Partial text is saved every FLUSH_MS.

const FLUSH_MS = 1200;

export async function portraitInput(record: PortraitRecord): Promise<PortraitInput> {
  // Links, codes and account details never reach the model (see chat/redact.ts)
  const messages = (await loadPortraitChats(record)).map(redactChat);
  return {
    lang: record.lang,
    meName: record.meName,
    userNote: record.userNote,
    chats: record.chats,
    messages,
    facets: record.chats.map((c) => facetOf({ ...c, me: record.meName }, c.stats, portraitNames(record.chats))).filter((f) => f !== null),
  };
}

/** Writes the paid portrait. Caller must have claimed it (claimPortrait). */
export async function runPortrait(id: string) {
  const record = await getPortrait(id);
  if (!record) return;
  try {
    const input = await portraitInput(record);
    let notes = record.notes;
    const usage = [...record.usage];
    if (!notes) {
      const read = await portraitNotes(input);
      notes = read.notes;
      usage.push(...read.usage);
      await updatePortrait(id, { notes });
    }
    const stream = streamPortrait(input, notes);
    let text = "";
    let last = 0;
    let pending: Promise<void> | null = null;
    stream.on("text", (t) => {
      text += t;
      if (Date.now() - last > FLUSH_MS && !pending) {
        last = Date.now();
        pending = updatePortrait(id, { report: text }).finally(() => (pending = null));
      }
    });
    const final = await stream.finalMessage();
    await pending;
    if (final.stop_reason === "refusal") throw new Error("refusal");
    // Which model really wrote it: a policy decline hands over to a fallback inside the same call
    const handovers = final.content.filter((b) => (b as { type: string }).type === "fallback");
    if (handovers.length) console.log("portrait fallback", id, final.model, JSON.stringify(handovers).slice(0, 300));
    // Text before and after a mid-stream handover is in separate blocks: never glue two words together
    const written = final.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .reduce((all, part) => (all && /\w$/.test(all) && /^\w/.test(part) ? `${all} ${part}` : all + part), "");
    // Every quote checked against the real messages of all the conversations
    const fix = fixQuotes(written, mergedChat(input));
    if (fix.replaced || fix.dropped || fix.unquoted) console.log("quotes", id, { replaced: fix.replaced, dropped: fix.dropped, unquoted: fix.unquoted });
    await updatePortrait(id, { report: fix.text, reportStatus: "done", usage: [...usage, usageOf(final)] });

    if (record.email) {
      const pdf = await portraitPdf(record, input, fix.text);
      const sent = await sendReportReady({
        to: record.email,
        chatId: record.id,
        accessKey: record.accessKey,
        names: record.chats.map((c) => c.label).join(", "),
        lang: record.lang,
        portrait: true,
        pdf,
      });
      if (!sent.error) await updatePortrait(id, { emailSentAt: new Date().toISOString() });
      else await sendAlert("E-mail du portrait non envoyé", `${record.meName} → ${record.email}\n${String(sent.error)}`);
    }
  } catch (error) {
    console.error("runPortrait", id, error);
    await updatePortrait(id, { reportStatus: "error" });
    await sendAlert(
      "Un portrait payé a échoué",
      `${record.meName} (${record.chats.length} conversations, ${record.email ?? "sans e-mail"})\nportrait ${id}\n\n${error instanceof Error ? `${error.message}\n${error.stack ?? ""}`.slice(0, 2000) : String(error)}`,
    );
  }
}

/** A failed PDF must not block the email: it then goes out with the link only */
export async function portraitPdf(record: PortraitRecord, input: PortraitInput, markdown: string) {
  try {
    const content = await renderReportPdf({
      markdown,
      participants: mergedChat(input).participants,
      uploaderAlias: record.meName,
      lang: record.lang,
      followUp: false,
      date: new Date(record.createdAt),
      look: record.chats.every((c) => c.source === "instagram") ? "instagram" : "whatsapp",
    });
    return { filename: pdfFileName({ [record.meName]: record.meName }, record.lang, false).replace(/\.pdf$/, "-portrait.pdf"), content };
  } catch (error) {
    console.error("portrait pdf", record.id, error);
    return undefined;
  }
}
