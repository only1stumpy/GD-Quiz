import assert from "node:assert/strict";
import { test } from "node:test";
import { rankingArrowDelta, rankingText } from "../src/lib/ranking-accessibility.ts";

test("ranking arrows move one position, while Tab and Space keep native behavior", () => {
    assert.equal(rankingArrowDelta("ArrowUp"), -1);
    assert.equal(rankingArrowDelta("ArrowDown"), 1);
    assert.equal(rankingArrowDelta("Tab"), 0);
    assert.equal(rankingArrowDelta(" "), 0);
});
test("ranking controls and position announcements include the level's display name", () => {
    assert.equal(rankingText("ru", "down", "Acheron"), "Переместить Acheron вниз");
    assert.equal(rankingText("ru", "end", "Acheron", 2), "Acheron: новое место 2.");
    assert.equal(rankingText("pl", "up", "Acheron"), "Przesuń Acheron w górę");
});