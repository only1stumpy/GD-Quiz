import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
const read = async url => (await fetch(url)).json();
const challenge=(await read("https://challengelist.gd/api/v2/demons/listed/?limit=100"))
.filter(x=>!x.hidden).map(x=>({id:x.id,name:x.name,rank:x.position,holder:x.publisher.name,verifier:x.verifier?.name||null,video:x.video||""}));
const ill=(await read("https://api.impossiblelevels.com/api/Levels?listType=ILL"))
.filter(x=>x.visible && x.listType==="ILL" && x.rank>0 && x.rank<=100)
.sort((a,b)=>a.rank-b.rank).map(x=>({id:x.id,name:x.name,rank:x.rank,holder:x.uploader,length:x.levelLength,version:x.versionPublished,video:x.showcaseLink||""}));
for(const list of [challenge,ill]){
    assert(list.length===100 && new Set(list.map(x=>x.id)).size===100);
    assert(list.every((x,i)=>x.rank===i+1 && x.name));
}
const changes=(await read("https://api.demonlist.org/changelog/list?limit=50")).data.changelog
    .filter(x=>x.type==="level_added" && x.level_name && x.new_placement>0)
    .slice(0,3).map(x=>({name:x.level_name,rank:x.new_placement,date:x.date_created.slice(0,10)}));
assert(changes.length===3);
writeFileSync("src/lib/changes.json",JSON.stringify(changes));
writeFileSync("src/lib/other-snapshots.json",JSON.stringify({challenge,ill}));
