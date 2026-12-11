type EventName = "quiz_started" | "quiz_finished" | "share_clicked" | "seed_opened" | "visit";
const localStarts = new Map<string, string>();

export function createAttemptId() {
    return globalThis.crypto?.randomUUID?.() ?? null;
}

export function markLocalQuizStart(mode: string, seed: string) {
    const attemptId = createAttemptId();
    if (attemptId) {
        localStarts.clear();
        localStarts.set(`${mode}/${seed}`, attemptId);
    }
}

export function beginQuizAttempt(mode: string, seed: string) {
    const key = `${mode}/${seed}`;
    const local = localStarts.get(key);
    localStarts.delete(key);
    return { attemptId: local ?? createAttemptId(), openedFromLink: !local };
}

export function trackQuizEvent(
    name: EventName,
    mode: string,
    attemptId: string | null,
    details: { levelCount?: number; score?: number; source?: string } = {},
) {
    if (!attemptId || (typeof navigator !== "undefined" &&
        (navigator.doNotTrack === "1" || (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl))) return;
    void fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name, mode, attemptId, language: typeof document === "undefined" ? "en" : document.documentElement.lang || "en", ...details,
        }),
        keepalive: true,
    }).catch(() => {
        // Analytics must never interrupt gameplay.
    });
}
