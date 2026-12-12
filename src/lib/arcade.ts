import {createHash,createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import {rouletteRound} from "./roulette";
import {frameAnswerRound,frameRound} from "./frames";
import global from "./global-snapshot.json";
import others,{rankNames} from "./rankings";
import archive from "./previous-rankings.json";
import {available,columns,type Board,type ListId,type Mode} from "./lists";

type Level = {id:number;name:string;rank:number;holder:string;creator?:string|null;verifier?:string|null;
    length?:number|null;objects?:number|null;version?:string|number|null;count?:number|null;added?:number|null};
export function snapshot(globalData:typeof global, otherData:typeof others){
    const global=globalData,others=otherData;
    const catalogs:Record<ListId,Level[]>={global:global.rows,...others};
    const duplicates=new WeakSet<Level>();
    for(const catalog of Object.values(catalogs)){
        const seen=new Map<string,Level>();
        for(const row of catalog){
            const first=seen.get(row.name);
            if(first){duplicates.add(first);duplicates.add(row)}
            else seen.set(row.name,row);
        }
    }
    const label=(x:Level)=>duplicates.has(x)&&x.holder?x.name+" · "+x.holder:x.name;
    const version=createHash("sha256").update(JSON.stringify([global,others])).digest("hex");
    return {catalogs,label,version,retro:global.retro};
}
const current=snapshot(global,others);
type Archive={day:number;global:typeof global;others:typeof others};
const previous=new Map((archive as Archive[]).map(x=>[x.day,snapshot(x.global,rankNames(x.others))]));
export function catalogAt(now:number,history=previous){
    return history.get(Math.floor(now/86400000))??current;
}
export const normalize=(s:string)=>s.normalize("NFKD").toLowerCase().replace(/[\p{M}\s_-]/gu,"");
export function search(list:ListId, query:string,edition=current){
    const q=normalize(query);
    if(!q) return [];
    return edition.catalogs[list].filter(x=>normalize(x.name).includes(q))
        .sort((a,b)=>Number(normalize(b.name)===q)-Number(normalize(a.name)===q))
        .slice(0,10).map(({id,name,holder})=>({id,name,holder}));
}
export function clues(row:Level,target:Level){
    const clean=(v:Level[typeof columns[number]])=>typeof v==="string"?v.trim()||null:v??null;
    return columns.map(key=>{
        const value=clean(row[key]), other=clean(target[key]);
        let mark="—";
        if(value!=null && other!=null){
            if(String(value).toLowerCase()===String(other).toLowerCase()) mark="✓";
            else if(typeof value==="number" && typeof other==="number" && key!=="version")
                mark=(value<other)!==(key==="rank")?"↑":"↓";
            else mark="×";
        }
        return {value,mark};
    });
}
export const tolerance=(max:number,score:number)=>Math.max(0,Math.floor(max*.15*Math.pow(.72,score)));
export const day=(now:number)=>Math.floor(now/86400000);
type State={mode:Mode;list:ListId;nonce:string;expires:number;answers:string[]};
const signed=(key:string,value:string)=>createHmac("sha256",key).update("arcade:v1:"+value).digest();
function encode(state:State,key:string,version:string){
    const body=Buffer.from(JSON.stringify(state)).toString("base64url");
    return body+"."+signed(key,version+body).toString("hex");
}
function decode(token:string,key:string,version:string){
    const [body,mac,extra]=token.split(".");
    if(extra!==undefined || !/^[a-f0-9]{64}$/.test(mac) || !timingSafeEqual(signed(key,version+body),Buffer.from(mac,"hex"))) return null;
    return JSON.parse(Buffer.from(body,"base64url").toString()) as State;
}
function shuffle<T>(values:T[],seed:string,limit=values.length){
    const copy=[...values];
    const start=Math.max(0,copy.length-limit);
    for(let i=copy.length-1;i>=start&&i>0;i--){
        const j=signed(seed,String(i)).readUInt32BE()%(i+1);
        [copy[i],copy[j]]=[copy[j],copy[i]];
    }
    return start?copy.slice(start):copy;
}
export function searchRound(list:ListId,query:string,mode:Mode,key:string,now:number,token?:string){
    if(mode==="frames")return search(list,query);
    const today=catalogAt(now);
    if(token&&mode==="gdle"&&!decode(token,key,today.version)){
        const prior=catalogAt(now-86400000);
        if(decode(token,key,prior.version))return search(list,query,prior);
    }
    return search(list,query,today);
}
/**
 * Names the round a token is at: its run and how many answers it already holds. Used to
 * lock answers per round rather than per token string. Roulette is self-reported and has none.
 */
export function answerRound(mode:Mode,list:ListId,key:string,now:number,token:string,historyByDay=previous):string|null{
    if(mode==="roulette")return null;
    if(mode==="frames")return frameAnswerRound(key,token);
    const state=decode(token,key,catalogAt(now,historyByDay).version)
        ??(mode==="daily"?null:decode(token,key,catalogAt(now-86400000,historyByDay).version));
    return state&&state.mode===mode&&state.list===list?`${state.nonce}:${state.answers.length}`:null;
}
export function play(mode:Mode,list:ListId,key:string,now:number,token?:string,answer?:string,historyByDay=previous):Board|null{
    if(!key || !available(mode,list)) return null;
    if(mode==="roulette")return rouletteRound(list,key,now,token,answer);
    if(mode==="frames")return frameRound(key,now,token,answer);
    const daily=mode==="daily", guessing=daily||mode==="gdle";
    let edition=catalogAt(now,historyByDay);
    let state:State|null=token?decode(token,key,edition.version):{mode,list,nonce:(guessing?"":"p")+randomUUID(),expires:daily?(day(now)+1)*86400000:now+86400000,answers:[]};
    if(token&&!state&&!daily){
        edition=catalogAt(now-86400000,historyByDay);
        state=decode(token,key,edition.version);
    }
    const {catalogs,label,retro}=edition;
    if(!state || state.expires<=now || mode!==state.mode || list!==state.list || (!token && answer!==undefined)) return null;
    const seed=signed(key,[mode,list,daily?day(now):state.nonce].join("/")).toString("hex");
    const rows=catalogs[list], history=state.answers;
    const base={now,expires:state.expires};
    if(guessing){
        const pool=list==="global"?rows.filter(x=>x.objects!=null):rows;
        const target=pool[parseInt(seed.slice(0,8),16)%pool.length];
        const won=()=>history.includes(String(target.id));
        if(answer!==undefined){
            if(won()||history.length>=8||history.includes(answer)||!rows.some(x=>String(x.id)===answer))return null;
            history.push(answer);
        }
        const done=won()||history.length>=8;
        return {...base,token:encode(state,key,edition.version),done,score:won()?9-history.length:0,
            guesses:history.map(id=>{
                const x=rows.find(r=>String(r.id)===id)!;
                const clueRow=(r:Level)=>list==="global"?r:{...r,creator:r.holder||null};
                return {id:x.id,name:label(x),cells:clues(clueRow(x),clueRow(target))};
            }),result:done?{answer:label(target),correct:won()}:undefined};
    }
    const field=mode==="verifier"?"verifier":mode==="placement"?"added":mode==="completions"?"count":"rank";
    const pool=rows.filter(x=>x[field]!=null);
    const max=rows[rows.length-1].rank;
    const size=Math.min(50,mode==="retro"?retro.length:pool.length);
    // Only the final 50 draws and three distractors are used. Legacy UUID
    // sessions retain their original full shuffle until they expire.
    const partial=state.nonce.startsWith("p");
    const order=shuffle(Array.from({length:mode==="retro"?size:pool.length},(_,i)=>i),seed,partial?size:undefined);
    function round(i:number){
        const index=order[i], row=pool[index], salt=seed+"-"+i;
        if(mode==="retro"){
            const {names,date}=retro[index];
            const rank=signed(seed,String(i+10000))[0]%10;
            return {question:date+" · #"+(rank+1),solution:names[rank],choices:shuffle(names,salt)};
        }
        const solution=String(row[field]);
        if(mode==="rank") return {question:label(row),solution,choices:undefined};
        const alternatives=[...new Set(pool.map(x=>String(x[field])))].filter(x=>x!==solution);
        return {question:label(row),solution,choices:shuffle([solution,...shuffle(alternatives,salt,partial?3:undefined).slice(0,3)],salt+"a")};
    }
    // Only the last answer can be wrong. Earlier transitions were already authenticated.
    function check(i:number,value:string){
        const {solution,choices,question}=round(i);
        if(choices) return choices.includes(value)?{question,answer:solution,correct:value===solution}:null;
        if(!/^[1-9]\d*$/.test(value)||Number(value)>max)return null;
        const delta=Math.abs(Number(value)-Number(solution));
        return {question,answer:solution,correct:delta<=tolerance(max,i),delta};
    }
    let result=history.length?check(history.length-1,history[history.length-1]):undefined;
    if(answer!==undefined){
        if(history.length>=size||result?.correct===false)return null;
        result=check(history.length,answer);
        if(!result)return null;
        history.push(answer);
    }
    const done=history.length>=size||result?.correct===false;
    const score=history.length-Number(result?.correct===false);
    const {question,choices}=round(done?history.length-1:history.length);
    return {...base,token:encode(state,key,edition.version),question,choices,score,done,result:result??undefined,
        ...(mode==="rank"?{max,tolerance:tolerance(max,score)}:{})};
}
