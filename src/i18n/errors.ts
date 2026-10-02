import type { Messages } from "./messages";

type ErrorKey = keyof Messages["errors"];

/** The API answers with an error key; this turns it into the visitor's language */
export function errorText(t: Messages, code: unknown, fallback: ErrorKey = "generic") {
  return typeof code === "string" && code in t.errors ? t.errors[code as ErrorKey] : t.errors[fallback];
}
