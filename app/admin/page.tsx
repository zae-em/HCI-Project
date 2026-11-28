import { redirect } from "next/navigation";
import { adminDb, currentSession } from "../../lib/accounts";
import type { UserRow } from "../../lib/accounts";
import { parseSaved } from "../../lib/settings";
import { adminCreateUser, adminDeleteUser, adminResetPassword } from "../actions";
import { Rise } from "../components/motion-kit";

export const dynamic = "force-dynamic";

const notes: Record<string, string> = {
  created: "Account created.", deleted: "Account deleted.", reset: "Password changed.", taken: "That username is taken.",
  invalid: "Check the username (3 to 30 characters) and a password of at least 8 characters.",
  self: "You cannot delete the account you are using.", failed: "That did not work. Try again.",
};

const when = (value: string | null) => value
  ? new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "Never";

// Admin only: who has an account, how much each household uses the app, and tools to add,
// remove or reset accounts.
export default async function Admin({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const session = await currentSession();
  if (!session || session.role !== "admin") redirect("/login");
  const { msg } = await searchParams;
  const db = adminDb();
  const [users, apps, households, states] = await Promise.all([
    db.from("app_users").select("id, username, display_name, role, household_id, created_at, last_login_at, login_count")
      .order("created_at", { ascending: false }).returns<UserRow[]>(),
    db.from("appliances").select("household_id"),
    db.from("households").select("id"),
    db.from("user_state").select("user_id, state"),
  ]);
  const list = users.data ?? [];
  const perHousehold = new Map<string, number>();
  for (const row of apps.data ?? []) perHousehold.set(row.household_id, (perHousehold.get(row.household_id) ?? 0) + 1);
  const savedCounts = new Map((states.data ?? []).map((row) => [
    row.user_id, parseSaved(row.state?.apps).length,
  ]));
  const savedTotal = [...savedCounts.values()].reduce((total, count) => total + count, 0);
  const day = Date.now() - 86_400_000, week = Date.now() - 7 * 86_400_000;
  const stats = [
    { label: "Accounts", value: list.length },
    { label: "Admins", value: list.filter((u) => u.role === "admin").length },
    { label: "Households", value: households.data?.length ?? 0 },
    { label: "Appliances", value: (apps.data?.length ?? 0) + savedTotal },
    { label: "New this week", value: list.filter((u) => Date.parse(u.created_at) >= week).length },
    { label: "Logged in last 24 hours", value: list.filter((u) => u.last_login_at && Date.parse(u.last_login_at) >= day).length },
  ];
  const field = "min-h-12 w-full rounded-xl border border-stone-600 bg-white px-3 transition focus:border-amber-600 focus:ring-2 focus:ring-amber-300";

  return (
    <>
      <title>Admin | WattWorth</title>
      <div>
        <h1 className="text-3xl font-bold">Admin</h1>
        <p>Signed in as {session.username}. Only admins can see this page.</p>
      </div>
      {msg && <p role="status" className="card font-semibold">{notes[msg] ?? "Done."}</p>}

      <Rise as="section" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-label="Totals">
        {stats.map((stat) => (
          <div key={stat.label} className="card space-y-1">
            <p className="text-sm">{stat.label}</p>
            <p className="text-3xl font-bold">{stat.value}</p>
          </div>
        ))}
      </Rise>

      <Rise as="section" order={1} className="card space-y-3" aria-labelledby="users-heading">
        <h2 id="users-heading" className="text-xl font-bold">Accounts</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left">
            <thead>
              <tr className="border-b border-stone-300">
                <th className="py-2 pr-3">Username</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Household</th>
                <th className="py-2 pr-3">Appliances</th><th className="py-2 pr-3">Logins</th><th className="py-2 pr-3">Last login</th>
                <th className="py-2 pr-3">Created</th><th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((user) => (
                <tr key={user.id} className="border-b border-stone-200 align-top">
                  <td className="py-2 pr-3 font-semibold">{user.username}{user.display_name && user.display_name !== user.username ? <span className="block text-sm font-normal">{user.display_name}</span> : null}</td>
                  <td className="py-2 pr-3">{user.role}</td>
                  <td className="py-2 pr-3">{user.household_id === "demo" ? "demo house" : user.household_id}</td>
                  <td className="py-2 pr-3">{(perHousehold.get(user.household_id) ?? 0) + (savedCounts.get(user.id) ?? 0)}</td>
                  <td className="py-2 pr-3">{user.login_count}</td>
                  <td className="py-2 pr-3">{when(user.last_login_at)}</td>
                  <td className="py-2 pr-3">{when(user.created_at)}</td>
                  <td className="py-2">
                    <details>
                      <summary className="min-h-12 cursor-pointer font-semibold underline underline-offset-4">Manage</summary>
                      <form action={adminResetPassword} className="space-y-2 py-2">
                        <input type="hidden" name="id" value={user.id} />
                        <label className="block text-sm font-semibold" htmlFor={"pw-" + user.id}>New password for {user.username}</label>
                        <input className={field} id={"pw-" + user.id} name="password" type="password" minLength={8} required autoComplete="new-password" />
                        <button className="button justify-center" type="submit">Change password</button>
                      </form>
                      {user.id !== session.uid && (
                        <form action={adminDeleteUser} className="py-2">
                          <input type="hidden" name="id" value={user.id} />
                          <button className="min-h-12 w-full rounded-2xl border border-red-800 bg-red-50 px-4 font-semibold text-red-950 hover:bg-red-100" type="submit">
                            Delete this account
                          </button>
                        </form>
                      )}
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Rise>

      <Rise as="section" order={2} className="card space-y-3" aria-labelledby="add-user-heading">
        <h2 id="add-user-heading" className="text-xl font-bold">Add an account</h2>
        <form action={adminCreateUser} className="grid gap-3 md:grid-cols-4 md:items-end">
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="new-name">Name (optional)</label>
            <input className={field} id="new-name" name="name" maxLength={60} />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="new-user">Username (required)</label>
            <input className={field} id="new-user" name="username" required minLength={3} maxLength={30} autoComplete="off" />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="new-pass">Password (at least 8)</label>
            <input className={field} id="new-pass" name="password" type="password" required minLength={8} autoComplete="new-password" />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="new-role">Role</label>
            <select className={field} id="new-role" name="role" defaultValue="member">
              <option value="member">Member</option><option value="admin">Admin</option>
            </select>
          </div>
          <button className="button justify-center md:col-span-4 md:max-w-xs" type="submit">Add account</button>
        </form>
      </Rise>
    </>
  );
}
