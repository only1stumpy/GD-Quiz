import { describe, expect, test } from "bun:test";
import { isCorrect, pickDemon, publicPair } from "../src/lib/higher-lower-rules";
import { openRun, sealRun, type Run } from "../src/lib/higher-lower-session";
import { gameCatalog } from "../src/lib/game-catalog";
import { locales } from "../src/i18n/locales";

const anchor = {id: 1, placement: 5, name: "First", holder: "Player A"};
const challenger = {id: 2, placement: 9, name: "Second", holder: "Player B"};
const pair = {anchor, challenger};
const state: Run = {pair, seed: "sample seed", streak: 8, expires: 1001, used: [1, 2], usedRanks: [5, 9]};

describe("Higher or Lower", () => {
    test("smaller rank number is harder and ties can't be won", () => {
        expect(isCorrect(pair, "easier")).toBe(true);
        expect(isCorrect(pair, "harder")).toBe(false);
        expect(isCorrect({anchor: challenger, challenger: anchor}, "harder")).toBe(true);
        expect(isCorrect({anchor, challenger: anchor}, "easier")).toBe(false);
        expect(isCorrect({anchor, challenger: anchor}, "harder")).toBe(false);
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

    test("exposes only the anchor placement before an answer", () => {
        expect(publicPair(pair).anchor.placement).toBe(5);
        expect(publicPair(pair).challenger).not.toHaveProperty("placement");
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
                for (const field of ["title", "summary", "action"]) expect(messages.games[id][field].trim()).not.toBe("");
            }
            expect(Object.keys(messages.games["higher-lower"]).sort()).toEqual(expected);
            expect(messages.seo["higher-lower"].title).toContain("Geometry Dash");
            expect(messages.games.intro).toContain("The Golden");
        }
    });
});
