import type {Metadata} from "next";
import {getTranslations} from "next-intl/server";
import {defaultLocale, locales, type AppLocale} from "./locales";
import {localizePath} from "./routing";

export const siteOrigin = "https://www.gdquiz.com";

export function localizedAlternates(path: string, supported: readonly AppLocale[] = locales) {
  return Object.fromEntries([
    ...supported.map((locale) => [locale, new URL(localizePath(path, locale), siteOrigin).toString()]),
    ["x-default", new URL(localizePath(path, defaultLocale), siteOrigin).toString()],
  ]);
}

export async function pageMetadata(locale: AppLocale, namespace: string, path?: string, supported?: readonly AppLocale[]): Promise<Metadata> {
  const t = await getTranslations({locale, namespace: `seo.${namespace}`});
  const indexed = path !== undefined && (supported === undefined || supported.includes(locale));
  const canonicalLocale = indexed ? locale : defaultLocale;
  const canonical = path ? new URL(localizePath(path, canonicalLocale), siteOrigin).toString() : undefined;
  const title = t("title");
  const description = t("description");
  return {
    title, description,
    openGraph: {title, description, siteName: "GDQuiz", type: "website", ...(canonical && {url: canonical})},
    twitter: {card: "summary", title, description},
    ...(canonical && {alternates: {canonical, ...(indexed && {languages: localizedAlternates(path, supported)})}}),
    ...(indexed ? {} : {robots: {index: false, follow: true}}),
  };
}
