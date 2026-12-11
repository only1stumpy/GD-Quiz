import { NextRequest, NextResponse } from "next/server";
import { applyAdminHeaders, hasAdminSession } from "@/lib/admin-auth";
import { consumeGscFlow, exchangeGscCode, gscOAuthConfig, GSC_ORIGIN, GSC_FLOW_COOKIE } from "@/lib/search-console-oauth";

import { syncSearchConsole } from "@/lib/search-console";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
    if (!gscOAuthConfig() || request.nextUrl.origin !== GSC_ORIGIN) return applyAdminHeaders(new NextResponse(null, { status: 404 }));
    function finish(result: string) {
        const response = applyAdminHeaders(NextResponse.redirect(new URL("/api/admin/search-console/complete?gsc=" + result, GSC_ORIGIN), 303));
        response.headers.set("Referrer-Policy", "no-referrer");
        response.cookies.set(GSC_FLOW_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 0 });
        return response;
    }
    try {
        const params = request.nextUrl.searchParams;
        const flow = await consumeGscFlow(params.get("state"), request.cookies.get(GSC_FLOW_COOKIE)?.value);
        if (!flow || !(await hasAdminSession(flow.session))) return finish("expired");
        if (params.has("error")) return finish("denied");
        const code = params.get("code");
        if (!code || code.length > 4096) return finish("failed");
        await exchangeGscCode(code, flow.verifier);
        const result = await syncSearchConsole().catch(() => null);
        return finish(result?.state === "updated" ? "updated" : "connected");
    } catch {
        return finish("failed");
    }
}
