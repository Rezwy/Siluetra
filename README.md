# Siluetra

Client-first background removal workspace powered by **BiRefNet** ONNX inference, keeping full-resolution image compositing in the browser.

**Live Demo:** [siluetra.vercel.app](https://siluetra.vercel.app)

![Siluetra workspace interface](siluetra-web/evaluation/session-2-result.png)

## System Architecture

```text
Browser (Next.js App Router + React 19)
  │  • Keeps original PNG/JPG/WEBP in browser (up to 32 MB / 12 MP / 8192 px)
  │  • Sends downscaled RGB JPEG (≤ 1024 px) to /api/remove-background
  ▼
Next.js Server Route Handlers (Vercel · iad1 · Node 24)
  ├── Supabase Auth (Google OAuth + PKCE · HttpOnly cookies)
  ├── Upstash Redis REST (Atomic Lua rate-limiting & single-inference lease)
  └── Server-side Proxy (Modal-Key / Modal-Secret headers, URL kept server-only)
        ▼
Modal Serverless Endpoint (FastAPI + ONNX Runtime · BiRefNet)
  │  • 4 vCPU, 16 GiB RAM, scale-to-zero, max_containers=1
  │  • Returns lossless grayscale alpha mask (PNG)
  ▼
Browser Lossless Export
  • Scales alpha mask to original dimensions & composites in 128-row strips
  • Optional client-side brush refinement & studio shadow/backdrop export
```

### Core Stack

- **Frontend & BFF (`siluetra-web/`):** Next.js 16, React 19, TypeScript, native CSS (`vercel.json` pinned to `iad1`, 240s max route duration)
- **Authentication:** Google sign-in via Supabase Auth (`@supabase/ssr`, server-verified via `getUser()`) with signed beta-code fallback
- **Rate Limiting & Concurrency Guard:** Upstash Redis REST API using atomic Lua `EVAL` (`siluetra-web/lib/usage-limits.ts`) — per-account minute/daily limits, global daily cap, and single-container inference lease (fails closed in production)
- **AI Inference (`siluetra-web/backend/`):** Modal serverless FastAPI endpoint with `requires_proxy_auth=True`, serving checksum-verified `BiRefNet` (`birefnet-general` ONNX)

## Documentation & Setup

- App setup, environment variables, and verification scripts: [`siluetra-web/README.md`](siluetra-web/README.md)
- Public Google OAuth & Vercel launch checklist: [`siluetra-web/docs/public-launch.md`](siluetra-web/docs/public-launch.md)
- Benchmarks, memory limits, and accessibility verification: [`siluetra-web/docs/session-2.md`](siluetra-web/docs/session-2.md)
