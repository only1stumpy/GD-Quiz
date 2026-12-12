"use client";

import {
    useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject,
} from "react";
import { beforeLocaleSwitch, saveLocaleHandoff, takeLocaleHandoff } from "@/lib/locale-switch";
import {lists,type ListId} from "@/lib/lists";
import {useTranslations} from "next-intl";

type TopDemon = { id: number; placement: number; name: string };

const rankTints = ["violet", "gold", "aqua"] as const;
const ranked = [0, 1, 2];
const shuffled = [2, 1, 0];
const demoSwaps = [[1, 2, 0], [1, 0, 2], ranked];
const swapDuration = 620;
const cardStagger = 34;
const swapInterval = swapDuration + (ranked.length - 1) * cardStagger + 80;

// Schedule each beat from the previous one so a backgrounded tab cannot batch all swaps.
function playRankingDemo(
    timer: { current: number },
    onSwap: (order: number[]) => void,
    onFinish: () => void,
) {
    let beat = 0;
    const advance = () => {
        if (beat === demoSwaps.length) {
            onFinish();
            return;
        }
        onSwap(demoSwaps[beat++]);
        timer.current = window.setTimeout(advance, swapInterval);
    };
    timer.current = window.setTimeout(advance, 780);
}

export function useHomeReveals<T extends HTMLElement>(skipIntro: boolean) {
    const container = useRef<T>(null);

    useEffect(() => {
        const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
        if (skipIntro || !motion.matches || !("IntersectionObserver" in window)) return;
        const groups = container.current?.querySelectorAll<HTMLElement>("[data-home-reveal]");
        if (!groups?.length) return;
        const observer = new IntersectionObserver((entries) => {
            for (const { target, isIntersecting } of entries) {
                if (!isIntersecting) continue;
                target.setAttribute("data-home-revealed", "");
                observer.unobserve(target);
            }
        }, { threshold: 0.13 });
        groups.forEach((target) => observer.observe(target));
        return () => observer.disconnect();
    }, [skipIntro]);

    return container;
}

function resetTilt(ref: RefObject<HTMLDivElement | null>) {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute("data-tilting");
    ["--rx", "--ry", "--glare-x", "--glare-y"].forEach((key) => el.style.removeProperty(key));
}

