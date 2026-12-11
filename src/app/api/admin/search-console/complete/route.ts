import { NextRequest, NextResponse } from "next/server";
import { applyAdminHeaders } from "@/lib/admin-auth";
import { gscOAuthConfig, GSC_ORIGIN } from "@/lib/search-console-oauth";

const messages = new Map([
    ["updated", "Google подключен. Данные Search Console импортированы."],
    ["connected", "Google подключен. Первый импорт можно запустить в админке."],
    ["expired", "Сессия подключения истекла. Начни подключение заново в админке."],
    ["denied", "Доступ Google не предоставлен."],
    ["failed", "Не удалось подключить Google. Можно повторить из админки."],
]);

export function GET(request: NextRequest) {
    if (!gscOAuthConfig() || request.nextUrl.origin !== GSC_ORIGIN) return applyAdminHeaders(new NextResponse(null, { status: 404 }));
    const value = request.nextUrl.searchParams.get("gsc") ?? "";
    const result = messages.has(value) ? value : "failed";
    return applyAdminHeaders(new NextResponse(
        '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>GDQuiz | Search Console</title><main><h1>Google Search Console</h1><p>' +
        messages.get(result) + '</p><a href="/admin?gsc=' + result + '">Вернуться в админку GDQuiz</a></main></html>',
        { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'" } },
    ));
}
