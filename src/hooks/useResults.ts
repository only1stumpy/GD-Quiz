import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/locales";
import { localizePath } from "@/i18n/routing";
import { calculateResult, readQuizReceipt, type QuizReceipt } from "@/lib/result-data";
import { createResultCard, RESULT_CARD_ROW_LIMIT } from "@/lib/result-card";
import { trackQuizEvent } from "@/lib/quiz-events";

export function useResults() {
    const { mode, seed } = useParams<{ mode: string; seed: string }>();
    const language = useLocale() as AppLocale;
    const router = useRouter();
    const key = `${mode}/${seed}`;
    const [loaded, setLoaded] = useState<{ key: string; receipt: QuizReceipt | null } | null>(null);
    const [origin, setOrigin] = useState("");
    const loading = loaded?.key !== key;
    const receipt = loading ? null : loaded.receipt;
    const result = useMemo(() => receipt ? calculateResult(receipt.levels) : null, [receipt]);
    const seedPath = `/quiz/${mode}/${encodeURIComponent(seed)}`;

    useEffect(() => setLoaded({ key, receipt: readQuizReceipt(mode, seed) }), [key, mode, seed]);
    useEffect(() => setOrigin(window.location.origin), []);
    const shareUrl = origin ? new URL(localizePath(seedPath, language), origin).href : "";

    return { mode, seedPath, loading, receipt, result, shareUrl, goToModes: () => router.push("/quiz") };
}

type ShareOptions = { shareUrl: string; score: string; modeLabel: string; cardTitle: string; mode: string; receipt: QuizReceipt | null; correctPlaces: ReadonlyMap<number, number> | undefined };

export function useResultShare({ shareUrl, score, modeLabel, cardTitle, mode, receipt, correctPlaces }: ShareOptions) {
    const language = useLocale();
    const t = useTranslations("results");
    const your = t("cardYour");
    const correct = t("cardCorrect");
    const more = t("cardMore", { count: Math.max(0, (receipt?.levels.length ?? 0) - RESULT_CARD_ROW_LIMIT) });
    const key = JSON.stringify([shareUrl, score, modeLabel, cardTitle, language]);
    const [asset, setAsset] = useState<{ key: string; file: File; url: string } | null>(null);
    const [status, setStatus] = useState<{ key: string; value: "copied" | "error" } | null>(null);

    useEffect(() => {
        let url: string | null = null;
        let active = true;
        if (!shareUrl || !score || !receipt || !correctPlaces) return;
        void createResultCard({ url: shareUrl, score, mode: modeLabel, title: cardTitle, language,
            labels: { your, correct, more }, levels: receipt.levels, correctPlaces })
            .then(blob => {
                if (!active) return;
                const file = new File([blob], "gdquiz-result.png", { type: "image/png" });
                url = URL.createObjectURL(file);
                setAsset({ key, file, url });
            }).catch(() => {
                // A failed image must not disable sharing the link.
            });
        return () => {
            active = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [key, shareUrl, score, modeLabel, cardTitle, language, your, correct, more, receipt, correctPlaces]);

    const currentAsset = asset?.key === key ? asset : null;
    const logShare = () => trackQuizEvent("share_clicked", mode, receipt?.attemptId ?? null, {
        levelCount: receipt?.levels.length,
    });

    const share = async () => {
        if (!shareUrl) return;
        if (typeof navigator.share !== "function") return copy();
        setStatus(null);
        try {
            const file = currentAsset?.file;
            const data = file && navigator.canShare?.({ files: [file] })
                ? { files: [file], title: cardTitle, text: shareUrl }
                : { title: cardTitle, url: shareUrl };
            await navigator.share(data);
            logShare();
        } catch (error) {
            if (!(error instanceof DOMException && error.name === "AbortError")) await copy();
        }
    };

    const copy = async () => {
        if (!shareUrl) return;
        setStatus(null);
        try {
            await navigator.clipboard.writeText(shareUrl);
            setStatus({ key, value: "copied" });
            logShare();
        } catch {
            setStatus({ key, value: "error" });
        }
    };

    return { share, copy, logShare, imageUrl: currentAsset?.url, status: status?.key === key ? status.value : null };
}
