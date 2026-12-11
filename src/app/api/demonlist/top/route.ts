import {unstable_cache} from "next/cache";
import {NextResponse} from "next/server";
import {z} from "zod";

const classicList = "https://api.demonlist.org/level/classic/list";
const schema = z.object({
    id: z.number().int().positive(),
    placement: z.number().int().min(1).max(3),
    name: z.string().trim().min(1).max(250),
});
const responseSchema = z.object({data: z.object({levels: z.array(z.unknown()).max(20_000)})});

// Read the exact leaderboard, not the playable catalog, which filters by video support.
const getTop = unstable_cache(async () => {
    const response = await fetch(classicList, {
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
        headers: {Accept: "application/json"},
    });
    if (!response.ok) throw new Error("Demonlist unavailable");
    const {data} = responseSchema.parse(await response.json());
    const top = data.levels.flatMap((row) => {
        const parsed = schema.safeParse(row);
        return parsed.success ? [parsed.data] : [];
    }).sort((a, b) => a.placement - b.placement);
    if (top.length !== 3 || top.some((row, i) => row.placement !== i + 1)
        || new Set(top.map(({id}) => id)).size !== 3) {
        throw new Error("Global Demonlist returned an incomplete top three");
    }
    return top;
}, ["global-demonlist-top-three-v1"], {revalidate: 900});

export async function GET() {
    try {
        return NextResponse.json({levels: await getTop()}, {
            headers: {"Cache-Control": "public, max-age=60, s-maxage=60, stale-while-revalidate=300"},
        });
    } catch {
        return NextResponse.json({levels: []}, {
            status: 503,
            headers: {"Cache-Control": "no-store"},
        });
    }
}
