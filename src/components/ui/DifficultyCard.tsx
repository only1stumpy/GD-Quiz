"use client";

import { type Difficulty, FIXED_LEVEL_COUNTS } from "@/types/difficulty";
import Image from "next/image";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import type { SeedSettings } from "@/lib/api";

// Geometry Dash difficulty faces; custom ranges use the editor icon.
const faces: Record<Difficulty,string> = { easy:"/icons/easy.png", normal:"/icons/normal.png", hard:"/icons/hard.png", custom:"/icons/editor.png" };

type Props = {
    list:import("@/lib/lists").ListId;
    locale: (key: string) => string;
    difficulty: Difficulty;
    start: (input: Extract<SeedSettings,{mode:"easy"|"normal"|"hard"}>) => Promise<void>;
    disabled?: boolean;
};

export default function DifficultyCard({ locale, difficulty, start, disabled,list }: Props) {
    const router = useRouter();
    const name = locale(`quizPage.${difficulty}Button`);
    const titleId = `mode-${difficulty}-title`;

    function handlePlay() {
        if (difficulty === "custom") router.push("/quiz/custom"+(list==="global"?"":"?list="+list));
        else void start({mode: difficulty});
    }

    return (
        <article id={`mode-${difficulty}`} aria-labelledby={titleId} tabIndex={-1} data-mode={difficulty} className="mode-card">
            <Image className="mode-face" src={faces[difficulty]} alt="" width={48} height={48} unoptimized />
            <h2 id={titleId} className="text-base font-bold sm:text-xl">{name}</h2>
            <div className="grid gap-1 text-xs leading-relaxed text-(--glass-muted) sm:text-sm">
                <p>{locale("quizPage.lvlNum")}:{" "}
                    <strong className="mode-card-count">
                        {difficulty === "custom" ? locale("quizPage.customCount") : FIXED_LEVEL_COUNTS[difficulty]}
                    </strong>
                </p>
                <p>{locale(`quizPage.${difficulty}Range`)}</p>
            </div>
            <Button textContent={name} type={difficulty} onClick={handlePlay} disabled={disabled} />
        </article>
    );
}
