#!/usr/bin/env bash
# Deploy a commit on the server, or roll back to one.
#   infra/deploy.sh            deploy origin/main
#   infra/deploy.sh <git-ref>  deploy or roll back to that commit
# Images are tagged by commit, so rolling back to a built commit skips the build.
set -euo pipefail

# The server is shared, so builds run one at a time in a builder that yields CPU
# to the other sites and cannot use more than 5 GB of memory.
build() {
  docker buildx inspect devfolio >/dev/null 2>&1 ||
    docker buildx create --name devfolio --driver docker-container \
      --driver-opt cpu-shares=128 --driver-opt memory=5g >/dev/null
  local service
  for service in ats-engine api export-worker web; do
    BUILDX_BUILDER=devfolio docker compose build "$service"
  done
}

main() {
  cd "$(dirname "$0")/.."
  [ -f .env ] || { echo "Missing .env, see DEPLOY.md" >&2; exit 1; }

  git fetch origin
  git checkout --detach "${1:-origin/main}"

  local sha backups
  sha=$(git rev-parse --short=12 HEAD)
  backups="${BACKUP_DIR:-$HOME/devfolio-backups}"
  export IMAGE_API="devfolio-api:$sha" IMAGE_WEB="devfolio-web:$sha"
  export IMAGE_EXPORT_WORKER="devfolio-export-worker:$sha" IMAGE_ATS_ENGINE="devfolio-ats-engine:$sha"

  local image
  for image in "$IMAGE_API" "$IMAGE_WEB" "$IMAGE_EXPORT_WORKER" "$IMAGE_ATS_ENGINE"; do
    if ! docker image inspect "$image" >/dev/null 2>&1; then
      build
      break
    fi
  done

  docker compose up -d --wait postgres redis

  mkdir -p "$backups" && chmod 700 "$backups"
  docker compose exec -T postgres pg_dump -U devfolio -Fc devfolio > "$backups/$(date +%Y%m%d-%H%M%S)-before-$sha.dump"

  docker compose run --rm --no-deps -T api node dist/database/migrate.js
  docker compose up -d --no-build --wait --remove-orphans
  docker compose ps
  echo "Deployed $sha"
}

main "$@"
exit
