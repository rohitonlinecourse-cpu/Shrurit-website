# SHRURIT
## Run
Install Node 22, then `npm install`, `npm run dev`. Production build: `npm run build`.
## Deploy free on GitHub Pages
1. Push this folder's contents to a public repository on the `main` branch (include `.github`).
2. Settings → Pages → Source: GitHub Actions.
3. Re-run the "Deploy" workflow if the first run happened before step 2.
## Before launch
- Replace USERNAME/REPO in `public/robots.txt` and `public/sitemap.xml`.
- Set `CONTACT_EMAIL` in `src/main.tsx`.
- Test all 25 tools on desktop and phone.
- Robots.txt only takes effect at a domain root (custom domain or user site).
## Limits
Tool logic passed a browser smoke test; the Vite build and visual layout are unverified. Hash URLs mean search engines see one page. Hindi covers the main interface only.
