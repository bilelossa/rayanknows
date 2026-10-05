// The creator program page (/creators) and its emails. English first; French and Spanish too.
// Other site languages show the English page. Dollars on the English page, euros on the French and Spanish ones.
// Creators never film their own chats: we send them a ready-made Rayan report on a made-up conversation.

export const CREATOR_LOCALES = ["en", "fr", "es"] as const;
export type CreatorLocale = (typeof CREATOR_LOCALES)[number];
export const isCreatorLocale = (v: string | null | undefined): v is CreatorLocale => !!v && (CREATOR_LOCALES as readonly string[]).includes(v);

/** The deal, in one place: the page, the FAQ and the reply templates all read it */
export const PROGRAM = {
  /** Week 0: a new account dedicated to Rayan, warmed up in the niche, then a few test videos */
  warmupVideos: 3,
  /** Week 1: full pay only if the week's videos reach this many views in total */
  trialMinViews: 10_000,
  weeklyVideos: 6,
  rightsMonths: 12,
  exclusivityDays: 30,
  replyHours: 48,
  pitchMaxWords: 200,
};

/** Amounts in dollars on the English page (SideShift pays in dollars), in euros on the French and Spanish ones */
export const PRICES = {
  usd: { warmupPay: 20, trialPay: 60, trialFallback: 20, weeklyPay: 70, bonus100k: 55, bonus1m: 165 },
  eur: { warmupPay: 20, trialPay: 55, trialFallback: 20, weeklyPay: 60, bonus100k: 50, bonus1m: 150 },
};
export const pricesFor = (locale: string) => (locale === "en" ? PRICES.usd : PRICES.eur);
export const moneyFor = (locale: string) => (n: number) => (locale === "en" ? `$${n}` : `${n}\u00a0€`);

export const FOLLOWER_OPTIONS = ["new", "lt1k", "1k-10k", "10k-50k", "50k+"] as const;
export type FollowerOption = (typeof FOLLOWER_OPTIONS)[number];
export const LANGUAGE_OPTIONS = ["en", "fr", "es", "other"] as const;


