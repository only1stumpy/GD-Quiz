"use client";
import { Analytics } from "@vercel/analytics/next";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { buttonClass } from "@/components/ui/Button";
import { HomeCard } from "@/components/ui/HomeCard";
import { HomeMotion, useHomeReveals } from "@/components/ui/HomeMotion";
import { FIXED_LEVEL_COUNTS } from "@/types/difficulty";

const sizes = Object.values(FIXED_LEVEL_COUNTS);

export default function Home() {
    const { locale } = useLocales();
    const container = useHomeReveals<HTMLDivElement>();
    const stats = [
        { value:"1700+", label:locale("home.hardest") },
        { value:`${Math.min(...sizes)}–${Math.max(...sizes)}`, label:locale("home.levels") },
        { value:"∞", label:locale("home.att") },
    ];

    return (
        <div className="site-width" ref={container}>
            <Analytics />
            <section className="hero-layout" aria-labelledby="home-title">
                <div className="hero-copy">
                    <p className="hero-kicker">{locale("main.globalList")}</p>
                    <h1 id="home-title" className="site-home-title">GDQuiz</h1>
                    <p className="hero-lead">{locale("home.desc")}</p>
                    <div className="hero-actions">
                        <Link href="/quiz" className={buttonClass("main")}>
                            {locale("home.button")} <span className="hero-cta-arrow" aria-hidden="true">↗</span>
                        </Link>
                        <p className="hero-by">{locale("home.by", {author:"only1stumpy"})}</p>
                    </div>
                </div>
                <HomeMotion replayLabel={locale("home.replayMotion")} />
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
