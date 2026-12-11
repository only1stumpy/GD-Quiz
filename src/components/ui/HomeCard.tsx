type Props = {
    badge: string;
    title: string;
    description: string;
};

export function HomeCard({ badge, title, description }: Props) {
    return (
        <article className="min-w-0 rounded-3xl border border-(--card-border) bg-(--card-bg) p-6 sm:p-8">
            <p className="mb-4 w-fit rounded-lg border border-[#587198] bg-[#21314b] px-3 py-1 text-sm font-bold text-[#c8e7ff]">{badge}</p>
            <h3 className="mb-2 text-xl font-semibold sm:text-2xl">{title}</h3>
            <p className="text-(--chrome-muted)">{description}</p>
        </article>
    );
}
