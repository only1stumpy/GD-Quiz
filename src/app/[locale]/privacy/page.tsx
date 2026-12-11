import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import PrivacyPolicy from "./PrivacyPolicy";

export async function generateMetadata({params}: PageProps<"/[locale]/privacy">) {
  const {locale} = await params;
  if (!isAppLocale(locale)) notFound();
  return pageMetadata(locale, "privacy", "/privacy", ["en", "ru"]);
}

export default async function PrivacyPage({params}: PageProps<"/[locale]/privacy">) {
  const {locale} = await params;
  return <PrivacyPolicy language={locale === "ru" ? "ru" : "en"}/>;
}
