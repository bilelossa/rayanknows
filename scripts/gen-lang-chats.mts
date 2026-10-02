// Generates realistic synthetic WhatsApp exports in several languages for the eval bench,
// rendered in each country's native iOS and Android export formats (with localized system
// and media lines), plus a ground-truth file to check the parser against.
//
//   npx tsx --env-file=.env.local scripts/gen-lang-chats.mts [--langs en,es] [--render-only]
//
// Writes evals/cases/<n>-<lang>/{_chat.txt, case.json, story.json, script.txt}
// and evals/runs/_parser-fixtures/<lang>-{ios,android}.txt + <lang>-truth.json (all gitignored).

import Anthropic from "@anthropic-ai/sdk";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { usageOf } from "../src/lib/ai/pipeline";

const MODEL = "claude-sonnet-5-5";
const SPEND = "evals/runs/_spend.jsonl";
const { values } = parseArgs({ options: { langs: { type: "string" }, "render-only": { type: "boolean", default: false }, "per-chunk": { type: "string" } } });
// Sonnet overshoots the requested count by ~30 %: pass --per-chunk to aim the remaining months lower.
const PER_CHUNK = values["per-chunk"] ? Number(values["per-chunk"]) : undefined;

type Lang = "en" | "es" | "it" | "pt" | "de";
type Spec = {
  id: string;
  lang: Lang;
  kind: "couple" | "group" | "family";
  primary: "ios" | "android";
  year: number;
  months: number[]; // 1-based, one generation chunk per month
  perChunk: number;
  me: string; // alias the uploader has in the parsed chat
  groupName?: string;
  /** sender short name in the script -> display name in the export */
  people: Record<string, string>;
  brief: string;
};

