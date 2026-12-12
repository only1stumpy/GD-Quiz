import { useId, type ReactNode } from "react";
import type { GameId } from "@/lib/game-catalog";

// Catalog covers: a small drawing of how each game is played, built from real level names and
// verification thumbnails. Text is limited to numbers, symbols and level names, so every locale
// shares the same drawing. Colours come from the theme through CSS classes in game-catalog.css.

const videos = {
    "Tidal Wave": "9fsZ014qB3s", Acu: "z6l74Mkoxm8", Bloodbath: "twTw4fjT0ik", Kenos: "Bs1kVySdUtI",
    Slaughterhouse: "kpcF1-QAHQc", "Abyss of Darkness": "ejJkpqcMMCY", Avernus: "16Zh8jssanc", Erebus: "8csWDx6C2YI",
} as const;
type Level = keyof typeof videos;

function Thumb({level,x,y,w,h,r=6,blur}:{level:Level;x:number;y:number;w:number;h:number;r?:number;blur?:boolean}) {
    const clip = useId();
    return <>
        <clipPath id={clip}><rect x={x} y={y} width={w} height={h} rx={r}/></clipPath>
        <rect className="sc-tray" x={x} y={y} width={w} height={h} rx={r}/>
        <image href={`https://img.youtube.com/vi/${videos[level]}/mqdefault.jpg`} x={x} y={y} width={w} height={h}
               preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} className={blur ? "sc-blur" : undefined}/>
    </>;
}

const Mark = {ok:"✓",near:"↑",down:"↓",no:"×"} as const;
type MarkKind = keyof typeof Mark;
function Cell({x,y,kind,w=30,h=20}:{x:number;y:number;kind:MarkKind|"empty";w?:number;h?:number}) {
    return <g>
        <rect className={`sc-cell sc-${kind}`} x={x} y={y} width={w} height={h} rx={4}/>
        {kind !== "empty" && <text className="sc-mark" x={x+w/2} y={y+h/2+4.5} textAnchor="middle">{Mark[kind]}</text>}
    </g>;
}

function Clues({rows}:{rows:(MarkKind|"empty")[][]}) {
    return <g>{rows.map((row,i) => <g key={i}>
        <rect className={i === rows.length-1 ? "sc-card sc-hot" : "sc-card"} x={40} y={26+i*28} width={52} height={20} rx={4}/>
        <text className={i === rows.length-1 ? "sc-label sc-accent-text" : "sc-label"} x={66} y={40+i*28} textAnchor="middle">?</text>
        {row.map((kind,j) => <Cell key={j} x={100+j*36} y={26+i*28} kind={kind}/>)}
    </g>)}</g>;
}

function Chip({x,y,w,children,hot,done}:{x:number;y:number;w:number;children:ReactNode;hot?:boolean;done?:boolean}) {
    return <g>
        <rect className={`sc-card${hot ? " sc-hot" : ""}${done ? " sc-ok" : ""}`} x={x} y={y} width={w} height={24} rx={6}/>
        <text className={hot ? "sc-label sc-accent-text" : "sc-label"} x={x+w/2} y={y+16} textAnchor="middle">{children}</text>
    </g>;
}

