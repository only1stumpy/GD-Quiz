import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import {
    KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { rankingKeyboardCoordinates } from "@/lib/ranking-accessibility";
import type { LevelData } from "@/types/level";
import getVideoId from "@/functions/getVideoId";
import { useParams } from "next/navigation";
import { calculateResult, saveQuizReceipt } from "@/lib/result-data";
import { useRouter } from "@/i18n/navigation";
import { API, ApiError } from "@/lib/api";
import { clearQuizDraft, restoreQuizDraft, saveQuizDraft } from "@/lib/quiz-draft";
import { createAttemptId, trackQuizEvent } from "@/lib/quiz-events";
import { useQuizLaunch, type PreparedQuiz } from "@/components/QuizLaunch";
import { beforeLocaleSwitch, saveLocaleHandoff, takeLocaleHandoff } from "@/lib/locale-switch";

type Run = {
    key: string;
    attemptId: string | null;
    levels: LevelData[];
    watched: LevelData[];
    index: number;
    showRules: boolean;
};

export function useQuiz() {
    const router = useRouter();
    const { mode, seed } = useParams<{ mode: string; seed: string }>();
    const key = `${mode}/${seed}`;
    const [run, setRun] = useState<Run | null>(null);
    const [failure, setFailure] = useState<{key: string; missing: boolean}>();
    const [retry, setRetry] = useState(0);
    const restored = useRef<Run | undefined>(undefined);
    const prepared = useRef<PreparedQuiz | undefined>(undefined);
    const trackedLaunch = useRef<PreparedQuiz | undefined>(undefined);
    const { ready } = useQuizLaunch();
    const active = run?.key === key ? run : null;
    const levelCount = active?.levels.length ?? 0;
    const currentIndex = active?.index ?? 0;
    const currentLevel = active?.levels[currentIndex];
    const watchedLevels = active?.watched ?? [];

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: rankingKeyboardCoordinates }),
        useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } })
    );

    useLayoutEffect(() => {
        // Snapshot is only for the explicitly chosen alternate URL in this tab.
        if (restored.current?.key !== key) restored.current = takeLocaleHandoff<Run>("quiz");
        if (restored.current?.key === key) {
            setRun(restored.current);
            return;
        }
        if (prepared.current?.key !== key) prepared.current = takeLocaleHandoff<PreparedQuiz>("launch");
        if (prepared.current?.key === key) {
            const {levels, attemptId} = prepared.current;
            setRun({key, attemptId, levels, watched: [], index: 0, showRules: false});
        }
    }, [key]);

    useEffect(() => {
        if (restored.current?.key === key) return;
        if (prepared.current?.key === key) {
            if (trackedLaunch.current !== prepared.current) {
                trackedLaunch.current = prepared.current;
                const {attemptId, levels} = prepared.current;
                trackQuizEvent("quiz_started", mode, attemptId, {levelCount: levels.length});
            }
            return;
        }
        const controller = new AbortController();
        setFailure(undefined);

        async function load() {
            try {
                const data = await API.getSeed(seed, mode, controller.signal);
                if (controller.signal.aborted) return;
                if (!data.levels?.length) {
                    setFailure({key, missing: true});
                    return;
                }
                const draft = restoreQuizDraft(key, data.levels);
                const attemptId = draft ? draft.attemptId : createAttemptId();
                setRun({key, attemptId, levels: data.levels, watched: draft?.watched ?? [], index: draft?.index ?? 0, showRules: false});
                if (!draft) {
                    const details = {levelCount: data.levels.length};
                    trackQuizEvent("quiz_started", mode, attemptId, details);
                    trackQuizEvent("seed_opened", mode, attemptId, details);
                }
            } catch (error) {
                if (!controller.signal.aborted) {
                    const missing = error instanceof ApiError && [400, 404, 410].includes(error.status);
                    if (missing) clearQuizDraft(key);
                    else console.error(error);
                    setFailure({key, missing});
                }
            }
        }

        void load();
        return () => controller.abort();
    }, [key, seed, mode, retry]);

    useLayoutEffect(() => {
        if (active) saveQuizDraft(key, active.attemptId, active.watched.map(level => level.id));
    }, [active, key]);

    useEffect(() => {
        if (active || failure?.key === key) ready(key);
    }, [active, failure, key, ready]);

    const snapshot = useEffectEvent((href: string) => {
        if (active) saveLocaleHandoff("quiz", href, active);
    });

    useEffect(() => {
        const capture = (event: Event) => snapshot((event as CustomEvent<string>).detail);
        window.addEventListener(beforeLocaleSwitch, capture);
        return () => window.removeEventListener(beforeLocaleSwitch, capture);
    }, []);

    const handleNext = () => {
        setRun((run) => {
            if (run?.key !== key) return run;
            const level = run.levels[run.index];
            return level ? {...run, watched: [...run.watched, level], index: run.index + 1} : run;
        });
    };

    const handleDragEnd = ({active, over}: DragEndEvent) => {
        if (!over || active.id === over.id) return;
        setRun((run) => {
            if (run?.key !== key) return run;
            const from = run.watched.findIndex((level) => level.id === active.id);
            const to = run.watched.findIndex((level) => level.id === over.id);
            return from >= 0 && to >= 0 ? {...run, watched: arrayMove(run.watched, from, to)} : run;
        });
    };

    const handleMove = (levelId: number, delta: -1 | 1) => {
        setRun(run => {
            if (run?.key !== key) return run;
            const from = run.watched.findIndex(level => level.id === levelId);
            const to = from + delta;
            return from >= 0 && to >= 0 && to < run.watched.length
                ? {...run, watched: arrayMove(run.watched, from, to)} : run;
        });
    };

    const handleSubmit = () => {
        if (!active || !levelCount || watchedLevels.length !== levelCount) return;
        const {score} = calculateResult(watchedLevels);
        saveQuizReceipt(mode, seed, {attemptId: active.attemptId, levels: watchedLevels});
        clearQuizDraft(key);
        trackQuizEvent("quiz_finished", mode, active.attemptId, {levelCount, score});
        router.push(`/quiz/${mode}/${seed}/result`);
    };

    return {
        error: failure?.key === key ? failure : null,
        retry: () => {setFailure(undefined); setRetry(value => value + 1);},
        showHowToPlay: active?.showRules ?? false,
        handleShowHowToPlay: () => setRun((run) => run?.key === key ? {...run, showRules: !run.showRules} : run),
        levelCount,
        isLoading: !active,
        currentLevel,
        currentIndex,
        videoId: currentLevel ? getVideoId(currentLevel.verification_url) : null,
        handleNext,
        watchedLevels,
        sensors,
        handleDragEnd,
        handleMove,
        handleSubmit,
    };
}