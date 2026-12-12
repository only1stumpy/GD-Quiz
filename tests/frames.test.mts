import {test,expect} from "bun:test";
import sharp from "sharp";
import {stages} from "../scripts/prepare-frames.mjs";
import {frameRound,usableFrames} from "../src/lib/frames";
import {activeGames} from "../src/lib/game-catalog";

test("empty or broken sets cannot start or appear on the homepage",()=>{
    expect(frameRound("k",0,undefined,undefined,[])).toBeNull();
    expect(usableFrames([{id:3442,source:"https://www.youtube.com/watch?v=gB8slBPlOjc",stages:["bad"]}])).toEqual([]);
    expect(activeGames(false).some(g=>g.id==="frames")).toBe(false);
    expect(activeGames(true).some(g=>g.id==="frames")).toBe(true);
});

test("synthetic image: metadata removed, only current stage returned, skip, miss, win and fallback",async()=>{
    const png=await sharp({create:{width:768,height:432,channels:3,background:"#f43532"}})
        .composite([{input:Buffer.from('<svg width="768" height="432"><circle cx="200" cy="130" r="100" fill="yellow"/></svg>')}])
        .withMetadata().png().toBuffer();
    const images=await stages(png);
    expect(new Set(images).size).toBe(9);
    for(const data of images){
        const meta=await sharp(Buffer.from(data,"base64")).metadata();
        expect(meta.exif).toBeUndefined();
        expect(meta.width).toBe(768);
    }
    const frame={id:3442,source:"https://www.youtube.com/watch?v=gB8slBPlOjc",stages:images};
    const pool=usableFrames([frame]);
    const run=(token?:string,answer?:string)=>frameRound("example",0,token,answer,pool);
    const b=run()!;
    expect(b.image).toEndWith(images[0]);
    expect(b.source).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain("GRIEF");
    expect(run(b.token,"broken")).toBeNull();
    const two=[frame,{...frame,id:3436}];
    const initial=frameRound("example",0,undefined,undefined,two)!;
    const fallback=frameRound("example",1,initial.token,"broken",two)!;
    expect(fallback.guesses).toEqual([]);
    expect(frameRound("example",2,fallback.token,"broken",two)).toBeNull();
    let step=run(b.token,"skip")!;
    expect(step.image).toEndWith(images[1]);
    step=run(step.token,"3436")!;
    expect(step.image).toEndWith(images[2]);
    expect(run(step.token,"3436")).toBeNull();
    const won=run(step.token,"3442")!;
    expect(won.result?.correct).toBe(true);
    expect(won.source).toBe(frame.source);
    expect(won.image).toEndWith(images[8]);
    expect(run(won.token,"skip")).toBeNull();
    for(let i=0;i<6;i++)step=run(step.token,"skip")!;
    expect(step.result?.correct).toBe(false);
    expect(step.source).toBe(frame.source);
});
