"""Prove unseeded native project creation through the real folder chooser.

The same native app also runs the authored page, preview and export
journey before normal close. A clean stock import and manual run remain
separate gates.
"""

import json
import re
from pathlib import Path
import subprocess
import sys

import pyatspi
from Xlib import display

from close_smoke import click_at_visible_bounds, close_target, focus_x_window, send
from smoke import click, info, visible, wait
from m1_editor_leg import REFRESHED_HOME, PAGE_NAME, continue_m1, eventually, new_page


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

    def selected_row(node):
        if node.name != parent.name or not visible(node) or not in_chooser(node):
            return False
        row = node
        while row is not None and in_chooser(row):
            if row.getState().contains(pyatspi.STATE_SELECTED):
                return True
            row = row.parent
        return False

    wait(selected_row, "the uniquely named sandbox directory is selected in GTK", timeout=12)
    point("Open", {"push button", "button"})
    wait(lambda n: n.name == "Change folder…" and visible(n),
         "the wizard acknowledges a returned directory", timeout=20)
    # WebKit does not reliably expose the adjacent static path span to
    # AT-SPI. Verify the folder identity from actual output on disk below,
    # not from that accessibility label or from a seeded fixture.


def select_starter(pid):
    roles = {"toggle button", "push button", "button", "disclosure triangle", "unknown"}
    expanded = wait(lambda n: n.name.startswith("Platform and starter") and n.getRoleName() in roles and visible(n),
                    "actionable platform and starter details", timeout=12)
    click_at_visible_bounds(pid, expanded.name, roles)
    field = wait(lambda n: n.name == "Starting point" and n.getRoleName() == "combo box" and visible(n),
                 "native starter selector", timeout=12)
    # WebKit's GTK combo takes keyboard selection directly and does not
    # necessarily expose any popup option. The visible wizard summary
    # identifies both the actual starter and target before creation.
    def selected_summary(node):
        return visible(node) and (node.name or "").startswith("Platform and starter") and "WordPress · Simple business" in info(node)

    if not field.queryComponent().grabFocus():
        click_at_visible_bounds(pid, "Starting point", {"combo box"})
    send("key", "--clearmodifiers", "alt+Down")
    wait(selected_summary, "wizard summary confirms WordPress and Simple business", timeout=12)


def disk_check(project, phrase=SAVED_COPY):
    design = json.loads((project / "design/site.json").read_text())
    nodes = design.get("pages") or []
    return int(design.get("revision", 0)), phrase in json.dumps(nodes, ensure_ascii=False)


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
            print("M1 first run: GTK selected the named directory and the wizard acknowledged it.", flush=True)
            select_starter(app.pid)
            click("Create and open editor")
            wait(lambda n: n.name == "What we do" and visible(n), "chosen starter in the real native canvas", timeout=25)
            project = parent / "studiora-m1-native-workshop"
            if not project.is_dir() or list(parent.iterdir()) != [project]:
                raise AssertionError("First-run project was not created in the exact selected sandbox directory")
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
            eventually(lambda: disk_check(project)[1], "first-run home edit saved before continuing")
            print("M1 first run: exact folder, real starter and authored home edit are verified; continuing the same window.", flush=True)
            edited_revision = continue_m1(app, project, SAVED_COPY)
            d, window, event = close_target(app.pid)
            try:
                window.send_event(event, event_mask=0, propagate=False)
                d.sync()
            finally:
                d.close()
            if app.wait(timeout=30):
                raise AssertionError("Native project did not close normally")
            final_revision, saved = disk_check(project, REFRESHED_HOME)
            if (not saved or final_revision < edited_revision or final_revision <= rev
                    or (new_page(project) or {}).get("status") != "publish"):
                raise AssertionError("The native new-project edit was not durably saved")
            # Start a genuinely new native process against the same disposable profile.
            app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
            click(NAME, prefix=True)
            click("Open Studio")
            wait(lambda n: n.name == REFRESHED_HOME and n.getRoleName() == "heading" and visible(n),
                 "updated Home restored after reopening", timeout=20)
            click(PAGE_NAME, roles={"push button", "button"})
            wait(lambda n: n.name == f"Structure: {PAGE_NAME}" and n.getRoleName() == "heading" and visible(n),
                 "published child selected in the editor after reopening", timeout=15)
            d, window, event = close_target(app.pid)
            try:
                window.send_event(event, event_mask=0, propagate=False)
                d.sync()
            finally:
                d.close()
            if app.wait(timeout=30):
                raise AssertionError("The reopened native app did not close normally")
            print("M1 first run: exact directory, live edit, normal close and fresh native reopen verified.", flush=True)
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
