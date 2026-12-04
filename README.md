# hospitalbuddy-web

The HospitalBuddy app: search a procedure, then compare what hospitals charge for it
(cash price, insurer rates, list price). Next.js 16 (App Router), deployed on Cloudflare Workers
at app.hospitalbuddy.org via [@opennextjs/cloudflare](https://opennext.js.org/cloudflare). Data
comes from [hospitalbuddy-api](https://github.com/hospital-buddy/hospitalbuddy-api). The marketing
site lives separately in `hospitalbuddy/`.

## Deploy (Cloudflare)

Config: `wrangler.jsonc` (Worker, R2 cache bucket, revalidation queue) and `open-next.config.ts`.

```bash
npx wrangler login
npx wrangler r2 bucket create hospitalbuddy-web-cache   # once
npm run preview        # build and run on workerd locally, http://localhost:8787
npm run deploy         # build and deploy
```

- `API_URL` is read at runtime: set it in the Cloudflare dashboard (Worker > Settings >
  Variables and Secrets). Deploys keep dashboard variables (`--keep-vars`).
- Or connect the repo in Workers Builds: build command `npx opennextjs-cloudflare build`,
  deploy command `npx opennextjs-cloudflare deploy -- --keep-vars`.
- Cache Components (`cacheComponents`, `"use cache"`) are off: Workers can't resume Partial
  Prerendering yet ([opennextjs-cloudflare#1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318)).
  API answers are cached with `fetch` `revalidate` instead (`lib/api.ts`). Next.js 17 turns
  Cache Components on for everyone, so revisit this before upgrading.
- OpenNext doesn't fully support Windows builds; use WSL or Workers Builds for real deploys.

## Run locally

```bash
npm install
npm run dev            # http://localhost:3000
```

The app calls the API at `API_URL` (default `http://localhost:8000`, i.e. the API running
locally). To use the deployed API instead, create `.env.local` (never committed):

```bash
API_URL=https://hospitalbuddy-api.onrender.com
```

## Pages

| URL | Shows |
|---|---|
| `/` | Search box, plus the CMS shoppable services grouped by category |
| `/?q=mri back` | Procedures matching every word |
| `/procedures/CPT/72148` | Prices at each hospital, cheapest first, with lowest/median/highest |

Comparison options live in the URL so every view can be shared: `payer=Aetna`,
`care=outpatient|inpatient` (outpatient includes rows hospitals mark "both" or don't label),
`sort=cash|negotiated|gross|payer` (the price compared), and with a location
`within=10|25|50` and `order=price|distance|value`.

## Location and next steps

- "Your location" takes a Georgia ZIP code or the browser's location. A Server Action
  (`app/actions.ts`) stores it in an httpOnly cookie (`hb_near`, 30 days), rounded to about
  1 km, so it never appears in shared links. The API turns ZIPs into points and measures
  distances in SQL (`lib/location.ts` has the cookie format).
- With a location: miles on each hospital, "Best value" / "Nearest" sorting, a radius filter,
  and a distance map (`components/DistanceMap.tsx`, plain SVG, no map service).
- Each hospital links to Google Maps for directions and its phone, hours and website (no API
  key; the pipeline's Google place IDs make the links exact). "Before you book" explains Good
  Faith Estimates and checking with your insurer: hospitals offer no public booking API.

## How it fetches data

- `lib/api.ts` is the only place that talks to the API. Server Components call it, so requests go
  from the Next.js server to the API, never from the browser: `API_URL` is not exposed and the
  API needs no CORS entry for this app.
- Answers are cached for hours (`fetch` with `next: { revalidate }`); prices change monthly.
- Pages read the URL inside `<Suspense>`, so the page frame shows at once and prices stream in.
  Render's free plan sleeps when idle, so the first request can take ~50 s ("Loading prices…").
- Prices are compared by the API in SQL; this app only displays them.

## Checks

```bash
npx tsc --noEmit && npx eslint && npx next build
```
