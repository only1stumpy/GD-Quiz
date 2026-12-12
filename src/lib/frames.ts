import {createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import frames from "./frame-data.json";
import global from "./global-snapshot.json";
import type {Board} from "./lists";

export type Frame = {id:number;source:string;stages:string[]};
type State = {nonce:string;expires:number;attempts:number[];offset:number};
const ids=new Map(global.rows.map(x=>[x.id,x]));
export function usableFrames(input:Frame[]){
    const seen=new Set<number>();
    return input.filter(f=>{
        if(!ids.has(f.id)||seen.has(f.id)||!/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(f.source))return false;
        if(f.stages.length!==9||f.stages.some(data=>!/^UklGR[\w+/=]+$/.test(data)))return false;
        seen.add(f.id);
        return true;
    });
}
const pool=usableFrames(frames);
export const framesEnabled=pool.length>0;

const signer=(key:string,items:Frame[])=>(value:string)=>createHmac("sha256",key).update("frames/1/"+items.map(f=>f.id).join(",")+"/"+value).digest();
function openFrame(sign:(value:string)=>Buffer,token:string):State|null{
    const [body,mac,extra]=token.split(".");
    if(extra!==undefined||!/^[a-f0-9]{64}$/.test(mac)||!timingSafeEqual(sign(body),Buffer.from(mac,"hex")))return null;
    return JSON.parse(Buffer.from(body,"base64url").toString());
}
/** The round a frames token is at: run, frame and attempt. See answerRound in arcade.ts. */
export function frameAnswerRound(key:string,token:string,items=pool){
    const state=items.length&&key?openFrame(signer(key,items),token):null;
    return state?`${state.nonce}:${state.offset}:${state.attempts.length}`:null;
}

// The client sees its guesses and one pre-rendered image. The seed is a server HMAC.
export function frameRound(key:string,now:number,token?:string,answer?:string,items=pool):Board|null{
    if(!items.length||!key||(!token&&answer!==undefined))return null;
    const sign=signer(key,items);
    let state:State;
    if(token){
        const opened=openFrame(sign,token);
        if(!opened||opened.expires<=now)return null;
        state=opened;
    }else state={nonce:randomUUID(),expires:now+86400000,attempts:[],offset:0};
    const start=sign("pick/"+state.nonce).readUInt32BE()%items.length;
    const frame=()=>items[(start+state.offset)%items.length];
    const won=()=>state.attempts.includes(frame().id);
    const finished=()=>won()||state.attempts.length>=8;
    if(answer==="broken"){
        if(++state.offset>=items.length)return null;
        state.attempts=[];
    }else if(answer!==undefined){
        if(finished())return null;
        if(answer==="skip")state.attempts.push(0);
        else{
            const id=Number(answer);
            if(String(id)!==answer||!ids.has(id)||state.attempts.includes(id))return null;
            state.attempts.push(id);
        }
    }
    const body=Buffer.from(JSON.stringify(state)).toString("base64url");
    const target=frame(),done=finished();
    return {token:body+"."+sign(body).toString("hex"),now,expires:state.expires,done,
        score:won()?9-state.attempts.length:0,
        image:"data:image/webp;base64,"+target.stages[done?8:state.attempts.length],
        guesses:state.attempts.map(id=>({id,name:ids.get(id)?.name??"",cells:[{value:null,mark:id===target.id?"✓":id?"×":"—"}]})),
        ...(done?{source:target.source,result:{answer:ids.get(target.id)!.name,correct:won()}}:{})};
}
