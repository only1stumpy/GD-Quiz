import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import {GameCatalog} from "@/components/ui/GameCatalog";
import {framesEnabled} from "@/lib/frames";
import "./catalog.css";

export async function generateMetadata({params}:PageProps<"/[locale]/games">){
    const {locale}=await params;
    if(!isAppLocale(locale))notFound();
    return pageMetadata(locale,"catalog","/games");
}

export default function Games(){
    return <GameCatalog framesEnabled={framesEnabled}/>;
}
