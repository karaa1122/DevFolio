# Where this stopped (2026-12-20)

Branch: `feat/oracle-launch`. Delete this file once the launch is done.

| Phase | State |
|---|---|
| 0. Move to the Oracle ARM server | Done and live |
| 1. GitHub username to portfolio | Done and live |
| 2. Skills backed by commits | Done and live |
| Deploy and measure on the server | Done without a Claude key: 5.7 s alone, 5 to 13 s with three at once |

The server runs `c461226`, deployed by hand from this branch. `main` has everything up to `13a5407` (PR #9), so it lacks the faster photos from `71a40e1`. Deploying `main` before they are merged would undo them.

## Settings

These live in `.env` on the server. DEPLOY.md explains each one. The first two are set.

1. `GITHUB_TOKEN`: a classic token with no scopes. Without it every build fails.
2. `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`: without them nobody can claim a portfolio. Callback: `https://devfolioapp.cloud/api/v1/auth/github/callback`.
3. `ANTHROPIC_API_KEY`: optional, writes the case studies. `BUILD_AI_MODEL` and `AI_BUILDS_PER_DAY` control the cost.
4. `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `RESEND_API_KEY`: optional, for Google sign-in and email.
5. `GITHUB_WEBHOOK_SECRET` and `GITHUB_APP_URL`: optional, refresh skills after each push instead of once a day.

## Next steps

1. Merge the commits after `13a5407` into `main`, then add the repository secrets `DEPLOY_HOST`, `DEPLOY_USER` and `DEPLOY_SSH_KEY`. Without them the Deploy workflow fails with "missing server host" and the server stays as it is.
2. Claim a portfolio with a real GitHub sign-in.
3. Add a Claude key, read a few real case studies and measure again. The target is under 30 seconds.
4. Reboot the server once and check that every site comes back.

## Not tested yet

- The real Claude API, and a real GitHub sign-in followed by a claim
- A real GitHub App delivering a push (signed requests were sent by a script)
- A reboot of the server since this version went live

## Known limits

- Photos of live sites are limited by CPU, because the service is capped at 1.5 cores. On the server, 16 sites at once take 13 to 14 s and all get a photo. Photos that miss the 18 s limit are replaced by a card.
- Frameworks are read from a repo's root, its top folders and one level inside `apps`, `packages`, `services`, `workers`, `crates` and `libs`. Anything deeper is missed.
- The ZIP export uses its own plain layout, not the chosen template.
- The contact form in the older templates opens the visitor's mail app; it does not send by itself.
