const key = "gdquiz:round-draft:v1";
const ttl = 24 * 60 * 60 * 1000;
const attemptIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Draft = { key: string; attemptId: string | null; watchedIds: number[]; at: number };

// Persist just the order and attempt, not a second copy of the level catalog.
export function saveQuizDraft(roundKey: string, attemptId: string | null, watchedIds: number[]) {
    try {
        const draft: Draft = {key: roundKey, attemptId, watchedIds, at: Date.now()};
        sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
        // Gameplay still works if browser storage is unavailable.
    }
}

export function restoreQuizDraft<T extends {id: number}>(roundKey: string, levels: readonly T[]) {
    try {
        const draft = JSON.parse(sessionStorage.getItem(key) ?? "null") as Partial<Draft> | null;
        if (draft?.key !== roundKey || typeof draft.at !== "number" ||
            !Number.isFinite(draft.at) || draft.at > Date.now() || Date.now() - draft.at > ttl ||
            !Array.isArray(draft.watchedIds) || draft.watchedIds.length > levels.length ||
            (draft.attemptId !== null && (typeof draft.attemptId !== "string" || !attemptIdPattern.test(draft.attemptId)))) return;
        const seen = new Map(levels.slice(0, draft.watchedIds.length).map(level => [level.id, level]));
        const watched: T[] = [];
        for (const id of draft.watchedIds) {
            const level = seen.get(id);
            if (!level) return;
            watched.push(level);
            seen.delete(id);
        }
        return {attemptId: draft.attemptId, watched, index: watched.length};
    } catch {
        return;
    }
}

export function clearQuizDraft(roundKey: string) {
    try {
        const draft = JSON.parse(sessionStorage.getItem(key) ?? "null") as Partial<Draft> | null;
        if (draft?.key === roundKey) sessionStorage.removeItem(key);
    } catch { /* Storage disabled */ }
}
