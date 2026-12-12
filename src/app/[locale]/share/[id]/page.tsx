import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { isAppLocale } from "@/i18n/locales";
import { socialMetadata } from "@/i18n/metadata";
import { ogPalettes } from "@/lib/og-palettes";
import { getPublicResult } from "@/lib/public-share";
import { shareMessages } from "@/i18n/share-messages";

export const dynamic = "force-dynamic";

type Props = PageProps<"/[locale]/share/[id]">;
const robots = { index: false, follow: true };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale, id } = await params;
    if (!isAppLocale(locale)) notFound();
    const [t, result] = await Promise.all([getTranslations({ locale }), getPublicResult(id)]);
    if (!result) return { title: t("results.unavailable"), robots };
    const title = `${t("results.shareTitle")} · ${t("results.scoreOf", { score: result.score, total: result.rows.length })}`;
    const description = `${t(`quizPage.${result.mode}Button`)}. ${t("results.playThisSeed")}`;
    return { ...socialMetadata(locale, title, description, "shared-result", id, `/share/${id}`), robots };
}

export default async function SharedResultPage({ params }: Props) {
    const { locale, id } = await params;
    if (!isAppLocale(locale)) notFound();
    const [t, format, result] = await Promise.all([getTranslations({ locale }), getFormatter({ locale }), getPublicResult(id)]);
    if (!result) notFound();
    const palette = ogPalettes[result.theme];
    const copy = shareMessages[locale];
    const replay = `/quiz/${result.mode}/${result.seed}`;
    return (
        <div className="site-width play-shell">
            <h1 className="play-title mb-5">{t("results.shareTitle")}</h1>
            <section className="glass-score mb-8 px-4 py-7 text-center" style={{
                background: `linear-gradient(135deg, ${palette.wash}, ${palette.surface})`,
                borderColor: palette.line, color: palette.light,
            }}>
                <p className="text-sm font-semibold uppercase tracking-wider" style={{ color: palette.accent }}>
                    {t(`quizPage.${result.mode}Button`)}
                </p>
                <p className="my-3 text-5xl font-black tabular-nums" aria-label={t("results.scoreOf", { score: result.score, total: result.rows.length })}>
                    {format.number(result.score)} / {format.number(result.rows.length)}
                </p>
                <Link href={replay} className="ui-button mt-3" style={{ borderColor: palette.accent, color: palette.light }}>
                    {t("results.playThisSeed")}
                </Link>
            </section>
            {/* Closed by default: the correct positions would spoil the same challenge for the visitor. */}
            <details className="shared-ranking">
            <summary className="mb-3 cursor-pointer">
                <span className="text-xl font-bold">{copy.sharedRanking}</span>
                <span className="block text-sm text-slate-300">{copy.spoiler}</span>
            </summary>
            <ol className="space-y-2">
                {result.rows.map((row, index) => (
                    <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-white/15 p-4"
                        style={{ backgroundColor: index + 1 === row.rank ? "#123029" : "#381921" }}>
                        <span className="min-w-0 break-words font-semibold">{format.number(index + 1)}. {row.name}</span>
                        <span className="text-sm text-slate-200">{t("results.correctRank", { placement: row.rank })}</span>
                    </li>
                ))}
            </ol>
            </details>
        </div>
    );
}
