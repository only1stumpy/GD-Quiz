import type {NextRequest} from "next/server";
import {z} from "zod";
import {answerRound,play,searchRound} from "@/lib/arcade";
import {framesEnabled} from "@/lib/frames";
import {modes} from "@/lib/lists";
import {applyRateLimit,rateLimiters,redis} from "@/lib/ratelimit";
import {createAnswerLock} from "@/lib/answer-lock";

const claimAnswer=createAnswerLock(redis);

const schema=z.strictObject({mode:z.enum(modes),list:z.enum(["global","challenge","ill"]),
    token:z.string().min(1).max(6000).optional(),answer:z.string().min(1).max(128).optional(),query:z.string().max(80).optional()});
export async function POST(req:NextRequest){
    const fail=(status:number)=>new Response(null,{status});
    if(req.headers.get("origin")!==req.nextUrl.origin)return fail(403);
    if(req.headers.get("content-type")!=="application/json" || Number(req.headers.get("content-length")??Infinity)>8192)return fail(400);
    const parsed=schema.safeParse(await req.json().catch(()=>null));
    if(!parsed.success)return fail(400);
    const {list,mode,token,answer,query}=parsed.data;
    if(mode==="frames"&&!framesEnabled)return fail(503);
    const limited=await applyRateLimit(req,rateLimiters.arcade,true);
    if(limited)return limited;
    const key=process.env.CSRF_SECRET;
    if(!key)return fail(503);
    if(query!==undefined)return Response.json(searchRound(list,query,mode,key,Date.now(),token));
    const now=Date.now();
    let board=play(mode,list,key,now,token,answer);
    if(!board)return fail(410);
    // Roulette progress is self-reported, so only judged games are locked.
    const round=token&&answer!==undefined?answerRound(mode,list,key,now,token):null;
    if(round&&answer!==undefined){
        let first:string;
        try{first=await claimAnswer("arcade:"+mode+":"+list,round,answer,(board.expires-now)/1000)}
        catch{return fail(503)}
        if(first!==answer)board=play(mode,list,key,now,token,first);
        if(!board)return fail(410);
    }
    return Response.json(board,{headers:{"Cache-Control":"no-store"}});
}
