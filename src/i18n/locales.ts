export const locales = ["en", "ru", "es", "pt", "pl", "de", "tr", "id"] as const;
export type AppLocale = (typeof locales)[number];
export const defaultLocale: AppLocale = "en";
export const localeNames: Record<AppLocale, string> = {
  en: "English", ru: "Русский", es: "Español", pt: "Português",
  pl: "Polski", de: "Deutsch", tr: "Türkçe", id: "Bahasa Indonesia",
};
export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === "string" && locales.some((locale) => locale === value);
}
