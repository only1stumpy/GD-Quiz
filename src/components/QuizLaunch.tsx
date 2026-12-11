"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { API, ApiError, type SeedSettings } from "@/lib/api";
import { localizePath } from "@/i18n/routing";
import { saveLocaleHandoff } from "@/lib/locale-switch";
import type { LevelData } from "@/types/level";
import { createAttemptId } from "@/lib/quiz-events";
import { useNotify } from "@/hooks/useNotify";

export type PreparedQuiz = { key: string; levels: LevelData[]; attemptId: string | null };
type Launch = { source: string; path?: string; key?: string; timeout?: number; cancel: AbortController };
type LaunchContext = { busy: boolean; start: (input: SeedSettings) => Promise<void>; ready: (key: string) => void };
const Context = createContext<LaunchContext | null>(null);

export function QuizLoadingBar({overlay = false}: {overlay?: boolean}) {
    const {locale} = useLocales();
    return (
        <div className={overlay ? "quiz-loading-wrap quiz-loading-wrap--overlay" : "quiz-loading-wrap"}>
            <div className="quiz-loading-card" role="status">
                <p>{locale("quiz.preparing")}</p>
                <div className="quiz-loading-rail" aria-hidden="true"><span /></div>
            </div>
        </div>
    );
}

export function useQuizLaunch() {
    const flow = useContext(Context);
    if (!flow) throw new Error("Quiz launch provider missing");
    return flow;
}

export function QuizPending() {
    return useQuizLaunch().busy ? null : <QuizLoadingBar />;
}

export function QuizLaunchProvider({children}: {children: ReactNode}) {
    const [busy, setBusy] = useState(false);
    const active = useRef<Launch | null>(null);
    const pathname = usePathname();
    const router = useRouter();
    const {language} = useLocales();
    const notify = useNotify();

    const clear = useCallback(() => {
        const previous = active.current;
        active.current = null;
        if (previous) {
            window.clearTimeout(previous.timeout);
            previous.cancel.abort();
        }
        setBusy(false);
    }, []);

    useEffect(() => {
        const current = active.current;
        if (current && pathname !== current.source && pathname !== current.path) clear();
    }, [pathname, clear]);

    useEffect(() => () => {
        if (active.current) {
            window.clearTimeout(active.current.timeout);
            active.current.cancel.abort();
            active.current = null;
        }
    }, []);

    const ready = useCallback((key: string) => {
        if (active.current?.key === key) clear();
    }, [clear]);

    async function start(input: SeedSettings) {
        if (active.current) return;
        const current: Launch = {source: pathname, cancel: new AbortController()};
        active.current = current;
        setBusy(true);
        current.timeout = window.setTimeout(() => {
            if (active.current !== current) return;
            clear();
            notify.error("seedUnavailable", "Quiz creation timed out");
        }, 45_000);
        try {
            const {seed, levels} = await API.createSeed(input, true, current.cancel.signal);
            if (active.current !== current) return;
            if (!levels?.length) throw new Error("Missing levels in created seed");
            const path = `/quiz/${input.mode}/${seed}`;
            const key = `${input.mode}/${seed}`;
            saveLocaleHandoff<PreparedQuiz>("launch", localizePath(path, language), {key, levels, attemptId: createAttemptId()});
            current.path = path;
            current.key = key;
            window.clearTimeout(current.timeout);
            current.timeout = window.setTimeout(() => {
                if (active.current !== current) return;
                clear();
                notify.error("seedUnavailable", "Quiz navigation timed out");
            }, 20_000);
            router.push(path);
        } catch (error) {
            if (active.current !== current) return;
            clear();
            const message = input.mode === "custom" && error instanceof ApiError && error.status === 422
                ? "rangeTooSmall" : "seedUnavailable";
            notify.error(message, error instanceof Error ? error.message : "Seed unavailable");
        }
    }

    return <Context.Provider value={{busy, start, ready}}>
        {children}
        {busy && <QuizLoadingBar overlay />}
    </Context.Provider>;
}