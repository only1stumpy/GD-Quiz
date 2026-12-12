"use client";

import {useCallback, useEffect, useRef, useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import {usePathname} from "@/i18n/navigation";
import {localizePath} from "@/i18n/routing";
import {beforeLocaleSwitch, saveLocaleHandoff} from "@/lib/locale-switch";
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
  const [isPending, startTransition] = useTransition();
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const prompt = useRef<HTMLElement>(null);

  const closeMenu = useCallback((returnFocus = false) => {
    if (menu.current) menu.current.open = false;
    setOpen(false);
    if (returnFocus) trigger.current?.focus({preventScroll: true});
  }, []);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) closeMenu();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, closeMenu]);

  // The prompt overlaps the hero on phones, so any tap elsewhere or Escape hides it
  // without saving a choice.
  useEffect(() => {
    if (!suggestion) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !prompt.current?.contains(event.target)) setSuggestion(undefined);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setSuggestion(undefined);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [suggestion]);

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

  function target(next: AppLocale) {
    return localizePath(pathname, next) + window.location.search;
  }

  function preload(next: AppLocale) {
    if (next !== language && !isPending) router.prefetch(target(next));
  }

  function choose(next: AppLocale) {
    if (isPending) return;
    saveLocale(next);
    setSuggestion(undefined);
    closeMenu(true);
    if (next === language) return;
    const href = target(next) + window.location.hash;
    if (pathname === "/") saveLocaleHandoff("home", href, true);
    window.dispatchEvent(new CustomEvent(beforeLocaleSwitch, {detail: href}));
    if (pathname === "/higher-lower") {
      // The static game route can stall in an RSC rewrite when crossing the default locale.
      // A document navigation restores the same round from the handoff without restarting it.
      window.location.replace(href);
      return;
    }
    startTransition(() => router.replace(href, {scroll: false}));
  }

  return (
    <div className="relative shrink-0">
      <details ref={menu} onToggle={(event) => setOpen(event.currentTarget.open)}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !event.currentTarget.open) return;
          event.preventDefault();
          event.stopPropagation();
          closeMenu(true);
        }}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
        }}
      >
        <summary
          ref={trigger}
          className="cursor-pointer list-none rounded-md border border-white/20 px-2 py-1 text-sm"
          aria-label={locale("main.chooseLanguage")}
          aria-busy={isPending}
          onClick={(event) => { if (isPending) event.preventDefault(); }}
        >
          {isPending && <span className="mr-1 inline-block size-3 rounded-full border border-current border-t-transparent motion-safe:animate-spin" aria-hidden="true" />}
          {!isPending && <span aria-hidden="true">◎ </span>}{language.toUpperCase()}
        </summary>
        <ul className="absolute right-0 z-40 mt-2 min-w-40 rounded-xl border border-white/20 bg-slate-950 p-1 shadow-xl">
          {locales.map((option) => (
            <li key={option}>
              <button type="button" lang={option} aria-pressed={option === language}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
                onPointerEnter={() => preload(option)}
                onFocus={() => preload(option)}
                onClick={() => choose(option)}
              >{localeNames[option]}</button>
            </li>
          ))}
        </ul>
      </details>
      {suggestion && !open && (
        <aside ref={prompt} aria-label={locale("main.chooseLanguage")} className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-white/20 bg-slate-950 p-3 text-sm shadow-xl">
          <p className="mb-2">{locale("main.languageSuggestion", {language: localeNames[suggestion]})}</p>
          <div className="flex gap-2">
            <button type="button" className="rounded-md bg-white/15 px-2 py-1 hover:bg-white/25" lang={suggestion} onPointerEnter={() => preload(suggestion)} onFocus={() => preload(suggestion)} onClick={() => choose(suggestion)}>{localeNames[suggestion]}</button>
            <button type="button" className="rounded-md px-2 py-1 hover:bg-white/10" onClick={() => choose(language)}>{locale("main.keepLanguage")}</button>
          </div>
        </aside>
      )}
    </div>
  );
}
