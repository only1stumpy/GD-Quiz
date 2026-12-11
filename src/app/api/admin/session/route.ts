import { NextRequest, NextResponse } from "next/server";
import {
    ADMIN_COOKIE, ADMIN_COOKIE_SECURE, ADMIN_TTL_SECONDS, adminConfigured, applyAdminHeaders,
    createAdminSession, revokeAdminSession, rotateAdminFormCookie, verifyAdminForm, verifyAdminPassword,
} from "@/lib/admin-auth";
import { rateLimiters, applyRateLimit } from "@/lib/ratelimit";

const cookieOptions = { httpOnly: true, secure: ADMIN_COOKIE_SECURE, sameSite: "strict" as const, path: "/" };

function failure(status: number, message: string) {
    return applyAdminHeaders(new NextResponse(message, {
        status, headers: { "Content-Type": "text/plain; charset=utf-8" },
    }));
}

export async function POST(request: NextRequest) {
    if (!adminConfigured()) return failure(503,"Вход в админку пока не настроен.");
    const bytes = Number(request.headers.get("content-length"));
    if (!Number.isInteger(bytes) || bytes < 1 || bytes > 4096 ||
        request.headers.get("content-type")?.split(";")[0].trim() !== "application/x-www-form-urlencoded") {
        return failure(400,"Неверный формат запроса.");
    }

    const form = await request.formData().catch(() => null);
    if (!form) return failure(400,"Не удалось прочитать форму.");
    // Sender metadata can be suppressed; require the matching signed, host-only cookie instead.
    if (!verifyAdminForm(request, form.get("csrf"))) {
        return failure(403,"Форма устарела или не открыта в этом браузере. Открой админку заново и повтори.");
    }
    const prior = request.cookies.get(ADMIN_COOKIE)?.value;
    try {
        if (form.get("action") === "logout") {
            await revokeAdminSession(prior);
            const response = applyAdminHeaders(NextResponse.redirect(new URL("/admin/login", request.url), 303));
            response.cookies.set(ADMIN_COOKIE, "", { ...cookieOptions, maxAge: 0 });
            return response;
        }

        const limited = await applyRateLimit(request, rateLimiters.adminLogin, true);
        if (limited) {
            if (limited.status !== 429) return failure(503,"Вход временно недоступен. Попробуй позже.");
            const response = failure(429,"Слишком много попыток входа. Попробуй позже.");
            const retry = limited.headers.get("Retry-After");
            if (retry) response.headers.set("Retry-After", retry);
            return response;
        }

        const password = form.get("password");
        if (typeof password !== "string" || !await verifyAdminPassword(password)) {
            return applyAdminHeaders(NextResponse.redirect(new URL("/admin/login?error=1", request.url), 303));
        }
        await revokeAdminSession(prior);
        const token = await createAdminSession();
        const response = applyAdminHeaders(NextResponse.redirect(new URL("/admin", request.url), 303));
        response.cookies.set(ADMIN_COOKIE, token, { ...cookieOptions, maxAge: ADMIN_TTL_SECONDS });
        rotateAdminFormCookie(response);
        return response;
    } catch {
        console.error("Admin session operation failed");
        return failure(503,"Не удалось обновить сессию. Попробуй позже.");
    }
}
