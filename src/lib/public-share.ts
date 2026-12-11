import { createHmac } from "node:crypto";
import { cache } from "react";
import prisma from "@/lib/db";
import { redis } from "@/lib/ratelimit";
import { isShareMode, publicResultSchema, seedPattern, shareIdPattern, storedLevels, type PublicResult } from "@/lib/share-data";

const prefix = `gdquiz:public-result:v1:${process.env.VERCEL_ENV ?? "local"}:`;

export const findChallenge = cache(async (mode: string, seed: string) => {
    if (!isShareMode(mode) || !seedPattern.test(seed)) return null;
    const record = await prisma.seed.findFirst({
        where: { seed, mode, expiresAt: { gt: new Date() } },
        select: { levels: true, expiresAt: true },
    });
    if (!record) return null;
    const levels = storedLevels.safeParse(record.levels);
    return levels.success ? { levels: levels.data, expiresAt: record.expiresAt.getTime() } : null;
});

export async function savePublicResult(result: PublicResult) {
    const ttl = Math.floor((result.expiresAt - Date.now()) / 1000);
    if (ttl < 1) return null;
    // Deterministic per immutable snapshot, so repeated shares do not consume more storage.
    const secret = process.env.CSRF_SECRET;
    if (!secret) throw new Error("Missing share signing secret");
    const id = createHmac("sha256", secret).update("gdquiz:result:v1:").update(JSON.stringify(result)).digest("hex").slice(0, 32);
    await redis.set(prefix + id, result, { ex: ttl, nx: true });
    return id;
}

export const getPublicResult = cache(async (id: string) => {
    if (!shareIdPattern.test(id)) return null;
    const parsed = publicResultSchema.safeParse(await redis.get(prefix + id));
    return parsed.success && parsed.data.expiresAt > Date.now() ? parsed.data : null;
});
