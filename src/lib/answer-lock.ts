import { createHash } from "node:crypto";

/** The two Redis commands the lock needs. Tests pass an in-memory store. */
export type AnswerStore = {
    set(key: string, value: string, options: { nx: true; ex: number }): Promise<unknown>;
    get(key: string): Promise<unknown>;
};

/**
 * Game tokens are stateless, so a player could send the same round again with
 * another answer to undo a miss. The first accepted answer is recorded per round and
 * returned for every later request for that round, so the round is always judged on it.
 * This also lets a player whose response was lost continue from the answer that counted.
 *
 * `round` must name the round, not the token: a run can be re-sealed (for example when
 * a duel is resumed) and then the same round arrives under a different token.
 * Cost: one SET per judged answer, plus one GET only when the round was already answered.
 */
export function createAnswerLock(store: AnswerStore, scope = process.env.VERCEL_ENV ?? "local") {
    return async function claimAnswer(game: string, round: string, answer: string, ttlSeconds: number) {
        const key = `gdquiz:answer:v2:${scope}:${game}:${createHash("sha256").update(round).digest("base64url")}`;
        const ttl = Math.max(60, Math.min(Math.ceil(ttlSeconds), 2 * 86400));
        // Prefixed so the Redis client does not deserialize numeric answers into numbers.
        if (await store.set(key, "a:" + answer, { nx: true, ex: ttl }) === "OK") return answer;
        const stored = await store.get(key);
        if (typeof stored !== "string" || !stored.startsWith("a:")) throw new Error("Answer lock unavailable");
        return stored.slice(2);
    };
}
