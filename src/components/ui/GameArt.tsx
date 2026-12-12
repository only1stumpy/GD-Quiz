import type {gameCatalog} from "@/lib/game-catalog";

type Icon=typeof gameCatalog[number]["icon"];
function SymbolArt({icon}:{icon:Icon}){
    switch(icon){
        case "ranking": return <>
            <path d="M11 72V46h21v26m1 0V25h22v47m1 0V53h21v19Z" fill="currentColor" fillOpacity=".24"/>
            <path d="m39 15 5-4v9m-2 0h5M9 73h71M20 55h3m-3 7h3m19-26h4m-4 8h4m-4 8h4m-4 8h4m18 2h4"/>
        </>;
        case "comparison":return <>
            <path d="M15 60 60 15l11-2-2 11-45 45m-11-17 22 22M21 65l-9 9" fill="currentColor" fillOpacity=".24"/>
            <path d="M35 28 22 15l-11-2 2 11 13 13m25 6 19 19-9 9-19-19M53 76l22-22M67 67l8 8"/>
        </>;
        case "daily":return <>
            <rect x="13" y="18" width="62" height="56" rx="10" fill="currentColor" fillOpacity=".18"/>
            <path d="M14 34h60M28 11v13m32-13v13"/>
            <path d="m44 40 4 8 10 2-7 7 1 9-8-4-8 4 1-9-7-7 10-2Z" fill="currentColor"/>
        </>;
        case "gdle":return <>{Array.from({length:9},(_,i)=><rect key={i} x={12+22*(i%3)} y={12+22*Math.floor(i/3)} width="17" height="17" rx="4" fill="currentColor" fillOpacity={[1,5,6].includes(i)?1:.13}/>)}<path d="m37 43 4 4 7-8"/></>;
        case "rank":return <><path d="M34 13 24 75m40-62L54 75M14 32h62M10 56h62" strokeWidth="7"/></>;
        case "roulette":return <>
            <circle cx="44" cy="44" r="32" strokeDasharray="7 5"/>
            <circle cx="44" cy="44" r="23" fill="currentColor" fillOpacity=".19"/>
            <path d="m58 29-8 21-21 9 9-21Z" fill="currentColor"/><circle cx="44" cy="44" r="3" fill="#151926" stroke="none"/>
        </>;
        case "verifier":return <>
            <path d="M44 9 72 20v22q0 21-28 36Q16 63 16 42V20Z" fill="currentColor" fillOpacity=".22"/>
            <path d="m30 43 10 10 19-22" strokeWidth="7"/>
        </>;
        case "retro":return <>
            <path d="M19 25a31 31 0 1 1-5 32M17 10v19h19" strokeWidth="5"/>
            <path d="M44 23v22l14 8"/><circle cx="44" cy="44" r="4" fill="currentColor"/>
        </>;
        case "completions":return <>
            <circle cx="44" cy="26" r="12" fill="currentColor" fillOpacity=".25"/>
            <path d="M25 70v-8a19 19 0 0 1 38 0v8Zm-4-50a10 10 0 0 0 0 20M19 46Q9 47 9 63h8m50-43a10 10 0 0 1 0 20m2 6q10 1 10 17h-8"/>
        </>;
        case "placement":return <>
            <path d="M21 75V12m1 3q13-7 26 0t25 0v34q-12 7-25 0t-26 0Z" fill="currentColor" fillOpacity=".2"/>
            <path d="M43 22 39 41m15-17-4 19M35 28l24 3m-25 4 24 3M11 76h24"/>
        </>;
        default:return <><rect x="10" y="17" width="68" height="54" rx="8"/><path d="m11 60 20-20 13 13 10-10 23 23"/><circle cx="57" cy="31" r="6"/></>;
    }
}
export function GameArt({icon}:{icon:Icon}){
    return <svg aria-hidden="true" className="mode-art" viewBox="0 0 88 88" width="88" height="88"
        fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <SymbolArt icon={icon}/>
    </svg>;
}