function en() {
  const p = { ...PROGRAM, ...PRICES.usd };
  const m = moneyFor("en");
  return {
    footerLink: "Become a creator",
    meta: {
      title: "Rayan Knows Creators: get paid to film your texts",
      description: `Make short videos reacting to a Rayan report we send you. Paid warm-up week, then ${m(p.weeklyPay)} a week plus view bonuses. No followers needed.`,
    },
    nav: { tag: "Creators", apply: "Apply" },
    hero: {
      eyebrow: "Paid creator team · now recruiting",
      title: ["Get paid to let", "an AI read your texts."],
      lead: "Rayan reads a whole WhatsApp chat or Instagram DMs and tells the truth about the relationship. We're looking for a few people who film themselves reacting to a Rayan report, post it on TikTok and Reels, and get paid every week.",
      cta: "Apply in 2 minutes",
      chips: [`${m(p.weeklyPay)} / week`, "No followers needed", "From anywhere, with your phone"],
      caption: "I had an AI read 3 years of texts… and I was the problem 💀",
      report: ["You start 71% of your conversations.", "He replies in 4 minutes… when it's his idea."],
      sticker: `+${m(p.bonus100k)} at 100k views`,
    },
    steps: {
      title: "How it works",
      items: [
        { title: "Apply", text: `Tell us who you are and why you'd be good at this. We answer every application within ${p.replyHours} hours.` },
        { title: "Warm-up week", text: `You open a new TikTok + Instagram account just for this, warm it up in the niche for a few days, then post ${p.warmupVideos} test videos. Paid ${m(p.warmupPay)}.` },
        { title: "Trial week", text: `${p.weeklyVideos} videos on your warmed-up account. Paid ${m(p.trialPay)} if they reach ${p.trialMinViews.toLocaleString("en-US")} views in total (${m(p.trialFallback)} otherwise).` },
        { title: "Join the team", text: `${p.weeklyVideos} videos a week for ${m(p.weeklyPay)}, paid every week, plus +${m(p.bonus100k)} per video over 100k views and +${m(p.bonus1m)} over 1M. Stop whenever you want.` },
      ],
    },
    pay: {
      title: "What you earn",
      cards: [
        { amount: m(p.warmupPay), label: "Warm-up week", note: `new account + ${p.warmupVideos} test videos` },
        { amount: m(p.trialPay), label: "Trial week", note: `${p.weeklyVideos} videos, ${p.trialMinViews.toLocaleString("en-US")} views in total` },
        { amount: m(p.weeklyPay), label: "Every week", note: `${p.weeklyVideos} videos, paid weekly` },
        { amount: `+${m(p.bonus100k)}`, label: "View bonuses", note: `per video over 100k views, +${m(p.bonus1m)} over 1M` },
      ],
      foot: "Paid within 7 days, wherever you live.",
    },
    followers: {
      title: "No followers? Perfect.",
      text: "You don't need an audience. Many of the best creators in this niche open a brand-new TikTok just for these videos: the algorithm shows good videos to strangers, not just to followers. What matters is that you're natural on camera and fun to watch.",
    },
    who: {
      title: "Who we're looking for",
      items: [
        "18 or older, comfortable talking to camera",
        "English first. French and Spanish creators: apply too, we start soon",
        "You get it: situationships, texting drama, exes, best friends, family group chats",
        "Reliable: you deliver when you say you will",
        "You have ideas. We share what works in ads, you make it yours",
      ],
    },
    formats: {
      title: "Ideas to film",
      lead: "No fixed format: these are ideas that work, make them yours. 20 to 45 seconds, filmed on your phone, the hook in the first 3 seconds.",
      items: [
        { emoji: "🔄", title: "Selfie, then flip", text: "Start on your face with the hook, then flip the camera to your laptop screen open on the report and react to the lines that hit hardest." },
        { emoji: "🟩", title: "Green screen", text: "You in front of the report, commenting on it like you would to a friend." },
        { emoji: "👯", title: "Duo", text: "Just an idea: you and a friend read the report together and react. Chaos guaranteed." },
      ],
      hooksTitle: "Hooks that work",
      hooks: [
        "Since when can you do this with a WhatsApp chat?!",
        "I had an AI read 3 years of texts… and I was the problem 💀",
        "My Insta DMs with him, read start to finish… 😳",
        "Who actually puts in the effort? Rayan counted everything.",
      ],
    },
    team: {
      title: "A small team, not a marketplace",
      text: "A handful of creators and the founder in one WhatsApp group. You see which hooks sell, what flopped, new features before they ship, and you pitch your own formats.",
      group: "Rayan Knows Creators 🔥",
      members: "You, the founder and the team",
      bubbles: ["This week's best hook in ads: \"I was the problem 💀\". Who's doing their own version? 👀", "Okay I'm filming the duo version with my sister tonight"],
    },
    rules: {
      title: "The rules (short)",
      items: [
        "We send you the reports to film. Never show anyone's real conversation.",
        "Talk about yourself, never about the viewer (\"I was the toxic one\", not \"Are you toxic?\").",
        "We'll never ask for your password or a login code. Ever.",
      ],
    },
    faq: {
      title: "Questions",
      items: [
        { q: "Do I need followers?", a: "No. A brand-new account is fine. We care about how you are on camera, not your follower count." },
        { q: "Do I have to show my own conversations?", a: "No, never. Each time, we send you a ready-made Rayan report on a made-up conversation. Your private chats stay private." },
        { q: "How much time does it take?", a: `About 2 to 3 hours a week for ${p.weeklyVideos} short videos.` },
        { q: "How do I get paid?", a: "Within 7 days of delivery, wherever you live." },
        { q: "What do you do with my videos?", a: `They're posted on your accounts. We may also run them as ads for ${p.rightsMonths} months, from your account (you approve it in Instagram). We never make AI versions of your face or voice.` },
        { q: "Can I work with other brands?", a: `Yes, any brand, except other AI apps that analyse chats, while we work together and ${p.exclusivityDays} days after.` },
        { q: "Which countries?", a: "Anywhere in the world. Videos in English first, then French and Spanish." },
      ],
    },
    final: { title: "Think you'd be good at this?", cta: "Apply now" },
    form: {
      title: "Apply",
      lead: "2 minutes. Write like you'd text a friend, no CV.",
      firstName: "First name",
      email: "Email",
      emailHint: "We reply here.",
      country: "Country you live in",
      languages: "Languages you can film in",
      languageNames: { en: "English", fr: "French", es: "Spanish", other: "Other" },
      tiktok: "TikTok",
      instagram: "Instagram",
      handlePlaceholder: "@yourname",
      handlesHint: "At least one. A brand-new account is fine.",
      whatsapp: "WhatsApp number",
      whatsappHint: "With your country code, e.g. +1 555 123 4567. We send reports and updates here.",
      whatsappPlaceholder: "+1 555 123 4567",
      followers: "Followers on your biggest account",
      followerNames: { new: "None yet / I'd open a new account", lt1k: "Under 1,000", "1k-10k": "1,000 to 10,000", "10k-50k": "10,000 to 50,000", "50k+": "Over 50,000" },
      pitch: "Why you?",
      pitchPlaceholder: "Why this fits you, and what kind of video you'd make. Like you'd text a friend.",
      words: (n: number) => `${n} / ${p.pitchMaxWords} words`,
      adult: "I'm 18 or older",
      consent: "Rayan Knows can keep my application to contact me about the creator program.",
      submit: "Send my application",
      sending: "Sending…",
      successTitle: (name: string) => `Got it, ${name}! 🎉`,
      successText: `We read every application and answer by email within ${p.replyHours} hours. Check your spam folder, just in case.`,
      errors: {
        required: "Please fill this in.",
        email: "This email doesn't look right.",
        handle: "Add your TikTok or your Instagram.",
        whatsapp: "Add your WhatsApp number with the country code (e.g. +1 555 123 4567).",
        pitchShort: "Tell us a bit more (2 or 3 sentences).",
        pitchLong: `Keep it under ${p.pitchMaxWords} words.`,
        languages: "Pick at least one language.",
        adult: "The program is for people 18 and over.",
        consent: "We need this to reply to you.",
        rateLimited: "Too many tries. Come back tomorrow.",
        generic: "Something went wrong. Try again, or email support@rayanknows.com.",
      },
    },
    email: {
      subject: "We got your application 🎬",
      title: (name: string) => `Thanks ${name}!`,
      body: `Your application to the Rayan Knows creator team is in. We read every single one and answer within ${p.replyHours} hours.\n\nWhile you wait: try Rayan to see what the reports look like. That's what you'll be filming.`,
      cta: "Try Rayan",
      sign: "The Rayan Knows team",
    },
  };
}

