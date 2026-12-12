import snapshots from "./rankings";
import getVideoId from "@/functions/getVideoId";

export function alternatePool(list:"challenge"|"ill"){
    return snapshots[list].map(({id,name,holder,rank,video})=>{
        const videoId=getVideoId(video);
        const playable=videoId&&/^[\w-]{11}$/.test(videoId)?videoId:undefined;
        return {id,name,holder,placement:rank,videoId:playable,
            payload:{id,name,holder,placement:rank,list,verification_url:playable?"https://www.youtube.com/watch?v="+playable:""}};
    });
}
