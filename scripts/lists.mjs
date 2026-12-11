import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
const read = async url => (await fetch(url)).json();
const challenge=(await read("https://challengelist.gd/api/v2/demons/listed/?limit=100"))
.filter(x=>!x.hidden).map(x=>({id:x.id,name:x.name,rank:x.position,holder:x.publisher.name,verifier:x.verifier?.name||null}));
const ill=(await read("https://api.impossiblelevels.com/api/Levels?listType=ILL"))
.filter(x=>x.visible && x.listType==="ILL" && x.rank>0 && x.rank<=100)
.sort((a,b)=>a.rank-b.rank).map(x=>({id:x.id,name:x.name,rank:x.rank,holder:x.uploader,length:x.levelLength,version:x.versionPublished}));
for(const list of [challenge,ill]){
    assert(list.length===100 && new Set(list.map(x=>x.id)).size===100);
    assert(list.every((x,i)=>x.rank===i+1 && x.name));
}
writeFileSync("src/lib/other-snapshots.json",JSON.stringify({challenge,ill}));
