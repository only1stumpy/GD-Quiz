"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isAppLocale } from "@/i18n/locales";
import { localizePath } from "@/i18n/routing";
import { buttonClass } from "@/components/ui/Button";
import { createAttemptId, trackQuizEvent } from "@/lib/quiz-events";
import { beforeLocaleSwitch, saveLocaleHandoff, takeLocaleHandoff } from "@/lib/locale-switch";
import type { HigherLowerAnswer, HigherLowerRound, Side } from "@/lib/higher-lower-types";

type Play = {round: HigherLowerRound; streak: number; attempt: string | null; answer?: HigherLowerAnswer};
type Failure = "network" | "expired" | "limited";
const recordKey = "gdquiz:higher-lower:best";
const game = "higher-lower";

function getBest() {
    try {
        const value = Number(localStorage.getItem(recordKey));
        return Number.isInteger(value) && value >= 0 && value <= 50 ? value : 0;
    } catch { return 0; }
}

class RequestError extends Error {
    constructor(readonly status: number) { super("Round request failed"); }
}

function reason(error: unknown): Failure {
    if (error instanceof RequestError && error.status === 410) return "expired";
    if (error instanceof RequestError && error.status === 429) return "limited";
    return "network";
}

async function playRequest<T>(data: object, signal: AbortSignal): Promise<T> {
    const response = await fetch("/api/higher-lower", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify(data), signal,
    });
    if (!response.ok) throw new RequestError(response.status);
    return response.json() as Promise<T>;
}

