import Link from "next/link";
import { redirect } from "next/navigation";
import { accountsConfigured, currentSession } from "../../lib/accounts";
import { login } from "../actions";
import { Rise } from "../components/motion-kit";

export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  bad: "Wrong username or password.",
  off: "Accounts are not set up on this server yet. You can keep using the demo house without logging in.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentSession()) redirect("/");
  const { error } = await searchParams;
  const on = accountsConfigured();
  const field = "min-h-12 w-full rounded-xl border border-stone-600 bg-white px-3 transition focus:border-amber-600 focus:ring-2 focus:ring-amber-300";
  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <title>Log in | WattWorth</title>
      <h1 className="text-3xl font-bold">Log in</h1>
      <Rise as="section" className="card space-y-4" aria-labelledby="login-heading">
        <h2 id="login-heading" className="sr-only">Log in form</h2>
        {error && <p role="alert" className="font-semibold text-red-900">{messages[error] ?? "Could not log in."}</p>}
        {!on && !error && <p role="status">{messages.off}</p>}
        <form action={login} className="space-y-4">
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="login-user">Username</label>
            <input className={field} id="login-user" name="username" autoComplete="username" required disabled={!on} />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="login-pass">Password</label>
            <input className={field} id="login-pass" name="password" type="password" autoComplete="current-password" required disabled={!on} />
          </div>
          <button className="button justify-center" type="submit" disabled={!on}>Log in</button>
        </form>
        <p>No account? <Link className="font-semibold underline underline-offset-4" href="/signup">Create one</Link>. Or <Link className="font-semibold underline underline-offset-4" href="/">keep using the demo house</Link>.</p>
      </Rise>
    </div>
  );
}
