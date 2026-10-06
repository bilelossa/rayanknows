// Finds where the bot should post: the last chat or channel that wrote to it (for a channel, add the bot
// as an admin and post any message in it first). Prints the id only.
//   npx tsx --env-file=.env.local scripts/telegram-chat-id.mts
type Chat = { id: number; type: string; title?: string };
const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getUpdates`);
const data = (await res.json()) as { ok: boolean; result?: { message?: { chat: Chat }; channel_post?: { chat: Chat }; my_chat_member?: { chat: Chat } }[] };
if (!data.ok) throw new Error("Token refusé par Telegram : vérifie TELEGRAM_BOT_TOKEN dans .env.local");
const chats = (data.result ?? []).map((u) => u.channel_post?.chat ?? u.my_chat_member?.chat ?? u.message?.chat).filter((c): c is Chat => !!c);
const last = chats.findLast((c) => c.type === "channel") ?? chats.at(-1);
console.log(last ? `TELEGRAM_CHAT_ID=${last.id} (${last.type}${last.title ? ` « ${last.title} »` : ""})` : "Rien reçu : ajoute le bot comme admin du canal et publie un message dedans, puis relance.");
