# Architecture

DevFolio is a portfolio and resume builder. A pnpm + Turborepo monorepo, deployed as one Docker Compose stack.

## Services

| Service | Code | Port | Job |
|---|---|---|---|
| `web` | `apps/web` | 3000 | Next.js 14 App Router: marketing pages, editors, public portfolios at `/<slug>` |
| `api` | `apps/api` | 3001 | NestJS 10 REST API under `/api/v1`, TypeORM |
| `export-worker` | `workers/export` | none | BullMQ consumer: portfolio builds from GitHub, portfolio ZIPs and resume PDFs (Playwright + Chromium) |
| `capture` | `workers/export/src/capture` | 4000, internal | Photographs the live sites of projects. Holds no secrets and cannot reach the other services |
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
- `portfolios`: unique `slug`, `data` JSONB (the whole portfolio document), publish state, custom domain, when GitHub was last read
- `resumes`: slug unique per user, `data` JSONB
- `export_jobs`: status and file URL for ZIP and PDF jobs
- `portfolio_builds`: one row per GitHub username: status, the finished portfolio and resume, GitHub's numeric user id, expiry and who claimed it
- `analytics_events`: views and clicks, IPs stored as salted hashes

`users.githubAccessToken` is the only encrypted column: AES-256-GCM with `ENCRYPTION_KEY`, stored as `enc:<iv>:<tag>:<body>`.

## Auth

Email + password, GitHub OAuth or Google OAuth. JWT access and refresh tokens live in httpOnly `SameSite=Lax` cookies. OAuth callbacks redirect to the web app with a one-time code that is exchanged for the cookies. That code is held in API process memory, so the API must run as a single instance.

A Google or GitHub sign-in is linked to an existing account with the same email only if the provider verified that email. If the account itself never verified it, its password and sessions are cleared first, so nobody can prepare an account for someone else's address.

## Portfolio from a GitHub username

1. `/build?u=<name>` calls `POST /builds`. A finished build for that name is returned at once; a running one is shared; otherwise a `build-portfolio` job is queued.
2. The worker (`workers/export/src/builds`) reads GitHub over GraphQL, ranks the repos (`rank.ts`), then writes the case studies and photographs the live sites at the same time, and finally prints the resume PDF. It logs the milliseconds of every stage as one `[Build] {...}` line.
3. Every step goes into the Redis stream `build:<id>:events`. `GET /builds/:id/events` relays it as server-sent events and resumes after `Last-Event-ID`. Each `portfolio` event carries the whole page so far, and the browser renders it with the real template (`Proof`).
4. The result opens at `/p/<name>` for 24 hours. `POST /builds/:name/claim` copies it into the caller's account, only if their GitHub id matches. The worker removes expired previews every hour.

Case studies come from the Claude API and may use only what is in the repo: numbers and technologies that do not appear there are dropped. Without a key, after a refusal or past `AI_BUILDS_PER_DAY`, the repo's own description is used.

Photographs load pages chosen by strangers, so they run in the separate `capture` container behind a proxy that only connects to public addresses on ports 80 and 443.

Limits: 10 new builds per IP address per hour and 40 waiting jobs.

## Verified skills

`data.github` holds what the owner's public repos prove: each repo with the owner's own commits and last commit date, and each skill with the names of the repos that use it. Languages come from GitHub's byte counts, frameworks and tools from the dependencies in root manifests (`skills.ts`). Totals are never stored: `verifiedSkills()` in `packages/shared` adds them up from the listed repos, so a number always matches its list. Forks and repos without the owner's own commits don't count.

Only the worker writes `data.github`. `PortfolioService.update` keeps the stored copy on every save, so the editor cannot add the "Verified from GitHub" badge to anything. Skills added by hand are ordinary section items and are listed apart.

The worker queues a `github-sync` job for every portfolio whose owner has GitHub connected and whose evidence is about a day old, up to 40 an hour. A push to a public repo does the same through `POST /api/v1/github/webhook`, which accepts only bodies signed with `GITHUB_WEBHOOK_SECRET`. A public page shows the new numbers within about six minutes (API cache 5 minutes, page cache 1 minute). Disconnecting GitHub removes the evidence.

## Queues

`build-portfolio` is described above. For `export-portfolio` and `export-resume-pdf`, the API enqueues and writes an `export_jobs` row; the worker renders, writes to the shared `uploads` volume and updates the row; the browser polls `GET /exports/:id`.

## AI

`AiService` calls an OpenAI-compatible chat endpoint, Ollama or OpenRouter, chosen by `AI_PROVIDER`. It only rewrites text the user already wrote. Builds from GitHub use the Claude API instead.

## Deployment

See [DEPLOY.md](DEPLOY.md). CI (`.github/workflows/ci.yml`) type-checks every package, runs the API tests and builds the web app.
