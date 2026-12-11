export type Side = "harder" | "easier";
export type RankedDemon = { id: number; name: string; holder: string; placement: number };
export type Pair = { anchor: RankedDemon; challenger: RankedDemon };
export type PublicPair = { anchor: RankedDemon; challenger: Omit<RankedDemon, "placement"> };
export type HigherLowerRound = { pair: PublicPair; token: string };
export type HigherLowerAnswer = {
    correct: boolean;
    streak: number;
    placement: number;
    next: HigherLowerRound | null;
};
