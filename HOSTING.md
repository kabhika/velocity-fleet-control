# Velocity Fleet Control: hosting and connectivity plan

Status: proposal only. Nothing has been deployed or created. Every step below needs abhi's go ahead.

## Recommended shape

| Layer | Choice | Why |
|---|---|---|
| App | Next.js on Vercel (abhi's existing Pro team), functions pinned to `syd1` | Same stack as other Coralstone builds, edge cached pages, preview links for Velocity to review |
| Database | Supabase Postgres, new project in `ap-southeast-2` (Sydney) on abhi's existing Pro org | Data stays in Australia, row level security, daily backups on Pro |
| Sign in | Microsoft (Entra ID) through Supabase Auth's Azure provider, locked to Velocity's tenant | Staff use the same M365 account they already have, no new passwords |
| Source data, phase A | Excel workbook stays on SharePoint. A scheduled job reads it through Microsoft Graph every 15 minutes into Supabase | Velocity keeps working the way they do now while the app proves itself |
| Source data, phase B | The app becomes the place to log defects, services and invoices. A nightly export writes an Excel copy back to SharePoint | Removes double entry, keeps a familiar fallback file |

## How available can we make it

Plain facts first:

1. Neither Vercel Pro nor Supabase Pro comes with an uptime SLA. Vercel's 99.99% SLA and Supabase's 99.9% SLA apply only to Enterprise contracts (vercel.com/legal/sla, supabase.com/sla). So we can say "built on platforms with a strong track record" but we cannot promise a contractual uptime number to Velocity on Pro.
2. The realistic failure modes are: a Supabase regional incident, a Vercel incident, Microsoft sign in being down, the Graph sync breaking because someone renames a sheet or column, and the Supabase project being paused or out of quota.

What we put in place so a failure is small and short:

1. Health check route `/api/health` that queries the database, watched by an external uptime monitor every minute with SMS or email alerts to Coralstone.
2. Read views keep working during a database blip: the app serves the last good snapshot from the edge cache, with a banner saying "data as at HH:MM".
3. Offline snapshot in the browser (installable web app) so a manager on a bad signal still sees the last action list.
4. Sync guardrails: the Graph job validates sheet and column names before writing, logs every run, and alerts on failure instead of writing partial data.
5. Backups: Supabase daily backups (Pro), plus our own nightly export to SharePoint as an Excel file Velocity can open without us.
6. Sign in fallback: one break glass admin account with email login, stored by Velocity, in case Entra is unavailable.
7. Status: subscribe to status.vercel.com and status.supabase.com so we know before Velocity calls.

If Velocity later needs a contractual uptime figure, the path is Enterprise on one or both platforms, priced for that conversation.

## Open decisions for abhi

1. Whose accounts: run Velocity inside Coralstone's Vercel and Supabase orgs (simpler, you pass through cost) or set up accounts owned by Velocity with you as a member (cleaner handover). Guess: Coralstone owned for the pilot, transfer on sign off.
2. Cost check: a new Supabase project adds its own compute charge on top of the Pro plan. Confirm on the Supabase billing page before creating it.
3. Confirm the priority rules with Velocity (see the "How it works" page in the app).
4. Velocity's M365 admin must approve an app registration for sign in and Graph read access to the one SharePoint site.

## Rough build order after approval

1. Supabase schema for assets, services, tyres, defects, invoices, plus an `action_handled` table (who, when, note).
2. Graph sync job (Vercel cron or Supabase Edge Function) from the SharePoint workbook.
3. Swap the static JSON for Supabase queries. The rules engine in `src/lib/engine.ts` stays as is.
4. Entra sign in, roles (fleet manager, workshop, accounts).
5. Forms to log a defect, close a defect, mark an invoice paid.
6. Monitoring, backups export, pilot with Velocity.
