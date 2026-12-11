type EventName = "quiz_started" | "quiz_finished" | "share_clicked" | "seed_opened" | "visit"
    | "game_selected" | "game_started" | "game_first_answer" | "game_finished" | "game_replayed" | "game_shared";

export function createAttemptId() {
    return globalThis.crypto?.randomUUID?.() ?? null;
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
