"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { useLevels } from "@/hooks/useLevels";
import DifficultyCard from "@/components/ui/DifficultyCard";
import { buttonClass } from "@/components/ui/Button";

export default function QuizClient() {
    const { locale } = useLocales();
    const [isLoading, setIsLoading] = useState(false);
    const { storeLevels } = useLevels(setIsLoading);

    return (
        <section className="mx-auto w-full max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-14">
            <h1 className="text-center text-3xl font-bold sm:text-5xl">
                {locale("quizPage.title")}
            </h1>
            {isLoading ? (
                <div className="grid min-h-96 place-items-center" role="status">
                    <span className="size-10 rounded-full border-4 border-white/30 border-t-white motion-safe:animate-spin" aria-hidden="true" />
                    <span className="sr-only">{locale("quiz.loading")}</span>
                </div>
            ) : (
                <div className="my-9 flex flex-col gap-6 sm:gap-8">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <DifficultyCard locale={locale} difficulty="easy" storeLevels={storeLevels} />
                        <DifficultyCard locale={locale} difficulty="normal" storeLevels={storeLevels} />
                        <DifficultyCard locale={locale} difficulty="hard" storeLevels={storeLevels} />
                        <DifficultyCard locale={locale} difficulty="custom" storeLevels={storeLevels} />
                    </div>
                    <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-(--card-border) bg-(--card-bg) p-5 sm:gap-6 sm:p-8">
                        <Image src="/icons/friend.png" alt="" width={56} height={56} />
                        <div className="min-w-0 flex-1 basis-48 space-y-1">
                            <h2 className="text-xl font-bold sm:text-2xl">{locale("quizPage.friendTitle")}</h2>
                            <p className="text-(--chrome-muted)">{locale("quizPage.friendDesc")}</p>
                        </div>
                        <Link href="/quiz/friend" className={buttonClass("friend")}>
                            {locale("quizPage.friendButton")}
                        </Link>
                    </div>
                </div>
            )}
        </section>
    );
}
