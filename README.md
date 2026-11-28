# WattWorth

WattWorth compares the estimated cost of one appliance cycle now, after sunset, and during the best remaining solar window in a simulated day.

## Run locally

Use Node.js 24 and a running Docker Desktop Linux engine. From the project folder in PowerShell:

~~~powershell
npm ci
npx supabase start
Copy-Item .env.example .env.local
~~~

Set SUPABASE_ANON_KEY in .env.local to the publishable or anon key printed by the CLI. Match SUPABASE_URL to the API URL it prints. Then run:

~~~powershell
npm run dev
~~~

Open http://localhost:3000. The Supabase CLI applies the schema migration and seed on first start. For a dedicated hosted demo project, run the migration and then seed.sql in its SQL Editor, and use its URL and publishable key instead. The anon policies permit reads only for the demo household.

## Instructor walkthrough

The menu has five pages. My Appliances opens with solar power now, the day's run order for every appliance and your saving log, then lists the appliances. Usage & Costs shows what the house is using and what one run of each appliance costs. Selling Extra Solar shows the price per unit bought and per unit sent back. Recommendations is the full run order with an explanation. Settings holds your own electricity rates and the text size.

A bar at the top of every page sets the weather and the time. The time follows the real clock in Karachi, rounded down to the latest 10-minute reading, and refreshes itself. Drag the slider to look at another time: later than now is shown as Estimated, earlier as Earlier today. Reset to now goes back.

1. Choose Washing machine. Read Best time to run, then the cost if you start now and after sunset.
2. Tap Send to family on WhatsApp, or Copy this advice instead. The message holds the advice and a link to a big-type page (/family) for the person who gets it.
3. Press Mark as running on an appliance. Its power is added to the home's use, and solar goes to the biggest running appliances first.
4. Star appliances to keep them as favourites. With more than six appliances the list is grouped by power and a search box appears.
5. Under Reading states (for testing) on an appliance page, Stale, Missing and Empty show how the page behaves when the solar feed is late. The same states open by URL, for example /cost/washing-machine?demo=stale.
6. Plan a cycle changes the cycle length or tries a later start. Each start time shows its cost.
7. Run npm test for the unit tests and npm run build for the production build.

Older links that end in ?v=after still work and show the same pages.

## What the prototype computes

Supabase stores the appliances (power and cycle length) and the household's import and export rates. Solar power and home use are generated in lib/solar.ts for five kinds of day (sunny, hazy, partly cloudy, cloudy, rainy), one reading every 10 minutes. The generated forecast for the rest of the day is the same data as the readings, so the forecast is always right. Real clouds can differ.

In lib/cost.ts, the app subtracts the home's use from solar generation to find spare solar, works out how much appliance power still comes from the grid, multiplies by cycle hours, and applies the import rate. The start-now estimate holds the latest reading constant for the cycle. The after-sunset estimate assumes grid power only.

In lib/plan.ts, the appliances are planned for the day biggest first. Each one takes the best remaining window in the forecast and its share of the spare solar, so the next, smaller appliance sees less solar in that window. If nothing better is left today, the plan is run again on tomorrow's readings, assuming the same weather. The export rate is shown separately from appliance cost.

## Hosted database recovery

The deployed app uses the hosted WattWorth Supabase project. Free projects can pause after a period of low activity. If the app reports that household data is unavailable, open the project in Supabase and check its status.

For a paused project, select Resume project and wait until it is healthy. Then select Try again in WattWorth. Resuming restores the existing database and data. A GitHub push or Vercel redeployment does not resume Supabase.

Database requests time out after 10 seconds so an unavailable service reaches the recovery screen. The retry button requests the route again using Next.js's error-boundary retry callback.

Supabase documents pausing and restoration at https://supabase.com/docs/guides/platform/free-project-pausing.

## Accounts, login and the admin page

Without any extra setup the app runs as the shared demo house, and added appliances, rates, running appliances and favourites are kept in cookies on the device.

With accounts switched on, people can sign up or log in. Their household, added appliances, rates, running appliances and favourites then follow the account to any device. An admin sees totals and every account on `/admin`, and can add, delete or reset accounts.

To switch it on, run `supabase/migrations/20261128000000_accounts.sql` once in the Supabase SQL Editor of the hosted project, then set `SUPABASE_SERVICE_ROLE_KEY` and `SESSION_SECRET` (at least 20 characters) on the server. Both are server only. Keep them out of the repository. The starter accounts are `admin` and `demo`, and their passwords are kept outside the repository.