export default function HigherLowerClient() {
    const t = useTranslations("games.higher-lower");
    const fmt = useFormatter();
    const locale = useLocale();
    const [play, setPlay] = useState<Play>();
    const [best, setBest] = useState(0);
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState<Failure>();
    const [share, setShare] = useState<{text: string; copied: boolean}>();
    const active = useRef<AbortController | null>(null);
    const initial = useRef<Play | undefined>(undefined);
    const heading = useRef<HTMLHeadingElement>(null);
    const nextButton = useRef<HTMLButtonElement>(null);

    async function start(replay: boolean) {
        if (active.current) return;
        const request = new AbortController();
        active.current = request;
        setError(undefined);
        setBusy(true);
        try {
            const round = await playRequest<HigherLowerRound>({action: "start"}, request.signal);
            if (request.signal.aborted) return;
            const attempt = createAttemptId();
            setPlay({round, streak: 0, attempt});
            setShare(undefined);
            trackQuizEvent("game_started", game, attempt);
            if (replay) {
                trackQuizEvent("game_replayed", game, attempt);
                requestAnimationFrame(() => heading.current?.focus());
            }
        } catch (error) {
            if (!request.signal.aborted) setError(reason(error));
        } finally {
            if (active.current === request) {
                active.current = null;
                setBusy(false);
            }
        }
    }

    const onMount = useEffectEvent(() => {
        setBest(getBest());
        initial.current ??= takeLocaleHandoff<Play>(game);
        if (initial.current) {
            setPlay(initial.current);
            setBusy(false);
        } else {
            void start(false);
        }
    });

    const carryOver = useEffectEvent((href: string) => {
        if (play) saveLocaleHandoff(game, href, play);
    });

    useEffect(() => {
        onMount();
        const capture = (event: Event) => carryOver((event as CustomEvent<string>).detail);
        window.addEventListener(beforeLocaleSwitch, capture);
        return () => {
            window.removeEventListener(beforeLocaleSwitch, capture);
            active.current?.abort();
            active.current = null;
        };
    }, []);

    async function guess(side: Side) {
        if (!play || play.answer || active.current || error === "expired") return;
        const request = new AbortController();
        active.current = request;
        setError(undefined);
        setBusy(true);
        try {
            const answer = await playRequest<HigherLowerAnswer>({action: "guess", side, token: play.round.token}, request.signal);
            if (request.signal.aborted) return;
            setPlay({...play, streak: answer.streak, answer});
            if (play.streak === 0) trackQuizEvent("game_first_answer", game, play.attempt);
            if (answer.streak > best) {
                setBest(answer.streak);
                try { localStorage.setItem(recordKey, String(Math.max(getBest(), answer.streak))); } catch {}
            }
            if (!answer.next) trackQuizEvent("game_finished", game, play.attempt, {score: answer.streak});
            requestAnimationFrame(() => nextButton.current?.focus());
        } catch (error) {
            if (!request.signal.aborted) setError(reason(error));
        } finally {
            if (active.current === request) {
                active.current = null;
                setBusy(false);
            }
        }
    }

    function next() {
        if (!play?.answer?.next) return;
        setPlay({round: play.answer.next, streak: play.streak, attempt: play.attempt});
        requestAnimationFrame(() => heading.current?.focus());
    }

    async function shareResult() {
        if (!play?.answer || play.answer.next) return;
        const path = isAppLocale(locale) ? localizePath("/higher-lower", locale) : "/higher-lower";
        const url = new URL(path, window.location.origin).href;
        const text = t("shareText", {count: play.streak});
        if (navigator.share) {
            try {
                await navigator.share({text, url});
                trackQuizEvent("game_shared", game, play.attempt);
                return;
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return;
            }
        }
        const full = text + "\n" + url;
        try {
            await navigator.clipboard.writeText(full);
            setShare({text: full, copied: true});
            trackQuizEvent("game_shared", game, play.attempt);
        } catch {
            setShare({text: full, copied: false});
        }
    }

    const pair = play?.round.pair;
    const reveal = play?.answer;
    return (
        <section className="site-width mode-shell comparison-shell" aria-labelledby="compare-title">
            <Link href="/" className="comparison-back">{t("back")}</Link>
            <header className="comparison-heading">
                <div>
                    <h1 id="compare-title" className="mode-heading">{t("title")}</h1>
                    <p>{t("rules")}</p>
                </div>
                <dl className="comparison-score" aria-live="polite">
                    <div><dt>{t("streak")}</dt><dd>{fmt.number(play?.streak ?? 0)}</dd></div>
                    <div><dt>{t("best")}</dt><dd>{fmt.number(best)}</dd></div>
                </dl>
            </header>
            <div className="comparison-board" aria-busy={busy}>
                {!pair ? (
                    <div className="comparison-placeholder">
                        {busy ? <p role="status">{t("loading")}</p> : <>
                            <p role="alert">{t(error ?? "network")}</p>
                            <button type="button" className={buttonClass("main")} onClick={() => void start(false)}>{t("retry")}</button>
                        </>}
                    </div>
                ) : <>
                    <h2 className="comparison-question" ref={heading} tabIndex={-1}>{t("question")}</h2>
                    <div className="comparison-pair">
                        <article className="comparison-level">
                            <p>{t("known")}</p><h3>{pair.anchor.name}</h3>
                            {pair.anchor.holder && <span>{pair.anchor.holder}</span>}
                            <strong>#{fmt.number(pair.anchor.placement)}</strong>
                        </article>
                        <span className="comparison-versus" aria-hidden="true">VS</span>
                        <article className="comparison-level" data-result={reveal ? reveal.correct ? "correct" : "wrong" : undefined}>
                            <p>{t("unknown")}</p><h3>{pair.challenger.name}</h3>
                            {pair.challenger.holder && <span>{pair.challenger.holder}</span>}
                            <strong aria-label={!reveal ? t("hiddenRank") : undefined}>{reveal ? `#${fmt.number(reveal.placement)}` : "?"}</strong>
                        </article>
                    </div>
                    {reveal ? <div className="comparison-feedback">
                        <p role="status" data-result={reveal.correct ? "correct" : "wrong"}>{t(reveal.next ? "correct" : reveal.correct ? "cleared" : "miss",
                            {count: reveal.streak, rank: fmt.number(reveal.placement)})}</p>
                        <div className="comparison-actions">
                            <button ref={nextButton} type="button" className={buttonClass("main")} disabled={busy}
                                onClick={() => reveal.next ? next() : void start(true)}>{t(reveal.next ? "next" : "again")}</button>
                            {!reveal.next && <button type="button" className="comparison-action" onClick={() => void shareResult()}>{t("share")}</button>}
                        </div>
                    </div> : (
                        <div className="comparison-actions">
                            <button type="button" className="comparison-action" disabled={busy || error === "expired"} onClick={() => void guess("harder")}>{t("harder")}</button>
                            <button type="button" className="comparison-action" disabled={busy || error === "expired"} onClick={() => void guess("easier")}>{t("easier")}</button>
                        </div>
                    )}
                    {busy && <p className="comparison-status" role="status">{t("loading")}</p>}
                    {error && <div className="comparison-status">
                        <p role="alert">{t(error)}</p>
                        {error === "expired" && <button type="button" className={buttonClass("main")} onClick={() => void start(true)}>{t("again")}</button>}
                    </div>}
                    {share && (share.copied ? <p className="comparison-status" role="status">{t("copied")}</p> :
                        <textarea className="comparison-share-text" aria-label={t("share")} readOnly value={share.text} onFocus={(e) => e.currentTarget.select()} />)}
                </>}
            </div>
        </section>
    );
}
