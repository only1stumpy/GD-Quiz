"use client";
import { Analytics } from "@vercel/analytics/next";
import { Link } from "@/i18n/navigation";
import { useLocales } from "@/hooks/useLocales";
import { buttonClass } from "@/components/ui/Button";
import { HomeCard } from "@/components/ui/HomeCard";
import { FIXED_LEVEL_COUNTS } from "@/types/difficulty";

const sample = [{name:"Grief",mark:"◆"},{name:"The Golden",mark:"✦"},{name:"Acu",mark:"◈"}];
const sizes = Object.values(FIXED_LEVEL_COUNTS);

export default function Home() {
    const { locale } = useLocales();
    const stats = [
        { value:"1700+", label:locale("home.hardest") },
        { value:`${Math.min(...sizes)}–${Math.max(...sizes)}`, label:locale("home.levels") },
        { value:"∞", label:locale("home.att") },
    ];

    return (
        <div className="site-width">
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
                <div className="hero-showcase" aria-hidden="true">
                    <span className="hero-light-trail" />
                    <div className="glass-display">
                        <div className="glass-display-top">
                            <span>GDQuiz / Demonlist</span>
                            <span className="glass-display-dots"><i /><i /><i /></span>
                        </div>
                        <ul className="glass-demo-list">
                            {sample.map(({name,mark},i) => (
                                <li key={name}>
                                    <span className="demo-rank">0{i+1}</span>
                                    <span className="demo-icon">{mark}</span>
                                    <strong>{name}</strong>
                                    <span className="demo-grip">⠿</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>
            <dl className="hero-stats">
                {stats.map(({value,label}) => (
                    <div key={value}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            <section className="feature-grid">
                <HomeCard badge="◇" title={locale("home.legendary")} description={locale("home.brutal")} />
                <HomeCard badge="▷" title={locale("home.epic")} description={locale("home.vid")} />
                <HomeCard badge="✦" title={locale("home.ultimate")} description={locale("home.mastery")} />
            </section>
        </div>
    );
}
