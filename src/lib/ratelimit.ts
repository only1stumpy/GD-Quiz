import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { NextRequest, NextResponse } from "next/server";

// Validate environment variables at module load time
if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
  throw new Error("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set");
}

// Initialize Redis client
export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

// Rate limiters for different endpoints
const rateLimitNamespace = process.env.VERCEL_ENV === "preview"
  ? "@upstash/ratelimit:preview"
  : "@upstash/ratelimit";

export const rateLimiters = {
  arcade: new Ratelimit({
    redis, limiter: Ratelimit.slidingWindow(150, "1 m"), prefix: `${rateLimitNamespace}:arcade`,
  }),
  higherLowerStart: new Ratelimit({
    redis, limiter: Ratelimit.slidingWindow(20, "1 m"), prefix: `${rateLimitNamespace}:higher-lower-start`,
  }),
  higherLowerGuess: new Ratelimit({
    redis, limiter: Ratelimit.slidingWindow(75, "1 m"), prefix: `${rateLimitNamespace}:higher-lower-guess`,
  }),
  resultPublish: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "1 m"),
    prefix: `${rateLimitNamespace}:result-publish`,
  }),
  adminLogin: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(6, "10 m"),
    prefix: `${rateLimitNamespace}:admin-login`,
  }),
  // Quiz telemetry is non-critical; keep invalid or automated traffic out of Postgres.
  events: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, "1 m"),
    prefix: `${rateLimitNamespace}:events`,
  }),
  // POST /api/seed - 10 requests per minute per IP
  seedCreate: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "1 m"),
    analytics: true,
    prefix: `${rateLimitNamespace}:seed-create`,
  }),

  // GET /api/seed/get - 30 requests per minute per IP
  seedGet: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(30, "1 m"),
    analytics: true,
    prefix: `${rateLimitNamespace}:seed-get`,
  }),

  // GET /api/levels - 20 requests per minute per IP
  levels: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, "1 m"),
    analytics: true,
    prefix: `${rateLimitNamespace}:levels`,
  }),
};

/**
 * Extract client IP from request headers
 * Vercel provides x-forwarded-for header with client IP
 */
export function getClientIp(req: NextRequest): string {
  const forwarded = (process.env.VERCEL === "1" ? req.headers.get("x-vercel-forwarded-for") : null)
    ?? req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "unknown";
  return ip;
}

/**
 * Apply rate limiting to a request
 * Returns null if allowed, or a 429 response if rate limit exceeded
 */
export async function applyRateLimit(
  req: NextRequest,
  limiter: Ratelimit,
  failClosed = false,
): Promise<NextResponse | null> {
  const ip = getClientIp(req);

  try {
    const { success, limit, remaining, reset, reason } = await limiter.limit(ip);
    if (failClosed && reason === "timeout") return new NextResponse(null, { status: 503 });

    if (!success) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded",
          message: "Too many requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": limit.toString(),
            "X-RateLimit-Remaining": remaining.toString(),
            "X-RateLimit-Reset": new Date(reset).toISOString(),
            "Retry-After": Math.ceil((reset - Date.now()) / 1000).toString(),
          },
        }
      );
    }

    // Rate limit passed - return null to indicate success
    return null;
  } catch (error) {
    if (failClosed) return new NextResponse(null, { status: 503 });
    // If rate limiting fails (e.g., Redis is down), log error but allow request
    // This prevents rate limiting from becoming a single point of failure
    console.error("Rate limiting error:", error);
    return null;
  }
}
