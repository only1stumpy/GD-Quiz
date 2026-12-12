// Run after refreshing rankings. Only keep actual GD IDs from matching source entries.
import {readFileSync,writeFileSync,renameSync} from "node:fs";
import assert from "node:assert/strict";
const data=file=>JSON.parse(readFileSync("src/lib/"+file+".json","utf8"));
const current={global:data("global-snapshot").rows,...data("other-snapshots")};
async function load(url){
    const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
    assert(response.ok);
    return response.json();
}
const global=(await load("https://api.demonlist.org/level/classic/list")).data.levels;
const ill=(await load("https://api.impossiblelevels.com/api/Levels?listType=ILL")).filter(x=>x.visible&&x.listType==="ILL"&&x.rank>0);
const challenge=[];
for(let after=0;;){
    const page=await load("https://challengelist.gd/api/v2/demons/listed/?limit=100&after="+after);
    if(!page.length)break;
    assert(page.at(-1).position>after);
    after=page.at(-1).position;
    challenge.push(...page.filter(x=>!x.hidden));
}
const ids={};
for(const [list,rows] of Object.entries({global,challenge,ill})){
    const map=new Map(rows.map(x=>[x.id,x]));
    const seen=new Set();
    const out={};
    for(const row of current[list]){
        const match=map.get(row.id);
        if(!match||match.name!==row.name)continue;
        const id=Number(match.ingame_id??match.level_id??match.levelId);
        if(!Number.isSafeInteger(id)||id<=0||id>2147483647||seen.has(id))continue;
        seen.add(id);
        out[row.id]=id;
    }
    console.log(list,seen.size,"unique GD IDs");
    console.log("published",rows.length,"missing IDs",rows.filter(x=>!(x.ingame_id??x.level_id??x.levelId)).length);
    assert(map.size>=current[list].length*.95 && seen.size>=100);
    ids[list]=out;
}
const file="src/lib/roulette-ids.json";
writeFileSync(file+".tmp",JSON.stringify(ids));
renameSync(file+".tmp",file);
