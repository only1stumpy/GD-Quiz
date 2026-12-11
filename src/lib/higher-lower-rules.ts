import { createHash } from "node:crypto";
import { isFeaturedDuelDemon } from "./duel-featured-demons";
import type { RankedDemon, Pair, Side, PublicDemon, PublicPair } from "./higher-lower-types";

export const STREAK_LIMIT = 50;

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
    // Legacy tokens and the opening pair keep their original seeded order.
    const mirrored = pair.anchorSide ? pair.anchorSide === "right" :
        createHash("sha256").update(`sides:${seed}:${streak}`).digest()[0] % 2 === 1;
    return mirrored ? {left: pair.challenger, right: pair.anchor} : {left: pair.anchor, right: pair.challenger};
}

export function judgeDuel(pair: Record<Side, RankedDemon>, picked: Side) {
    const winner: Side = pair.left.placement < pair.right.placement ? "left" : "right";
    return {winner, correct: picked === winner, retained: pair[winner]};
}

export function nextDuelPair(
    pool: readonly RankedDemon[], seed: string, draw: number, used: readonly number[],
    usedRanks: readonly number[], result: ReturnType<typeof judgeDuel>,
): Pair | undefined {
    if (!result.correct) return;
    const challenger = pickDemon(pool, seed, draw, used, usedRanks, result.retained);
    return challenger && {anchor: result.retained, challenger, anchorSide: result.winner};
}

export function publicPair({left, right}: Record<Side, RankedDemon>): PublicPair {
    const publicLevel = ({id, name, holder, videoId}: RankedDemon): PublicDemon => ({id, name, holder, videoId});
    return {left: publicLevel(left), right: publicLevel(right)};
}
