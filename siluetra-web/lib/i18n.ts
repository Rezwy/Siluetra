"use client";

import { useCallback, useSyncExternalStore } from "react";
import { EN } from "./i18n-dict";

export type Lang = "id" | "en";

const KEY = "siluetra-lang";
const EVENT = "siluetra-lang-change";

const patterns: [RegExp, (m: RegExpMatchArray) => string][] = [
  [
    /^3\/3 Menggabungkan alpha mask ke dimensi asli (.+) \(Lossless\)\.\.\.$/,
    (m) => `3/3 Merging the alpha mask at the original size ${m[1]} (Lossless)...`,
  ],
  [
    /^Selesai! 100% resolusi asli \((.+)\) dipertahankan tanpa kompresi\.$/,
    (m) => `Done! 100% of the original resolution (${m[1]}) preserved without compression.`,
  ],
  [
    /^(.*) Coba lagi dalam sekitar (\d+) menit\.$/,
    (m) => `${EN[m[1]] ?? m[1]} Try again in about ${m[2]} minute(s).`,
  ],
];

/** Translate an Indonesian source string. Unknown strings fall back to the original. */
export function translate(lang: Lang, text: string): string {
  if (lang !== "en" || !text) return text;
  if (EN[text]) return EN[text];
  for (const [re, fn] of patterns) {
    const m = text.match(re);
    if (m) return fn(m);
  }
  return text;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function getSnapshot(): Lang {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

export function useLang() {
  const lang = useSyncExternalStore<Lang>(subscribe, getSnapshot, () => "id");
  const setLang = useCallback((next: Lang) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* storage unavailable */
    }
    document.documentElement.lang = next;
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const t = useCallback((text: string) => translate(lang, text), [lang]);
  return { lang, setLang, t };
}
