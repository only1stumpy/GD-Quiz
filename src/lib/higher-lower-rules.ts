import { createHash } from "node:crypto";
import { isFeaturedDuelDemon } from "./duel-featured-demons";
import type { RankedDemon, Pair, Side, PublicDemon, PublicPair } from "./higher-lower-types";

import { STREAK_LIMIT } from "./higher-lower-types";

const FEATURED_DRAW_SHARE = 0.60;

export function pickDemon(
    pool: readonly RankedDemon[], seed: string, index: number,
    used: readonly number[], usedRanks: readonly number[], opponent?: RankedDemon,
) {
    const blocked = new Set(used);
    const ranks = new Set(usedRanks);
    // Ordered by ID so a repeated request against the same catalog produces the same pair.
    const eligible = pool.filter((level) => !blocked.has(level.id) && !ranks.has(level.placement));
    if (!eligible.length) return undefined;
    const featured = eligible.filter(isFeaturedDuelDemon);
    const roll = createHash("sha256").update(`draw:v2:${seed}:${index}`).digest();
    // Deliberately keep the broader list in rotation, without pairing two deep cuts
    // if an eligible featured opponent exists. The draw never changes the ranking.
    const needsFeatured = opponent !== undefined && !isFeaturedDuelDemon(opponent);
    const preferFeatured = needsFeatured || roll.readUInt32BE(0) / 0x100000000 < FEATURED_DRAW_SHARE;
    const candidates = preferFeatured && featured.length > 0 ? featured : eligible;
    return candidates[roll.readUInt32BE(4) % candidates.length];
}

export function duelOrder(pair: Pair, seed: string, streak: number): Record<Side, RankedDemon> {
    // Honor explicit sides on older runs. New rounds independently shuffle both sides.
    const mirrored = pair.anchorSide ? pair.anchorSide === "right" :
        createHash("sha256").update(`sides:${seed}:${streak}`).digest()[0] % 2 === 1;
    return mirrored ? {left: pair.challenger, right: pair.anchor} : {left: pair.anchor, right: pair.challenger};
}

export function judgeDuel(pair: Record<Side, RankedDemon>, picked: Side) {
    const winner: Side = pair.left.placement < pair.right.placement ? "left" : "right";
    return {winner, correct: picked === winner, retained: pair[winner]};
}

// Soft difficulty depends only on correct answers, never on the chosen side.
// See DUEL.md for boundaries, retention and the sparse-catalog fallback.
export function duelGap(streak: number) {
    return streak < 5 ? 500 : streak < 10 ? 250 : streak < 15 ? 100 :
        streak < 20 ? 50 : streak < 30 ? 25 : streak < 50 ? 10 : 5;
}

export function nextDuelPair(
    pool: readonly RankedDemon[], seed: string, streak: number, used: readonly number[],
    usedRanks: readonly number[], result?: ReturnType<typeof judgeDuel>, previous?: Pair,
): Pair | undefined {
    if (streak >= STREAK_LIMIT || (result && !result.correct)) return;
    const gap = duelGap(streak);
    const ids = new Set(used), ranks = new Set(usedRanks);
    const fresh = pool.filter(x => !ids.has(x.id) && !ranks.has(x.placement));
    function challenge(anchor: RankedDemon, anchorWins: number): Pair | undefined {
        const nearby = fresh.filter(x => x.id !== anchor.id && x.placement !== anchor.placement &&
            Math.abs(x.placement - anchor.placement) <= gap);
        const top = anchor.placement <= 5 ? nearby.filter(x => x.placement <= 5) : [];
        const challenger = pickDemon(top.length ? top : nearby, seed, streak * 2 + 1, [], [], anchor);
        if (challenger) return {anchor, challenger, anchorWins};
    }
    if (result) {
        const wins = previous?.anchor.id === result.retained.id ? (previous.anchorWins ?? 0) + 1 : 1;
        if (wins < 3) {
            const next = challenge(result.retained, wins);
            if (next) return next;
        }
    }
    // Retire both cards at three wins or if no close challenger remains.
    // Exclude isolated ranks before drawing to avoid retries and never widen the gap.
    const places = [...new Set(fresh.map(x => x.placement))].sort((a,b) => a-b);
    const viable = new Set(places.filter((rank,i) =>
        rank - places[i-1] <= gap || places[i+1] - rank <= gap));
    const anchor = pickDemon(fresh.filter(x => viable.has(x.placement)), seed, streak * 2, [], []);
    return anchor && challenge(anchor, 0);
}

export function newCards(pair: Pair) {
    return pair.anchorWins ? [pair.challenger] : [pair.anchor, pair.challenger];
}

export function publicPair({left, right}: Record<Side, RankedDemon>): PublicPair {
    const publicLevel = ({id, name, holder, videoId}: RankedDemon): PublicDemon => ({id, name, holder, videoId});
    return {left: publicLevel(left), right: publicLevel(right)};
}
