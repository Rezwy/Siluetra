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

The deployment downloads BiRefNet model weights into a Modal image, then prints the complete URL of `BackgroundRemover.process`. Copy that exact URL; do not append `/process` unless it is actually part of the printed URL.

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

- Original upload: PNG, JPG, or WEBP, up to 64 MB and 40 megapixels.
- Inference input: RGB JPEG, maximum dimension 1024 px, sent as JSON `{ "image_base64": "..." }`.
- Successful response: `{ "status": "success", "mask_base64": "...", "mask_mime": "image/png", "mask_channel": "luminance" }`.
- Mask: lossless grayscale PNG at the inference input dimensions. White preserves coverage, black removes it, gray provides soft coverage.
- Export: browser scales the mask to the original image dimensions and multiplies it with the original alpha. Existing transparency is preserved.
- The original full-resolution file stays in the browser. A downscaled copy is transmitted to Next.js and Modal. The backend does not deliberately persist uploaded images.

Full-size PNG export preserves dimensions; it does not guarantee full-resolution segmentation detail. Mask inference happens at up to 1024 px. Complex hair, glass, and tiny objects require real-image quality evaluation.

The Next.js request timeout is 180 seconds and the route declares a 240-second platform duration. Your hosting plan must support that duration; cold starts and platform-specific limits can still interrupt a request. Requests are not retried automatically.

Before exposing this app publicly, add user authentication and per-user quotas to the Next.js endpoint. A private Modal endpoint alone does not prevent anonymous users from consuming compute through a public Next.js route.

### Verify

```powershell
npm test
npm run lint
npm run build
backend/.venv/Scripts/python.exe -m unittest backend.test_processing -v
```

The automated tests validate request forwarding, credential handling, input limits, failure/timeout behavior, mask encoding, and preservation of existing transparency. They do not download or execute the model.

Live verification was also completed through the browser against the deployed Modal service: the included 512 × 279 mug photo produced a downloaded PNG with the same dimensions, RGBA mode, fully transparent background pixels, and partial alpha coverage. This smoke test does not establish quality across all image types or a latency benchmark. Initial attempts encountered timeouts/network failures before a successful end-to-end run; the UI exposes retryable errors.

References: [Modal Web Functions](https://modal.com/docs/guide/webhooks), [Modal Proxy Tokens](https://modal.com/docs/guide/webhook-proxy-auth), [rembg](https://github.com/danielgatis/rembg).
