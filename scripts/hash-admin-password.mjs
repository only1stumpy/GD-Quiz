import { randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";

const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (password.length < 12 || password.length > 256) {
    throw new Error("Provide a 12-256 character password on stdin.");
}
const salt = randomBytes(24);
console.log(`scrypt:${salt.toString("base64url")}:${scryptSync(password, salt, 64).toString("base64url")}`);
