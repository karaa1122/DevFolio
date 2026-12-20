# Where this stopped (2026-12-20)

Branch: `feat/oracle-launch`. Delete this file once the launch is done.

| Phase | State |
|---|---|
| 0. Move to the Oracle ARM server | Done and live |
| 1. GitHub username to portfolio | Done, tested locally, **not deployed** |
| 2. Skills backed by commits | Done, tested locally, **not deployed** |
| Deploy, measure on the server, demo script | Not started |

The server still runs `68a0b99`, from before Phase 1. `main` has not been touched.

## Needed before the deploy

Add these to `.env` on the server. DEPLOY.md explains each one.

1. `GITHUB_TOKEN`: a classic token with no scopes. Without it every build fails, which is why the deploy is on hold.
2. `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`: without them nobody can claim a portfolio. Callback: `https://devfolioapp.cloud/api/v1/auth/github/callback`.
3. `ANTHROPIC_API_KEY`: optional, writes the case studies. `BUILD_AI_MODEL` and `AI_BUILDS_PER_DAY` control the cost.
4. `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `RESEND_API_KEY`: optional, for Google sign-in and email.
5. `GITHUB_WEBHOOK_SECRET` and `GITHUB_APP_URL`: optional, refresh skills after each push instead of once a day.

## Next steps

1. Deploy with `infra/deploy.sh origin/feat/oracle-launch`. It runs two new migrations, `1700000000006` and `1700000000007`. Check the other sites on the server before and after.
2. On the server, measure one build and then several at once. The target is under 30 seconds. Local builds took 6 to 12 seconds with a stand-in for Claude, so real case studies will take longer.
3. Try a real GitHub sign-in and claim, and read a few real case studies from Claude.
4. Run Lighthouse again on the landing page and a portfolio.
5. Write the summary, the remaining to-do list and the 60-second Product Hunt demo script.

## Not tested yet

- The real Claude API and real GitHub sign-in (no keys locally; both were stood in for)
- A real GitHub App delivering a push (signed requests were sent by a script)
- Several builds at once, and anything from Phases 1 and 2 on the ARM server

## Known limits

- Frameworks are read from manifests in a repo's root folder only, so tools declared inside a monorepo's packages are missed.
- The ZIP export uses its own plain layout, not the chosen template.
- The contact form in the older templates does not send anything.
- `/build` loads about 250 kB of JavaScript, because it pulls in every template.
