"use client";

import {
    useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject,
} from "react";

const levels = [
    { name: "Grief", mark: "G", tint: "violet" },
    { name: "The Golden", mark: "T", tint: "gold" },
    { name: "Acu", mark: "A", tint: "aqua" },
] as const;
const ranked = [0, 1, 2];
const shuffled = [2, 1, 0];
const demoSwaps = [[1, 2, 0], [1, 0, 2], ranked];
const swapDuration = 620;
const cardStagger = 34;
const swapInterval = swapDuration + (levels.length - 1) * cardStagger + 80;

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

export function useHomeReveals<T extends HTMLElement>() {
    const container = useRef<T>(null);

    useEffect(() => {
        const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
        if (!motion.matches || !("IntersectionObserver" in window)) return;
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
    }, []);

    return container;
}

function resetTilt(ref: RefObject<HTMLDivElement | null>) {
    const el = ref.current;
    if (!el) return;
    el.removeAttribute("data-tilting");
    ["--rx", "--ry", "--glare-x", "--glare-y"].forEach((key) => el.style.removeProperty(key));
}

export function HomeMotion({ replayLabel }: { replayLabel: string }) {
    const [order, setOrder] = useState(shuffled);
    const [isRanked, setIsRanked] = useState(false);
    const [effectsKey, setEffectsKey] = useState(0);
    const stage = useRef<HTMLDivElement>(null);
    const deck = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLOListElement>(null);
    const positions = useRef(new Map<string, number>());
    const moves = useRef<Animation[]>([]);
    const timer = useRef<number>(0);
    const frame = useRef<number>(0);
    const hasMotion = useRef(false);
    const canTilt = useRef(false);

    useLayoutEffect(() => {
        const tiles = Array.from(list.current?.querySelectorAll<HTMLElement>("[data-rank-card]") ?? []);
        const nextPositions = new Map(tiles.map((tile) => [tile.dataset.rankCard!, tile.offsetTop]));
        moves.current.forEach((animation) => animation.cancel());
        moves.current = [];
        if (hasMotion.current && typeof Element.prototype.animate === "function") {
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
    }, [order]);

    useEffect(() => {
        const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
        const fine = window.matchMedia("(min-width: 48rem) and (hover: hover) and (pointer: fine)");
        const apply = () => {
            canTilt.current = fine.matches && motion.matches;
            hasMotion.current = motion.matches;
            if (!canTilt.current) resetTilt(deck);
            if (!hasMotion.current) {
                window.clearTimeout(timer.current);
                moves.current.forEach((move) => move.cancel());
                setOrder(ranked);
                setIsRanked(true);
            }
        };
        apply();
        motion.addEventListener?.("change", apply);
        fine.addEventListener?.("change", apply);
        if (hasMotion.current) {
            playRankingDemo(timer, setOrder, () => setIsRanked(true));
        }
        return () => {
            motion.removeEventListener?.("change", apply);
            fine.removeEventListener?.("change", apply);
            window.clearTimeout(timer.current);
            cancelAnimationFrame(frame.current);
            moves.current.forEach((animation) => animation.cancel());
        };
    }, []);

    function replay() {
        window.clearTimeout(timer.current);
        if (!hasMotion.current) return;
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
                        <span>GDQuiz / Demonlist</span>
                        <span className="glass-display-dots"><i /><i /><i /></span>
                    </div>
                    <div className="hero-deck-glare" aria-hidden="true" />
                    <div className="hero-deck-sweep" key={`sweep-${effectsKey}`} aria-hidden="true" />
                    <ol className="glass-demo-list" ref={list} aria-hidden="true" data-ranked={isRanked}>
                        {order.map((key, rank) => {
                            const level = levels[key];
                            return (
                                <li key={level.name} data-rank-card={level.name} data-rank-tint={level.tint}>
                                    <span className="demo-rank">0{rank + 1}</span>
                                    <span className="demo-icon">{level.mark}</span>
                                    <strong>{level.name}</strong>
                                    <span className="demo-grip">
                                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                                            {isRanked
                                                ? <path d="m2.75 7 2.7 2.6 5.8-5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                                : <path d="M3 4h8M3 7h8M3 10h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />}
                                        </svg>
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    <div className="hero-deck-controls">
                        <button type="button" className="hero-replay" onClick={replay} aria-label={replayLabel} title={replayLabel}>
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
