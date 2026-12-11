"use client";

import {useSyncExternalStore} from "react";
import {defaultTheme, isTheme, themeStorageKey, type Theme} from "@/lib/themes";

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

export function chooseTheme(value: Theme) {
    document.documentElement.dataset.siteTheme = value;
    try { localStorage.setItem(themeStorageKey, value); } catch { /* Keep the current tab usable. */ }
    window.dispatchEvent(new Event(themeChange));
}

export function useSiteTheme() {
    return useSyncExternalStore(subscribe, currentTheme, serverTheme);
}
