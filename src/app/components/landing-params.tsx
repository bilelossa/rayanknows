"use client";

import { useEffect } from "react";

// Keeps the ad's utm_*, fbclid and a creator's trybe= from the landing URL for the rest of the visit, so a link that
// reopens the site elsewhere (in-app browser → Safari/Chrome) still carries them. First landing wins.

const KEY = "rk_landing";
const KEPT = /^(utm_\w+|fbclid|trybe)$/;

export function LandingParams() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY)) return;
      const kept = [...new URLSearchParams(location.search)].filter(([k]) => KEPT.test(k));
      if (kept.length) sessionStorage.setItem(KEY, new URLSearchParams(kept).toString());
    } catch {}
  }, []);
  return null;
}

/** The landing's utm_* and fbclid, as a query string ("" when none) */
export function landingQuery() {
  try {
    const saved = sessionStorage.getItem(KEY) ?? "";
    const own = [...new URLSearchParams(location.search)].filter(([k]) => KEPT.test(k));
    return own.length ? new URLSearchParams(own).toString() : saved;
  } catch {
    return "";
  }
}
