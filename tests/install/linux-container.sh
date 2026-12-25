#!/usr/bin/env bash
# Installs a Studiora package on a stock distribution image with that
# distribution's own package manager, then edits, closes and reopens a project
# in the native window.
#
#   [BUILD_TAGS=production,gtk3] linux-container.sh <image> <package file>
#
# A container shares the host's kernel and has no desktop session of its own,
# so this proves dependencies, start-up and saving, not menus or graphics.
set -euo pipefail

if [ "${1-}" != --inside ]; then
  image=$1 package=$(realpath "$2")
  repo=$(realpath "$(dirname "$0")/../..")
  root=$(mktemp -d)
  export XDG_CONFIG_HOME="$root/config" XDG_CACHE_HOME="$root/cache" STUDIORA_NATIVE_PROJECT_PARENT="$root/projects"
  mkdir -p "$STUDIORA_NATIVE_PROJECT_PARENT"
  (cd "$repo" && GOCACHE=$(go env GOCACHE) go test -tags "native_smoke,${BUILD_TAGS:-production}" -count=1 ./tests/native)
  # WebKit makes its own sandbox, which a container's default profile forbids.
  exec docker run --rm --privileged --shm-size=1g \
    -v "$repo/tests:/tests:ro" -v "$package:/package/$(basename "$package"):ro" -v "$root:$root" \
    -e XDG_CONFIG_HOME -e XDG_CACHE_HOME -e STUDIORA_NATIVE_PROJECT_PARENT \
    "$image" bash /tests/install/linux-container.sh --inside "/package/$(basename "$package")"
fi

package=$2
. /etc/os-release
retry() { for try in 1 2 3; do "$@" && return 0; sleep 10; done; return 1; }
# The package goes in first and alone, so a dependency it forgot to name
# cannot be hidden by the test tools.
case " $ID ${ID_LIKE-} " in
  *" debian "*)
    export DEBIAN_FRONTEND=noninteractive
    retry apt-get update -q
    retry apt-get install -qy --no-install-recommends "$package" >/dev/null
    ;;
  *" fedora "*) retry dnf install -qy "$package" ;;
  *suse*) retry zypper -nq install --allow-unsigned-rpm --no-recommends "$package" ;;
  *" arch "*) retry pacman -Syu --noconfirm --noprogressbar >/dev/null; retry pacman -U --noconfirm --noprogressbar "$package" >/dev/null ;;
  *) echo "no package manager known for $ID" >&2; exit 1 ;;
esac
binary=$(command -v studiora)
if ldd "$binary" | grep 'not found'; then echo "$PRETTY_NAME lacks a library the package does not ask for" >&2; exit 1; fi
test -f /usr/share/applications/com.elcomware.studiora.desktop

case " $ID ${ID_LIKE-} " in
  *" debian "*) retry apt-get install -qy xvfb xauth dbus-x11 at-spi2-core python3-pyatspi python3-xlib xdotool xclip fonts-dejavu-core >/dev/null ;;
  *" fedora "*) retry dnf install -qy xorg-x11-server-Xvfb xorg-x11-xauth dbus-x11 dbus-daemon at-spi2-core python3-pyatspi python3-xlib xdotool xclip dejavu-sans-fonts ;;
  *suse*) retry zypper -nq install /usr/bin/xvfb-run /usr/bin/xauth /usr/bin/dbus-run-session /usr/bin/dbus-daemon /usr/bin/xdotool /usr/bin/xclip at-spi2-core python3-atspi python3-python-xlib dejavu-fonts ;;
  *" arch "*) retry pacman -S --noconfirm --noprogressbar xorg-server-xvfb xorg-xauth dbus at-spi2-core python-atspi python-xlib xdotool xclip ttf-dejavu >/dev/null ;;
esac
export GTK_A11Y=atspi ACCESSIBILITY_ENABLED=1 GDK_BACKEND=x11 LIBGL_ALWAYS_SOFTWARE=1 PYTHONDONTWRITEBYTECODE=1
window() {
  local script=$1 log=$2
  if ! xvfb-run -a -s "-screen 0 1600x1000x24" dbus-run-session -- /usr/bin/python3 "/tests/native/$script" "$binary" "$log"; then
    tail -n 60 "$log"
    return 1
  fi
}
window close_smoke.py /tmp/close.log
window installed_reopen.py /tmp/reopen.log
echo "Package verified on $PRETTY_NAME: installed, edited, saved, closed and reopened."
