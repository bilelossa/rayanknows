import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { listRecipients, renderEmail, sendCampaignEmail, type CampaignId, type Recipient } from "@/lib/campaigns";
import { CampaignsBoard, type CampaignView } from "./board";

// The founder's email campaigns: who gets what (each recipient can be unticked), every email exactly as it
// will arrive, a test to his own inbox, then the real send, one by one, with the result of each.

export const metadata = { title: "Rayan · Campagnes e-mail", robots: { index: false, follow: false } };
// Sends go one by one under Resend's rate limit
export const maxDuration = 300;

const CAMPAIGNS: CampaignId[] = ["hesitation", "comeBack", "review"];
/** The founder's own address: unticked by default */
const FOUNDER_EMAILS = ["bilelosa@gmail.com", "sayy.bilal@icloud.com"];

/** Why a recipient starts unticked (the founder can still tick them) */
function skipReason(campaign: CampaignId, r: Recipient, now: number) {
  if (FOUNDER_EMAILS.includes(r.email)) return "toi";
  // They just got the automatic reminder (1-48 h after their preview)
  if (campaign === "comeBack" && now - Date.parse(r.createdAt) < 24 * 3_600_000) return "aperçu de moins de 24 h";
  // Asked why they hesitated once their automatic reminder is behind them
  if (campaign === "hesitation" && now - Date.parse(r.createdAt) < 48 * 3_600_000) return "aperçu de moins de 48 h";
  return null;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function find(campaign: CampaignId, chatId: string): Promise<Recipient | null> {
  return (await listRecipients(campaign)).find((r) => r.chatId === chatId) ?? null;
}

async function sendTest(campaign: CampaignId, chatId: string, to: string) {
  "use server";
  if (!(await isAdmin()) || !CAMPAIGNS.includes(campaign) || !to.includes("@")) return { error: "refusé" };
  const r = await find(campaign, chatId);
  if (!r) return { error: "destinataire introuvable" };
  const sent = await sendCampaignEmail(campaign, r, to.trim());
  return { error: sent.error };
}

async function sendAll(campaign: CampaignId, chatIds: string[]) {
  "use server";
  if (!(await isAdmin()) || !CAMPAIGNS.includes(campaign)) return [];
  // Recomputed now: someone who paid or unsubscribed since the page loaded is left out
  const wanted = new Set(chatIds);
  const recipients = (await listRecipients(campaign)).filter((r) => wanted.has(r.chatId));
  const results: { email: string; error: string | null }[] = [];
  for (const r of recipients) {
    const sent = await sendCampaignEmail(campaign, r).catch((e: unknown) => ({ error: String(e) }));
    results.push({ email: r.email, error: sent.error });
    await sleep(600);
  }
  return results;
}

/** Every list, each email rendered exactly as it will be sent */
async function load(): Promise<CampaignView[]> {
  const now = Date.now();
  return Promise.all(
    CAMPAIGNS.map(async (id) => ({
      id,
      recipients: (await listRecipients(id)).map((r) => {
        const { subject, html } = renderEmail(id, r);
        return { chatId: r.chatId, email: r.email, lang: r.lang, country: r.country, createdAt: r.createdAt, title: r.title, others: r.others, subject, html, skip: skipReason(id, r, now) };
      }),
    })),
  );
}

export default async function CampaignsPage() {
  if (!(await isAdmin())) redirect("/admin");
  return <CampaignsBoard campaigns={await load()} defaultTest={FOUNDER_EMAILS[0]} sendTest={sendTest} sendAll={sendAll} />;
}
