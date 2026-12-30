# Reclaim

Your local scrap shop, now on your phone.

Reclaim digitalises existing local scrap shops instead of replacing them.
Two ways to sell scrap:

1. **Call nearest shop** — for everyday scrap (paper, iron, plastic, small
   metal). The nearest verified shop comes home, weighs it, pays, and the
   bill is verified online.
2. **Post a photo, shops bid** — only for high-value items like an old AC,
   fridge, washing machine, vehicle, or bulk metal 100kg+.

## Design

Swiss International Typographic Style: 12-column grid (8 tablet, 4 mobile),
formal modular type scale, visual hierarchy, exactly one accent colour
(Swiss red `#e2001a`, everything else black/white/grey), TerraShield-style
top menu (Home / Map / Bid / Call), WebGL hero (raw WebGL wireframe scrap
geometry + red arch, parallax, static fallback), staggered reveal,
scroll-linked motion, micro-interactions, reduced-motion support.

## Pages

- **Home** — explains everything: hero, what, how it works, two ways,
  map section (OpenStreetMap embed, Madhavaram, North Chennai), bidding,
  trust, daily rate card, for shops, FAQ, footer.
- **Map** — large map + nearby registered shops.
- **Bid** — high-value photo posting form + live bids board.
- **Call** — nearest shops with call/book pickup, bookings and bills,
  shop registration form.

## Data

Prototype data (shops, listings, bids, bookings) is stored in the browser's
`localStorage`. It starts honestly empty: no fake shops, rates or listings.
Production needs a real backend, shop verification, OTP, payments and
authorised e-waste routing.

## Run locally

```sh
npm start
# open http://localhost:3000
```

Or any static server, e.g. `python3 -m http.server 3000`.

## Deploy to Vercel

Option A — Vercel dashboard:

1. Push this folder to a GitHub repo.
2. Go to https://vercel.com/new and import the repo.
3. Framework preset: **Other**. Build command: none. Output directory: `.`
4. Click **Deploy**.

Option B — Vercel CLI:

```sh
npm i -g vercel
cd reclaim-vercel
vercel        # preview deploy, follow prompts
vercel --prod # production deploy
```

`vercel.json` already handles SPA rewrites and basic security headers.
No environment variables are needed for this static prototype.
