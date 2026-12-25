"""Drive the real Wails WebKitGTK window through Linux accessibility."""

import json
import os
from pathlib import Path
import re
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener

import pyatspi

from live_edit_probe import LoopbackRedirect, has_guest_heading, saved_heading_revision, same_loopback_origin
import webkit_roles

webkit_roles.install()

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


def open_project():
    # The seeded project is in My projects. WebKit adds its folder to the
    # card's accessible name.
    click("My projects")
    click(PROJECT, prefix=True)
    click("Open Studio")


def live_address(node):
    if not visible(node):
        return None
    found = LOOPBACK.search(info(node))
    return found.group(0) if found else None


def guest_heading_at(url, heading, timeout):
    if not same_loopback_origin(url, url):
        raise AssertionError("The disposable WordPress preview is not a loopback URL")
    guest = Request(url, headers={"Cookie": "playground_auto_login_already_happened=1",
                                  "Cache-Control": "no-cache"})
    with build_opener(LoopbackRedirect()).open(guest, timeout=timeout) as response:
        if not same_loopback_origin(url, response.geturl()):
            raise AssertionError("The guest response moved away from the original preview address")
        return response.status == 200 and has_guest_heading(response.read().decode("utf-8"), heading)


def edit_running_site(app, url):
    from close_smoke import (editor_value, focus_editor, focus_x_window,
                             prepare_x_clipboard, send)

    original = "What we do"
    changed = "Fresh copy saved while WordPress is running"
    project = Path(os.environ["STUDIORA_NATIVE_PROJECT_PARENT"]) / "studiora-native-bakery/design/site.json"
    baseline = json.loads(project.read_text(encoding="utf-8"))["revision"]
    focus_x_window(app.pid)
    find = wait(lambda n: n.name == "Find an element" and visible(n), "Structure search during live preview")
    focus_editor(find, "Structure search during live preview")
    send("type", "--clearmodifiers", "--delay", "0", original)
    wait(lambda n: n == find and original in info(n), "native Structure search result", timeout=5)
    click("Heading: " + original)
    editor = wait(lambda n: n.name == "Text" and visible(n) and n.getState().contains(pyatspi.STATE_EDITABLE),
                  "native editable heading while live", timeout=12)
    focus_editor(editor, "native editor while live")
    prepare_x_clipboard(changed)
    send("key", "--clearmodifiers", "ctrl+a")
    send("key", "--clearmodifiers", "ctrl+v")
    wait(lambda n: n.name == "Text" and visible(n) and editor_value(n) == changed,
         "whole pasted heading while live", timeout=8)
    expiry = time.monotonic() + 45
    while time.monotonic() < expiry:
        if app.poll() is not None:
            raise AssertionError("The native app exited during the running-site edit")
        revision = saved_heading_revision(project, baseline, changed)
        if revision is not None:
            try:
                # Read the original guest endpoint, without opening another
                # session, pressing Restart or injecting into the live site.
                visible_heading = guest_heading_at(url, changed, timeout=5)
            except (URLError, TimeoutError):
                visible_heading = False
            if visible_heading:
                print(f"Native edit persisted revision {revision} and refreshed the original guest WordPress preview without restart.", flush=True)
                return
        time.sleep(0.35)
    raise AssertionError("The edited native Home heading did not reach disk and the original guest WordPress preview")



def main():
    # Launch native binary without a server/web bridge or alternate frontend.
    with open(sys.argv[2], "w", encoding="utf-8") as log:
        app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
        try:
            open_project()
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
                click("Back")
            if not url:
                raise AssertionError("Live preview stopped before its URL could be read")
            if not guest_heading_at(url, "What we do", timeout=15):
                raise AssertionError("The guest WordPress front page did not render the seeded heading")
            edit_running_site(app, url)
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