const SPECS: Spec[] = [
  {
    id: "4-en",
    lang: "en",
    kind: "couple",
    primary: "ios",
    year: 2025,
    months: [1, 2, 3, 4],
    perChunk: 320,
    me: "Maddie",
    people: { Maddie: "Maddie Kowalski", Jake: "Jake 🌵" },
    brief:
      "A US couple in their late 20s, together ~1 year, Maddie (ER nurse in Austin, night shifts, dry humor, overthinks) and Jake (software sales, golden retriever energy, bad at planning, obsessed with his sourdough starter named Gerald). American texting: lol, lmao, omg, ngl, fr, bc, u, ur, rn, idk, babe, 'im crying', all-lowercase bursts, typos, some caps for emphasis. Running jokes: Gerald the sourdough starter, Jake's fantasy football league, a raccoon that keeps raiding their trash ('Kevin'). Arc: Jan cozy + moving-in-together talk; Feb Valentine's mixup and the big fight (Jake forgot her shift swap, she feels she plans everything, he goes silent for a day); late Feb/March reconciliation, a 3am heart-to-heart after a rough ER shift (a patient died), Jake's mom visiting; April signing a lease together, small wobble about money, ends sweet.",
  },
  {
    id: "5-es",
    lang: "es",
    kind: "group",
    primary: "android",
    year: 2025,
    months: [2, 3, 4, 5],
    perChunk: 330,
    me: "Lucía",
    groupName: "Los de siempre 🍻",
    people: { Lucía: "Lucía", Pablo: "Pablo Gómez", Marta: "Marta 🌻", Dani: "Dani", Iker: "Iker Bcn" },
    brief:
      "A group of 5 friends from Madrid in their mid 20s (Iker moved to Barcelona for work). Spain Spanish texting: jajajaja, jajsjs, q, xq, tb, tmb, vale, tío/tía, en plan, mazo, flipar, qué fuerte, me renta, ostras, hostia, joder (sparingly), venga, porfa, 'estoy muerta', audios long and frequent. Lucía organizes everything; Pablo always late and broke, Bizum jokes; Marta sends memes and is going through a breakup with her boyfriend Rubén; Dani is quiet, then drops devastating one-liners; Iker feels left out from Barcelona. Running jokes: the eternal plan of a casa rural trip that never gets booked, 'el bar de Paco', Pablo's 'llego en 5'. Arc: Feb planning Marta's birthday; March Marta's breakup, late-night support, then a fight between Lucía and Pablo about him bailing again (and Iker saying the group forgets him); April reconciliation, Semana Santa, finally booking the casa rural; May the trip itself and an emotional message from Iker.",
  },
  {
    id: "6-it",
    lang: "it",
    kind: "couple",
    primary: "ios",
    year: 2025,
    months: [3, 4, 5, 6],
    perChunk: 320,
    me: "Giulia",
    people: { Giulia: "Giulia", Marco: "Marco ❤️" },
    brief:
      "An Italian couple, Giulia (architecture PhD in Milan, sharp and ironic) and Marco (physio in Bologna, from Naples, affectionate, jealous streak, calls his mother daily): long distance, Frecciarossa weekends. Italian texting: ahahah, ahah, cmq, nn, xké, tvb, tat, ti amo, amo, boh, raga, dai, vabbè, mi manchi, figurati, 'sto morendo', regional bits from Marco (uè, jamm). Running jokes: Marco's mother 'la Signora Rita' and her ragù tupperware, Trenitalia delays, Giulia's plant collection. Arc: March sweet + planning to move in; April the fight (Giulia goes to a conference dinner, posts a story with a colleague, Marco jealous, she feels controlled, cold silence, deleted messages); late April long late-night reconciliation call aftermath and honest texts; May Marco proposes moving to Milan, fears about his job; June first holiday in Puglia, ends tender.",
  },
  {
    id: "7-pt",
    lang: "pt",
    kind: "family",
    primary: "android",
    year: 2025,
    months: [5, 6, 7, 8],
    perChunk: 320,
    me: "Bruna",
    groupName: "Família Oliveira 💛",
    people: { Bruna: "Bruna", Mãe: "Mãe", Pai: "Pai", Thiago: "Thiago", "Tia Cida": "Tia Cida", "Tio Zé": "+55 11 98765-4321" },
    brief:
      "A Brazilian family group from São Paulo: Bruna (28, designer, sarcastic, moved out), her brother Thiago (24, gamer, does nothing, says 'kkkkk'), Mãe (sends 'Bom dia' images, audios, worries, 'amém', lots of emojis 🙏😘), Pai (all caps sometimes, Corinthians fan, forwards fake news, churrasco), Tia Cida (gossip, prayers, always asks when Bruna will marry), Tio Zé (unsaved number, forwards stuff, tells jokes). Brazilian Portuguese texting: kkkkkk, rs, vc, tbm, mds, pfv, nmrl, slk, oxe, aff, tô, tá, né, 'gente', 'amei', 'morri'. Running jokes: Pai's fake news chains, the dog Pipoca, Tia Cida's 'e o namorado?', the eternal churrasco. Arc: May Mother's Day planning; June Pai's health scare (hospital exam), family tension between Bruna and Thiago about who helps, a real fight where Bruna leaves the group for a day and is re-added; July reconciliation, Festa Junina/julina, Pai recovering, late-night Bruna and Mãe messages; August Pai's birthday churrasco, a sweet audio and message from Pai.",
  },
  {
    id: "8-de",
    lang: "de",
    kind: "couple",
    primary: "ios",
    year: 2025,
    months: [7, 8, 9, 10],
    perChunk: 320,
    me: "Lena",
    people: { Lena: "Lena ❤️", Jonas: "Jonas" },
    brief:
      "A German couple in Berlin, Lena (UX designer, spontaneous, chaotic, from Cologne) and Jonas (civil engineer, structured, dry humor, from Bavaria, climbing addict). Together 2 years. German texting: haha, hdl, hdgdl, lol, digga (Jonas ironically), safe, jz, kp, vllt, gn8, Schatz, Schnucki, 'ich kann nicht mehr', 'ja ne', 'na', 'mega', 'krass', 'läuft', 'Feierabend', lower-case, typos, no punctuation. Running jokes: the BVG/S-Bahn always late, Jonas's spreadsheets for everything, their sad Monstera 'Günther', Lena's 'nur noch 5 min'. Arc: July summer, Spreepark, planning a trip to the Alps; August Lena gets a job offer in Hamburg, she hides it for a week, Jonas finds out, big fight (cold, then explosive), deleted messages, a night apart; September long honest texts, reconciliation, they decide together; October first steps of long distance or a compromise, ends warm.",
  },
];

