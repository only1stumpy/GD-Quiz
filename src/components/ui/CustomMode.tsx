import type { LocaleText } from "@/hooks/useLocales";

type Props = {
    locale: LocaleText;
    count: number;
    setCount: (count: number) => void;
    low: number;
    setLow: (value: number) => void;
    high: number;
    setHigh: (value: number) => void;
    bounds: { min: number; max: number } | null;
    handleStart: () => void;
    busy: boolean;
    loading: boolean;
    catalogError: boolean;
    reload: () => void;
};

const inputClass = "w-full rounded-lg bg-black/20 border border-white/15 px-4 py-2 text-white";

export function CustomMode(props: Props) {
    return (
        <>
            <h1 className="text-4xl text-center mb-6 font-[Russo_One]">{props.locale("mode.titleCustom")}</h1>
            {props.catalogError ? (
                <div className="text-center" role="status">
                    <p className="mb-3 text-amber-200">{props.locale("errors.catalogUnavailable")}</p>
                    <button type="button" className="px-4 py-2 rounded-lg border border-white/25" onClick={props.reload}>{props.locale("mode.retry")}</button>
                </div>
            ) : !props.bounds || props.loading ? (
                <p role="status">{props.locale("mode.loading")}</p>
            ) : (
                <form className="grid gap-4 w-full max-w-md" onSubmit={(e) => { e.preventDefault(); props.handleStart(); }}>
                    <label className="grid gap-1">
                        <span>{props.locale("quizPage.lvlNum")}</span>
                        <input type="number" required min={3} max={100} step={1} value={props.count}
                            onChange={(e) => props.setCount(Number(e.target.value))}
                            className={inputClass} disabled={props.busy} />
                    </label>
                    <fieldset className="grid grid-cols-2 gap-3">
                        <legend className="mb-2">{props.locale("mode.range")}</legend>
                        <label className="grid gap-1">
                            <span className="text-sm">{props.locale("mode.rangeFrom")}</span>
                            <input type="number" required min={props.bounds.min} max={props.bounds.max} step={1} value={props.low}
                                onChange={(e) => props.setLow(Number(e.target.value))}
                                className={inputClass} disabled={props.busy} />
                        </label>
                        <label className="grid gap-1">
                            <span className="text-sm">{props.locale("mode.rangeTo")}</span>
                            <input type="number" required min={props.bounds.min} max={props.bounds.max} step={1} value={props.high}
                                onChange={(e) => props.setHigh(Number(e.target.value))}
                                className={inputClass} disabled={props.busy} />
                        </label>
                    </fieldset>
                    <button
                        type="submit"
                        disabled={props.busy}
                        className="btn-gradient ui-glass-cta rounded-full px-5 py-3 font-bold bg-cyan-300 text-slate-950 transition-colors hover:bg-cyan-200 disabled:opacity-60"
                    >
                        {props.locale("mode.playButton")}
                    </button>
                </form>
            )}
        </>
    );
}
