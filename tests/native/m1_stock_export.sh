#!/usr/bin/env bash
# Draft M1 stock verification. Run only on the isolated hosted job, after
# the exact unseeded native process has made and verified its own archives.
# No upload, environment credentials, companion plugin or third-party site.
set -euo pipefail
repo=$(cd -- "$(dirname -- "$0")/../.." && pwd)
project_dir=$(realpath -- "$1")
project=studiora-m1-native-workshop
[[ $(basename -- "$project_dir") == "$project" ]]
shopt -s nullglob
themes=("$project_dir"/exports/"$project"-wordpress-theme-*.zip)
contents=("$project_dir"/exports/"$project"-wordpress-content-*.zip)
[[ ${#themes[@]} == 1 && ${#contents[@]} == 1 ]]
work=$(mktemp -d)
run_name="studiora-m1-stock-${GITHUB_RUN_ID:-$$}-${GITHUB_RUN_ATTEMPT:-1}"
export STUDIORA_EXPORT_ZIP="${themes[0]}"
export STUDIORA_PLUGIN_DIR="$repo/internal/adapters/targets/wordpress/companion/studiora"
export STUDIORA_FRESH_PORT=18089
origin="http://127.0.0.1:$STUDIORA_FRESH_PORT"
compose=(docker compose -p "$run_name" -f "$repo/tests/fresh/compose.yml")
cleanup() {
  "${compose[@]}" down -v --remove-orphans >/dev/null 2>&1 || :
  rm -rf -- "$work"
}
trap cleanup EXIT
fail() { printf 'M1 fresh stock: %s\n' "$*" >&2; exit 1; }
wp() { "${compose[@]}" run --rm -T cli wp "$@"; }
python3 - "${contents[0]}" "$work" "$project" <<'PY'
from pathlib import Path, PurePosixPath
from shutil import copyfileobj
from sys import argv
from zipfile import ZipFile
src, dest, project = argv[1:]
root = PurePosixPath(project + "-content")
destination = Path(dest)
(destination / "media").mkdir(mode=0o755)
with ZipFile(src) as z:
    for i in z.infolist():
        p = PurePosixPath(i.filename)
        if p.is_absolute() or ".." in p.parts or i.flag_bits & 1:
            raise ValueError(f"Unexpected archive path: {i.filename}")
        if p == root / "content.xml":
            target = destination / "content.xml"
        elif len(p.parts) == 3 and p.parent == root / "media" and not i.is_dir():
            target = destination / "media" / p.name
        else:
            continue
        with z.open(i) as chunk, target.open("xb") as out:
            copyfileobj(chunk, out)
    if not (destination / "content.xml").is_file():
        raise ValueError("Missing exact portable content payload")
destination.chmod(0o755)
PY

"${compose[@]}" up -d --wait wordpress >/dev/null
ready=0
for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null "$origin/wp-admin/install.php"; then ready=1; break; fi
  sleep 1
done
[[ $ready == 1 ]] || fail "isolated stock WordPress did not start"
wp core install --url="$origin" --title='Native M1 import fixture' --admin_user=testadmin \
  --admin_password="$(python3 -c 'import secrets; print(secrets.token_urlsafe(20))')" \
  --admin_email=fixture@example.invalid --skip-email >/dev/null
wp theme install /exports/export.zip --activate >/dev/null
[[ $(wp eval 'echo wp_is_block_theme() ? "yes" : "no";') == yes ]] || fail "native export did not install as a stock block theme"
# Install the same official version without depending on the plugin metadata
# API at install time. A different archive is not an acceptable substitute.
importer=wordpress-importer.0.9.7.zip
curl -fsSL --retry 2 --retry-delay 2 --connect-timeout 12 --max-time 90 \
  "https://downloads.wordpress.org/plugin/$importer" -o "$work/$importer"
printf '%s  %s\n' d1b4d5c516351a5433fd98a58e1ff965c7822048d63de38840b6c7c506f422a6 "$work/$importer" | sha256sum -c -
"${compose[@]}" run --rm -T -v "$work:/content:ro" cli wp plugin install "/content/$importer" --activate >/dev/null
[[ $(wp plugin get wordpress-importer --field=version) == 0.9.7 ]] || fail "wrong WordPress Importer version"
before=$(wp option get show_on_front)
"${compose[@]}" run --rm -T -v "$work:/content:ro" cli wp import /content/content.xml \
  --authors=skip --rewrite_urls --source-dir=/content/media
[[ $(wp option get show_on_front) == "$before" ]] || fail "import altered the site's homepage preference"
ids=$(wp eval '
  $find = function ($slug) {
    $posts = get_posts(["post_type" => "page", "post_status" => "publish", "name" => $slug]);
    if (count($posts) !== 1) WP_CLI::error("Expected just one published page: " . $slug);
    return $posts[0]->ID;
  };
  printf("%d %d", $find("home"), $find("visit-the-workshop"));
')
read -r home_id child_id <<<"$ids"
[[ $home_id =~ ^[0-9]+$ && $child_id =~ ^[0-9]+$ ]] || fail "invalid native page IDs"
wp option update page_on_front "$home_id" >/dev/null
wp option update show_on_front page >/dev/null
wp rewrite structure "/%postname%/" --hard >/dev/null
child_url=$(wp eval "echo get_permalink((int) '$child_id');")
nav_url=$(wp eval '
  $matches = [];
  foreach (get_posts(["post_type" => "wp_navigation", "post_status" => "publish", "numberposts" => -1]) as $nav) {
    foreach (parse_blocks($nav->post_content) as $parent) {
      if (($parent["blockName"] ?? "") !== "core/navigation-submenu" || ($parent["attrs"]["label"] ?? "") !== "About") continue;
      foreach ($parent["innerBlocks"] as $child) {
        if (($child["blockName"] ?? "") === "core/navigation-link" && ($child["attrs"]["label"] ?? "") === "Visit the workshop")
          $matches[] = $child["attrs"]["url"] ?? "";
      }
    }
  }
  if (count($matches) !== 1) WP_CLI::error("expected one native About submenu link to the imported page");
  echo $matches[0];
')
[[ $child_url == "$origin/"* && $nav_url == "$origin/"* && $nav_url != *studiora.invalid* ]] || fail "guest URLs did not stay on the isolated stock install"
home=$(curl -fsSL "$origin/")
child=$(curl -fsSL "$child_url")
linked=$(curl -fsSL "$nav_url")
[[ $home == *'Native workshop copy refreshed without restarting'* && $child == *'Visit the workshop'* && $linked == *'Visit the workshop'* ]] ||
  fail "stock guest requests did not render the authored home and submenu page"
printf 'M1 stock: native-window theme and portable content installed; authored Home and published About submenu rendered.\n'
