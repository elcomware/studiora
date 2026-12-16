#!/usr/bin/env bash
# Use an isolated anonymous Docker Hub configuration for the public fixtures.
# Do not read or change the runner's existing Docker credentials.
set -euo pipefail
: "${RUNNER_TEMP:?Requires a disposable CI runner}"
: "${GITHUB_ENV:?Requires GitHub Actions step environment}"
if [[ "$#" == 0 ]]; then
  echo "Supply at least one public fixture image reference." >&2
  exit 2
fi
umask 077
config="$(mktemp -d "${RUNNER_TEMP}/studiora-public-docker.XXXXXX")"
# An explicit empty Docker Hub entry also prevents automatic selection of
# a system credential helper by Docker's default-config loader.
printf '%s\n' '{"auths":{"https://index.docker.io/v1/":{}}}' >"${config}/config.json"
export DOCKER_CONFIG="$config"
for image in "$@"; do
  echo "Checking anonymous public Docker Hub manifest: $image"
  timeout 30s docker manifest inspect "$image" >/dev/null
done
# The same isolated configuration will be used by the unchanged test commands.
printf 'DOCKER_CONFIG=%s\n' "$config" >>"$GITHUB_ENV"
