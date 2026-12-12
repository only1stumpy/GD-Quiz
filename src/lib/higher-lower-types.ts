export const STREAK_LIMIT = 100;
export type Side = "left" | "right";
export type RankedDemon = { id: number; name: string; holder: string; placement: number; videoId?: string };
export type Pair = { anchor: RankedDemon; challenger: RankedDemon; anchorSide?: Side; anchorWins?: number };
export type PublicDemon = Pick<RankedDemon, "id" | "name" | "holder" | "videoId">;
export type PublicPair = Record<Side, PublicDemon>;
export type HigherLowerRound = { pair: PublicPair; token: string };
export type HigherLowerAnswer = {
    correct: boolean;
    winner: Side;
    streak: number;
    placements: Record<Side, number>;
    next: HigherLowerRound | null;
};
