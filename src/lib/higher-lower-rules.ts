import { createHash } from "node:crypto";
import type { RankedDemon, Pair, Side, PublicDemon, PublicPair } from "./higher-lower-types";

export const STREAK_LIMIT = 50;

export function pickDemon(pool: readonly RankedDemon[], seed: string, index: number, used: readonly number[], usedRanks: readonly number[]) {
    const blocked = new Set(used);
    const ranks = new Set(usedRanks);
    // Ordered by ID so a repeated request against the same catalog produces the same pair.
    const eligible = pool.filter((level) => !blocked.has(level.id) && !ranks.has(level.placement));
    if (!eligible.length) return undefined;
    const roll = createHash("sha256").update(`${seed}:${index}`).digest().readUInt32BE();
    return eligible[roll % eligible.length];
}

export function duelOrder(pair: Pair, seed: string, streak: number): Record<Side, RankedDemon> {
    const mirrored = createHash("sha256").update(`sides:${seed}:${streak}`).digest()[0] % 2 === 1;
    return mirrored ? {left: pair.challenger, right: pair.anchor} : {left: pair.anchor, right: pair.challenger};
}

export function publicPair({left, right}: Record<Side, RankedDemon>): PublicPair {
    const publicLevel = ({id, name, holder, videoId}: RankedDemon): PublicDemon => ({id, name, holder, videoId});
    return {left: publicLevel(left), right: publicLevel(right)};
}
