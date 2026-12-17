# UmmahLight Compact — replacement website

A static HTML/CSS/JS website with a production build for Cloudflare Pages. The legacy Netlify AI function requires a separate compatible backend.

## Production deployment (Cloudflare Pages)

- Production branch: `main`.
- Framework preset: None; repository root as root directory.
- Build command: `npm run build`.
- Build output directory: `dist` (not the repository root).
- Preserve `build.mjs` and `package.json`. The build generates release metadata, cache headers and a versioned service worker.
- After deployment, compare `https://ummahlight.com/release.json` with the intended Git commit and confirm the branch is `main`. Test online and offline playback on mobile before declaring success.
- If a release regresses, use the Cloudflare Pages deployment rollback to the last verified production release.
- Never put API keys in GitHub or static assets. The legacy Netlify function is not automatically deployed by Pages.

## Before making public
- WPF TV currently links to a YouTube search, rather than displaying an unverified embedded video. Replace that link with the verified official channel URL and optionally add a verified video/playlist iframe.
- Verify all religious text and source references with qualified reviewers.
- Verify Hijri dates and prayer times with local mosque standards. Dates may differ by moon sighting.
- Add verified foundation contact details and a genuine founder photograph, if desired.
- Verify Netlify function works after deployment; local file previews cannot execute serverless functions.
