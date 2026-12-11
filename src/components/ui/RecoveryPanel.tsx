import type {ReactNode} from "react";

type Props = {title: string; description: string; badge?: string; children: ReactNode};

export function RecoveryPanel({title, description, badge, children}: Props) {
  return (
    <section className="site-width grid min-h-[46vh] max-w-2xl place-items-center py-10">
      <div className="glass-score w-full min-w-0 space-y-4 rounded-2xl px-5 py-7 text-center sm:px-8 sm:py-10">
        {badge && <p className="text-sm font-bold tracking-widest text-(--palette-accent-light)">{badge}</p>}
        <h1 className="text-2xl font-extrabold sm:text-4xl">{title}</h1>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-(--chrome-muted) sm:text-base">{description}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">{children}</div>
      </div>
    </section>
  );
}