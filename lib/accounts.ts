import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { readSession } from "./auth";
import type { Role, Session } from "./auth";

// Server-side only. Accounts live in the Supabase tables app_users and user_state, which the public
// (anon) key cannot read. They are reached with the service-role key, which never reaches the browser.
export const sessionCookie = "ww_session";

export function accountsConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    && process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 20);
}

export function adminDb() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Accounts are not set up on this server.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, {
        ...init, cache: "no-store",
        signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000),
      }),
    },
  });
}

export type UserRow = {
  id: string; username: string; display_name: string | null; role: Role; household_id: string;
  created_at: string; last_login_at: string | null; login_count: number;
};

// The signed-in user, or null. The role and household come from the database each time, so
// removing a user or changing their role takes effect at once, not when the token runs out.
export const currentSession = cache(async (): Promise<Session | null> => {
  if (!accountsConfigured()) return null;
  const token = (await cookies()).get(sessionCookie)?.value;
  const session = readSession(token, process.env.SESSION_SECRET ?? "");
  if (!session) return null;
  try {
    const { data } = await adminDb().from("app_users").select("id, username, role, household_id")
      .eq("id", session.uid).maybeSingle();
    return data ? { ...session, username: data.username, role: data.role, household: data.household_id } : null;
  } catch {
    return null;
  }
});

export type SettingKey = "apps" | "rates" | "run" | "fav";
export type UserState = Partial<Record<SettingKey, string>>;

export async function getUserState(uid: string): Promise<UserState> {
  try {
    const { data } = await adminDb().from("user_state").select("state").eq("user_id", uid).maybeSingle();
    return (data?.state ?? {}) as UserState;
  } catch {
    return {};
  }
}

export async function setUserState(uid: string, key: SettingKey, value: string | null) {
  const db = adminDb();
  const state = await getUserState(uid);
  if (value === null || value === "") delete state[key]; else state[key] = value;
  const { error } = await db.from("user_state").upsert({ user_id: uid, state, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

// A new household for a new account: the default rates and a copy of the demo appliances.
export async function createHousehold(name: string) {
  const db = adminDb();
  const id = "u" + crypto.randomUUID().replaceAll("-", "").slice(0, 12);
  const created = await db.from("households").insert({ id, name, demo_at: new Date().toISOString() });
  if (created.error) throw new Error(created.error.message);
  const demoTariff = await db.from("tariffs").select("import_rate, export_rate").eq("household_id", "demo").single();
  await db.from("tariffs").insert({
    household_id: id, import_rate: demoTariff.data?.import_rate ?? 52, export_rate: demoTariff.data?.export_rate ?? 11,
  });
  const demoAppliances = await db.from("appliances").select("id, name, power_kw, minutes").eq("household_id", "demo");
  if (demoAppliances.data?.length) {
    await db.from("appliances").insert(demoAppliances.data.map((row) => ({ ...row, household_id: id })));
  }
  return id;
}
