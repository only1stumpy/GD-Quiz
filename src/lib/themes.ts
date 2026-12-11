export const themes = ["lime", "amber", "cobalt", "mint", "wine"] as const;
export type Theme = (typeof themes)[number];
export const defaultTheme: Theme = "lime";
export const themeStorageKey = "gdquiz-theme";

export function isTheme(value: unknown): value is Theme {
    return themes.some((theme) => value === theme);
}

// Runs before first paint; CSS still defaults to lime when storage is unavailable.
export const initThemeScript = `try{var t=localStorage.getItem(${JSON.stringify(themeStorageKey)});if(${JSON.stringify(themes)}.includes(t))document.documentElement.dataset.siteTheme=t}catch{}`;
