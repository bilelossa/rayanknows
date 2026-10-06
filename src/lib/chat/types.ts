export type Message = {
  /** Unix ms */
  ts: number;
  /** Alias shown to the model (first name, or P1/P2 for unsaved phone numbers) */
  sender: string;
  text: string;
  media: boolean;
  deleted: boolean;
};

export type ParsedChat = {
  messages: Message[];
  /** alias -> original display name as it appears in the export */
  participants: Record<string, string>;
  dateOrder: "DMY" | "MDY" | "YMD";
  skippedLines: number;
  /** Where the export comes from (missing on chats saved before Instagram support = WhatsApp) */
  source?: "whatsapp" | "instagram";
};

export type ChatKind = "couple" | "group" | "friend" | "family" | "work" | "other";

export const REPORT_LANGS = ["fr", "en", "es", "pt", "it", "de", "tr", "ar"] as const;
export type ReportLang = (typeof REPORT_LANGS)[number];
/** Languages offered in the upload flow; Arabic stays supported by the prompts but is hidden until it is tested */
export const OFFERED_REPORT_LANGS: readonly ReportLang[] = ["fr", "en", "es", "pt", "it", "de", "tr"];
