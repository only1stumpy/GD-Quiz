import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import QuizPlay from "./QuizPlay";

export async function generateMetadata({params}: PageProps<"/[locale]/quiz/[mode]/[seed]">) {
  const {locale} = await params;
  if (!isAppLocale(locale)) notFound();
  return pageMetadata(locale, "play");
}

export default QuizPlay;
