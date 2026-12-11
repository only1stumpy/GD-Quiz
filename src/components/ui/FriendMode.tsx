import type { LevelChoice } from "@/types/level";
import type { LocaleText } from "@/hooks/useLocales";
import { Button } from "@/components/ui/Button";

type Props = {
    locale: LocaleText;
    handlePlay: () => void;
    handleCopy: () => void;
    selectedLevels: LevelChoice[];
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    handleLevelSelect: (level: LevelChoice) => void;
    filteredLevels: LevelChoice[];
    hasMore: boolean;
    loading: boolean;
    catalogError: boolean;
    loadMore: () => void;
    reload: () => void;
    shareUrl: string;
    busy: boolean;
};

export function FriendMode(props: Props) {
    return (
        <>
            <h1 className="text-4xl text-center mb-6 font-[Russo_One]">{props.locale("mode.titleFriend")}</h1>
            <div className="w-full max-w-md">
                <label htmlFor="friend-level-search" className="sr-only">{props.locale("mode.search")}</label>
                <input
                    id="friend-level-search"
                    type="search"
                    maxLength={80}
                    placeholder={props.locale("mode.search")}
                    value={props.searchTerm}
                    onChange={(event) => props.setSearchTerm(event.target.value)}
                    className="w-full rounded-lg bg-black/20 border border-white/15 px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-(--neon-blue)"
                />
                <p className="mt-2 text-sm text-slate-300" aria-live="polite">
                    {props.locale("mode.selected", { count: props.selectedLevels.length })}
                </p>
                {props.selectedLevels.length > 0 && (
                    <ul className="flex flex-wrap gap-2 mt-2 max-h-28 overflow-y-auto" aria-label={props.locale("mode.selected", { count: props.selectedLevels.length })}>
                        {props.selectedLevels.map((level) => (
                            <li key={level.id}>
                                <button
                                    type="button"
                                    disabled={props.busy}
                                    aria-label={props.locale("mode.removeLevel", { name: level.name })}
                                    onClick={() => props.handleLevelSelect(level)}
                                    className="rounded-md px-2 py-1 text-xs bg-cyan-300/15 text-white focus-visible:ring-2 focus-visible:ring-cyan-200"
                                >
                                    {level.name} <span aria-hidden="true">×</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                <ul className="mt-4 max-h-60 space-y-2 overflow-y-auto" aria-busy={props.loading}>
                    {props.filteredLevels.map((level) => {
                        const selected = props.selectedLevels.some(({ id }) => id === level.id);
                        return (
                            <li key={level.id}>
                                <button
                                    type="button"
                                    aria-pressed={selected}
                                    disabled={props.busy}
                                    onClick={() => props.handleLevelSelect(level)}
                                    className={`w-full p-3 rounded-lg text-left transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-200 ${selected
                                        ? "bg-cyan-300 text-slate-950"
                                        : "bg-black/20 hover:bg-white/10"}`}
                                >
                                    <span className="block font-bold">{level.name}</span>
                                    <span className="flex justify-between gap-3 text-sm">
                                        <span>#{level.placement}</span>
                                        <span>{level.holder}</span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <div className="mt-3 text-center" aria-live="polite">
                    {props.catalogError ? (
                        <>
                            <p className="mb-2 text-sm text-amber-200">{props.locale("errors.catalogUnavailable")}</p>
                            <button type="button" className="px-4 py-2 rounded-lg border border-white/25" onClick={props.reload}>{props.locale("mode.retry")}</button>
                        </>
                    ) : props.loading ? (
                        <p className="py-2 text-sm text-slate-300">{props.locale("mode.loading")}</p>
                    ) : props.filteredLevels.length === 0 ? (
                        <p className="py-2 text-sm text-slate-300">{props.locale("mode.empty")}</p>
                    ) : props.hasMore ? (
                        <button type="button" className="px-4 py-2 rounded-lg border border-white/25" onClick={props.loadMore}>{props.locale("mode.more")}</button>
                    ) : null}
                </div>
                <div className="flex flex-wrap gap-3 mt-5 justify-center">
                    <Button onClick={props.handlePlay} type="main" disabled={props.busy || props.selectedLevels.length < 3} textContent={props.locale("mode.playButton")} />
                    <Button onClick={props.handleCopy} type="main" disabled={props.busy || props.selectedLevels.length < 3} textContent={props.locale("mode.copyButton")} />
                </div>
                {props.shareUrl && (
                    <input
                        readOnly
                        value={props.shareUrl}
                        aria-label={props.locale("mode.copyButton")}
                        onFocus={(event) => event.currentTarget.select()}
                        className="mt-4 w-full rounded-lg border border-white/20 bg-black/20 px-3 py-2 text-sm text-white"
                    />
                )}
            </div>
        </>
    );
}