// ---------- localized export strings ----------

type Loc = {
  encryption: { ios: string; android: string };
  media: { ios: Record<string, string>; android: string };
  deleted: { other: string; mine: string };
  deletedIos: { other: string; mine: string };
  edited: { ios: string; android: string };
  missedCall: string; // iOS only
  doc: (file: string) => string; // iOS
  created: (who: string, group: string) => string;
  added: (who: string, whom: string) => string;
  left: (who: string) => string;
  addedBack: (who: string, whom: string) => string;
};

const L: Record<Lang, Loc> = {
  en: {
    encryption: {
      ios: "Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.",
      android: "Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them. Tap to learn more.",
    },
    media: { ios: { photo: "image omitted", video: "video omitted", voice: "audio omitted", sticker: "sticker omitted", gif: "GIF omitted" }, android: "<Media omitted>" },
    deleted: { other: "This message was deleted", mine: "You deleted this message" },
    deletedIos: { other: "This message was deleted.", mine: "You deleted this message." },
    edited: { ios: "<This message was edited>", android: "<This message was edited>" },
    missedCall: "Missed voice call, ‎Tap to call back",
    doc: (f) => `${f} • ‎2 pages ‎document omitted`,
    created: (w, g) => `${w} created group "${g}"`,
    added: (w, x) => `${w} added ${x}`,
    left: (w) => `${w} left`,
    addedBack: (w, x) => `${w} added ${x}`,
  },
  es: {
    encryption: {
      ios: "Los mensajes y las llamadas están cifrados de extremo a extremo. Nadie fuera de este chat, ni siquiera WhatsApp, puede leerlos ni escucharlos.",
      android: "Los mensajes y las llamadas están cifrados de extremo a extremo. Nadie fuera de este chat, ni siquiera WhatsApp, puede leerlos ni escucharlos. Toca para obtener más información.",
    },
    media: { ios: { photo: "imagen omitida", video: "vídeo omitido", voice: "audio omitido", sticker: "sticker omitido", gif: "GIF omitido" }, android: "<Multimedia omitido>" },
    deleted: { other: "Se eliminó este mensaje.", mine: "Eliminaste este mensaje." },
    deletedIos: { other: "Se eliminó este mensaje.", mine: "Eliminaste este mensaje." },
    edited: { ios: "<Se editó este mensaje.>", android: "<Se editó este mensaje.>" },
    missedCall: "Llamada de voz perdida, ‎Toca para devolver la llamada",
    doc: (f) => `${f} • ‎2 páginas ‎documento omitido`,
    created: (w, g) => `${w} creó el grupo "${g}"`,
    added: (w, x) => `${w} añadió a ${x}`,
    left: (w) => `${w} salió del grupo`,
    addedBack: (w, x) => `${w} añadió a ${x}`,
  },
  it: {
    encryption: {
      ios: "I messaggi e le chiamate sono crittografati end-to-end. Nessuno al di fuori di questa chat, nemmeno WhatsApp, può leggerli o ascoltarli.",
      android: "I messaggi e le chiamate sono crittografati end-to-end. Nessuno al di fuori di questa chat, nemmeno WhatsApp, può leggerli o ascoltarli. Tocca per saperne di più.",
    },
    media: { ios: { photo: "immagine omessa", video: "video omesso", voice: "audio omesso", sticker: "sticker omesso", gif: "GIF omessa" }, android: "<Media omessi>" },
    deleted: { other: "Questo messaggio è stato eliminato", mine: "Hai eliminato questo messaggio" },
    deletedIos: { other: "Questo messaggio è stato eliminato.", mine: "Hai eliminato questo messaggio." },
    edited: { ios: "<Questo messaggio è stato modificato>", android: "<Questo messaggio è stato modificato>" },
    missedCall: "Chiamata vocale persa, ‎Tocca per richiamare",
    doc: (f) => `${f} • ‎2 pagine ‎documento omesso`,
    created: (w, g) => `${w} ha creato il gruppo "${g}"`,
    added: (w, x) => `${w} ha aggiunto ${x}`,
    left: (w) => `${w} è uscito`,
    addedBack: (w, x) => `${w} ha aggiunto ${x}`,
  },
  pt: {
    encryption: {
      ios: "As mensagens e as chamadas são protegidas com a criptografia de ponta a ponta. Ninguém fora desta conversa, nem mesmo o WhatsApp, pode ler ou ouvi-las.",
      android: "As mensagens e ligações são protegidas com a criptografia de ponta a ponta e ficam somente entre você e os participantes desta conversa. Nem mesmo o WhatsApp pode ler ou ouvi-las. Toque para saber mais.",
    },
    media: { ios: { photo: "imagem ocultada", video: "vídeo omitido", voice: "áudio ocultado", sticker: "figurinha omitida", gif: "GIF omitido" }, android: "<Mídia oculta>" },
    deleted: { other: "Mensagem apagada", mine: "Você apagou esta mensagem" },
    deletedIos: { other: "Esta mensagem foi apagada.", mine: "Você apagou esta mensagem." },
    edited: { ios: "<Mensagem editada>", android: "<Mensagem editada>" },
    missedCall: "Chamada de voz perdida, ‎Toque para retornar a ligação",
    doc: (f) => `${f} • ‎2 páginas ‎documento omitido`,
    created: (w, g) => `${w} criou o grupo "${g}"`,
    added: (w, x) => `${w} adicionou ${x}`,
    left: (w) => `${w} saiu`,
    addedBack: (w, x) => `${w} adicionou ${x}`,
  },
  de: {
    encryption: {
      ios: "Nachrichten und Anrufe sind Ende-zu-Ende-verschlüsselt. Niemand außerhalb dieses Chats kann sie lesen oder anhören, nicht einmal WhatsApp.",
      android: "Nachrichten und Anrufe sind Ende-zu-Ende-verschlüsselt. Niemand außerhalb dieses Chats kann sie lesen oder anhören, nicht einmal WhatsApp. Tippe, um mehr zu erfahren.",
    },
    media: { ios: { photo: "Bild weggelassen", video: "Video weggelassen", voice: "Audio weggelassen", sticker: "Sticker weggelassen", gif: "GIF weggelassen" }, android: "<Medien ausgeschlossen>" },
    deleted: { other: "Diese Nachricht wurde gelöscht.", mine: "Du hast diese Nachricht gelöscht." },
    deletedIos: { other: "Diese Nachricht wurde gelöscht.", mine: "Du hast diese Nachricht gelöscht." },
    edited: { ios: "<Diese Nachricht wurde bearbeitet.>", android: "<Diese Nachricht wurde bearbeitet>" },
    missedCall: "Verpasster Sprachanruf, ‎Zum Zurückrufen tippen",
    doc: (f) => `${f} • ‎2 Seiten ‎Dokument weggelassen`,
    created: (w, g) => `${w} hat die Gruppe „${g}“ erstellt`,
    added: (w, x) => `${w} hat ${x} hinzugefügt`,
    left: (w) => `${w} hat die Gruppe verlassen`,
    addedBack: (w, x) => `${w} hat ${x} hinzugefügt`,
  },
};

