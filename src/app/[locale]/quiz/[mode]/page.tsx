import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import ModeClient from "./ModeClient";

type Props = PageProps<"/[locale]/quiz/[mode]">;

export async function generateMetadata({params}: Props) {
  const {locale} = await params;
  if (!isAppLocale(locale)) notFound();
  return pageMetadata(locale, "play");
}

export default async function ModePage({params}: Props) {
  const {mode} = await params;
  if (mode !== "custom" && mode !== "friend") notFound();
  return <ModeClient/>;
}
