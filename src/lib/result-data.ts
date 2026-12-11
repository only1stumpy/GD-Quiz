import type { LevelData } from "@/types/level";

export type QuizReceipt = { attemptId: string | null; levels: LevelData[] };
const latest = new Map<string, QuizReceipt>();
const receiptPrefix = "gdquiz:result:v1:";
const recentKey = "gdquiz:result-keys:v1";
const storageKey = (mode: string, seed: string) => `${receiptPrefix}${encodeURIComponent(mode)}:${encodeURIComponent(seed)}`;

export function calculateResult(levels: LevelData[]) {
    const correctOrder = [...levels].sort((a, b) => a.placement - b.placement);
    const correctPlaces = new Map(correctOrder.map((level, index) => [level.id, index + 1]));
    const score = levels.filter((level, index) => correctPlaces.get(level.id) === index + 1).length;
    return { correctPlaces, score, mistakes: levels.length - score, total: levels.length };
}

export function saveQuizReceipt(mode: string, seed: string, receipt: QuizReceipt) {
    const key = storageKey(mode, seed);
    latest.clear();
    latest.set(key, receipt);
    try {
        const seen: unknown = JSON.parse(sessionStorage.getItem(recentKey) ?? "[]");
        const recent = Array.isArray(seen) ? seen.filter((entry): entry is string => typeof entry === "string" && entry.startsWith(receiptPrefix) && entry !== key) : [];
        const next = [key, ...recent];
        for (const old of next.slice(12)) sessionStorage.removeItem(old);
        sessionStorage.setItem(key, JSON.stringify(receipt));
        sessionStorage.setItem(recentKey, JSON.stringify(next.slice(0, 12)));
    } catch {
        // Navigating to results still works in this tab when storage is blocked.
    }
}

export function readQuizReceipt(mode: string, seed: string): QuizReceipt | null {
    const key = storageKey(mode, seed);
    const current = latest.get(key);
    if (current) return current;
    try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return null;
        const receipt: QuizReceipt = JSON.parse(raw);
        if (!Array.isArray(receipt.levels) || !receipt.levels.length || receipt.levels.length > 100 ||
            !receipt.levels.every(level => level && Number.isFinite(level.id) && Number.isFinite(level.placement) &&
                typeof level.name === "string" && typeof level.verification_url === "string") ||
            new Set(receipt.levels.map(level => level.id)).size !== receipt.levels.length) return null;
        return receipt;
    } catch {
        return null;
    }
}
