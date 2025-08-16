# SIP Returns — Static Website

A single-page SIP calculator you can host anywhere (GitHub Pages, Netlify, Vercel static, your server). No build tools needed.

## Files
- `index.html` — page
- `styles.css` — basic styling
- `app.js` — SIP math, XIRR, simple canvas chart
- (No external libraries or bundlers)

## Run locally
Double-click `index.html` to open in your browser.

## Deploy options
- **GitHub Pages**: new repo → upload these 3 files → Settings → Pages → Deploy from main → root → Save.
- **Vercel (static)**: vercel.com/new → import repo → Framework preset: “Other” (or “Static”) → Output folder: `/`.
- **Any static host**: just upload the 3 files.

## Notes
- Monthly rate is derived from annual nominal % with monthly compounding.
- XIRR needs a start date to compute; otherwise it shows “—”.
- For education only.
