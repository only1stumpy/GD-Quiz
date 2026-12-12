// The existing unique (attempt_id, name) index makes retries idempotent.
export function roundEventName(event:{name:string;levelCount?:number}){
    if(event.name!=="game_round")return event.name;
    const n=event.levelCount;
    if(!n||!Number.isInteger(n)||n<1||n>50)throw Error("Invalid round");
    return "game_round_"+n;
}
