import type {MetadataRoute} from "next";
import {locales, type AppLocale} from "@/i18n/locales";
import {localizedAlternates, siteOrigin} from "@/i18n/metadata";
import {localizePath} from "@/i18n/routing";

import {gameCatalog} from "@/lib/game-catalog";

const pages = [
  {path: "/", available: locales},
  ...gameCatalog.map(({href: path}) => ({path, available: locales})),
  {path: "/privacy", available: ["en", "ru"] as const},
] satisfies ReadonlyArray<{path: string; available: readonly AppLocale[]}>;

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.flatMap(({path, available}) => available.map((locale) => ({
    url: new URL(localizePath(path, locale), siteOrigin).toString(),
    alternates: {languages: localizedAlternates(path, available)},
  })));
}
