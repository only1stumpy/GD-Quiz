import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { syncDemonlist } from "@/lib/demonlist-sync";
import { syncSearchConsole } from "@/lib/search-console";

export const maxDuration = 60;

function authorized(request: NextRequest) {
    const secret = process.env.CRON_SECRET;
    const header = request.headers.get("authorization");
    if (!secret || !header) return false;
    const supplied = Buffer.from(header);
    const expected = Buffer.from(`Bearer ${secret}`);
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function run(request: NextRequest) {
    if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const jobs = [
        ["expiredSeeds", prisma.seed.deleteMany({ where: { expiresAt: { lt: new Date() } } })],
        ["demonlist", syncDemonlist()],
        ["searchConsole", syncSearchConsole()],
    ] as const;
    const results = await Promise.allSettled(jobs.map(([, job]) => job));
    const failed = results.some((result) => result.status === "rejected");
    const report = Object.fromEntries(results.map((result, index) => {
        const name = jobs[index][0];
        if (result.status === "fulfilled") return [name, result.value];
        // Error names aid diagnosis without logging database credentials or account keys.
        const reason = result.reason;
        console.error(`GDQuiz daily maintenance: ${name} failed`, reason instanceof Error ? reason.name : "Error");
        return [name, { state: "failed" }];
    }));
    return NextResponse.json({ success: !failed, jobs: report }, { status: failed ? 503 : 200 });
}

// Vercel Cron sends GET; retain authorized POST for manual maintenance.
export const GET = run;
export const POST = run;
