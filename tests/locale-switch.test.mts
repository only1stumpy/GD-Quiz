import assert from "node:assert/strict";
import { test } from "node:test";
import { saveLocaleHandoff, takeLocaleHandoff } from "../src/lib/locale-switch.ts";

const values = new Map<string, string>();
function at(url: string) {
    Object.defineProperty(globalThis, "location", {configurable: true, value: new URL(url, "https://example.com")});
}

Object.defineProperty(globalThis, "sessionStorage", {configurable: true, value: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
}});

test("a locale switch restores the exact quiz state only on the target URL", () => {
    const state = { index: 2, watched: [8, 3], attemptId: "same-attempt" };
    at("/ru/quiz/easy/seed?source=test#result");
    saveLocaleHandoff("quiz", "/quiz/easy/seed?source=test#result", state);
    assert.equal(takeLocaleHandoff("quiz"), undefined);
    at("/quiz/easy/seed?source=other");
    assert.equal(takeLocaleHandoff("quiz"), undefined);
    at("/quiz/easy/seed?source=test#result");
    assert.deepEqual(takeLocaleHandoff("quiz"), state);
    assert.equal(takeLocaleHandoff("quiz"), undefined);
});

test("handoff survives a new document and does not restore stale data", async () => {
    const now = Date.now;
    at("/ru");
    saveLocaleHandoff("home", "/", true);
    at("/");
    const fresh = await import("../src/lib/locale-switch.ts" + "?document") as typeof import("../src/lib/locale-switch.ts");
    assert.equal(fresh.takeLocaleHandoff("home"), true);
    assert.equal(fresh.takeLocaleHandoff("home"), undefined);

    saveLocaleHandoff("quiz", "/ru", {index: 2});
    Date.now = () => now() + 61_000;
    try {
        at("/ru");
        assert.equal(takeLocaleHandoff("quiz"), undefined);
    } finally {
        Date.now = now;
    }
});