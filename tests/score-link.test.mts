import {test,expect} from "bun:test";
import {scoreLink,sharedScore,shareResult} from "../src/lib/score-link";
test("result fragment shares only marks and score",()=>{
 const {url}=scoreLink("https://preview.example","/ru/games/daily","ill",{done:true,token:"secret",expires:1,now:0,score:8,result:{correct:true,answer:"secret"},guesses:[{id:1,name:"secret",cells:[{value:"secret",mark:"✓"}]}]},"2026-12-12");
 expect(url).not.toContain("secret");
 expect(new URL(url).searchParams.get("list")).toBe("ill");
 expect(sharedScore(new URL(url).hash)).toEqual({score:"1/8",date:"2026-12-12",grid:"🟩"});
 expect(sharedScore("#score=1&grid=spoiler")).toBeNull();
});
test("native share, cancellation and link-only fallback",async()=>{
 const data={title:"Daily",text:"1/8",url:"https://preview.example/ru/games/daily"};
 let sent="",copied="";
 const api={share:async(d?:ShareData)=>{sent=d?.url??""},clipboard:{writeText:async(s:string)=>{copied=s}} as Clipboard};
 expect(await shareResult(api,data,false)).toBe("shared");
 expect(sent).toBe(data.url);
 api.share=async()=>{throw new DOMException("cancel","AbortError")};
 expect(await shareResult(api,data,false)).toBe("cancelled");
 expect(copied).toBe("");
 await shareResult(api,data,true);
 expect(copied).toBe(data.url);
 api.share=async()=>{throw new DOMException("blocked","NotAllowedError")};
 api.clipboard.writeText=async()=>{throw new DOMException("blocked","NotAllowedError")};
 expect(await shareResult(api,data,false)).toBe("manual");
 expect(await shareResult(api,data,true)).toBe("manual");
});
