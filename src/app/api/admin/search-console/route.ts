import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, applyAdminHeaders, hasAdminSession, verifyAdminForm } from "@/lib/admin-auth";
import { redis } from "@/lib/ratelimit";
import { makeGscFlow, gscOAuthConfig, GSC_ORIGIN, GSC_FLOW_COOKIE, GSC_FLOW_TTL } from "@/lib/search-console-oauth";
import { syncSearchConsole } from "@/lib/search-console";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
    const respond = (status: number) => applyAdminHeaders(new NextResponse(null, { status }));
    const back = (result: string) => applyAdminHeaders(NextResponse.redirect(new URL("/admin?gsc=" + result, GSC_ORIGIN), 303));
    if (!gscOAuthConfig() || request.nextUrl.origin !== GSC_ORIGIN) return respond(404);
    const type = request.headers.get("content-type")?.split(";")[0].trim();
    const bytes = Number(request.headers.get("content-length"));
    if (type !== "application/x-www-form-urlencoded" || !Number.isInteger(bytes) || bytes < 1 || bytes > 1024) return respond(400);
    const form = await request.formData().catch(() => null);
    const session = request.cookies.get(ADMIN_COOKIE)?.value;
    if (!form || !session || !verifyAdminForm(request, form.get("csrf")) || !(await hasAdminSession(session))) return respond(403);
    try {
        if (form.get("action") === "sync") {
            if (!(await redis.set("gdquiz:gsc:stage-1-preview:v1:sync", 1, { nx: true, ex: 60 }))) return back("busy");
            const result = await syncSearchConsole();
            return back(result.state === "updated" ? "updated" : result.state === "no_final_rows" ? "empty" : "failed");
        }
        if (form.get("action") !== "connect") return respond(400);
        const flow = await makeGscFlow(session);
        const response = applyAdminHeaders(NextResponse.redirect(flow.url, 303));
        response.cookies.set(GSC_FLOW_COOKIE, flow.binder, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: GSC_FLOW_TTL });
        return response;
    } catch {
        return back("failed");
    }
}
