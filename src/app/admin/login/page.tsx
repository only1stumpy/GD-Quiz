import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, adminConfigured, hasAdminSession } from "@/lib/admin-auth";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
    const jar = await cookies();
    if (hasAdminSession(jar.get(ADMIN_COOKIE)?.value)) redirect("/admin");
    const { error } = await searchParams;
    const configured = adminConfigured();
    return (
        <section className="mx-auto mt-12 max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-7">
            <h1 className="text-2xl font-bold">GDQuiz admin</h1>
            {configured ? (
                <form action="/api/admin/session" method="post" className="mt-6 grid gap-4">
                    <label htmlFor="admin-password" className="text-sm">Admin password</label>
                    <input id="admin-password" type="password" name="password" required maxLength={256} autoComplete="current-password" className="rounded-lg border border-slate-600 bg-slate-950 p-3" />
                    {error && <p role="alert" className="text-sm text-red-300">Sign-in failed. Check your password.</p>}
                    <button type="submit" className="rounded-lg bg-sky-300 px-4 py-2 font-bold text-slate-950">Sign in</button>
                </form>
            ) : <p className="mt-4 text-sm text-slate-300">Admin sign-in is not configured for this deployment.</p>}
        </section>
    );
}
