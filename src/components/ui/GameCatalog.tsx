"use client";

import changes from "@/lib/changes.json";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { activeGames } from "@/lib/game-catalog";
import { trackQuizEvent, createAttemptId } from "@/lib/quiz-events";

export function GameCatalog({framesEnabled}:{framesEnabled:boolean}) {
    const t = useTranslations("games");
    const a = useTranslations("arcade");
    return (
        <section className="game-catalog" aria-labelledby="games-heading">
            <h2 id="games-heading">{t("heading")}</h2>
            <ul className="game-catalog-grid">
                {activeGames(framesEnabled).map(({id, href, icon}) => (
                    <li key={id} className="game-catalog-item">
                        <Link className="game-card" href={href} onClick={() => trackQuizEvent("game_selected", id, createAttemptId())}>
                            <span className="game-card-icon" aria-hidden="true">
                                {icon!=="ranking" && icon!=="comparison" ? ({frames:"▧",daily:"24",gdle:"?",verifier:"✓",retro:"↶",roulette:"±",completions:"%",placement:"#"})[icon] :
                                <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                    {icon === "ranking" ? <path d="M4 6h16M4 12h11M4 18h6"/> :
                                        <path d="M7 19V5m-3 3 3-3 3 3m7-3v14m-3-3 3 3 3-3"/>}
                                </svg>}
                            </span>
                            <h3>{t(`${id}.title`)}</h3>
                            <p>{t(`${id}.summary`)}</p>
                            <span className="game-card-action">{t(`${id}.action`)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
            <aside className="mt-6 mb-5">
                <h2>{a("changes")} · Global Demonlist</h2>
                <ul className="flex flex-wrap gap-4 text-sm">{changes.map(c=><li key={c.name}>
                    <time>{c.date}</time> · <strong>+ {c.name}</strong> · #{c.rank}
                </li>)}</ul>
            </aside>
        </section>
    );
}
