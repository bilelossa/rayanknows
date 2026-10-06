"use client";

import { useEffect } from "react";
import { logIssue } from "@/lib/client-issues";

// Uncaught errors and rejected promises in visitors' browsers, reported like the handled ones.
// Browser-extension and third-party script noise is left out, and so are the scripts Instagram's and
// Facebook's in-app browsers inject into every page ("Java object is gone", browser_declutter…).

const NOISE = /ResizeObserver loop|Script error\.?$|chrome-extension:|safari-extension:|moz-extension:|connect\.facebook\.net|fbevents|Non-Error promise rejection captured|Java object is gone|navigation_performance_logger|browser_declutter|iab_|__fbNative|instagram_web/i;

export function IssueCapture() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      const text = `${e.message} ${e.filename ?? ""}`;
      if (NOISE.test(text)) return;
      logIssue("js", e.error?.name ?? "Error", { message: e.message, extra: { file: e.filename?.split("/").pop()?.slice(0, 80), line: e.lineno, col: e.colno } });
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason instanceof Error ? e.reason : null;
      const message = reason?.message ?? String(e.reason);
      if (NOISE.test(message) || NOISE.test(reason?.stack ?? "")) return;
      logIssue("js", reason?.name ?? "UnhandledRejection", { message, extra: { stack: reason?.stack?.split("\n").slice(0, 3).join(" | ").slice(0, 400) } });
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
