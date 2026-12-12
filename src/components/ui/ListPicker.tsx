"use client";
import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";
import {lists,type ListId} from "@/lib/lists";
const allLists=Object.keys(lists) as ListId[];
export function ListPicker({list,path,ids=allLists}:{list:ListId;path:string;ids?:ListId[]}){
    const t=useTranslations("arcade");
    // A single available list needs no picker, unless the URL points at a list the game lacks.
    if(ids.length<2&&ids.includes(list))return null;
    return <nav className="list-picker" aria-label={t("list")}>
        {ids.map(id=><Link key={id} aria-current={id===list?"page":undefined}
            href={id==="global"?path:path+"?list="+id}>{lists[id]}</Link>)}
    </nav>;
}
