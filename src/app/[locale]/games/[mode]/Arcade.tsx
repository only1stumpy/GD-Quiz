"use client";
import {useEffect,useEffectEvent,useRef,useState} from "react";
import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";
import {available,columns,lists,type Board,type Mode,type ListId} from "@/lib/lists";
import SaveScore from "@/components/ui/SaveScore";
import {ListPicker} from "@/components/ui/ListPicker";
import {createAttemptId,trackQuizEvent,trackGameLink,gameSharePath} from "@/lib/quiz-events";
import "./arcade.css";

type Props={mode:Mode;list:ListId};
type Suggestion={id:number;name:string;holder:string};
const storage={
    get(key:string){try{return localStorage.getItem(key)}catch{return null}},
    set(key:string,value:string){try{localStorage.setItem(key,value)}catch{/* private browsing */}}
};
async function request<T>(params:object,signal:AbortSignal):Promise<T>{
    const res=await fetch("/api/arcade",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(params),signal});
    if(!res.ok)throw res.status;
    return res.json();
}
export default function Arcade({mode,list}:Props){
    const t=useTranslations("games"),a=useTranslations("arcade");
    return <section className="arcade">
        <Link className="comparison-back" href="/">{t("higher-lower.back")}</Link>
        <h1>{t(mode+".title")}</h1>
        <p>{t(mode+".summary")}</p>
        <ListPicker list={list} path={"/games/"+mode}/>
        {available(mode,list)?<Game key={mode+list} mode={mode} list={list}/>:<p role="status">{a("unavailable")}</p>}
    </section>;
}
function Game({mode,list}:Props){
    const t=useTranslations("games.higher-lower"),a=useTranslations("arcade"),games=useTranslations("games"),title=games(mode+".title");
    const key="gdquiz:v1:"+mode+":"+list;
    const [board,setBoard]=useState<Board>(),[busy,setBusy]=useState(false),[error,setError]=useState("");
    const [input,setInput]=useState(""),[hits,setHits]=useState<Suggestion[]>(),[index,setIndex]=useState(0);
    const [best,setBest]=useState(0),[clock,setClock]=useState(""),[copied,setCopied]=useState(false);
    const active=useRef<AbortController|null>(null),attempt=useRef<string|null>(null);
    const field=useRef<HTMLInputElement>(null),heading=useRef<HTMLHeadingElement>(null);
    async function send(answer?:string,replay=false){
        if(active.current)return;
        const controller=new AbortController();
        active.current=controller;
        setBusy(true);setError("");
        try{
            let token=replay?undefined:board?.token??storage.get(key)??undefined;
            const call=()=>request<Board>({mode,list,token,answer},controller.signal);
            let next:Board;
            try{next=await call()}catch(status){
                if(status!==410||answer!==undefined||!token)throw status;
                token=undefined;
                next=await call();
            }
            if(controller.signal.aborted)return;
            if(!token){
                attempt.current=createAttemptId();
                storage.set(key+":id",attempt.current??"");
                trackQuizEvent("game_started",mode,attempt.current,{source:list});
                if(replay)trackQuizEvent("game_replayed",mode,attempt.current,{source:list});
            }else attempt.current=storage.get(key+":id")||attempt.current;
            if(answer===undefined&&!replay)trackGameLink(mode,list,attempt.current);
            if(answer!==undefined&&answer!=="broken"){
                trackQuizEvent("game_round",mode,attempt.current,{source:list,
                    levelCount:next.guesses?.length??(board?.score??0)+1,score:Number(next.result?.correct===true)});
                if(!board?.score&&!board?.guesses?.length)trackQuizEvent("game_first_answer",mode,attempt.current,{source:list});
                if(next.done)trackQuizEvent("game_finished",mode,attempt.current,{score:next.score,source:list});
            }
            const record=Math.max(next.score,Number(storage.get(key+":best"))||0);
            storage.set(key+":best",String(record));setBest(record);
            storage.set(key,next.token);
            setInput("");setHits(undefined);setBoard(next);setCopied(false);
            if(answer!==undefined||replay)requestAnimationFrame(()=> (next.done||next.choices?heading.current:field.current)?.focus());
        }catch(status){
            if(!controller.signal.aborted)setError(answer==="broken"?"broken":status===410?"expired":status===429?"limited":"network");
        }finally{
            if(active.current===controller){active.current=null;setBusy(false)}
        }
    }
    const begin=useEffectEvent(()=>void send());
    useEffect(()=>{
        begin();
        return ()=>{active.current?.abort();active.current=null};
    },[]);
    const reset=useEffectEvent(()=>void send(undefined,true));
    useEffect(()=>{
        if(!board||mode!=="daily")return;
        const end=performance.now()+board.expires-board.now;
        const tick=()=>{
            const remaining=Math.ceil((end-performance.now())/1000);
            if(remaining<=0){clearInterval(timer);reset();return}
            setClock(remaining===86400?"24:00:00":new Date(remaining*1000).toISOString().slice(11,19));
        };
        const timer=setInterval(tick,1000);
        tick();
        return ()=>clearInterval(timer);
    },[board,mode]);
    useEffect(()=>{
        if(!board?.guesses||!input.trim()||board.done)return;
        const ctrl=new AbortController();
        const timer=setTimeout(()=>{
            request<Suggestion[]>({list,mode,query:input},ctrl.signal).then(rows=>{
                if(!ctrl.signal.aborted){setHits(rows.filter(x=>!board.guesses?.some(g=>g.id===x.id)));setIndex(0)}
            }).catch(()=>{if(!ctrl.signal.aborted)setError("network")});
        },230);
        return ()=>{ctrl.abort();clearTimeout(timer)};
    },[board,input,list,mode]);
    async function share(b:Board){
        const grid=b.guesses?.map(g=>g.cells.map(c=>c.mark==="✓"?"🟩":c.mark==="—"?"⬜":"🟨").join("")).join("\n");
        const score=b.guesses?(b.result?.correct?b.guesses.length:"×")+"/8":String(b.score);
        const date=mode==="daily"?new Date(b.expires-1).toISOString().slice(0,10):"";
        const text=["GDQuiz · "+title+" · "+lists[list],date,score,grid,location.origin+gameSharePath(location.pathname,list)].filter(Boolean).join("\n");
        try{
            await navigator.clipboard.writeText(text);setCopied(true);
            trackQuizEvent("game_shared",mode,attempt.current,{source:list});
        }catch{setError("network")}
    }
    return <section className="arcade-panel" aria-busy={busy}>
        {error&&<div role="alert">{error==="broken"?a("broken"):t(error)} <button disabled={busy} onClick={()=>void send(undefined,error==="broken"||(error==="expired"&&mode!=="daily"))}>{t("retry")}</button></div>}
        {!board&&!error&&<p role="status">{t("loading")}</p>}
        {board&&<>
            <div className="arcade-stats">
                <strong>{board.guesses?board.guesses.length+" / 8":t("streak")+" · "+board.score}</strong>
                {mode==="daily"?<time>⏳ {clock} · 00:00 UTC</time>:<span>{t("best")} · {best}</span>}
            </div>
            <div aria-live="polite">
                {board.result&&<p className={board.result.correct?"hit":"miss"}>
                    {board.result.correct?"✓":"×"} {board.result.question??a("answer")} → <strong>{board.result.answer}</strong>
                    {board.result.delta!==undefined&&" · Δ "+board.result.delta}
                </p>}
            </div>
            {board.image&&error!=="broken"&&<figure>
                <img key={board.token} width={768} height={432} className="w-full rounded-xl" src={board.image}
                    alt={title} onError={()=>void send("broken")}/>
                {board.source&&<figcaption><a href={board.source} target="_blank" rel="noopener noreferrer">{a("source")} ↗</a></figcaption>}
            </figure>}
            <h2 ref={heading} tabIndex={-1}>{board.done?(board.result?.correct?"✓":"×")+" "+title:board.question}</h2>
            {!board.done&&board.choices&&<div className="arcade-choices">
                {board.choices.map(value=><button key={value} disabled={busy} onClick={()=>void send(value)}>{value}</button>)}
            </div>}
            {!board.done&&board.max&&<form onSubmit={e=>{e.preventDefault();void send(input)}}>
                <label htmlFor="rank">{a("rank")} · 1–{board.max} · ±{board.tolerance}</label>
                <input id="rank" ref={field} required type="number" inputMode="numeric" min={1} max={board.max} value={input} onChange={e=>setInput(e.target.value)}/>
                <button disabled={busy}>{a("guess")}</button>
            </form>}
            {!board.done&&board.guesses&&<>
                {board.image?<button type="button" disabled={busy} onClick={()=>void send("skip")}>{a("skip")}</button>:
                    <p className="arcade-hint">{a("hint")}</p>}
                <input ref={field} type="search" maxLength={80} autoComplete="off" placeholder={a("search")} aria-label={a("search")}
                    role="combobox" aria-expanded={!!hits?.length} aria-controls="matches" aria-autocomplete="list"
                    aria-activedescendant={hits?.[index]?"hit-"+index:undefined}
                    value={input} onChange={e=>{setInput(e.target.value);setHits(undefined);setError("")}}
                    onKeyDown={e=>{
                        if(e.key==="Escape")setHits(undefined);
                        if(!hits?.length||busy)return;
                        if(e.key==="Enter"&&!e.nativeEvent.isComposing)void send(String(hits[index].id));
                        if(["ArrowDown","ArrowUp"].includes(e.key)){
                            e.preventDefault();setIndex((index+(e.key==="ArrowDown"?1:-1)+hits.length)%hits.length);
                        }
                    }}/>
                <div role="listbox" id="matches" aria-label={a("search")}>
                    {hits?.map((x,i)=><button type="button" role="option" tabIndex={-1} aria-selected={i===index}
                        key={x.id} id={"hit-"+i} disabled={busy} onClick={()=>void send(String(x.id))}>{x.name} · {x.holder}</button>)}
                </div>
                {hits?.length===0&&<p>{a("empty")}</p>}
            </>}
            {board.done&&<div className="arcade-choices">
                {mode!=="daily"?<button disabled={busy} onClick={()=>void send(undefined,true)}>{t("again")}</button>:<Link href={"/games/gdle?list="+list}>{games("gdle.title")} →</Link>}
                <button onClick={()=>void share(board)}>{copied?t("copied"):t("share")}</button>
            </div>}
            {board.done&&<SaveScore title={title} list={list} guesses={board.guesses}
                date={mode==="daily"?new Date(board.expires-1).toISOString().slice(0,10):undefined}
                score={board.guesses?(board.result?.correct?board.guesses.length:"×")+"/8":String(board.score)}/>}
            <div aria-live="polite">{board.guesses?.slice().reverse().map((guess,i)=><div key={i} className="arcade-row">
                <strong>{board.image&&guess.cells[0].mark+" "}{guess.name||a("skip")}</strong>
                {!board.image&&<dl>{guess.cells.map(({mark,value},j)=><div key={j} className={mark==="✓"?"hit":""}>
                    <dt>{a(columns[j])}</dt><dd>{mark} {value??a("missing")}</dd>
                </div>)}</dl>}
            </div>)}</div>
        </>}
    </section>;
}
