import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/ratelimit";

export const ADMIN_COOKIE_SECURE = process.env.VERCEL === "1" || process.env.ADMIN_SECURE_COOKIES === "1";
export const ADMIN_COOKIE = ADMIN_COOKIE_SECURE ? "__Host-gdquiz-admin" : "gdquiz-admin-local";
export const ADMIN_TTL_SECONDS = 4 * 3600;
export const ADMIN_FORM_TOKEN_HEADER = "x-gdquiz-admin-form-token";
const formCookieName = ADMIN_COOKIE_SECURE ? "__Host-gdquiz-admin-form" : "gdquiz-admin-form-local";
const FORM_TTL = ADMIN_TTL_SECONDS + 300;
const opaqueToken = /^[a-zA-Z0-9_-]{43}$/;

function passwordHash() {
    const parts = process.env.ADMIN_PASSWORD_HASH?.split(":");
    if (!parts || parts.length !== 3 || !["scrypt","scrypt-v2"].includes(parts[0])) return null;
    const salt = Buffer.from(parts[1], "base64url");
    const hash = Buffer.from(parts[2], "base64url");
    return salt.length >= 16 && hash.length === 64 ? { salt, hash, modern: parts[0] === "scrypt-v2" } : null;
}

export function adminConfigured() {
    return Boolean(process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 43 && passwordHash());
}

export async function verifyAdminPassword(password: string) {
    const stored = passwordHash();
    if (!stored || password.length < 12 || password.length > 256 || !adminConfigured()) return false;
    const options = stored.modern ? { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 } : {};
    const actual = await new Promise<Buffer>((resolve, reject) =>
        scrypt(password, stored.salt, stored.hash.length, options, (error, value) => error ? reject(error) : resolve(value)));
    return timingSafeEqual(actual, stored.hash);
}

function formMac(value: string) {
    return createHmac("sha256", process.env.ADMIN_SESSION_SECRET!)
        .update("gdquiz-admin-form:" + value).digest("base64url");
}

function mintFormToken() {
    const expiry = Math.floor(Date.now() / 1000) + FORM_TTL;
    const payload = `${expiry}.${randomBytes(24).toString("base64url")}`;
    return `${payload}.${formMac(payload)}`;
}

function formTokenValid(token: string) {
    if (!adminConfigured() || !/^\d{10}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
    const [expiry, seed, mac] = token.split(".");
    const now = Math.floor(Date.now() / 1000);
    if (Number(expiry) <= now || Number(expiry) > now + FORM_TTL) return false;
    return timingSafeEqual(Buffer.from(mac), Buffer.from(formMac(`${expiry}.${seed}`)));
}

function setFormCookie(response: NextResponse, token: string) {
    response.cookies.set(formCookieName, token, { httpOnly: true, secure: ADMIN_COOKIE_SECURE,
        sameSite: "strict", path: "/", maxAge: FORM_TTL });
}

export function rotateAdminFormCookie(response: NextResponse) {
    setFormCookie(response, mintFormToken());
}

export function verifyAdminForm(request: NextRequest, submitted: FormDataEntryValue | null) {
    const cookie = request.cookies.get(formCookieName)?.value;
    if (typeof submitted !== "string" || !cookie || submitted.length !== cookie.length ||
        !formTokenValid(cookie) || !/^[A-Za-z0-9_.-]+$/.test(submitted)) return false;
    return timingSafeEqual(Buffer.from(cookie), Buffer.from(submitted));
}

function sessionKey(value: string) {
    const scope = process.env.VERCEL_ENV ?? "local";
    const key = createHmac("sha256", process.env.ADMIN_SESSION_SECRET!).update(value).digest("base64url");
    return `gdquiz:admin-session:v2:${scope}:${key}`;
}

export async function createAdminSession() {
    if (!adminConfigured()) throw new Error("Admin credentials are not configured");
    const token = randomBytes(32).toString("base64url");
    const saved = await redis.set(sessionKey(token), 1, { nx: true, ex: ADMIN_TTL_SECONDS });
    if (!saved) throw new Error("Admin session could not be created");
    return token;
}

export async function revokeAdminSession(token: string | undefined) {
    if (adminConfigured() && token && opaqueToken.test(token)) await redis.del(sessionKey(token));
}

export async function hasAdminSession(token: string | undefined) {
    if (!adminConfigured() || !token || !opaqueToken.test(token)) return false;
    try {
        return await redis.get<number>(sessionKey(token)) === 1;
    } catch {
        console.error("Admin session store unavailable");
        return false;
    }
}

function adminCsp(nonce: string) {
    return [
        "default-src 'none'", `script-src 'self' 'nonce-${nonce}'`,
        "style-src 'self'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'",
        "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'self'",
    ].join("; ");
}

export function applyAdminHeaders(response: NextResponse) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    // Native POST forms need an Origin, which no-referrer suppresses on some browsers.
    // Preserve it only for this host; no referrer is sent to other origins.
    response.headers.set("Referrer-Policy", "same-origin");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
}

export async function checkAdminProxy(request: NextRequest) {
    const pathname = request.nextUrl.pathname;
    if (pathname !== "/admin/login" && pathname !== "/admin/login/" &&
        !opaqueToken.test(request.cookies.get(ADMIN_COOKIE)?.value ?? "")) {
        return applyAdminHeaders(NextResponse.redirect(new URL("/admin/login", request.url)));
    }

    // Next extracts this nonce from the forwarded CSP and uses it for its own scripts.
    const nonce = randomBytes(16).toString("base64");
    const csp = adminCsp(nonce);
    const incoming = new Headers(request.headers);
    incoming.set("x-nonce", nonce);
    incoming.set("Content-Security-Policy", csp);
    incoming.delete(ADMIN_FORM_TOKEN_HEADER);
    const oldFormToken = request.cookies.get(formCookieName)?.value ?? "";
    const refresh = adminConfigured() && !formTokenValid(oldFormToken);
    const formToken = refresh ? mintFormToken() : oldFormToken;
    if (formToken) incoming.set(ADMIN_FORM_TOKEN_HEADER, formToken);
    const response = NextResponse.next({ request: { headers: incoming } });
    if (refresh) setFormCookie(response, formToken);
    response.headers.set("Content-Security-Policy", csp);
    return applyAdminHeaders(response);
}
