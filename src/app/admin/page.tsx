import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, ADMIN_FORM_TOKEN_HEADER, hasAdminSession } from "@/lib/admin-auth";
import { getAdminMetrics } from "@/lib/admin-metrics";
import { searchConsoleConfigured } from "@/lib/search-console";
import { getGscPreviewStatus, gscOAuthConfig, gscPreviewTransferAvailable } from "@/lib/search-console-oauth";
import { SearchHistory, SearchBreakdown } from "./search-charts";

const dates = new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const numbers = new Intl.NumberFormat("ru-RU");
const shortDates = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
const timeLabel = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Chisinau" });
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
const panel = "min-w-0 rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-6";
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
    const [data, oauthStatus, gscEnabled, params] = await Promise.all([
        getAdminMetrics().catch(() => { console.error("Admin metrics query failed"); return null; }),
        getGscPreviewStatus().catch(() => null),
        searchConsoleConfigured().catch(() => false),
        searchParams,
    ]);
    const visits = data?.visits.reduce((sum, row) => sum + row.visits, 0) ?? 0;
    const clicks = data?.search.reduce((sum, row) => sum + row.clicks, 0) ?? 0;
    const impressions = data?.search.reduce((sum, row) => sum + row.impressions, 0) ?? 0;
    const gscOAuthAvailable = Boolean(gscOAuthConfig());
    const status = params.gsc;
    const statusMessages = new Map([
        ["transferred", "Доступ Google готов к переносу в прод."],
        ["connected", "Google подключен. Если цифры не появились, обнови данные."],
        ["updated", "Данные Search Console обновлены."],
        ["empty", "Google пока не вернул окончательных данных."],
        ["busy", "Импорт уже выполняется. Попробуй через минуту."],
        ["session", "Сессия админки устарела. Обнови страницу и попробуй еще раз."],
        ["expired", "Сессия подключения истекла. Начни подключение заново."],
        ["denied", "Доступ Google не предоставлен."],
        ["failed", "Не удалось подключить Google или обновить данные. Если доступ истек, переподключи аккаунт."],
    ]);
    const gscMessage = typeof status === "string" ? statusMessages.get(status) : undefined;
    const input = <input type="hidden" name="csrf" value={csrf} />;
    const button = "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-300";
    const primary = button + " border-lime-300/55 bg-lime-300/10 text-lime-200 hover:bg-lime-300/15";
    const preview = process.env.VERCEL_ENV === "preview";
    const reports = data?.search.map((day, i) => ({
        day: day.day.toISOString().slice(0, 10), label: label(day.day), shortLabel: shortDates.format(day.day),
        clicks: day.clicks, impressions: day.impressions, peak: data.searchPeaks.includes(day.day.toISOString().slice(0, 10)),
        topQueries: data.peakQueries[day.day.toISOString().slice(0, 10)] ?? [],
    })) ?? [];
    // Start counts include unfinished attempts, not just explicit abandonment.
    const byUnfinished = [...(data?.funnel ?? [])].sort((a, b) => (b.started - b.completed) - (a.started - a.completed));
    const actionCount = (name: "share_clicked" | "seed_opened") => n(data?.actions.find((r) => r.name === name)?.total ?? 0);

    const gameCount = (mode: string, name: string) => data?.gameEvents.find((r) => r.name === name && r.mode === mode)?.total ?? 0;

    return (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 sm:gap-7">
            <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-lime-300">{preview ? "GDQuiz · Preview" : "GDQuiz"}</p>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Панель аналитики</h1>
                    <nav aria-label="Разделы аналитики" className="mt-2 flex flex-wrap gap-2">
                        {data && <a href="#quiz" className={button}>Квиз</a>}
                        <a href="#google" className={button}>Поиск Google</a>
                    </nav>
                </div>
                <form action="/api/admin/session" method="post">
                    {input}<button type="submit" name="action" value="logout" className={button}>Выйти</button>
                </form>
            </header>
            {!data && <p role="alert" className={panel}>Аналитика временно недоступна. Попробуй обновить страницу.</p>}
            {data && <>
                <div className="grid min-w-0 gap-3 sm:grid-cols-3">
                    <section className={panel}><h2 className="text-sm font-medium text-slate-300">Сессии в браузере</h2><strong className="mt-2 block text-3xl tabular-nums">{n(visits)}</strong><p className="mt-1 text-xs text-slate-400">{preview ? "Только Preview" : "Эта версия сайта"} · 28 дней</p></section>
                    <section className={panel}><h2 className="text-sm font-medium text-slate-300">Клики из поиска Google</h2><strong className="mt-2 block text-3xl tabular-nums">{data.latestSearchDay ? n(clicks) : "—"}</strong><p className="mt-1 text-xs text-slate-400">{data.latestSearchDay ? "Весь gdquiz.com · 28 дней" : "Еще не загружены"}</p></section>
                    <section className={panel}><h2 className="text-sm font-medium text-slate-300">CTR поиска Google</h2><strong className="mt-2 block text-3xl tabular-nums">{impressions ? percentDecimal.format(clicks / impressions) : "—"}</strong><p className="mt-1 text-xs text-slate-400">{impressions ? n(impressions) + " показов · весь gdquiz.com" : "Нет данных о показах"}</p></section>
                </div>
                <section className={panel} aria-labelledby="games-analytics">
                    <h2 id="games-analytics" className="text-lg font-semibold">Выбор игры и первый ответ</h2>
                    <p className="mt-1 text-sm text-slate-400">За 28 дней{preview && " · только Preview"}. Выборы считаются на главной, старты включают прямые переходы и повторы.</p>
                    <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                        <li className="rounded-lg border border-slate-700/70 p-3">
                            <strong>Расставь демонов</strong>
                            <p className="mt-1 text-slate-300">Выбрали: {n(gameCount("classic", "game_selected"))}</p>
                        </li>
                        <li className="rounded-lg border border-slate-700/70 p-3">
                            <strong>Сложнее или легче?</strong>
                            <p className="mt-1 text-slate-300">Выбрали: {n(gameCount("higher-lower", "game_selected"))} · Начали: {n(gameCount("higher-lower", "game_started"))} · Дали первый ответ: {n(gameCount("higher-lower", "game_first_answer"))}</p>
                            <p className="mt-1 text-slate-300">Завершили: {n(gameCount("higher-lower", "game_finished"))} · Сыграли снова: {n(gameCount("higher-lower", "game_replayed"))} · Поделились: {n(gameCount("higher-lower", "game_shared"))}</p>
                        </li>
                    </ul>
                </section>
                <section id="quiz" aria-label="Аналитика квиза" className="grid min-w-0 scroll-mt-4 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                    <div className={panel}>
                        <h2 className="text-lg font-semibold">Завершение квизов по режимам</h2>
                        <p className="mt-1 text-sm text-slate-400">Последние 28 дней{preview && " · только Preview"}. Сначала режимы с наибольшим числом незавершенных попыток.</p>
                        {!byUnfinished.length ? <p className="mt-4 text-sm text-slate-400">За этот период нет попыток.</p> : <>
                            <ul className="mt-4 grid gap-2">{byUnfinished.map((row) => {
                                const ratio = row.started ? Math.min(row.completed / row.started, 1) : 0;
                                return <li key={row.mode} className="min-w-0 rounded-lg border border-slate-700/70 bg-slate-950/50 p-3">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                                        <h3 className="text-sm font-semibold">{modeLabel(row.mode)}</h3>
                                        <p className="text-sm tabular-nums"><strong className="text-lime-200">{percent.format(ratio)}</strong> завершили</p>
                                    </div>
                                    <svg aria-hidden="true" viewBox="0 0 200 8" preserveAspectRatio="none" className="my-2 h-2 w-full overflow-hidden rounded-full">
                                        <rect width="200" height="8" fill="currentColor" className="text-slate-700" />
                                        <rect width={200 * ratio} height="8" fill="currentColor" className="text-lime-300" />
                                    </svg>
                                    <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-slate-300">
                                        <span>{n(row.completed)} из {n(row.started)} завершили</span>
                                        <span>{n(Math.max(0, row.started - row.completed))} не завершили</span>
                                        <span>Ср. счет: {row.averageScore == null ? "—" : decimal.format(row.averageScore)}</span>
                                        {row.started < 10 && <span className="text-amber-200">Мало попыток</span>}
                                    </p>
                                </li>;
                            })}</ul>
                            <p className="mt-3 text-xs text-slate-400">Незавершенные могут быть еще в процессе. Средний счет только по завершенным.</p>
                        </>}
                    </div>
                    <div className={panel}>
                        <h2 className="text-lg font-semibold">Источники сессий</h2>
                        {!data.sources.length ? <p className="mt-3 text-sm text-slate-400">Пока нет сессий.</p> : <ul className="mt-3 grid gap-3">{data.sources.map((row) =>
                            <li key={row.source} className="min-w-0 text-sm">
                                <div className="flex justify-between gap-2"><span>{sourceLabel(row.source)}</span><span className="tabular-nums">{n(row.visits)}</span></div>
                                <svg aria-hidden="true" viewBox="0 0 200 5" preserveAspectRatio="none" className="mt-1 h-1.5 w-full overflow-hidden rounded-full">
                                    <rect width="200" height="5" fill="currentColor" className="text-slate-800" />
                                    <rect width={200 * row.visits / Math.max(visits, 1)} height="5" fill="currentColor" className="text-lime-300/80" />
                                </svg>
                            </li>)}</ul>}
                        <p className="mt-3 text-xs text-slate-400">Это сессии браузера, не уникальные посетители.</p>
                        {data.visits.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer py-2">Сессии по дням (UTC)</summary><ul className="grid max-h-44 gap-1 overflow-y-auto tabular-nums text-slate-300">{data.visits.map((d) => <li key={d.day}>{label(d.day)}: {n(d.visits)}</li>)}</ul></details>}
                        <dl className="mt-4 grid gap-2 border-t border-slate-800 pt-3 text-sm">
                            <div className="flex justify-between gap-2"><dt>Поделились или скопировали ссылку</dt><dd className="tabular-nums">{actionCount("share_clicked")}</dd></div>
                            <div className="flex justify-between gap-2"><dt>Открыли квиз по ссылке</dt><dd className="tabular-nums">{actionCount("seed_opened")}</dd></div>
                        </dl>
                    </div>
                </section>
            </>}
            <section id="google" className={panel + " scroll-mt-4"}>
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="text-xs font-medium text-slate-400">Весь gdquiz.com · Google Search Console</p>
                        <h2 className="mt-1 text-lg font-semibold">Поиск Google</h2>
                        <p className="mt-1 text-sm text-slate-300">{data?.latestSearchDay ? "Окончательные данные по " + label(data.latestSearchDay) + " включительно" : "Окончательных данных пока нет"}</p>
                    </div>
                    {gscOAuthAvailable && <form action="/api/admin/search-console" method="post">
                        {input}<button type="submit" name="action" value={gscEnabled ? "sync" : "connect"} className={primary}>{gscEnabled ? "Обновить данные" : "Подключить Google"}</button>
                    </form>}
                </div>
                {gscMessage && <p role="status" className="mt-3 rounded-lg border border-slate-600 bg-slate-800/60 p-3 text-sm">{gscMessage}</p>}
                <div className="my-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-slate-300">
                    <span className={gscEnabled ? "font-semibold text-lime-200" : "font-semibold text-amber-200"}>{gscEnabled ? "Подключено" : gscOAuthAvailable ? "Не подключено" : "Импорт не настроен"}</span>
                    {oauthStatus?.expiresAt && <span>Тестовый доступ до {timeLabel.format(oauthStatus.expiresAt)} (Бендеры)</span>}
                    {oauthStatus?.lastImportAt && <span>Последний импорт: {timeLabel.format(oauthStatus.lastImportAt)} (Бендеры)</span>}
                    {gscEnabled && !oauthStatus?.lastImportAt && preview && <span>Время импорта пока не записано</span>}
                </div>
                {gscOAuthAvailable && <details className="mb-4 min-w-0 text-sm">
                    <summary className="cursor-pointer py-2 text-slate-300 focus-visible:outline-2 focus-visible:outline-lime-300">Настройки подключения</summary>
                    <p className="mt-1 text-slate-400">GDQuiz загружает только данные gdquiz.com. Доступ на чтение в тестовом режиме действует до 7 дней.</p>
                    {gscEnabled && gscPreviewTransferAvailable() && <form action="/api/admin/search-console" method="post" className="mt-2">
                        {input}<button type="submit" name="action" value="transfer" className={button}>Перенести доступ в прод</button>
                    </form>}
                    {gscEnabled && <form action="/api/admin/search-console" method="post" className="mt-2">
                        {input}<button type="submit" name="action" value="connect" className={button}>Переподключить Google</button>
                    </form>}
                </details>}
                {reports.length > 0 && data && <div className="grid min-w-0 gap-5">
                    <SearchHistory points={reports} />
                    <SearchBreakdown queries={data.queries.map((r) => ({ ...r, name: r.key }))}
                        countries={data.countries.map((r) => ({ ...r, name: country(r.key) }))} />
                </div>}
            </section>
        </div>
    );
}