// ---------- dates in each country's native format ----------

const p2 = (n: number) => String(n).padStart(2, "0");
const NNBSP = " ";

function stamp(lang: Lang, os: "ios" | "android", d: Date) {
  const [Y, M, D, h, m, s] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()];
  const yy = p2(Y % 100);
  if (lang === "en") {
    const h12 = h % 12 || 12;
    const ap = h < 12 ? "AM" : "PM";
    return os === "ios" ? `[${M}/${D}/${yy}, ${h12}:${p2(m)}:${p2(s)}${NNBSP}${ap}]` : `${M}/${D}/${yy}, ${h12}:${p2(m)}${NNBSP}${ap} -`;
  }
  if (lang === "de") return os === "ios" ? `[${p2(D)}.${p2(M)}.${yy}, ${p2(h)}:${p2(m)}:${p2(s)}]` : `${p2(D)}.${p2(M)}.${yy}, ${p2(h)}:${p2(m)} -`;
  if (lang === "es") return os === "ios" ? `[${D}/${M}/${yy}, ${h}:${p2(m)}:${p2(s)}]` : `${D}/${M}/${yy}, ${h}:${p2(m)} -`;
  if (lang === "it") return os === "ios" ? `[${p2(D)}/${p2(M)}/${yy}, ${p2(h)}:${p2(m)}:${p2(s)}]` : `${p2(D)}/${p2(M)}/${yy}, ${p2(h)}:${p2(m)} -`;
  // pt-BR
  return os === "ios" ? `[${p2(D)}/${p2(M)}/${Y}, ${p2(h)}:${p2(m)}:${p2(s)}]` : `${p2(D)}/${p2(M)}/${Y} ${p2(h)}:${p2(m)} -`;
}

