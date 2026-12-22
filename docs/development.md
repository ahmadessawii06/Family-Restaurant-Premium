# التشغيل والنشر: التفاصيل التقنية

Technical notes for running, testing and deploying the full project. The overview is in the [README](../README.md).

## Local development

Use Node.js 22.12 or later and npm. The root npm workspace installs both the frontend and backend from the root lockfile.

Install the exact locked dependencies from the repository root:

```bash
npm ci
```

Create local environment files only when they do not already exist. In PowerShell:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path server/.env)) { Copy-Item server/.env.example server/.env }
```

Fill in backend configuration privately. The database placeholder is intentionally unusable: supply the existing authorized connection string that satisfies the backend's database validation. Keep existing database settings and VAPID keys. Never put backend credentials in frontend variables or browser bundles.

```bash
npm run dev
```

This runs Vite and Express together. The customer app is available at http://localhost:5173 and the admin dashboard at http://localhost:5173/admin. Vite proxies API and uploaded-image requests to Express.

| Command | Purpose |
| --- | --- |
| `npm run dev:client` | Run the Vite development server. |
| `npm run dev:server` | Run Express with Node watch mode. |
| `npm run build` | Build the frontend into `dist/`. |
| `npm run preview` | Preview the built frontend; this does not start or proxy the API. |
| `npm run start:server` | Start Express using the private backend environment. |
| `npm run test:production` | Build and run the full browser suite against isolated HTTPS production-mode hosting. |

Database seed, migration, admin-creation, and VAPID-generation scripts are maintenance tools, not installation steps for an existing restaurant. Do not run them against an existing database without a separate, explicit maintenance decision.

## Environment variable names

The table lists names and roles only. Safe defaults and blank placeholders are in the two `.env.example` files. Actual credentials belong in ignored local files or private hosting settings.

| Scope | Names | Purpose |
| --- | --- | --- |
| Backend, required | `MONGODB_URI`, `CLIENT_ORIGIN` | Authorized database connection and allowed frontend origin(s). |
| Backend runtime | `PORT`, `NODE_ENV`, `TRUST_PROXY`, `SERVE_FRONTEND` | Listener, runtime mode, reverse-proxy configuration, and optional same-origin frontend hosting. |
| Backend development | `DEV_CLIENT_PORTS`, `DEV_ALLOW_LAN`, `DEV_CLIENT_ORIGINS` | Development-only origin handling. |
| Backend Web Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Existing Web Push credentials and contact subject. |
| Backend image storage | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Required for production uploads; local fallback is development-only. |
| Frontend build | `VITE_API_BASE_URL` | Public API base URL; exposed in the browser bundle. |
| Vite development | `API_PROXY_TARGET` | Backend target used by the development proxy. |

## Tests and verification

```bash
npm test
npm run test:server
npm run test:ui
npm run build
```

The first command runs frontend unit tests and backend integration tests. The server-only command is an optional narrower run. Integration and browser tests create isolated MongoMemoryServer instances and do not use the production database. The first test run may download a MongoDB test binary into the ignored `.cache/` directory.

Browser tests use Playwright with an installed Google Chrome browser. The UI test runner starts its own local API, test database, and Vite server. Reports, screenshots, downloaded binaries, and build outputs remain outside Git.

## Render deployment preparation

The recommended production setup is one Node web service serving the Vite build, API, and uploads from the same origin. Set `SERVE_FRONTEND` to enable frontend hosting; the default remains API-only for local development and existing API deployments. The build directory is resolved from the module location, independently of npm's workspace working directory.

See [the exact Render configuration and authentication verification steps](render-authentication.md). Use the repository root: a backend validator imports a shared phone-validation utility from root `src/`. The root lockfile also covers both npm workspaces. Build dependencies must be installed even when the runtime environment is production.

Admin requests always target the page's own `/api` routes, use HttpOnly same-origin session cookies, and retain CSRF validation. Login verifies `/api/admin/me` before setting authenticated UI state. Unified builds force the public API base to the same origin, even if a stale separate-backend build setting remains. Sessions and CSRF tokens are not stored in localStorage.

See [durable image uploads and synchronization](image-uploads.md). Production uploads use Cloudinary and persist versioned URLs and public IDs. Missing or failing provider settings produce an error instead of ephemeral local uploads. Development without Cloudinary retains `public/uploads` relative to the API process working directory. Source code and `.gitkeep` files do not contain previously uploaded media.

Production browser tests require Chrome and OpenSSL (`OPENSSL_BIN` can select its executable). They generate and remove a disposable local TLS certificate, use a fresh MongoMemoryServer, and run the compiled app without Vite's development proxy. Only that test browser accepts the local self-signed certificate. No production database or credentials are used. These changes do not create services, change Atlas, or deploy the application.

## GitHub Pages

`.github/workflows/pages.yml` publishes the static site on every push to `main`. The repository's Pages source must be set to **GitHub Actions**.

The build sets `BASE_PATH=/family-restaurant-premium/` so links, images and routes work under the repository's sub-path, and `VITE_DATA_SOURCE=static`, so orders placed there are demo orders. Leave `BASE_PATH` unset when the site is served from the root of a domain.

## Security and local data

Commit source, tests, package files and lockfiles, safe environment examples, the restaurant logo, static menu images, and PWA icons. Keep actual environment files, private keys and certificates, credentials, dependencies, build output, provider metadata, reports, caches, logs, temporary files, database exports, and runtime image uploads outside Git.

The `.gitkeep` files preserve empty upload directories. Ignoring uploads does not disable the existing upload feature. Adding an ignore rule does not remove anything already committed: inspect both the exact upload snapshot and Git history for secrets before publishing.
