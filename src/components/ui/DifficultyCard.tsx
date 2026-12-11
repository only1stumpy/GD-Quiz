"use client";

import { type Difficulty, FIXED_LEVEL_COUNTS } from "@/types/difficulty";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import Image from "next/image";

const difficultyIcons: Record<Difficulty, string> = {
    easy: "/icons/easy.png",
    normal: "/icons/normal.png",
    hard: "/icons/hard.png",
    custom: "/icons/editor.png",
};

type Props = {
    locale: (key: string) => string;
    difficulty: Difficulty;
    storeLevels: (mode: Difficulty) => Promise<void>;
};

export default function DifficultyCard({ locale, difficulty, storeLevels }: Props) {
    const router = useRouter();
    const name = locale(`quizPage.${difficulty}Button`);
    const titleId = `mode-${difficulty}-title`;

    function handlePlay() {
        if (difficulty === "custom") router.push("/quiz/custom");
        else void storeLevels(difficulty);
    }

    return (
        <article id={`mode-${difficulty}`} aria-labelledby={titleId} tabIndex={-1}
            className="mode-card flex min-w-0 flex-col items-start gap-4 rounded-3xl border px-5 py-5 sm:min-h-60 sm:p-6">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
                <Image src={difficultyIcons[difficulty]} alt="" width={40} height={40} />
                <h2 id={titleId} className="text-xl font-bold">{name}</h2>
            </div>
            <div className="flex-1 space-y-2 text-sm text-(--chrome-muted)">
                <p>{locale("quizPage.lvlNum")}:{" "}
                    {difficulty === "custom" ? locale("quizPage.customCount") : FIXED_LEVEL_COUNTS[difficulty]}
                </p>
                <p>{locale(`quizPage.${difficulty}Range`)}</p>
            </div>
            <Button textContent={name} type={difficulty} onClick={handlePlay} />
        </article>
    );
}
