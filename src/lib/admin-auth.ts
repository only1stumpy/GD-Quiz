import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export const ADMIN_COOKIE = "gdquiz-admin";
export const ADMIN_TTL_SECONDS = 8 * 3600;

function passwordHash() {
    const parts = process.env.ADMIN_PASSWORD_HASH?.split(":");
    if (!parts || parts.length !== 3 || parts[0] !== "scrypt") return null;
    const salt = Buffer.from(parts[1], "base64url");
    const hash = Buffer.from(parts[2], "base64url");
    return salt.length >= 16 && hash.length === 64 ? { salt, hash } : null;
}

export function adminConfigured() {
    return Boolean(process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 43 && passwordHash());
}

export async function verifyAdminPassword(password: string) {
    const stored = passwordHash();
    if (!stored || password.length < 12 || password.length > 256 || !adminConfigured()) return false;
    const actual = await new Promise<Buffer>((resolve, reject) =>
        scrypt(password, stored.salt, stored.hash.length, (error, value) => error ? reject(error) : resolve(value)));
    return timingSafeEqual(actual, stored.hash);
}

function sign(value: string) {
    return createHmac("sha256", process.env.ADMIN_SESSION_SECRET!).update(value).digest();
}

export function createAdminSession() {
    if (!adminConfigured()) throw new Error("Admin credentials are not configured");
    const expiry = Math.floor(Date.now() / 1000) + ADMIN_TTL_SECONDS;
    const value = `v1.${expiry}.${randomBytes(18).toString("base64url")}`;
    return `${value}.${sign(value).toString("base64url")}`;
}

export function hasAdminSession(token: string | undefined) {
    if (!adminConfigured() || !token || token.length > 100) return false;
    const pieces = token.split(".");
    if (pieces.length !== 4 || pieces[0] !== "v1" || !/^\d{10}$/.test(pieces[1]) ||
        !/^[A-Za-z0-9_-]{24}$/.test(pieces[2]) || !/^[A-Za-z0-9_-]{43}$/.test(pieces[3])) return false;
    const now = Math.floor(Date.now() / 1000);
    const expiry = Number(pieces[1]);
    if (expiry <= now || expiry > now + ADMIN_TTL_SECONDS) return false;
    const digest = Buffer.from(pieces[3], "base64url");
    return digest.length === 32 && timingSafeEqual(digest, sign(pieces.slice(0, 3).join(".")));
}

export async function checkAdminProxy(request: NextRequest) {
    const pathname = request.nextUrl.pathname;
    if (!pathname.startsWith("/admin") || pathname === "/admin/login" || pathname === "/admin/login/") return null;
    if (hasAdminSession(request.cookies.get(ADMIN_COOKIE)?.value)) return null;
    return NextResponse.redirect(new URL("/admin/login", request.url));
}
