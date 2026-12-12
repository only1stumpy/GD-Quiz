"use client";
import { useLayoutEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/next";
import { takeLocaleHandoff } from "@/lib/locale-switch";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { buttonClass } from "@/components/ui/Button";
import { FeaturedGames } from "@/components/ui/GameCatalog";
import { HomeMotion, useHomeReveals } from "@/components/ui/HomeMotion";
import type {homeOverview} from "@/lib/home-overview";

export default function Home({overview}:{overview:typeof homeOverview}) {
    const { locale } = useLocales();
    const [skipIntro, setSkipIntro] = useState(false);
    useLayoutEffect(() => {
        if (takeLocaleHandoff<boolean>("home")) setSkipIntro(true);
    }, []);
    const container = useHomeReveals<HTMLDivElement>(skipIntro);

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
            <FeaturedGames total={overview.games} />
        </div>
    );
}