export type CreatorsCopy = ReturnType<typeof en>;

function fr(): CreatorsCopy {
  const p = { ...PROGRAM, ...PRICES.eur };
  const m = moneyFor("fr");
  return {
    footerLink: "Deviens créateur ou créatrice",
    meta: {
      title: "Créateurs Rayan Knows : sois payé·e pour filmer tes messages",
      description: `Fais de courtes vidéos où tu réagis à un rapport Rayan qu'on t'envoie. Semaine de chauffe payée, puis ${m(p.weeklyPay)} par semaine et des bonus aux vues. Pas besoin d'abonnés.`,
    },
    nav: { tag: "Créateurs", apply: "Postuler" },
    hero: {
      eyebrow: "Équipe de créateurs rémunérés · on recrute",
      title: ["Sois payé·e pour faire lire", "tes messages à une IA."],
      lead: "Rayan lit toute une conversation WhatsApp ou des DM Instagram et dit la vérité sur la relation. On cherche quelques personnes qui se filment en train de réagir à un rapport Rayan, le publient sur TikTok et Reels, et sont payées chaque semaine.",
      cta: "Postuler en 2 minutes",
      chips: [`${m(p.weeklyPay)} / semaine`, "Pas besoin d'abonnés", "De partout, avec ton téléphone"],
      caption: "J'ai fait lire 3 ans de messages… et c'était moi le problème 💀",
      report: ["Tu lances 71 % de vos conversations.", "Il répond en 4 minutes… quand c'est son idée."],
      sticker: `+${m(p.bonus100k)} à 100k vues`,
    },
    steps: {
      title: "Comment ça marche",
      items: [
        { title: "Tu postules", text: `Dis-nous qui tu es et pourquoi tu serais bon·ne là-dedans. On répond à chaque candidature sous ${p.replyHours} h.` },
        { title: "Semaine de chauffe", text: `Tu ouvres un nouveau compte TikTok + Instagram rien que pour ça, tu le chauffes quelques jours dans la niche, puis tu postes ${p.warmupVideos} vidéos test. Payée ${m(p.warmupPay)}.` },
        { title: "Semaine d'essai", text: `${p.weeklyVideos} vidéos sur ton compte chauffé. Payées ${m(p.trialPay)} si elles font ${p.trialMinViews.toLocaleString("fr-FR")} vues au total (${m(p.trialFallback)} sinon).` },
        { title: "Tu rejoins l'équipe", text: `${p.weeklyVideos} vidéos par semaine pour ${m(p.weeklyPay)}, payées chaque semaine, plus +${m(p.bonus100k)} par vidéo au-delà de 100k vues et +${m(p.bonus1m)} au-delà du million. Tu arrêtes quand tu veux.` },
      ],
    },
    pay: {
      title: "Ce que tu gagnes",
      cards: [
        { amount: m(p.warmupPay), label: "Semaine de chauffe", note: `nouveau compte + ${p.warmupVideos} vidéos test` },
        { amount: m(p.trialPay), label: "Semaine d'essai", note: `${p.weeklyVideos} vidéos, ${p.trialMinViews.toLocaleString("fr-FR")} vues au total` },
        { amount: m(p.weeklyPay), label: "Chaque semaine", note: `${p.weeklyVideos} vidéos, payées chaque semaine` },
        { amount: `+${m(p.bonus100k)}`, label: "Bonus aux vues", note: `par vidéo au-delà de 100k vues, +${m(p.bonus1m)} au-delà du million` },
      ],
      foot: "Payé sous 7 jours, où que tu vives.",
    },
    followers: {
      title: "Pas d'abonnés ? Parfait.",
      text: "Tu n'as pas besoin d'une audience. Beaucoup des meilleurs créateurs de cette niche ouvrent un nouveau compte TikTok rien que pour ces vidéos : l'algorithme montre les bonnes vidéos à des inconnus, pas seulement aux abonnés. Ce qui compte, c'est que tu sois naturel·le face caméra et agréable à regarder.",
    },
    who: {
      title: "Qui on cherche",
      items: [
        "18 ans ou plus, à l'aise face caméra",
        "L'anglais d'abord, mais les créateurs francophones et hispanophones peuvent postuler : on démarre bientôt",
        "Tu connais le sujet : situationships, drames par message, ex, meilleures amies, groupes de famille",
        "Fiable : tu livres quand tu l'as dit",
        "Tu as des idées. On partage ce qui marche en pub, tu te l'appropries",
      ],
    },
    formats: {
      title: "Des idées à filmer",
      lead: "Pas de format imposé : ce sont des idées qui marchent, à toi de te les approprier. 20 à 45 secondes, filmées avec ton téléphone, l'accroche dans les 3 premières secondes.",
      items: [
        { emoji: "🔄", title: "Selfie, puis on retourne la caméra", text: "Tu commences face caméra avec l'accroche, puis tu retournes la caméra vers l'écran de ton ordi ouvert sur le rapport et tu réagis aux phrases qui piquent." },
        { emoji: "🟩", title: "Fond vert", text: "Toi devant le rapport, à le commenter comme à une copine." },
        { emoji: "👯", title: "En duo", text: "Juste une idée : toi et une amie, vous lisez le rapport ensemble et vous réagissez. Chaos garanti." },
      ],
      hooksTitle: "Des accroches qui marchent",
      hooks: [
        "Depuis quand on peut faire ça avec une conv WhatsApp ?!",
        "J'ai fait lire 3 ans de messages… et c'était moi le problème 💀",
        "Mes DM Insta avec lui, lus en entier… 😳",
        "Qui fait vraiment les efforts ? Rayan a tout compté.",
      ],
    },
    team: {
      title: "Une petite équipe, pas une plateforme",
      text: "Quelques créateurs et le fondateur dans un seul groupe WhatsApp. Tu vois quelles accroches vendent, ce qui a floppé, les nouveautés avant leur sortie, et tu proposes tes propres formats.",
      group: "Rayan Knows Creators 🔥",
      members: "Toi, le fondateur et l'équipe",
      bubbles: ["Meilleure accroche en pub cette semaine : « c'était moi le problème 💀 ». Qui fait sa version ? 👀", "Ok je tourne la version duo avec ma sœur ce soir"],
    },
    rules: {
      title: "Les règles (en bref)",
      items: [
        "On t'envoie les rapports à filmer. Ne montre jamais la vraie conversation de quelqu'un.",
        "Parle de toi, jamais du spectateur (« c'était moi la toxique », pas « Es-tu toxique ? »).",
        "On ne te demandera jamais ton mot de passe ni un code de connexion. Jamais.",
      ],
    },
    faq: {
      title: "Questions",
      items: [
        { q: "Il faut des abonnés ?", a: "Non. Un compte tout neuf, ça marche. On regarde comment tu es face caméra, pas ton nombre d'abonnés." },
        { q: "Je dois montrer mes propres conversations ?", a: "Non, jamais. À chaque fois, on t'envoie un rapport Rayan tout prêt sur une conversation inventée. Tes conversations restent privées." },
        { q: "Ça prend combien de temps ?", a: `Environ 2 à 3 heures par semaine pour ${p.weeklyVideos} vidéos courtes.` },
        { q: "Comment je suis payé·e ?", a: "Sous 7 jours après la livraison, où que tu vives." },
        { q: "Vous faites quoi de mes vidéos ?", a: `Elles sont publiées sur tes comptes. On peut aussi les diffuser en pub pendant ${p.rightsMonths} mois, depuis ton compte (tu l'autorises dans Instagram). On ne fait jamais de version IA de ton visage ou de ta voix.` },
        { q: "Je peux travailler avec d'autres marques ?", a: `Oui, toutes, sauf d'autres applis IA qui analysent des conversations, pendant notre collaboration et ${p.exclusivityDays} jours après.` },
        { q: "Quels pays ?", a: "Partout dans le monde. Vidéos en anglais d'abord, puis en français et en espagnol." },
      ],
    },
    final: { title: "Tu te vois bien le faire ?", cta: "Postuler" },
    form: {
      title: "Postuler",
      lead: "2 minutes. Écris comme à une copine, pas de CV.",
      firstName: "Prénom",
      email: "E-mail",
      emailHint: "On te répond ici.",
      country: "Pays où tu vis",
      languages: "Langues dans lesquelles tu peux filmer",
      languageNames: { en: "Anglais", fr: "Français", es: "Espagnol", other: "Autre" },
      tiktok: "TikTok",
      instagram: "Instagram",
      handlePlaceholder: "@tonpseudo",
      handlesHint: "Au moins un des deux. Un compte tout neuf, ça va.",
      whatsapp: "Numéro WhatsApp",
      whatsappHint: "Avec l'indicatif du pays, ex. +33 6 12 34 56 78. On t'envoie les rapports et les infos ici.",
      whatsappPlaceholder: "+33 6 12 34 56 78",
      followers: "Abonnés sur ton plus gros compte",
      followerNames: { new: "Aucun / j'ouvrirais un nouveau compte", lt1k: "Moins de 1 000", "1k-10k": "1 000 à 10 000", "10k-50k": "10 000 à 50 000", "50k+": "Plus de 50 000" },
      pitch: "Pourquoi toi ?",
      pitchPlaceholder: "Pourquoi ça te correspond, et quel genre de vidéo tu ferais. Comme si tu écrivais à une copine.",
      words: (n: number) => `${n} / ${p.pitchMaxWords} mots`,
      adult: "J'ai 18 ans ou plus",
      consent: "Rayan Knows peut garder ma candidature pour me contacter au sujet du programme créateurs.",
      submit: "Envoyer ma candidature",
      sending: "Envoi…",
      successTitle: (name: string) => `C'est reçu, ${name} ! 🎉`,
      successText: `On lit chaque candidature et on répond par e-mail sous ${p.replyHours} h. Jette un œil à tes spams, au cas où.`,
      errors: {
        required: "Ce champ est à remplir.",
        email: "Cet e-mail n'a pas l'air correct.",
        handle: "Ajoute ton TikTok ou ton Instagram.",
        whatsapp: "Ajoute ton numéro WhatsApp avec l'indicatif (ex. +33 6 12 34 56 78).",
        pitchShort: "Dis-nous-en un peu plus (2 ou 3 phrases).",
        pitchLong: `Reste sous les ${p.pitchMaxWords} mots.`,
        languages: "Choisis au moins une langue.",
        adult: "Le programme est réservé aux 18 ans et plus.",
        consent: "On en a besoin pour te répondre.",
        rateLimited: "Trop d'essais. Reviens demain.",
        generic: "Un souci est survenu. Réessaie, ou écris à support@rayanknows.com.",
      },
    },
    email: {
      subject: "On a bien reçu ta candidature 🎬",
      title: (name: string) => `Merci ${name} !`,
      body: `Ta candidature à l'équipe de créateurs Rayan Knows est bien arrivée. On les lit toutes et on répond sous ${p.replyHours} h.\n\nEn attendant : essaie Rayan pour voir à quoi ressemblent les rapports. C'est ce que tu filmeras.`,
      cta: "Essayer Rayan",
      sign: "L'équipe Rayan Knows",
    },
  };
}

