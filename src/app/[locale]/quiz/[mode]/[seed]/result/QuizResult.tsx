"use client";

import Image from "next/image";
import { useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import getVideoId from "@/functions/getVideoId";
import { useLocales } from "@/hooks/useLocales";
import { Button } from "@/components/ui/Button";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { useResults, useResultShare } from "@/hooks/useResults";

const shareAction = "inline-flex min-h-11 items-center justify-center rounded-xl border border-white/25 bg-slate-800 px-4 py-2 text-sm font-semibold transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-200";

export default function ResultPage() {
    const { locale } = useLocales();
    const format = useFormatter();
    const { mode, seedPath, loading, receipt, result, shareUrl, goToModes } = useResults();
    const score = result ? `${format.number(result.score)} / ${format.number(result.total)}` : "";
    const modeLabel = ["easy", "normal", "hard", "custom", "friend"].includes(mode)
        ? locale(`quizPage.${mode}Button`) : "";
    const share = useResultShare({ shareUrl, score, modeLabel, cardTitle: locale("results.shareTitle"), mode, receipt });
    const canSeeScore = Boolean(result && receipt);

    return (
        <div className="min-h-screen max-w-3xl mx-auto px-4 py-12 text-white">
            <h1 className="text-3xl font-bold text-center mb-6">{locale("results.title")}</h1>
            {loading ? (
                <p className="text-center text-slate-300" role="status">{locale("quiz.loading")}</p>
            ) : !canSeeScore || !result || !receipt ? (
                <div className="rounded-2xl border border-white/15 bg-slate-900 p-6 text-center">
                    <p className="text-slate-300">{locale("results.noLocalResult")}</p>
                    <Link href={seedPath} className={`${shareAction} mt-4`}>{locale("results.playThisSeed")}</Link>
                </div>
            ) : (
                <>
                    <section aria-labelledby="score-heading" className="mb-8 rounded-2xl border border-white/15 bg-slate-900 p-5 text-center md:p-8">
                        <h2 id="score-heading" className="text-sm font-semibold uppercase tracking-widest text-cyan-200">
                            {locale("results.scoreLabel")}
                        </h2>
                        <p className="my-2 text-5xl font-black tabular-nums tracking-tight md:text-6xl"
                           aria-label={locale("results.scoreOf", { score: result.score, total: result.total })}>
                            {score}
                        </p>
                        <p className="mb-5 text-sm text-slate-300">{locale("results.scoreExplain")}</p>
                        <div className="flex flex-wrap justify-center gap-2">
                            {share.canShareFile && (
                                <button type="button" onClick={share.share} className={shareAction}>{locale("results.shareResult")}</button>
                            )}
                            {share.imageUrl && (
                                <a href={share.imageUrl} download="gdquiz-result.png" className={shareAction} onClick={share.logShare}>
                                    {locale("results.downloadCard")}
                                </a>
                            )}
                            <button type="button" onClick={share.copy} className={shareAction} disabled={!shareUrl}>
                                {locale("results.copySeed")}
                            </button>
                        </div>
                        <p className="mt-2 min-h-5 text-sm text-slate-300" role="status">
                            {share.status === "copied" ? locale("results.copiedSeed") :
                             share.status === "error" ? locale("results.shareFallback") : null}
                        </p>
                        {shareUrl && (
                            <input type="url" readOnly value={shareUrl} onFocus={event => event.currentTarget.select()}
                                   aria-label={locale("results.copySeed")}
                                   className="mx-auto block w-full max-w-lg rounded-md border border-white/15 bg-slate-950 px-3 py-2 text-center text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-cyan-200" />
                        )}
                    </section>

                    <ol className="space-y-4">
                        {receipt.levels.map((level, index) => {
                            const correct = result.correctPlaces.get(level.id);
                            const isCorrect = correct === index + 1;
                            const videoId = getVideoId(level.verification_url);
                            return (
                                <li key={level.id} className={`${isCorrect ? "bg-emerald-950" : "bg-rose-950"} p-4 rounded-xl border border-white/15`}>
                                    <div className="mb-2 flex flex-wrap justify-between gap-2 text-sm text-slate-200">
                                        <span>{locale("results.yourRank", { placement: index + 1 })}</span>
                                        <span>{locale("results.correctRank", { placement: correct ?? 0 })}</span>
                                    </div>
                                    <div className="mb-2 flex flex-wrap justify-between gap-2">
                                        <p className="font-semibold">{level.name}</p>
                                        <p className="text-sm text-slate-200">{locale("results.globalRank", { placement: level.placement })}</p>
                                    </div>
                                    {videoId && (
                                        <Image src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`} alt={level.name}
                                               width={480} height={360} className="w-full aspect-video object-cover rounded-md border border-white/10" />
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                </>
            )}
            <p className="mt-8 text-center text-sm text-slate-300">
                {locale("results.thanks")}
                <ExternalLink href="https://discord.gg/H4EU4KvSkR">{locale("main.discord")}</ExternalLink>
                {locale("main.or")}
                <ExternalLink href="https://t.me/only1stumpyy">Telegram</ExternalLink>
            </p>
            <div className="text-center mt-6">
                <Button onClick={goToModes} type="main" textContent={locale("results.playAgain")} />
            </div>
        </div>
    );
}
