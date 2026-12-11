"use client";

import {useEffect, useId, useRef, useState, useSyncExternalStore} from "react";
import styles from "./ThemeSelector.module.css";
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
    const [open, setOpen] = useState(false);
    const panelId = useId();
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const currentName = names[themes.indexOf(theme)];

    useEffect(() => {
        if (!open) return;
        function dismissOutside(event: PointerEvent) {
            if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
        }
        document.addEventListener("pointerdown", dismissOutside);
        return () => document.removeEventListener("pointerdown", dismissOutside);
    }, [open]);

    function closeAndFocus() {
        setOpen(false);
        trigger.current?.focus({preventScroll: true});
    }

    return (
        <div className={styles.root} ref={root}
            onKeyDown={(event) => {
                if (event.key !== "Escape" || !open) return;
                event.preventDefault();
                event.stopPropagation();
                closeAndFocus();
            }}
            onBlur={(event) => {
                if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }}
        >
            <button className={styles.trigger} type="button" ref={trigger}
                title={label} aria-label={`${label}: ${currentName}`}
                aria-controls={panelId} aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
            >
                <span className={styles.triggerSwatch} aria-hidden="true" />
                <svg className={styles.chevron} width="9" height="9" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>
            <div className={styles.panel} id={panelId} hidden={!open}>
                <p className={styles.title}>{label}</p>
                <ul className={styles.list}>
                    {themes.map((option, index) => (
                        <li key={option}>
                            <button className={styles.option} type="button" aria-pressed={theme === option}
                                onClick={() => { chooseTheme(option); closeAndFocus(); }}
                            >
                                <span className={styles.swatch} data-color={option} aria-hidden="true" />
                                <span>{names[index]}</span>
                                {theme === option && (
                                    <svg className={styles.check} width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                        <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                )}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
