import global from "../src/lib/global-snapshot.json";
import others from "../src/lib/other-snapshots.json";
import {judgeDuel,pickDemon} from "../src/lib/higher-lower-rules";
import {isFeaturedDuelDemon} from "../src/lib/duel-featured-demons";
import {expect,test} from "bun:test";
import {framesEnabled} from "../src/lib/frames";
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
 expect(clues({...row,version:" "},{...row,version:""})[3]).toEqual({value:null,mark:"—"});
 expect(clues({...row,version:"2.1"},{...row,version:""})[3].mark).toBe("—");
 expect(clues(row,{...row,rank:5,length:5}).map(x=>x.mark)).toEqual(["↑","—","—","—","↓","—"]);
 expect(normalize(" Á-c_u ")).toBe("acu");
 expect(tolerance(100,0)).toBe(15);
 expect(tolerance(100,30)).toBe(0);
});
test("real list weighting and Bloodlust vs Bloodbath",()=>{
 const pool=global.rows.map(x=>({...x,placement:x.rank}));
 const left=pool.find(x=>x.name==="Bloodlust")!,right=pool.find(x=>x.name==="Bloodbath")!;
 expect(judgeDuel({left,right},"left").correct).toBe(true);
 expect(judgeDuel({left:right,right:left},"right").correct).toBe(true);
 let featured=0;
 for(let i=0;i<2000;i++)if(isFeaturedDuelDemon(pickDemon(pool,String(i),0,[],[])!))featured++;
 expect(featured).toBeGreaterThan(1100);
 expect(featured).toBeLessThan(1500);
});
import {alternatePool} from "../src/lib/alternate-pool";
import {quizReplayPath} from "../src/lib/lists";
test("alternate classic snapshots carry the list through replay",()=>{
 expect(quizReplayPath()).toBe("/quiz");
 for(const list of ["challenge","ill"] as const){
    const all=alternatePool(list);
    expect(all.length).toBeGreaterThan(list==="ill"?2000:400);
    expect(play("roulette",list,"key",0)!.max).toBe(all.at(-1)!.placement);
    for(const x of all){
        expect(x.payload.list).toBe(list);
        expect(quizReplayPath(x.payload.list)).toBe("/quiz?list="+list);
        expect(x.payload.placement).toBe(x.placement);
    }
 }
});
test("roulette feedback identifies the previous round",()=>{
 const b=play("roulette","challenge","key",0)!;
 const rank=others.challenge.find(x=>x.name===b.question)!.rank;
 const next=play("roulette","challenge","key",1,b.token,String(rank))!;
 expect(next.result?.question).toBe(b.question);
 expect(next.question).not.toBe(b.question);
});
test("exact hit, inclusive tolerance and loss",()=>{
 const b=play("roulette","challenge","key",0)!;
 const rank=others.challenge.find(x=>x.name===b.question)!.rank;
 const limit=b.tolerance!;
 for(const diff of [0,limit,limit+1]){
    const value=rank>b.max!/2?rank-diff:rank+diff;
    const next=play("roulette","challenge","key",1,b.token,String(value))!;
    expect(next.done).toBe(diff>limit);
    expect(next.result?.delta).toBe(diff);
    expect(next).toEqual(play("roulette","challenge","key",1,b.token,String(value))!);
 }
});
test("50 distinct roulette draws, stable on retry and capped at the last hit",()=>{
 const ranks=new Map(others.challenge.map(x=>[x.name,x.rank]));
 const seen=new Set<string>();
 let b=play("roulette","challenge","key",0)!;
 for(let i=0;i<50;i++){
   expect(b.done).toBe(false);
   seen.add(b.question!);
   const next=()=>play("roulette","challenge","key",1,b.token,String(ranks.get(b.question!)))!;
   const hit=next();
   expect(hit).toEqual(next());
   b=hit;
 }
 expect(seen.size).toBe(50);
 expect(b.done).toBe(true);
 expect(b.score).toBe(50);
 expect(play("roulette","challenge","key",2,b.token,"1")).toBeNull();
});
test("supported pools and bounds",()=>{
 for(const mode of modes)for(const list of ["global","ill","challenge"] as const){
   const run=play(mode,list,"key",0);
   expect(!!run).toBe(available(mode,list)&&(mode!=="frames"||framesEnabled));
   if(mode==="roulette" && run){
     for(const guess of [0,run.max!+1]) expect(play(mode,list,"key",0,run.token,String(guess))).toBeNull();
     for(const guess of [1,run.max!]) expect(play(mode,list,"key",0,run.token,String(guess))?.result).toBeDefined();
   }
 }
});
