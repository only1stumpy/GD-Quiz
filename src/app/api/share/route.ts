import { NextRequest, NextResponse } from "next/server";
import { applyRateLimit, rateLimiters } from "@/lib/ratelimit";
import { findChallenge, savePublicResult } from "@/lib/public-share";
import { publishSchema, verifyRanking } from "@/lib/share-data";

const MAX_BYTES = 2048;
function failure(status: number) {
    return new NextResponse(null, { status });
}

async function readRequest(req: NextRequest) {
    const reader = req.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let bytes = 0;
    let buffer = "";
    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) return JSON.parse(buffer + decoder.decode()) as unknown;
            bytes += value.byteLength;
            if (bytes > MAX_BYTES) {
                void reader.cancel().catch(() => {});
                return null;
            }
            buffer += decoder.decode(value, { stream: true });
        }
    } finally {
        reader.releaseLock();
    }
}

export async function POST(req: NextRequest) {
    if (req.headers.get("origin") !== req.nextUrl.origin) return failure(403);
    if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return failure(415);
    if (Number(req.headers.get("content-length")) > MAX_BYTES) return failure(413);
    let input: unknown;
    try {
        input = await readRequest(req);
    } catch {
        return failure(400);
    }
    const parsed = publishSchema.safeParse(input);
    if (!parsed.success) return failure(400);
    const limited = await applyRateLimit(req, rateLimiters.resultPublish, true);
    if (limited) return limited;
    const { seed, mode, theme, order } = parsed.data;
    try {
        const round = await findChallenge(mode, seed);
        if (!round) return failure(404);
        const verified = verifyRanking(round.levels, order);
        if (!verified) return failure(422);
        const id = await savePublicResult({ mode, seed, theme, expiresAt: round.expiresAt, ...verified });
        return id ? NextResponse.json({ id }, { status: 201, headers: { "Cache-Control": "no-store" } }) : failure(404);
    } catch {
        console.error("Could not publish GDQuiz result");
        return failure(503);
    }
}
