import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, ADMIN_FORM_TOKEN_HEADER, hasAdminSession } from "@/lib/admin-auth";
import { getAdminMetrics, isPeak } from "@/lib/admin-metrics";
import { searchConsoleConfigured } from "@/lib/search-console";
import { gscOAuthConfig } from "@/lib/search-console-oauth";

const dates = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const numbers = new Intl.NumberFormat("ru-RU");
const decimal = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("ru-RU", { style: "percent", maximumFractionDigits: 0 });
const percentDecimal = new Intl.NumberFormat("ru-RU", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const regions = new Intl.DisplayNames("ru-RU", { type: "region", fallback: "none" });
const label = (date: Date | string) => dates.format(typeof date === "string" ? new Date(`${date}T00:00:00Z`) : date);
const n = (number: number) => numbers.format(number);

const iso3To2 = new Map("ABWAW AFGAF AGOAO AIAAI ALAAX ALBAL ANDAD AREAE ARGAR ARMAM ASMAS ATGAG AUSAU AUTAT AZEAZ BDIBI BELBE BENBJ BESBQ BFABF BGDBD BGRBG BHRBH BHSBS BIHBA BLMBL BLRBY BLZBZ BMUBM BOLBO BRABR BRBBB BRNBN BTNBT BWABW CAFCF CANCA CCKCC CHECH CHLCL CHNCN CIVCI CMRCM CODCD COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CUWCW CXRCX CYMKY CYPCY CZECZ DEUDE DJIDJ DMADM DNKDK DOMDO DZADZ ECUEC EGYEG ERIER ESPES ESTEE ETHET FINFI FJIFJ FLKFK FRAFR FROFO FSMFM GABGA GBRGB GEOGE GGYGG GHAGH GIBGI GINGN GLPGP GMBGM GNBGW GNQGQ GRCGR GRDGD GRLGL GTMGT GUFGF GUMGU GUYGY HKGHK HNDHN HRVHR HTIHT HUNHU IDNID IMNIM INDIN IOTIO IRLIE IRNIR IRQIQ ISLIS ISRIL ITAIT JAMJM JEYJE JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI KNAKN KORKR KWTKW LAOLA LBNLB LBRLR LBYLY LCALC LIELI LKALK LSOLS LTULT LUXLU LVALV MACMO MAFMF MARMA MCOMC MDAMD MDGMG MDVMV MEXMX MHLMH MKDMK MLIML MLTMT MMRMM MNEME MNGMN MNPMP MOZMZ MRTMR MSRMS MTQMQ MUSMU MWIMW MYSMY MYTYT NAMNA NCLNC NERNE NFKNF NGANG NICNI NIUNU NLDNL NORNO NPLNP NRUNR NZLNZ OMNOM PAKPK PANPA PCNPN PERPE PHLPH PLWPW PNGPG POLPL PRIPR PRKKP PRTPT PRYPY PSEPS PYFPF QATQA REURE ROURO RUSRU RWARW SAUSA SDNSD SENSN SGPSG SHNSH SJMSJ SLBSB SLESL SLVSV SMRSM SOMSO SPMPM SRBRS SSDSS STPST SURSR SVKSK SVNSI SWESE SWZSZ SXMSX SYCSC SYRSY TCATC TCDTD TGOTG THATH TJKTJ TKLTK TKMTM TLSTL TONTO TTOTT TUNTN TURTR TUVTV TWNTW TZATZ UGAUG UKRUA UMIUM URYUY USAUS UZBUZ VATVA VCTVC VENVE VGBVG VIRVI VNMVN VUTVU WLFWF WSMWS YEMYE ZAFZA ZMBZM ZWEZW".split(" ").map(code => [code.slice(0, 3), code.slice(3)]));
const country = (key: string) => {
    const code = key.toUpperCase();
    const alpha2 = iso3To2.get(code) ?? (/^[A-Z]{2}$/.test(code) ? code : null);
    return (alpha2 ? regions.of(alpha2) : undefined)?.replaceAll("\u0451", "\u0435").replaceAll("\u0401", "\u0415") ?? code;
};
const panel = "rounded-2xl border border-slate-700 bg-slate-900 p-5 sm:p-6";
const keys = { share_clicked: "Шеринг и копирование ссылок", seed_opened: "Открытия по ссылке на квиз" } as const;
const sources: Record<string, string> = {
    direct: "Прямой заход", internal: "Внутренний переход", google: "Google", bing: "Bing",
    youtube: "YouTube", reddit: "Reddit", discord: "Discord", tiktok: "TikTok", other: "Другой источник",
};
const modes: Record<string, string> = {
    easy: "Легкий", normal: "Обычный", hard: "Сложный",
    custom: "Свой диапазон", friend: "С друзьями",
};
const sourceLabel = (source: string) => sources[source] ?? "Другой источник";
const modeLabel = (mode: string) => modes[mode] ?? "Другой режим";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ gsc?: string | string[] }> }) {
    const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
    if (!(await hasAdminSession(jar.get(ADMIN_COOKIE)?.value))) redirect("/admin/login");
    const csrf = requestHeaders.get(ADMIN_FORM_TOKEN_HEADER) ?? "";
    const data = await getAdminMetrics().catch(() => {
        console.error("Admin metrics query failed");
        return null;
    });
    const visits = data?.visits.reduce((sum, row) => sum + row.visits, 0) ?? 0;
    const clicks = data?.search.reduce((sum, row) => sum + row.clicks, 0) ?? 0;
    const impressions = data?.search.reduce((sum, row) => sum + row.impressions, 0) ?? 0;
    const gscEnabled = await searchConsoleConfigured().catch(() => false);
    const gscOAuthAvailable = Boolean(gscOAuthConfig());
    const status = (await searchParams).gsc;
    const statusMessages = new Map([
        ["connected", "Google подключен. Нажми «Импортировать данные» для первого отчета."],
        ["updated", "Данные Search Console обновлены."],
        ["empty", "Google пока не вернул окончательных данных."],
        ["busy", "Импорт уже выполняется. Попробуй через минуту."],
        ["session", "Сессия админки устарела. Обнови страницу и попробуй еще раз."],
        ["expired", "Сессия подключения истекла. Начни подключение заново."],
        ["denied", "Доступ Google не предоставлен."],
        ["failed", "Google не подключился или импорт не удался. Если доступ истек, переподключи аккаунт."],
    ]);
    const gscMessage = typeof status === "string" ? statusMessages.get(status) : undefined;

    return (
        <div className="grid gap-7">
            <header className="flex flex-wrap items-center justify-between gap-4">
                <div><h1 className="text-3xl font-bold">Аналитика GDQuiz</h1><p className="mt-2 text-slate-300">Игра: последние 28 дней · Поиск: последние 28 дней с окончательными данными</p></div>
                <form action="/api/admin/session" method="post">
                    <input type="hidden" name="csrf" value={csrf} />
                    <button type="submit" name="action" value="logout" className="rounded-lg border border-slate-500 px-4 py-2">Выйти</button>
                </form>
            </header>
            {!data && <p role="alert" className={panel}>Аналитика временно недоступна. Проверь миграцию базы для этапа 1 и журналы приложения.</p>}
            {data && <>
                <div className="grid gap-4 sm:grid-cols-3">
                    <section className={panel}><h2>Сессии в браузере</h2><strong className="mt-2 block text-3xl">{n(visits)}</strong><p className="mt-2 text-sm text-slate-300">Сбор начат на этапе 1. Это сессии, не уникальные посетители.</p></section>
                    <section className={panel}><h2>Клики из поиска Google</h2><strong className="mt-2 block text-3xl">{data.latestSearchDay ? n(clicks) : "—"}</strong><p className="mt-2 text-sm text-slate-300">{data.latestSearchDay ? `Окончательные данные по ${label(data.latestSearchDay)} включительно` : "Данные Search Console еще не загружены"}</p></section>
                    <section className={panel}><h2>CTR в поиске Google</h2><strong className="mt-2 block text-3xl">{impressions ? percentDecimal.format(clicks / impressions) : "—"}</strong><p className="mt-2 text-sm text-slate-300">Показы по всему сайту: {n(impressions)}</p></section>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                    <section className={panel}>
                        <h2 className="mb-4 text-xl font-semibold">Посещения и источники</h2>
                        {!data.sources.length && <p className="text-slate-300">В этой версии пока нет данных о посещениях.</p>}
                        <ul className="grid gap-2">{data.sources.map((row) => (
                            <li key={row.source} className="grid grid-cols-[minmax(7rem,auto)_1fr_3rem] items-center gap-3">
                                <span>{sourceLabel(row.source)}</span><progress className="w-full accent-sky-400" max={Math.max(visits, 1)} value={row.visits} aria-label={`Сессии, источник: ${sourceLabel(row.source)}`} /><span className="text-right">{n(row.visits)}</span>
                            </li>
                        ))}</ul>
                        {data.visits.length > 0 && <details className="mt-4 text-sm"><summary>Посещения по дням (UTC)</summary><ul className="mt-2 max-h-44 overflow-y-auto">{data.visits.map((d) => <li key={d.day}>{label(d.day)}: {n(d.visits)}</li>)}</ul></details>}
                    </section>
                    <section className={panel}>
                        <h2 className="mb-4 text-xl font-semibold">Воронка квиза</h2>
                        {!data.funnel.length ? <p className="text-slate-300">За этот период нет попыток.</p> : <div className="overflow-x-auto">
                            <table className="w-full min-w-80 text-left text-sm"><thead><tr><th>Режим</th><th>Начали</th><th>Закончили</th><th>Доля завершивших</th><th>Средний счет</th></tr></thead>
                            <tbody>{data.funnel.map((row) => <tr key={row.mode} className="border-t border-slate-700">
                                <th scope="row" className="py-2 font-normal">{modeLabel(row.mode)}</th><td>{n(row.started)}</td><td>{n(row.completed)}</td><td>{percent.format(row.completed / row.started)}</td><td>{row.averageScore == null ? "—" : decimal.format(row.averageScore)}</td>
                            </tr>)}</tbody></table>
                        </div>}
                        <ul className="mt-4 text-sm text-slate-300">{Object.entries(keys).map(([key, text]) => <li key={key}>{text}: {n(data.actions.find((r) => r.name === key)?.total ?? 0)}</li>)}</ul>
                    </section>
                </div>
                <section className={panel}>
                    <h2 className="mb-3 text-xl font-semibold">Google Search Console</h2>
                    {gscOAuthAvailable && <div className="mb-4 grid gap-3">
                        {gscMessage && <p role="status" className="text-sm text-slate-300">{gscMessage}</p>}
                        <p className="text-sm text-slate-300">GDQuiz загружает только данные gdquiz.com. Google выдает доступ только на чтение и отзывает тестовый токен через 7 дней.</p>
                        <form action="/api/admin/search-console" method="post" className="flex flex-wrap gap-2">
                            <input type="hidden" name="csrf" value={csrf} />
                            <button type="submit" name="action" value="connect" className="rounded-lg border border-slate-500 px-4 py-2">{gscEnabled ? "Переподключить Google" : "Подключить Google"}</button>
                            {gscEnabled && <button type="submit" name="action" value="sync" className="rounded-lg border border-sky-500 px-4 py-2">Импортировать данные</button>}
                        </form>
                    </div>}
                    {!gscOAuthAvailable && !gscEnabled && <p className="mb-4 text-amber-200">Импорт не настроен. Добавь сервисный аккаунт с доступом на чтение Search Console в настройках проекта.</p>}
                    {gscEnabled && !data.latestSearchDay && <p className="mb-4 text-slate-300">Первый импорт пока не завершен.</p>}
                    {data.search.length > 0 && <>
                        <div className="mb-6">
                            <h3 className="font-semibold">Клики по дням и пики</h3>
                            <p className="mb-2 text-sm text-slate-300">Пик: кликов как минимум вдвое больше медианы за предыдущие семь дней и минимум на десять больше в абсолютном числе.</p>
                            <ul className="grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">{data.search.map((day, index) => {
                                const peak = isPeak(day.clicks, data.search.slice(Math.max(0,index-7),index).map((p) => p.clicks));
                                return <li key={day.day.toISOString()} className={peak ? "rounded bg-amber-100/10 p-1 text-amber-100" : "p-1"}>{label(day.day)}: {n(day.clicks)}{peak && " · пик"}</li>;
                            })}</ul>
                        </div>
                        <div className="grid gap-6 lg:grid-cols-2">
                            {([{ title: "Топ запросов", rows: data.queries, byCountry: false }, { title: "Страны", rows: data.countries, byCountry: true }]).map(({title, rows, byCountry}) => (
                                <div className="overflow-x-auto" key={title}>
                                    <h3 className="mb-2 font-semibold">{title}</h3>
                                    <table className="w-full text-left text-sm"><thead><tr><th>{byCountry ? "Страна" : "Запрос"}</th><th className="pl-2">Клики</th><th className="pl-2">Показы</th><th className="pl-2">Средняя позиция</th></tr></thead>
                                    <tbody>{rows.map((row) => <tr key={row.key} className="border-t border-slate-700">
                                        <th scope="row" className="py-1 font-normal break-words">{byCountry ? country(row.key) : row.key}</th><td className="pl-2">{n(row.clicks)}</td><td className="pl-2">{n(row.impressions)}</td><td className="pl-2">{row.position == null ? "—" : decimal.format(row.position)}</td>
                                    </tr>)}</tbody></table>
                                </div>
                            ))}
                        </div>
                        <p className="mt-5 text-sm text-slate-300">В разбивке по запросам и странам могут отсутствовать обезличенные данные. Общие итоги по сайту рассчитываются отдельно.</p>
                    </>}
                </section>
            </>}
        </div>
    );
}
