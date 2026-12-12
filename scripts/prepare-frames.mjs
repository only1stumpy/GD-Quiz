// Accept only local stills supplied with permission. Never download a video or poster.
// Run from project root: node scripts/prepare-frames.mjs /path/to/approved.json
import {readFile,writeFile,rename} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";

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
        const input=await readFile(resolve(dirname(path),x.file));
        output.push({id:x.id,source,stages:await stages(input)});
    }
    assert(output.length>0);
    const target="src/lib/frame-data.json";
    await writeFile(target+".tmp",JSON.stringify(output));
    await rename(target+".tmp",target);
}
if(process.argv[1]?.endsWith("prepare-frames.mjs"))await prepare(process.argv[2]);
