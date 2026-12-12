"use client";

import type {ListId} from "@/lib/lists";
import {ListPicker} from "./ui/ListPicker";
import {GameBackLink} from "./ui/GameBackLink";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { useQuizLaunch } from "@/components/QuizLaunch";
import DifficultyCard from "@/components/ui/DifficultyCard";
import { buttonClass } from "@/components/ui/Button";

const difficulties = ["easy","normal","hard","custom"] as const;

export default function QuizClient({list}:{list:ListId}) {
    const { locale } = useLocales();
    const { busy: isLoading, start } = useQuizLaunch();

    return (
        <section className="site-width mode-shell" aria-busy={isLoading}>
            <GameBackLink/>
            <ListPicker list={list} path="/quiz"/>
            <h1 className="mode-heading mt-3">{locale("quizPage.title")}</h1>
            <div className="relative mt-6 sm:mt-8">
                <div className="mode-grid">
                    {difficulties.map(mode => (
                        <DifficultyCard key={mode} list={list} locale={locale} difficulty={mode} start={input=>start({...input,list})} disabled={isLoading} />
                    ))}
                </div>
            </div>
            <div className="mode-friend mt-5 flex flex-wrap items-center gap-4 p-4 sm:gap-5 sm:p-6">
                <Image className="mode-face shrink-0" src="/icons/friend.png" alt="" width={48} height={48} unoptimized />
                <div className="min-w-0 flex-1 basis-48 space-y-1">
                    <h2 className="text-lg font-bold sm:text-xl">{locale("quizPage.friendTitle")}</h2>
                    <p className="text-sm text-(--glass-muted)">{locale("quizPage.friendDesc")}</p>
                </div>
                <Link href={"/quiz/friend"+(list==="global"?"":"?list="+list)} className={buttonClass("friend")}>
                    {locale("quizPage.friendButton")}
                </Link>
            </div>
        </section>
    );
}
