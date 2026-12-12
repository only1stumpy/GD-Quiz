"use client";

import {lists} from "@/lib/lists";
import { YouTubeThumb } from "@/components/ui/YouTubeThumb";
import { useFormatter } from "next-intl";
import { Link } from "@/i18n/navigation";
import getVideoId from "@/functions/getVideoId";
import { useLocales } from "@/hooks/useLocales";
import { Button } from "@/components/ui/Button";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { useResults, useResultShare } from "@/hooks/useResults";

const shareAction = "ui-button text-sm";

export default function ResultPage() {
    const { locale } = useLocales();
    const format = useFormatter();
    const { mode, seed, seedPath, loading, receipt, result, shareUrl, goToModes } = useResults();
    const score = result ? `${format.number(result.score)} / ${format.number(result.total)}` : "";
    const modeLabel = ["easy", "normal", "hard", "custom", "friend"].includes(mode)
        ? locale(`quizPage.${mode}Button`) : "";
    const share = useResultShare({ shareUrl, score, modeLabel, cardTitle: locale("results.shareTitle"), mode, seed, receipt, correctPlaces: result?.correctPlaces });
    const canSeeScore = Boolean(result && receipt);

    return (
        <div className="site-width play-shell">
            <h1 className="play-title mb-5">{locale("results.title")}</h1>
            {loading ? (
                <p className="text-center text-(--chrome-muted)" role="status">{locale("quiz.loading")}</p>
            ) : !canSeeScore || !result || !receipt ? (
                <div className="rounded-2xl border border-white/15 bg-(--card-bg) p-6 text-center">
                    <p className="text-(--chrome-muted)">{locale("results.noLocalResult")}</p>
                    <Link href={seedPath} className={`${shareAction} mt-4`}>{locale("results.playThisSeed")}</Link>
                </div>
            ) : (
                <>
                    <section aria-labelledby="score-heading" className="glass-score mb-8 px-4 py-6 text-center md:p-8">
                        <h2 id="score-heading" className="text-sm font-semibold uppercase tracking-widest text-(--palette-accent-light)">
                            {locale("results.scoreLabel")}
                        </h2>
                        <p className="my-2 text-5xl font-black tabular-nums tracking-tight md:text-6xl"
                           aria-label={locale("results.scoreOf", { score: result.score, total: result.total })}>
                            {score}
                        </p>
                        <p className="mb-5 text-sm text-(--chrome-muted)">{locale("results.scoreExplain")}</p>
                        <div className="flex flex-wrap justify-center gap-2">
                            <button type="button" onClick={share.share} className={`${shareAction} ui-button--main`} disabled={!shareUrl || share.busy} aria-busy={share.busy} aria-describedby="public-share-note">{locale(share.busy ? "main.loading" : "results.shareResult")}</button>
                            {share.imageUrl && (
                                <a href={share.imageUrl} download="gdquiz-result.png" className={shareAction} onClick={share.logShare}>
                                    {locale("results.downloadCard")}
                                </a>
                            )}
                            <button type="button" onClick={share.copy} className={shareAction} disabled={!shareUrl}>
                                {locale("results.copySeed")}
                            </button>
                        </div>
                        <p id="public-share-note" className="mt-3 text-xs text-(--chrome-muted)">{locale("results.publicNote")}</p>
                        <p className="mt-2 min-h-5 text-sm text-(--chrome-muted)" role="status">
                            {share.status === "copied" ? locale("results.copiedSeed") :
                             share.status === "result-copied" ? locale("results.resultCopied") :
                             share.status === "publish-error" ? locale("results.publishError") :
                             share.status === "error" ? locale("results.shareFallback") : null}
                        </p>
                        {shareUrl && (
                            <input type="url" readOnly value={share.status === "copied" ? shareUrl : share.resultUrl ?? shareUrl} onFocus={event => event.currentTarget.select()}
                                   aria-label={locale(share.resultUrl && share.status !== "copied" ? "results.publicLink" : "results.copySeed")}
                                   className="mx-auto block w-full max-w-lg rounded-md border border-white/15 bg-(--palette-tray) px-3 py-2 text-center text-sm text-slate-200 focus-visible:outline-2 focus-visible:outline-(--palette-accent-light)" />
                        )}
                    </section>

                    {/* Compact rows: a full-width 16:9 thumbnail per level made ten levels several screens long. */}
                    <ol className="space-y-3">
                        {receipt.levels.map((level, index) => {
                            const correct = result.correctPlaces.get(level.id);
                            const isCorrect = correct === index + 1;
                            const videoId = getVideoId(level.verification_url);
                            return (
                                <li key={level.id} className={`${isCorrect ? "border-l-emerald-400 bg-emerald-950/70" : "border-l-rose-400 bg-rose-950/60"} flex items-center gap-3 rounded-xl border border-l-4 border-white/15 p-3 sm:gap-4`}>
                                    {videoId && (
                                        <YouTubeThumb video={videoId} size="mqdefault" alt=""
                                               width={320} height={180} className="aspect-video w-24 shrink-0 rounded-md border border-white/10 object-cover sm:w-40" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="break-words font-semibold sm:text-lg">{level.name}</p>
                                        <p className="text-sm text-slate-300">{level.list?lists[level.list]+" · #"+format.number(level.placement):locale("results.globalRank", { placement: level.placement })}</p>
                                        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-slate-200">
                                            <span>{locale("results.yourRank", { placement: index + 1 })}</span>
                                            <span className={isCorrect ? "text-emerald-300" : "text-rose-200"}>{locale("results.correctRank", { placement: correct ?? 0 })}</span>
                                        </p>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </>
            )}
            <p className="mt-8 text-center text-sm text-(--chrome-muted)">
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