// ---------- generation ----------

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

const FORMAT = `Output ONLY script lines, one WhatsApp message per line, no commentary, no markdown fences:
MM-DD HH:MM | Sender | message text
- Sender is exactly one of the given short names.
- Inside a message, a line break is written as ⏎ (use it for a few multi-line messages).
- Special tokens instead of text (alone on the line's text part): [PHOTO] [VIDEO] [VOICE] [STICKER] [GIF] [DELETED] [MISSED_CALL] [DOC:filename.pdf]
- A photo with a caption: [PHOTO] caption text
- A message the sender later edited: text then [EDITED] at the end.
- Optional system events (text part, sender is the person doing it): [LEFT] (that person leaves the group) / [ADD:Name] (re-adds someone). Only for groups, only if the story calls for it.
- Times are 24h, chronological, realistic: bursts of quick messages, long gaps, late-night conversations (00:00-03:00), mornings, days with no messages.`;

async function generate(spec: Spec) {
  const dir = path.join("evals/cases", spec.id);
  await mkdir(dir, { recursive: true });
  const storyFile = path.join(dir, "story.json");
  const scriptFile = path.join(dir, "script.txt");
  const done: string[] = existsSync(scriptFile) ? (await readFile(scriptFile, "utf8")).split("\n").filter(Boolean) : [];
  const chunksDone = existsSync(storyFile) ? (JSON.parse(await readFile(storyFile, "utf8")).chunksDone as number) : 0;
  const names = Object.keys(spec.people).join(", ");
  const languageName = { en: "American English", es: "Spain Spanish (castellano, Madrid)", it: "Italian", pt: "Brazilian Portuguese (São Paulo)", de: "German (Germany)" }[spec.lang];

  const system = `You write fully realistic WhatsApp chat logs for testing a chat-analysis product. The output must be indistinguishable from a real export of real people texting in ${languageName}: native slang, abbreviations, typos, autocorrect fails, missing punctuation, inconsistent capitalization, emojis used the way natives use them, very short messages sent in bursts, voice notes and photos, inside jokes that come back, and a genuine emotional arc. Never sound like a novel or a translation. Messages are mostly 1 to 12 words; some long emotional ones. Avoid anything explicit. ${FORMAT}`;

  const perChunk = PER_CHUNK ?? spec.perChunk;
  for (let i = chunksDone; i < spec.months.length; i++) {
    const month = spec.months[i];
    const recent = done.slice(-40).join("\n");
    const user = [
      `Chat: ${spec.kind === "couple" ? "a couple's private chat" : `a WhatsApp group "${spec.groupName}"`}. Short names: ${names}.`,
      `Story bible:\n${spec.brief}`,
      `Write month ${i + 1} of ${spec.months.length}: ${spec.year}-${p2(month)} (dates MM-DD within month ${p2(month)} only), about ${perChunk} messages, following the arc for this month. Include roughly ${Math.round(perChunk * 0.06)} media tokens (mostly [PHOTO] and [VOICE], some [STICKER]/[GIF]/[VIDEO]), 2-4 [DELETED], 1-3 [EDITED]${spec.primary === "ios" ? ", 1-2 [MISSED_CALL]" : ""}, and ${i === 0 ? "one [DOC:...]" : "no DOC"}.`,
      recent ? `The chat so far ends with:\n${recent}\nContinue seamlessly (callbacks to earlier jokes welcome).` : `This is the very beginning of the export (the relationship already exists).`,
    ].join("\n\n");
    const stream = anthropic().beta.messages.stream({
      model: MODEL,
      max_tokens: 20_000,
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: user }],
    });
    const final = await stream.finalMessage();
    const usage = usageOf(final);
    await appendFile(SPEND, JSON.stringify({ step: "gen", case: spec.id, chunk: i, ...usage, at: new Date().toISOString() }) + "\n");
    const text = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const lines = text.split("\n").map((l) => l.trim()).filter((l) => /^\d{2}-\d{2} \d{1,2}:\d{2} \| [^|]+ \| .+/.test(l));
    done.push(...lines);
    await writeFile(scriptFile, done.join("\n") + "\n");
    await writeFile(storyFile, JSON.stringify({ chunksDone: i + 1 }));
    console.log(`${spec.id} month ${i + 1}: ${lines.length} lines, $${usage.costUsd} (${final.stop_reason})`);
  }
}

