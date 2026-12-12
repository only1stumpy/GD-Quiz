// Public snapshots for GDQuiz
import {publishSnapshot} from "./publish-snapshot.mjs";
import assert from "node:assert/strict";
async function get(path) {
    const res = await fetch("https://api.demonlist.org/"+path,{signal:AbortSignal.timeout(15000)});
    if (!res.ok) throw Error(path+" "+res.status);
    return (await res.json()).data;
}
const classic = path => get("level/classic/"+path);
const {levels} = await classic("list");
assert(levels.length>=1863 && levels.every((x,i)=>x.placement>(levels[i-1]?.placement??0)) && new Set(levels.map(x=>x.id)).size===levels.length);
const rows = levels.map(({id,name,placement,holder,length,verifier})=>({
    id,name,rank:placement,holder,length,verifier:verifier?.username||null,
    creator:null,version:null,objects:null,added:null,count:null
}));
const retro=[];
const {dates}=await classic("time_machine/date/list");
for(const date of dates.filter((_,i)=>i%12===0).slice(0,16)){
    const top=(await classic("time_machine/get?date="+date)).levels.slice(0,10);
    assert(top.length===10 && top.every((x,i)=>x.placement===i+1));
    retro.push({date:date.slice(0,10),names:top.map(x=>x.name)});
}
for(const row of rows.filter(x=>x.rank<=25||x.rank%55===0||["Bloodbath","Bloodlust","Acu","The Golden"].includes(x.name))){
    const x=await classic("get?id="+row.id);
    assert(x.id===row.id);
    row.creator=x.creator||null;
    row.version=x.game_version||null;
    row.objects=x.objects||null;
    const h=await classic("history/list?level_id="+row.id);
    const added=h.history.filter(a=>a.type==="level_added");
    if(h.history.length<20 && added.length===1) row.added=added[0].new_placement;
    const r=await classic("record/list?level_id="+row.id);
    const winners=new Set(r.records.filter(a=>a.percent===100).map(a=>a.user.id));
    if(r.total_count===r.records.length && winners.size===r.completed_count) row.count=winners.size;
    await new Promise(resolve=>setTimeout(resolve,200));
}
for(const key of ["objects","count","added","verifier"]) console.log(key,rows.filter(x=>x[key]!=null).length);
console.log(rows.length,retro.length);
assert(retro.length===16 && rows.some(x=>x.objects) && rows.some(x=>x.added) && rows.some(x=>x.count!=null));
publishSnapshot("global-snapshot.json",{rows,retro});
