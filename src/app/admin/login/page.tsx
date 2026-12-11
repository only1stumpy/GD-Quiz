import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, ADMIN_FORM_TOKEN_HEADER, adminConfigured, hasAdminSession } from "@/lib/admin-auth";

export const metadata = { title: "Вход" };

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
    const csrf = requestHeaders.get(ADMIN_FORM_TOKEN_HEADER) ?? "";
    if (await hasAdminSession(jar.get(ADMIN_COOKIE)?.value)) redirect("/admin");
    const { error } = await searchParams;
    const configured = adminConfigured();
    return (
        <section className="mx-auto mt-12 max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-7">
            <h1 className="text-2xl font-bold">Админка GDQuiz</h1>
            {configured ? (
                <form action="/api/admin/session" method="post" className="mt-6 grid gap-4">
                    <input type="hidden" name="csrf" value={csrf} />
                    <label htmlFor="admin-password" className="text-sm">Пароль администратора</label>
                    <input id="admin-password" type="password" name="password" required maxLength={256} autoComplete="current-password" className="rounded-lg border border-slate-600 bg-slate-950 p-3" />
                    {error && <p role="alert" className="text-sm text-red-300">Не удалось войти. Проверь пароль.</p>}
                    <button type="submit" className="rounded-lg bg-sky-300 px-4 py-2 font-bold text-slate-950">Войти</button>
                </form>
            ) : <p className="mt-4 text-sm text-slate-300">В этой версии вход в админку не настроен.</p>}
        </section>
    );
}
