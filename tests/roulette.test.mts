import globalIds from "../src/lib/roulette-ids.json";
import {expect,test} from "bun:test";
import {play} from "../src/lib/arcade";
import {eventFields} from "../src/lib/round-event";
import {readFileSync,readdirSync} from "node:fs";

for(const list of ["challenge","ill","global"] as const)test("100 manual spins on "+list,()=>{
    const run=(token?:string,action?:string)=>play("roulette",list,"key",1,token,action);
    let b=run()!;
    expect(b.wheel!.poolSize).toBeGreaterThanOrEqual(105);
    if(list==="global")expect(b.wheel!.poolSize).toBe(Object.keys(globalIds.global).length);
    expect(run(b.token,"stop")).toBeNull();
    expect(run(b.token+"x")).toBeNull();
    expect(play("roulette",list,"key",b.expires,b.token)).toBeNull();
    expect(play("roulette",list==="ill"?"global":"ill","key",1,b.token)).toBeNull();
    const ids=new Set<number>();
    for(let i=1;i<=100;i++){
        expect(b.wheel?.current).toBeUndefined();
        expect(run(b.token,"100")).toBeNull();
        const draw=run(b.token,"spin")!;
        const slots=draw.wheel!.sectors;
        expect(slots).toEqual(b.wheel!.sectors);
        expect(new Set(slots.map(x=>x.rank)).size).toBe(6);
        const {name,rank}=draw.wheel!.current!;
        expect(slots).toContainEqual({name,rank});
        expect(run(draw.token)).toEqual(draw);
        expect(run(b.token,"spin")).toEqual(draw);
        const id=draw.wheel!.current!.gdId;
        expect(id).toBeGreaterThan(0);
        ids.add(id);
        for(const action of ["spin",String(i-1),"101","1.5"])expect(run(draw.token,action)).toBeNull();
        const stopped=run(draw.token,"stop")!;
        expect(stopped.done).toBe(true);
        expect(stopped.score).toBe(i-1);
        expect(run(stopped.token,"spin")).toBeNull();
        const percent=i===1?100:i;
        b=run(draw.token,String(percent))!;
        expect(b.wheel?.history.at(-1)).toMatchObject({gdId:id,percent});
        expect(b.score).toBe(i);
        expect(b.done).toBe(i===100);
    }
    expect(ids.size).toBe(100);
    expect(run(b.token,"spin")).toBeNull();
    expect(eventFields({mode:"roulette",name:"game_round",levelCount:100}).name).toBe("game_round_100");
});
test("Daily copy and metadata across locales",()=>{
    for(const file of readdirSync("src/locales")){
        const l=JSON.parse(readFileSync("src/locales/"+file,"utf8"));
        for(const group of [l.games,l.seo]){
            expect(JSON.stringify(group.daily)).not.toMatch(/UTC|00:00/);
            expect(group.roulette.title).not.toBe(group.rank.title);
        }
    }
});
