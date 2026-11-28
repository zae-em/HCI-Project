"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminDb, accountsConfigured, createHousehold, currentSession, sessionCookie, setUserState } from "../lib/accounts";
import type { SettingKey } from "../lib/accounts";
import { checkNewAccount, hashPassword, signSession, verifyPassword } from "../lib/auth";
import type { Role } from "../lib/auth";
import { cookieNames } from "../lib/settings";

const weekMs = 7 * 24 * 3_600_000;
const cookieFor: Record<SettingKey, string> = {
  apps: cookieNames.apps, rates: cookieNames.rates, run: cookieNames.run, fav: cookieNames.fav,
};

// Saves one of the household's settings. Signed in: in the database, so it follows the account to
// any device. Not signed in: in a cookie on this device, as before.
export async function saveSetting(key: SettingKey, value: string | null) {
  if (!(key in cookieFor)) return;
  if (typeof value === "string" && value.length > 4000) return;
  const session = await currentSession();
  if (session) return setUserState(session.uid, key, value);
  const jar = await cookies();
  if (value === null || value === "") jar.delete(cookieFor[key]);
  else jar.set(cookieFor[key], encodeURIComponent(value), { path: "/", maxAge: 31_536_000, sameSite: "lax" });
}

async function startSession(user: { id: string; username: string; role: Role; household_id: string }) {
  const token = signSession({
    uid: user.id, username: user.username, role: user.role, household: user.household_id, exp: Date.now() + weekMs,
  }, process.env.SESSION_SECRET ?? "");
  (await cookies()).set(sessionCookie, token, {
    path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: weekMs / 1000,
  });
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function login(form: FormData) {
  if (!accountsConfigured()) redirect("/login?error=off");
  const username = text(form, "username").toLowerCase();
  const password = String(form.get("password") ?? "");
  const db = adminDb();
  const { data } = await db.from("app_users").select("id, username, password_hash, role, household_id, login_count")
    .eq("username", username).maybeSingle();
  // The same message for a wrong name and a wrong password, so the form does not reveal which exists.
  if (!data || !(await verifyPassword(password, data.password_hash))) redirect("/login?error=bad");
  await db.from("app_users").update({ last_login_at: new Date().toISOString(), login_count: (data.login_count ?? 0) + 1 }).eq("id", data.id);
  await startSession(data);
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(sessionCookie);
  redirect("/");
}

async function createAccount(username: string, password: string, role: Role, displayName: string) {
  const db = adminDb();
  const exists = await db.from("app_users").select("id").eq("username", username).maybeSingle();
  if (exists.data) return { error: "taken" as const };
  const household = await createHousehold(displayName || username);
  const { data, error } = await db.from("app_users").insert({
    username, display_name: displayName || username, password_hash: await hashPassword(password), role, household_id: household,
  }).select("id, username, role, household_id").single();
  if (error || !data) return { error: "failed" as const };
  return { user: data };
}

export async function signup(form: FormData) {
  if (!accountsConfigured()) redirect("/signup?error=off");
  const username = text(form, "username").toLowerCase();
  const password = String(form.get("password") ?? "");
  const problems = checkNewAccount(username, password);
  if (problems.length) redirect("/signup?error=invalid");
  const result = await createAccount(username, password, "member", text(form, "name").slice(0, 60));
  if ("error" in result) redirect("/signup?error=" + result.error);
  await startSession(result.user);
  redirect("/");
}

async function requireAdmin() {
  const session = await currentSession();
  if (!session || session.role !== "admin") redirect("/login");
  return session;
}

export async function adminCreateUser(form: FormData) {
  await requireAdmin();
  const username = text(form, "username").toLowerCase();
  const password = String(form.get("password") ?? "");
  const role: Role = form.get("role") === "admin" ? "admin" : "member";
  if (checkNewAccount(username, password).length) redirect("/admin?msg=invalid");
  const result = await createAccount(username, password, role, text(form, "name").slice(0, 60));
  redirect("/admin?msg=" + ("error" in result ? result.error : "created"));
}

export async function adminDeleteUser(form: FormData) {
  const me = await requireAdmin();
  const id = text(form, "id");
  if (id === me.uid) redirect("/admin?msg=self");
  const db = adminDb();
  const { data } = await db.from("app_users").select("household_id").eq("id", id).maybeSingle();
  await db.from("user_state").delete().eq("user_id", id);
  await db.from("app_users").delete().eq("id", id);
  // A household made for that account goes too. The shared demo household is never deleted.
  if (data && data.household_id !== "demo") await db.from("households").delete().eq("id", data.household_id);
  redirect("/admin?msg=deleted");
}

export async function adminResetPassword(form: FormData) {
  await requireAdmin();
  const id = text(form, "id");
  const password = String(form.get("password") ?? "");
  if (password.length < 8 || password.length > 100) redirect("/admin?msg=invalid");
  await adminDb().from("app_users").update({ password_hash: await hashPassword(password) }).eq("id", id);
  redirect("/admin?msg=reset");
}
