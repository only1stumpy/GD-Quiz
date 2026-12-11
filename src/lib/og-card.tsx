import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { ogPalettes } from "./og-palettes";
import type { Theme } from "./themes";

export type Card = {
    theme?: Theme; kicker: string; title: string; body?: string; action?: string; status?: string; score?: string; unranked?: boolean;
    rows: { text: string; correct?: boolean }[];
};

let fonts: Promise<[Buffer, Buffer]> | undefined;
function loadFonts() {
    fonts ??= Promise.all([
        readFile(join(process.cwd(), "public/og/fonts/orbitron-900.ttf")),
        readFile(join(process.cwd(), "public/og/fonts/noto-sans-700.ttf")),
    ]).catch(error => { fonts = undefined; throw error; });
    return fonts;
}

function fit(value: string, max: number) {
    const chars = Array.from(value);
    return chars.length > max ? chars.slice(0, max - 1).join("").trimEnd() + "…" : value;
}

export async function renderOgCard(card: Card, maxAge: number) {
    const p = ogPalettes[card.theme ?? "lime"];
    const [orbitron, noto] = await loadFonts();
    const titleSize = card.title.length > 34 ? 40 : card.title.length > 23 ? 46 : 56;
    const rightLabel = card.status ?? "GLOBAL DEMONLIST";
    return new ImageResponse(
        <div style={{
            position: "relative", display: "flex", flexDirection: "column", width: "100%", height: "100%",
            backgroundColor: p.bg, backgroundImage: `radial-gradient(ellipse at 88% 34%, ${p.wash} 0%, ${p.bg} 74%)`,
            color: p.light, fontFamily: "Noto Sans", fontWeight: 700, padding: "42px 56px",
        }}>
            <div style={{ position: "absolute", top: 0, left: 0, height: 7, width: "100%", backgroundColor: p.accent }} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 25, borderBottom: `1px solid ${p.line}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
                    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 4, width: 42, height: 42, paddingBottom: 9, borderRadius: 10, backgroundColor: p.accent }}>
                        {[10, 17, 24].map(height => <div key={height} style={{ width: 5, height, backgroundColor: p.bg, borderRadius: 2 }} />)}
                    </div>
                    <div style={{ display: "flex", fontFamily: "Orbitron", fontWeight: 900, fontSize: 35, letterSpacing: -1 }}>GDQuiz</div>
                </div>
                <div style={{ display: "flex", color: p.muted, letterSpacing: 2, fontSize: 17 }}>GDQUIZ.COM</div>
            </div>

            <div style={{ display: "flex", flex: 1, gap: 38, alignItems: "center" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", width: 522 }}>
                    <div style={{ display: "flex", color: p.accent, fontSize: 19, letterSpacing: 2 }}>{fit(card.kicker.toLocaleUpperCase(), 41)}</div>
                    {card.score ? (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, marginTop: 14 }}>
                            <div style={{ display: "flex", color: p.light, fontFamily: "Orbitron", fontWeight: 900, fontSize: card.score.length > 7 ? 74 : 94, lineHeight: 1.08 }}>{card.score}</div>
                            <div style={{ display: "flex", fontSize: 28, color: p.muted, lineHeight: 1.2 }}>{fit(card.title, 58)}</div>
                        </div>
                    ) : (
                        <div style={{ display: "flex", fontSize: titleSize, lineHeight: 1.14, letterSpacing: -1, marginTop: 18 }}>{fit(card.title, 66)}</div>
                    )}
                    {card.body && <div style={{ display: "flex", color: p.muted, fontSize: 23, lineHeight: 1.25, marginTop: 17 }}>{fit(card.body, 114)}</div>}
                    {card.action && <div style={{ display: "flex", marginTop: 27, padding: "12px 17px", border: `1px solid ${p.accent}`, borderRadius: 12, color: p.accent, fontSize: 19 }}>{fit(card.action, 40)}</div>}
                </div>

                <div style={{
                    display: "flex", flexDirection: "column", gap: 12, width: 528, padding: 26,
                    border: `1px solid ${p.line}`, borderTop: `2px solid ${p.accent}`, borderRadius: 24,
                    backgroundImage: `linear-gradient(137deg, ${p.wash}, ${p.surface} 85%)`,
                }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: p.muted, fontSize: 17, marginBottom: 4 }}>
                        <div style={{ display: "flex" }}>{fit(rightLabel.toLocaleUpperCase(), 41)}</div>
                        <div style={{ display: "flex", gap: 5 }}>
                            {[0, 1, 2].map((n) => <div key={n} style={{ width: 6, height: 6, borderRadius: 4, backgroundColor: n === 0 ? p.accent : p.line }} />)}
                        </div>
                    </div>
                    {card.rows.map((row, i) => {
                        const color = row.correct === true ? "#9ef5b7" : row.correct === false ? "#ff9ca7" : p.accent;
                        return <div key={i} style={{
                            display: "flex", alignItems: "center", gap: 14, padding: "14px 15px",
                            border: `1px solid ${i === 0 ? p.accent : p.line}`, borderRadius: 13,
                            backgroundColor: p.surface, minHeight: 62,
                        }}>
                            <div style={{ display: "flex", width: 31, color: p.muted, fontSize: 17 }}>{card.unranked ? "·" : String(i + 1).padStart(2, "0")}</div>
                            <div style={{ display: "flex", flex: 1, color: p.light, fontSize: 22, lineHeight: 1.13 }}>{fit(row.text, 33)}</div>
                            {!card.unranked && (
                                <div style={{ display: "flex", justifyContent: "center", alignItems: "center", width: 31, height: 31, border: `1px solid ${color}`, borderRadius: 16 }}>
                                    <svg width="17" height="17" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                                        {row.correct === true ? <path d="M3.5 8l3 3 6-6.5" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /> :
                                         row.correct === false ? <path d="M5 5l6 6m0-6l-6 6" stroke={color} strokeWidth="2" strokeLinecap="round" /> :
                                         <circle cx="8" cy="8" r="1.35" fill={color} />}
                                    </svg>
                                </div>
                            )}
                        </div>;
                    })}
                </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, borderTop: `1px solid ${p.line}`, paddingTop: 15, color: p.muted, fontSize: 16 }}>
                <div style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: p.accent }} /> GEOMETRY DASH QUIZ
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
