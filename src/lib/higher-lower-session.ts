import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import type { Pair } from "./higher-lower-types";

const VERSION = "gdquiz/higher-lower/v2";
const NONCE_SIZE = 12;
const TAG_SIZE = 16;
export const RUN_DURATION = 45 * 60 * 1000;

export type Run = {
    list?: "global"|"challenge"|"ill";
    pair: Pair;
    seed: string;
    expires: number;
    used: number[];
    usedRanks: number[];
    streak: number;
};

export const tokenPattern = /^[A-Za-z0-9_-]{40,5500}$/;

function key(secret: string) {
    if (!secret) throw new Error("Higher or Lower signing secret is not configured");
    return createHmac("sha256", secret).update(VERSION).update(process.env.VERCEL_ENV === "preview" ? ":preview" : ":site").digest();
}

// Keep both placements out of browser state. No PII or durable player IDs are stored.
export function sealRun(run: Run, secret: string) {
    const nonce = randomBytes(NONCE_SIZE);
    const cipher = createCipheriv("aes-256-gcm", key(secret), nonce);
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(run), "utf8"), cipher.final()]);
    return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]).toString("base64url");
}

/** Identifies one duel of one run. A wrong answer ends the run, so the streak numbers the duels. */
export function duelRound(run: Run) {
    return `${run.seed}:${run.streak}`;
}

export function resumeRun(token:string, secret:string, now:number, list:NonNullable<Run["list"]>){
    const run=openRun(token,secret,now);
    return run && (run.list??"global")===list ? run : null;
}

export function openRun(token: string, secret: string, now: number): Run | null {
    if (!tokenPattern.test(token)) return null;
    const material = key(secret);
    try {
        const data = Buffer.from(token, "base64url");
        if (data.toString("base64url") !== token) return null;
        const decipher = createDecipheriv("aes-256-gcm", material, data.subarray(0, NONCE_SIZE));
        decipher.setAuthTag(data.subarray(NONCE_SIZE, NONCE_SIZE + TAG_SIZE));
        const clear = Buffer.concat([decipher.update(data.subarray(NONCE_SIZE + TAG_SIZE)), decipher.final()]);
        const run = JSON.parse(clear.toString("utf8")) as Run;
        return run.expires > now ? run : null;
    } catch {
        return null;
    }
}
