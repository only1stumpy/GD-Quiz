import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import { getTranslations } from "next-intl/server";
import { isShareMode, seedPattern } from "@/lib/share-data";
import {pageMetadata, socialMetadata} from "@/i18n/metadata";
import QuizPlay from "./QuizPlay";

export async function generateMetadata({params}: PageProps<"/[locale]/quiz/[mode]/[seed]">) {
  const {locale, mode, seed} = await params;
  if (!isAppLocale(locale)) notFound();
  if (!isShareMode(mode) || !seedPattern.test(seed)) return pageMetadata(locale, "play");
  const t = await getTranslations({locale});
  const title = `${t("results.playThisSeed")} · ${t(`quizPage.${mode}Button`)} | GDQuiz`;
  return { ...socialMetadata(locale, title, t("seo.play.description"), `round-${mode}`, seed, `/quiz/${mode}/${seed}`), robots: {index: false, follow: true} };
}

export default QuizPlay;
