"use client";
import {useTranslations} from "next-intl";
import {useState} from "react";
import {lists,type ListId,type Board} from "@/lib/lists";

export default function SaveScore({title,list,score,guesses,date}:{title:string;list:ListId;score:string;guesses?:Board["guesses"];date?:string}){
    const t=useTranslations("results");
    const [preview,setPreview]=useState("");
    const filename="GDQuiz-"+(date||"score")+".png";
    function save(){
        const canvas=document.createElement("canvas");
        canvas.width=1200;
        canvas.height=630;
        const ctx=canvas.getContext("2d");
        if(!ctx)return;
        const css=getComputedStyle(document.querySelector(".site-body")??document.body);
        const color=(name:string)=>css.getPropertyValue("--"+name).trim();
        ctx.fillStyle=color("dark-bg");ctx.fillRect(0,0,1200,630);
        ctx.fillStyle=color("palette-wash");ctx.beginPath();ctx.roundRect(40,40,1120,550,36);ctx.fill();
        ctx.fillStyle=color("palette-accent-light");ctx.font="bold 42px system-ui";ctx.fillText("GDQuiz",90,130);
        ctx.fillStyle=color("chrome-text");ctx.font="bold 60px system-ui";ctx.fillText(title,90,232,guesses?630:990);
        ctx.font="32px system-ui";ctx.fillText(lists[list],90,300);
        ctx.font="bold 108px system-ui";ctx.fillStyle=score.startsWith("×")?"#ff939d":color("palette-accent-light");
        ctx.fillText(score,90,456,620);
        ctx.fillStyle=color("chrome-muted");ctx.font="30px system-ui";ctx.fillText(date||"Geometry Dash Quiz",90,530);
        // Draw only clue marks. Daily answers and previous guesses stay private.
        guesses?.forEach((g,i)=>g.cells.forEach(({mark},j)=>{
            ctx.fillStyle=mark==="✓"?color("palette-accent"):mark==="—"?color("chrome-muted"):mark==="×"?"#ff939d":"#ffce6d";
            ctx.beginPath();ctx.roundRect(765+j*57,90+i*57,47,47,9);ctx.fill();
            ctx.fillStyle=color("dark-bg");ctx.font="bold 27px system-ui";ctx.fillText(mark,777+j*57,123+i*57);
        }));
        const link=document.createElement("a");
        link.download=filename;
        link.href=canvas.toDataURL("image/png");
        setPreview(link.href);
        document.body.appendChild(link);
        link.click();
        link.remove();
    }
    return <>
        <button type="button" className="comparison-action" onClick={save}>{t("downloadCard")}</button>
        {preview&&<a className="score-preview" href={preview} download={filename} aria-label={t("downloadCard")+" PNG"}>
            <img src={preview} width={1200} height={630} alt={title+" · "+score}/>
        </a>}
    </>;
}
