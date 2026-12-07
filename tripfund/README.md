# TripFund — offline trip expense manager (PWA)

React + TypeScript + Tailwind + Dexie (IndexedDB) + jsPDF. No backend, no accounts, no network needed after install.

## Important: installing on Android
A PWA **cannot be installed from a file or from `npm run dev`**. Chrome only offers installation when the app is served over **HTTPS** at least once. You need a one-time deployment of the `dist/` folder; after that it works fully offline.

### Easiest: deploy `dist/` (free, ~2 minutes)
- **Netlify Drop**: open https://app.netlify.com/drop on any device, drag the `dist` folder in. You get an `https://….netlify.app` URL.
- Or **GitHub Pages / Cloudflare Pages / Vercel**: publish the contents of `dist/` (the build uses relative paths, so subfolders work).

### Install on the phone (Chrome for Android)
1. Open the HTTPS URL in Chrome **while online**. Wait a few seconds for it to finish loading (this caches the app).
2. Menu (⋮) → **Install app** (or **Add to Home screen** → Install).
3. Launch **TripFund** from the home screen: it opens full-screen. Turn on airplane mode and reopen it to confirm it works offline.

Your data lives in IndexedDB on that phone/browser profile. Clearing Chrome's site data or uninstalling can erase it — use **Settings → Save backup** regularly and keep a copy elsewhere (e.g. WhatsApp to yourself, Drive).

## Build from source
```
npm install
npm run dev      # local development
npm run build    # type-checks, then outputs dist/ (with service worker)
npm run preview  # serve dist/ locally
```

## Money rules (src/calc.ts)
- All amounts are integer paise; input is parsed from text, never via floats.
- Equal split of an amount that doesn't divide evenly: the leftover paise go 1 each to the first participants, and the app tells you so. Custom splits must sum exactly to the total or Save stays disabled.
- Balances are recomputed from contribution and expense records every time; nothing is stored as a running total.
- A would-be negative balance shows a warning and requires the "Override & save" button; overrides are logged.
- Restore imports a backup as a **new trip** (validated: integer paise, shares sum to totals), so it never overwrites existing data.

## Known limitation
PDF text uses "Rs." instead of "₹" because jsPDF's built-in fonts lack the rupee glyph. Embedding a TTF font (e.g. Noto Sans) in `src/pdf.ts` would enable ₹ in the PDF.
