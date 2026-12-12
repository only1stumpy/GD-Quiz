import {gameSharePath} from "./quiz-events";
import type {Board} from "./lists";
const marks=["✓","×","↑","↓","—"];
const colors=["🟩","🟥","🟨","🟨","⬜"];
export function scoreLink(origin:string,path:string,list:string,board:Board,date:string){
    const url=new URL(gameSharePath(path,list),origin);
    const rows=board.guesses?.map(g=>g.cells.map(c=>marks.indexOf(c.mark)).join(""));
    const score=rows?(board.result?.correct?rows.length:"×")+"/8":String(board.score);
    url.hash=new URLSearchParams({score,date,grid:rows?.join(".")??""}).toString();
    return {url:url.href,score,grid:rows?.map(row=>[...row].map(n=>colors[Number(n)]).join("")).join("\n")};
}
export function sharedScore(hash:string){
    const params=new URLSearchParams(hash.slice(1));
    const score=params.get("score"),date=params.get("date")||"",grid=params.get("grid")||"";
    if(!score||!/^(?:[1-8×]\/8|[0-9]{1,3})$/.test(score)||date&&!/^\d{4}-\d\d-\d\d$/.test(date))return null;
    if(grid&&!/^[0-4]{1,6}(?:\.[0-4]{1,6}){0,7}$/.test(grid))return null;
    return {score,date,grid:grid.split(".").map(row=>[...row].map(n=>colors[Number(n)]).join("")).join("\n")};
}
export async function shareResult(api:Pick<Navigator,"share"|"clipboard">,data:{title:string;text:string;url:string},copy:boolean){
    if(!copy&&api.share){
        try{await api.share(data);return "shared"}
        catch(e){if((e as Error)?.name==="AbortError")return "cancelled"}
    }
    try{
        await api.clipboard.writeText(copy?data.url:data.text+"\n"+data.url);
        return "copied";
    }catch{return "manual"}
}
