type EventName = "quiz_started" | "quiz_finished" | "share_clicked" | "seed_opened" | "visit"
    | "game_round" | "game_link_opened"
    | "game_selected" | "game_started" | "game_first_answer" | "game_finished" | "game_replayed" | "game_shared";

export function createAttemptId() {
    return globalThis.crypto?.randomUUID?.() ?? null;
}


export function gameSharePath(path:string,list:string){
    const params=new URLSearchParams({via:"share"});
    if(list!=="global")params.set("list",list);
    return path+"?"+params;
}

export function trackGameLink(mode:string,list:string,attempt:string|null){
    if(new URLSearchParams(location.search).get("via")==="share"){
        trackQuizEvent("game_link_opened",mode,attempt,{source:list});
    }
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