// ---------- rendering ----------

type Truth = { sender: string; media: boolean; deleted: boolean; text: string; iso: string };

function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

function render(spec: Spec, script: string[], os: "ios" | "android") {
  const loc = L[spec.lang];
  const rnd = seeded(42);
  const out: string[] = [];
  const truth: Truth[] = [];
  const display = (short: string) => spec.people[short] ?? short;
  const LRM = "‎";
  const isGroup = spec.kind !== "couple";
  const sysOwner = isGroup ? spec.groupName! : display(Object.keys(spec.people).find((p) => p !== spec.me)!);
  let last = 0;
  const parsed = script
    .map((l) => /^(\d{2})-(\d{2}) (\d{1,2}):(\d{2}) \| ([^|]+?) \| (.+)$/.exec(l))
    .filter((m): m is RegExpExecArray => !!m && !!spec.people[m[5].trim()]);
  const first = parsed[0];
  const firstDate = new Date(Date.UTC(spec.year, +first[1] - 1, +first[2], +first[3], +first[4], 0));

  const sys = (d: Date, text: string) => {
    if (os === "ios") out.push(`${LRM}${stamp(spec.lang, os, d)} ${sysOwner}: ${LRM}${text}`);
    else out.push(`${stamp(spec.lang, os, d)} ${text}`);
  };
  // Export header lines
  const early = new Date(firstDate.getTime() - 3600_000);
  if (isGroup) {
    if (os === "android") sys(early, loc.encryption.android);
    else sys(early, loc.encryption.ios);
    sys(early, loc.created(display(spec.me), spec.groupName!));
    for (const p of Object.keys(spec.people)) if (p !== spec.me) sys(early, loc.added(display(spec.me), display(p)));
  } else {
    sys(early, os === "android" ? loc.encryption.android : loc.encryption.ios);
  }

  for (const m of parsed) {
    let ts = Date.UTC(spec.year, +m[1] - 1, +m[2], +m[3], +m[4], Math.floor(rnd() * 60));
    if (ts < last) ts = last + 1000; // keep chronological
    last = ts;
    const d = new Date(ts);
    const short = m[5].trim();
    const name = display(short);
    let text = m[6].trim();
    const head = `${stamp(spec.lang, os, d)} ${name}:`;
    const mine = short === spec.me;

    const left = /^\[LEFT\]$/.exec(text);
    const add = /^\[ADD:([^\]]+)\]$/.exec(text);
    if (left || add) {
      if (!isGroup) continue;
      sys(d, left ? loc.left(name) : loc.addedBack(name, display(add![1].trim())));
      continue;
    }
    if (text === "[MISSED_CALL]") {
      if (os === "ios") out.push(`${LRM}${head} ${LRM}${loc.missedCall}`);
      continue; // Android exports don't contain calls
    }
    const media = /^\[(PHOTO|VIDEO|VOICE|STICKER|GIF|DOC:([^\]]+))\]\s*(.*)$/.exec(text);
    if (media) {
      const kind = media[1].startsWith("DOC") ? "doc" : { PHOTO: "photo", VIDEO: "video", VOICE: "voice", STICKER: "sticker", GIF: "gif" }[media[1]]!;
      const caption = media[3]?.replace(/⏎/g, " ").trim() ?? "";
      if (os === "ios") {
        const placeholder = kind === "doc" ? loc.doc(media[2]) : loc.media.ios[kind];
        out.push(`${LRM}${head} ${caption ? `${caption} ${LRM}` : LRM}${placeholder}`);
        truth.push({ sender: short, media: true, deleted: false, text: caption, iso: d.toISOString() });
      } else {
        // Android "without media" drops the caption into the placeholder line only
        out.push(`${head} ${loc.media.android}`);
        truth.push({ sender: short, media: true, deleted: false, text: "", iso: d.toISOString() });
      }
      continue;
    }
    if (text === "[DELETED]") {
      const del = os === "ios" ? loc.deletedIos : loc.deleted;
      out.push(os === "ios" ? `${LRM}${head} ${LRM}${mine ? del.mine : del.other}` : `${head} ${mine ? del.mine : del.other}`);
      truth.push({ sender: short, media: false, deleted: true, text: "", iso: d.toISOString() });
      continue;
    }
    let edited = false;
    if (/\[EDITED\]\s*$/.test(text)) {
      edited = true;
      text = text.replace(/\s*\[EDITED\]\s*$/, "");
    }
    const body = text.replace(/\s*⏎\s*/g, "\n");
    const suffix = edited ? (os === "ios" ? ` ${LRM}${loc.edited.ios}` : ` ${loc.edited.android}`) : "";
    out.push(`${head} ${body}${suffix}`);
    truth.push({ sender: short, media: false, deleted: false, text: body, iso: d.toISOString() });
  }
  return { text: out.join(os === "ios" ? "\r\n" : "\n") + "\n", truth };
}

