import {modes} from "./lists";
// Stable IDs are shared by the catalog and analytics. Individual games own their own rules.
export const gameCatalog = [
    { id: "classic", href: "/quiz", icon: "ranking" },
    { id: "higher-lower", href: "/higher-lower", icon: "comparison" },
    ...modes.map(id=>({id,href:`/games/${id}`,icon:id})),
] as const;

export type GameId = typeof gameCatalog[number]["id"];
export const gameIds = gameCatalog.map(({id}) => id) as [GameId, ...GameId[]];
