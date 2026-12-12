import {alternatePool} from "@/lib/alternate-pool";
import { randomBytes } from "node:crypto";
import { unstable_cache } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { ensureDemonlistCatalog } from "@/lib/demonlist-sync";
import { duelOrder, judgeDuel, newCards, nextDuelPair, publicPair } from "@/lib/higher-lower-rules";
import { duelRound, openRun, resumeRun, sealRun, tokenPattern, RUN_DURATION, type Run } from "@/lib/higher-lower-session";
import { STREAK_LIMIT } from "@/lib/higher-lower-types";
import type { HigherLowerAnswer, HigherLowerRound, RankedDemon } from "@/lib/higher-lower-types";
import { applyRateLimit, rateLimiters, redis } from "@/lib/ratelimit";
import { createAnswerLock } from "@/lib/answer-lock";

const claimAnswer = createAnswerLock(redis);

export const maxDuration = 40;
const limit = 6144;
const inputSchema = z.discriminatedUnion("action", [
    z.strictObject({action:z.literal("resume"), token:z.string().regex(tokenPattern),list:z.enum(["global","challenge","ill"])}),
    z.strictObject({action: z.literal("start"), list:z.enum(["global","challenge","ill"]).optional()}),
    z.strictObject({action: z.literal("guess"), token: z.string().regex(tokenPattern), side: z.enum(["left", "right"])}),
]);

const getCatalog = unstable_cache(async () => {
    await ensureDemonlistCatalog();
    const rows = await prisma.$queryRaw<(Omit<RankedDemon, "videoId"> & {verification: string | null})[]>`
        SELECT id, placement, name, holder, payload->>'verification_url' AS verification
        FROM demonlist_levels ORDER BY id ASC
    `;
    if (rows.length < 2) throw new Error("Catalog unavailable");
    return rows.map(({verification, ...level}): RankedDemon => ({
        ...level, videoId: verification?.match(/^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/)?.[1],
    }));
}, ["higher-lower-duel-catalog-v2", process.env.VERCEL_ENV || "local"], {revalidate: 300});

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
        const reply = (run: Run): HigherLowerRound => ({pair: publicPair(duelOrder(run.pair, run.seed, run.streak)), token: sealRun(run, secret)});
        if(input.action==="resume"){
            const run=resumeRun(input.token,secret,Date.now(),input.list);
            return run?json({round:reply(run),streak:run.streak}):json({},410);
        }
        if (input.action === "start") {
            const pool = input.list && input.list!=="global"?alternatePool(input.list):await getCatalog();
            const seed = randomBytes(16).toString("hex");
            const pair = nextDuelPair(pool, seed, 0, [], []);
            if (!pair) return json({}, 503);
            const {anchor, challenger} = pair;
            return json(reply({seed, list:input.list, pair, streak: 0, expires: Date.now() + RUN_DURATION,
                used: [anchor.id, challenger.id], usedRanks: [anchor.placement, challenger.placement]}));
        }
        const run = openRun(input.token, secret, Date.now());
        if (!run) return json({}, 410);
        // Keyed by run and duel: resume re-seals the same duel under a new token.
        const side = await claimAnswer("duel", duelRound(run), input.side, (run.expires - Date.now()) / 1000);
        if (side !== "left" && side !== "right") return json({}, 503);
        const ordered = duelOrder(run.pair, run.seed, run.streak);
        const {left, right} = ordered;
        const result = judgeDuel(ordered, side);
        const {winner, correct} = result;
        const streak = run.streak + Number(correct);
        const answer: HigherLowerAnswer = {correct, winner, streak, placements: {left: left.placement, right: right.placement}, next: null};
        if (correct && streak < STREAK_LIMIT) {
            const pool=run.list && run.list!=="global"?alternatePool(run.list):await getCatalog();
            const pair = nextDuelPair(pool, run.seed, streak, run.used, run.usedRanks, result, run.pair);
            if (pair) {
                const added = newCards(pair);
                answer.next = reply({...run, streak, pair,
                    used: [...run.used, ...added.map(x => x.id)],
                    usedRanks: [...run.usedRanks, ...added.map(x => x.placement)]});
            }
        }
        return json(answer);
    } catch {
        console.error("Could not serve a Higher or Lower round");
        return json({}, 503);
    }
}
