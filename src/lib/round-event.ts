import {STREAK_LIMIT} from "./higher-lower-types";
export function eventLimit(mode:string){return mode==="higher-lower"?STREAK_LIMIT:mode==="roulette"?100:50}
// The DB requires a score denominator even for a zero-point loss.
// Guessing games award 8..1 points. Streak games count the losing round too.
export function eventFields<T extends {name:string;mode:string;levelCount?:number;score?:number}>(event:T){
    if(event.name!=="game_finished")return {...event,name:roundEventName(event)};
    const score=event.score;
    if(score===undefined||!Number.isInteger(score)||score<0||score>eventLimit(event.mode??""))throw Error("Invalid score");
    const guesses=["daily","gdle","frames"].includes(event.mode);
    const cap=event.mode==="retro"?16:event.mode==="placement"?21:eventLimit(event.mode);
    const levelCount=event.mode==="roulette"?100:guesses?8:Math.min(score+1,cap);
    if(score>levelCount)throw Error("Score exceeds game limit");
    return {...event,levelCount};
}

// The existing unique (attempt_id, name) index makes retries idempotent.
export function roundEventName(event:{name:string;mode?:string;levelCount?:number}){
    if(event.name!=="game_round")return event.name;
    const n=event.levelCount;
    if(!n||!Number.isInteger(n)||n<1||n>eventLimit(event.mode??""))throw Error("Invalid round");
    return "game_round_"+n;
}
