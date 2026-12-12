const maxAge = 60_000;
const storagePrefix = "gdquiz:locale-switch:";
const fallback = new Map<string, string>();

function currentLocation() {
    return location.pathname + location.search;
}

export function saveLocaleHandoff<T>(kind: string, href: string, data: T) {
    const target = new URL(href, location.origin);
    const raw = JSON.stringify({target: target.pathname + target.search, at: Date.now(), data});
    const key = storagePrefix + kind;
    fallback.set(key, raw);
    try {
        sessionStorage.setItem(key, raw);
    } catch {
        // The in-memory copy is enough for a soft navigation.
    }
}

export function takeLocaleHandoff<T>(kind: string): T | undefined {
    const key = storagePrefix + kind;
    let raw = fallback.get(key);
    try {
        raw ??= sessionStorage.getItem(key) ?? undefined;
    } catch {
        // Storage can be disabled.
    }
    if (!raw) return;
    try {
        const {target, at, data} = JSON.parse(raw);
        if (Date.now() - at <= maxAge && target !== currentLocation()) return;
        fallback.delete(key);
        try { sessionStorage.removeItem(key); } catch { /* Storage disabled */ }
        if (target === currentLocation() && Date.now() - at <= maxAge) return data as T;
    } catch {
        fallback.delete(key);
    }
}

export const beforeLocaleSwitch = "gdquiz:before-locale-switch";
