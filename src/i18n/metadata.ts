import type {Metadata} from "next";
import {getTranslations} from "next-intl/server";
import {defaultLocale, locales, type AppLocale} from "./locales";
import {quizSubtitle} from "./og-copy";
import {localizePath} from "./routing";

export const siteOrigin = "https://www.gdquiz.com";

// Keep preview bots on the same deployment. Never derive metadata URLs from an arbitrary Host header.
const socialOrigin = process.env.VERCEL_ENV === "preview" && (process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL)
  ? `https://${process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL}` : siteOrigin;

export function socialMetadata(locale: AppLocale, title: string, description: string, kind: string, id = "overview", path?: string): Metadata {
  const image = new URL(`/og/${locale}/${kind}/${encodeURIComponent(id)}/v3.png`, socialOrigin).href;
  const url = path && new URL(localizePath(path, locale), socialOrigin).href;
  return {
    title, description,
    openGraph: {title, description, siteName: "GDQuiz", type: "website", ...(url && {url}),
      images: [{url: image, width: 1200, height: 630, type: "image/png", alt: title}]},
    twitter: {card: "summary_large_image", title, description, images: [{url: image, alt: title}]},
  };
}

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
    ...socialMetadata(
      locale, namespace === "home" ? "GDQuiz" : title,
      namespace === "home" ? quizSubtitle[locale] : description, namespace, "overview", path,
    ),
    title, description,
    ...(canonical && {alternates: {canonical, ...(indexed && {languages: localizedAlternates(path, supported)})}}),
    ...(indexed && process.env.VERCEL_ENV!=="preview" ? {} : {robots: {index: false, follow: true}}),
  };
}
