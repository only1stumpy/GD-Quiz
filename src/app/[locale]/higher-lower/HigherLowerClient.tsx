"use client";

import type {ListId} from "@/lib/lists";
import SaveScore from "@/components/ui/SaveScore";
import {ListPicker} from "@/components/ui/ListPicker";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import {GameBackLink} from "@/components/ui/GameBackLink";
import { isAppLocale } from "@/i18n/locales";
import { localizePath } from "@/i18n/routing";
import { buttonClass } from "@/components/ui/Button";
import { createAttemptId, trackQuizEvent, trackGameLink, gameSharePath } from "@/lib/quiz-events";
import { beforeLocaleSwitch, saveLocaleHandoff, takeLocaleHandoff } from "@/lib/locale-switch";
import { STREAK_LIMIT } from "@/lib/higher-lower-types";
import type { HigherLowerAnswer, HigherLowerRound, PublicDemon, Side } from "@/lib/higher-lower-types";

type Play = {round: HigherLowerRound; streak: number; attempt: string | null; answer?: HigherLowerAnswer; selection?: Side; incoming?: Side | "both"; fresh?: boolean};
type Failure = "network" | "expired" | "limited";
const game = "higher-lower";
const handoff = "higher-lower-duel";
const sides: Side[] = ["left", "right"];
// Leave time to read the revealed ranks, then animate every changed slot.
const revealTime = 820;
const reducedRevealTime = 520;

function DemonCard({demon, side, rank, result, disabled, selected, entering, leaving, retained, onPick}: {
    demon: PublicDemon; side: Side; rank?: string; result?: "correct" | "wrong"; disabled: boolean;
    selected: boolean; entering: boolean; leaving: boolean; retained: boolean; onPick: () => void;
}) {
    const [imageFailed, setImageFailed] = useState(false);
    return (
        <button type="button" className="duel-card" aria-disabled={disabled} aria-pressed={selected} data-result={result}
            data-side={side} data-demon={demon.id} data-entering={entering || undefined}
            data-leaving={leaving || undefined} data-retained={retained || undefined}
            onClick={onPick}>
            <span className="duel-art" aria-hidden="true">
                {demon.videoId && !imageFailed && (
                    <Image src={`https://img.youtube.com/vi/${demon.videoId}/hqdefault.jpg`} alt="" fill
                        sizes="(max-width: 48rem) 45vw, 430px" loading="eager" onError={() => setImageFailed(true)} />
                )}
                <span className="duel-emblem">{Array.from(demon.name)[0]?.toUpperCase()}</span>
            </span>
            <span className="duel-card-info">
                <span className="duel-name">{demon.name}</span>
                {demon.holder && <span className="duel-holder">{demon.holder}</span>}
            </span>
            <span className="duel-rank" data-revealed={!!rank || undefined} aria-hidden={!rank}>{rank ?? "?"}
                {rank && result && <svg className="duel-rank-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d={result === "correct" ? "M3 8l3 3 7-7" : "M4 4l8 8M12 4l-8 8"} pathLength="1" />
                </svg>}
            </span>
        </button>
    );
}

