import {expect,test} from "bun:test";
import {roundEventName} from "../src/lib/round-event";
import {gameSharePath} from "../src/lib/quiz-events";

test("duplicate round reports share the same database key but different rounds do not",()=>{
    const keys=new Set([1,1,2,2,50].map(levelCount=>roundEventName({name:"game_round",levelCount})));
    expect(keys.size).toBe(3);
    for(const levelCount of [0,1.2,51,NaN])expect(()=>roundEventName({name:"game_round",levelCount})).toThrow();
    expect(roundEventName({name:"quiz_finished",levelCount:5})).toBe("quiz_finished");
});
test("share paths carry only mode, list and referral marker",()=>{
    expect(gameSharePath("/ru/games/daily","ill")).toBe("/ru/games/daily?via=share&list=ill");
    expect(gameSharePath("/higher-lower","global")).toBe("/higher-lower?via=share");
});
