export type Difficulty = "easy" | "normal" | "hard" | "custom";

export const FIXED_LEVEL_COUNTS = { easy: 5, normal: 10, hard: 10 } as const satisfies Record<Exclude<Difficulty, "custom">, number>;

export const DEFAULT_CUSTOM_LEVEL_COUNT = FIXED_LEVEL_COUNTS.normal;
