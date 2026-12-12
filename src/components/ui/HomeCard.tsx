import {GameArt} from "./GameArt";

type Props = {
    badge: "comparison"|"daily"|"retro";
    title: string;
    description: string;
};

export function HomeCard({ badge, title, description }: Props) {
    return (
        <article className="min-w-0 rounded-3xl border border-(--card-border) bg-(--card-bg) p-6 sm:p-8">
            <GameArt icon={badge}/>
            <h2 className="mb-2 text-xl font-semibold sm:text-2xl">{title}</h2>
            <p className="text-(--chrome-muted)">{description}</p>
        </article>
    );
}
