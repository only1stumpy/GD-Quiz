import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {eventFields,eventLimit} from "@/lib/round-event";
import { gameIds } from "@/lib/game-catalog";
import prisma from "@/lib/db";
import { applyRateLimit, rateLimiters } from "@/lib/ratelimit";

const MAX_BYTES = 1024;
const eventSchema = z.strictObject({
    name: z.enum(["quiz_started", "quiz_finished", "share_clicked", "seed_opened", "visit",
        "game_round", "game_link_opened",
        "game_selected", "game_started", "game_first_answer", "game_finished", "game_replayed", "game_shared"]),
    attemptId: z.uuid(),
    mode: z.enum(["easy", "normal", "hard", "custom", "friend", "site", ...gameIds]),
    language: z.enum(["en", "ru", "es", "pt", "pl", "de", "tr", "id"]),
    source: z.enum(["global","challenge","ill","direct", "internal", "google", "bing", "youtube", "reddit", "discord", "tiktok", "other"]).optional(),
    levelCount: z.number().int().min(1).max(100).optional(),
    score: z.number().int().min(0).max(100).optional(),
}).refine((event) => {
    if (event.name === "visit") return event.mode === "site" && event.source !== undefined
        && event.levelCount === undefined && event.score === undefined;
    if (event.mode === "site" || (event.source !== undefined &&
        !["global","challenge","ill"].includes(event.source))) return false;
    const isGameMode = gameIds.some((id) => id === event.mode);
    if (event.name.startsWith("game_")) {
        if (!isGameMode) return false;
        if (event.name==="game_round") return event.mode!=="classic" && event.source!==undefined &&
            event.levelCount!==undefined && event.levelCount<=eventLimit(event.mode) && event.score!==undefined && event.score<=1;
        if (event.levelCount !== undefined) return false;
        if (event.name === "game_selected") return event.score === undefined;
        if (event.mode === "classic") return false;
        return event.name === "game_finished" ? event.score !== undefined && event.score <= eventLimit(event.mode) : event.score === undefined;
    }
    if (isGameMode) return false;
    return event.name === "quiz_finished"
        ? event.score !== undefined && event.levelCount !== undefined && event.score <= event.levelCount
        : event.score === undefined;
});

async function readSmallBody(req: NextRequest) {
    const reader = req.body?.getReader();
    if (!reader) return "";
    const decoder = new TextDecoder();
    let bytes = 0;
    let body = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) return body + decoder.decode();
            bytes += value.byteLength;
            if (bytes > MAX_BYTES) {
                void reader.cancel().catch(() => {});
                return null;
            }
            body += decoder.decode(value, { stream: true });
        }
    } finally {
        reader.releaseLock();
    }
}

export async function POST(req: NextRequest) {
    const reply = (status: number) => new NextResponse(null, { status });
    if (req.headers.get("origin") !== req.nextUrl.origin) return reply(403);
    if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return reply(415);
    if (Number(req.headers.get("content-length")) > MAX_BYTES) return reply(413);

    const limited = await applyRateLimit(req, rateLimiters.events, true);
    if (limited) return limited;

    let data: unknown;
    try {
        const body = await readSmallBody(req);
        if (body === null) return reply(413);
        data = JSON.parse(body);
    } catch {
        return reply(400);
    }
    const parsed = eventSchema.safeParse(data);
    if (!parsed.success) return reply(400);

    let fields;
    try { fields=eventFields(parsed.data); } catch { return reply(400); }
    try {
        await prisma.event.createMany({
            data: [{ id: randomUUID(), ...fields }],
            skipDuplicates: true,
        });
        return reply(204);
    } catch (error) {
        // Only the Prisma error code and class: the payload stays out of the logs.
        const code = error && typeof error === "object" && "code" in error ? String(error.code) : "unknown";
        console.error("Could not store quiz event", code, error instanceof Error ? error.name : typeof error);
        return reply(503);
    }
}
