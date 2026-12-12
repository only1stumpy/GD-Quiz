export const lists = {global:"Global Demonlist",challenge:"Challenge List · Top 100",ill:"ILL · Top 100"} as const;
export type ListId = keyof typeof lists;
export function quizReplayPath(list?:ListId){
    return list==="challenge"||list==="ill"?"/quiz?list="+list:"/quiz";
}
export const modes = ["daily","gdle","roulette","verifier","retro","completions","placement","frames"] as const;
export type Mode = typeof modes[number];
export function available(mode: Mode, list: ListId) {
    return list==="global" || ["daily","gdle","roulette"].includes(mode) || (mode==="verifier" && list==="challenge");
}
export const columns = ["rank","creator","verifier","version","length","objects"] as const;
export type Cell = {value:string|number|null; mark:string};
export type Board = {
    image?:string; source?:string;
    token:string; expires:number; now:number; score:number; done:boolean;
    question?:string; choices?:string[]; max?:number; tolerance?:number;
    guesses?:{id:number;name:string;cells:Cell[]}[];
    result?:{correct:boolean;answer:string;delta?:number;question?:string};
};
