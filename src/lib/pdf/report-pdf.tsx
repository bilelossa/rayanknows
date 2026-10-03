import "server-only";
import path from "node:path";
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { intlOf, messages } from "@/i18n";
import type { ReportLang } from "../chat/types";
import { CHAPTER, segment, splitReport, type Bubble } from "../report-format";

// The downloadable report: same content as the page, laid out like a little book.

const FONTS = path.join(process.cwd(), "src", "fonts");
const AVATAR = path.join(process.cwd(), "src", "assets", "rayan.png");

let registered = false;
function registerFonts() {
  if (registered) return;
  registered = true;
  Font.register({
    family: "Garamond",
    fonts: [
      { src: path.join(FONTS, "eb-garamond-400-normal.ttf") },
      { src: path.join(FONTS, "eb-garamond-400-italic.ttf"), fontStyle: "italic" },
      { src: path.join(FONTS, "eb-garamond-600-normal.ttf"), fontWeight: 600 },
    ],
  });
  Font.register({
    family: "Inter",
    fonts: [
      { src: path.join(FONTS, "inter-400-normal.ttf") },
      { src: path.join(FONTS, "inter-400-italic.ttf"), fontStyle: "italic" },
      { src: path.join(FONTS, "inter-600-normal.ttf"), fontWeight: 600 },
    ],
  });
  Font.registerEmojiSource({ format: "png", url: "https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/" });
  // Keep words whole (French text breaks badly with automatic hyphenation)
  Font.registerHyphenationCallback((word) => [word]);
}

const INK = "#111111";
const MUTED = "#6b6b6b";
const ACCENT = "#ff5a1f";
const PALETTE = ["#20b8a6", "#3b82f6", "#e1306c", "#f59e0b", "#8b5cf6", "#10b981", "#ef4444", "#0ea5e9"];

const s = StyleSheet.create({
  cover: { backgroundColor: INK, color: "#ffffff", padding: 56, fontFamily: "Inter", justifyContent: "space-between" },
  kicker: { fontSize: 9, letterSpacing: 2.5, color: ACCENT, fontWeight: 600 },
  coverTitle: { fontFamily: "Garamond", fontSize: 40, lineHeight: 1.08, marginTop: 22 },
  coverNames: { fontSize: 12, color: "#bdbdbd", marginTop: 18 },
  rayanCard: { flexDirection: "row", alignItems: "center", marginTop: 36, padding: 14, borderRadius: 14, backgroundColor: "#1d1d1d" },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  page: { paddingTop: 54, paddingBottom: 64, paddingHorizontal: 56, fontFamily: "Inter", color: INK, backgroundColor: "#ffffff" },
  p: { fontSize: 10.5, lineHeight: 1.62, marginBottom: 9 },
  h3: { fontFamily: "Garamond", fontSize: 15, fontWeight: 600, marginTop: 8, marginBottom: 6 },
  li: { flexDirection: "row", marginBottom: 5 },
  chapterLabel: { fontSize: 8.5, letterSpacing: 2.5, color: ACCENT, fontWeight: 600, marginTop: 22 },
  chapterTitle: { fontFamily: "Garamond", fontSize: 24, lineHeight: 1.12, marginTop: 6, marginBottom: 14 },
  rule: { borderTopWidth: 0.6, borderTopColor: "#e2e2e2", marginTop: 10 },
  thread: { backgroundColor: "#efeae2", borderRadius: 12, padding: 9, marginVertical: 8 },
  bubble: { maxWidth: "82%", borderRadius: 9, paddingVertical: 5, paddingHorizontal: 8, marginVertical: 2 },
  igThread: { backgroundColor: "#ffffff", borderWidth: 0.6, borderColor: "#e6e6e6", borderRadius: 12, padding: 10, marginVertical: 8 },
  igBubble: { borderRadius: 11, paddingVertical: 5, paddingHorizontal: 9 },
  footer: { position: "absolute", bottom: 28, left: 56, right: 56, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: MUTED },
});

