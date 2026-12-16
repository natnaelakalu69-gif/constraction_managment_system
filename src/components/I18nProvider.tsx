"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  normalizeLocale,
  setActiveLocale,
  translate,
  tr,
  type Locale,
} from "@/lib/i18n";

type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  localeLabels: Record<Locale, string>;
  tr: (text: string) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

const COOKIE_NAME = "bcms_locale";

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )bcms_locale=([^;]+)/);
  return match ? normalizeLocale(decodeURIComponent(match[1])) : null;
}

export function I18nProvider({
  initialLocale = DEFAULT_LOCALE,
  children,
}: {
  initialLocale?: Locale;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  // Keep the module-level locale in sync before children render so that
  // phrase-based translations match on both the server and the client.
  setActiveLocale(locale);

  useEffect(() => {
    const stored =
      (typeof window !== "undefined" && localStorage.getItem(COOKIE_NAME)) ||
      readCookieLocale();
    if (stored) {
      const normalized = normalizeLocale(stored);
      if (normalized !== locale) {
        queueMicrotask(() => setLocaleState(normalized));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  function setLocale(next: Locale) {
    setActiveLocale(next);
    setLocaleState(next);
    if (typeof document !== "undefined") {
      document.cookie = `${COOKIE_NAME}=${encodeURIComponent(next)}; path=/; max-age=31536000; samesite=lax`;
      localStorage.setItem(COOKIE_NAME, next);
      document.documentElement.lang = next;
    }
  }

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t: (key: string) => translate(locale, key),
      tr,
      localeLabels: LOCALE_LABELS,
    }),
    [locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
