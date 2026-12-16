"use client";

import React from "react";
import { Languages } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import type { Locale } from "@/lib/i18n";

const LOCALES: Locale[] = ["en", "am", "om", "ti"];

export function LanguageSwitcher({
  className = "",
  showIcon = true,
}: {
  className?: string;
  showIcon?: boolean;
}) {
  const { locale, setLocale, localeLabels, t } = useI18n();

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value as Locale;
    // Persist the choice (cookie + localStorage) and reload so every screen,
    // including server-rendered content, picks up the new language at once.
    setLocale(next);
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  }

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 ${className}`}
      title={t("common.language")}
    >
      {showIcon ? <Languages className="h-3.5 w-3.5 text-amber-600" /> : null}
      <span className="sr-only">{t("common.language")}</span>
      <select
        aria-label={t("common.language")}
        value={locale}
        onChange={handleChange}
        className="max-w-[7.5rem] cursor-pointer bg-transparent text-xs font-semibold text-slate-700 outline-none"
      >
        {LOCALES.map((code) => (
          <option key={code} value={code}>
            {localeLabels[code]}
          </option>
        ))}
      </select>
    </label>
  );
}
