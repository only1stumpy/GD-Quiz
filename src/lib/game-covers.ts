import type {GameId} from "./game-catalog";

// Catalog covers use verification thumbnails of well-known demons, so every mode shows
// real Geometry Dash footage. Video IDs come from the Global Demonlist verification links.
export type Cover = {level:string; video:string};
export const gameCovers:Record<GameId,Cover[]> = {
    classic:[{level:"Tidal Wave",video:"9fsZ014qB3s"}],
    "higher-lower":[{level:"Bloodbath",video:"twTw4fjT0ik"},{level:"Acu",video:"z6l74Mkoxm8"}],
    daily:[{level:"Flamewall",video:"x4Io4zkWVRw"}],
    gdle:[{level:"Zodiac",video:"N4QjElo58_o"}],
    roulette:[{level:"Cataclysm",video:"vGV4j8C66JY"}],
    rank:[{level:"Slaughterhouse",video:"kpcF1-QAHQc"}],
    verifier:[{level:"Kenos",video:"Bs1kVySdUtI"}],
    retro:[{level:"The Golden",video:"wpS5PSHmji0"}],
    completions:[{level:"Abyss of Darkness",video:"ejJkpqcMMCY"}],
    placement:[{level:"Avernus",video:"16Zh8jssanc"}],
    frames:[{level:"Erebus",video:"8csWDx6C2YI"}],
};

/** The three games shown first in the catalog and on the home page. */
export const featuredGames:GameId[] = ["classic","higher-lower","daily"];
