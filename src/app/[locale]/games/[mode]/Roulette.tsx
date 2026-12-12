import {useState,type CSSProperties} from "react";
import {useTranslations} from "next-intl";
import type {Wheel} from "@/lib/lists";
import "./roulette.css";

type Props={wheel:Wheel;animate:boolean;busy:boolean;send:(action:string)=>void};
export default function Roulette({wheel,busy,send,animate}:Props){
    const t=useTranslations("spin"),common=useTranslations("games.higher-lower");
    const {phase,current,sectors,history,poolSize}=wheel;
    const selected=sectors.findIndex(x=>x.rank===current?.rank);
    const step=360/(sectors.length||1);
    const dialStyle={"--turn":(1080-Math.max(0,selected)*step)+"deg"} as CSSProperties;
    // One shared boundary per pair of sectors. Draw each spoke only once.
    const rim=sectors.map((_,i)=>{
        const angle=(i-.5)*step*Math.PI/180;
        return [200*Math.sin(angle),-200*Math.cos(angle)].join(" ");
    });
    const target=history.length+1;
    const [value,setValue]=useState("");
    const [copy,setCopy]=useState<"idle"|"copied"|"manual">("idle");
    const [ending,setEnding]=useState(false);
    const valid=/^\d{1,3}$/.test(value)&&Number(value)>=target&&Number(value)<=100;
    async function copyId(){
        try{await navigator.clipboard.writeText(String(current!.gdId));setCopy("copied")}
        catch{setCopy("manual")}
    }
    return <>
        {phase!=="done"&&<div className="spin-panel" data-spin={animate}>
            <div className="spin-dial" data-spin={animate}>
                <div className="spin-disc" style={dialStyle}>
                    <svg className="spin-face" viewBox="-200 -200 400 400" aria-hidden="true">
                        {rim.map((point,i)=><path key={i}
                            d={`M0 0 L${point} A200 200 0 0 1 ${rim[(i+1)%rim.length]} Z`}/>)}
                        <path className="spin-spokes" vectorEffect="non-scaling-stroke"
                            d={rim.map(point=>"M0 0 L"+point).join(" ")}/>
                    </svg>
                    {sectors.map(({rank,name},i)=><div key={rank} className="spin-slot"
                        style={{transform:"rotate("+i*step+"deg) translateY(-33%) rotate("+(-i*step)+"deg)"}}>
                        <div className="spin-label" data-selected={selected===i} title={"#"+rank+" "+name}>
                            <b>#{rank}</b><span data-long={name.length>14}>{name}</span>
                        </div>
                    </div>)}
                </div>
                <div className="spin-hub"><span>{t("target")}</span><strong>{target}%</strong></div>
            </div>
            <div className="spin-body">
                <small>{t("pool")} · {poolSize}</small>
                {current?<div className="spin-level">
                    <h2 aria-live="polite">{current.name}</h2>
                    <p>#{current.rank} · {current.holder}</p>
                    {copy==="manual"?<input readOnly aria-label="ID" value={current.gdId} onFocus={e=>e.currentTarget.select()}/>:
                        <button onClick={copyId}>ID {current.gdId} · {copy==="copied"?common("copied"):t("copy")}</button>}
                    <form noValidate onSubmit={e=>{e.preventDefault();if(valid&&!busy)send(String(Number(value)))}}>
                        <label htmlFor="percent">{t("progress")}</label>
                        <input id="percent" type="text" maxLength={3} inputMode="numeric" placeholder={String(target)}
                            value={value} onChange={e=>setValue(e.target.value)} aria-invalid={!!value&&!valid}/>
                        <button className="spin-action" disabled={busy||!valid}>{t("submit")}</button>
                        {value&&!valid&&<p role="alert">{t("invalid",{min:target})}</p>}
                    </form>
                </div>:<>
                    {phase==="ready"?<p>{t("rules")}</p>:<p className="hit">✓ {history.at(-1)?.name} · {history.at(-1)?.percent}%</p>}
                    <button className="spin-action" disabled={busy} onClick={()=>send("spin")}>↻ {t(phase==="ready"?"start":"again")}</button>
                </>}
            </div>
        </div>}
        {phase!=="done"&&phase!=="ready"&&<div className="spin-stop">
            {ending?<><strong>{t("end")}?</strong>
                <button onClick={()=>setEnding(false)}>{t("resume")}</button>
                <button disabled={busy} onClick={()=>send("stop")}>{t("end")}</button></>:
                <button onClick={()=>setEnding(true)}>{t("end")}</button>}
        </div>}
        {!!history.length&&<details className="spin-history">
            <summary>{t("history")} · {history.length}</summary>
            <ol>{history.slice().reverse().map((level,i)=><li key={level.gdId}>
                <strong>{history.length-i}%</strong><span>{level.name} <small>ID {level.gdId}</small></span><b>✓ {level.percent}%</b>
            </li>)}</ol>
        </details>}
    </>;
}
