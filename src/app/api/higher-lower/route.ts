import { randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { ensureDemonlistCatalog } from "@/lib/demonlist-sync";
import { isCorrect, pickDemon, publicPair, STREAK_LIMIT } from "@/lib/higher-lower-rules";
import { openRun, sealRun, tokenPattern, RUN_DURATION, type Run } from "@/lib/higher-lower-session";
import type { HigherLowerAnswer, HigherLowerRound } from "@/lib/higher-lower-types";
import { applyRateLimit, rateLimiters } from "@/lib/ratelimit";

export const maxDuration = 40;
const limit = 6144;
const inputSchema = z.discriminatedUnion("action", [
    z.strictObject({action: z.literal("start")}),
    z.strictObject({action: z.literal("guess"), token: z.string().regex(tokenPattern), side: z.enum(["harder", "easier"])}),
]);

const getCatalog = unstable_cache(async () => {
    await ensureDemonlistCatalog();
    const rows = await prisma.demonlistLevel.findMany({
        orderBy: {id: "asc"}, select: {id: true, placement: true, name: true, holder: true},
    });
    if (rows.length < 2) throw new Error("Catalog unavailable");
    return rows;
}, ["higher-lower-catalog-v1", process.env.VERCEL_ENV || "local"], {revalidate: 300});

async function readInput(req: NextRequest) {
    if (Number(req.headers.get("content-length")) > limit) return null;
    const reader = req.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let bytes = 0;
    let body = "";
    try {
        while (true) {
            const {value, done} = await reader.read();
            if (done) return inputSchema.parse(JSON.parse(body + decoder.decode()));
            bytes += value.byteLength;
            if (bytes > limit) {
                void reader.cancel().catch(() => {});
                return null;
            }
            body += decoder.decode(value, {stream: true});
        }
    } catch {
        return null;
    } finally {
        reader.releaseLock();
    }
}

function json(data: object, status = 200) {
    return NextResponse.json(data, {status, headers: {"Cache-Control": "no-store"}});
}

export async function POST(req: NextRequest) {
    if (req.headers.get("origin") !== req.nextUrl.origin) return json({}, 403);
    if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return json({}, 415);
    const input = await readInput(req);
    if (!input) return json({}, 400);
    const limited = await applyRateLimit(req, input.action === "start" ? rateLimiters.higherLowerStart : rateLimiters.higherLowerGuess, true);
    if (limited) return limited;
    try {
        const secret = process.env.CSRF_SECRET ?? "";
        const reply = (run: Run): HigherLowerRound => ({pair: publicPair(run.pair), token: sealRun(run, secret)});
        if (input.action === "start") {
            const pool = await getCatalog();
            const seed = randomBytes(16).toString("hex");
            const anchor = pickDemon(pool, seed, 0, [], []);
            const challenger = pickDemon(pool, seed, 1, [anchor.id], [anchor.placement]);
            if (!challenger) return json({}, 503);
            return json(reply({seed, pair: {anchor, challenger}, streak: 0, expires: Date.now() + RUN_DURATION,
                used: [anchor.id, challenger.id], usedRanks: [anchor.placement, challenger.placement]}));
        }
        const run = openRun(input.token, secret, Date.now());
        if (!run) return json({}, 410);
        const correct = isCorrect(run.pair, input.side);
        const streak = run.streak + Number(correct);
        const answer: HigherLowerAnswer = {correct, streak, placement: run.pair.challenger.placement, next: null};
        if (correct && streak < STREAK_LIMIT) {
            const challenger = pickDemon(await getCatalog(), run.seed, streak + 1, run.used, run.usedRanks);
            if (challenger) answer.next = reply({...run, streak, pair: {anchor: run.pair.challenger, challenger},
                used: [...run.used, challenger.id], usedRanks: [...run.usedRanks, challenger.placement]});
        }
        return json(answer);
    } catch {
        console.error("Could not serve a Higher or Lower round");
        return json({}, 503);
    }
}