export function HomeMotion({ replayLabel, skipIntro, podiums }: { replayLabel: string; skipIntro: boolean; podiums:Record<ListId,TopDemon[]> }) {
    const [globalTop, setLevels] = useState<TopDemon[]>(podiums.global);
    const [source,setSource]=useState<ListId>("global");
    const t=useTranslations("arcade");
    const levels=source==="global"?globalTop:podiums[source];
    const hasLevels = levels.length===3;
    const [order, setOrder] = useState(shuffled);
    const [isRanked, setIsRanked] = useState(false);
    const [effectsKey, setEffectsKey] = useState(0);
    const staticIntro = skipIntro && effectsKey === 0;
    const visibleOrder = staticIntro ? ranked : order;
    const showChecks = hasLevels && (staticIntro || isRanked);
    const carriedTop = useRef<TopDemon[] | undefined>(undefined);
    const stage = useRef<HTMLDivElement>(null);
    const deck = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLOListElement>(null);
    const positions = useRef(new Map<string, number>());
    const moves = useRef<Animation[]>([]);
    const timer = useRef<number>(0);
    const frame = useRef<number>(0);
    const hasMotion = useRef(false);
    const canTilt = useRef(false);
    const observer = useRef<IntersectionObserver | null>(null);

    const captureTop = useEffectEvent((href: string) => {
        saveLocaleHandoff("home-top", href, globalTop);
        saveLocaleHandoff("home-list", href, source);
    });
    useEffect(() => {
        const capture = (event: Event) => captureTop((event as CustomEvent<string>).detail);
        window.addEventListener(beforeLocaleSwitch, capture);
        return () => window.removeEventListener(beforeLocaleSwitch, capture);
    }, []);

    useLayoutEffect(() => {
        carriedTop.current ??= takeLocaleHandoff<TopDemon[]>("home-top");
        if (carriedTop.current) setLevels(carriedTop.current);
        const saved=takeLocaleHandoff<ListId>("home-list");
        if(saved&&Object.hasOwn(lists,saved))setSource(saved);
    }, []);

    useEffect(() => {
        if (carriedTop.current) return;
        const controller = new AbortController();
        const loadTop = async () => {
            try {
                const response = await fetch("/api/demonlist/top", { signal: controller.signal });
                if (!response.ok) return;
                const { levels: top } = await response.json() as { levels: TopDemon[] };
                if (!controller.signal.aborted && top.length === ranked.length) setLevels(top);
            } catch {
                // An upstream error must not block the quiz or invent a ranking.
            }
        };
        void loadTop();
        return () => controller.abort();
    }, []);

    useLayoutEffect(() => {
        const tiles = Array.from(list.current?.querySelectorAll<HTMLElement>("[data-rank-card]") ?? []);
        const nextPositions = new Map(tiles.map((tile) => [tile.dataset.rankCard!, tile.offsetTop]));
        moves.current.forEach((animation) => animation.cancel());
        moves.current = [];
        if (!staticIntro && hasMotion.current && typeof Element.prototype.animate === "function") {
            for (const [i, tile] of tiles.entries()) {
                const name = tile.dataset.rankCard!;
                const before = positions.current.get(name);
                const after = nextPositions.get(name)!;
                if (before === undefined || before === after) continue;
                const delta = before - after;
                const direction = delta > 0 ? 1 : -1;
                moves.current.push(tile.animate([
                    { transform: `translate3d(0, ${delta}px, 0)`, offset: 0 },
                    { transform: `translate3d(${direction * 12}px, ${delta * 0.58}px, 0) scale(1.035)`, offset: 0.28 },
                    { transform: "translate3d(0,0,0) scale(1)", offset: 1 },
                ], { duration: swapDuration, delay: i * cardStagger, easing: "cubic-bezier(.19,.72,.23,1)", fill: "backwards" }));
            }
        }
        positions.current = nextPositions;
    }, [visibleOrder, levels, staticIntro]);

    useEffect(() => {
        if (!hasLevels) return;
        const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
        const fine = window.matchMedia("(min-width: 48rem) and (hover: hover) and (pointer: fine)");
        const apply = () => {
            canTilt.current = fine.matches && motion.matches;
            hasMotion.current = motion.matches;
            if (!canTilt.current) resetTilt(deck);
            if (!hasMotion.current) {
                observer.current?.disconnect();
                observer.current = null;
                window.clearTimeout(timer.current);
                moves.current.forEach((move) => move.cancel());
                setOrder(ranked);
                setIsRanked(true);
            }
        };
        apply();
        motion.addEventListener?.("change", apply);
        fine.addEventListener?.("change", apply);
        if (!skipIntro && hasMotion.current && stage.current) {
            const start = () => playRankingDemo(timer, setOrder, () => setIsRanked(true));
            if ("IntersectionObserver" in window) {
                observer.current = new IntersectionObserver((entries) => {
                    if (!observer.current || !entries.some((entry) => entry.isIntersecting)) return;
                    observer.current.disconnect();
                    observer.current = null;
                    start();
                }, { threshold: 0.25 });
                observer.current.observe(stage.current);
            } else {
                start();
            }
        }
        return () => {
            observer.current?.disconnect();
            observer.current = null;
            motion.removeEventListener?.("change", apply);
            fine.removeEventListener?.("change", apply);
            window.clearTimeout(timer.current);
            cancelAnimationFrame(frame.current);
            moves.current.forEach((animation) => animation.cancel());
        };
    }, [hasLevels, skipIntro]);

    function replay() {
        if (!hasLevels || !hasMotion.current) return;
        observer.current?.disconnect();
        observer.current = null;
        window.clearTimeout(timer.current);
        moves.current.forEach((move) => move.cancel());
        positions.current.clear();
        setOrder(shuffled);
        setIsRanked(false);
        setEffectsKey((key) => key + 1);
        playRankingDemo(timer, setOrder, () => setIsRanked(true));
    }

    function onPointerMove(event: PointerEvent<HTMLDivElement>) {
        if (!canTilt.current || event.pointerType === "touch" || !stage.current || !deck.current) return;
        const { clientX, clientY } = event;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
            if (!canTilt.current || !stage.current || !deck.current) return;
            const bounds = stage.current.getBoundingClientRect();
            const x = Math.max(-1, Math.min(1, 2 * ((clientX - bounds.left) / Math.max(1, bounds.width)) - 1));
            const y = Math.max(-1, Math.min(1, 2 * ((clientY - bounds.top) / Math.max(1, bounds.height)) - 1));
            deck.current.setAttribute("data-tilting", "");
            deck.current.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
            deck.current.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
            deck.current.style.setProperty("--glare-x", `${(x * 30).toFixed(1)}%`);
            deck.current.style.setProperty("--glare-y", `${(y * 27).toFixed(1)}%`);
        });
    }

    return (
        <div
            className="hero-showcase"
            data-skip-demo-intro={staticIntro || undefined}
            ref={stage}
            onPointerMove={onPointerMove}
            onPointerLeave={() => {
                cancelAnimationFrame(frame.current);
                resetTilt(deck);
            }}
        >
            <div className="hero-deck-atmosphere" key={effectsKey} aria-hidden="true">
                <span className="hero-orbit hero-orbit--outer" />
                <span className="hero-orbit hero-orbit--inner" />
                <span className="hero-orbit-hit" />
            </div>
            <div className="hero-deck-tilt" ref={deck}>
                <div className="glass-display">
                    <div className="glass-display-top" aria-hidden="true">
                        <span>{lists[source]} / Top 3</span>
                        <span className="glass-display-dots"><i /><i /><i /></span>
                    </div>
                    <div className="hero-deck-glare" aria-hidden="true" />
                    <div className="hero-deck-sweep" key={`sweep-${effectsKey}`} aria-hidden="true" />
                    {levels && <ol className="sr-only" aria-live="polite" aria-label={lists[source]+" Top 3"}>
                        {levels.map(({id, name}) => <li key={id}>{name}</li>)}
                    </ol>}
                    <ol className="glass-demo-list" ref={list} aria-hidden="true" data-ranked={showChecks}>
                        {visibleOrder.map((key, rank) => {
                            const level = levels?.[key];
                            const id = level?.id ?? -(key + 1);
                            return (
                                <li key={source+id} data-rank-card={source+id} data-rank-tint={rankTints[key]}>
                                    <span className="demo-rank">0{rank + 1}</span>
                                    <span className="demo-icon">{level ? Array.from(level.name)[0].toUpperCase() : "·"}</span>
                                    <strong className="min-w-0 truncate" title={level?.name}>{level?.name ?? "—"}</strong>
                                    <span className="demo-grip">
                                        {showChecks ? (
                                            <span className="demo-check">
                                                <svg viewBox="0 0 16 16" fill="none">
                                                    <path d="m3.2 8.2 3 3.1L12.8 4.8" pathLength="1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                </svg>
                                            </span>
                                        ) : (
                                            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                                <path d="M3 4h8M3 7h8M3 10h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                                            </svg>
                                        )}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <div className="hero-deck-controls">
                        <div className="hero-lists" role="group" aria-label={t("list")}>
                            {(["global","challenge","ill"] as const).map(id=>
                                <button type="button" key={id} aria-label={lists[id]} aria-pressed={source===id}
                                    onClick={()=>{if(source!==id){setSource(id);replay()}}}>
                                    {id==="global"?"Global":id==="challenge"?"Challenge":"ILL"}
                                </button>)}
                        </div>
                        <button type="button" className="hero-replay" onClick={replay} disabled={!hasLevels} aria-label={replayLabel} title={replayLabel}>
                            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                <path d="M2.5 7a5.5 5.5 0 1 1 1.25 4.5M2.5 3v4.25h4.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
