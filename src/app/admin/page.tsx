import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, hasAdminSession } from "@/lib/admin-auth";
import { getAdminMetrics, isPeak } from "@/lib/admin-metrics";
import { searchConsoleConfigured } from "@/lib/search-console";

const label = (date: Date) => date.toISOString().slice(0, 10);
const n = (number: number) => new Intl.NumberFormat("en").format(number);
const panel = "rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6";
const keys = { share_clicked: "Shares and link copies", seed_opened: "Seed links opened" } as const;

export default async function AdminPage() {
    if (!hasAdminSession((await cookies()).get(ADMIN_COOKIE)?.value)) redirect("/admin/login");
    const data = await getAdminMetrics().catch(() => {
        console.error("Admin metrics query failed");
        return null;
    });
    const visits = data?.visits.reduce((sum, row) => sum + row.visits, 0) ?? 0;
    const clicks = data?.search.reduce((sum, row) => sum + row.clicks, 0) ?? 0;
    const impressions = data?.search.reduce((sum, row) => sum + row.impressions, 0) ?? 0;
    const gscEnabled = searchConsoleConfigured();

    return (
        <div className="grid gap-7">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div><h1 className="text-3xl font-bold">GDQuiz analytics</h1><p className="mt-2 text-slate-300">Game events: last 28 days · Search: latest 28 finalized days</p></div>
                <form action="/api/admin/session" method="post">
                    <button type="submit" name="action" value="logout" className="rounded-lg border border-slate-500 px-4 py-2">Sign out</button>
                </form>
            </header>
            {!data && <p role="alert" className={panel}>Analytics data is temporarily unavailable. Check the Stage 1 database migration and runtime logs.</p>}
            {data && <>
                <div className="grid gap-4 sm:grid-cols-3">
                    <section className={panel}><h2>Browser sessions</h2><strong className="mt-2 block text-3xl">{n(visits)}</strong><p className="mt-2 text-sm text-slate-300">Since Stage 1. Counts sessions, not people.</p></section>
                    <section className={panel}><h2>Google search clicks</h2><strong className="mt-2 block text-3xl">{data.latestSearchDay ? n(clicks) : "—"}</strong><p className="mt-2 text-sm text-slate-300">{data.latestSearchDay ? `Final through ${label(data.latestSearchDay)}` : "No Search Console import yet"}</p></section>
                    <section className={panel}><h2>Google search CTR</h2><strong className="mt-2 block text-3xl">{impressions ? `${(100 * clicks / impressions).toFixed(1)}%` : "—"}</strong><p className="mt-2 text-sm text-slate-300">{n(impressions)} impressions · property totals</p></section>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                    <section className={panel}>
                        <h2 className="mb-4 text-xl font-semibold">Visits and sources</h2>
                        {!data.sources.length && <p className="text-slate-300">No visits recorded for this deployment yet.</p>}
                        <ul className="grid gap-2">{data.sources.map((row) => (
                            <li key={row.source} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3">
                                <span className="capitalize">{row.source}</span><progress className="w-full accent-sky-400" max={Math.max(visits, 1)} value={row.visits} aria-label={`Sessions from ${row.source}`} /><span className="text-right">{n(row.visits)}</span>
                            </li>
                        ))}</ul>
                        {data.visits.length > 0 && <details className="mt-4 text-sm"><summary>Daily counts (UTC)</summary><ul className="mt-2 max-h-44 overflow-y-auto">{data.visits.map((d) => <li key={d.day}>{d.day}: {n(d.visits)}</li>)}</ul></details>}
                    </section>
                    <section className={panel}>
                        <h2 className="mb-4 text-xl font-semibold">Quiz funnel</h2>
                        {!data.funnel.length ? <p className="text-slate-300">No attempts in this period.</p> : <div className="overflow-x-auto">
                            <table className="w-full min-w-80 text-left text-sm"><thead><tr><th>Mode</th><th>Started</th><th>Finished</th><th>Finish rate</th><th>Avg score</th></tr></thead>
                            <tbody>{data.funnel.map((row) => <tr key={row.mode} className="border-t border-slate-700">
                                <th scope="row" className="py-2 font-normal capitalize">{row.mode}</th><td>{n(row.started)}</td><td>{n(row.completed)}</td><td>{(100 * row.completed / row.started).toFixed(0)}%</td><td>{row.averageScore?.toFixed(1) ?? "—"}</td>
                            </tr>)}</tbody></table>
                        </div>}
                        <ul className="mt-4 text-sm text-slate-300">{Object.entries(keys).map(([key, text]) => <li key={key}>{text}: {n(data.actions.find((r) => r.name === key)?.total ?? 0)}</li>)}</ul>
                    </section>
                </div>
                <section className={panel}>
                    <h2 className="mb-3 text-xl font-semibold">Google Search Console</h2>
                    {!gscEnabled && <p className="mb-4 text-amber-200">Daily import is not configured. Add a read-only Search Console service account in the deployment settings.</p>}
                    {gscEnabled && !data.latestSearchDay && <p className="mb-4 text-slate-300">Waiting for the first successful import.</p>}
                    {data.search.length > 0 && <>
                        <div className="mb-6">
                            <h3 className="font-semibold">Daily clicks and peaks</h3>
                            <p className="mb-2 text-sm text-slate-300">A peak is at least twice the preceding seven-day median and at least ten clicks higher.</p>
                            <ul className="grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">{data.search.map((day, index) => {
                                const peak = isPeak(day.clicks, data.search.slice(Math.max(0,index-7),index).map((p) => p.clicks));
                                return <li key={label(day.day)} className={peak ? "rounded bg-amber-100/10 p-1 text-amber-100" : "p-1"}>{label(day.day)}: {n(day.clicks)}{peak && " · peak"}</li>;
                            })}</ul>
                        </div>
                        <div className="grid gap-6 lg:grid-cols-2">
                            {[["Top queries",data.queries],["Countries",data.countries]].map(([title, rows]) => (
                                <div className="overflow-x-auto" key={title as string}>
                                    <h3 className="mb-2 font-semibold">{title as string}</h3>
                                    <table className="w-full text-left text-sm"><thead><tr><th>{title === "Countries" ? "Country" : "Query"}</th><th className="pl-2">Clicks</th><th className="pl-2">Impressions</th><th className="pl-2">Avg pos.</th></tr></thead>
                                    <tbody>{(rows as typeof data.queries).map((row) => <tr key={row.key} className="border-t border-slate-700">
                                        <th scope="row" className="py-1 font-normal break-words">{title === "Countries" ? row.key.toUpperCase() : row.key}</th><td className="pl-2">{n(row.clicks)}</td><td className="pl-2">{n(row.impressions)}</td><td className="pl-2">{row.position?.toFixed(1) ?? "—"}</td>
                                    </tr>)}</tbody></table>
                                </div>
                            ))}
                        </div>
                        <p className="mt-5 text-sm text-slate-300">Query and country rows can omit anonymized data. They are not used to calculate the property totals.</p>
                    </>}
                </section>
            </>}
        </div>
    );
}
