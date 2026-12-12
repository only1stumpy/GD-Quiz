import {activeGames} from "./game-catalog";
import global from "./global-snapshot.json";
import others from "./other-snapshots.json";
import {framesEnabled} from "./frames";
import {lists,type ListId} from "./lists";

// Send only the podiums and totals. A level appearing in two rankings
// contributes one entry to each, so this is not a unique-level count.
const catalogs={global:global.rows,...others};
function podium(rows:{id:number;name:string;rank:number}[]){
    return rows.slice(0,3).map(({id,name,rank})=>({id,name,placement:rank}));
}
export const homeOverview={
    games:activeGames(framesEnabled).length,
    listCount:Object.keys(lists).length,
    entries:Object.values(catalogs).reduce((n,rows)=>n+rows.length,0),
    podiums:{
        global:podium(catalogs.global),
        challenge:podium(catalogs.challenge),
        ill:podium(catalogs.ill),
    } satisfies Record<ListId,ReturnType<typeof podium>>,
};
