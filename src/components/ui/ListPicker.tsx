"use client";
import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";
import {lists,type ListId} from "@/lib/lists";
export function ListPicker({list,path}:{list:ListId;path:string}){
    const t=useTranslations("arcade");
    return <nav className="list-picker" aria-label={t("list")}>
        {Object.entries(lists).map(([id,label])=><Link key={id} aria-current={id===list?"page":undefined}
            href={id==="global"?path:path+"?list="+id}>{label}</Link>)}
    </nav>;
}
