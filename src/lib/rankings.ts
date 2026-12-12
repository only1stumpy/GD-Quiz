import raw from "./other-snapshots.json";

// Some distinct ranked entries have the same name and publisher. Never reveal rank to distinguish them.
const identity=(row:{name:string;holder:string})=>JSON.stringify([row.name,row.holder]);
const counts=new Map<string,number>();
for(const row of raw.ill)counts.set(identity(row),(counts.get(identity(row))??0)+1);
const ill=raw.ill.map(row=>counts.get(identity(row))!>1?{...row,name:row.name+" · ID "+row.id}:row);
export default {challenge:raw.challenge,ill};
