<p align="center">
  <img src="docs/images/brand/logo.png" alt="Usta Çağır logo" width="260">
</p>

<h3 align="center">On-demand roadside repair and towing for trucks and fleets in Türkiye</h3>

<p align="center">
  <a href="https://call-usta-backoffice.callusta.workers.dev"><strong>Open the web app</strong></a>
  · <a href="#mobile-app">Mobile app</a>
  · <a href="#getting-started">Getting started</a>
  · <a href="docs/README.md">Documentation</a>
</p>

![Usta Çağır landing page](docs/images/web/01-landing.png)

## The goal

When a truck breaks down, the driver has to find someone who can fix it, often without knowing the price. The company paying for the repair usually finds out afterwards.

**Usta Çağır** ("Call a Mechanic") connects the driver with a mechanic or tow company, and keeps the fleet manager in control of the cost. The driver asks for help, a provider gives a price including VAT, and **no fleet job moves forward without the fleet's approval**.

The pilot area is the Tuzla – Gebze – Dilovası – İzmit corridor.

## Two products, one platform

| | Mobile app | Web app |
|---|---|---|
| **Used** | On the road | At the desk |
| **For** | Drivers, mechanics, tow companies | Fleet managers, support, admins, plus overviews for drivers, mechanics and tow companies |
| **Goal** | Get a stopped truck moving again | Approve costs, manage vehicles and see where the money goes |
| **Code** | [`callusta-app/`](callusta-app) | [`callusta-backoffice/`](callusta-backoffice) |

Both use the same Supabase database, where row-level security decides what each account can see.

### How a fleet job works

1. The driver reports the problem from the mobile app.
2. A nearby mechanic or tow company responds with a price range.
3. The fleet manager approves the range **before** anyone sets off.
4. The mechanic inspects the truck and gives a firm price, which the fleet approves too.
5. The repair is done, and the approvals stay on record.

## Web app

**Live:** https://call-usta-backoffice.callusta.workers.dev

| Account | What they can do on the web |
|---|---|
| Fleet manager | Manage trucks and depots, assign drivers, approve or decline prices, see spending |
| Driver, mechanic, tow company | See an overview of their own jobs and account |
| Support | Review fleet applications |
| Admin | Review applications, manage users and roles |

| Fleet dashboard | Application review |
|---|---|
| ![Fleet dashboard](docs/images/web/08-fleet-dashboard.png) | ![Application review](docs/images/web/06-admin-application-review.png) |
| **Job approvals (demo data)** | **Live map (demo data)** |
| ![Job approvals](docs/images/web/13-demo-job-approvals.png) | ![Live map](docs/images/web/12-demo-live-map.png) |

All names, companies and plates in these images are made up. The live map currently works with demo data only; real truck locations are not connected yet.

## Mobile app

The Expo / React Native app is where drivers ask for help and providers take jobs: request a repair or tow, compare the price, follow the mechanic, chat and get a receipt.

<!-- TODO: add the download link and screenshots. Put images in docs/images/app/ -->
_Download link and screenshots: coming soon._

## Project structure

```text
CALL_USTA/
├── callusta-app/          Mobile app (Expo, React Native)
├── callusta-backoffice/   Web app (Next.js) and the shared database
│   ├── src/               Pages, server actions and data access
│   └── supabase/          Migrations and database tests
├── docs/                  Product, architecture, design and operations
└── .github/workflows/     CI, migrations, backups and keep-alive
```

## Getting started

You need Node.js 22 or newer.

**Web app**

```bash
cd callusta-backoffice
npm install
npm run dev
```

Open http://localhost:3000/login. Without Supabase settings it runs in demo mode; sign in with `marmara@demo.callusta` / `demo1234`.

**Mobile app**

```bash
cd callusta-app
npm install
npx expo start
```

Settings, tests and deployment are covered in the [web README](callusta-backoffice/README.md) and the [mobile README](callusta-app/README.md).

## Technology

| Area | Tools |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS, MapLibre |
| Mobile | Expo 58, React Native, TypeScript |
| Database and sign-in | Supabase (Postgres, Auth, row-level security) |
| Hosting | Cloudflare Workers |
| Checks | GitHub Actions: lint, types, tests, builds, database tests, secret scanning |
