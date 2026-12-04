# hospitalbuddy-web

The HospitalBuddy app: search a procedure, then compare what Atlanta hospitals charge for it
(cash price, insurer rates, list price). Next.js 16 (App Router, Cache Components), deployed on
Vercel. Data comes from [hospitalbuddy-api](https://github.com/hospital-buddy/hospitalbuddy-api).
The marketing site lives separately in `hospitalbuddy/`.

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
- Answers are cached for hours (`"use cache"` + `cacheLife("hours")`); prices change monthly.
- Pages read the URL inside `<Suspense>`, so the page frame shows at once and prices stream in.
  Render's free plan sleeps when idle, so the first request can take ~50 s ("Loading prices…").
- Prices are compared by the API in SQL; this app only displays them.

## Checks

```bash
npx tsc --noEmit && npx eslint && npx next build
```
