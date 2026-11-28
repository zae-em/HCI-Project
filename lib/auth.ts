import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

// Password hashing (scrypt) and signed session tokens. Only node:crypto, no extra packages.

const scrypt = (password: string, salt: Buffer, length: number) =>
  new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, length, (error, key) => (error ? reject(error) : resolve(key)));
  });

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return "scrypt$" + salt.toString("base64url") + "$" + key.toString("base64url");
}

export async function verifyPassword(password: string, stored: string) {
  const [kind, saltText, keyText] = stored.split("$");
  if (kind !== "scrypt" || !saltText || !keyText) return false;
  const expected = Buffer.from(keyText, "base64url");
  const actual = await scrypt(password, Buffer.from(saltText, "base64url"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export type Role = "admin" | "member";
export type Session = { uid: string; username: string; role: Role; household: string; exp: number };

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

export function signSession(session: Session, secret: string) {
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return body + "." + sign(body, secret);
}

// Returns the session only if the signature matches and it has not expired.
export function readSession(token: string | undefined, secret: string, now = Date.now()): Session | null {
  if (!token || !secret) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const session = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Session;
    const ok = typeof session.uid === "string" && typeof session.username === "string"
      && (session.role === "admin" || session.role === "member") && typeof session.household === "string"
      && typeof session.exp === "number" && session.exp > now;
    return ok ? session : null;
  } catch {
    return null;
  }
}

export const usernamePattern = /^[a-z0-9_.-]{3,30}$/;

export function checkNewAccount(username: string, password: string) {
  const problems: string[] = [];
  if (!usernamePattern.test(username)) problems.push("Username: 3 to 30 characters, lower case letters, numbers, dot, dash or underscore.");
  if (password.length < 8) problems.push("Password: at least 8 characters.");
  if (password.length > 100) problems.push("Password: at most 100 characters.");
  return problems;
}
