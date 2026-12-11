"use client";

import {useEffect, useRef, useState} from "react";
import {usePathname, useRouter} from "@/i18n/navigation";
import {defaultLocale, isAppLocale, locales, localeNames, type AppLocale} from "@/i18n/locales";
import {useLocales} from "@/hooks/useLocales";

const cookie = "gdquiz_language";

function saveLocale(language: AppLocale) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${cookie}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

function readLocale() {
  const value = document.cookie.split("; ").find((entry) => entry.startsWith(`${cookie}=`))?.slice(cookie.length + 1);
  return isAppLocale(value) ? value : undefined;
}

export default function LanguageSelector() {
  const {language, locale} = useLocales();
  const pathname = usePathname();
  const router = useRouter();
  const [suggestion, setSuggestion] = useState<AppLocale>();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (language !== defaultLocale) {
      saveLocale(language);
      setSuggestion(undefined);
      return;
    }
    const preferred = readLocale()
      ?? (navigator.languages ?? [navigator.language]).map((tag) => tag.toLowerCase().split("-")[0]).find(isAppLocale)
      ?? defaultLocale;
    if (!readLocale()) saveLocale(preferred);
    setSuggestion(preferred !== language && pathname === "/" ? preferred : undefined);
  }, [language, pathname]);

  function choose(next: AppLocale) {
    saveLocale(next);
    setSuggestion(undefined);
    if (menu.current) menu.current.open = false;
    setOpen(false);
    if (next !== language) router.replace(pathname + window.location.search + window.location.hash, {locale: next});
  }

  return (
    <div className="relative shrink-0">
      <details ref={menu} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary
          className="cursor-pointer list-none rounded-md border border-white/20 px-2 py-1 text-sm"
          aria-label={locale("main.chooseLanguage")}
        >
          <span aria-hidden="true">◎ </span>{language.toUpperCase()}
        </summary>
        <ul className="absolute right-0 z-40 mt-2 min-w-40 rounded-xl border border-white/20 bg-slate-950 p-1 shadow-xl">
          {locales.map((option) => (
            <li key={option}>
              <button type="button" lang={option} aria-pressed={option === language}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
                onClick={() => choose(option)}
              >{localeNames[option]}</button>
            </li>
          ))}
        </ul>
      </details>
      {suggestion && !open && (
        <aside aria-label={locale("main.chooseLanguage")} className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-white/20 bg-slate-950 p-3 text-sm shadow-xl">
          <p className="mb-2">{locale("main.languageSuggestion", {language: localeNames[suggestion]})}</p>
          <div className="flex gap-2">
            <button type="button" className="rounded-md bg-white/15 px-2 py-1 hover:bg-white/25" lang={suggestion} onClick={() => choose(suggestion)}>{localeNames[suggestion]}</button>
            <button type="button" className="rounded-md px-2 py-1 hover:bg-white/10" onClick={() => choose(language)}>{locale("main.keepLanguage")}</button>
          </div>
        </aside>
      )}
    </div>
  );
}
