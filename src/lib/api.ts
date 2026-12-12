import type { LevelChoice, LevelData } from "@/types/level";

export type SeedSettings =
  | { mode: "easy" | "normal" | "hard"; list?:import("./lists").ListId }
  | { mode: "custom"; count: number; low: number; high: number; list?:import("./lists").ListId }
  | { mode: "friend"; levelIds: number[]; list?:import("./lists").ListId };

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

let csrfToken: Promise<string> | undefined;
let csrfTokenExpires = 0;

function getCsrfToken() {
  if (!csrfToken || Date.now() >= csrfTokenExpires) {
    csrfTokenExpires = Date.now() + 23 * 60 * 60 * 1000;
    csrfToken = fetch("/api/csrf", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new ApiError(response.status, "Unable to initialize quiz");
        const { success, token } = await response.json();
        if (!success || typeof token !== "string") throw new ApiError(500, "Invalid token response");
        return token;
      })
      .catch((error: unknown) => {
        csrfToken = undefined;
        throw error;
      });
  }
  return csrfToken;
}

async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw new ApiError(response.status, "GDQuiz request failed");
  return response.json() as Promise<T>;
}

export const API = {
  async getCatalogSummary(signal: AbortSignal,list:import("./lists").ListId) {
    const response = await fetch("/api/levels?summary=1&list="+list, { signal });
    return readJson<{ min: number; max: number; count: number }>(response);
  },

  async searchLevels(query: string, offset: number, signal: AbortSignal,list:import("./lists").ListId) {
    const params = new URLSearchParams({ q: query, offset: String(offset), limit: "24",list });
    const response = await fetch(`/api/levels?${params}`, { signal });
    return readJson<{ data: LevelChoice[]; nextOffset: number | null }>(response);
  },

  async createSeed(input: SeedSettings, withLevels = false, signal?: AbortSignal) {
    for (let retry = 0; retry < 2; retry++) {
      const token = await getCsrfToken();
      const response = await fetch(withLevels ? "/api/seed?include=levels" : "/api/seed", {
        signal,
        method: "POST",
        headers: { "Content-Type": "application/json", "x-csrf-token": token },
        body: JSON.stringify(input),
      });
      if (response.status === 403 && retry === 0) {
        csrfToken = undefined;
        continue;
      }
      return readJson<{ seed: string; levels?: LevelData[] }>(response);
    }
    throw new ApiError(403, "Quiz request forbidden");
  },

  async getSeed(seed: string, mode: string, signal: AbortSignal) {
    const params = new URLSearchParams({ seed, mode });
    const response = await fetch(`/api/seed/get?${params}`, { signal });
    const data = await readJson<{ levels: LevelData[] }>(response);
    if (!Array.isArray(data.levels)) throw new ApiError(500, "Invalid quiz response");
    return data;
  },
};
