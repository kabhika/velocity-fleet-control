# Velocity Fleet Control (prototype)

Clickable prototype of an action centred fleet maintenance dashboard for Velocity Transport Solutions.
Built by Coralstone Services. Static data, no backend, nothing deployed.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
# or a production build
npm run build && npm start
```

Node 20 or newer.

## What is in it

- Today: the six client questions as tiles (workshop spend, tyre spend, open defects, services overdue, services due in 30 days, invoices due), top 5 actions, priority matrix. Every number clicks through.
- `/list/<view>`: drill down lists with search. Rows open the asset, defect or invoice.
- `/fleet`, `/fleet/<id>`: asset register and asset detail (what needs doing, defects, history, invoices, tyres).
- `/defects`, `/invoices` with detail pages.
- `/rules`: the draft priority rules and assumptions to confirm with Velocity.
- Tick an action to mark it handled (stored in this browser only).

## Data

- `src/data/fleet.json` is exported from the cleaned workbook: 54 assets, 133 jobs, 8 tyre events. Defects and Expenses are empty in the workbook and no job has a cost.
- `src/data/sample.ts` holds clearly labelled SAMPLE defects, invoices and five sample services so every screen has something to show. Switch it off with the Sample data toggle.
- Refresh the JSON: `python3 -I scripts/export_json.py <workbook.xlsx> src/data`

## Where the logic lives

`src/lib/engine.ts`: service due dates, priority quadrants, top 5, spend and KPIs. All rules are drafts.

UI primitives in `src/components/ui` follow shadcn conventions but were written by hand because the shadcn registry was not reachable from the build environment. They can be swapped for `npx shadcn add` versions later.

See `HOSTING.md` for the hosting and connectivity plan.
