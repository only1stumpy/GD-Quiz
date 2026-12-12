import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";

export function GameBackLink({home=false}:{home?:boolean}){
    const t=useTranslations();
    return <Link className="game-back" href={home?"/":"/games"}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {home?<path d="M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>:
                <path d="M20 12H4m7-7-7 7 7 7"/>}
        </svg>
        {t(home?"errors.home":"games.higher-lower.back")}
    </Link>;
}
