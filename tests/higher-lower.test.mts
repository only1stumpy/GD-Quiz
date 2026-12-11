import { describe, expect, test } from "bun:test";
import { duelOrder, pickDemon, publicPair } from "../src/lib/higher-lower-rules";
import { openRun, sealRun, type Run } from "../src/lib/higher-lower-session";
import { gameCatalog } from "../src/lib/game-catalog";
import { locales } from "../src/i18n/locales";

const anchor = {id: 1, placement: 5, name: "First", holder: "Player A"};
const challenger = {id: 2, placement: 9, name: "Second", holder: "Player B"};
const pair = {anchor, challenger};
const state: Run = {pair, seed: "sample seed", streak: 8, expires: 1001, used: [1, 2], usedRanks: [5, 9]};

describe("Higher or Lower", () => {
    test("both cards can appear on either side and retries keep the same order", () => {
        const rounds = Array.from({length: 30}, (_, i) => duelOrder(pair, "sample seed", i));
        expect(new Set(rounds.map(({left}) => left.id))).toEqual(new Set([anchor.id, challenger.id]));
        expect(rounds[8]).toEqual(duelOrder(pair, "sample seed", 8));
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
                for (const field of ["title", "summary", "action"]) expect(messages.games[id][field].trim()).not.toBe("");
            }
            expect(Object.keys(messages.games["higher-lower"]).sort()).toEqual(expected);
            expect(messages.seo["higher-lower"].title).toContain("Geometry Dash");
            expect(messages.games.intro).toContain("The Golden");
        }
    });
});
