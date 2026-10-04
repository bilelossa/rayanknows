import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { listCreatorApplications, updateCreatorApplication, type CreatorStatus } from "@/lib/store";
import { CreatorsBoard } from "./board";

// Applications from /creators: score them, move them along (shortlist → trial → team), reply in one click.

export const metadata = { title: "Rayan · Créateurs", robots: { index: false, follow: false } };

const STATUSES: CreatorStatus[] = ["new", "shortlist", "trial", "team", "rejected"];

async function update(id: string, patch: { status?: CreatorStatus; score?: number | null; notes?: string | null }) {
  "use server";
  if (!(await isAdmin())) return;
  const clean: typeof patch = {};
  if (patch.status && STATUSES.includes(patch.status)) clean.status = patch.status;
  if (patch.score === null || (Number.isInteger(patch.score) && patch.score! >= 1 && patch.score! <= 10)) clean.score = patch.score;
  if (patch.notes !== undefined) clean.notes = patch.notes ? String(patch.notes).slice(0, 2000) : null;
  await updateCreatorApplication(id, clean);
}

/** Applications, or the reason they couldn't be read (e.g. the table isn't created yet) */
async function load() {
  try {
    return { applications: await listCreatorApplications(), error: null, now: Date.now() };
  } catch (e) {
    const error = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
    return { applications: [], error, now: Date.now() };
  }
}

export default async function CreatorsAdminPage() {
  if (!(await isAdmin())) redirect("/admin");
  const { applications, error, now } = await load();
  return <CreatorsBoard applications={applications} error={error} update={update} now={now} />;
}
