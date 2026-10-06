import type { Message, ParsedChat } from "./types";

// Everything numeric is computed here, never by the model: LLMs can't count.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A message after this much silence opens a new conversation */
const NEW_CONVERSATION_GAP = 6 * HOUR;
/** Replies slower than this aren't counted as "replies" */
const MAX_REPLY_DELAY = 12 * HOUR;
/** A message after this much silence is someone reaching out, not a live back-and-forth */
const RELAUNCH_GAP = 30 * 60_000;
const MAX_RELAUNCH_REPLY = 48 * HOUR;

const EMOJI = /\p{Extended_Pictographic}\ufe0f?(\u200d\p{Extended_Pictographic}\ufe0f?)*/gu;
const LAUGH =
  /\b(mdr+|ptdr+|xptdr|lol+|lmao+|haha[ha]*|hihi[hi]*|jaja[ja]*|jaj[ajs]{2,}|jsjs[js]*|sksk[sk]*|jeje[je]*|kkkk+|rsrs+|hahah*|ahah[ah]*|lmfao+)\b|😂|🤣|💀/giu;
const LOVE =
  /\b(je t'?aime|jtm|i love you|ily|love you|te quiero|te amo|ti amo|ti voglio bene|tvb|tvtb|ich liebe dich|hab dich lieb|hdl|hdgdl|tqm|amo você|amo vc|love u|luv u|bhebek|nhebek|كنبغيك|بحبك|احبك)\b|❤️|😍|🥰|😘/giu;
const SORRY = /\b(d[ée]sol[ée]e?s?|pardon|sorry|perd[oó]n|perd[oó]name|lo siento|desculpa|foi mal|scusa|scusami|tut mir leid|entschuldigung|sry|excuse[- ]moi)\b/giu;

// Function words and chat fillers per language, so "the words that come back" are each chat's own
// vocabulary (nicknames, running jokes, places) rather than "the", "que" or "ich".
const STOPWORDS_BY_LANG = {
  fr:
    "le la les un une des de du et ou mais donc car or ni je tu il elle on nous vous ils elles me te se moi toi lui leur leurs eux " +
    "ce ça ca cet cette ces mon ma mes ton ta tes son sa ses notre nos votre vos en y a à au aux est es suis sont c'est cest " +
    "pas ne n'est n'ai plus que qu'il qu'elle qu'on qu'est quoi qui quand comme comment pourquoi combien où ou pour par sur sous dans " +
    "avec sans chez entre vers après apres avant oui ouais ouai non nan ok oki okay bon bah ben bref voilà voila enfin juste " +
    "j'ai t'es t'as t'en j'en j'suis jsuis jsp chui ai as avons avez ont avoir être etre était etait été ete fait faire fais va vas " +
    "vais vont allez aller trop très tres bien tout tous toute toutes rien aussi alors encore déjà deja ici là ça sa peu moins " +
    "même meme vraiment veux veut peux peut dois doit dit dire sais sait genre tkt pk pq pcq parce quelque chose d'accord dacc dac " +
    "hein euh hier demain aujourd'hui quand mtn maintenant jss dis y'a voir m'a c'était c'etait jte j'te fois vrai",
  en:
    "the a an and or but if then so because as of at by for with about into through during before after to from up down in out on " +
    "off over under again once here there when where why how all any both each few more most other some such no nor not only own same " +
    "than too very can will just should now i me my myself we our ours you your yours he him his she her hers it its they them their " +
    "what which who whom this that these those am is are was were be been being have has had having do does did doing would could " +
    "might must shall may i'm i've i'll i'd you're you've you'll you'd he's she's it's we're we've we'll they're they've that's there's " +
    "what's who's let's don't doesn't didn't isn't aren't wasn't weren't won't wouldn't can't couldn't shouldn't haven't hasn't im ive " +
    "ill youre dont doesnt didnt isnt cant wont wouldnt couldnt thats theres whats lets also like yeah yes yep yup nah nope ok okay oh " +
    "ohh uh um hmm well get got gonna wanna gotta go going went come came one really still even much lot idk tbh ngl rn bc cause cuz " +
    "you ur ya yea thing things know think want need make say said see tell back way something anything nothing everything sure " +
    "maybe it'll that'll there'd good right look time real tho",
  es:
    "de la el en y e a los las lo le les se del al un una unos unas por para con sin sobre entre hasta desde hacia que qué quien " +
    "quién cual cuál como cómo cuando cuándo donde dónde porque xq pq porq q k no ni sí si o u pero mas más menos muy mucho mucha " +
    "muchos muchas poco tan tanto todo toda todos todas nada algo otro otra otros otras mismo este esta estos estas ese esa esos " +
    "esas eso esto aquí ahí allí así ya yo tú tu te ti mi mí mis me nos os él ella ellos ellas su sus nuestro nuestra vuestro " +
    "ser soy eres es somos son era fue sido estar estoy estás estas está esta estamos están estaba he has ha hemos han había hay " +
    "haber tengo tienes tiene tenemos tienen tener hacer hago haces hace hecho voy vas va vamos van ir ver veo dar decir digo dices " +
    "dice dicho sé creo puedo puedes puede quiero quieres tb tmb también tampoco pues bueno vale venga ok okey eh ah oh ay luego " +
    "entonces cada solo sólo bien mal hoy ahora aún aun ya después antes además vez alguien igual sea mejor verdad siento",
  it:
    "il lo la i gli le un uno una di a da in con su per tra fra e ed o ma se che chi cui non più piu anche come dove quando perché " +
    "perche xké xke xk cosa quello quella quelli quelle questo questa questi queste sono sei è siamo siete era ero eri stato stata " +
    "essere ho hai ha abbiamo avete hanno avere avevo fatto fare faccio fai fa sto stai sta stiamo stanno io tu lui lei noi voi loro " +
    "mi ti ci vi si me te mio mia miei mie tuo tua tuoi tue suo sua nostro nostra al allo alla ai agli alle del dello della dei degli " +
    "delle dal dalla dai nel nello nella nei nelle sul sulla sui col già gia ora adesso poi ancora sempre mai molto tanto tutto tutta " +
    "tutti tutte niente nulla qualcosa così cosi solo proprio bene male ok okay sì no boh dai vabbè vabbe cmq comunque nn ke anzi però " +
    "pero quindi allora tipo c'è c'era po' va vado vai andiamo detto dire dico dici vuoi voglio può puoi posso devo deve oggi anch'io volevo forse cioè domani troppo due",
  pt:
    "de a o que e do da em um uma uns umas para pra pro pras pros é com não nao os as no na nos nas se por mais mas como foi ao aos " +
    "ele ela eles elas das dos tem têm à às seu sua seus suas ou ser quando muito muita muitos há já ja está esta estou estão tá ta " +
    "tô to eu tu te você vc voce vocês vcs também tambem tbm tb só so pelo pela pelos pelas até isso isto aquilo esse essa esses " +
    "essas este estes estas aquele aquela era depois sem mesmo ter tinha foram num numa nem meu minha meus minhas teu tua nosso " +
    "nossa dele dela deles delas lhe qual quem onde porque pq aí ai lá la aqui né ne vai vou vamos vão vao sim ok tipo então entao " +
    "fazer faz fiz feito ver dar diz disse acho sei pode posso quer quero tudo nada coisa hoje agora ainda sempre bem tava sabe precisa",
  de:
    "der die das den dem des ein eine einen einem einer eines und oder aber doch denn sondern ich du er sie es wir ihr mich dich " +
    "sich uns euch mir dir ihm ihn ihnen mein meine meinen meinem meiner dein deine deinen deinem deiner sein seine seinen ihre " +
    "ihren unser unsere euer ist bin bist sind seid war waren warst gewesen habe hab hast hat haben habt hatte hatten hätte wäre " +
    "würde würdest werde wirst wird werden kann kannst können muss musst müssen soll sollte will willst wollen mag möchte nicht nich " +
    "kein keine keinen nix nichts auch noch schon nur mal so ja jaa nein ne nee na wie was wo wer wann warum weil dass da dann wenn " +
    "als ob mit von zu zum zur bei beim aus nach vor für auf an am im in ins um über unter durch gegen ohne bis seit hier dort jetzt " +
    "jz gerade grad sehr ganz gar halt eben eh einfach echt also okay ok oki gut immer mehr viel alles alle etwas wieder man gibt " +
    "geht gehen machen mach macht sagen sagt weiß glaub glaube denke komm komme kommt gibt's geht's hab's wie's heute vllt gesagt natürlich wegen gleich bisschen",
  // Turkish, with the dotless/undotted spellings people type on phones (cok/çok, degil/değil, mı/mi)
  tr:
    "ve veya ya da de ki mi mı mu mü misin mısın musun müsün miyim mıyım bir bi bu şu su o ben sen biz siz onlar beni seni onu bizi " +
    "bana sana ona bize size benim senin onun bizim sizin bende sende onda için icin ile gibi kadar daha çok cok en az ama fakat " +
    "ama ya yani işte iste şey sey bişey bisey evet hayır hayir yok var değil degil olur oldu olsun olan olarak olmaz bence tamam tmm " +
    "tm ok okey okay neden niye nasıl nasil nerede nerde nereye ne zaman şimdi simdi şuan suan sonra önce once hep hiç hic her bile " +
    "artık artik zaten diye dedi dedim dedin demek biraz mesela aynen hadi peki tabi tabii bak gel git geldi gitti yaptı yaptım yapıyorum " +
    "yapiyorum ediyorum etti mısın misin bunu şunu sunu bunu buna şuna onlar onları neyse falan filan böyle boyle öyle oyle",
} as const;
export const STOPWORDS = new Set(Object.values(STOPWORDS_BY_LANG).join(" ").split(/\s+/));
// Laughter is counted separately (laughs); it would otherwise top every list ("jajajaja", "kkkkk", "ahahah")
const LAUGH_WORD = /^(?:mdr+|ptdr+|xptdr|lol+|lmao+|lmfao+|a?h[ah]{2,}|h?[ei]h[eih]+|(?=(?:[^j]*j){2})[jaesiou]{4,}|k{3,}|(?:rs){2,}|(?:sk){2,}s?|s?(?:ks){2,}k?|xd+)$/;

export type ParticipantStats = {
  alias: string;
  messages: number;
  share: number;
  words: number;
  avgWords: number;
  media: number;
  deleted: number;
  /** Times this person broke a silence of 6h+ */
  conversationsStarted: number;
  medianReplyMinutes: number | null;
  /** Same median, to the second: in lively chats most replies take seconds, not minutes */
  medianReplySeconds: number | null;
  /** Median time to answer when someone else writes after 30 min of silence (live back-and-forth left out) */
  medianRelaunchReplySeconds: number | null;
  questions: number;
  laughs: number;
  loveWords: number;
  apologies: number;
  topEmojis: [string, number][];
  topWords: [string, number][];
  /** Messages per hour of day, 0-23 */
  hours: number[];
};

export type ChatStats = {
  /** Which app the export came from (missing on chats saved before it was recorded: WhatsApp) */
  source?: "whatsapp" | "instagram";
  totalMessages: number;
  participantsCount: number;
  firstDate: string;
  lastDate: string;
  daysSpan: number;
  activeDays: number;
  avgMessagesPerActiveDay: number;
  busiestDay: { date: string; messages: number } | null;
  longestStreakDays: number;
  longestSilence: { days: number; from: string; to: string } | null;
  /** YYYY-MM -> messages */
  monthly: Record<string, number>;
  /** YYYY-MM-DD -> messages (calendar heatmap; not sent to the model) */
  daily: Record<string, number>;
  /** Mon..Sun */
  weekdays: number[];
  hours: number[];
  topEmojis: [string, number][];
  topWords: [string, number][];
  participants: ParticipantStats[];
};

export function computeStats(chat: ParsedChat): ChatStats {
  const msgs = chat.messages;
  if (msgs.length === 0) throw new Error("Aucun message trouvé dans cet export.");

  const aliases = Object.keys(chat.participants);
  const per = new Map<string, ParticipantStats>();
  const replyDelays = new Map<string, number[]>();
  const relaunchDelays = new Map<string, number[]>();
  /** person -> when someone else reached out to them and they haven't answered yet */
  const waiting = new Map<string, number>();
  const emojiCounts = new Map<string, Map<string, number>>();
  const wordCounts = new Map<string, Map<string, number>>();
  for (const a of aliases) {
    per.set(a, {
      alias: a, messages: 0, share: 0, words: 0, avgWords: 0, media: 0, deleted: 0,
      conversationsStarted: 0, medianReplyMinutes: null, medianReplySeconds: null, medianRelaunchReplySeconds: null, questions: 0, laughs: 0,
      loveWords: 0, apologies: 0, topEmojis: [], topWords: [], hours: Array(24).fill(0),
    });
    replyDelays.set(a, []);
    relaunchDelays.set(a, []);
    emojiCounts.set(a, new Map());
    wordCounts.set(a, new Map());
  }

  const daily = new Map<string, number>();
  const monthly: Record<string, number> = {};
  const weekdays = Array(7).fill(0);
  const hours = Array(24).fill(0);
  let longestSilence: ChatStats["longestSilence"] = null;
  let prev: Message | null = null;

  for (const m of msgs) {
    const p = per.get(m.sender)!;
    const d = new Date(m.ts);
    const day = isoDay(m.ts);
    const hour = d.getUTCHours();

    p.messages++;
    p.hours[hour]++;
    hours[hour]++;
    weekdays[(d.getUTCDay() + 6) % 7]++;
    daily.set(day, (daily.get(day) ?? 0) + 1);
    monthly[day.slice(0, 7)] = (monthly[day.slice(0, 7)] ?? 0) + 1;

    if (m.media) p.media++;
    if (m.deleted) p.deleted++;
    if (m.text) {
      const words = m.text.toLowerCase().replace(/https?:\/\/\S+|www\.\S+/g, " ").replace(/’/g, "'").match(/[\p{L}']+/gu) ?? [];
      p.words += words.length;
      for (const w of words) {
        if (w.length < 3 || STOPWORDS.has(w) || LAUGH_WORD.test(w)) continue;
        bump(wordCounts.get(m.sender)!, w);
      }
      // "❤" and "❤️" are the same emoji; keep the colour form so it renders in colour
      for (const e of m.text.match(EMOJI) ?? []) bump(emojiCounts.get(m.sender)!, e.length === 1 ? e + "\ufe0f" : e);
      if (m.text.includes("?")) p.questions++;
      p.laughs += (m.text.match(LAUGH) ?? []).length;
      p.loveWords += (m.text.match(LOVE) ?? []).length;
      p.apologies += (m.text.match(SORRY) ?? []).length;
    }

    if (!prev || m.ts - prev.ts >= NEW_CONVERSATION_GAP) p.conversationsStarted++;
    if (prev && prev.sender !== m.sender && m.ts - prev.ts <= MAX_REPLY_DELAY) {
      replyDelays.get(m.sender)!.push(m.ts - prev.ts);
    }
    // Answering someone who reached out after a silence (only the first message after it counts)
    const since = waiting.get(m.sender);
    if (since !== undefined) {
      if (m.ts - since <= MAX_RELAUNCH_REPLY) relaunchDelays.get(m.sender)!.push(m.ts - since);
      waiting.delete(m.sender);
    }
    if (prev && m.ts - prev.ts >= RELAUNCH_GAP) {
      // A reach-out nobody answered within 48 h is dropped; the newer one starts the clock again
      for (const a of aliases) if (a !== m.sender && (!waiting.has(a) || m.ts - waiting.get(a)! > MAX_RELAUNCH_REPLY)) waiting.set(a, m.ts);
    }
    if (prev) {
      const gap = m.ts - prev.ts;
      if (!longestSilence || gap / DAY > longestSilence.days) {
        longestSilence = { days: Math.round((gap / DAY) * 10) / 10, from: isoDay(prev.ts), to: day };
      }
    }
    prev = m;
  }

  const total = msgs.length;
  const merged = { emojis: new Map<string, number>(), words: new Map<string, number>() };
  for (const p of per.values()) {
    p.share = round(p.messages / total, 3);
    p.avgWords = p.messages ? round(p.words / p.messages, 1) : 0;
    p.medianReplyMinutes = median(replyDelays.get(p.alias)!.map((ms) => ms / 60_000));
    const seconds = median(replyDelays.get(p.alias)!.map((ms) => ms / 1000));
    p.medianReplySeconds = seconds === null ? null : Math.round(seconds);
    const relaunch = median(relaunchDelays.get(p.alias)!.map((ms) => ms / 1000));
    p.medianRelaunchReplySeconds = relaunch === null ? null : Math.round(relaunch);
    p.topEmojis = top(emojiCounts.get(p.alias)!, 5);
    p.topWords = top(wordCounts.get(p.alias)!, 10);
    for (const [k, v] of emojiCounts.get(p.alias)!) bump(merged.emojis, k, v);
    for (const [k, v] of wordCounts.get(p.alias)!) bump(merged.words, k, v);
  }

  const days = [...daily.keys()].sort();
  const busiest = [...daily.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    source: chat.source ?? "whatsapp",
    totalMessages: total,
    participantsCount: aliases.length,
    firstDate: isoDay(msgs[0].ts),
    lastDate: isoDay(msgs[total - 1].ts),
    daysSpan: Math.round((msgs[total - 1].ts - msgs[0].ts) / DAY) + 1,
    activeDays: days.length,
    avgMessagesPerActiveDay: round(total / days.length, 1),
    busiestDay: busiest ? { date: busiest[0], messages: busiest[1] } : null,
    longestStreakDays: longestStreak(days),
    longestSilence: longestSilence && longestSilence.days >= 1 ? longestSilence : null,
    monthly,
    daily: Object.fromEntries(daily),
    weekdays,
    hours,
    topEmojis: top(merged.emojis, 10),
    topWords: top(merged.words, 20),
    participants: [...per.values()].filter((p) => p.messages > 0).sort((a, b) => b.messages - a.messages),
  };
}

export function isoDay(ts: number) {
  return new Date(ts).toISOString().slice(0, 10);
}

function longestStreak(sortedDays: string[]) {
  let best = 0;
  let run = 0;
  let last = 0;
  for (const d of sortedDays) {
    const t = Date.parse(d);
    run = t - last === DAY ? run + 1 : 1;
    best = Math.max(best, run);
    last = t;
  }
  return best;
}

function bump(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function top(map: Map<string, number>, n: number): [string, number][] {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function median(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2, 1);
}

function round(n: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
