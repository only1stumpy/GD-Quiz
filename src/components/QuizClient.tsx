"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { useLevels } from "@/hooks/useLevels";
import DifficultyCard from "@/components/ui/DifficultyCard";
import { buttonClass } from "@/components/ui/Button";

const difficulties = ["easy","normal","hard","custom"] as const;

export default function QuizClient() {
    const { locale } = useLocales();
    const [isLoading, setIsLoading] = useState(false);
    const { storeLevels } = useLevels(setIsLoading);

    return (
        <section className="site-width mode-shell" aria-busy={isLoading}>
            <p className="hero-kicker">{locale("main.globalList")}</p>
            <h1 className="mode-heading mt-3">{locale("quizPage.title")}</h1>
            <div className="relative mt-6 sm:mt-8">
                <div className="mode-grid">
                    {difficulties.map(mode => (
                        <DifficultyCard key={mode} locale={locale} difficulty={mode} storeLevels={storeLevels} disabled={isLoading} />
                    ))}
                </div>
                {isLoading && (
                    <p className="mt-4 flex items-center gap-2 text-sm text-(--glass-muted)" role="status">
                        <span className="size-4 rounded-full border-2 border-white/30 border-t-white motion-safe:animate-spin" aria-hidden="true" />
                        {locale("quiz.loading")}
                    </p>
                )}
            </div>
            <div className="mode-friend mt-5 flex flex-wrap items-center gap-4 p-4 sm:gap-5 sm:p-6">
                <span aria-hidden="true" className="mode-icon shrink-0">✦</span>
                <div className="min-w-0 flex-1 basis-48 space-y-1">
                    <h2 className="text-lg font-bold sm:text-xl">{locale("quizPage.friendTitle")}</h2>
                    <p className="text-sm text-(--glass-muted)">{locale("quizPage.friendDesc")}</p>
                </div>
                <Link href="/quiz/friend" className={buttonClass("friend")}>
                    {locale("quizPage.friendButton")}
                </Link>
            </div>
        </section>
    );
}
