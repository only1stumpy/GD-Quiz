"use client";

import { useState } from "react";
import Image from "next/image";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import SortableLevel from "@/components/ui/SortableLevel";
import HowToPlay from "@/components/ui/HowToPlay";
import { useLocales } from "@/hooks/useLocales";
import { ErrorPage } from "@/components/ui/ErrorPage";
import { Button } from "@/components/ui/Button";
import { useQuiz } from "@/hooks/useQuiz";
import { QuizPending } from "@/components/QuizLaunch";
import { rankingAccessibility } from "@/lib/ranking-accessibility";

function LevelVideo({ video, title, watchLabel }: { video: string; title: string; watchLabel: string }) {
    const [playing, setPlaying] = useState(false);
    return (
        <>
            <div className="play-media aspect-video">
                {playing ? (
                    <iframe className="block h-full w-full" title={title}
                        src={`https://www.youtube-nocookie.com/embed/${video}?autoplay=1`}
                        allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
                ) : (
                    <button type="button" className="play-poster focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-cyan-200"
                        aria-label={title} onClick={() => setPlaying(true)}>
                        <Image src={`https://img.youtube.com/vi/${video}/hqdefault.jpg`} alt="" fill
                            sizes="(max-width: 850px) 100vw, 830px" className="object-cover" />
                        <span className="play-poster-icon" aria-hidden="true">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M9 5v14l11-7z" /></svg>
                        </span>
                    </button>
                )}
            </div>
            <a href={`https://www.youtube.com/watch?v=${video}`} target="_blank" rel="noopener noreferrer"
                className="text-sm text-(--glass-muted) underline underline-offset-4 hover:text-white">{watchLabel}</a>
        </>
    );
}

export default function QuizPage() {
    const { locale, language } = useLocales();
    const {
        error, retry, showHowToPlay, handleShowHowToPlay, levelCount, isLoading, currentLevel,
        currentIndex, videoId, handleNext, watchedLevels, sensors, handleDragEnd, handleMove, handleSubmit,
    } = useQuiz();

    if (error) return <ErrorPage missing={error.missing} onRetry={retry} />;
    const segments = Math.min(12,levelCount);
    const progress = levelCount ? Math.ceil(((currentIndex+1) / levelCount) * segments) : 0;
    const video = videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId) ? videoId : null;

    return (
        <section className="site-width play-shell">
            {showHowToPlay && <HowToPlay list={(currentLevel??watchedLevels[0])?.list} onClose={handleShowHowToPlay} num={levelCount} />}
            {isLoading ? (
                <QuizPending />
            ) : (
                <>
                    <div className="flex items-center justify-between gap-3">
                        <h1 className="play-title">{locale("quiz.title")}</h1>
                        <button type="button" onClick={handleShowHowToPlay} aria-label={locale("quiz.instructions")}
                            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-white/40 bg-white/10 font-semibold hover:bg-white/20">i</button>
                    </div>
                    {levelCount > 0 && (
                        <div className="play-progress" aria-hidden="true">
                            {Array.from({length:segments},(_,i)=><span key={i} data-on={i < progress} />)}
                        </div>
                    )}
                    {currentLevel && (
                        <div className="mb-8">
                            <div className="mb-3">
                                <p className="text-xs font-semibold uppercase tracking-widest text-(--glass-muted)">
                                    {locale("quiz.level",{ current:currentIndex+1,total:levelCount })}
                                </p>
                                <h2 className="text-xl font-bold tracking-tight sm:text-2xl">{currentLevel.name}</h2>
                            </div>
                            <div className="grid gap-2">
                                {video && (
                                    <LevelVideo key={currentLevel.id} video={video}
                                        title={locale("quiz.videoTitle",{name:currentLevel.name})}
                                        watchLabel={locale("quiz.watchOnYouTube")} />
                                )}
                                <div className="mt-1 flex justify-end">
                                    <Button type="main" onClick={handleNext}
                                        textContent={currentIndex < levelCount - 1 ? locale("quiz.next") : locale("quiz.top")} />
                                </div>
                            </div>
                        </div>
                    )}
                    {watchedLevels.length > 0 && (
                        <div>
                            <h2 className="text-xl font-bold">{locale("quiz.topTitle")}</h2>
                            <p className="mb-4 text-sm text-(--glass-muted)">{locale("quiz.topInstructions")}</p>
                            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}
                                accessibility={rankingAccessibility(language, watchedLevels)}>
                                <SortableContext items={watchedLevels.map(lvl=>lvl.id)} strategy={verticalListSortingStrategy}>
                                    {watchedLevels.map((level,index)=><SortableLevel level={level} index={index} total={watchedLevels.length}
                                        onMove={(delta) => handleMove(level.id, delta)} key={level.id} />)}
                                </SortableContext>
                            </DndContext>
                        </div>
                    )}
                    {watchedLevels.length === levelCount && levelCount > 0 && (
                        <div className="mt-6 flex justify-end">
                            <Button type="main" onClick={handleSubmit} textContent={locale("quiz.submit")} />
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
