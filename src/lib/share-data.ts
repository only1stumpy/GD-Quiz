import { z } from "zod";
import { isTheme, type Theme } from "./themes";

export const shareModes = ["easy", "normal", "hard", "custom", "friend"] as const;
const modeSchema = z.enum(shareModes);
export type ShareMode = z.infer<typeof modeSchema>;
export const seedPattern = /^[A-Za-z0-9_-]{1,100}$/;
export const shareIdPattern = /^[a-f0-9]{32}$/;
const id = z.number().int().min(1).max(2_147_483_647);
const theme = z.custom<Theme>(isTheme);
const levelSchema = z.object({ id, name: z.string().min(1).max(512), placement: z.number().int().positive() });
export const storedLevels = z.array(levelSchema).min(3).max(100);
export const publishSchema = z.strictObject({
    mode: modeSchema, seed: z.string().regex(seedPattern), theme, order: z.array(id).min(3).max(100),
});
const rowSchema = z.object({ id, name: levelSchema.shape.name, rank: z.number().int().min(1).max(100) });
export const publicResultSchema = z.object({
    mode: modeSchema, seed: z.string().regex(seedPattern), theme,
    expiresAt: z.number().int().positive(), score: z.number().int().min(0).max(100),
    rows: z.array(rowSchema).min(3).max(100),
});
export type PublicResult = z.infer<typeof publicResultSchema>;

export function isShareMode(mode: string): mode is ShareMode {
    return modeSchema.safeParse(mode).success;
}

export function verifyRanking(levels: z.infer<typeof storedLevels>, order: number[]) {
    if (order.length !== levels.length || new Set(order).size !== levels.length) return null;
    const canonical = new Map([...levels].sort((a, b) => a.placement - b.placement)
        .map(({ id, name }, index) => [id, { id, name, rank: index + 1 }]));
    if (canonical.size !== levels.length) return null;
    const rows = order.flatMap(id => {
        const level = canonical.get(id);
        return level ? [level] : [];
    });
    if (rows.length !== levels.length) return null;
    return { rows, score: rows.filter(({ rank }, index) => rank === index + 1).length };
}

export function maskedResultRows(rows: ReadonlyArray<{ rank: number }>) {
    // Only position validity reaches the artwork, never names, IDs, or correct positions.
    return rows.slice(0, 3).map(({ rank }, index) => ({ correct: rank === index + 1 }));
}
