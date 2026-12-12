import {alternatePool} from "@/lib/alternate-pool";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/db";
import { ensureDemonlistCatalog } from "@/lib/demonlist-sync";
import { applyRateLimit, rateLimiters } from "@/lib/ratelimit";

export const maxDuration = 40;

const schema = z.object({
  list:z.enum(["global","challenge","ill"]).default("global"),
  q: z.string().trim().max(80).default(""),
  limit: z.coerce.number().int().min(1).max(50).default(24),
  offset: z.coerce.number().int().min(0).max(20_000).default(0),
  summary: z.literal("1").optional(),
});

export async function GET(req: NextRequest) {
  const params = schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!params.success) return NextResponse.json({ success: false, error: "Invalid query" }, { status: 400 });
  const limited = await applyRateLimit(req, rateLimiters.levels);
  if (limited) return limited;
  const { q, limit, offset, summary } = params.data;

  try {
    if(params.data.list!=="global"){
      const all=alternatePool(params.data.list).filter(x=>x.videoId);
      if(!all.length)return NextResponse.json({success:false},{status:503});
      if(summary)return NextResponse.json({success:true,min:all[0].placement,max:all[all.length-1].placement,count:all.length});
      const rows=all.filter(x=>q.startsWith("#")?q==="#"+x.placement:
        (x.name+" "+x.holder).toLowerCase().includes(q.toLowerCase()));
      return NextResponse.json({success:true,data:rows.slice(offset,offset+limit).map(({name,id,holder,placement})=>({name,id,holder,placement})),
        nextOffset:rows.length>offset+limit?offset+limit:null});
    }
    await ensureDemonlistCatalog();
    if (summary) {
      const stats = await prisma.demonlistLevel.aggregate({
        _min: { placement: true }, _max: { placement: true }, _count: { id: true },
      });
      if (!stats._count.id) return NextResponse.json({ success: false, error: "Catalog unavailable" }, { status: 503 });
      return NextResponse.json({
        success: true, min: stats._min.placement, max: stats._max.placement, count: stats._count.id,
      });
    }

    const rank = q.match(/^#(\d{1,7})$/)?.[1];
    const literal = q.replace(/[\\%_]/g, "\\$&");
    const where: Prisma.DemonlistLevelWhereInput | undefined = rank
      ? { placement: Number(rank) }
      : q
        ? { OR: [{ name: { contains: literal, mode: "insensitive" } }, { holder: { contains: literal, mode: "insensitive" } }] }
        : undefined;
    const rows = await prisma.demonlistLevel.findMany({
      where, orderBy: [{ placement: "asc" }, { id: "asc" }], skip: offset, take: limit + 1,
      select: { id: true, placement: true, name: true, holder: true },
    });
    return NextResponse.json({
      success: true, data: rows.slice(0, limit),
      nextOffset: rows.length > limit ? offset + limit : null,
    });
  } catch {
    console.error("Could not read the Global Demonlist catalog");
    return NextResponse.json({ success: false, error: "Catalog unavailable" }, { status: 503 });
  }
}
