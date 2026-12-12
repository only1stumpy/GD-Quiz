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

export default function Home() {
    const { locale } = useLocales();
    const [skipIntro, setSkipIntro] = useState(false);
    useLayoutEffect(() => {
        if (takeLocaleHandoff<boolean>("home")) setSkipIntro(true);
    }, []);
    const container = useHomeReveals<HTMLDivElement>(skipIntro);
    const stats = [
        { value:"1800+", label:locale("home.hardest") },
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
                            {locale("games.daily.action")}
                        </Link>
                        <p className="hero-by">{locale("home.by", {author:"only1stumpy"})}</p>
                    </div>
                </div>
                <HomeMotion replayLabel={locale("home.replayMotion")} skipIntro={skipIntro} />
            </section>
            <dl className="hero-stats" data-home-reveal>
                {stats.map(({value,label}) => (
                    <div key={value}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            <section className="feature-grid" data-home-reveal>
                <HomeCard badge="◇" title={locale("home.legendary")} description={locale("home.brutal")} />
                <HomeCard badge="▷" title={locale("home.epic")} description={locale("home.vid")} />
                <HomeCard badge="✦" title={locale("home.ultimate")} description={locale("home.mastery")} />
            </section>
        </div>
    );
}
