import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import HomeClient from "./HomeClient";

export async function generateMetadata({params}: PageProps<"/[locale]">) {
  const {locale} = await params;
  if (!isAppLocale(locale)) notFound();
  return pageMetadata(locale, "home", "/");
}

import {framesEnabled} from "@/lib/frames";
export default function Home(){return <HomeClient framesEnabled={framesEnabled}/>;}
