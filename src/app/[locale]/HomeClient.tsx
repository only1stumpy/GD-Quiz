"use client";
import { useLayoutEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/next";
import { takeLocaleHandoff } from "@/lib/locale-switch";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { buttonClass } from "@/components/ui/Button";
import { HomeCard } from "@/components/ui/HomeCard";
import { HomeMotion, useHomeReveals } from "@/components/ui/HomeMotion";
import { locales } from "@/i18n/locales";
import type {homeOverview} from "@/lib/home-overview";
import {useFormatter} from "next-intl";

export default function Home({overview}:{overview:typeof homeOverview}) {
    const { locale } = useLocales();
    const fmt=useFormatter();
    const [skipIntro, setSkipIntro] = useState(false);
    useLayoutEffect(() => {
        if (takeLocaleHandoff<boolean>("home")) setSkipIntro(true);
    }, []);
    const container = useHomeReveals<HTMLDivElement>(skipIntro);
    const stats = [
        { value:overview.games, label:locale("home.modes") },
        { value:overview.listCount, label:locale("home.rankings") },
        { value:fmt.number(overview.entries), label:locale("home.entries") },
        { value:locales.length, label:locale("home.interfaceLanguages") },
    ];

    return (
        <div className="site-width" ref={container} data-skip-home-intro={skipIntro || undefined}>
            <Analytics />
            <section className="hero-layout" aria-labelledby="home-title">
                <div className="hero-copy">
                    <h1 id="home-title" className="site-home-title">GDQuiz</h1>
                    <p className="hero-lead">{locale("games.intro")}</p>
                    <div className="hero-actions">
                        <Link href="/games" className={buttonClass("main")}>
                            {locale("home.button")}
                        </Link>
                        <p className="hero-by">{locale("home.by", {author:"only1stumpy"})}</p>
                    </div>
                </div>
                <HomeMotion podiums={overview.podiums} replayLabel={locale("home.replayMotion")} skipIntro={skipIntro} />
            </section>
            <dl className="hero-stats" data-home-reveal>
                {stats.map(({value,label}) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            <section className="feature-grid" data-home-reveal>
                <HomeCard badge="comparison" title={locale("home.compare")} description={locale("home.compareDesc")} />
                <HomeCard badge="daily" title={locale("home.guess")} description={locale("home.guessDesc")} />
                <HomeCard badge="retro" title={locale("home.history")} description={locale("home.historyDesc")} />
            </section>
        </div>
    );
}
