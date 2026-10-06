// What is not our bug, shared by the browser logger, the API and the daily recap:
// - noise: scripts Instagram's and Facebook's in-app browsers inject into every page, browser
//   extensions, and "Script error." (a cross-origin script failing, with no file or line to act on);
// - file mistakes: the visitor picked a photo, a video, an empty file or a chat under 100 messages.

const NOISE =
  /ResizeObserver loop|^Script error\.?\s*$|chrome-extension:|safari-extension:|moz-extension:|connect\.facebook\.net|fbevents|Non-Error promise rejection captured|Java object is gone|navigation_performance_logger|browser_declutter|iab_|__fbNative|instagram_web/i;

export function isNoise(issue: { area: string; message?: string | null; extra?: Record<string, unknown> | null }) {
  if (issue.area !== "js") return false;
  const file = typeof issue.extra?.file === "string" ? issue.extra.file : "";
  const stack = typeof issue.extra?.stack === "string" ? issue.extra.stack : "";
  return NOISE.test((issue.message ?? "").trim()) || NOISE.test(file) || NOISE.test(stack);
}

/** Error codes that mean "wrong file or too short", shown to the visitor with what to do */
export const FILE_MISTAKES = new Set(["notWhatsApp", "tooShort", "noTxtInZip", "htmlExport", "noConversation", "tooBig", "duplicate"]);

export const isFileMistake = (code: string) => FILE_MISTAKES.has(code);
