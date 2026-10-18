// Rayan's own emails (written in his voice, first person) and the review reward page. French, English,
// Spanish and Turkish; other site languages get English. Shown to the founder and approved before any send.

export const CAMPAIGN_LOCALES = ["fr", "en", "es", "tr"] as const;
type CampaignLocale = (typeof CAMPAIGN_LOCALES)[number];
const pick = (lang: string): CampaignLocale => ((CAMPAIGN_LOCALES as readonly string[]).includes(lang) ? (lang as CampaignLocale) : "en");

/** The title in the language's quotes, unless it already holds some (« Vie ta vie », puis…) */
function quoted(title: string, open: string, close: string) {
  // The sentence around it brings its own full stop
  const t = title.trim().replace(/\.$/, "");
  return /[«»"“”]/.test(t) ? t : `${open}${t}${close}`;
}
const fr = (t: string) => quoted(t, "« ", " »");
const en = (t: string) => quoted(t, "\u201c", "\u201d");
const es = (t: string) => quoted(t, "«", "»");
const tr = (t: string) => quoted(t, "\u201c", "\u201d");

type Copy = {
  /** Saw the free preview, never paid: one email from Rayan, back from his therapist */
  comeBack: {
    subject: (title: string) => string;
    hello: string;
    paragraphs: (o: { names: string; count: string; title: string; price: string; was: string | null }) => string[];
    signature: string;
    cta: string;
    note: string;
    unsubscribe: string;
  };
  /** Saw the free preview, never paid anything: one question, why they hesitated (answers by reply, no button) */
  hesitation: {
    subject: string;
    hello: string;
    paragraphs: string[];
    signature: string;
    unsubscribe: string;
  };
  /** Paid a report: their review against -50 % on the next one */
  review: {
    subject: string;
    hello: string;
    paragraphs: (o: { names: string; title: string }) => string[];
    signature: string;
    cta: string;
    note: string;
    unsubscribe: string;
  };
  /** The review page and the code it unlocks */
  reward: {
    kicker: string;
    title: string;
    hint: string;
    giftTitle: string;
    giftLocked: string;
    placeholder: string;
    send: string;
    sending: string;
    thanks: string;
    codeIntro: string;
    copy: string;
    copied: string;
    applied: string;
    manual: string;
    valid: (date: string) => string;
    used: string;
    nextTitle: string;
    nextCta: string;
    unavailable: string;
    reportBanner: string;
    seeCode: string;
  };
};

const COPY: Record<CampaignLocale, Copy> = {
  fr: {
    comeBack: {
      subject: (title) => `${fr(title)} (j'ai pas fini)`,
      hello: "Salut,",
      paragraphs: ({ names, count, title, price, was }) => [
        `Je sors de chez mon psy. Je lui ai parlé de ta conv avec ${names}. Première question : combien de messages j'avais lus. J'ai dit ${count}. Il a pris des notes. Beaucoup de notes.`,
        `Bref. Je t'ai envoyé l'aperçu, celui qui s'appelle ${fr(title)}. Mais l'aperçu, c'est juste le début. Le reste, je l'ai gardé pour moi : qui fait vraiment les efforts, le moment où ça a basculé, ce que vous ne vous dites pas, et ce que je ferais à ta place.`,
        was
          ? `Et je te le dis franchement : en ce moment c'est le prix de lancement. ${price} au lieu de ${was}, une seule fois, sans abonnement. Ça ne va pas durer.`
          : `Et je te le dis franchement : c'est ${price}, une seule fois, sans abonnement.`,
        "Ton rapport t'attend. Il est déjà à moitié écrit dans ma tête.",
      ],
      signature: "Rayan",
      cta: "Lire mon rapport complet →",
      note: "Le lien ouvre directement ta conv. Lu en privé, rien n'est envoyé à personne.",
      unsubscribe: "Ne plus recevoir ces e-mails",
    },
    hesitation: {
      subject: "Je peux te poser une question ?",
      hello: "Salut,",
      paragraphs: [
        "C'est Rayan. Tu m'as confié ta conversation, je l'ai lue, tu as eu ton aperçu… et on en est restés là.",
        "Je ne t'en veux pas, promis. Mais j'aimerais vraiment comprendre : qu'est-ce qui t'a fait hésiter ?",
        "Tu peux juste me répondre avec un chiffre :\n1. Le prix\n2. L'aperçu m'a suffi\n3. Je peux faire pareil avec ChatGPT\n4. Je n'avais pas confiance pour payer sur un site que je ne connais pas\n5. Je voulais juste tester\n6. Autre chose (dis-moi quoi)",
        "Même un seul chiffre m'aide énormément. Je lis toutes les réponses.",
      ],
      signature: "Rayan",
      unsubscribe: "Ne plus recevoir ces e-mails",
    },
    review: {
      subject: "Donne-moi ton avis, ton prochain rapport à -50 % 🎁",
      hello: "Salut,",
      paragraphs: ({ names, title }) => [
        `J'ai lu ta conv avec ${names} et je t'ai écrit ${fr(title)}. Depuis, une question me trotte dans la tête : est-ce que j'ai vu juste ?`,
        "Dis-le-moi en deux lignes : ce qui t'a parlé, ce qui t'a moins plu, ce que tu voudrais que je lise ensuite. Même une idée random. Je lis tout, vraiment.",
        "Pour te remercier : -50 % sur ton prochain rapport. Ta mère, ton ex, ton groupe de potes, ton crush… c'est toi qui choisis la conv.",
      ],
      signature: "Rayan",
      cta: "Donner mon avis et débloquer -50 % →",
      note: "Ton code est valable 30 jours, une fois, sur la conversation de ton choix.",
      unsubscribe: "Ne plus recevoir ces e-mails",
    },
    reward: {
      kicker: "TON AVIS · -50 %",
      title: "Alors, j'ai vu juste ?",
      hint: "Deux lignes suffisent : ce qui t'a parlé, ce qui t'a moins plu, une idée même random. Je lis tout.",
      giftTitle: "Ton prochain rapport à -50 %",
      giftLocked: "Envoie ton avis pour débloquer ton code.",
      placeholder: "Ce qui t'a parlé, ce qui t'a moins plu, ce que tu voudrais ensuite…",
      send: "Envoyer et débloquer mon code →",
      sending: "J'envoie…",
      thanks: "Merci, vraiment 🙏",
      codeIntro: "Ton code -50 % :",
      copy: "Copier le code",
      copied: "Copié ✓",
      applied: "Il est déjà enregistré sur cet appareil : ton prochain rapport sera à -50 % automatiquement, sans rien taper.",
      manual: "Sur un autre téléphone, entre-le au paiement dans « Ajouter un code promotionnel ».",
      valid: (date) => `Valable une fois, jusqu'au ${date}.`,
      used: "Ce code a déjà servi. Merci encore pour ton avis !",
      nextTitle: "Quelle conv tu veux que je lise maintenant ?",
      nextCta: "Choisir ma conv →",
      unavailable: "Ton avis est bien envoyé, merci ! Ton code arrive : écris-moi à support@rayanknows.com si tu ne le vois pas.",
      reportBanner: "🎁 Ton avis = -50 % sur ton prochain rapport",
      seeCode: "Voir mon code -50 % →",
    },
  },
  en: {
    comeBack: {
      subject: (title) => `${en(title)} (I'm not done)`,
      hello: "Hey,",
      paragraphs: ({ names, count, title, price, was }) => [
        `Just got out of my therapist's office. I talked about your chat with ${names}. First question: how many messages had I read? I said ${count}. Cue the note-taking. A lot of note-taking.`,
        `Anyway. I sent you the preview, the one called ${en(title)}. But the preview is just the start. I kept the rest to myself: who's really putting in the effort, the moment things tipped, what neither of you says, and what I'd do in your place.`,
        was
          ? `And honestly: it's launch pricing right now. ${price} instead of ${was}, one time, no subscription. It won't last.`
          : `And honestly: it's ${price}, one time, no subscription.`,
        "Your report is waiting. It's already half-written in my head.",
      ],
      signature: "Rayan",
      cta: "Read my full report →",
      note: "The link opens your chat directly. Read privately, nothing is sent to anyone.",
      unsubscribe: "Stop these emails",
    },
    hesitation: {
      subject: "Can I ask you something?",
      hello: "Hey,",
      paragraphs: [
        "It's Rayan. You trusted me with your conversation, I read it, you got your preview… and that's where we left it.",
        "No hard feelings, I promise. But I'd really like to understand: what made you hesitate?",
        "You can just reply with a number:\n1. The price\n2. The preview was enough\n3. I can do the same with ChatGPT\n4. I didn't trust paying on a site I don't know\n5. I just wanted to try it\n6. Something else (tell me what)",
        "Even a single number helps me a lot. I read every reply.",
      ],
      signature: "Rayan",
      unsubscribe: "Stop these emails",
    },
    review: {
      subject: "Tell me what you think, your next report is 50% off 🎁",
      hello: "Hey,",
      paragraphs: ({ names, title }) => [
        `I read your chat with ${names} and wrote you ${en(title)}. Ever since, one question keeps nagging me: did I get it right?`,
        "Tell me in two lines: what hit home, what didn't, what you'd want me to read next. Even a random idea. I read everything, really.",
        "To say thanks: 50% off your next report. Your mom, your ex, your group chat, your crush… you pick the chat.",
      ],
      signature: "Rayan",
      cta: "Give my review and unlock 50% off →",
      note: "Your code works once, for 30 days, on the chat of your choice.",
      unsubscribe: "Stop these emails",
    },
    reward: {
      kicker: "YOUR REVIEW · 50% OFF",
      title: "So, did I get it right?",
      hint: "Two lines are enough: what hit home, what didn't, even a random idea. I read everything.",
      giftTitle: "Your next report, 50% off",
      giftLocked: "Send your review to unlock your code.",
      placeholder: "What hit home, what didn't, what you'd want next…",
      send: "Send and unlock my code →",
      sending: "Sending…",
      thanks: "Thank you, really 🙏",
      codeIntro: "Your 50% off code:",
      copy: "Copy code",
      copied: "Copied ✓",
      applied: "It's already saved on this device: your next report will be 50% off automatically, nothing to type.",
      manual: "On another phone, enter it at checkout under \"Add promotion code\".",
      valid: (date) => `Works once, until ${date}.`,
      used: "This code has already been used. Thanks again for your review!",
      nextTitle: "Which chat should I read now?",
      nextCta: "Pick my chat →",
      unavailable: "Your review is in, thank you! Your code is on its way: email support@rayanknows.com if you don't see it.",
      reportBanner: "🎁 Your review = 50% off your next report",
      seeCode: "See my 50% off code →",
    },
  },
  es: {
    comeBack: {
      subject: (title) => `${es(title)} (no he terminado)`,
      hello: "Hola,",
      paragraphs: ({ names, count, title, price, was }) => [
        `Acabo de salir del psicólogo. Le hablé de tu chat con ${names}. Primera pregunta: cuántos mensajes había leído. Le dije ${count}. Empezó a tomar notas. Muchas notas.`,
        `En fin. Te mandé la vista previa, la que se llama ${es(title)}. Pero la vista previa es solo el principio. El resto me lo guardé: quién se esfuerza de verdad, el momento en que todo cambió, lo que ninguno de los dos dice, y lo que yo haría en tu lugar.`,
        was
          ? `Y te lo digo claro: ahora mismo es precio de lanzamiento. ${price} en vez de ${was}, un solo pago, sin suscripción. No va a durar.`
          : `Y te lo digo claro: son ${price}, un solo pago, sin suscripción.`,
        "Tu informe te espera. Ya lo tengo medio escrito en la cabeza.",
      ],
      signature: "Rayan",
      cta: "Leer mi informe completo →",
      note: "El enlace abre tu chat directamente. Lectura privada, no se envía nada a nadie.",
      unsubscribe: "No recibir más estos correos",
    },
    hesitation: {
      subject: "¿Te puedo hacer una pregunta?",
      hello: "Hola,",
      paragraphs: [
        "Soy Rayan. Me confiaste tu conversación, la leí, tuviste tu vista previa… y ahí se quedó.",
        "No te lo reprocho, te lo prometo. Pero me gustaría entender de verdad: ¿qué te hizo dudar?",
        "Puedes responderme solo con un número:\n1. El precio\n2. La vista previa me bastó\n3. Puedo hacer lo mismo con ChatGPT\n4. No me daba confianza pagar en una web que no conozco\n5. Solo quería probar\n6. Otra cosa (dime cuál)",
        "Aunque sea un solo número, me ayuda muchísimo. Leo todas las respuestas.",
      ],
      signature: "Rayan",
      unsubscribe: "No recibir más estos correos",
    },
    review: {
      subject: "Dame tu opinión, tu próximo informe a -50 % 🎁",
      hello: "Hola,",
      paragraphs: ({ names, title }) => [
        `Leí tu chat con ${names} y te escribí ${es(title)}. Desde entonces me ronda una pregunta: ¿acerté?`,
        "Cuéntamelo en dos líneas: lo que te llegó, lo que menos te gustó, lo que quieres que lea después. Aunque sea una idea random. Lo leo todo, de verdad.",
        "Para darte las gracias: -50 % en tu próximo informe. Tu madre, tu ex, el grupo de amigos, tu crush… tú eliges el chat.",
      ],
      signature: "Rayan",
      cta: "Dar mi opinión y desbloquear -50 % →",
      note: "Tu código vale una vez, durante 30 días, en el chat que elijas.",
      unsubscribe: "No recibir más estos correos",
    },
    reward: {
      kicker: "TU OPINIÓN · -50 %",
      title: "Entonces, ¿acerté?",
      hint: "Con dos líneas basta: lo que te llegó, lo que menos te gustó, una idea aunque sea random. Lo leo todo.",
      giftTitle: "Tu próximo informe a -50 %",
      giftLocked: "Envía tu opinión para desbloquear tu código.",
      placeholder: "Lo que te llegó, lo que menos te gustó, lo que quieres después…",
      send: "Enviar y desbloquear mi código →",
      sending: "Enviando…",
      thanks: "Gracias, de verdad 🙏",
      codeIntro: "Tu código -50 %:",
      copy: "Copiar el código",
      copied: "Copiado ✓",
      applied: "Ya está guardado en este dispositivo: tu próximo informe tendrá -50 % automáticamente, sin escribir nada.",
      manual: "En otro móvil, introdúcelo al pagar en «Añadir código promocional».",
      valid: (date) => `Vale una vez, hasta el ${date}.`,
      used: "Este código ya se usó. ¡Gracias otra vez por tu opinión!",
      nextTitle: "¿Qué chat quieres que lea ahora?",
      nextCta: "Elegir mi chat →",
      unavailable: "¡Tu opinión llegó, gracias! Tu código está en camino: escribe a support@rayanknows.com si no lo ves.",
      reportBanner: "🎁 Tu opinión = -50 % en tu próximo informe",
      seeCode: "Ver mi código -50 % →",
    },
  },
  tr: {
    comeBack: {
      subject: (title) => `${tr(title)} (daha bitirmedim)`,
      hello: "Selam,",
      paragraphs: ({ names, count, title, price, was }) => [
        `Psikoloğumdan yeni çıktım. Ona ${names} ile sohbetini anlattım. İlk sorusu: kaç mesaj okumuşum? ${count} dedim. Not almaya başladı. Bayağı not.`,
        `Neyse. Sana önizlemeyi gönderdim, hani şu ${tr(title)} başlıklı olanı. Ama önizleme sadece başlangıç. Gerisini kendime sakladım: emeği gerçekten kim veriyor, işlerin koptuğu an, ikinizin de söylemediği şeyler ve senin yerinde olsam ne yapardım.`,
        was
          ? `Açık konuşayım: şu an lansman fiyatı geçerli. ${was} yerine ${price}, tek seferlik, abonelik yok. Uzun sürmeyecek.`
          : `Açık konuşayım: ${price}, tek seferlik, abonelik yok.`,
        "Raporun seni bekliyor. Kafamda yarısı çoktan yazıldı bile.",
      ],
      signature: "Rayan",
      cta: "Raporumun tamamını oku →",
      note: "Link sohbetini direkt açar. Gizli okunur, kimseye bir şey gönderilmez.",
      unsubscribe: "Bu e-postalar artık gelmesin",
    },
    hesitation: {
      subject: "Sana bir şey sorabilir miyim?",
      hello: "Selam,",
      paragraphs: [
        "Ben Rayan. Konuşmanı bana emanet ettin, okudum, önizlemeni aldın… ve orada kaldık.",
        "Sana kızgın değilim, söz. Ama gerçekten anlamak istiyorum: seni tereddüt ettiren ne oldu?",
        "Bana sadece bir rakamla cevap verebilirsin:\n1. Fiyat\n2. Önizleme yetti\n3. Aynısını ChatGPT ile yapabilirim\n4. Tanımadığım bir sitede ödeme yapmaya güvenmedim\n5. Sadece denemek istedim\n6. Başka bir şey (ne olduğunu yaz)",
        "Tek bir rakam bile bana çok yardımcı olur. Bütün cevapları okuyorum.",
      ],
      signature: "Rayan",
      unsubscribe: "Bu e-postalar artık gelmesin",
    },
    review: {
      subject: "Fikrini söyle, sonraki raporun %50 indirimli 🎁",
      hello: "Selam,",
      paragraphs: ({ names, title }) => [
        `${names} ile sohbetini okudum ve sana ${tr(title)} raporunu yazdım. O günden beri kafamda tek bir soru dönüp duruyor: tam isabet ettim mi?`,
        "İki satırda anlat: ne sana dokundu, ne pek hoşuna gitmedi, sırada neyi okumamı istersin. Aklına gelen rastgele bir fikir bile olur. Hepsini okuyorum, cidden.",
        "Teşekkür olarak: sonraki raporuna %50 indirim. Annen, eski sevgilin, kanka grubun, crush'ın… sohbeti sen seçiyorsun.",
      ],
      signature: "Rayan",
      cta: "Fikrimi söyle, %50 indirimi aç →",
      note: "Kodun 30 gün boyunca, bir kez, istediğin sohbet için geçerli.",
      unsubscribe: "Bu e-postalar artık gelmesin",
    },
    reward: {
      kicker: "FİKRİN · %50 İNDİRİM",
      title: "Eee, tam isabet ettim mi?",
      hint: "İki satır yeter: ne sana dokundu, ne pek hoşuna gitmedi, rastgele bir fikir bile olur. Hepsini okuyorum.",
      giftTitle: "Sonraki raporun %50 indirimli",
      giftLocked: "Kodunu açmak için fikrini gönder.",
      placeholder: "Ne sana dokundu, ne pek hoşuna gitmedi, sırada ne istersin…",
      send: "Gönder ve kodumu aç →",
      sending: "Gönderiyorum…",
      thanks: "Teşekkürler, cidden 🙏",
      codeIntro: "%50 indirim kodun:",
      copy: "Kodu kopyala",
      copied: "Kopyalandı ✓",
      applied: "Bu cihaza zaten kaydedildi: sonraki raporun otomatik olarak %50 indirimli olacak, hiçbir şey yazmana gerek yok.",
      manual: "Başka bir telefondaysan, ödeme sırasında “Promosyon kodu ekle” kısmına gir.",
      valid: (date) => `Bir kez geçerli, son gün: ${date}.`,
      used: "Bu kod zaten kullanılmış. Fikrin için tekrar teşekkürler!",
      nextTitle: "Şimdi hangi sohbeti okumamı istersin?",
      nextCta: "Sohbetimi seç →",
      unavailable: "Fikrin ulaştı, teşekkürler! Kodun yolda: göremezsen support@rayanknows.com adresine yaz.",
      reportBanner: "🎁 Fikrin = sonraki raporuna %50 indirim",
      seeCode: "%50 indirim kodumu gör →",
    },
  },
};

export const campaignCopy = (lang: string) => COPY[pick(lang)];
