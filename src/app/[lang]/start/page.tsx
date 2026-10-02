import { messages } from "@/i18n";
import { Wizard } from "./wizard";

export async function generateMetadata(props: PageProps<"/[lang]/start">) {
  return { title: messages((await props.params).lang).meta.start };
}

export default function StartPage() {
  return <Wizard />;
}
