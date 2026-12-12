import {readFileSync,writeFileSync,renameSync} from "node:fs";
import {join} from "node:path";

// Retain the catalog in use at the start of each UTC day. Multiple imports
// on the same day must never replace that first copy.
export function publishSnapshot(name,data,now=Date.now(),dir="src/lib"){
    const file=join(dir,name);
    const json=JSON.stringify(data);
    if(json===readFileSync(file,"utf8"))return;
    const archive=join(dir,"previous-rankings.json");
    const day=Math.floor(now/86400000);
    const read=path=>JSON.parse(readFileSync(path,"utf8"));
    const previous=read(archive).filter(x=>x.day>=day-1);
    if(!previous.some(x=>x.day===day)){
        previous.push({day,global:read(join(dir,"global-snapshot.json")),others:read(join(dir,"other-snapshots.json"))});
    }
    for(const [target,contents] of [[archive,JSON.stringify(previous)],[file,json]]){
        writeFileSync(target+".tmp",contents);
        renameSync(target+".tmp",target);
    }
}
