import {defineRouting} from "next-intl/routing";
import {defaultLocale, locales, type AppLocale} from "./locales";

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
  localeDetection: false,
  localeCookie: false,
  alternateLinks: false,
});

export function localizePath(path: string, locale: AppLocale) {
  return locale === defaultLocale ? path : `/${locale}${path === "/" ? "" : path}`;
}
