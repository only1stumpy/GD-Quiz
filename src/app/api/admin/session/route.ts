import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_TTL_SECONDS, createAdminSession, verifyAdminPassword } from "@/lib/admin-auth";
import { rateLimiters, applyRateLimit } from "@/lib/ratelimit";

export async function POST(request: NextRequest) {
    if (request.headers.get("origin") !== request.nextUrl.origin) return new NextResponse(null, { status: 403 });
    const bytes = Number(request.headers.get("content-length"));
    if (!Number.isInteger(bytes) || bytes < 1 || bytes > 4096 ||
        !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
        return new NextResponse(null, { status: 400 });
    }
    const body = await request.formData().catch(() => null);
    const action = body?.get("action");
    const secure = request.nextUrl.protocol === "https:" || process.env.VERCEL === "1";
    const options = { httpOnly: true, secure, sameSite: "strict" as const, path: "/admin" };

    if (action === "logout") {
        const response = NextResponse.redirect(new URL("/admin/login", request.url), 303);
        response.cookies.set(ADMIN_COOKIE, "", { ...options, maxAge: 0 });
        return response;
    }
    const limited = await applyRateLimit(request, rateLimiters.adminLogin, true);
    if (limited) return limited;
    const password = body?.get("password");
    if (typeof password !== "string" || !await verifyAdminPassword(password)) {
        return NextResponse.redirect(new URL("/admin/login?error=1", request.url), 303);
    }
    const response = NextResponse.redirect(new URL("/admin", request.url), 303);
    response.cookies.set(ADMIN_COOKIE, createAdminSession(), { ...options, maxAge: ADMIN_TTL_SECONDS });
    return response;
}
