import "server-only";
import { createHash } from "node:crypto";
import { redis } from "@/lib/ratelimit";

const scope = process.env.VERCEL_ENV ?? "local";

/**
 * Game tokens are stateless, so an older token could be sent again with another
 * answer to undo a miss. The first accepted answer is recorded per token and returned
 * for every later request with that token, so the round is always judged on it. This
 * also lets a player whose response was lost continue from the answer that counted.
 */
export async function claimAnswer(game: string, token: string, answer: string, ttlSeconds: number) {
    const key = `gdquiz:answer:v1:${scope}:${game}:${createHash("sha256").update(token).digest("base64url")}`;
    // Prefixed so the client does not deserialize numeric answers into numbers.
    const ttl = Math.max(60, Math.min(Math.ceil(ttlSeconds), 2 * 86400));
    if (await redis.set(key, "a:" + answer, { nx: true, ex: ttl }) === "OK") return answer;
    const stored = await redis.get(key);
    if (typeof stored !== "string" || !stored.startsWith("a:")) throw new Error("Answer lock unavailable");
    return stored.slice(2);
}
