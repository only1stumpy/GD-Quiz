import {createHash,createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import global from "./global-snapshot.json";
import other from "./rankings";
import ids from "./roulette-ids.json";
import type {Board,ListId,SpinLevel,Wheel} from "./lists";

const catalogs={global:global.rows,...other};
function makeList(list:ListId){
    const indexed:Record<string,number>=ids[list];
    const rows:SpinLevel[]=[];
    const seen=new Set<number>();
    for(const {name,id,rank,holder} of catalogs[list]){
        const gdId=indexed[id];
        if(!Number.isSafeInteger(gdId)||gdId<=0||seen.has(gdId))continue;
        seen.add(gdId);
        rows.push({gdId,name,holder,rank});
    }
    return {rows,version:createHash("sha256").update(JSON.stringify(rows.map(x=>x.gdId).sort((a,b)=>a-b))).digest("hex")};
}
// After 99 clears the final spin still needs six distinct candidates.
const sectorCount=6;
const minimumPool=99+sectorCount;
const decks={global:makeList("global"),challenge:makeList("challenge"),ill:makeList("ill")};
type State={nonce:string;expires:number;phase:Wheel["phase"];scores:number[]};
export function rouletteRound(list:ListId,key:string,now:number,token?:string,answer?:string):Board|null{
    const {rows,version}=decks[list];
    if(!key||rows.length<minimumPool||(!token&&answer!==undefined))return null;
    const mac=(s:string)=>createHmac("sha256",key).update("gdq-spin/v1/"+list+"/"+version+"/"+s).digest();
    let state:State;
    if(token){
        const [body,sig,extra]=token.split(".");
        if(extra!==undefined||!/^[\da-f]{64}$/.test(sig)||!timingSafeEqual(mac("state/"+body),Buffer.from(sig,"hex")))return null;
        state=JSON.parse(Buffer.from(body,"base64url").toString());
        if(state.expires<=now)return null;
    }else state={nonce:randomUUID(),expires:now+365*86400000,phase:"ready",scores:[]};

    const scores=state.scores;
    if(answer!==undefined){
        if(state.phase==="done")return null;
        if(answer==="stop"&&state.phase!=="ready")state.phase="done";
        else if(answer==="spin"&&(state.phase==="ready"||state.phase==="cleared"))state.phase="playing";
        else if(state.phase==="playing"&&/^(?:[1-9]\d?|100)$/.test(answer)&&Number(answer)>=scores.length+1){
            scores.push(Number(answer));
            state.phase=scores.length===100?"done":"cleared";
        }else return null;
    }
    // A random subset is fixed for this run. Its secret draw order is stable
    // across retries and rank changes, and no future GD ID goes to the browser.
    const random=(part:string,n:number)=>mac("draw/"+state.nonce+"/"+part).readUInt32BE()%n;
    const poolSize=list==="global"?rows.length:Math.max(minimumPool,100+random("size",rows.length-99));
    const pool=rows.slice().sort((a,b)=>a.gdId-b.gdId);
    // Shuffle just enough to select the subset; consume eight words per digest.
    for(let i=pool.length-1;i>=poolSize;){
        const block=mac("pool/"+state.nonce+"/"+i);
        for(let j=0;j<8&&i>=poolSize;j++,i--){
            const k=block.readUInt32BE(j*4)%(i+1);
            [pool[i],pool[k]]=[pool[k],pool[i]];
        }
    }
    const score=scores.length;
    for(let i=0;i<Math.min(100,score+1);i++){
        const j=i+random(String(i),poolSize-i);
        [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    // Present the same candidates before and after spinning. Only the
    // selected level leaves the pool when the player clears the target.
    const sectors:Wheel["sectors"]=[];
    if(state.phase!=="done"){
        const count=sectorCount;
        for(let i=0;i<count;i++){
            const offset=score+i;
            const j=i===0?offset:offset+random("sector/"+score+"/"+i,poolSize-offset);
            [pool[offset],pool[j]]=[pool[j],pool[offset]];
            const {name,rank}=pool[offset];
            sectors.push({name,rank});
        }
        const slot=random("slot/"+score,count);
        [sectors[0],sectors[slot]]=[sectors[slot],sectors[0]];
    }
    const body=Buffer.from(JSON.stringify(state)).toString("base64url");
    return {token:body+"."+mac("state/"+body).toString("hex"),now,expires:state.expires,
        done:state.phase==="done",score,wheel:{sectors,phase:state.phase,poolSize,
            current:state.phase==="playing"?pool[score]:undefined,
            history:scores.map((percent,i)=>({gdId:pool[i].gdId,name:pool[i].name,percent}))}};
}