/** The PDF emoji images only cover single emojis: drop skin tones and ZWJ suffixes (🧍🏻‍♀️ → 🧍) */
function simplifyEmoji(text: string) {
  return (
    text
      .replace(/[\u{1F3FB}-\u{1F3FF}]|\u200D\p{Extended_Pictographic}\uFE0F?/gu, "")
      // Symbols like ❤ ☺ ✌ are only treated as emojis (and drawn as images) with the U+FE0F selector:
      // without it they fall back to the text font, which has no glyph for them
      .replace(/(?![\u00A9\u00AE\u2122])(\p{Extended_Pictographic})(?!\uFE0F)/gu, (c) => (/\p{Emoji_Presentation}/u.test(c) ? c : `${c}\uFE0F`))
      // Two emoji images back to back break react-pdf's line layout (the line lands on the next one): space them
      .replace(/(\p{Extended_Pictographic}\uFE0F?)(?=\p{Extended_Pictographic})/gu, "$1 ")
  );
}

/** **bold**, *italic* and _italic_ inside a line */
function inline(raw: string): ReactNode[] {
  const text = simplifyEmoji(raw);
  return text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g).map((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) return <Text key={i} style={{ fontWeight: 600 }}>{part.slice(2, -2)}</Text>;
    if (/^(\*|_).+(\*|_)$/.test(part)) return <Text key={i} style={{ fontStyle: "italic" }}>{part.slice(1, -1)}</Text>;
    return part;
  });
}

function Prose({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b && b !== "---");
  return (
    <>
      {blocks.map((block, i) => {
        if (block.startsWith("### ")) return <Text key={i} style={s.h3}>{inline(block.slice(4))}</Text>;
        const lines = block.split("\n");
        if (lines.every((l) => /^[-*] /.test(l))) {
          return (
            <View key={i} style={{ marginBottom: 8 }}>
              {lines.map((l, j) => (
                <View key={j} style={s.li}>
                  <Text style={{ fontSize: 10.5, width: 12 }}>•</Text>
                  <Text style={[s.p, { flex: 1, marginBottom: 0 }]}>{inline(l.slice(2))}</Text>
                </View>
              ))}
            </View>
          );
        }
        return <Text key={i} style={s.p}>{inline(lines.join(" "))}</Text>;
      })}
    </>
  );
}

type Look = "whatsapp" | "instagram";

