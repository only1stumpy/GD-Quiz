"use client";

import { useState } from "react";

export type SearchDayPoint = {
    day: string;
    label: string;
    shortLabel: string;
    clicks: number;
    impressions: number;
    peak: boolean;
    topQueries: { name: string; clicks: number }[];
};
export type SearchRow = { key: string; name: string; clicks: number; impressions: number; position: number | null };
type Metric = "clicks" | "impressions" | "ctr";
const metricLabels: Record<Metric, string> = { clicks: "Клики", impressions: "Показы", ctr: "CTR" };
const numeric = new Intl.NumberFormat("ru-RU");
const percent = new Intl.NumberFormat("ru-RU", { style: "percent", maximumFractionDigits: 1 });
const decimal = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pick = (day: SearchDayPoint, metric: Metric) => metric === "ctr"
    ? (day.impressions ? day.clicks / day.impressions : 0)
    : day[metric];
const format = (value: number, metric: Metric) => metric === "ctr" ? percent.format(value) : numeric.format(value);
const control = "min-h-11 rounded-lg border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300";

function Toggle({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
    return <button type="button" aria-pressed={active} onClick={onClick}
        className={control + (active ? " border-lime-300/45 bg-lime-300/10 text-lime-200" : " border-slate-700 text-slate-300 hover:bg-slate-800")}>{label}</button>;
}

export function SearchHistory({ points }: { points: SearchDayPoint[] }) {
    const [metric, setMetric] = useState<Metric>("clicks");
    const [selection, setSelection] = useState<string>();
    if (!points.length) return null;
    const values = points.map((day) => pick(day, metric));
    const max = Math.max(...values, 0);
    const step = 10 ** Math.floor(Math.log10(max || (metric === "ctr" ? 0.01 : 1)));
    const ceiling = Math.ceil((max || step) / step) * step;
    const selectedIndex = points.findIndex((x) => x.day === selection);
    const primary = points.findIndex((x, i) => x.peak && values[i] === max);
    const index = selectedIndex >= 0 ? selectedIndex : primary >= 0 ? primary : points.length - 1;
    const sample = points[index];
    const times = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
    const width = 720;
    const slot = width / points.length;
    return (
        <div className="min-w-0 rounded-xl border border-slate-700 bg-slate-950/65 p-3 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h3 className="font-semibold">Динамика поиска</h3><p className="text-sm text-slate-400">По дням · окончательные данные Google</p></div>
                <div role="group" aria-label="Метрика графика" className="flex flex-wrap gap-1">{(Object.keys(metricLabels) as Metric[]).map((key) => <Toggle key={key} label={metricLabels[key]} active={metric === key} onClick={() => setMetric(key)} />)}</div>
            </div>
            <div className="mt-5 grid grid-cols-[2.75rem_minmax(0,1fr)] gap-2 sm:grid-cols-[3.5rem_minmax(0,1fr)]">
                <div aria-hidden="true" className="flex h-40 flex-col justify-between text-right text-xs tabular-nums text-slate-400 sm:h-56"><span>{format(ceiling, metric)}</span><span>{format(ceiling / 2, metric)}</span><span>0</span></div>
                <div className="min-w-0">
                    <svg aria-hidden="true" viewBox="0 0 720 160" preserveAspectRatio="none" className="h-40 w-full sm:h-56">
                        {[1, 80, 159].map((y) => <line key={y} x1="0" x2={width} y1={y} y2={y} stroke="currentColor" className="text-slate-700" vectorEffect="non-scaling-stroke" />)}
                        {points.map((day, i) => {
                            const height = Math.max(0, values[i] / ceiling * 154);
                            const x = i * slot;
                            return <g key={day.day} onClick={() => setSelection(day.day)} className="cursor-pointer">
                                <title>{day.label}: {format(values[i], metric)}{metric === "clicks" && day.peak ? " · пик" : ""}</title>
                                <rect x={x} y="0" width={slot} height="160" fill="transparent" />
                                {i === index && <rect x={x} y="0" width={slot} height="160" fill="currentColor" className="text-slate-700/50" />}
                                <rect x={x + slot * 0.14} y={159 - height} width={slot * 0.72} height={height} rx="2" fill="currentColor"
                                    className={day.peak && metric === "clicks" ? "text-amber-300" : i === index ? "text-lime-200" : "text-lime-400/70"} />
                            </g>;
                        })}
                    </svg>
                    <div className="mt-1 flex justify-between gap-1 text-xs text-slate-400" aria-hidden="true">{times.map((i) => <span key={i}>{points[i].shortLabel}</span>)}</div>
                </div>
            </div>
            {points.length > 1 && <div className="mt-3 flex flex-wrap items-center gap-x-3">
                <label htmlFor="search-day" className="text-sm font-medium text-slate-300">Выбрать день</label>
                <input id="search-day" type="range" min={0} max={points.length - 1} value={index} aria-valuetext={sample.label}
                    onChange={(e) => setSelection(points[Number(e.currentTarget.value)].day)}
                    className="h-11 min-w-0 flex-1 accent-lime-300 focus-visible:outline-2 focus-visible:outline-lime-300" />
            </div>}
            <div className="mt-2 rounded-lg border border-slate-700/70 bg-slate-900/75 p-3 text-sm">
                <p className="font-semibold">{sample.label} · {metricLabels[metric]}: {format(values[index], metric)}{sample.peak && <span className="ml-2 text-amber-200">Пик по кликам</span>}</p>
                {sample.topQueries.length > 0 && <div className="mt-2 border-t border-slate-700/75 pt-2"><p className="text-slate-300">Что искали в этот пик</p>
                    <ul className="mt-1 grid gap-1">{sample.topQueries.map((q) => <li key={q.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 [overflow-wrap:anywhere]"><span>{q.name}</span><span className="tabular-nums text-slate-300">{numeric.format(q.clicks)} кликов</span></li>)}</ul>
                </div>}
            </div>
            <details className="mt-3 text-sm text-slate-300">
                <summary className="cursor-pointer py-2 focus-visible:outline-2 focus-visible:outline-lime-300">Все дни и правило подсветки пиков</summary>
                <p className="mt-1 text-xs text-slate-400">Пик: не менее чем вдвое и минимум на 10 кликов выше медианы за предыдущие дни (до 7).</p>
                <ul className="mt-2 grid gap-x-4 gap-y-1 tabular-nums sm:grid-cols-2 lg:grid-cols-3">{points.map((p) => <li key={p.day}>{p.label}: {format(pick(p, metric), metric)}{metric === "clicks" && p.peak ? " · пик" : ""}</li>)}</ul>
            </details>
        </div>
    );
}

export function SearchBreakdown({ queries, countries }: { queries: SearchRow[]; countries: SearchRow[] }) {
    const [active, setActive] = useState<"queries" | "countries">("queries");
    const query = active === "queries";
    const rows = query ? queries : countries;
    const lead = query ? "Запрос" : "Страна";
    return <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Детали по поиску</h3>
            <div role="group" aria-label="Разбивка поиска" className="flex flex-wrap gap-1">
                <Toggle label="Запросы" active={query} onClick={() => setActive("queries")} />
                <Toggle label="Страны" active={!query} onClick={() => setActive("countries")} />
            </div>
        </div>
        {!rows.length ? <p className="text-sm text-slate-400">Нет данных в этой разбивке.</p> :
            <table aria-label={query ? "Поисковые запросы" : "Страны из поиска"} className="w-full table-fixed text-left text-xs sm:text-sm">
                <thead className="bg-slate-800/75 text-slate-300"><tr>
                    <th scope="col" className="w-[46%] rounded-l-lg p-2 font-medium sm:w-[55%]">{lead}</th>
                    <th scope="col" className="px-1 py-2 text-right font-medium sm:px-2">Клики</th>
                    <th scope="col" className="px-1 py-2 text-right font-medium sm:px-2">Показы</th>
                    <th scope="col" aria-label="Средняя позиция" className="rounded-r-lg px-1 py-2 text-right font-medium sm:px-2">Поз.</th>
                </tr></thead>
                <tbody>{rows.map((row) => <tr key={row.key} className="border-b border-slate-800 last:border-0">
                    <th scope="row" className="p-2 font-normal [overflow-wrap:anywhere]">{row.name}</th>
                    <td className="px-1 text-right tabular-nums sm:px-2">{numeric.format(row.clicks)}</td>
                    <td className="px-1 text-right tabular-nums sm:px-2">{numeric.format(row.impressions)}</td>
                    <td className="px-1 text-right tabular-nums sm:px-2">{row.position == null ? "—" : decimal.format(row.position)}</td>
                </tr>)}</tbody>
            </table>}
        <p className="mt-3 text-xs text-slate-400">Топ-20 по кликам. «Поз.» — средняя позиция. Google скрывает часть запросов, поэтому итог по сайту считается отдельно.</p>
    </div>;
}
