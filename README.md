# wallrus-gallery

The scene gallery at **[wallrus.pages.dev](https://wallrus.pages.dev)** for [wallrus](https://github.com/joexk1/wallrus), the Three.js live-wallpaper engine for macOS and Linux.

Split out of the main wallrus repo (`web/`, history kept) so scenes can ship without touching the engine.

## Layout

| Path | What |
|---|---|
| `public/` | The static site (Cloudflare Pages output dir) |
| `public/scenes/<slug>.js` | Hosted scenes, the canonical copies. Run any of them with `wallrus set https://wallrus.pages.dev/scenes/<slug>.js` |
| `public/thumbs/<slug>.webp` | 800×500 screenshot covers, one per hosted scene |
| `public/scenes/catalog.json` | Gallery index, also read by `wallrus random --online` |
| `functions/`, `lib/` | Pages Functions: community submissions (KV) and the scene checker |
| `admin.mjs` | Community submission admin |

## Add a scene

1. `wallrus check scene.js`, then copy it to `public/scenes/<slug>.js`. Its `meta` (title, category, description, controls) feeds the catalog, so keep `meta.controls` a literal array.
2. Capture a screenshot with `wallrus screenshot`, crop to 16:10, scale to 800×500 and save it as `public/thumbs/<slug>.webp`.
3. Add an entry to `public/scenes/catalog.json`, or regenerate the whole catalog with `python3 build_catalog_and_thumbs.py` (it also syncs `scene-checker.js` from `../wallrus`, or from `$WALLRUS_REPO`).

## Deploy

```bash
npx wrangler pages deploy
```

The Pages project isn't git-connected, so pushing here doesn't deploy.
