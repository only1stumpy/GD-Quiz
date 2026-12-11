import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import { getTranslations } from "next-intl/server";
import {socialMetadata} from "@/i18n/metadata";
import ModeClient from "./ModeClient";

type Props = PageProps<"/[locale]/quiz/[mode]">;

export async function generateMetadata({params}: Props) {
  const {locale, mode} = await params;
  if (!isAppLocale(locale) || (mode !== "custom" && mode !== "friend")) notFound();
  const t = await getTranslations({locale});
  const title = `${t(mode === "custom" ? "mode.titleCustom" : "mode.titleFriend")} | GDQuiz`;
  return { ...socialMetadata(locale, title, t(mode === "custom" ? "seo.play.description" : "quizPage.friendDesc"), `mode-${mode}`, "overview", `/quiz/${mode}`), robots: {index: false, follow: true} };
}

export default async function ModePage({params}: Props) {
  const {mode} = await params;
  if (mode !== "custom" && mode !== "friend") notFound();
  return <ModeClient/>;
}
