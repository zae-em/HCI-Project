import Link from "next/link";
import { redirect } from "next/navigation";
import { accountsConfigured, currentSession } from "../../lib/accounts";
import { signup } from "../actions";
import { Rise } from "../components/motion-kit";

export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  invalid: "Check the username (3 to 30 letters, numbers, dot, dash or underscore, lower case) and the password (at least 8 characters).",
  taken: "That username is already taken. Pick another.",
  failed: "Could not create the account. Try again in a moment.",
  off: "Accounts are not set up on this server yet.",
};

export default async function Signup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentSession()) redirect("/");
  const { error } = await searchParams;
  const on = accountsConfigured();
  const field = "min-h-12 w-full rounded-xl border border-stone-600 bg-white px-3 transition focus:border-amber-600 focus:ring-2 focus:ring-amber-300";
  return (
    <div className="mx-auto w-full max-w-md space-y-5">
      <title>Create an account | WattWorth</title>
      <h1 className="text-3xl font-bold">Create an account</h1>
      <Rise as="section" className="card space-y-4" aria-labelledby="signup-heading">
        <h2 id="signup-heading" className="sr-only">Sign up form</h2>
        <p>Your account gets its own household with the standard appliances. Your added appliances, rates and favourites follow you to any device.</p>
        {error && <p role="alert" className="font-semibold text-red-900">{messages[error] ?? "Could not create the account."}</p>}
        {!on && !error && <p role="status">{messages.off}</p>}
        <form action={signup} className="space-y-4">
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="su-name">Your name (optional)</label>
            <input className={field} id="su-name" name="name" autoComplete="name" maxLength={60} disabled={!on} />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="su-user">Username (required)</label>
            <input className={field} id="su-user" name="username" autoComplete="username" required minLength={3} maxLength={30} disabled={!on} />
          </div>
          <div className="space-y-1">
            <label className="block font-semibold" htmlFor="su-pass">Password (required, at least 8 characters)</label>
            <input className={field} id="su-pass" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={100} disabled={!on} />
          </div>
          <button className="button justify-center" type="submit" disabled={!on}>Create account</button>
        </form>
        <p>Already have one? <Link className="font-semibold underline underline-offset-4" href="/login">Log in</Link>.</p>
      </Rise>
    </div>
  );
}
