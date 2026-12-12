import { notFound } from "next/navigation";
import { isAppLocale } from "@/i18n/locales";
import { pageMetadata } from "@/i18n/metadata";
import HigherLowerClient from "./HigherLowerClient";

export async function generateMetadata({params}: PageProps<"/[locale]/higher-lower">) {
    const {locale} = await params;
    if (!isAppLocale(locale)) notFound();
    return pageMetadata(locale, "higher-lower", "/higher-lower");
}

export default async function Page({searchParams}:PageProps<"/[locale]/higher-lower">){
    const {list="global"}=await searchParams;
    if(list!=="global"&&list!=="ill"&&list!=="challenge")notFound();
    return <HigherLowerClient key={list} list={list}/>;
}
