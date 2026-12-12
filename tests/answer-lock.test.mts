import {describe,expect,test} from "bun:test";
import {createAnswerLock,type AnswerStore} from "../src/lib/answer-lock";
import {answerRound,play} from "../src/lib/arcade";
import {frameAnswerRound,frameRound} from "../src/lib/frames";
import {duelRound,openRun,sealRun,type Run} from "../src/lib/higher-lower-session";

/** In-memory stand-in for the two Redis commands the lock uses. */
function memoryStore(){
    const values=new Map<string,string>(), ttls:number[]=[];
    const store:AnswerStore={
        async set(key,value,{nx,ex}){
            ttls.push(ex);
            if(nx&&values.has(key))return null;
            values.set(key,value);
            return "OK";
        },
        async get(key){return values.get(key)??null},
    };
    return {store,values,ttls};
}

describe("answer lock",()=>{
    test("the first answer of a round wins and retries are idempotent",async()=>{
        const {store}=memoryStore();
        const claim=createAnswerLock(store,"test");
        expect(await claim("duel","run:3","left",600)).toBe("left");
        expect(await claim("duel","run:3","right",600)).toBe("left");
        expect(await claim("duel","run:3","left",600)).toBe("left");
        // Other rounds, games and environments are independent.
        expect(await claim("duel","run:4","right",600)).toBe("right");
        expect(await claim("arcade:rank:global","run:3","12",600)).toBe("12");
        expect(await createAnswerLock(store,"preview")("duel","run:3","right",600)).toBe("right");
    });

    test("numeric answers stay strings, TTLs are bounded and a broken store fails closed",async()=>{
        const {store,ttls}=memoryStore();
        const claim=createAnswerLock(store,"test");
        await claim("arcade:rank:global","r","120",0);
        expect(await claim("arcade:rank:global","r","7",99999999)).toBe("120");
        expect(ttls).toEqual([60,172800]);
        const broken=createAnswerLock({set:async()=>null,get:async()=>42},"test");
        await expect(broken("duel","r","left",600)).rejects.toThrow("Answer lock unavailable");
    });

    test("a resumed duel is the same round under a new token",async()=>{
        const run:Run={pair:{anchor:{id:1,placement:5,name:"A",holder:""},challenger:{id:2,placement:9,name:"B",holder:""}},
            seed:"seed",streak:4,expires:10_000,used:[1,2],usedRanks:[5,9]};
        const first=sealRun(run,"secret"), resumed=sealRun(openRun(first,"secret",0)!,"secret");
        expect(resumed).not.toBe(first);
        const round=(token:string)=>duelRound(openRun(token,"secret",0)!);
        expect(round(resumed)).toBe(round(first));
        expect(duelRound({...run,streak:5})).not.toBe(round(first));
        expect(duelRound({...run,seed:"other"})).not.toBe(round(first));

        // The replay this guards against: miss with one token, retry with the resumed one.
        const claim=createAnswerLock(memoryStore().store,"test");
        expect(await claim("duel",round(first),"left",600)).toBe("left");
        expect(await claim("duel",round(resumed),"right",600)).toBe("left");
    });

    test("arcade rounds follow the run and the number of answers",()=>{
        const start=play("verifier","global","key",0)!;
        const round=answerRound("verifier","global","key",0,start.token)!;
        expect(round).toMatch(/:0$/);
        const next=play("verifier","global","key",1,start.token,start.choices![0])!;
        expect(answerRound("verifier","global","key",1,next.token)).toBe(round.replace(/0$/,"1"));
        // Another run, mode, list or a forged token never shares a round.
        expect(answerRound("verifier","global","key",0,play("verifier","global","key",0)!.token)).not.toBe(round);
        expect(answerRound("rank","global","key",0,start.token)).toBeNull();
        expect(answerRound("verifier","challenge","key",0,start.token)).toBeNull();
        expect(answerRound("verifier","global","other key",0,start.token)).toBeNull();
        expect(answerRound("verifier","global","key",0,start.token+"0")).toBeNull();
        expect(answerRound("roulette","global","key",0,start.token)).toBeNull();
    });

    test("daily and GD-le rounds count guesses",()=>{
        for(const mode of ["daily","gdle"] as const){
            const start=play(mode,"global","key",0)!;
            const after=play(mode,"global","key",1,start.token,"3436")!;
            expect(answerRound(mode,"global","key",1,after.token)).toBe(answerRound(mode,"global","key",0,start.token)!.replace(/0$/,"1"));
        }
    });

    test("frames rounds follow the frame and the attempt",()=>{
        const items=[3442,3436].map(id=>({id,source:"https://www.youtube.com/watch?v=gB8slBPlOjc",stages:Array(9).fill("UklGRg")}));
        const start=frameRound("key",0,undefined,undefined,items)!;
        const round=frameAnswerRound("key",start.token,items)!;
        expect(round).toMatch(/:0:0$/);
        const skipped=frameRound("key",1,start.token,"skip",items)!;
        expect(frameAnswerRound("key",skipped.token,items)).toBe(round.replace(/0$/,"1"));
        const swapped=frameRound("key",1,start.token,"broken",items)!;
        expect(frameAnswerRound("key",swapped.token,items)).toBe(round.replace(/0:0$/,"1:0"));
        expect(frameAnswerRound("other key",start.token,items)).toBeNull();
    });
});
