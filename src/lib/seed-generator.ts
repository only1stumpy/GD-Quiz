import { createHash } from "node:crypto";

export type RankedCandidate = { id: number; placement: number };

function digest(seed: string, domain: string, id: number) {
  return createHash("sha256").update(seed).update("\0").update(domain).update("\0").update(String(id)).digest();
}

export function chooseSeedLevels<T extends RankedCandidate>(
  seed: string, mode: string, candidates: T[], count: number,
): T[] {
  let pool = candidates;
  if (mode === "hard") {
    const sorted = [...candidates].sort((a, b) => a.placement - b.placement || a.id - b.id);
    const windows: { start: number; end: number; hash: Buffer }[] = [];
    let end = 0;
    for (let start = 0; start < sorted.length; start++) {
      while (end < sorted.length && sorted[end].placement < sorted[start].placement + 100) end++;
      if (end - start >= count) {
        windows.push({ start, end, hash: digest(seed, "window", sorted[start].placement) });
      }
    }
    windows.sort((a, b) => Buffer.compare(a.hash, b.hash) || a.start - b.start);
    const window = windows[0];
    pool = window ? sorted.slice(window.start, window.end) : [];
  }
  return pool.map((row) => ({ row, hash: digest(seed, "level", row.id) }))
    .sort((a, b) => Buffer.compare(a.hash, b.hash) || a.row.id - b.row.id)
    .slice(0, count)
    .map(({ row }) => row);
}
