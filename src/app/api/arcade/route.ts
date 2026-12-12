import type {NextRequest} from "next/server";
import {z} from "zod";
import {play,searchRound} from "@/lib/arcade";
import {framesEnabled} from "@/lib/frames";
import {modes} from "@/lib/lists";
import {applyRateLimit,rateLimiters} from "@/lib/ratelimit";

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
    const board=play(mode,list,key,Date.now(),token,answer);
    return board?Response.json(board,{headers:{"Cache-Control":"no-store"}}):fail(410);
}
