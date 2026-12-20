# Architecture

DevFolio is a portfolio and resume builder. A pnpm + Turborepo monorepo, deployed as one Docker Compose stack.

## Services

| Service | Code | Port | Job |
|---|---|---|---|
| `web` | `apps/web` | 3000 | Next.js 14 App Router: marketing pages, editors, public portfolios at `/<slug>` |
| `api` | `apps/api` | 3001 | NestJS 10 REST API under `/api/v1`, TypeORM |
| `export-worker` | `workers/export` | none | BullMQ consumer: portfolio ZIPs and resume PDFs (Playwright + Chromium) |
| `ats-engine` | `services/ats-engine` | 8000, internal | FastAPI resume to job-description scoring (TF-IDF) |
| `postgres` | image | 5432 | All persistent data |
| `redis` | image | 6379 | BullMQ queues and the API cache |
| `ollama` | image, opt-in profile | 11434, internal | Self-hosted model for AI writing |
| `caddy` | image, opt-in profile | 80/443 | Alternative edge with on-demand TLS for custom domains |

Shared code: `packages/shared` (Zod schemas and types, the source of truth for portfolio and resume JSON) and `packages/renderer` (React portfolio and resume templates, used by the web app and the export worker).

## Request flow

Nginx on the host terminates TLS. `/api/` goes to the API, everything else to the web app, so browser and API share one origin. Server components call the API directly over the Compose network through `INTERNAL_API_URL`.

`apps/web/src/middleware.ts` rewrites any host that is not `NEXT_PUBLIC_PRIMARY_HOST` to `/sites/<host>`, which is how custom domains are served.

## Data

TypeORM entities in `apps/api/src/database/entities`, with hand-written migrations and `synchronize: false`.

- `users`: password hash, GitHub/Google ids, lockout counters, encrypted GitHub token
- `portfolios`: unique `slug`, `data` JSONB (the whole portfolio document), publish state, custom domain
- `resumes`: slug unique per user, `data` JSONB
- `export_jobs`: status and file URL for ZIP and PDF jobs
- `analytics_events`: views and clicks, IPs stored as salted hashes

`users.githubAccessToken` is the only encrypted column: AES-256-GCM with `ENCRYPTION_KEY`, stored as `enc:<iv>:<tag>:<body>`.

## Auth

Email + password, GitHub OAuth or Google OAuth. JWT access and refresh tokens live in httpOnly `SameSite=Lax` cookies. OAuth callbacks redirect to the web app with a one-time code that is exchanged for the cookies. That code is held in API process memory, so the API must run as a single instance.

## Queues

`export-portfolio` and `export-resume-pdf`. The API enqueues and writes an `export_jobs` row; the worker renders, writes to the shared `uploads` volume and updates the row; the browser polls `GET /exports/:id`.

## AI

`AiService` calls an OpenAI-compatible chat endpoint, Ollama or OpenRouter, chosen by `AI_PROVIDER`. It only rewrites text the user already wrote.

## Deployment

See [DEPLOY.md](DEPLOY.md). CI (`.github/workflows/ci.yml`) type-checks every package, runs the API tests and builds the web app.