function es(): CreatorsCopy {
  const p = { ...PROGRAM, ...PRICES.eur };
  const m = moneyFor("es");
  return {
    footerLink: "Hazte creador o creadora",
    meta: {
      title: "Creadores Rayan Knows: cobra por grabar tus chats",
      description: `Haz videos cortos reaccionando a un informe de Rayan que te enviamos. Semana de calentamiento pagada, luego ${m(p.weeklyPay)} a la semana y bonos por visualizaciones. No necesitas seguidores.`,
    },
    nav: { tag: "Creadores", apply: "Postular" },
    hero: {
      eyebrow: "Creadores pagados · buscamos gente",
      title: ["Cobra por dejar que una IA", "lea tus mensajes."],
      lead: "Rayan lee un chat entero de WhatsApp o unos DM de Instagram y dice la verdad sobre la relación. Buscamos a unas pocas personas que se graben reaccionando a un informe de Rayan, lo publiquen en TikTok y Reels, y cobren cada semana.",
      cta: "Postula en 2 minutos",
      chips: [`${m(p.weeklyPay)} / semana`, "No necesitas seguidores", "Desde cualquier lugar, con tu móvil"],
      caption: "Le pasé 3 años de mensajes a una IA… y la del problema era yo 💀",
      report: ["Tú empiezas el 71 % de vuestras conversaciones.", "Él responde en 4 minutos… cuando la idea es suya."],
      sticker: `+${m(p.bonus100k)} a las 100k`,
    },
    steps: {
      title: "Cómo funciona",
      items: [
        { title: "Postulas", text: `Cuéntanos quién eres y por qué lo harías bien. Respondemos a todas las candidaturas en ${p.replyHours} horas.` },
        { title: "Semana de calentamiento", text: `Abres una cuenta nueva de TikTok + Instagram solo para esto, la calientas unos días en el nicho y luego publicas ${p.warmupVideos} videos de prueba. Pagada ${m(p.warmupPay)}.` },
        { title: "Semana de prueba", text: `${p.weeklyVideos} videos en tu cuenta calentada. Pagados ${m(p.trialPay)} si llegan a ${p.trialMinViews.toLocaleString("es-ES")} visualizaciones en total (${m(p.trialFallback)} si no).` },
        { title: "Entras al equipo", text: `${p.weeklyVideos} videos a la semana por ${m(p.weeklyPay)}, pagados cada semana, más +${m(p.bonus100k)} por video con más de 100k visualizaciones y +${m(p.bonus1m)} a partir del millón. Lo dejas cuando quieras.` },
      ],
    },
    pay: {
      title: "Lo que ganas",
      cards: [
        { amount: m(p.warmupPay), label: "Semana de calentamiento", note: `cuenta nueva + ${p.warmupVideos} videos de prueba` },
        { amount: m(p.trialPay), label: "Semana de prueba", note: `${p.weeklyVideos} videos, ${p.trialMinViews.toLocaleString("es-ES")} visualizaciones en total` },
        { amount: m(p.weeklyPay), label: "Cada semana", note: `${p.weeklyVideos} videos, pago semanal` },
        { amount: `+${m(p.bonus100k)}`, label: "Bonos por visualizaciones", note: `por video con más de 100k, +${m(p.bonus1m)} a partir del millón` },
      ],
      foot: "Pago en 7 días, vivas donde vivas.",
    },
    followers: {
      title: "¿Sin seguidores? Perfecto.",
      text: "No necesitas audiencia. Muchos de los mejores creadores de este nicho abren una cuenta de TikTok nueva solo para estos videos: el algoritmo enseña los buenos videos a desconocidos, no solo a tus seguidores. Lo que importa es que seas natural a cámara y que dé gusto verte.",
    },
    who: {
      title: "A quién buscamos",
      items: [
        "18 años o más, cómodo o cómoda hablando a cámara",
        "Inglés primero. Si creas en español o francés, postula igual: empezamos pronto",
        "Conoces el tema: situationships, dramas por mensaje, ex, mejores amigas, grupos de familia",
        "Fiable: entregas cuando dices",
        "Tienes ideas. Compartimos lo que funciona en anuncios, tú lo haces tuyo",
      ],
    },
    formats: {
      title: "Ideas para grabar",
      lead: "Sin formato fijo: son ideas que funcionan, hazlas tuyas. De 20 a 45 segundos, grabados con tu móvil, el gancho en los 3 primeros segundos.",
      items: [
        { emoji: "🔄", title: "Selfie y giras la cámara", text: "Empiezas a cámara con el gancho, luego giras la cámara hacia la pantalla del ordenador abierta en el informe y reaccionas a las frases que más duelen." },
        { emoji: "🟩", title: "Pantalla verde", text: "Tú delante del informe, comentándolo como a una amiga." },
        { emoji: "👯", title: "En dúo", text: "Solo una idea: tú y una amiga leéis el informe juntas y reaccionáis. Caos asegurado." },
      ],
      hooksTitle: "Ganchos que funcionan",
      hooks: [
        "¿Desde cuándo se puede hacer esto con un chat de WhatsApp?!",
        "Le pasé 3 años de mensajes a una IA… y la del problema era yo 💀",
        "Mis DM de Insta con él, leídos enteros… 😳",
        "¿Quién se esfuerza de verdad? Rayan lo contó todo.",
      ],
    },
    team: {
      title: "Un equipo pequeño, no una plataforma",
      text: "Unos pocos creadores y el fundador en un solo grupo de WhatsApp. Ves qué ganchos venden, qué no funcionó, las novedades antes de que salgan, y propones tus propios formatos.",
      group: "Rayan Knows Creators 🔥",
      members: "Tú, el fundador y el equipo",
      bubbles: ["Mejor gancho en anuncios esta semana: «la del problema era yo 💀». ¿Quién hace su versión? 👀", "Vale, esta noche grabo la versión dúo con mi hermana"],
    },
    rules: {
      title: "Las reglas (corto)",
      items: [
        "Te enviamos los informes para grabar. Nunca enseñes la conversación real de nadie.",
        "Habla de ti, nunca de quien mira («la tóxica era yo», no «¿Eres tóxica?»).",
        "Nunca te pediremos tu contraseña ni un código de acceso. Nunca.",
      ],
    },
    faq: {
      title: "Preguntas",
      items: [
        { q: "¿Necesito seguidores?", a: "No. Una cuenta nueva vale. Nos importa cómo eres a cámara, no tus seguidores." },
        { q: "¿Tengo que enseñar mis propias conversaciones?", a: "No, nunca. Cada vez te enviamos un informe de Rayan ya hecho sobre una conversación inventada. Tus chats siguen siendo privados." },
        { q: "¿Cuánto tiempo lleva?", a: `Unas 2 o 3 horas a la semana para ${p.weeklyVideos} videos cortos.` },
        { q: "¿Cómo me pagáis?", a: "En 7 días tras la entrega, vivas donde vivas." },
        { q: "¿Qué hacéis con mis videos?", a: `Se publican en tus cuentas. También podemos usarlos como anuncios durante ${p.rightsMonths} meses, desde tu cuenta (lo autorizas en Instagram). Nunca hacemos versiones con IA de tu cara o tu voz.` },
        { q: "¿Puedo trabajar con otras marcas?", a: `Sí, con cualquiera, salvo otras apps de IA que analizan chats, mientras trabajemos juntos y ${p.exclusivityDays} días después.` },
        { q: "¿Qué países?", a: "Todo el mundo. Videos en inglés primero, luego en español y francés." },
      ],
    },
    final: { title: "¿Te ves haciéndolo?", cta: "Postular" },
    form: {
      title: "Postular",
      lead: "2 minutos. Escribe como a una amiga, sin currículum.",
      firstName: "Nombre",
      email: "Email",
      emailHint: "Te respondemos aquí.",
      country: "País donde vives",
      languages: "Idiomas en los que puedes grabar",
      languageNames: { en: "Inglés", fr: "Francés", es: "Español", other: "Otro" },
      tiktok: "TikTok",
      instagram: "Instagram",
      handlePlaceholder: "@tunombre",
      handlesHint: "Al menos uno. Una cuenta nueva vale.",
      whatsapp: "Número de WhatsApp",
      whatsappHint: "Con el prefijo del país, ej. +34 612 34 56 78. Te enviamos los informes y novedades aquí.",
      whatsappPlaceholder: "+34 612 34 56 78",
      followers: "Seguidores en tu cuenta más grande",
      followerNames: { new: "Ninguno / abriría una cuenta nueva", lt1k: "Menos de 1.000", "1k-10k": "De 1.000 a 10.000", "10k-50k": "De 10.000 a 50.000", "50k+": "Más de 50.000" },
      pitch: "¿Por qué tú?",
      pitchPlaceholder: "Por qué encaja contigo y qué tipo de video harías. Como si escribieras a una amiga.",
      words: (n: number) => `${n} / ${p.pitchMaxWords} palabras`,
      adult: "Tengo 18 años o más",
      consent: "Rayan Knows puede guardar mi candidatura para contactarme sobre el programa de creadores.",
      submit: "Enviar mi candidatura",
      sending: "Enviando…",
      successTitle: (name: string) => `¡Recibido, ${name}! 🎉`,
      successText: `Leemos todas las candidaturas y respondemos por email en ${p.replyHours} horas. Mira en spam, por si acaso.`,
      errors: {
        required: "Rellena este campo.",
        email: "Este email no parece correcto.",
        handle: "Añade tu TikTok o tu Instagram.",
        whatsapp: "Añade tu número de WhatsApp con el prefijo (ej. +34 612 34 56 78).",
        pitchShort: "Cuéntanos un poco más (2 o 3 frases).",
        pitchLong: `Menos de ${p.pitchMaxWords} palabras.`,
        languages: "Elige al menos un idioma.",
        adult: "El programa es para mayores de 18 años.",
        consent: "Lo necesitamos para responderte.",
        rateLimited: "Demasiados intentos. Vuelve mañana.",
        generic: "Algo ha fallado. Inténtalo de nuevo o escribe a support@rayanknows.com.",
      },
    },
    email: {
      subject: "Hemos recibido tu candidatura 🎬",
      title: (name: string) => `¡Gracias ${name}!`,
      body: `Tu candidatura al equipo de creadores de Rayan Knows ha llegado. Las leemos todas y respondemos en ${p.replyHours} horas.\n\nMientras tanto: prueba Rayan para ver cómo son los informes. Es lo que vas a grabar.`,
      cta: "Probar Rayan",
      sign: "El equipo de Rayan Knows",
    },
  };
}

const COPY: Record<CreatorLocale, CreatorsCopy> = { en: en(), fr: fr(), es: es() };

export function creatorsCopy(locale: string | null | undefined): CreatorsCopy {
  return COPY[isCreatorLocale(locale) ? locale : "en"];
}

/** "+1 (555) 123-4567" -> "+15551234567"; null unless it looks like an international number */
export function normalizeWhatsapp(raw: string) {
  const digits = raw.replace(/[^\d+]/g, "").replace(/^00/, "+");
  return /^\+\d{8,15}$/.test(digits) ? digits : null;
}

/** Words in a pitch, the way people count them */
export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
