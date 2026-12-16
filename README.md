# mirai-realestate — World Class Properties Kenya

Project status (2026-12-16): the production URL and deployment workflow are documented below. The local `fix/phase-1` worktree contains uncommitted changes; do not assume those changes are live until they are merged to `main` and the deploy workflow succeeds. `CONTEXT.md` is a gitignored local history; `thuraku` is the tracked project log.

Production site for **World Class Properties Kenya**: property listings, search/filter, lead capture, and an admin dashboard. Runs as a single **Cloudflare Worker** (static assets + Hono API) with **D1** (SQLite) and **KV**, live at <https://mirai-realestate.jaguar999paw.workers.dev> (admin at `/admin`). The public API returned 6 listings when checked 2026-12-16; this does not establish that the current uncommitted UI work is deployed.

## Architecture

| Concern | Service / Location |
|---|---|
| Frontend | `public/` — vanilla HTML/CSS/JS, served as Cloudflare static assets |
| API | `src/index.js` (Hono), rules in `src/listing.js` |
| Listings / leads / rate-limit counters | D1 database `mirai-realestate-db` |
| Uploaded listing images | Workers KV namespace `UPLOADS` (via `/uploads/<key>`) |
| Static property/flyer images | `public/images/properties/*.webp` (committed, served as assets) |
| Config | `wrangler.jsonc` (worker name, bindings, `run_worker_first` for `/api/*`, `/uploads/*`, `/property/*`) |
| Public brand/contact values | `public/site-config.js` (phone, email, address, social URLs, organization name) |
| Design tokens | `public/design-tokens.css` (palette, typography, spacing, shape, elevation) |
| Component styling | `public/components.css` (scoped layer); established rules remain in `public/styles.css` |

Routing: requests to `/api/*`, `/uploads/*`, `/property/*` hit the worker first; everything else is served straight from `public/`. SPA-style fallback (`not_found_handling: single-page-application`).

### UI organization

- Page structure and component markup remain in `public/index.html`, `public/property.html`, and `public/admin.html`.
- Shared visual values live in `public/design-tokens.css`; the current direction uses blue for primary actions, neutral surfaces/text, and distinct success/error colors. Edit tokens before introducing new palette values and check text/control contrast when changing them. The type stack is system-ui/Georgia; Google Fonts links were removed because the downloaded fonts were not actually used.
- Component-specific rules are scoped in `public/components.css`; major areas have `data-component` hooks (header, navigation, hero, search, listings, footer, property detail, admin shell, and others). Most established rules are still in `public/styles.css`, so component extraction is incremental, not yet complete.
- Update business identity in `public/site-config.js`, not separately in each page: organization name, phone, email, address, and social links. These values are public, not secrets. The current address is still an Austin placeholder and needs owner verification; social URLs for Instagram and LinkedIn are generic.
- Page-specific links/copy and listing content remain in the relevant HTML/API data; this is not yet a full CMS or shared-template build system.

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

- **CI** (`.github/workflows/ci.yml`): on every push/PR, `npm ci`, `npm test`, and `wrangler deploy --dry-run`. On push to `main`, a second job applies remote D1 migrations and then deploys the Worker.
- Repo secrets (configured 2026-12-14, verified by a successful deploy): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Rotate with `gh secret set`.
- Migrations are applied by the deploy job before Worker deployment. Keep migrations additive and ensure old code remains compatible during deployment. A migration failure blocks that deploy.
- **Dependabot**: version-update PRs enabled for npm and GitHub Actions; vulnerability alerts and automated security fixes are enabled on the repo.
- **Rollback**: Cloudflare dashboard → Workers → `mirai-realestate` → Deployments → roll back to the previous version.
- Repo is private; branch protection is not available on this plan — CI is the gate, review the dry-run before merging.

## Testing

```bash
npm test          # node:test + jsdom — property rendering, error UX, DOM IDs, and shared brand config
```

## Security model

- **Admin auth**: `x-admin-key` header checked against the `ADMIN_KEY` worker secret with a timing-safe compare. No secret configured → admin is completely closed. Rate limited: 10 attempts / 15 min / IP. Rotate with `npx wrangler secret put ADMIN_KEY`.
- **Admin UI never stores the key** beyond `sessionStorage`; the default/hint keys were removed.
- **Rate limiting**: `API_LIMITER` enforces 300 API requests/minute per IP. D1 hit records separately cap failed admin logins at 10 per 15 min and lead submissions at 5 per 10 min.
- **Leads are rendered with `textContent` only** in the admin UI (`public/admin.js`) — never `innerHTML`. Other templates interpolate through an `escapeHtml()` helper. Keep it that way.
- **Headers** (`public/_headers`): `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and a **Content-Security-Policy** (`default-src 'self'`; scripts limited to self + `connect.facebook.net` for the FB Page Plugin; inline scripts allowed — tighten by moving inline JS to files; `frame-src` allows Facebook and `www.google.com` for the Google Maps embed on listing pages). `X-Robots-Tag: noindex` is set **only** for `/admin*`; the public site is indexable.
- **Secrets**: `.dev.vars`, `.admin-key` are gitignored. Never commit keys. CI uses GitHub secrets.
- D1 access uses parameterized queries only.

## Caching

| Path | Cache-Control |
|---|---|
| `/images/*` | `public, max-age=31536000, immutable` (rename files when they change) |
| `/styles.css`, `/components.css`, `/design-tokens.css`, `/site-config.js`, `/app.js`, `/property.js`, `/admin.js` | `public, max-age=3600` |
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
  site-config.js   public brand/contact/social values (not secrets)
  design-tokens.css shared color, typography, spacing and shape tokens
  components.css  component-level styles, scoped by data-component
src/index.js       worker: routes, auth, rate limits, D1/KV access
src/listing.js     listing validation/normalization
migrations/        D1 schema + seeds + data migrations
test/              node:test + jsdom tests
.github/workflows/ CI: dry-run build on every push/PR, deploy on push to main
.github/dependabot.yml  weekly npm + GitHub Actions update PRs
```

See `thuraku` for the running project log and the improvement roadmap.
