import Link from "next/link";
import { RayanAvatar } from "@/app/components/rayan";
import { messages, siteLocale } from "@/i18n";
import { getSession } from "@/lib/session";
import { listRecordsForSession } from "@/lib/store";

export async function generateMetadata(props: PageProps<"/[lang]/compte">) {
  return { title: messages((await props.params).lang).meta.account };
}

export default async function AccountPage(props: PageProps<"/[lang]/compte">) {
  const locale = siteLocale((await props.params).lang);
  const t = messages(locale).account;
  const session = await getSession();
  const records = session ? await listRecordsForSession(session) : [];
  const email = records.find((r) => r.email)?.email;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center gap-3 border-b border-line px-5 py-4">
        <Link href={`/${locale}`} className="flex items-center gap-3">
          <RayanAvatar size={40} />
          <span className="font-serif text-2xl">Rayan</span>
        </Link>
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-16 pt-10">
        <h1 className="text-[1.9rem] font-semibold">{t.title}</h1>
        {email && <p className="mt-2 text-muted">{t.recognized(email)}</p>}

        <div className="mt-8 flex flex-col gap-3">
          {records.map((r) => {
            const names = Object.keys(r.participants).slice(0, 3).join(" & ");
            const count = (r.report ? 1 : 0) + r.followUpCount;
            return (
              <Link key={r.id} href={`/${locale}/c/${r.id}`} className="flex items-center gap-4 rounded-2xl border border-line p-5">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-soft text-xl">💬</span>
                <span className="flex-1">
                  <span className="block text-lg">{names}</span>
                  <span className="block text-muted">
                    {count ? t.reports(count) : r.preview ? t.preview : t.inProgress}
                  </span>
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-ink">›</span>
              </Link>
            );
          })}
          <Link href={`/${locale}/start`} className="flex items-center gap-4 rounded-2xl border border-line p-5">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-soft text-xl">💬</span>
            <span className="flex-1 text-lg">{t.newChat}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-xl text-white">+</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
