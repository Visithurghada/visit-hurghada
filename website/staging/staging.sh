#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
case "${1:-up}" in
  up)
    if [[ ! -f .staging.env ]]; then
      (umask 077; set -o noclobber; {
        for name in STAGING_DB_PASSWORD STAGING_ACCESS_PASSWORD STAGING_ADMIN_PASSWORD; do
          printf '%s=%s\n' "$name" "$(openssl rand -hex 24)"
        done
      } > .staging.env)
    fi
    if [[ "${CODESPACES:-}" == true ]]; then
      export STAGING_ORIGIN="https://${CODESPACE_NAME:?Missing Codespace name}-4321.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:?Missing Codespaces forwarding domain}"
    else
      export STAGING_ORIGIN=https://localhost:4321
    fi
    export STAGING_SOURCE_REVISION
    STAGING_SOURCE_REVISION=$(git rev-parse HEAD)
    if [[ -n "$(git status --porcelain -- website compose.staging.yml)" ]]; then
      STAGING_SOURCE_REVISION="${STAGING_SOURCE_REVISION}-dirty"
    fi
    docker compose -p vh-staging --env-file .staging.env -f compose.staging.yml up -d --build --wait --wait-timeout 240
    printf 'Private staging origin: %s\nCredentials are in the local .staging.env file.\n' "$STAGING_ORIGIN"
    ;;
  down)
    STAGING_ORIGIN=https://localhost:4321 docker compose -p vh-staging --env-file .staging.env -f compose.staging.yml down
    ;;
  reset)
    if [[ "${2:-}" != --synthetic || "$#" -ne 2 ]]; then
      printf 'Reset deletes the private synthetic database volume. Use reset --synthetic to proceed.\n' >&2
      exit 2
    fi
    STAGING_ORIGIN=https://localhost:4321 docker compose -p vh-staging --env-file .staging.env -f compose.staging.yml down --volumes
    ;;
  *) printf 'Usage: %s [up|down|reset --synthetic]\n' "$0" >&2; exit 2 ;;
esac