const scenes: Record<GameId, () => ReactNode> = {
    // A ranked list with one level being dragged into place.
    classic: () => <>
        {(["Tidal Wave","Acu","Bloodbath"] as Level[]).map((level,i) => {
            const lifted = i === 1;
            return <g key={level} transform={lifted ? "translate(14 -3) rotate(-2 160 80)" : undefined}>
                <rect className={lifted ? "sc-card sc-hot sc-shadow" : "sc-card"} x={56} y={20+i*42} width={208} height={34} rx={7}/>
                <text className="sc-num" x={72} y={42+i*42} textAnchor="middle">{i+1}</text>
                <Thumb level={level} x={86} y={25+i*42} w={44} h={24} r={4}/>
                <text className="sc-label" x={138} y={42+i*42}>{level}</text>
                <text className="sc-muted-text" x={250} y={42+i*42} textAnchor="middle">≡</text>
            </g>;
        })}
        <path className="sc-arrow" d="M38 96 V66 m-6 7 6 -7 6 7"/>
    </>,
    // Two demons, pick the harder one.
    "higher-lower": () => <>
        {(["Bloodbath","Acu"] as Level[]).map((level,i) => <g key={level}>
            <rect className="sc-card" x={30+i*144} y={16} width={116} height={124} rx={9}/>
            <Thumb level={level} x={36+i*144} y={22} w={104} h={62} r={6}/>
            <text className="sc-label" x={88+i*144} y={104} textAnchor="middle">{level}</text>
            <text className="sc-num" x={88+i*144} y={126} textAnchor="middle">#?</text>
        </g>)}
        <circle className="sc-card" cx={160} cy={78} r={15}/>
        <text className="sc-vs" x={160} y={82} textAnchor="middle">VS</text>
    </>,
    // Clue rows close in on the hidden level; one puzzle per day.
    daily: () => <>
        <Clues rows={[["no","near","no","down","no"],["ok","near","ok","ok","down"],["ok","ok","ok","ok","ok"]]}/>
        <rect className="sc-card" x={258} y={104} width={34} height={36} rx={6}/>
        <rect className="sc-hot-fill" x={258} y={104} width={34} height={10} rx={3}/>
        <text className="sc-num" x={275} y={134} textAnchor="middle">1</text>
    </>,
    // The same clues, but a new level every round.
    gdle: () => <>
        <Clues rows={[["near","no","down","no","near"],["near","ok","down","no","ok"],["ok","ok","ok","ok","ok"]]}/>
        <circle className="sc-card" cx={275} cy={122} r={17}/>
        <text className="sc-num" x={275} y={128} textAnchor="middle">∞</text>
    </>,
    // Spin, then reach 1%, 2%, 3%… in the game itself.
    roulette: () => <>
        <g transform="translate(96 82)">
            {Array.from({length:6},(_,i) => {
                const a = (i*60-90)*Math.PI/180, b = ((i+1)*60-90)*Math.PI/180, r = 58;
                return <path key={i} className={i % 2 ? "sc-wedge" : "sc-wedge sc-wedge--alt"}
                             d={`M0 0 L${(r*Math.cos(a)).toFixed(1)} ${(r*Math.sin(a)).toFixed(1)} A${r} ${r} 0 0 1 ${(r*Math.cos(b)).toFixed(1)} ${(r*Math.sin(b)).toFixed(1)}Z`}/>;
            })}
            <circle className="sc-card" r={11}/>
        </g>
        <path className="sc-hot-fill" d="M96 30 l-8 -14 h16z"/>
        <Chip x={184} y={30} w={96} done>1% ✓</Chip>
        <Chip x={184} y={64} w={96} done>2% ✓</Chip>
        <Chip x={184} y={98} w={96} hot>3%</Chip>
    </>,
    // Guess the list position; the margin shrinks after each hit.
    rank: () => <>
        <Thumb level="Slaughterhouse" x={26} y={34} w={136} h={76}/>
        <text className="sc-label" x={94} y={130} textAnchor="middle">Slaughterhouse</text>
        <text className="sc-big" x={240} y={76} textAnchor="middle">#?</text>
        <line className="sc-track" x1={186} y1={100} x2={294} y2={100}/>
        <line className="sc-range" x1={214} y1={100} x2={266} y2={100}/>
        <text className="sc-muted-text" x={240} y={124} textAnchor="middle">± 25</text>
    </>,
    // Who verified the level: four names, one is right.
    verifier: () => <>
        <Thumb level="Kenos" x={22} y={34} w={136} h={76}/>
        <text className="sc-label" x={90} y={130} textAnchor="middle">Kenos</text>
        {["Riot","npesta","Zoink","Doggie"].map((name,i) =>
            <Chip key={name} x={176} y={16+i*32} w={122} done={i === 1}>{name}{i === 1 ? " ✓" : ""}</Chip>)}
    </>,
    // A date and a top 10 spot: which level stood there?
    retro: () => <>
        <rect className="sc-card" x={30} y={38} width={84} height={84} rx={9}/>
        <rect className="sc-hot-fill" x={30} y={38} width={84} height={20} rx={6}/>
        <text className="sc-big" x={72} y={104} textAnchor="middle">2019</text>
        {[1,2,3,4,5].map(n => <g key={n}>
            <rect className={n === 4 ? "sc-card sc-hot" : "sc-card"} x={140} y={16+(n-1)*26} width={152} height={20} rx={5}/>
            <text className="sc-num" x={156} y={30+(n-1)*26} textAnchor="middle">{n}</text>
            {n === 4 ? <text className="sc-label sc-accent-text" x={226} y={30+(n-1)*26} textAnchor="middle">?</text>
                : <rect className="sc-bar" x={172} y={23+(n-1)*26} width={70+((n*37)%50)} height={6} rx={3}/>}
        </g>)}
    </>,
    // How many players have a 100% record?
    completions: () => <>
        <Thumb level="Abyss of Darkness" x={22} y={34} w={136} h={76}/>
        <text className="sc-label" x={90} y={130} textAnchor="middle">Abyss of Darkness</text>
        {[0,1,2,3].map(i => <g key={i} className="sc-person" transform={`translate(${192+i*24} 50)`}>
            <circle r={7} cy={-6}/><path d="M-11 16 a11 10 0 0 1 22 0z"/>
        </g>)}
        <text className="sc-big" x={240} y={106} textAnchor="middle">?</text>
        <Chip x={206} y={116} w={68}>100%</Chip>
    </>,
    // Where did the level enter the list?
    placement: () => <>
        <Thumb level="Avernus" x={22} y={42} w={120} h={68}/>
        <text className="sc-label" x={82} y={128} textAnchor="middle">Avernus</text>
        <path className="sc-arrow" d="M150 76 H186 m-7 -6 7 6 -7 6"/>
        {[0,1,2,3,4].map(i => i === 2
            ? <g key={i}>
                <rect className="sc-card sc-hot" x={196} y={65} width={100} height={22} rx={5}/>
                <text className="sc-label sc-accent-text" x={246} y={80} textAnchor="middle">#?</text>
            </g>
            : <g key={i}>
                <rect className="sc-card" x={196} y={13+i*26} width={100} height={22} rx={5}/>
                <rect className="sc-bar" x={206} y={21+i*26} width={46+i*9} height={6} rx={3}/>
            </g>)}
    </>,
    // Each miss sharpens the screenshot.
    frames: () => <>
        <Thumb level="Erebus" x={70} y={18} w={180} h={102} blur/>
        <text className="sc-big sc-on-image" x={160} y={82} textAnchor="middle">?</text>
        {[0,1,2,3,4,5,6,7].map(i => <rect key={i} className={i < 3 ? "sc-hot-fill" : "sc-bar"} x={88+i*19} y={132} width={14} height={6} rx={3}/>)}
    </>,
};

export function ModeScene({id}:{id:GameId}) {
    return <svg className="mode-scene" viewBox="0 0 320 160" aria-hidden="true" focusable="false">{scenes[id]()}</svg>;
}
