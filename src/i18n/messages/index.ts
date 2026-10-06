import type { Locale } from "../locales";
import { de } from "./de";
import { en } from "./en";
import { es } from "./es";
import { fr, type Messages } from "./fr";
import { it } from "./it";
import { pt } from "./pt";
import { tr } from "./tr";

// All languages are bundled: the copy is small, and functions (plurals) can't cross the
// server/client boundary, so client components import this directly.
export const MESSAGES: Record<Locale, Messages> = { fr, en, es, it, pt, de, tr };

export type { Messages };
