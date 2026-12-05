# ClipFetch 2.0 — Cloudflare Workers

## Deploy
1. Install Node.js on a computer.
2. Extract this ZIP and open a terminal in the `clipfetch_v2` folder.
3. Run `npm install`.
4. Run `npx wrangler login` and authorize your Cloudflare account.
5. Run `npm run dev` to test locally.
6. Run `npm run deploy` to publish to your workers.dev address.

## Included
- Responsive mobile-first UI
- Facebook, YouTube, TikTok and X link recognition
- Cloudflare Worker API endpoint `/api/analyze`
- Direct public media URL recognition for MP4, WebM, MOV, M4V, OGG
- Original-quality direct-file download request
- PWA manifest and basic offline app-shell cache
- Dark/light theme

## Important limitations
Social links are recognized, but this project does not scrape, bypass DRM, evade sign-in, or circumvent platform download restrictions. Social-platform media downloads require an official or licensed provider and must be enabled only for that provider's permitted use cases. The app does not fabricate 144p–4K choices: it currently offers original source quality for direct media URLs only.

## Production notes
For each social provider, add a server-side adapter only after confirming its API/license permits the intended download. Keep credentials in Cloudflare Worker secrets, never in browser JavaScript. Add rate limiting and provider-specific validation before public launch.
