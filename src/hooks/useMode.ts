import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { localizePath } from "@/i18n/routing";
import { useLocales } from "@/hooks/useLocales";
import type { LevelChoice } from "@/types/level";
import { API, ApiError } from "@/lib/api";
import { createAttemptId, markLocalQuizStart, trackQuizEvent } from "@/lib/quiz-events";
import { DEFAULT_CUSTOM_LEVEL_COUNT } from "@/types/difficulty";
import { useNotify } from "@/hooks/useNotify";

type CatalogPage = { query: string; rows: LevelChoice[]; nextOffset: number | null };

export function useMode() {
    const notify = useNotify();
    const { language } = useLocales();
    const router = useRouter();
    const { mode } = useParams<{ mode: string }>();
    const [count, setCount] = useState<number>(DEFAULT_CUSTOM_LEVEL_COUNT);
    const [low, setLow] = useState(1);
    const [high, setHigh] = useState(1);
    const [bounds, setBounds] = useState<{ min: number; max: number } | null>(null);
    const [selectedLevels, setSelectedLevels] = useState<LevelChoice[]>([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [page, setPage] = useState<CatalogPage | null>(null);
    const [searchLoading, setSearchLoading] = useState(true);
    const [catalogError, setCatalogError] = useState(false);
    const [busy, setBusy] = useState(false);
    const [retry, setRetry] = useState(0);
    const [shareUrl, setShareUrl] = useState("");
    const pending = useRef(false);
    const moreRequest = useRef<AbortController | null>(null);

    useEffect(() => {
        if (mode !== "custom") return;
        const controller = new AbortController();
        void API.getCatalogSummary(controller.signal).then(({ min, max }) => {
            if (controller.signal.aborted) return;
            setBounds({ min, max });
            setLow(min);
            setHigh(max);
            setCatalogError(false);
        }).catch(() => { if (!controller.signal.aborted) setCatalogError(true); });
        return () => controller.abort();
    }, [mode, retry]);

    useEffect(() => {
        if (mode !== "friend") return;
        moreRequest.current?.abort();
        const controller = new AbortController();
        const query = searchTerm.trim();
        const timeout = window.setTimeout(() => {
            setSearchLoading(true);
            setCatalogError(false);
            void API.searchLevels(query, 0, controller.signal).then(({ data, nextOffset }) => {
                if (!controller.signal.aborted) setPage({ query, rows: data, nextOffset });
            }).catch(() => {
                if (!controller.signal.aborted) setCatalogError(true);
            }).finally(() => {
                if (!controller.signal.aborted) setSearchLoading(false);
            });
        }, query ? 300 : 0);
        return () => { window.clearTimeout(timeout); controller.abort(); moreRequest.current?.abort(); };
    }, [mode, searchTerm, retry]);

    const query = searchTerm.trim();
    const matches = page?.query === query ? page : null;
    const loadMore = async () => {
        if (!matches || matches.nextOffset === null || searchLoading || moreRequest.current) return;
        const controller = new AbortController();
        moreRequest.current = controller;
        setSearchLoading(true);
        setCatalogError(false);
        try {
            const { data, nextOffset } = await API.searchLevels(query, matches.nextOffset, controller.signal);
            if (controller.signal.aborted) return;
            setPage((previous) => previous?.query === query ? {
                query,
                rows: [...new Map([...previous.rows, ...data].map((level) => [level.id, level])).values()],
                nextOffset,
            } : previous);
        } catch {
            if (!controller.signal.aborted) setCatalogError(true);
        } finally {
            if (moreRequest.current === controller) moreRequest.current = null;
            if (!controller.signal.aborted) setSearchLoading(false);
        }
    };

    const handleLevelSelect = (level: LevelChoice) => {
        const exists = selectedLevels.some(({ id }) => id === level.id);
        if (!exists && selectedLevels.length >= 100) {
            notify.error("maxFriendLevels", "Selection limit reached");
            return;
        }
        setShareUrl("");
        setSelectedLevels((current) => current.some(({ id }) => id === level.id)
            ? current.filter(({ id }) => id !== level.id) : [...current, level]);
    };

    async function submit(copy = false) {
        if (pending.current) return;
        if (mode === "custom" && (!bounds || !Number.isInteger(low) || !Number.isInteger(high) ||
            low < bounds.min || high > bounds.max || low > high || !Number.isInteger(count) || count < 3 || count > 100)) {
            notify.error("invalidRange", "Invalid level count or rank bounds");
            return;
        }
        if (mode === "custom" && high - low + 1 < count) {
            notify.error("rangeTooSmall", "Insufficient ranks in range");
            return;
        }
        if (mode === "friend" && selectedLevels.length < 3) {
            notify.error("few", "At least three levels are required");
            return;
        }
        if (mode !== "custom" && mode !== "friend") return;
        pending.current = true;
        setBusy(true);
        try {
            const { seed } = await API.createSeed(mode === "custom"
                ? { mode, count, low, high }
                : { mode, levelIds: selectedLevels.map(({ id }) => id) });
            const path = `/quiz/${mode}/${seed}`;
            if (copy && mode === "friend") {
                const link = new URL(localizePath(path, language), window.location.origin).href;
                setShareUrl(link);
                try {
                    await navigator.clipboard.writeText(link);
                    trackQuizEvent("share_clicked", mode, createAttemptId(), { levelCount: selectedLevels.length });
                    notify.success("copy");
                } catch {
                    // The link remains visible for manual copy on browsers that require a fresh gesture.
                }
            } else {
                markLocalQuizStart(mode, seed);
                router.push(path);
            }
        } catch (error) {
            notify.error(mode === "custom" && error instanceof ApiError && error.status === 422
                ? "rangeTooSmall" : "seedUnavailable", error instanceof Error ? error.message : "Seed unavailable");
        } finally {
            pending.current = false;
            setBusy(false);
        }
    }

    return {
        mode, count, low, high, bounds, setCount, setLow, setHigh, searchTerm, setSearchTerm,
        selectedLevels, filteredLevels: matches?.rows ?? [], hasMore: matches?.nextOffset != null,
        loading: mode === "custom" ? !bounds && !catalogError : searchLoading || (!matches && !catalogError),
        catalogError, loadMore, reload: () => { setCatalogError(false); setRetry((n) => n + 1); },
        handleStart: () => void submit(), handlePlay: () => void submit(), handleCopy: () => void submit(true),
        handleLevelSelect, shareUrl, busy,
    };
}
