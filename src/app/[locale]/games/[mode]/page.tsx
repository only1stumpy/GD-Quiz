import {notFound} from "next/navigation";
import {isAppLocale} from "@/i18n/locales";
import {pageMetadata} from "@/i18n/metadata";
import {framesEnabled} from "@/lib/frames";
import {modes} from "@/lib/lists";
import Arcade from "./Arcade";

type Props=PageProps<"/[locale]/games/[mode]">;
export async function generateMetadata({params}:Props){
    const {mode,locale}=await params;
    if(!isAppLocale(locale)||!modes.some(x=>x===mode)||(mode==="frames"&&!framesEnabled)) notFound();
    return pageMetadata(locale,mode,"/games/"+mode);
}
export default async function Page({params,searchParams}:Props){
    const {mode}=await params;
    const id=modes.find(x=>x===mode);
    if(!id||(id==="frames"&&!framesEnabled))notFound();
    const {list}=await searchParams;
    if(list!==undefined && list!=="global" && list!=="challenge" && list!=="ill") notFound();
    return <Arcade mode={id} list={list??"global"}/>;
}
