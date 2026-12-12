import {test,expect} from "bun:test";
import {homeOverview} from "../src/lib/home-overview";
import {activeGames} from "../src/lib/game-catalog";
import {framesEnabled} from "../src/lib/frames";
import {lists} from "../src/lib/lists";
import global from "../src/lib/global-snapshot.json";
import others from "../src/lib/other-snapshots.json";

test("landing page counts active games and ranking entries without sending catalogs",()=>{
    expect(homeOverview.games).toBe(activeGames(framesEnabled).length);
    expect(homeOverview.listCount).toBe(Object.keys(lists).length);
    expect(homeOverview.entries).toBe(global.rows.length+others.challenge.length+others.ill.length);
    for(const [id,rows] of Object.entries(homeOverview.podiums)){
        expect(rows.map(x=>x.placement)).toEqual([1,2,3]);
        const source=id==="global"?global.rows:others[id as keyof typeof others];
        expect(rows.map(x=>x.name)).toEqual(source.slice(0,3).map(x=>x.name));
    }
    expect(JSON.stringify(homeOverview).length).toBeLessThan(1500);
});
