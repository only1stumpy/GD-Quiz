import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {publishSnapshot} from "./publish-snapshot.mjs";
const path="src/lib/other-snapshots.json";
const previous=JSON.parse(readFileSync(path,"utf8"));
async function read(url){
    const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
    assert(response.ok,String(response.status));
    const rows=await response.json();
    assert(Array.isArray(rows));
    return rows;
}
const challenge=[];
let after=0;
for(;;){
    const page=await read("https://challengelist.gd/api/v2/demons/listed/?limit=100"+(after?"&after="+after:""));
    if(!page.length)break;
    for(const x of page){
        assert(x.position>after);
        after=x.position;
        if(!x.hidden)challenge.push({id:x.id,name:x.name,rank:x.position,holder:x.publisher.name,verifier:x.verifier?.name||null,video:x.video||""});
    }
}
const ill=(await read("https://api.impossiblelevels.com/api/Levels?listType=ILL"))
.filter(x=>x.visible && x.listType==="ILL" && x.rank>0)
.sort((a,b)=>a.rank-b.rank).map(x=>({id:x.id,name:x.name,rank:x.rank,holder:x.uploader?.trim()||"",length:x.levelLength,version:x.versionPublished,video:x.showcaseLink||""}));
for(const [key,list] of Object.entries({challenge,ill})){
    console.log(key,list.length,list.at(-1)?.rank,new Set(list.map(x=>x.id)).size,list.filter(x=>!x.name).length);
    assert(list.length>=previous[key].length && new Set(list.map(x=>x.id)).size===list.length);
    assert(list.every((x,i)=>x.rank>(list[i-1]?.rank??0) && x.name && Number.isSafeInteger(x.id)));
}
publishSnapshot("other-snapshots.json",{challenge,ill});
