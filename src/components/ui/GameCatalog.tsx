"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { activeGames, type GameId } from "@/lib/game-catalog";
import { featuredGames } from "@/lib/game-covers";
import { ModeScene } from "./ModeScene";
import { trackQuizEvent, createAttemptId } from "@/lib/quiz-events";
import "./game-catalog.css";

type Game = ReturnType<typeof activeGames>[number];

function GameCard({game,size}:{game:Game;size:"feature"|"compact"}) {
    const t = useTranslations("games");
    return (
        <Link className="game-card" data-game={game.id} data-size={size} href={game.href}
              onClick={() => trackQuizEvent("game_selected", game.id, createAttemptId())}>
            <span className="game-cover"><ModeScene id={game.id as GameId}/></span>
            <span className="game-card-body">
                <h2>{t(`${game.id}.title`)}</h2>
                <p>{t(`${game.id}.summary`)}</p>
            </span>
        </Link>
    );
}

/** Full catalog: the three main games first, then the smaller modes. */
export function GameCatalog({framesEnabled}:{framesEnabled:boolean}) {
    const t = useTranslations("games");
    const games = activeGames(framesEnabled);
    const featured = games.filter(game => featuredGames.includes(game.id));
    const rest = games.filter(game => !featuredGames.includes(game.id));
    return (
        <section className="site-width game-catalog" aria-labelledby="games-heading">
            <h1 id="games-heading">{t("heading")}</h1>
            <ul className="game-grid" data-size="feature">
                {featured.map(game => <li key={game.id}><GameCard game={game} size="feature"/></li>)}
            </ul>
            <h2 className="game-catalog-subhead">{t("more")}</h2>
            <ul className="game-grid" data-size="compact">
                {rest.map(game => <li key={game.id}><GameCard game={game} size="compact"/></li>)}
            </ul>
        </section>
    );
}

/** Home page shortcut to the main games. */
export function FeaturedGames({total}:{total:number}) {
    const t = useTranslations("games");
    const games = activeGames(false).filter(game => featuredGames.includes(game.id));
    return (
        <section className="home-games" aria-labelledby="home-games-heading" data-home-reveal>
            <div className="home-games-head">
                <h2 id="home-games-heading">{t("start")}</h2>
                <Link href="/games">{t("all",{count:total})} →</Link>
            </div>
            <ul className="game-grid" data-size="feature">
                {games.map(game => <li key={game.id}><GameCard game={game} size="feature"/></li>)}
            </ul>
        </section>
    );
}