// ---------- main ----------

const wanted = values.langs?.split(",");
const specs = SPECS.filter((s) => !wanted || wanted.includes(s.lang));
await mkdir("evals/runs", { recursive: true });
await mkdir("evals/runs/_parser-fixtures", { recursive: true });
if (!values["render-only"]) await Promise.all(specs.map(generate));

for (const spec of specs) {
  const dir = path.join("evals/cases", spec.id);
  const script = (await readFile(path.join(dir, "script.txt"), "utf8")).split("\n").filter(Boolean);
  for (const os of ["ios", "android"] as const) {
    const { text, truth } = render(spec, script, os);
    await writeFile(path.join("evals/runs/_parser-fixtures", `${spec.lang}-${os}.txt`), text);
    await writeFile(
      path.join("evals/runs/_parser-fixtures", `${spec.lang}-${os}-truth.json`),
      JSON.stringify({ me: spec.me, people: spec.people, kind: spec.kind, messages: truth }),
    );
    if (os === spec.primary) await writeFile(path.join(dir, "_chat.txt"), text);
  }
  await writeFile(path.join(dir, "case.json"), JSON.stringify({ kind: spec.kind, lang: spec.lang, me: spec.me }) + "\n");
  console.log(`${spec.id}: rendered ${script.length} script lines (${spec.primary} is the eval export)`);
}
process.exit(0);
