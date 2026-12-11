"use client";

import {useSyncExternalStore} from "react";
import {defaultTheme, isTheme, themeStorageKey, type Theme} from "@/lib/themes";

const themeChange = "gdquiz:theme";
const serverTheme = () => defaultTheme;
let tabTheme: Theme | undefined;

function currentTheme(): Theme {
    const value = document.documentElement.dataset.siteTheme;
    return isTheme(value) ? value : defaultTheme;
}

function subscribe(onChange: () => void) {
    window.addEventListener(themeChange, onChange);
    return () => window.removeEventListener(themeChange, onChange);
}

export function restoreSiteTheme() {
    let saved: string | null = null;
    try { saved = localStorage.getItem(themeStorageKey); } catch { /* The tab's selection is still usable. */ }
    const value = isTheme(saved) ? saved : tabTheme ?? currentTheme();
    if (document.documentElement.dataset.siteTheme !== value) {
        document.documentElement.dataset.siteTheme = value;
        window.dispatchEvent(new Event(themeChange));
    }
}

export function chooseTheme(value: Theme) {
    tabTheme = value;
    document.documentElement.dataset.siteTheme = value;
    try { localStorage.setItem(themeStorageKey, value); } catch { /* Keep the current tab usable. */ }
    window.dispatchEvent(new Event(themeChange));
}

export function useSiteTheme() {
    return useSyncExternalStore(subscribe, currentTheme, serverTheme);
}
