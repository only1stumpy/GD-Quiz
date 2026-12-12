import type {MetadataRoute} from "next";
import {locales, type AppLocale} from "@/i18n/locales";
import {localizedAlternates, siteOrigin} from "@/i18n/metadata";
import {localizePath} from "@/i18n/routing";

import {activeGames} from "@/lib/game-catalog";
import {framesEnabled} from "@/lib/frames";

const pages = [
  {path: "/", available: locales},
  {path: "/games", available: locales},
  ...activeGames(framesEnabled).map(({href: path}) => ({path, available: locales})),
  {path: "/privacy", available: ["en", "ru"] as const},
] satisfies ReadonlyArray<{path: string; available: readonly AppLocale[]}>;

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.flatMap(({path, available}) => available.map((locale) => ({
    url: new URL(localizePath(path, locale), siteOrigin).toString(),
    alternates: {languages: localizedAlternates(path, available)},
  })));
}
