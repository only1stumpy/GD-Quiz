import {expect,test} from "bun:test";
import {eventFields,roundEventName} from "../src/lib/round-event";
import {gameSharePath} from "../src/lib/quiz-events";

test("duplicate round reports share the same database key but different rounds do not",()=>{
    const keys=new Set([1,1,2,2,50].map(levelCount=>roundEventName({name:"game_round",levelCount})));
    expect(roundEventName({name:"game_round",mode:"higher-lower",levelCount:100})).toBe("game_round_100");
    expect(keys.size).toBe(3);
    for(const levelCount of [0,1.2,51,NaN])expect(()=>roundEventName({name:"game_round",levelCount})).toThrow();
    expect(roundEventName({name:"quiz_finished",levelCount:5})).toBe("quiz_finished");
});
test("every game finish satisfies events_score_check, including losses and perfect runs",()=>{
    for(const [mode,cap] of Object.entries({daily:8,gdle:8,frames:8,retro:16,placement:21,completions:50,rank:50,roulette:100,verifier:50,"higher-lower":100})){
        for(let score=0;score<=cap;score++){
            const event=eventFields({name:"game_finished",mode,score,levelCount:undefined as number|undefined});
            expect(event.levelCount).toBeGreaterThanOrEqual(Math.max(1,score));
            expect(event.levelCount).toBeLessThanOrEqual(cap);
        }
        expect(()=>eventFields({name:"game_finished",mode,score:cap+1})).toThrow();
    }
    const classic={name:"quiz_finished",mode:"normal",score:3,levelCount:10};
    expect(eventFields(classic)).toEqual(classic);
});
test("share paths carry only mode, list and referral marker",()=>{
    expect(gameSharePath("/ru/games/daily","ill")).toBe("/ru/games/daily?via=share&list=ill");
    expect(gameSharePath("/higher-lower","global")).toBe("/higher-lower?via=share");
});
