# Siluetra

Light-first interface for an image background removal tool, based on the supplied Stitch design. The page includes a local comparison demo, drag-and-drop upload, preview backgrounds, processing feedback, and full-resolution PNG export.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. The sample comparison works without a backend.

## Connect the processing service

The browser calls `POST /api/remove-background`. Next.js forwards the request to a protected Modal endpoint; the endpoint URL and credentials remain on the server.

### 1. Install Modal tools and sign in

Run from this project directory in PowerShell:

```powershell
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements-tools.txt
backend/.venv/Scripts/python.exe -m modal token new
```

Complete the Modal login/authorization in your browser. The CLI credentials are separate from the endpoint Proxy Token below.

### 2. Deploy the backend

```powershell
backend/.venv/Scripts/python.exe -X utf8 -m modal deploy backend/modal_app.py
```

The deployment downloads checksum-verified BiRefNet model weights into a lean ONNX Runtime image (NumPy, Pillow and FastAPI), then prints the complete URL of `BackgroundRemover.process`. Copy that exact URL; do not append `/process` unless it is actually part of the printed URL.

The initial deployment uses CPU inference (4 cores, 16 GB), at most one container, and scales to zero when idle. CPU inference and cold starts take time; this is not a low-latency production configuration. Modal compute and image builds may incur charges on your account.

### 3. Configure Next.js

To discover the deployed URL, create a named Workspace Proxy Token, and write the local configuration without printing credentials:

```powershell
backend/.venv/Scripts/python.exe -X utf8 backend/configure.py
```

The script reuses an existing complete Proxy Token pair in `.env.local`. You can also configure it manually using a Workspace Proxy Token from Modal's dashboard. The endpoint uses `requires_proxy_auth=True`; CLI API tokens are not interchangeable with Proxy Tokens.

Copy `.env.example` to `.env.local`, then fill in:

```text
SILUETRA_MODAL_URL=<complete deployed endpoint URL>
MODAL_PROXY_TOKEN_ID=<workspace proxy token ID>
MODAL_PROXY_TOKEN_SECRET=<workspace proxy token secret>
```

Restart `npm run dev` after editing environment values. For a hosted Next.js deployment, set the same three variables in the hosting environment. Do not use `NEXT_PUBLIC_` for these values. No browser-to-Modal CORS configuration is required because the request is made by the Next.js server.

### Image contract and limits

- Original upload: PNG, JPG, or WEBP, up to 32 MB, 12 megapixels and 8192 px on either side. Headers are checked before decoding; JPEG metadata must fit within the first 256 KiB.
- Inference input: RGB JPEG, maximum dimension 1024 px, sent as JSON `{ "image_base64": "..." }`.
- Successful response: `{ "status": "success", "mask_base64": "...", "mask_mime": "image/png", "mask_channel": "luminance" }`.
- Mask: lossless grayscale PNG at the inference input dimensions. White preserves coverage, black removes it, gray provides soft coverage.
- Export: browser scales the mask to the original image dimensions and multiplies it with the original alpha in 128-row strips. Existing transparency is preserved; input/cancellation can be handled between strips.
- The original full-resolution file stays in the browser. A downscaled copy is transmitted to Next.js and Modal. The backend does not deliberately persist uploaded images.

Full-size PNG export preserves dimensions; it does not guarantee full-resolution segmentation detail. Mask inference happens at up to 1024 px. Complex hair, glass, and tiny objects require real-image quality evaluation.

The Next.js request timeout is 180 seconds and the route declares a 240-second platform duration. Your hosting plan must support that duration; cold starts and platform-specific limits can still interrupt a request. Requests are not retried automatically.

Processing now requires a signed beta session and quota admission. See the beta configuration below before hosting the app.

## Beta access and production quotas — session 1

### Optional public-account mode

Public mode uses **Google sign-in through Supabase Auth**, supporting `siluetra.vercel.app`. Set `SILUETRA_AUTH_MODE=public` with the Supabase project URL and publishable key after configuring Google OAuth. Login starts on the server, uses PKCE, and saves sessions in HttpOnly cookies; all session refreshes happen in Route Handlers. Each processing request validates the user with Supabase Auth and requires a confirmed email plus a Google identity. User-editable metadata and browser session payloads never authorize processing. Quotas use the stable Supabase user ID across browsers. The invitation-code beta remains the default when public mode is disabled. Clerk keys are no longer used; existing Clerk test users are not migrated. Follow [the public launch checklist](docs/public-launch.md) for the exact Supabase, Google Cloud and Vercel configuration. `node scripts/report-requests.mjs logs.jsonl` summarizes sanitized request logs for capacity decisions. Real Google sign-in still needs external configuration; SDK tests do not establish a working production OAuth connection.

