"use client";

import { useTranslations } from "next-intl";
import {GameArt} from "./GameArt";
import { Link } from "@/i18n/navigation";
import { activeGames } from "@/lib/game-catalog";
import { trackQuizEvent, createAttemptId } from "@/lib/quiz-events";

export function GameCatalog({framesEnabled}:{framesEnabled:boolean}) {
    const t = useTranslations("games");
    const games=activeGames(framesEnabled);
    const back=useTranslations("errors");
    return (
        <section className="site-width game-catalog" aria-labelledby="games-heading">
            <Link href="/" className="catalog-back">← {back("home")}</Link>
            <h1 id="games-heading">{t("heading")}</h1>
            <ul className="game-catalog-grid">
                {games.map(({id, href, icon},i) => (
                    <li key={id} className="game-catalog-item">
                        <Link className="game-card" data-game={id} href={href} onClick={() => trackQuizEvent("game_selected", id, createAttemptId())}>
                            <GameArt icon={icon}/>
                            <span className="game-number" aria-hidden="true">{String(i+1).padStart(2,"0")}</span>
                            <h2>{t(`${id}.title`)}</h2>
                            <p>{t(`${id}.summary`)}</p>
                            <span className="game-card-action">{t(`${id}.action`)} <span aria-hidden="true">→</span></span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
