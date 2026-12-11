import type { LevelData } from "@/types/level";

export type ResultCardColors = {
    background: string;
    wash: string;
    surface: string;
    border: string;
    accent: string;
    accentLight: string;
    foreground: string;
    muted: string;
};

type CardOptions = {
    url: string;
    score: string;
    mode: string;
    title: string;
    language: string;
    colors: ResultCardColors;
    labels: { your: string; correct: string; more: string };
    levels: LevelData[];
    correctPlaces: ReadonlyMap<number, number>;
};

const WIDTH = 1200;
const GUTTER = 64;
const HEADER = 286;
const ROW = 68;
export const RESULT_CARD_ROW_LIMIT = 10;

function fit(ctx: CanvasRenderingContext2D, text: string, width: number) {
    if (ctx.measureText(text).width <= width) return text;
    let prefix = "";
    for (const char of text) {
        if (ctx.measureText(prefix + char + "…").width > width) break;
        prefix += char;
    }
    return prefix + "…";
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number, fill: string, border?: string) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
        ctx.strokeStyle = border;
        ctx.stroke();
    }
}

export async function createResultCard({ url, score, mode, title, language, colors, labels, levels, correctPlaces }: CardOptions): Promise<Blob> {
    const canvas = document.createElement("canvas");
    const shown = levels.slice(0, RESULT_CARD_ROW_LIMIT);
    const extra = levels.length - shown.length;
    const footer = HEADER + 72 + shown.length * ROW + (extra ? 40 : 0);
    canvas.width = WIDTH;
    canvas.height = footer + 112;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    const number = new Intl.NumberFormat(language);
    const {accent, accentLight, foreground: white, muted} = colors;
    const correctColor = "#c5f45c";
    const backdrop = ctx.createLinearGradient(0, 0, WIDTH, canvas.height);
    backdrop.addColorStop(0, colors.wash);
    backdrop.addColorStop(0.5, colors.background);
    backdrop.addColorStop(1, colors.surface);
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, WIDTH, canvas.height);

    ctx.lineWidth = 2;
    panel(ctx, 30, 30, WIDTH - 60, canvas.height - 60, 30, colors.background, colors.border);
    ctx.textBaseline = "middle";
    ctx.font = "900 48px system-ui, sans-serif";
    ctx.fillStyle = white;
    ctx.fillText("GD", GUTTER, 96);
    const brandWidth = ctx.measureText("GD").width;
    ctx.fillStyle = accent;
    ctx.fillText("Quiz", GUTTER + brandWidth, 96);

    ctx.fillStyle = muted;
    ctx.font = "650 30px system-ui, sans-serif";
    ctx.fillText(fit(ctx, title, 650), GUTTER, 161);
    ctx.font = "550 25px system-ui, sans-serif";
    ctx.fillText(fit(ctx, mode, 650), GUTTER, 208);

    panel(ctx, 788, 65, 348, 165, 26, colors.surface, accent);
    ctx.textAlign = "center";
    let scoreSize = 86;
    ctx.font = `900 ${scoreSize}px system-ui, sans-serif`;
    while (ctx.measureText(score).width > 288 && scoreSize > 32) {
        ctx.font = `900 ${--scoreSize}px system-ui, sans-serif`;
    }
    ctx.fillStyle = accentLight;
    ctx.fillText(score, 962, 147);
    ctx.textAlign = "left";

    ctx.font = "700 23px system-ui, sans-serif";
    ctx.fillStyle = muted;
    ctx.fillText(fit(ctx, labels.your, 674), GUTTER + 18, HEADER + 14);
    ctx.textAlign = "center";
    ctx.fillText(fit(ctx, labels.correct, 180), 885, HEADER + 14);
    ctx.fillText("GDL", 1057, HEADER + 14);

    shown.forEach((level, index) => {
        const y = HEADER + 44 + ROW * index;
        const guessed = index + 1;
        const correct = correctPlaces.get(level.id);
        const exact = correct === guessed;
        panel(ctx, GUTTER, y, WIDTH - GUTTER * 2, 56, 14, exact ? "#263521" : "#372129", exact ? "#6d8c45" : "#784353");
        ctx.textAlign = "left";
        ctx.font = "750 25px system-ui, sans-serif";
        ctx.fillStyle = exact ? correctColor : "#ff9ba8";
        ctx.fillText(`#${number.format(guessed)}`, GUTTER + 18, y + 28);
        ctx.font = "700 30px system-ui, sans-serif";
        ctx.fillStyle = white;
        ctx.fillText(fit(ctx, level.name, 602), GUTTER + 112, y + 28);
        ctx.textAlign = "center";
        ctx.font = "700 25px system-ui, sans-serif";
        ctx.fillStyle = exact ? correctColor : white;
        ctx.fillText(correct === undefined ? "–" : `#${number.format(correct)}`, 885, y + 28);
        ctx.fillStyle = muted;
        ctx.fillText(`#${number.format(level.placement)}`, 1057, y + 28);
    });

    ctx.textAlign = "left";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillStyle = muted;
    if (extra) ctx.fillText(fit(ctx, labels.more, WIDTH - GUTTER * 2), GUTTER, footer - 21);
    ctx.strokeStyle = colors.border;
    ctx.beginPath();
    ctx.moveTo(GUTTER, footer + 5);
    ctx.lineTo(WIDTH - GUTTER, footer + 5);
    ctx.stroke();

    // Keep the original URL complete so older challenge links are still visible.
    ctx.font = "500 21px system-ui, sans-serif";
    const lines: string[] = [];
    let line = "";
    for (const char of url) {
        if (line && ctx.measureText(line + char).width > WIDTH - GUTTER * 2) {
            lines.push(line);
            line = "";
        }
        line += char;
    }
    if (line) lines.push(line);
    const spacing = Math.min(25, 48 / Math.max(1, lines.length));
    if (spacing < 21) ctx.font = `500 ${spacing}px system-ui, sans-serif`;
    lines.forEach((part, i) => ctx.fillText(part, GUTTER, footer + 34 + i * spacing));

    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not create PNG")), "image/png");
    });
}
