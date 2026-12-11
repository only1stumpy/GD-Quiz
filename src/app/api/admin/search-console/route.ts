import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, applyAdminHeaders, hasAdminSession, verifyAdminForm } from "@/lib/admin-auth";
import { redis } from "@/lib/ratelimit";
import { makeGscFlow, stageProductionGscGrant, gscOAuthConfig, GSC_ORIGIN, GSC_FLOW_COOKIE, GSC_FLOW_TTL } from "@/lib/search-console-oauth";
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
    if (!form || !session || !verifyAdminForm(request, form.get("csrf")) || !(await hasAdminSession(session))) return back("session");
    try {
        if (form.get("action") === "transfer") {
            return back(await stageProductionGscGrant() ? "transferred" : "failed");
        }
        if (form.get("action") === "sync") {
            if (!(await redis.set("gdquiz:gsc:" + (process.env.VERCEL_ENV === "production" ? "production" : "stage-1-preview") + ":v1:sync", 1, { nx: true, ex: 60 }))) return back("busy");
            const result = await syncSearchConsole();
            return back(result.state === "updated" ? "updated" : result.state === "no_final_rows" ? "empty" : "failed");
        }
        if (form.get("action") !== "connect") return respond(400);
        const flow = await makeGscFlow(session);
        // Chromium applies the admin form-action policy to redirects of form submissions.
        // Commit a same-origin document first; then navigate without widening the admin CSP.
        const nonce = randomBytes(16).toString("base64");
        const target = flow.url.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
        const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Подключение Google | GDQuiz</title><main><h1>Подключение Google</h1><p>Открываем страницу согласия.</p><a id="google" href="${target}" rel="noreferrer">Продолжить в Google</a></main><script nonce="${nonce}">location.replace(document.getElementById("google").href);</script></html>`;
        const response = applyAdminHeaders(new NextResponse(html, { headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
            "Referrer-Policy": "no-referrer",
        } }));
        response.headers.set("Referrer-Policy", "no-referrer");
        response.cookies.set(GSC_FLOW_COOKIE, flow.binder, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: GSC_FLOW_TTL });
        return response;
    } catch {
        return back("failed");
    }
}
