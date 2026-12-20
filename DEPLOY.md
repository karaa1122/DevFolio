# Deploying DevFolio

Production is an Oracle Cloud ARM (aarch64) Ubuntu server running the Docker Compose stack, with Nginx and Certbot on the host. Containers listen on loopback only; Nginx is the only public entry point.

The server also hosts other live sites. Only touch containers named `devfolio_*` and the `devfolioapp.cloud` Nginx site, and never run `docker system prune` or `docker compose down` outside `~/DevFolio`.

## Redeploy

```bash
ssh <user>@<server>
~/DevFolio/infra/deploy.sh
```

This checks out `origin/main`, builds images tagged with the commit, dumps the database to `~/devfolio-backups`, runs migrations, starts the new containers and waits for health checks. Pushing to `main` runs the same script through GitHub Actions, which logs in with the repository secrets `DEPLOY_HOST`, `DEPLOY_USER` and `DEPLOY_SSH_KEY`.

That key can do nothing else. Its line in `~/.ssh/authorized_keys` on the server starts with `restrict,command="/home/<user>/.local/bin/devfolio-ci-deploy"`, a small script that only accepts `~/DevFolio/infra/deploy.sh <commit>` for commits on `main`. If the command in `.github/workflows/deploy.yml` changes, change that script too, or the deploy is refused. To replace the key, make a new one, swap the public part in that line and save the private part as `DEPLOY_SSH_KEY`.

Re-running an old Deploy run on GitHub deploys that old commit.

Start the stack only through this script. A bare `docker compose up --build` skips the backup and the migrations, builds untagged images, and builds all four at once, which can overload the server and time out.

## Roll back

```bash
git -C ~/DevFolio log --oneline -10
~/DevFolio/infra/deploy.sh <good-commit>
```

A commit that was already built starts without rebuilding. This does not undo migrations. If the bad release included one, also restore the dump taken just before it. This discards everything written since that dump:

```bash
cd ~/DevFolio
docker compose stop api web export-worker
docker compose exec -T postgres pg_restore -U devfolio -d devfolio --clean --if-exists --no-owner < ~/devfolio-backups/<file>.dump
infra/deploy.sh <good-commit>
```

## First-time setup

Steps 1 and 2 are already done on the current server.

### 1. Firewall

Two layers must both allow 80 and 443.

In the OCI console, add ingress rules to the subnet's security list (or the instance's NSG): source `0.0.0.0/0`, TCP, destination ports 80 and 443.

On the instance, Oracle's Ubuntu images end the INPUT chain with a REJECT. Insert the rule above it, live and in the saved file:

```bash
n=$(sudo iptables -L INPUT --line-numbers -n | awk '$2=="REJECT"{print $1; exit}')
sudo iptables -I INPUT "$n" -p tcp -m multiport --dports 80,443 -m conntrack --ctstate NEW -j ACCEPT
sudo sed -i '0,/^-A INPUT -j REJECT/s//-A INPUT -p tcp -m multiport --dports 80,443 -m conntrack --ctstate NEW -j ACCEPT\n&/' /etc/iptables/rules.v4
sudo systemctl enable netfilter-persistent
```

Do not run `netfilter-persistent save` while Docker is running: it would freeze Docker's generated rules into the saved file.

### 2. Packages and code

```bash
sudo apt-get update && sudo apt-get install -y nginx certbot python3-certbot-nginx git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"   # then log in again
sudo systemctl enable --now docker nginx
git clone https://github.com/karaa1122/DevFolio.git ~/DevFolio
```

### 3. Environment

```bash
cd ~/DevFolio && cp .env.example .env && chmod 600 .env
```

