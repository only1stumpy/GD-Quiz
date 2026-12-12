import {alternatePool} from "@/lib/alternate-pool";
import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "@/lib/db";
import { ensureDemonlistCatalog } from "@/lib/demonlist-sync";
import { applyRateLimit, rateLimiters } from "@/lib/ratelimit";
import { validateCsrfToken } from "@/lib/csrf";
import { chooseSeedLevels } from "@/lib/seed-generator";
import { FIXED_LEVEL_COUNTS } from "@/types/difficulty";

export const maxDuration = 40;

const position = z.number().int().positive().max(100_000);
const list=z.enum(["global","challenge","ill"]).optional();
const schema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("easy"),list }),
  z.strictObject({ mode: z.literal("normal"),list }),
  z.strictObject({ mode: z.literal("hard"),list }),
  z.strictObject({ mode: z.literal("custom"), list,count: z.number().int().min(3).max(100), low: position, high: position }),
  z.strictObject({ mode: z.literal("friend"), list,levelIds: z.array(z.number().int().positive().max(2_147_483_647)).min(3).max(100) }),
]);

function failure(status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status });
}

async function readSmallJson(req: NextRequest) {
  const limit = 2048;
  if (Number(req.headers.get("content-length")) > limit) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode()) as unknown;
      bytes += value.byteLength;
      if (bytes > limit) {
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
  const rateLimited = await applyRateLimit(req, rateLimiters.seedCreate);
  if (rateLimited) return rateLimited;
  if (!validateCsrfToken(req)) return failure(403, "Invalid CSRF token");
  let data: unknown;
  try {
    data = await readSmallJson(req);
  } catch {
    return failure(400, "Invalid JSON");
  }
  const checked = schema.safeParse(data);
  if (!checked.success) return failure(400, "Invalid input");
  const input = checked.data;
  const { mode } = input;

  if (mode === "friend" && new Set(input.levelIds).size !== input.levelIds.length) return failure(400, "Duplicate levels");
  if (mode === "custom" && input.low > input.high) return failure(400, "Invalid range");
  const count = mode === "custom" ? input.count : mode === "friend" ? input.levelIds.length : FIXED_LEVEL_COUNTS[mode];
  try {
    const external=input.list && input.list!=="global"?alternatePool(input.list).filter(x=>x.videoId &&
      (input.mode!=="custom" || (x.placement>=input.low&&x.placement<=input.high)) &&
      (input.mode!=="friend" || input.levelIds.includes(x.id))):null;
    if(!external)await ensureDemonlistCatalog();
    const where = mode === "custom"
      ? { placement: { gte: input.low, lte: input.high } }
      : mode === "friend" ? { id: { in: input.levelIds } } : undefined;
    const candidates = external ?? await prisma.demonlistLevel.findMany({
      where, select: { id: true, placement: true },
    });
    if (candidates.length < count) return failure(422, "Not enough playable levels in this selection");

    for (let retry = 0; retry < 3; retry++) {
      const seed = randomBytes(9).toString("base64url");
      const selection = chooseSeedLevels(seed, mode, candidates, count);
      if (selection.length < count) return failure(422, "Not enough playable levels in this selection");
      const levels = external ?? await prisma.demonlistLevel.findMany({
        where: { id: { in: selection.map(({ id }) => id) } },
        select: { id: true, placement: true, payload: true },
      });
      const byId = new Map(levels.map((level) => [level.id, level]));
      const resolved = selection.map(({ id }) => byId.get(id));
      // Catalog may be refreshed between the two reads. Never save a partial or mixed ranking.
      if (resolved.some((row, i) => !row || row.placement !== selection[i].placement)) continue;
      try {
        const snapshot = resolved.map((row) => row!.payload);
        await prisma.seed.create({
          data: {
            seed, mode, levels: snapshot as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + 30 * 86_400_000),
          },
        });
        const withLevels = req.nextUrl.searchParams.get("include") === "levels";
        return NextResponse.json(withLevels ? { success: true, seed, levels: snapshot } : { success: true, seed }, { status: 201 });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      }
    }
    return failure(503, "Catalog is refreshing. Try again.");
  } catch {
    console.error("Could not create a GDQuiz seed");
    return failure(503, "Quiz temporarily unavailable");
  }
}
