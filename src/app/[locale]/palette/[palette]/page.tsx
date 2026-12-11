import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import HomeClient from "../../HomeClient";
import "./palettes.css";

export const metadata: Metadata = {robots: {index: false, follow: false}};

export default async function PalettePreview({params}: PageProps<"/[locale]/palette/[palette]">) {
    const {locale, palette} = await params;
    const enabled = process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";
    if (!enabled || !isAppLocale(locale) || (palette !== "lime" && palette !== "amber")) notFound();
    return <div data-home-palette={palette}><HomeClient /></div>;
}
