import { describe, expect, test } from "bun:test";
import { duelOrder, judgeDuel, nextDuelPair, pickDemon, publicPair } from "../src/lib/higher-lower-rules";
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

    test.each(["left", "right"] as const)("preserves the winner on %s for successive rounds", (side) => {
        const other = side === "left" ? "right" : "left";
        const ref = {...state, pair: {...pair, anchorSide: side}};
        const ordered = duelOrder(ref.pair, ref.seed, ref.streak);
        const result = judgeDuel(ordered, side);
        const harder = {id: 21, placement: 1, name: "New", holder: ""};
        const later = {id: 22, placement: 2, name: "Later", holder: ""};
        const next = nextDuelPair([anchor, challenger, harder], ref.seed, 1, ref.used, ref.usedRanks, result)!;
        const token = sealRun({...ref, pair: next, streak: ref.streak + 1}, "example secret");
        const round = openRun(token, "example secret", 1000)!;
        const shown = duelOrder(round.pair, round.seed, round.streak);
        expect(shown[side]).toEqual(anchor);
        expect(shown[other]).toEqual(harder);
        const returnPick = judgeDuel(shown, other);
        const third = nextDuelPair([later], ref.seed, 2, [anchor.id, challenger.id, harder.id], [5, 9, 1], returnPick)!;
        expect(duelOrder(third, ref.seed, ref.streak + 2)[other]).toEqual(harder);
        expect(duelOrder(third, ref.seed, ref.streak + 2)[side]).toEqual(later);
        expect(nextDuelPair([harder], ref.seed, 1, ref.used, ref.usedRanks, judgeDuel(ordered, other))).toBeUndefined();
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
