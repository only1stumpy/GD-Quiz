import { createHash } from "node:crypto";
import type { Side, RankedDemon, Pair, PublicPair } from "./higher-lower-types";

export const STREAK_LIMIT = 50;

export function pickDemon(pool: readonly RankedDemon[], seed: string, index: number, used: readonly number[], usedRanks: readonly number[]) {
    const blocked = new Set(used);
    const ranks = new Set(usedRanks);
    // The catalog is ordered by ID. Retrying the same guess against the same catalog gives the same pair.
    const eligible = pool.filter((level) => !blocked.has(level.id) && !ranks.has(level.placement));
    const roll = createHash("sha256").update(`${seed}:${index}`).digest().readUInt32BE();
    return eligible[roll % eligible.length];
}

export function publicPair(pair: Pair): PublicPair {
    const {id, name, holder} = pair.challenger;
    return { anchor: pair.anchor, challenger: {id, name, holder} };
}

// A smaller placement number is harder. The direction always refers to the challenger.
export function isCorrect(pair: Pair, side: Side) {
    const distance = pair.challenger.placement - pair.anchor.placement;
    return side === "harder" ? distance < 0 : distance > 0;
}
