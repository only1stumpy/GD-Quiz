"use client";

import {useSyncExternalStore} from "react";
import {useLocale} from "next-intl";
import {isAppLocale, defaultLocale, type AppLocale} from "@/i18n/locales";
import {defaultTheme, isTheme, themes, themeStorageKey, type Theme} from "@/lib/themes";

const labels = {
    en: ["Color theme", "Lime", "Amber", "Cobalt", "Mint", "Wine"],
    ru: ["Цветовая тема", "Лаймовая", "Янтарная", "Кобальтовая", "Мятная", "Винная"],
    es: ["Tema de color", "Lima", "Ámbar", "Cobalto", "Menta", "Vino"],
    pt: ["Tema de cor", "Lima", "Âmbar", "Cobalto", "Menta", "Vinho"],
    pl: ["Motyw kolorystyczny", "Limonka", "Bursztyn", "Kobalt", "Mięta", "Wino"],
    de: ["Farbschema", "Limette", "Bernstein", "Kobalt", "Minze", "Weinrot"],
    tr: ["Renk teması", "Limon yeşili", "Kehribar", "Kobalt", "Nane", "Bordo"],
    id: ["Tema warna", "Limau", "Ambar", "Kobalt", "Mint", "Merah anggur"],
} satisfies Record<AppLocale, [string, string, string, string, string, string]>;

const themeChange = "gdquiz:theme";
const serverTheme = () => defaultTheme;

function currentTheme(): Theme {
    const value = document.documentElement.dataset.siteTheme;
    return isTheme(value) ? value : defaultTheme;
}

function subscribe(onChange: () => void) {
    window.addEventListener(themeChange, onChange);
    return () => window.removeEventListener(themeChange, onChange);
}

function chooseTheme(value: string) {
    if (!isTheme(value)) return;
    document.documentElement.dataset.siteTheme = value;
    try { localStorage.setItem(themeStorageKey, value); } catch { /* Keep the current tab usable. */ }
    window.dispatchEvent(new Event(themeChange));
}

export default function ThemeSelector() {
    const locale = useLocale();
    const [label, ...names] = labels[isAppLocale(locale) ? locale : defaultLocale];
    const theme = useSyncExternalStore(subscribe, currentTheme, serverTheme);

    return (
        <label className="site-theme" title={label}>
            <span className="site-theme-swatch" aria-hidden="true" />
            <select aria-label={label} value={theme} onChange={(event) => chooseTheme(event.currentTarget.value)}>
                {themes.map((option, index) => <option key={option} value={option}>{names[index]}</option>)}
            </select>
        </label>
    );
}
