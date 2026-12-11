import { test } from "node:test";
import assert from "node:assert/strict";
import { maskedResultRows, publishSchema, verifyRanking } from "../src/lib/share-data.ts";

const levels = [
    { id: 33, name: "Acu", placement: 1200 },
    { id: 10, name: "Grief", placement: 1 },
    { id: 7, name: "The Golden", placement: 95 },
];

test("the share score and names come from the stored challenge", () => {
    const ranking = verifyRanking(levels, [10, 33, 7]);
    assert.equal(ranking?.score, 1);
    assert.deepEqual(ranking?.rows.map(({name, rank}) => [name, rank]), [["Grief",1], ["Acu",3], ["The Golden",2]]);
});

test("a submitted ranking must contain exactly the challenge's levels", () => {
    assert.equal(verifyRanking(levels, [10, 10, 7]), null);
    assert.equal(verifyRanking(levels, [10, 42, 7]), null);
    assert.equal(verifyRanking(levels, [10, 33]), null);
});

test("personal data and claimed scores do not belong in the publish request", () => {
    const valid = { mode: "easy", seed: "abc-XYZ_1", theme: "wine", order: [10, 33, 7] };
    assert.equal(publishSchema.safeParse(valid).success, true);
    assert.equal(publishSchema.safeParse({ ...valid, score: 3 }).success, false);
    assert.equal(publishSchema.safeParse({ ...valid, theme: "#ff00ff" }).success, false);
});

test("result link artwork receives checkmarks but no level names, IDs or placements", () => {
    const ranking = verifyRanking(levels, [10, 33, 7]);
    assert.ok(ranking);
    assert.deepEqual(maskedResultRows(ranking.rows), [{ correct: true }, { correct: false }, { correct: false }]);
});
