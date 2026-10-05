import "server-only";
import { createHash } from "node:crypto";
import { db } from "./store";

// Problems visitors ran into, as they saw them (see components/issue-capture.tsx and lib/client-issues.ts).
// Read by the daily digest (api/cron/daily-report) and by Claude's daily check.

export type Issue = {
  area: string;
  code: string;
  message?: string | null;
  path?: string | null;
  lang?: string | null;
  country?: string | null;
  device?: string | null;
  userAgent?: string | null;
  session?: string | null;
  chatId?: string | null;
  extra?: Record<string, unknown> | null;
};

export type IssueRow = Issue & { id: string; createdAt: string };

/** The session token opens the visitor's chats: only a short hash of it is kept, to count people */
export const sessionTag = (session: string | null) => (session ? createHash("sha256").update(session).digest("hex").slice(0, 12) : null);

export async function saveIssue(issue: Issue) {
  const { error } = await db()
    .from("client_issues")
    .insert({
      area: issue.area,
      code: issue.code,
      message: issue.message ?? null,
      path: issue.path ?? null,
      lang: issue.lang ?? null,
      country: issue.country ?? null,
      device: issue.device ?? null,
      user_agent: issue.userAgent ?? null,
      session: issue.session ?? null,
      chat_id: issue.chatId ?? null,
      extra: issue.extra ?? null,
    });
  if (error) console.error("saveIssue", error.message, issue.area, issue.code);
}

export async function listIssuesSince(since: Date): Promise<IssueRow[]> {
  const { data, error } = await db().from("client_issues").select("*").gte("created_at", since.toISOString()).order("created_at", { ascending: false }).limit(5000);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    area: r.area,
    code: r.code,
    message: r.message,
    path: r.path,
    lang: r.lang,
    country: r.country,
    device: r.device,
    userAgent: r.user_agent,
    session: r.session,
    chatId: r.chat_id,
    extra: r.extra,
  }));
}
