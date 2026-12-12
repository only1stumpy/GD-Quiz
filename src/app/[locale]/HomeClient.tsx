"use client";

import { useLayoutEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/next";
import { takeLocaleHandoff } from "@/lib/locale-switch";
import { useLocales } from "@/hooks/useLocales";
import { GameCatalog } from "@/components/ui/GameCatalog";
import { HomeMotion } from "@/components/ui/HomeMotion";

export default function Home({framesEnabled}:{framesEnabled:boolean}) {
    const { locale } = useLocales();
    const [skipIntro, setSkipIntro] = useState(false);
    useLayoutEffect(() => {
        if (takeLocaleHandoff<boolean>("home")) setSkipIntro(true);
    }, []);

    return (
        <div className="site-width" data-skip-home-intro={skipIntro || undefined}>
            <Analytics />
            <section className="hero-layout game-home" aria-labelledby="home-title">
                <div className="hero-copy">
                    <h1 id="home-title" className="site-home-title">GDQuiz</h1>
                    <p className="hero-lead">{locale("games.intro")}</p>
                </div>
                <GameCatalog framesEnabled={framesEnabled}/>
                <HomeMotion replayLabel={locale("home.replayMotion")} skipIntro={skipIntro} />
            </section>
        </div>
    );
}
