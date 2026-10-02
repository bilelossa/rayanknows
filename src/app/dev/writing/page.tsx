import { notFound } from "next/navigation";
import { WritingScreen } from "@/app/[lang]/c/[id]/writing-screen";

// Dev only: preview of the post-payment waiting screen
export default function DevWriting() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
      <WritingScreen
        participants={{ didim: "didim", Bilel: "Bilel" }}
        me="Bilel"
        totalMessages={61685}
        perPerson={[
          { alias: "didim", messages: 31380 },
          { alias: "Bilel", messages: 30305 },
        ]}
        firstDate="2023-12-30"
      />
    </main>
  );
}
