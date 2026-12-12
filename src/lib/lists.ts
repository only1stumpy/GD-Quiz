export const lists = {global:"Global Demonlist",challenge:"Challenge List",ill:"ILL"} as const;
export type ListId = keyof typeof lists;
export function quizReplayPath(list?:ListId){
    return list==="challenge"||list==="ill"?"/quiz?list="+list:"/quiz";
}
export const modes = ["daily","gdle","roulette","rank","verifier","retro","completions","placement","frames"] as const;
export type Mode = typeof modes[number];
export function available(mode: Mode, list: ListId) {
    return list==="global" || ["daily","gdle","roulette","rank"].includes(mode) || (mode==="verifier" && list==="challenge");
}
export const columns = ["rank","creator","verifier","version","length","objects"] as const;
export type Cell = {value:string|number|null; mark:string};
export type SpinLevel={gdId:number;name:string;holder:string;rank:number};
export type Wheel={sectors:Pick<SpinLevel,"name"|"rank">[];phase:"ready"|"playing"|"cleared"|"done";poolSize:number;current?:SpinLevel;history:{gdId:number;name:string;percent:number}[]};
export type Board = {
    wheel?:Wheel;
    image?:string; source?:string;
    token:string; expires:number; now:number; score:number; done:boolean;
    question?:string; choices?:string[]; max?:number; tolerance?:number;
    guesses?:{id:number;name:string;cells:Cell[]}[];
    result?:{correct:boolean;answer:string;delta?:number;question?:string};
};
