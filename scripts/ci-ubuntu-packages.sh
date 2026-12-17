#!/usr/bin/env bash
# Isolate Ubuntu package setup from unrelated preinstalled vendor APT feeds.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]] || {
  echo 'This helper is only for disposable GitHub-hosted Ubuntu runners.' >&2
  exit 2
}
: "${RUNNER_TEMP:?Expected GitHub Actions temporary directory}"
(( $# > 0 )) || exit 2
sources=/etc/apt/sources.list.d/ubuntu.sources
config=/etc/apt/apt.conf.d/zz-studiora-ubuntu-only
[[ -s "$sources" && ! -e "$config" ]] || {
  echo 'Expected the runner’s Ubuntu source file and no existing scoped APT configuration.' >&2
  exit 2
}
temp=$(mktemp "${RUNNER_TEMP}/studiora-apt.XXXXXX")
trap 'sudo rm -f -- "$config"; rm -f -- "$temp"' EXIT
printf 'Dir::Etc::sourcelist "%s";\nDir::Etc::sourceparts "-";\nAPT::Update::Error-Mode "any";\n' "$sources" > "$temp"
sudo install -m 0644 -- "$temp" "$config"
# Keep the package command (including Playwright's own dependency installer)
# and APT signature verification intact. The EXIT trap restores source selection.
"$@"
