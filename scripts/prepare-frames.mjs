// Accept only local stills or recordings supplied with permission. No remote media.
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomInt} from "node:crypto";
// Run from project root: node scripts/prepare-frames.mjs /path/to/approved.json
import {readFile,writeFile,rename} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";

const run=promisify(execFile);
export async function randomFrame(file){
    const options={timeout:30000,maxBuffer:8_000_000,windowsHide:true,encoding:"buffer"};
    const common=["-v","error","-protocol_whitelist","file"];
    const {stdout}=await run("ffprobe",[...common,"-show_entries","format=duration","-of","csv=p=0",file],options);
    const duration=Number(stdout.toString().trim());
    assert(Number.isFinite(duration)&&duration>0);
    for(let i=0;i<6;i++){
        const time=duration*randomInt(1500,8501)/10000;
        const result=await run("ffmpeg",[...common,"-nostdin","-ss",String(time),"-i",file,
            "-frames:v","1","-vf","scale=768:432:force_original_aspect_ratio=increase,crop=768:432",
            "-f","image2pipe","-vcodec","png","pipe:1"],options);
        if(!result.stdout.length)continue;
        const {channels}=await sharp(result.stdout).greyscale().stats();
        if(channels.some(c=>c.mean>12&&c.mean<242&&c.stdev>16))return result.stdout;
    }
    throw Error("No suitable frame found");
}
export async function stages(input){
    const picture=sharp(input,{limitInputPixels:24_000_000,failOn:"warning"});
    const meta=await picture.metadata();
    assert(["png","jpeg","webp"].includes(meta.format)&&meta.width>=768&&meta.height>=432);
    const out=[];
    for(const size of [10,16,24,36,54,80,128,224,768]){
        // Resample on the server so CSS or inspect-element cannot uncover the final image.
        const reduced=await picture.clone().resize(size,Math.round(size*9/16),{fit:"cover"}).png().toBuffer();
        const data=await sharp(reduced).resize(768,432,{kernel:"nearest"}).webp({quality:82}).toBuffer();
        out.push(data.toString("base64"));
    }
    return out;
}
async function prepare(path){
    const manifest=JSON.parse(await readFile(path,"utf8"));
    const catalog=JSON.parse(await readFile("src/lib/global-snapshot.json","utf8"));
    const output=[];
    for(const x of manifest){
        assert(x.approved===true&&x.permissionReference?.trim()&&Number.isInteger(x.id));
        assert(catalog.rows.some(row=>row.id===x.id)&&!output.some(y=>y.id===x.id));
        const response=await fetch("https://api.demonlist.org/level/classic/get?id="+x.id,{signal:AbortSignal.timeout(10000)});
        assert(response.ok);
        const {data}=await response.json();
        assert(data.id===x.id&&data.verification.video_url===x.source);
        const url=new URL(x.source);
        assert(url.protocol==="https:"&&["youtube.com","www.youtube.com","youtu.be"].includes(url.hostname));
        const video=url.hostname==="youtu.be"?url.pathname.slice(1):url.searchParams.get("v");
        assert(/^[a-zA-Z0-9_-]{11}$/.test(video));
        const source="https://www.youtube.com/watch?v="+video;
        const file=resolve(dirname(path),x.file);
        const input=/\.(mp4|mov|mkv|webm)$/i.test(file)?await randomFrame(file):await readFile(file);
        output.push({id:x.id,source,stages:await stages(input)});
    }
    assert(output.length>0);
    const target="src/lib/frame-data.json";
    await writeFile(target+".tmp",JSON.stringify(output));
    await rename(target+".tmp",target);
}
if(process.argv[1]?.endsWith("prepare-frames.mjs"))await prepare(process.argv[2]);
