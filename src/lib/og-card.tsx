import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { ogPalettes } from "./og-palettes";
import type { Theme } from "./themes";

export type Card = {
    theme?: Theme;
    title: string;
    brandHero?: boolean;
    detail?: string;
    action?: string;
    score?: string;
    numbered?: boolean;
    rows?: { text?: string; correct?: boolean; tint?: string; marker?: string }[];
};

let fonts: Promise<[Buffer, Buffer]> | undefined;
function loadFonts() {
    fonts ??= Promise.all([
        readFile(join(process.cwd(), "public/og/fonts/orbitron-900.ttf")),
        readFile(join(process.cwd(), "public/og/fonts/noto-sans-700.ttf")),
    ]).catch(error => { fonts = undefined; throw error; });
    return fonts;
}

function shorten(value: string, max: number) {
    const chars = Array.from(value);
    return chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "…" : value;
}

export async function renderOgCard(card: Card, maxAge: number) {
    const p = ogPalettes[card.theme ?? "lime"];
    const [orbitron, noto] = await loadFonts();
    const headlineSize = card.title.length > 34 ? 59 : card.title.length > 23 ? 68 : 78;
    const titleWidth = card.rows?.length ? 612 : 950;
    return new ImageResponse(
        <div style={{
            position: "relative", display: "flex", width: "100%", height: "100%",
            backgroundColor: p.bg,
            backgroundImage: `radial-gradient(ellipse at 82% 52%, ${p.wash}, ${p.bg} 76%)`,
            color: p.light, fontFamily: "Noto Sans", fontWeight: 700,
        }}>
            <div style={{ position: "absolute", left: 0, width: 12, height: "100%", backgroundColor: p.accent }} />
            <div style={{
                display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", gap: 28,
                padding: "56px 62px 56px 68px",
            }}>
                <div style={{ display: "flex", flexShrink: 0, flexDirection: "column", alignItems: "flex-start", width: titleWidth }}>
                    <div style={{
                        display: "flex", fontFamily: "Orbitron", fontWeight: 900,
                        letterSpacing: card.brandHero ? -6 : -1,
                        fontSize: card.brandHero ? 115 : 56, lineHeight: 1.12, color: card.brandHero ? p.light : p.accent,
                    }}>
                        GDQuiz
                    </div>
                    {card.score && <div style={{
                        display: "flex", marginTop: 22, fontFamily: "Orbitron", fontWeight: 900,
                        fontSize: card.score.length > 7 ? 98 : 140, lineHeight: 1, letterSpacing: -4,
                    }}>{card.score}</div>}
                    <div style={{
                        display: "flex", marginTop: card.brandHero ? 20 : 21,
                        fontSize: card.brandHero ? 46 : card.score ? 38 : headlineSize,
                        lineHeight: 1.12, letterSpacing: card.score ? 0 : -1,
                        color: card.brandHero || card.score ? p.muted : p.light,
                    }}>{shorten(card.brandHero ? card.title.replace("Geometry Dash", "Geometry\u00a0Dash") : card.title, 65)}</div>
                    {card.detail && <div style={{ display: "flex", marginTop: 18, color: p.muted, fontSize: 42, lineHeight: 1.14 }}>
                        {shorten(card.detail, 50)}
                    </div>}
                    {card.action && <div style={{
                        display: "flex", marginTop: 31, padding: "12px 19px", border: `2px solid ${p.accent}`,
                        borderRadius: 15, color: p.accent, fontSize: 32, lineHeight: 1.1,
                    }}>{shorten(card.action, 35)}</div>}
                </div>

                {!!card.rows?.length && <div style={{
                    display: "flex", flexDirection: "column", flexShrink: 0, gap: 14, width: 414, padding: 17,
                    border: `2px solid ${p.line}`, borderRadius: 27,
                    backgroundImage: `linear-gradient(155deg, ${p.wash}, ${p.surface} 85%)`,
                }}>
                    {card.rows.map((row, i) => {
                        const color = row.correct === true ? "#9ef5b7" : row.correct === false ? "#ff9ca7" : row.tint ?? p.accent;
                        return <div key={i} style={{
                            display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", minHeight: row.tint ? 86 : 94,
                            border: `2px solid ${row.tint || row.correct !== undefined || (!row.text && i === 0) ? color : p.line}`,
                            borderRadius: 16, backgroundColor: p.surface,
                            ...(row.tint && { backgroundImage: `linear-gradient(125deg, ${row.tint}30, ${p.surface} 82%)` }),
                        }}>
                            {row.marker && <div style={{
                                display: "flex", alignItems: "center", justifyContent: "center",
                                flexShrink: 0, width: 51, height: 49, borderRadius: 11,
                                border: `1px solid ${color}a0`, backgroundColor: `${color}23`, color, fontSize: 26,
                            }}>{row.marker === "custom"
                                ? <svg width="23" height="23" viewBox="0 0 16 16" aria-hidden="true"><path fill={color} d="M8 0l2.1 5.9L16 8l-5.9 2.1L8 16l-2.1-5.9L0 8l5.9-2.1z"/></svg>
                                : row.marker}</div>}
                            {(card.numbered || !row.text) && <div style={{
                                display: "flex", flexShrink: 0, fontFamily: "Orbitron", fontWeight: 900,
                                fontSize: row.text ? 29 : 43, color: p.accent,
                            }}>{String(i + 1).padStart(2, "0")}</div>}
                            {row.text ? <div style={{
                                display: "flex", flex: 1, color: p.light, fontSize: row.text.length > 15 ? 32 : 37, lineHeight: 1.08,
                            }}>{shorten(row.text, card.numbered ? 18 : 25)}</div> : <div style={{
                                display: "flex", width: [191, 145, 171][i], height: 13, borderRadius: 7,
                                backgroundColor: row.correct !== undefined ? color : i === 0 ? p.accent : p.muted, opacity: row.correct !== undefined ? 0.56 : i === 0 ? 1 : 0.3,
                            }} />}
                            {row.correct !== undefined && <div style={{
                                display: "flex", flexShrink: 0, justifyContent: "center", alignItems: "center",
                                width: 42, height: 42, border: `2px solid ${color}`, borderRadius: 22,
                            }}>
                                <svg width="25" height="25" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                    {row.correct ? <path d="M3.5 8l3 3 6-6.5" stroke={color} strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" /> :
                                     <path d="M5 5l6 6m0-6l-6 6" stroke={color} strokeWidth="2.15" strokeLinecap="round" />}
                                </svg>
                            </div>}
                        </div>;
                    })}
                </div>}
            </div>
        </div>,
        {
            width: 1200, height: 630,
            fonts: [
                { name: "Orbitron", data: orbitron, weight: 900, style: "normal" },
                { name: "Noto Sans", data: noto, weight: 700, style: "normal" },
            ],
            headers: {
                "Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
                "Vercel-CDN-Cache-Control": maxAge > 0 ? `public, s-maxage=${maxAge}` : "no-store",
                "X-Robots-Tag": "noindex",
            },
        },
    );
}
