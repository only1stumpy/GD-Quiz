import { useRef } from "react";
import { useRouter } from "@/i18n/navigation";
import type { Difficulty } from "@/types/difficulty";
import { API } from "@/lib/api";
import { markLocalQuizStart } from "@/lib/quiz-events";
import { useNotify } from "@/hooks/useNotify";

export function useLevels(setIsLoading: (value: boolean) => void) {
    const notify = useNotify();
    const router = useRouter();
    const pending = useRef(false);
    const storeLevels = async (mode: Difficulty) => {
        if (mode === "custom" || pending.current) return;
        pending.current = true;
        setIsLoading(true);
        try {
            const { seed } = await API.createSeed({ mode });
            markLocalQuizStart(mode, seed);
            router.push(`/quiz/${mode}/${seed}`);
        } catch (error) {
            notify.error("seedUnavailable", error instanceof Error ? error.message : "Seed unavailable");
        } finally {
            pending.current = false;
            setIsLoading(false);
        }
    };
    return { storeLevels };
}
