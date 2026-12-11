import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseSeedLevels } from "../src/lib/seed-generator.ts";

const levels = Array.from({ length: 700 }, (_, i) => ({ id: i + 501, placement: i + 1 }));

for (const mode of ["easy", "normal", "hard", "custom", "friend"]) {
  test(`${mode} selection is exact, unique and reproducible`, () => {
    const input = mode === "custom" ? levels.slice(350, 360) : mode === "friend" ? levels.slice(-3) : levels;
    const count = mode === "easy" ? 5 : mode === "friend" ? 3 : 10;
    const picked = chooseSeedLevels("test-seed", mode, input, count);
    assert.equal(picked.length, count);
    assert.equal(new Set(picked.map(({ id }) => id)).size, count);
    assert.deepEqual(picked, chooseSeedLevels("test-seed", mode, [...input].reverse(), count));
    assert.ok(picked.every((level) => input.includes(level)));
    const orders = new Set(Array.from({ length: 12 }, (_, i) =>
      chooseSeedLevels(`seed-${i}`, mode, input, count).map(({ id }) => id).join(",")));
    assert.ok(orders.size > 1);
    if (mode === "hard") {
      const ranks = picked.map(({ placement }) => placement);
      assert.ok(Math.max(...ranks) - Math.min(...ranks) < 100);
    }
  });
}

test("hard mode does not cross its rank window when the list is sparse", () => {
  assert.deepEqual(chooseSeedLevels("test-seed", "hard", [{ id: 1, placement: 1 }, { id: 2, placement: 101 }], 2), []);
});
