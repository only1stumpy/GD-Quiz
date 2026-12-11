import "server-only";
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { redis } from "@/lib/ratelimit";

export const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const GSC_PROPERTY = "sc-domain:gdquiz.com";
export const GSC_ORIGIN = process.env.VERCEL_ENV === "production" ? "https://www.gdquiz.com" : "https://gd-quiz-git-stage-1-preview-only1stumpys-projects.vercel.app";
export const GSC_CALLBACK = GSC_ORIGIN + "/api/admin/search-console/callback";
export const GSC_FLOW_COOKIE = "__Host-gdquiz-gsc-flow";
export const GSC_FLOW_TTL = 600;
const prefix = process.env.VERCEL_ENV === "production" ? "gdquiz:gsc:production:v1" : "gdquiz:gsc:stage-1-preview:v1";
const tokenKey = prefix + ":token";
const clientKey = prefix + ":client";
const migrationSlot = "gdquiz:gsc:preview-to-production:v1";
const tokenPattern = /^[a-zA-Z0-9_-]{43}$/;
const pendingSchema = z.object({ verifier: z.string().regex(tokenPattern), binder: z.string().regex(tokenPattern), session: z.string().regex(tokenPattern) });
const randomToken = () => randomBytes(32).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value).digest("base64url");
const flowKey = (state: string, binder: string) => prefix + ":flow:" + digest(state + "." + binder);

export function gscOAuthConfig() {
    const production = process.env.VERCEL_ENV === "production";
    if (!production && (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "stage-1-preview")) return null;
    const clientId = process.env.GSC_OAUTH_CLIENT_ID;
    const clientSecret = process.env.GSC_OAUTH_CLIENT_SECRET;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;
    if (!clientId || (!production && !clientSecret) || !sessionSecret || sessionSecret.length < 43) return null;
    const key = Buffer.from(hkdfSync("sha256", Buffer.from(sessionSecret), Buffer.from(clientId), production ? "gdquiz/gsc/production/v1" : "gdquiz/gsc/stage1/v1", 32));
    return { clientId, clientSecret, key, production };
}

