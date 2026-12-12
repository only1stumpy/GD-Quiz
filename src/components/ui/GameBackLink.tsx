import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";

export function GameBackLink(){
    const t=useTranslations();
    return <Link className="game-back" href="/games">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 12H4m7-7-7 7 7 7"/>
        </svg>
        {t("games.higher-lower.back")}
    </Link>;
}
