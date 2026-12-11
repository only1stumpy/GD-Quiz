import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import QuizResult from "./QuizResult";

export async function generateMetadata({params}: PageProps<"/[locale]/quiz/[mode]/[seed]/result">) {
  const {locale} = await params;
  if (!isAppLocale(locale)) notFound();
  return pageMetadata(locale, "result");
}

export default QuizResult;