function getBest(recordKey:string) {
    try {
        const value = Number(localStorage.getItem(recordKey));
        return Number.isInteger(value) && value >= 0 && value <= STREAK_LIMIT ? value : 0;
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

export default function HigherLowerClient({list}:{list:ListId}) {
    const recordKey="gdquiz:higher-lower:best"+(list==="global"?"":":"+list);
    const t = useTranslations("games.higher-lower");
    const fmt = useFormatter();
    const locale = useLocale();
    const [play, setPlay] = useState<Play>();
    const [picked, setPicked] = useState<Side>();
    const [best, setBest] = useState(0);
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState<Failure>();
    const [share, setShare] = useState<{text: string; copied: boolean}>();
    const active = useRef<AbortController | null>(null);
    const initial = useRef<Play | undefined>(undefined);
    const heading = useRef<HTMLHeadingElement>(null);
    const board = useRef<HTMLDivElement>(null);
    const nextButton = useRef<HTMLButtonElement>(null);
    const focusAfterRender = useRef<"again"|"card"|null>(null);
    useLayoutEffect(() => {
        if (busy || !focusAfterRender.current) return;
        const target = focusAfterRender.current === "again"
            ? nextButton.current : board.current?.querySelector<HTMLButtonElement>(".duel-card");
        focusAfterRender.current = null;
        target?.focus();
    }, [play, busy]);

    const draftKey="gdquiz:duel:v1:"+list;
    function persist(token:string|undefined,attempt:string|null){
        try{
            if(token)sessionStorage.setItem(draftKey,JSON.stringify({token,attempt}));
            else sessionStorage.removeItem(draftKey);
        }catch{ /* Storage disabled */ }
    }
    async function start(replay: boolean) {
        if (active.current) return;
        const request = new AbortController();
        active.current = request;
        setError(undefined);
        setBusy(true);
        try {
            if(!replay){
                let saved:{token:string;attempt:string|null}|undefined;
                try{saved=JSON.parse(sessionStorage.getItem(draftKey)??"null")}catch{ /* Invalid draft */ }
                if(saved && typeof saved.token==="string" && /^[A-Za-z0-9_-]{40,5500}$/.test(saved.token)){
                    try{
                        const restored=await playRequest<Pick<Play,"round"|"streak">>({action:"resume",list,token:saved.token},request.signal);
                        if(request.signal.aborted)return;
                        setPlay({...restored,attempt:saved.attempt});
                        trackGameLink(game,list,saved.attempt);
                        return;
                    }catch(error){
                        if(!(error instanceof RequestError)||![400,410].includes(error.status))throw error;
                        persist(undefined,null);
                    }
                }
            }
            const round = await playRequest<HigherLowerRound>({action: "start",list}, request.signal);
            if (request.signal.aborted) return;
            const attempt = createAttemptId();
            setPlay({round, streak: 0, attempt});
            persist(round.token,attempt);
            setShare(undefined);
            setPicked(undefined);
            trackQuizEvent("game_started", game, attempt,{source:list});
            if(!replay)trackGameLink(game,list,attempt);
            if (replay) {
                trackQuizEvent("game_replayed", game, attempt,{source:list});
                focusAfterRender.current = "card";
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
        setBest(getBest(recordKey));
        initial.current ??= takeLocaleHandoff<Play>(handoff);
        if (initial.current) {
            setPlay(initial.current);
            setBusy(false);
        } else {
            void start(false);
        }
    });

    const carryOver = useEffectEvent((href: string) => {
        if (play) {
            const next=play.answer?.next;
            saveLocaleHandoff(handoff,href,next?{round:next,streak:play.streak,attempt:play.attempt}:play);
        }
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
        setPicked(side);
        try {
            const answer = await playRequest<HigherLowerAnswer>({action: "guess", side, token: play.round.token}, request.signal);
            if (request.signal.aborted) return;
            setPlay({...play, streak: answer.streak, answer, selection: side});
            persist(answer.next?.token,play.attempt);
            trackQuizEvent("game_round",game,play.attempt,{source:list,levelCount:play.streak+1,score:Number(answer.correct)});
            if (play.streak === 0) trackQuizEvent("game_first_answer", game, play.attempt,{source:list});
            if (answer.streak > best) {
                setBest(answer.streak);
                try { localStorage.setItem(recordKey, String(Math.max(getBest(recordKey), answer.streak))); } catch { /* Storage disabled */ }
            }
            if (!answer.next) trackQuizEvent("game_finished", game, play.attempt, {score: answer.streak,source:list});
            if (!answer.next) focusAfterRender.current = "again";
        } catch (error) {
            if (!request.signal.aborted) setError(reason(error));
        } finally {
            if (active.current === request) {
                active.current = null;
                setBusy(false);
            }
        }
    }

    useEffect(() => {
        if (!play?.answer?.next || busy) return;
        const next = play.answer.next;
        const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? reducedRevealTime : revealTime;
        const timer = window.setTimeout(() => {
            const activeCard = document.activeElement?.closest<HTMLButtonElement>(".duel-card");
            const nextIds = [next.pair.left.id, next.pair.right.id];
            const moveFocus = activeCard && board.current?.contains(activeCard) && !nextIds.includes(Number(activeCard.dataset.demon));
            const changed = sides.filter(side => play.round.pair[side].id !== next.pair[side].id);
            const fresh = sides.every(side => !nextIds.includes(play.round.pair[side].id));
            setPlay({round: next, streak: play.streak, attempt: play.attempt,
                incoming: changed.length === 2 ? "both" : changed[0], fresh});
            setPicked(undefined);
            if (moveFocus) requestAnimationFrame(() => heading.current?.focus());
        }, delay);
        return () => window.clearTimeout(timer);
    }, [play, busy]);

    async function shareResult() {
        if (!play?.answer || play.answer.next) return;
        const path = isAppLocale(locale) ? localizePath("/higher-lower", locale) : "/higher-lower";
        const url = new URL(gameSharePath(path,list),window.location.origin).href;
        const text = t("shareText", {count: play.streak});
        if (navigator.share) {
            try {
                await navigator.share({text, url});
                trackQuizEvent("game_shared", game, play.attempt,{source:list});
                return;
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return;
            }
        }
        const full = text + "\n" + url;
        try {
            await navigator.clipboard.writeText(full);
            setShare({text: full, copied: true});
            trackQuizEvent("game_shared", game, play.attempt,{source:list});
        } catch {
            setShare({text: full, copied: false});
        }
    }

    const pair = play?.round.pair;
    const reveal = play?.answer;
    const selected = picked ?? play?.selection;
    return (
        <section className="site-width mode-shell comparison-shell" aria-labelledby="compare-title">
            <GameBackLink/>
            <ListPicker list={list} path="/higher-lower"/>
            <header className="comparison-heading">
                <div>
                    <h1 id="compare-title" className="mode-heading">{t("title")}</h1>
                    <p>{t("rules")}</p>
                </div>
                <dl className="comparison-score" aria-live="polite">
                    <div><dt>{t("streak")}</dt><dd><span key={play?.streak ?? 0} data-increased={!!play?.streak || undefined}>{fmt.number(play?.streak ?? 0)}</span></dd></div>
                    <div><dt>{t("best")}</dt><dd>{fmt.number(best)}</dd></div>
                </dl>
            </header>
            <div className="comparison-board" ref={board} aria-busy={busy}>
                {!pair ? (
                    <div className="comparison-placeholder">
                        {busy ? <p role="status">{t("loading")}</p> : <>
                            <p role="alert">{t(error ?? "network")}</p>
                            <button type="button" className={buttonClass("main")} onClick={() => void start(false)}>{t("retry")}</button>
                        </>}
                    </div>
                ) : <>
                    <h2 className="comparison-question" ref={heading} tabIndex={-1}>{t("question")}
                        <span className="comparison-versus comparison-versus--mobile" aria-hidden="true">VS</span>
                    </h2>
                    <div className="comparison-pair">
                        {sides.map(side => (
                            <DemonCard key={pair[side].id} demon={pair[side]} side={side} selected={selected === side}
                                disabled={busy || !!reveal || error === "expired"}
                                entering={!reveal && (play?.incoming === "both" || play?.incoming === side || play?.streak === 0)}
                                leaving={!!reveal?.next && reveal.next.pair[side].id !== pair[side].id}
                                retained={!reveal && !!play?.incoming && play.incoming !== "both" && play.incoming !== side}
                                result={reveal ? reveal.winner === side ? "correct" : selected === side ? "wrong" : undefined : undefined}
                                rank={reveal ? `#${fmt.number(reveal.placements[side])}` : undefined}
                                onPick={() => { if (!busy && !reveal && error !== "expired") void guess(side); }} />
                        ))}
                        <span className="comparison-versus comparison-versus--board" aria-hidden="true">VS</span>
                    </div>
                    <div className="comparison-feedback">
                        <p role="status" className="duel-feedback-line" data-result={reveal ? reveal.correct ? "correct" : "wrong" : undefined}>
                            {!reveal && play?.fresh && <strong className="duel-refresh">{t("newDuel")}</strong>}
                            {reveal && t(reveal.next ? "correct" : reveal.correct ? "cleared" : "miss", {
                                count: reveal.streak, name: pair[reveal.winner].name,
                            })}
                        </p>
                        {reveal && !reveal.next && <div className="comparison-actions">
                            <button ref={nextButton} type="button" className={buttonClass("main")} disabled={busy}
                                onClick={() => void start(true)}>{t("again")}</button>
                            <button type="button" className="comparison-action" onClick={() => void shareResult()}>{t("share")}</button>
                            <SaveScore title={t("title")} score={String(play.streak)} list={list}/>
                        </div>}
                    </div>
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
