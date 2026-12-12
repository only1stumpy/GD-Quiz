import {expect,test} from "bun:test";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import global from "../src/lib/global-snapshot.json";
import others from "../src/lib/rankings";
import {catalogAt,play,snapshot,search} from "../src/lib/arcade";
import {publishSnapshot} from "../scripts/publish-snapshot.mjs";

test("two imports preserve the first UTC snapshot and one midnight of overlap",()=>{
 const dir=mkdtempSync(join(tmpdir(),"gd-snapshot-"));
 try{
    const read=()=>JSON.parse(readFileSync(join(dir,"previous-rankings.json"),"utf8"));
    for(const path of ["previous-rankings.json","global-snapshot.json","other-snapshots.json"])writeFileSync(join(dir,path),"[]");
    publishSnapshot("global-snapshot.json",[1],1,dir);
    publishSnapshot("other-snapshots.json",[2],86399999,dir);
    expect(read()).toEqual([{day:0,global:[],others:[]}]);
    publishSnapshot("global-snapshot.json",[3],86400000,dir);
    expect(read()[1]).toEqual({day:1,global:[1],others:[2]});
    publishSnapshot("global-snapshot.json",[4],172800000,dir);
    expect(read().map((x:{day:number})=>x.day)).toEqual([1,2]);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test("duplicate names in another ranking do not change a unique challenge label",()=>{
 const challenge={...others.challenge[0],name:"Same"};
 const ill=others.ill.slice(0,2).map((x,i)=>({...x,name:"Same",holder:"Player"+i}));
 const edition=snapshot(global,{challenge:[challenge],ill});
 expect(edition.label(challenge)).toBe("Same");
 expect(ill.map(row=>edition.label(row))).toEqual(["Same · Player0","Same · Player1"]);
});
test("same Daily and search for returning and new players during a rank change",()=>{
 const old=snapshot(global,{...others,challenge:[{...others.challenge[0],name:"Archived Level",rank:333}]});
 const history=new Map([[0,old]]);
 const start=(now:number)=>play("daily","challenge","key",now,undefined,undefined,history)!;
 const a=start(1),b=start(86399999);
 for(const run of [a,b]){
    const answer=play("daily","challenge","key",86399999,run.token,String(others.challenge[0].id),history)!;
    expect(answer.result?.answer).toBe("Archived Level");
    expect(answer.guesses?.[0].cells[0].value).toBe(333);
 }
 expect(search("challenge","Archived Level",catalogAt(1,history))).toHaveLength(1);
 expect(play("daily","challenge","key",86400000,a.token,undefined,history)).toBeNull();
 const roulette=play("roulette","challenge","key",86399999,undefined,undefined,history)!;
 expect(play("roulette","challenge","key",86400001,roulette.token,"333",history)?.score).toBe(1);
 expect(catalogAt(86400000,history).version).not.toBe(old.version);
});
