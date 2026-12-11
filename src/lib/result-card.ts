type CardOptions = { url: string; score: string; mode: string; title: string };

function centeredText(ctx: CanvasRenderingContext2D, text: string, y: number, maxWidth: number) {
    ctx.fillText(text, ctx.canvas.width / 2, y, maxWidth);
}

export async function createResultCard({ url, score, mode, title }: CardOptions): Promise<Blob> {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    const bg = ctx.createLinearGradient(0, 0, 1200, 630);
    bg.addColorStop(0, "#111832");
    bg.addColorStop(1, "#251535");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 630);

    ctx.strokeStyle = "#677ba4";
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, 1124, 554);
    ctx.textAlign = "center";
    const brand = ctx.createLinearGradient(405, 0, 795, 0);
    brand.addColorStop(0, "#69eeff");
    brand.addColorStop(1, "#d4b6ff");
    ctx.font = "900 66px system-ui, sans-serif";
    ctx.fillStyle = brand;
    centeredText(ctx, "GDQuiz", 126, 1030);

    ctx.fillStyle = "#e9edff";
    ctx.font = "600 34px system-ui, sans-serif";
    centeredText(ctx, title, 196, 1030);
    ctx.font = "900 142px system-ui, sans-serif";
    ctx.fillStyle = "#f7faff";
    centeredText(ctx, score, 355, 1030);

    ctx.fillStyle = "#a7daf4";
    ctx.font = "600 35px system-ui, sans-serif";
    centeredText(ctx, mode, 424, 1030);
    ctx.fillStyle = "#e9edff";
    // Keep the complete challenge link on the image, even for old IDs.
    function wrap(width: number) {
        const rows: string[] = [];
        let row = "";
        for (const character of url) {
            if (ctx!.measureText(row + character).width > width && row) {
                rows.push(row);
                row = "";
            }
            row += character;
        }
        if (row) rows.push(row);
        return rows;
    }
    let size = 29;
    ctx.font = `500 ${size}px system-ui, sans-serif`;
    let rows = wrap(1000);
    while (rows.length > 2 && size > 16) {
        size -= 2;
        ctx.font = `500 ${size}px system-ui, sans-serif`;
        rows = wrap(1000);
    }
    const gap = Math.min(34, 96 / Math.max(1, rows.length));
    if (gap < size) ctx.font = `500 ${gap}px system-ui, sans-serif`;
    rows.forEach((line, index) => centeredText(ctx, line, 478 + gap * (index + 1), 1030));
    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Could not create PNG")), "image/png");
    });
}
