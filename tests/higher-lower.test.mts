import { describe, expect, test } from "bun:test";
import { newCards, duelGap, duelOrder, judgeDuel, nextDuelPair, pickDemon, publicPair } from "../src/lib/higher-lower-rules";
import { openRun, sealRun, resumeRun, type Run } from "../src/lib/higher-lower-session";
import { isFeaturedDuelDemon } from "../src/lib/duel-featured-demons";
import { gameCatalog } from "../src/lib/game-catalog";
import { locales } from "../src/i18n/locales";

const anchor = {id: 1, placement: 5, name: "First", holder: "Player A"};
const challenger = {id: 2, placement: 9, name: "Second", holder: "Player B"};
const pair = {anchor, challenger};
const state: Run = {pair, seed: "sample seed", streak: 8, expires: 1001, used: [1, 2], usedRanks: [5, 9]};

describe("Higher or Lower", () => {
    test("refresh accepts only an unexpired run from the selected list",()=>{
        const token=sealRun({...state,list:"ill"},"test");
        expect(resumeRun(token,"test",1000,"ill")?.streak).toBe(8);
        expect(resumeRun(token,"test",1000,"challenge")).toBeNull();
        expect(resumeRun(token,"test",1001,"ill")).toBeNull();
        expect(resumeRun(token+"A","test",1000,"ill")).toBeNull();
        expect(resumeRun(sealRun(state,"test"),"test",1000,"global")).toEqual(state);
    });
    test("both cards can appear on either side and retries keep the same order", () => {
        const rounds = Array.from({length: 30}, (_, i) => duelOrder(pair, "sample seed", i));
        expect(new Set(rounds.map(({left}) => left.id))).toEqual(new Set([anchor.id, challenger.id]));
        expect(rounds[8]).toEqual(duelOrder(pair, "sample seed", 8));
    });

    test("gap changes after the exact number of wins", () => {
        for (const [n,before,after] of [[5,500,250],[10,250,100],[15,100,50],[20,50,25],[30,25,10],[50,10,5]]) {
            expect(duelGap(n-1)).toBe(before);
            expect(duelGap(n)).toBe(after);
        }
    });

    test("top five priority, three wins, fresh pair and sparse pool fallback", () => {
        const pool = [1,2,3,4,5,100,101,900].map(id => ({...anchor,id,placement:id}));
        const result = judgeDuel({left:pool[0],right:pool[1]}, "left");
        const previous = {anchor:pool[0],challenger:pool[1]};
        const used = [1,2];
        for (let wins=0;wins<3;wins++) {
            const next = nextDuelPair(pool,"seed",wins+1,used,used,result,{...previous,anchorWins:wins})!;
            expect(next.anchorWins).toBe((wins+1)%3);
            if(wins<2){
                expect(next.anchor.id).toBe(1);
                expect(next.challenger.placement).toBeLessThanOrEqual(5);
            }else{
                expect(used.includes(next.anchor.id)).toBe(false);
                expect(used.includes(next.challenger.id)).toBe(false);
            }
            used.push(next.challenger.id);
        }
        const isolated = nextDuelPair(pool,"seed",51,[1,2,3,4,5],[1,2,3,4,5],result,previous)!;
        expect(new Set([isolated.anchor.id,isolated.challenger.id])).toEqual(new Set([100,101]));
        expect(nextDuelPair(pool,"seed",1,[],[],{...result,correct:false})).toBeUndefined();
    });

    test("100 wins keep the gap, encrypted state, side shuffle and pair uniqueness", () => {
        const pool=Array.from({length:430},(_,i)=>({...anchor,id:i+1,placement:i+1}));
        const used:number[]=[], played=new Set<string>(), sides=new Set<string>();
        let next=nextDuelPair(pool,state.seed,0,[],[])!;
        let last=0, wins=0;
        for(let streak=0;streak<100;streak++){
            const added=newCards(next);
            for(const x of added){
                expect(used.includes(x.id)).toBe(false);
                used.push(x.id);
            }
            const token=sealRun({...state,streak,pair:next,used,usedRanks:used},"key");
            const restored=openRun(token,"key",1000)!;
            const shown=duelOrder(restored.pair,state.seed,streak);
            const key=[shown.left.id,shown.right.id].sort().join("-");
            expect(played.has(key)).toBe(false);
            played.add(key);
            const diff=shown.left.placement-shown.right.placement;
            expect(Math.abs(diff)).toBeLessThanOrEqual(duelGap(streak));
            if(next.anchorWins)sides.add(shown.left.id===last?"left":"right");
            const result=judgeDuel(shown,diff<0?"left":"right");
            wins=last===result.retained.id?wins+1:1;
            last=result.retained.id;
            expect(wins).toBeLessThanOrEqual(3);
            const advance=()=>nextDuelPair(pool,state.seed,streak+1,used,used,result,restored.pair);
            next=advance()!;
            expect(next).toEqual(advance());
        }
        expect(next).toBeUndefined();
        expect(sides.size).toBe(2);
    });

    test("filters already-played levels and ranks even when ranks change", () => {
        const valid = {id: 4, placement: 1, name: "Valid", holder: ""};
        const pool = [anchor, challenger, {...anchor, id: 3}, {...anchor, placement: 10}, valid];
        expect(pickDemon(pool, "seed", 1, [1, 2], [5, 9])).toEqual(valid);
        expect(pickDemon(pool, "seed", 1, [1, 2, 4], [5, 9])).toBeUndefined();
    });

    test("same seed and candidate catalog produce a stable next level", () => {
        const pool = Array.from({length: 30}, (_, i) => ({...anchor, id: i, placement: i + 1}));
        const first = pickDemon(pool, "seed", 10, [1, 2], [5, 9]);
        expect(first).toEqual(pickDemon(pool, "seed", 10, [1, 2], [5, 9]));
    });

    test("biases draws toward live top levels and classics without excluding the rest", () => {
        const made = Array.from({length: 1200}, (_, i) => ({...anchor, id: 10_000 + i, placement: i + 1}));
        const acu = {...anchor, id: 2203, placement: 1817, name: "Acu"};
        const pool = [...made, acu];
        let featured = 0;
        let classics = 0;
        for (let i = 0; i < 5_000; i++) {
            const pick = pickDemon(pool, `run-${i}`, 0, [], [])!;
            featured += Number(isFeaturedDuelDemon(pick));
            classics += Number(pick.id === acu.id);
        }
        expect(featured).toBeGreaterThan(3_000);
        expect(featured).toBeLessThan(3_300);
        expect(classics).toBeGreaterThan(8);
    });

    test("pairs a deep cut with a featured level when possible and falls back when the pool is exhausted", () => {
        const deepCut = {...anchor, id: 3, placement: 500};
        const secondCut = {...anchor, id: 4, placement: 501};
        const classic = {...anchor, id: 2290, placement: 1086};
        for (let i = 0; i < 100; i++) {
            expect(pickDemon([deepCut, secondCut, classic], `run-${i}`, 2, [3], [500], deepCut)).toEqual(classic);
        }
        expect(pickDemon([deepCut, secondCut, classic], "run", 4, [3,2290], [500,1086], deepCut)).toEqual(secondCut);
    });

    test("neither card exposes its placement before a pick", () => {
        const view = publicPair(duelOrder(pair, "sample seed", 0));
        expect(view.left).not.toHaveProperty("placement");
        expect(view.right).not.toHaveProperty("placement");
        expect(new Set([view.left.id, view.right.id])).toEqual(new Set([anchor.id, challenger.id]));
    });

    test("keeps scores and ranks encrypted and rejects tampering", () => {
        const token = sealRun(state, "example secret");
        expect(Buffer.from(token, "base64url").includes(Buffer.from("sample seed"))).toBe(false);
        expect(openRun(token, "example secret", 1000)).toEqual(state);
        expect(openRun(token, "other secret", 1000)).toBeNull();
        const flipped = Buffer.from(token, "base64url");
        flipped[16] ^= 128;
        expect(openRun(flipped.toString("base64url"), "example secret", 1000)).toBeNull();
        expect(openRun(token, "example secret", 1001)).toBeNull();
        expect(sealRun(state, "example secret")).not.toBe(token);
    });

    test("the full game catalog and UI are translated in all supported languages", async () => {
        const expected = Object.keys((await import("../src/locales/en.json")).default.games["higher-lower"]).sort();
        for (const locale of locales) {
            const messages = (await import(`../src/locales/${locale}.json`)).default;
            for (const {id} of gameCatalog) {
                if (id !== "classic") expect(messages.games[id].action).toBe(messages.games["higher-lower"].action);
                for (const field of ["title", "summary", "action"]) expect(messages.games[id][field].trim()).not.toBe("");
            }
            expect(Object.keys(messages.games["higher-lower"]).sort()).toEqual(expected);
            expect(messages.seo["higher-lower"].title).toContain("Geometry Dash");
            expect(messages.games.intro).toContain("The Golden");
        }
    });
});
