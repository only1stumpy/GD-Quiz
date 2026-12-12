import { getTranslations } from "next-intl/server";
import { socialMetadata } from "@/i18n/metadata";
import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {framesEnabled} from "@/lib/frames";
import HomeClient from "../../HomeClient";
import {isTheme} from "@/lib/themes";

export async function generateMetadata({params}: PageProps<"/[locale]/palette/[palette]">) {
    const {locale, palette} = await params;
    if (!isAppLocale(locale) || !isTheme(palette)) notFound();
    const t = await getTranslations({locale, namespace: "seo.home"});
    return { ...socialMetadata(locale, t("title"), t("description"), "palette", palette, `/palette/${palette}`), robots: {index: false, follow: false} };
}

export default async function PalettePreview({params}: PageProps<"/[locale]/palette/[palette]">) {
    const {locale, palette} = await params;
    const enabled = process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";
    if (!enabled || !isAppLocale(locale) || !isTheme(palette)) notFound();
    return <div data-home-palette={palette}><HomeClient framesEnabled={framesEnabled}/></div>;
}
