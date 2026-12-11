import assert from "node:assert/strict";
import { test } from "node:test";
import { clearQuizDraft, restoreQuizDraft, saveQuizDraft } from "../src/lib/quiz-draft.ts";

const storage = new Map<string,string>();
Object.defineProperty(globalThis, "sessionStorage", {configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
}});
const levels = [12, 8, 6, 4, 2].map(id => ({id}));
const id = "8599b2bc-9bc1-49a8-a619-4d39bdd55f1f";

test("refresh restores the original attempt, level index and reordered cards", () => {
    saveQuizDraft("easy/seed", id, [8, 12]);
    assert.deepEqual(restoreQuizDraft("easy/seed", levels), {attemptId: id, watched: [{id:8},{id:12}], index:2});
    assert.equal(restoreQuizDraft("normal/seed", levels), undefined);
    clearQuizDraft("easy/seed");
    assert.equal(restoreQuizDraft("easy/seed", levels), undefined);
});

test("rejects stale, duplicate and foreign cards", () => {
    saveQuizDraft("easy/seed", id, [8, 8]);
    assert.equal(restoreQuizDraft("easy/seed", levels), undefined);
    saveQuizDraft("easy/seed", id, [8, 6]);
    assert.equal(restoreQuizDraft("easy/seed", levels), undefined);
    saveQuizDraft("easy/seed", id, [8, 12]);
    const now = Date.now;
    try {
        Date.now = () => now() + 86_400_001;
        assert.equal(restoreQuizDraft("easy/seed", levels), undefined);
    } finally { Date.now = now; }
});