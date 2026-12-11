"use client";

import { useEffect, useRef } from "react";
import { createAttemptId, trackQuizEvent } from "@/lib/quiz-events";

const STORAGE_KEY = "gdquiz-visit-v1";
function sourceForVisit() {
    let host = "";
    try { host = new URL(document.referrer).hostname.toLowerCase(); } catch { /* No referrer. */ }
    const is = (domain: string) => host === domain || host.endsWith(`.${domain}`);
    const isGoogle = /(^|\.)google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host);
    if (isGoogle) return "google";
    if (is("bing.com")) return "bing";
    if (is("youtube.com") || is("youtu.be")) return "youtube";
    if (is("reddit.com")) return "reddit";
    if (is("discord.com") || is("discord.gg")) return "discord";
    if (is("tiktok.com")) return "tiktok";
    const campaign = new URLSearchParams(window.location.search).get("utm_source")?.toLowerCase();
    if (campaign && ["youtube", "discord", "reddit", "tiktok"].includes(campaign) &&
        (!host || host === window.location.hostname || is("gdquiz.com"))) return campaign;
    if (host === window.location.hostname || is("gdquiz.com")) return "internal";
    return host ? "other" : "direct";
}

export default function VisitTracker() {
    const recorded = useRef(false);
    useEffect(() => {
        if (recorded.current) return;
        recorded.current = true;
        const id = createAttemptId();
        if (!id) return;
        try {
            if (sessionStorage.getItem(STORAGE_KEY)) return;
            sessionStorage.setItem(STORAGE_KEY, "1");
        } catch { /* Fall back to one event per mounted root. */ }
        trackQuizEvent("visit", "site", id, { source: sourceForVisit() });
    }, []);
    return null;
}