Run `node scripts/configure-beta.mjs` once. It creates a random signing secret and a random `owner` access code in ignored `.env.local`, without printing either. Open `.env.local` locally and use the value under `owner` in `SILUETRA_ACCESS_CODES` to sign in. Do not paste that value into chat or GitHub. Restart the development server if it does not reload environment values automatically.

Use a separate random code of at least 16 characters for each tester, for example `SILUETRA_ACCESS_CODES='{"owner":"<random code>","tester_1":"<different random code>"}'`. Identities must use lowercase letters, numbers, underscores or hyphens. Never share the owner code publicly. These are limited beta invitations, not a full account system. Sessions last eight hours and use HttpOnly, SameSite=Strict cookies, with Secure enabled in production. Removing or changing an identity's code invalidates its existing sessions. Signing out clears the browser cookie; it does not revoke a stolen token, so rotate the code when revocation is needed.

To configure durable quotas:

1. Create a Redis database in your own [Upstash Console](https://console.upstash.com/). Select a region near the future Next.js host.
2. Copy the REST URL and the standard REST token into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in `.env.local`. A read-only token cannot admit requests.
3. Put those variables, the access codes, signing secret, and the existing three Modal variables into your hosting environment. None may use the `NEXT_PUBLIC_` prefix. Use a separate Redis database for preview/testing and production.
4. Validate the Redis-backed path with `node --env-file=.env.local scripts/smoke-beta.mjs`. Append `--inference` to make one real, potentially billable Modal request. The script logs only status, duration and a request ID.

Redis commands use the [documented REST command-array API](https://upstash.com/docs/redis/features/restapi). A Lua script checks all limits and increments all counters atomically. Default admission limits: two requests per minute per tester, ten per 24 hours per tester, thirty per 24 hours globally. Windows begin with the first admitted request; they are not calendar days. `SILUETRA_USER_DAILY_LIMIT` and `SILUETRA_GLOBAL_DAILY_LIMIT` configure daily ceilings. Every admitted attempt counts, including upstream failures and cancellations; invalid input and capacity rejections do not count. Login attempts have a shared limit of thirty per ten minutes to bound brute force without trusting spoofable forwarding headers. This shared limit can temporarily block legitimate sign-ins during abuse; a public launch needs platform bot protection and a full user-authentication decision.

One inference lease is shared across instances to match the single Modal container. Busy requests receive HTTP 429 and `Retry-After`; they are not silently queued. An upstream HTTP response releases the lease, including model errors. Transport failures, disconnections and timeouts without an upstream response conservatively leave the lease until its ten-minute expiry because aborting HTTP does not prove the model stopped. The frontend can cancel waiting; this does not guarantee cancellation of remote compute.

**Production fails closed:** missing, partial, failed or invalid Redis configuration produces HTTP 503 before inference. Only `next dev`, without any Redis configuration, may use process memory. That fallback resets on restart and is for local development only. Redis availability and eviction must be managed: deleting quota keys or evicting them resets counters. Do not treat request quotas as a dollar-denominated spending cap.

Set the actual Workspace budget and out-of-pocket spend limit in Modal's Usage & Billing settings, following [Modal budgets](https://modal.com/docs/guide/budgets). This repository does not change billing settings. Pick a cap you are willing to spend before distributing beta codes. Redis may have its own usage charges.

Structured `siluetra_request` logs contain a random request ID, HTTP status, total route duration and whether inference was admitted. They do not include access codes, cookies, identities, images or tokens. Responses include `X-Request-Id` and `Server-Timing`. Use these to measure failures and latency; one smoke test is not a throughput benchmark or cost estimate. Production log retention/alerts still depend on the chosen host.

The visible interface is Indonesian. Export wording states original dimensions; model inference is still at most 1024 px. The nonfunctional quality tabs and API navigation have been removed. The [two-session delivery plan](docs/delivery-sessions.md) records work reserved for session 2.

### Verify

```powershell
npm test
npm run lint
npm run build
backend/.venv/Scripts/python.exe -m unittest backend.test_processing backend.test_inference -v
```

The automated tests validate request forwarding, credential handling, input limits, failure/timeout behavior, mask encoding, and preservation of existing transparency. They do not download or execute the model.

Live verification was also completed through the browser against the deployed Modal service: the included 512 × 279 mug photo produced a downloaded PNG with the same dimensions, RGBA mode, fully transparent background pixels, and partial alpha coverage. This smoke test does not establish quality across all image types or a latency benchmark. Initial attempts encountered timeouts/network failures before a successful end-to-end run; the UI exposes retryable errors.

References: [Modal Web Functions](https://modal.com/docs/guide/webhooks), [Modal Proxy Tokens](https://modal.com/docs/guide/webhook-proxy-auth), [rembg](https://github.com/danielgatis/rembg).


## Session 2: evaluation, accessibility and Vercel

See [session 2 results](docs/session-2.md) for measured latency, reviewed quality limitations, memory checks, accessibility findings, and deployment status. Model weights remain BiRefNet General by default; the serving runtime no longer imports rembg's matting/JIT dependencies. Reference pre/postprocessing is attributed in `backend/third_party/rembg-LICENSE.txt`. Snapshots are disabled after an observed platform restore failure. BiRefNet Lite remains an evaluation option via `SILUETRA_MODEL_NAME=birefnet-general-lite` when deploying Modal; it is not the default quality setting.

Reproduce evaluation with:

```powershell
backend/.venv/Scripts/python.exe -X utf8 backend/prepare_evaluation.py
node --env-file=.env.local scripts/benchmark-modal.mjs my-run
backend/.venv/Scripts/python.exe -X utf8 backend/render_evaluation.py my-run
node --env-file=.env.local scripts/smoke-beta.mjs --capacity
```

The benchmark is an administrative diagnostic that calls the protected Modal endpoint directly, outside public beta quotas, and consumes compute. Sources, licenses and checksums are in `evaluation/manifest.json`. Statistics are not ground-truth quality scores. Do not use the small sample's nearest-rank p95 as a production SLO.

For Vercel, import `Rezwy/Siluetra` and set **Root Directory: `siluetra-web`**. Node is pinned to `24.x`. Enable Fluid Compute and verify the route's 240-second duration in project settings. `vercel.json` chooses `iad1` to remain near the Modal endpoint in `us-east`; choose a nearby Redis region too. Review [Vercel duration limits](https://vercel.com/docs/functions/configuring-functions/duration) for your actual plan. Client/proxy timeouts remain 190/180 seconds, respectively.

Set the Modal variables, Redis variables, signing secret and tester codes from `.env.example` in the selected Vercel environment. Add `SILUETRA_SITE_URL` only when the final HTTPS production origin is known. The privacy page uses `siluetrasupports@gmail.com`; `SILUETRA_SUPPORT_EMAIL` can override it later. No final domain is fabricated.

Preview and local pages are noindex; a production deployment with a configured canonical URL emits sitemap and robots metadata. The app has its own SVG icon and generated Open Graph image. `.vercelignore` excludes backend tools, evaluation fixtures, tests, scripts and environment files. A successful frontend preview without server credentials does not establish a working production inference route: production remains closed until Redis and access settings are configured.

### Alur ruang kerja

Unggah foto ditampilkan sebelum contoh hasil. Foto yang dipilih dapat diperiksa pada ukuran asli (100%) atau disesuaikan ke layar; latar pratinjau tidak mengubah PNG unduhan. Login Google menyimpan satu foto sementara di IndexedDB perangkat selama maksimal 15 menit dan menghapusnya saat dipulihkan. Pembatalan login membersihkan data kedaluwarsa pada kunjungan berikutnya.

`GET /api/session` membaca sisa kuota akun dan kapasitas bersama dari Redis tanpa menambah penghitung. Panel diperbarui setelah permintaan selesai/dibatalkan dan saat jendela kembali aktif. Jika pembacaan gagal, panel menyatakan kuota belum tersedia; pemeriksaan kuota saat pemrosesan tetap berlaku.

## Credits & Attribution

This project is built using:
* **Core Model:** [BiRefNet](https://github.com/ZhengPeng7/BiRefNet) by Zheng Peng et al.
* **Architecture:** Custom client-side lossless alpha compositing pipeline for preserving original image resolution.