Set the real values, with these for production:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `WEB_HOST_PORT` | `4300` |
| `API_HOST_PORT` | `4301` |
| `NEXT_PUBLIC_API_URL` | `https://devfolioapp.cloud` |
| `NEXT_PUBLIC_APP_URL` | `https://devfolioapp.cloud` |
| `GITHUB_CALLBACK_URL` | `https://devfolioapp.cloud/api/v1/auth/github/callback` |
| `GOOGLE_CALLBACK_URL` | `https://devfolioapp.cloud/api/v1/auth/google/callback` |
| `GITHUB_TOKEN` | A classic personal access token with no scopes. Without it, no portfolio can be built from a username |
| `ANTHROPIC_API_KEY` | Optional. Writes the case studies; without it, repo descriptions are used |
| `BUILD_AI_MODEL`, `AI_BUILDS_PER_DAY` | Optional. The Claude model, and the number of builds a day that may use it |
| `GITHUB_WEBHOOK_SECRET`, `GITHUB_APP_URL` | Optional, see [Refresh after each push](#refresh-after-each-push). Without them skills are refreshed once a day |
| `ENCRYPTION_KEY` | The key from the old server, if restoring its database |
| `IP_HASH_SALT` | The old value, to keep unique-visitor counts continuous |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Old values, or new ones (which signs everyone out) |

The same two callback URLs must be registered in the GitHub OAuth app and the Google Cloud console; otherwise GitHub answers "The redirect_uri is not associated with this application". The Google button stays hidden until `GOOGLE_CLIENT_ID` is a real one, ending in `.apps.googleusercontent.com`. `NEXT_PUBLIC_*` values are baked into the web image, so changing one needs a new commit or `docker image rm` of the current web image before redeploying.

GitHub, Google and Resend credentials are separate keys in the same file. Set `NOTIFICATION_EMAIL_ENABLED=true` only together with a real `RESEND_API_KEY`: while it is `false`, new accounts count as verified without an email, and password resets send nothing. For AI writing, set `OPENROUTER_API_KEY` with `AI_PROVIDER=openrouter`.

#### Refresh after each push

This needs a GitHub App, because GitHub has no webhook for a whole user account. Create one at <https://github.com/settings/apps/new>:

- Webhook URL `https://devfolioapp.cloud/api/v1/github/webhook`, with a secret from `openssl rand -hex 32`
- Repository permissions: Contents, read-only (GitHub requires it for push events)
- Subscribe to events: Push
- Where can this app be installed: any account

Don't generate a private key. Without one the app can only report pushes, not read code. Then set `GITHUB_WEBHOOK_SECRET` to the same secret and `GITHUB_APP_URL` to `https://github.com/apps/<app-name>/installations/new`, which the editor shows to users.

After any change to `.env`, run `infra/deploy.sh <current-ref>` to restart the affected containers.

Keep a copy of `.env` in a password manager. Database backups cannot be fully used without its `ENCRYPTION_KEY`.

### 4. Data

On the old server:

```bash
cd ~/DevFolio && docker compose exec -T postgres pg_dump -U devfolio -Fc devfolio > devfolio.dump
```

Copy it across, then on the new server, before the first deploy:

```bash
cd ~/DevFolio
docker compose up -d --wait postgres
docker compose exec -T postgres pg_restore -U devfolio -d devfolio --no-owner < ~/devfolio.dump
```

For a fresh database, skip this step. The deploy script creates the schema.

### 5. Deploy and check the encryption key

```bash
infra/deploy.sh
docker compose exec -T api node < infra/check-encryption-key.js
```

The check only reads. It must report 0 failures. If it does not, `ENCRYPTION_KEY` is not the old server's key: stop the API (`docker compose stop api`) and fix `.env` before anyone signs in.

### 6. Nginx and HTTPS

```bash
sudo tar czf ~/nginx-backup-before-devfolio-$(date +%Y%m%d-%H%M%S).tgz -C /etc nginx
sudo cp infra/nginx/devfolioapp.cloud.conf /etc/nginx/sites-available/devfolioapp.cloud
sudo ln -s /etc/nginx/sites-available/devfolioapp.cloud /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Once `dig +short devfolioapp.cloud` and `dig +short www.devfolioapp.cloud` both return this server's IP:

```bash
sudo certbot --nginx --redirect -d devfolioapp.cloud -d www.devfolioapp.cloud
sudo certbot renew --dry-run --no-random-sleep-on-renew --cert-name devfolioapp.cloud
```

Renewal runs from `certbot.timer`. Certbot edits the installed copy of the config, so do not copy the repository file over it later.

### 7. Reboot check

```bash
sudo reboot
# after it is back:
docker ps --format '{{.Names}}\t{{.Status}}'
curl -fsS https://devfolioapp.cloud/api/v1/health
```

## Custom domains

Nginx has no on-demand certificates, so each user domain needs its own server block (copy the main one and change `server_name`) and its own `certbot --nginx -d <domain>` run. The bundled Caddy edge automates this but needs ports 80 and 443 to itself; see [docs/custom-domains.md](docs/custom-domains.md).

## Logs

```bash
docker compose logs -f api
docker compose logs -f export-worker
docker compose logs export-worker | grep '\[Build\] {'   # time spent in each stage, per build
```