function seal(value: string, key: Buffer, purpose: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(Buffer.from(purpose));
    const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

function unseal(sealed: string, key: Buffer, purpose: string) {
    const raw = Buffer.from(sealed, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    decipher.setAAD(Buffer.from(purpose));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

export async function makeGscFlow(session: string) {
    const cfg = gscOAuthConfig();
    if (!cfg) throw new Error("Google OAuth is not configured");
    const state = randomToken(), verifier = randomToken(), binder = randomToken();
    const key = flowKey(state, binder);
    if (!(await redis.set(key, seal(JSON.stringify({ verifier, binder, session }), cfg.key, key), { nx: true, ex: GSC_FLOW_TTL }))) {
        throw new Error("Google OAuth state was not saved");
    }
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
        response_type: "code", client_id: cfg.clientId, redirect_uri: GSC_CALLBACK, scope: GSC_SCOPE, state,
        code_challenge: digest(verifier), code_challenge_method: "S256", access_type: "offline", prompt: "consent",
    }).toString();
    return { url, binder };
}

export async function consumeGscFlow(state: string | null, binder: string | undefined) {
    const cfg = gscOAuthConfig();
    if (!cfg || !state || !binder || !tokenPattern.test(state) || !tokenPattern.test(binder)) return null;
    const key = flowKey(state, binder);
    const saved = await redis.getdel<string>(key);
    if (!saved) return null;
    const pending = pendingSchema.parse(JSON.parse(unseal(saved, cfg.key, key)));
    return timingSafeEqual(Buffer.from(binder), Buffer.from(pending.binder)) ? pending : null;
}

function migrationKey() {
    const raw = process.env.GSC_MIGRATION_KEY;
    if (!raw || !tokenPattern.test(raw)) return null;
    const decoded = Buffer.from(raw, "base64url");
    return decoded.length === 32 ? decoded : null;
}

export function gscPreviewTransferAvailable() {
    const cfg = gscOAuthConfig();
    return Boolean(cfg && !cfg.production && migrationKey());
}

// Called only by an authenticated admin POST on the exact Preview hostname.
export async function stageProductionGscGrant() {
    const cfg = gscOAuthConfig();
    const key = migrationKey();
    if (!cfg || cfg.production || !cfg.clientSecret || !key) return false;
    const [saved, ttl] = await Promise.all([redis.get<string>(tokenKey), redis.ttl(tokenKey)]);
    if (!saved || ttl <= 0) return false;
    const envelope = seal(JSON.stringify({
        clientId: cfg.clientId, clientSecret: cfg.clientSecret, refreshToken: unseal(saved, cfg.key, tokenKey),
        expiresAt: Date.now() + ttl * 1000,
    }), key, migrationSlot);
    await redis.set(migrationSlot, envelope, { ex: Math.min(900, ttl) });
    return true;
}

type OAuthConfig = NonNullable<ReturnType<typeof gscOAuthConfig>>;

async function adoptPreviewGrant(cfg: OAuthConfig) {
    const key = migrationKey();
    if (!cfg.production || !key || await redis.exists(clientKey)) return;
    const sealed = await redis.get<string>(migrationSlot);
    if (!sealed) return;
    const record = z.object({
        clientId: z.literal(cfg.clientId), clientSecret: z.string().min(1),
        refreshToken: z.string().min(1), expiresAt: z.number(),
    }).parse(JSON.parse(unseal(sealed, key, migrationSlot)));
    const remaining = Math.min(7 * 86400, Math.floor((record.expiresAt - Date.now()) / 1000));
    if (remaining <= 0) return;
    await redis.multi()
        .set(clientKey, seal(record.clientSecret, cfg.key, clientKey))
        .set(tokenKey, seal(record.refreshToken, cfg.key, tokenKey), { ex: remaining })
        .del(migrationSlot)
        .exec();
}

async function readClientSecret(cfg: OAuthConfig) {
    if (cfg.clientSecret) return cfg.clientSecret;
    const saved = await redis.get<string>(clientKey);
    if (!saved) throw new Error("Google OAuth client secret is not configured");
    return unseal(saved, cfg.key, clientKey);
}


export async function gscRefreshSettings() {
    const cfg = gscOAuthConfig();
    if (!cfg) return null;
    await adoptPreviewGrant(cfg);
    const saved = await redis.get<string>(tokenKey);
    return saved ? { clientId: cfg.clientId, clientSecret: await readClientSecret(cfg),
        refreshToken: unseal(saved, cfg.key, tokenKey), property: GSC_PROPERTY } : null;
}

export async function exchangeGscCode(code: string, verifier: string) {
    const cfg = gscOAuthConfig();
    if (!cfg) throw new Error("Google OAuth is not configured");
    const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
        body: new URLSearchParams({
            grant_type: "authorization_code", client_id: cfg.clientId, client_secret: await readClientSecret(cfg),
            redirect_uri: GSC_CALLBACK, code, code_verifier: verifier,
        }),
    });
    if (!response.ok) throw new Error("Google denied the token exchange");
    const token = z.object({ access_token: z.string().min(1), scope: z.string(), refresh_token: z.string().min(1) }).parse(await response.json());
    if (token.scope.trim() !== GSC_SCOPE) throw new Error("Google returned an unexpected scope");
    const property = await fetch("https://www.googleapis.com/webmasters/v3/sites/" + encodeURIComponent(GSC_PROPERTY), {
        headers: { Authorization: "Bearer " + token.access_token }, cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    if (!property.ok) throw new Error("Google did not grant access to the configured property");
    const site = z.object({ siteUrl: z.literal(GSC_PROPERTY),
        permissionLevel: z.enum(["siteOwner", "siteFullUser", "siteRestrictedUser"]) }).safeParse(await property.json());
    if (!site.success) throw new Error("Google did not grant access to the configured property");
    // The External Testing grant expires after seven days.
    await redis.set(tokenKey, seal(token.refresh_token, cfg.key, tokenKey), { ex: 7 * 86400 });
}

const lastImportKey = prefix + ":last-import";

export async function getGscPreviewStatus() {
    if (!gscOAuthConfig()) return null;
    const [ttl, last] = await Promise.all([redis.ttl(tokenKey), redis.get<number>(lastImportKey)]);
    return {
        expiresAt: ttl > 0 ? new Date(Date.now() + ttl * 1000) : null,
        lastImportAt: typeof last === "number" && Number.isFinite(last) ? new Date(last) : null,
    };
}

export async function noteGscPreviewImport() {
    if (gscOAuthConfig()) await redis.set(lastImportKey, Date.now());
}
