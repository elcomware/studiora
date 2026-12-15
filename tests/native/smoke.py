"""Drive the real Wails WebKitGTK window through Linux accessibility."""

import re
import socket
import subprocess
import sys
import time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

import pyatspi

DESKTOP = pyatspi.Registry.getDesktop(0)
PROJECT = "Studiora Native Bakery"
LOOPBACK = re.compile(r"http://(?:127\.0\.0\.1|localhost):[0-9]+/?")
BUTTONS = {"push button", "button", "menu item", "link"}


def info(node):
    parts = [node.name, node.description]
    try:
        parts.append(node.queryText().getText(0, -1))
    except (NotImplementedError, RuntimeError, AttributeError):
        pass
    return " ".join(filter(None, parts))


def tree():
    pending = [DESKTOP]
    seen = set()
    while pending and len(seen) < 9000:
        item = pending.pop()
        try:
            if item is None or item in seen:
                continue
            seen.add(item)
            yield item
            pending.extend(item[i] for i in range(item.childCount - 1, -1, -1))
        except (RuntimeError, TypeError, AttributeError, IndexError):
            # A rerender can dispose a node while AT-SPI is reading it.
            continue


def wait(match, label, timeout=50):
    expiry = time.monotonic() + timeout
    while time.monotonic() < expiry:
        for node in tree():
            try:
                if match(node):
                    return node
            except (RuntimeError, AttributeError, TypeError):
                continue
        time.sleep(0.35)
    sample = []
    for node in tree():
        try:
            if node.name:
                sample.append(f"{node.getRoleName()}: {node.name}")
        except (RuntimeError, AttributeError):
            continue
    raise AssertionError(f"Timed out waiting for {label}; desktop: {sample[:100]}")


def visible(node):
    states = node.getState()
    return states.contains(pyatspi.STATE_SHOWING) and states.contains(pyatspi.STATE_VISIBLE)


def click(name, timeout=50, roles=BUTTONS, prefix=False):
    def matches(node):
        actual = (node.name or "").casefold()
        target = name.casefold()
        label_matches = actual.startswith(target + " ") if prefix else actual == target
        return label_matches and node.getRoleName() in roles and visible(node)
    control = wait(matches, name, timeout)
    action = control.queryAction()
    for index in range(action.nActions):
        if action.getName(index).lower() in {"click", "press", "activate", "jump"} and action.doAction(index):
            return
    raise AssertionError(f"No working native click action on {name}")


def live_address(node):
    if not visible(node):
        return None
    found = LOOPBACK.search(info(node))
    return found.group(0) if found else None


def main():
    # Launch native binary without a server/web bridge or alternate frontend.
    with open(sys.argv[2], "w", encoding="utf-8") as log:
        app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
        try:
            # WebKit includes the visible project folder in the recent button's accessible name.
            click(PROJECT, prefix=True)
            click("Open Studio")
            wait(lambda n: n.name == "What we do" and visible(n), "the real WebKit design canvas")
            click("Live preview")
            ready_or_download = wait(
                lambda n: n.name in {"Open live site", "Download now"} and visible(n),
                "the startup action or explicit permission for a cold runtime",
                timeout=370,
            )
            if ready_or_download.name == "Download now":
                click("Download now")
            opened = wait(
                lambda n: n.name == "Open live site" and visible(n),
                "the native toolbar's running site actions",
                timeout=370,
            )
            url = live_address(opened)
            if not url:
                # WebKit exposes the native pop-up button as a combo box.
                click("File", roles=BUTTONS | {"combo box"})
                click("Live preview", roles=BUTTONS)
                status = wait(live_address, "the live preview’s loopback address")
                url = live_address(status)
            if not url:
                raise AssertionError("Live preview stopped before its URL could be read")
            # Match the app's own readiness probe: request the public
            # front page without Playground trying to auto-log us in.
            guest = Request(url, headers={"Cookie": "playground_auto_login_already_happened=1"})
            with urlopen(guest, timeout=15) as response:
                page = response.read().decode("utf-8")
                if response.status != 200 or "What we do" not in page or 'id="wpadminbar"' in page:
                    raise AssertionError("The guest WordPress front page did not render the seeded starter")
            try:
                click("Stop", timeout=5)
            except AssertionError:
                click("Stop live site")
            address = urlsplit(url)
            for _ in range(18):
                try:
                    with socket.create_connection((address.hostname, address.port), timeout=2):
                        pass
                except ConnectionRefusedError:
                    print("Native WebKit canvas rendered; real WordPress preview started, served the design and stopped.")
                    return
                time.sleep(0.5)
            raise AssertionError("The preview server still responds after Stop")
        finally:
            if app.poll() is None:
                app.terminate()
                try:
                    app.wait(timeout=30)
                except subprocess.TimeoutExpired:
                    app.kill()
                    app.wait()


if __name__ == "__main__":
    main()
