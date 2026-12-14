# mirai-realestate — World Class Properties Kenya

Production site for **World Class Properties Kenya**: property listings, search/filter, lead capture, and an admin dashboard. Runs as a single **Cloudflare Worker** (static assets + Hono API) with **D1** (SQLite) and **KV**, live at <https://mirai-realestate.jaguar999paw.workers.dev> (admin at `/admin`).

## Architecture

| Concern | Service / Location |
|---|---|
| Frontend | `public/` — vanilla HTML/CSS/JS, served as Cloudflare static assets |
| API | `src/index.js` (Hono), rules in `src/listing.js` |
| Listings / leads / rate-limit counters | D1 database `mirai-realestate-db` |
| Uploaded listing images | Workers KV namespace `UPLOADS` (via `/uploads/<key>`) |
| Static property/flyer images | `public/images/properties/*.webp` (committed, served as assets) |
| Config | `wrangler.jsonc` (worker name, bindings, `run_worker_first` for `/api/*`, `/uploads/*`, `/property/*`) |

Routing: requests to `/api/*`, `/uploads/*`, `/property/*` hit the worker first; everything else is served straight from `public/`. SPA-style fallback (`not_found_handling: single-page-application`).

## Local development

```bash
npm ci
npm run db:migrate:local     # applies migrations to a local D1 in .wrangler/
npm run dev                  # http://localhost:8787
```

Admin login locally: create `.dev.vars` (gitignored) with `ADMIN_KEY=some-long-random-string`. Without it, admin endpoints fail closed (deny), by design.

Useful commands:

```bash
npm run deploy:dry-run       # build check without deploying
npm run db:migrate:remote    # apply migrations to the production D1
npm run deploy               # publish to Cloudflare (CI does this automatically on push to main)
```

## Deploy & CI

- **CI** (`.github/workflows/ci.yml`): on every push/PR, `npm ci` + `wrangler deploy --dry-run`. On push to `main`, a second job **auto-deploys to production** with `wrangler deploy`.
- Repo secrets required (already configured 2026-12-14): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Rotate with `gh secret set`.
- **Migrations are NOT applied by CI.** After merging a change with a new migration in `migrations/`, run once, locally:
  ```bash
  export CLOUDFLARE_ACCOUNT_ID=<account-id>
  CLOUDFLARE_API_TOKEN=<token> npm run db:migrate:remote
  ```
- Rollback: Cloudflare dashboard → Workers → `mirai-realestate` → Deployments → roll back to the previous version.

## Security model

- **Admin auth**: `x-admin-key` header checked against the `ADMIN_KEY` worker secret with a timing-safe compare. No secret configured → admin is completely closed. Rate limited: 10 attempts / 15 min / IP. Rotate with `npx wrangler secret put ADMIN_KEY`.
- **Admin UI never stores the key** beyond `sessionStorage`; the default/hint keys were removed.
- **Rate limiting**: 100 requests / 15 min per IP globally (counters in D1), 5 lead submissions / 10 min.
- **Leads are rendered with `textContent` only** in the admin UI (`public/admin.js`) — never `innerHTML`. Other templates interpolate through an `escapeHtml()` helper. Keep it that way.
- **Headers** (`public/_headers`): `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and a **Content-Security-Policy** (`default-src 'self'`; scripts limited to self + `connect.facebook.net` for the FB Page Plugin; inline scripts allowed — tighten by moving inline JS to files). `X-Robots-Tag: noindex` is set **only** for `/admin*`; the public site is indexable.
- **Secrets**: `.dev.vars`, `.admin-key` are gitignored. Never commit keys. CI uses GitHub secrets.
- D1 access uses parameterized queries only.

## Caching

| Path | Cache-Control |
|---|---|
| `/images/*` | `public, max-age=31536000, immutable` (rename files when they change) |
| `/styles.css`, `/app.js`, `/property.js`, `/admin.js` | `public, max-age=3600` |
| Everything else | Cloudflare default (ETag, `max-age=0, must-revalidate`) |

## Images

Flyer images live in `public/images/properties/` as WebP (converted from the original PNGs with `ffmpeg -c:v libwebp -quality 80`; ~7 MB → ~0.9 MB total). The D1 `images` arrays reference `/images/properties/propertyN.webp` (see `migrations/0004_local_images.sql`). To add/replace flyers: drop in a WebP, reference it from the admin UI (it goes to KV) or from a migration (static flyers), and bump the filename if it was previously `immutable`-cached.

## Data & backups

- D1 holds all listings + leads. Snapshot before risky schema changes:
  ```bash
  npx wrangler d1 execute mirai-realestate-db --remote --json \
    --command "SELECT * FROM properties" > backup.json
  ```
  (Image-URL snapshot taken 2026-12-14 at `/tmp/opencode/d1-images-before-0004.json` on the agent machine; D1 also has point-in-time recovery.)
- D1 migrations are append-only in `migrations/` (0001 init → 0004 webp images).

## Repo layout

```
public/            static frontend (index/property/admin HTML+JS+CSS, images/)
src/index.js       worker: routes, auth, rate limits, D1/KV access
src/listing.js     listing validation/normalization
migrations/        D1 schema + seeds + data migrations
.github/workflows/ CI: dry-run build on every push/PR, deploy on push to main
```

See `thuraku` for the running project log and the improvement roadmap.
