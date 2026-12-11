import {expect,test} from "bun:test";
import {play,clues,normalize,tolerance} from "../src/lib/arcade";
import {modes,available} from "../src/lib/lists";
test("UTC rollover and authenticated replay",()=>{
 const a=play("daily","global","key",1)!;
 const b=play("daily","global","key",86399999)!;
 const answer=(token:string)=>play("daily","global","key",86399999,token,"3442");
 expect(answer(a.token)?.guesses).toEqual(answer(b.token)?.guesses);
 expect(answer(a.token+"0")).toBeNull();
 expect(play("daily","global","key",86400000,a.token)).toBeNull();
 expect(answer(answer(a.token)!.token)).toBeNull();
});
test("missing values, rank direction and normalization",()=>{
 const row={id:1,name:"A",holder:"",rank:10,length:10};
 expect(clues(row,{...row,rank:5,length:5}).map(x=>x.mark)).toEqual(["↑","—","—","—","↓","—"]);
 expect(normalize(" Á-c_u ")).toBe("acu");
 expect(tolerance(100,0)).toBe(15);
 expect(tolerance(100,30)).toBe(0);
});
test("supported pools and bounds",()=>{
 for(const mode of modes)for(const list of ["global","ill","challenge"] as const){
   const run=play(mode,list,"key",0);
   expect(!!run).toBe(available(mode,list));
   if(mode==="roulette" && run){
     for(const guess of [0,run.max!+1]) expect(play(mode,list,"key",0,run.token,String(guess))).toBeNull();
     for(const guess of [1,run.max!]) expect(play(mode,list,"key",0,run.token,String(guess))?.result).toBeDefined();
   }
 }
});