function Thread({ items, me, names, order, look }: { items: Bubble[]; me: string | null; names: Record<string, string>; order: string[]; look: Look }) {
  if (look === "instagram") return <InstagramThread items={items} me={me} names={names} order={order} />;
  return (
    <View style={s.thread} wrap={false}>
      {items.map((b, j) => {
        const mine = !!b.sender && b.sender === me;
        const showName = !!b.sender && !mine && items[j - 1]?.sender !== b.sender;
        const color = PALETTE[Math.max(0, order.indexOf(b.sender ?? "")) % PALETTE.length];
        return (
          <View key={j} style={[s.bubble, { alignSelf: mine ? "flex-end" : "flex-start", backgroundColor: mine ? "#d9fdd3" : "#ffffff" }]}>
            {showName && <Text style={{ fontSize: 8, fontWeight: 600, color, marginBottom: 1 }}>{names[b.sender!] ?? b.sender}</Text>}
            <Text style={{ fontSize: 10, lineHeight: 1.4 }}>{simplifyEmoji(b.text)}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Instagram DMs: white, grey bubbles with the sender's round initial, yours in Instagram's purple */
function InstagramThread({ items, me, names, order }: { items: Bubble[]; me: string | null; names: Record<string, string>; order: string[] }) {
  const group = order.length > 2;
  return (
    <View style={s.igThread} wrap={false}>
      {items.map((b, j) => {
        const mine = !!b.sender && b.sender === me;
        const first = items[j - 1]?.sender !== b.sender;
        const last = items[j + 1]?.sender !== b.sender;
        const name = b.sender ? (names[b.sender] ?? b.sender) : "";
        const color = PALETTE[Math.max(0, order.indexOf(b.sender ?? "")) % PALETTE.length];
        return (
          <View key={j} style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: mine ? "flex-end" : "flex-start", marginTop: first && j ? 6 : 1.5 }}>
            {!mine && (
              <View style={{ width: 18, marginRight: 5 }}>
                {last && b.sender ? (
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontSize: 7, fontWeight: 600, color: "#ffffff" }}>{name.charAt(0).toUpperCase()}</Text>
                  </View>
                ) : null}
              </View>
            )}
            <View style={{ maxWidth: "78%" }}>
              {!mine && group && first ? <Text style={{ fontSize: 7, color: MUTED, marginLeft: 8, marginBottom: 1.5 }}>{name}</Text> : null}
              <View style={[s.igBubble, { backgroundColor: mine ? "#7a4cf5" : "#efefef" }]}>
                <Text style={{ fontSize: 10, lineHeight: 1.4, color: mine ? "#ffffff" : INK }}>{simplifyEmoji(b.text)}</Text>
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Body({ text, me, names, order, look }: { text: string; me: string | null; names: Record<string, string>; order: string[]; look: Look }) {
  return (
    <>
      {segment(text).map((seg, i) =>
        seg.kind === "md" ? <Prose key={i} text={seg.text} /> : <Thread key={i} items={seg.items} me={me} names={names} order={order} look={look} />,
      )}
    </>
  );
}

export type PdfInput = {
  markdown: string;
  participants: Record<string, string>;
  uploaderAlias: string | null;
  /** The PDF's labels follow the report language (English for languages the site doesn't have) */
  lang: ReportLang;
  followUp: boolean;
  date: Date;
  /** Quoted messages drawn like the app the chat came from */
  look?: Look;
};

export async function renderReportPdf(input: PdfInput): Promise<Buffer> {
  registerFonts();
  const { title, intro, chapters } = splitReport(input.markdown);
  const order = Object.keys(input.participants);
  const names = order.slice(0, 4).join(" & ");
  const me = input.uploaderAlias && input.participants[input.uploaderAlias] ? input.uploaderAlias : null;
  const t = messages(input.lang);
  const kicker = input.followUp ? t.pdf.kickerFollowUp : t.report.kicker;
  const date = input.date.toLocaleDateString(intlOf(input.lang), { day: "numeric", month: "long", year: "numeric" });

  const doc = (
    <Document title={title || "Rayan"} author="Rayan Knows" creator="rayanknows.com">
      <Page size="A4" style={s.cover}>
        <View>
          <Text style={s.kicker}>{`RAYAN · ${kicker.toUpperCase()}`}</Text>
          <Text style={s.coverTitle}>{title}</Text>
          <Text style={s.coverNames}>{names}</Text>
          <View style={s.rayanCard}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            <Image src={AVATAR} style={s.avatar} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, fontWeight: 600 }}>Rayan</Text>
              <Text style={{ fontSize: 9.5, color: "#bdbdbd", marginTop: 2 }}>
                {t.report.tagline}
              </Text>
            </View>
          </View>
        </View>
        <Text style={{ fontSize: 9, color: "#8a8a8a" }}>{`${date} · rayanknows.com`}</Text>
      </Page>

      <Page size="A4" style={s.page} wrap>
        {intro.trim() ? <Body text={intro} me={me} names={input.participants} order={order} look={input.look ?? "whatsapp"} /> : null}
        {chapters.map((c, i) => (
          <View key={i}>
            <View wrap={false} minPresenceAhead={140}>
              <View style={s.rule} />
              <Text style={s.chapterLabel}>{`${CHAPTER[input.lang].toUpperCase()} ${i + 1}`}</Text>
              <Text style={s.chapterTitle}>{inline(c.title)}</Text>
            </View>
            <Body text={c.text} me={me} names={input.participants} order={order} look={input.look ?? "whatsapp"} />
          </View>
        ))}
        <View style={s.footer} fixed>
          <Text>Rayan · rayanknows.com</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
  return renderToBuffer(doc);
}

export function pdfFileName(participants: Record<string, string>, lang: string, followUp = false) {
  const suffix = followUp ? messages(lang).pdf.fileSuffix : "";
  const names = Object.keys(participants).slice(0, 3).join(" & ");
  return `Rayan - ${names}${suffix}.pdf`.replace(/[\\/:*?"<>|]/g, "");
}
