"""Prove unseeded native project creation through the real folder chooser.

This fixture is only the first leg of M1. It does not certify the rest
of the uninterrupted native live-preview/import journey or a manual run.
"""

import json
import re
from pathlib import Path
import subprocess
import sys

import pyatspi
from Xlib import display

from close_smoke import click_at_visible_bounds, close_target, focus_x_window, send
from smoke import BUTTONS, click, info, visible, wait


NAME = "Studiora M1 Native Workshop"
FOLDER_PROMPT = "Where should the project folder go?"
SAVED_COPY = "A fresh native workshop from the actual folder chooser"
ENTRIES = {"entry", "text", "password text"}


def fill_named(pid, name, value):
    control = wait(lambda n: n.name == name and n.getRoleName() in ENTRIES and visible(n), name, timeout=16)
    focus_x_window(pid)
    if not control.queryComponent().grabFocus():
        click_at_visible_bounds(pid, name, ENTRIES)
    send("key", "--clearmodifiers", "ctrl+a")
    send("type", "--clearmodifiers", "--delay", "20", value)


def choose_native_folder(parent):
    click("Choose folder…")
    wait(lambda n: n.name == FOLDER_PROMPT and visible(n) and n.getRoleName() in {"dialog", "file chooser", "frame"},
         "native folder chooser with the Studiora title", timeout=20)
    # GTK's portal owns this window, not the Wails app. Its shortcut did
    # not realize the location entry in bare Xvfb. Navigate the actual
    # chooser using its Home shortcut and the named directory row instead.
    search = subprocess.check_output([
        "xdotool", "search", "--onlyvisible", "--name", "^" + re.escape(FOLDER_PROMPT) + "$",
    ], text=True, timeout=8).splitlines()
    if len(search) != 1:
        raise AssertionError("Expected exactly one visible OS folder chooser")
    xid = int(search[0])
    send("windowfocus", "--sync", str(xid))

    def in_chooser(node):
        current = node
        while current is not None:
            if current.name == FOLDER_PROMPT and current.getRoleName() in {"file chooser", "dialog", "frame"}:
                return True
            current = current.parent
        return False

    def point(name, roles):
        control = wait(lambda n: n.name == name and n.getRoleName() in roles and visible(n) and in_chooser(n),
                       f"{name} inside the native chooser", timeout=15)
        box = control.queryComponent().getExtents(pyatspi.WINDOW_COORDS)
        d = display.Display()
        try:
            geometry = d.create_resource_object("window", xid).get_geometry()
            x, y = box.x + box.width // 2, box.y + box.height // 2
            if box.width <= 0 or box.height <= 0 or not (0 <= x < geometry.width and 0 <= y < geometry.height):
                raise AssertionError(f"Native chooser control {name!r} has no usable bounds")
            send("mousemove", str(geometry.x + geometry.border_width + x),
                 str(geometry.y + geometry.border_width + y))
            send("click", "1")
        finally:
            d.close()

    point("Home", {"label", "push button", "list item"})
    point(parent.name, {"table cell", "label", "text", "list item"})
    point("Open", {"push button", "button"})

    def returned(n):
        return n.name in {"Change folder…", str(parent)} and visible(n)
    wait(returned, "the exact selected folder returned to the native wizard", timeout=20)
    wait(lambda n: n.name == str(parent) and visible(n), "selected native directory displayed in Studiora", timeout=12)


def select_starter(pid):
    roles = {"toggle button", "push button", "button", "disclosure triangle", "unknown"}
    expanded = wait(lambda n: n.name.startswith("Platform and starter") and n.getRoleName() in roles and visible(n),
                    "actionable platform and starter details", timeout=12)
    click_at_visible_bounds(pid, expanded.name, roles)
    field = wait(lambda n: n.name == "Starting point" and n.getRoleName() == "combo box" and visible(n),
                 "native starter selector", timeout=12)
    # Expand the actual accessible combo and choose the visible option; no
    # hidden default/DOM changes or direct file synthesis are allowed.
    if not field.queryComponent().grabFocus():
        click_at_visible_bounds(pid, "Starting point", {"combo box"})
    send("key", "--clearmodifiers", "alt+Down")
    click("Simple business", roles={"menu item", "list item", "option"}, timeout=12)


def disk_check(project):
    design = json.loads((project / "design/site.json").read_text())
    nodes = design.get("pages") or []
    return int(design.get("revision", 0)), SAVED_COPY in json.dumps(nodes, ensure_ascii=False)


def main():
    parent = Path(sys.argv[2]).resolve(strict=True)
    if not parent.is_dir() or any(parent.iterdir()):
        raise AssertionError("A new isolated empty folder is required")
    with Path(sys.argv[3]).open("w", encoding="utf-8") as log:
        app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
        try:
            click("New project")
            fill_named(app.pid, "Project name", NAME)
            choose_native_folder(parent)
            print("M1 first run: selected the isolated existing folder in the actual native chooser.", flush=True)
            select_starter(app.pid)
            click("Create and open editor")
            wait(lambda n: n.name == "What we do" and visible(n), "chosen starter in the real native canvas", timeout=25)
            (project,) = tuple(path for path in parent.iterdir() if path.is_dir())
            manifest = json.loads((project / "studiora.json").read_text())
            if manifest.get("name") != NAME:
                raise AssertionError(f"Unexpected native project name: {manifest.get('name')!r}")
            rev, found = disk_check(project)
            if found:
                raise AssertionError("Fresh project contains the later edit")
            # Select the app's actual native canvas heading, with the pointer
            # against the accessible bounds, before using its inspector.
            click_at_visible_bounds(app.pid, "What we do", {"heading", "text", "static"})
            fill_named(app.pid, "Text", SAVED_COPY)
            wait(lambda n: SAVED_COPY in info(n) and n.getRoleName() == "heading" and visible(n),
                 "complete authored heading", timeout=15)
            d, window, event = close_target(app.pid)
            try:
                window.send_event(event, event_mask=0, propagate=False)
                d.sync()
            finally:
                d.close()
            if app.wait(timeout=30):
                raise AssertionError("Native project did not close normally")
            final_revision, saved = disk_check(project)
            if not saved or final_revision <= rev:
                raise AssertionError("The native new-project edit was not durably saved")
            print("M1 first run: native wizard created the selected starter; a real typed edit survived normal close.", flush=True)
        finally:
            if app.poll() is None:
                app.terminate()
                try:
                    app.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    app.kill()
                    app.wait()


if __name__ == "__main__":
    main()
