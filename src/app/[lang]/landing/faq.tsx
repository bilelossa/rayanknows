"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { Rich } from "@/i18n/rich";

/** Accordion; answers open with a smooth height animation (grid rows 0fr -> 1fr) */
export function Faq() {
  const { t } = useI18n();
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="divide-y divide-line rounded-3xl border border-line bg-white">
      {t.faq.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-4 px-5 py-4 text-left text-[17px] font-medium"
            >
              <span className="flex-1">{item.q}</span>
              <span
                aria-hidden
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-lg leading-none transition-transform duration-300 ${
                  isOpen ? "rotate-45 bg-ink text-white" : ""
                }`}
              >
                +
              </span>
            </button>
            <div className="grid transition-[grid-template-rows] duration-300 ease-out" style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}>
              <div className="overflow-hidden">
                <p className={`px-5 pb-5 leading-relaxed text-muted transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0"}`}>
                  <Rich text={item.a} />
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
