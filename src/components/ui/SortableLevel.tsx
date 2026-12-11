"use client";

import { useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { LevelData } from "@/types/level";
import getVideoId from "@/functions/getVideoId";
import { useLocales } from "@/hooks/useLocales";
import { rankingArrowDelta, rankingText } from "@/lib/ranking-accessibility";

type Props = {
    level: LevelData;
    index: number;
    total: number;
    onMove: (delta: -1 | 1) => void;
};

const arrowClass = "grid size-11 shrink-0 place-items-center rounded-lg border border-white/15 text-(--neon-blue) hover:bg-white/10 aria-disabled:opacity-35 aria-disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--neon-blue)";

export default function SortableLevel({level, index, total, onMove}: Props) {
    const {locale, language} = useLocales();
    const {attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging} = useSortable({id: level.id});
    const [expanded, setExpanded] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    const videoId = getVideoId(level.verification_url);
    const rank = index + 1;

    function move(delta: -1 | 1) {
        const nextIndex = index + delta;
        if (nextIndex < 0 || nextIndex >= total) return;
        onMove(delta);
        setAnnouncement(rankingText(language, "end", level.name, nextIndex + 1));
    }

    function onHandleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
        const delta = rankingArrowDelta(event.key);
        if (!delta) return;
        event.preventDefault();
        move(delta);
    }

    function startDrag(event: SyntheticEvent) {
        // Keep independent controls clickable. The handle still starts drag and takes keyboard focus.
        if (event.target instanceof Element && event.target.closest("[data-rank-control]")) return;
        listeners?.[event.type === "touchstart" ? "onTouchStart" : "onMouseDown"]?.(event);
    }

    return (
        <div
            ref={setNodeRef}
            onMouseDown={startDrag}
            onTouchStart={startDrag}
            data-dragging={isDragging}
            style={{transform: CSS.Transform.toString(transform), transition}}
            className="sortable-card mb-4 rounded-xl border p-4 text-white"
        >
            <div className="mb-2 flex items-center justify-between gap-2">
                <button
                    type="button"
                    ref={setActivatorNodeRef}
                    {...attributes}
                    data-dnd-kit-drag-handle
                    onKeyDown={onHandleKeyDown}
                    aria-label={rankingText(language, "drag", level.name, rank)}
                    className="flex min-h-11 min-w-11 cursor-grab select-none items-center gap-2 rounded-lg px-2 text-sm text-(--glass-muted) active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--neon-blue)"
                    style={{touchAction: "none"}}
                >
                    <span aria-hidden="true">≡</span>
                    <span aria-hidden="true">#{rank}</span>
                </button>
                <div className="flex shrink-0 gap-1">
                    {([-1, 1] as const).map(delta => {
                        const label = rankingText(language, delta === -1 ? "up" : "down", level.name);
                        const disabled = delta === -1 ? index === 0 : index === total - 1;
                        return (
                            <button
                                key={delta}
                                type="button"
                                data-rank-control
                                className={arrowClass}
                                aria-label={label}
                                title={label}
                                aria-disabled={disabled}
                                onClick={() => move(delta)}
                            >
                                <span aria-hidden="true">{delta === -1 ? "↑" : "↓"}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
            <p className="mb-2 break-words font-semibold" data-level-name>{level.name}</p>

            {videoId && (
                <>
                    <button
                        type="button"
                        data-rank-control
                        onClick={() => setExpanded(value => !value)}
                        aria-expanded={expanded}
                        className="mb-1 flex min-h-11 cursor-pointer select-none items-center gap-2 text-sm text-(--neon-blue)"
                    >
                        {expanded ? locale("video.hide") : locale("video.show")}
                        <span aria-hidden="true" className={`motion-safe:transition-transform motion-safe:duration-300 ${expanded ? "rotate-180" : "rotate-0"}`}>▼</span>
                    </button>
                    {expanded && (
                        <div data-rank-control className="aspect-video w-full cursor-auto overflow-hidden rounded-md border border-white/10">
                            <iframe
                                src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                                allowFullScreen
                                loading="lazy"
                                className="h-full w-full"
                                title={locale("video.ariaTitle", {level: level.name})}
                            />
                        </div>
                    )}
                </>
            )}
            <span role="status" className="sr-only">{announcement}</span>
        </div>
    );
}