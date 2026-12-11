import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";

const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (password.length < 12 || password.length > 256) {
    throw new Error("Provide a 12-256 character password on stdin.");
}
const salt = randomBytes(24);
const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
console.log(`scrypt-v2:${salt.toString("base64url")}:${hash.toString("base64url")}`);
