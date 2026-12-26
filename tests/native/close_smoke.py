"""Verify a real Linux Wails window-manager close preserves a pending edit."""

import json
import struct
import zlib
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
from time import monotonic, sleep

import pyatspi
from gi.repository import GLib
from Xlib import X, display, protocol

from smoke import BUTTONS, click, info, open_project, tree, visible, wait

TEXT = "Pending native edit saved on window close"
TYPED = "Native keyboard writing keeps the whole line"
FAILED_CLOSE = "Full text retained after the close write fails"
EXPANDED = "Unapplied expanded writing survives a native close attempt"
EXPANDED_SIGNAL = "Formatted draft kept privately across a native shutdown"
DISCARDED_DRAFT = "Discarded draft never becomes a recovery copy"
BLOCKED = "Your text is still here. Apply it or cancel this edit before closing."


def close_target(pid):
    d = display.Display()
    pid_atom = d.intern_atom("_NET_WM_PID")
    for window in d.screen().root.query_tree().children:
        try:
            properties = window.get_full_property(pid_atom, X.AnyPropertyType)
            name = window.get_wm_name() or ""
            if properties is not None and len(properties.value) and properties.value[0] == pid and "Studiora" in str(name):
                wm_protocols = d.intern_atom("WM_PROTOCOLS")
                wm_delete = d.intern_atom("WM_DELETE_WINDOW")
                if wm_delete in (window.get_wm_protocols() or []):
                    event = protocol.event.ClientMessage(
                        window=window, client_type=wm_protocols, data=(32, [wm_delete, X.CurrentTime, 0, 0, 0])
                    )
                    return d, window, event
        except Exception:
            # Another X client can disappear during the tree scan.
            continue
    d.close()
    raise AssertionError("Could not find the real Studiora window and WM_DELETE_WINDOW protocol")


def send(*args):
    subprocess.run(["xdotool", *args], check=True, timeout=8)


def focus_x_window(pid):
    # No window manager is installed on the Xvfb runner. Focus the actual
    # Wails window before delivering synthetic keyboard events to its controls.
    d, window, _ = close_target(pid)
    try:
        send("windowfocus", "--sync", str(window.id))
    finally:
        d.close()


def click_at_visible_bounds(pid, name, roles):
    control = wait(lambda n: (n.name or "").casefold() == name.casefold()
                            and n.getRoleName() in roles and visible(n), name, timeout=12)
    click_control_at_visible_bounds(pid, control, name)


def click_control_at_visible_bounds(pid, control, name):
    # WebKitGTK exposes the ribbon tab and dialog launcher to AT-SPI, but
    # neither has a working accessibility click action in bare Xvfb. Use
    # the real X pointer path with explicit client-to-window translation.
    rect = control.queryComponent().getExtents(pyatspi.WINDOW_COORDS)
    d, window, _ = close_target(pid)
    try:
        geometry = window.get_geometry()
        if rect.width <= 0 or rect.height <= 0:
            raise AssertionError(f"{name} has no on-screen bounds: {rect}")
        x = rect.x + rect.width // 2
        y = rect.y + rect.height // 2
        if not (0 <= x < geometry.width and 0 <= y < geometry.height):
            raise AssertionError(f"{name} is outside the visible window: {rect}")
        send("mousemove", str(geometry.x + geometry.border_width + x),
             str(geometry.y + geometry.border_width + y))
        send("click", "1")
    finally:
        d.close()



def named_visible(app, check):
    for node in tree():
        try:
            if check(node.name or "") and visible(node):
                return True
        except GLib.GError as error:
            # Changing tabs may retire a WebKit accessibility object while
            # the actual application remains alive. Never hide an app exit.
            if app.poll() is not None or "The application no longer exists" not in str(error):
                raise
    return False


def divider_gallery_case(app, binary, log, project, baseline):
    roles = BUTTONS | {"combo box", "toggle button"}
    click_at_visible_bounds(app.pid, "Elements", roles | {"page tab", "tab"})
    def visible_control(node, labels):
        return node.name in labels and node.getRoleName() in roles and visible(node)

    # Wait for an actionable control after the tab paints, not merely the
    # group landmark with the same name. Compact ribbons may use a drawer.
    entry = wait(lambda n: visible_control(n, {"Dividers gallery", "Dividers", "More groups"}),
                 "a visible Divider command or group", timeout=12).name
    if entry == "More groups":
        click_at_visible_bounds(app.pid, entry, roles)
        entry = wait(lambda n: visible_control(n, {"Dividers gallery", "Dividers"}),
                     "the Divider command or compact group", timeout=12).name
    if entry == "Dividers":
        click_at_visible_bounds(app.pid, entry, roles)
    click_at_visible_bounds(app.pid, "Dividers gallery", roles)
    click_at_visible_bounds(app.pid, "Double rule", roles)
    wait(lambda n: n.name == "Insert divider" and visible(n), "ready divider preview", timeout=12)
    if json.loads(project.read_text())["revision"] != baseline["revision"]:
        raise AssertionError("Previewing a divider unexpectedly wrote the project")
    click_at_visible_bounds(app.pid, "Insert divider", roles)
    expires = monotonic() + 12
    while named_visible(app, lambda name: name == "Insert divider") and monotonic() < expires:
        sleep(.15)
    if named_visible(app, lambda name: name == "Insert divider"):
        raise AssertionError("Applying the divider did not dismiss its gallery")
    d, window, event = close_target(app.pid)
    try:
        window.send_event(event, event_mask=0, propagate=False)
        d.sync()
    finally:
        d.close()
    if app.wait(timeout=25):
        raise AssertionError("Native close did not preserve the divider")
    saved = json.loads(project.read_text())
    if saved["revision"] <= baseline["revision"] or '"dividerStyle": "double"' not in json.dumps(saved):
        raise AssertionError("No exact double divider on disk after normal close")
    reopened = subprocess.Popen([binary], stdout=log, stderr=log)
    try:
        open_project()
        wait(lambda n: n.name == "Find an element" and visible(n), "reopened native Structure", timeout=15)
        if reopened.poll() is not None:
            raise AssertionError("The native project did not reopen")
        restored = json.loads(project.read_text())
        if '"dividerStyle": "double"' not in json.dumps(restored):
            raise AssertionError("Divider changed on native reopen")
    finally:
        if reopened.poll() is None:
            reopened.terminate()
            try:
                reopened.wait(timeout=8)
            except subprocess.TimeoutExpired:
                reopened.kill()
                reopened.wait()
    print("Native Divider gallery previewed without writing, inserted the double rule, and saved and reopened.", flush=True)


def canvas_link_case(app, project, baseline):
    # The first click selects the menu, the second opens the words of the link
    # for writing, and the next ones land on the link itself. WebKit reports none
    # of those to the editor, so only the frame can refuse to follow it.
    def in_canvas(node, roles):
        if node.getRoleName() not in roles or not visible(node):
            return False
        while node is not None:
            if node.getRoleName() == "document web" and node.name == "Design canvas":
                return True
            node = node.parent
        return False

    name = "About"
    link = wait(lambda n: n.name == name and in_canvas(n, {"link"}), "a menu link on the canvas", timeout=12)
    writing = lambda n: n.name == "Text" and n.getState().contains(pyatspi.STATE_EDITABLE) and in_canvas(n, {"entry", "text", "section"})
    for _ in range(2):
        click_control_at_visible_bounds(app.pid, link, name)
        sleep(1)
    wait(writing, f"the words of {name!r} open for writing", timeout=8)
    for _ in range(3):
        click_control_at_visible_bounds(app.pid, link, name)
        sleep(1)
    wait(writing, f"{name!r} still open for writing after clicks on the link", timeout=3)
    if json.loads(project.read_text())["revision"] != baseline["revision"]:
        raise AssertionError("Clicking a link changed the project")
    d, window, event = close_target(app.pid)
    try:
        window.send_event(event, event_mask=0, propagate=False)
        d.sync()
    finally:
        d.close()
    if app.wait(timeout=25):
        raise AssertionError("The window did not close normally after the clicks")
    print(f"Clicks on the canvas link {name!r} stayed in the text and never left the page.", flush=True)


def grid_nodes(value):
    if isinstance(value, dict):
        props = value.get("props") or {}
        if props.get("layout") == "grid" and value.get("type") == "group":
            yield value
        for nested in value.values():
            yield from grid_nodes(nested)
    elif isinstance(value, list):
        for nested in value:
            yield from grid_nodes(nested)


def open_ribbon_launcher(pid, launcher, group, roles):
    # Wait for the real launcher or an actionable folded group. The
    # simultaneously present toolbar landmarks and headings are not buttons.
    folds = BUTTONS | {"toggle button"}
    opened = set()
    while True:
        control = wait(lambda n: visible(n) and (
            n.name == launcher and n.getRoleName() in roles or
            n.name in {group, "More groups"} - opened and n.getRoleName() in folds),
            f"{launcher} or its actionable folded group", timeout=12)
        name = control.name
        if name == launcher:
            click_at_visible_bounds(pid, name, roles)
            return
        click_at_visible_bounds(pid, name, folds)
        opened.add(name)


def grid_picker_case(app, binary, log, project, baseline):
    roles = BUTTONS | {"toggle button", "combo box"}
    click_at_visible_bounds(app.pid, "Container", roles | {"page tab", "tab"})
    open_ribbon_launcher(app.pid, "Add container…", "Layout boxes", roles)
    click_at_visible_bounds(app.pid, "Grid", roles)
    wait(lambda n: n.name == "Insert grid" and visible(n), "native grid picker", timeout=12)
    send("key", "Right", "Right", "Right", "Down", "Down", "Return")
    wait(lambda n: n.name == "4 × 3" and visible(n), "native 4 × 3 choice", timeout=12)
    if json.loads(project.read_text())["revision"] != baseline["revision"]:
        raise AssertionError("Choosing grid dimensions must not write to disk")
    click_at_visible_bounds(app.pid, "Insert grid", roles)
    expires = monotonic() + 12
    while named_visible(app, lambda name: name == "Insert grid") and monotonic() < expires:
        sleep(.15)
    if named_visible(app, lambda name: name == "Insert grid"):
        raise AssertionError("Inserting the grid did not dismiss the picker")
    d, window, event = close_target(app.pid)
    try:
        window.send_event(event, event_mask=0, propagate=False)
        d.sync()
    finally:
        d.close()
    if app.wait(timeout=25):
        raise AssertionError("Native close did not preserve the grid")

    def verify():
        saved = json.loads(project.read_text())
        grids = list(grid_nodes(saved))
        if saved["revision"] <= baseline["revision"] or len(grids) != 1:
            raise AssertionError("Exactly one new native grid must be saved")
        cell_props = [node.get("props", {}) for node in grids[0].get("children", [])]
        if grids[0]["props"].get("gridColumns") != "4" or grids[0]["props"].get("gridRows") != "3" or (
            len(cell_props) != 12 or any(p.get("gridCell") != "true" for p in cell_props)
        ):
            raise AssertionError("The native grid did not retain the twelve selected positions")

    verify()
    reopened = subprocess.Popen([binary], stdout=log, stderr=log)
    try:
        open_project()
        wait(lambda n: n.name == "Find an element" and visible(n), "reopened native Structure", timeout=15)
        if reopened.poll() is not None:
            raise AssertionError("The native project did not reopen")
        verify()
    finally:
        if reopened.poll() is None:
            reopened.terminate()
            try:
                reopened.wait(timeout=8)
            except subprocess.TimeoutExpired:
                reopened.kill()
                reopened.wait()
    print("Native keyboard grid preview wrote nothing; all twelve grid cells survived close and reopen.", flush=True)


def nested_list_case(app, binary, log, project, baseline):
    roles = BUTTONS | {"toggle button", "combo box"}
    tabs = roles | {"page tab", "tab"}
    def open_ribbon_command(tab, group, name):
        click_at_visible_bounds(app.pid, tab, tabs)

        def actionable(node, labels):
            return (node.name in labels and node.getRoleName() in roles and visible(node)
                    and node.getState().contains(pyatspi.STATE_SENSITIVE))

        # The WebKit tree may expose the group landmark and heading before
        # its commands paint. A label match alone is not an actionable menu.
        entry = wait(lambda n: actionable(n, {name, group, "More groups"}),
                     f"a visible {name} command or its compact group", timeout=12).name
        if entry == "More groups":
            click_at_visible_bounds(app.pid, entry, roles)
            entry = wait(lambda n: actionable(n, {name, group}),
                         f"{name} or its group in compact overflow", timeout=12).name
        if entry == group:
            click_at_visible_bounds(app.pid, entry, roles)
        wait(lambda n: actionable(n, {name}), f"actionable {name}", timeout=12)
        click_at_visible_bounds(app.pid, name, roles)

    open_ribbon_command("Elements", "Lists and quotes", "Add List")
    wait(lambda n: (n.name or "") in {"Second point", "Expand List", "List item: Second point"} and visible(n),
         "new list visible in the native editor", timeout=12)
    if not named_visible(app, lambda name: name == "List item: Second point") and named_visible(app, lambda name: name == "Expand List"):
        click("Expand List")
    if named_visible(app, lambda name: name == "List item: Second point"):
        click_at_visible_bounds(app.pid, "List item: Second point", roles)
    else:
        click_at_visible_bounds(app.pid, "Second point", {"list item", "text", "static", "paragraph"})
    open_ribbon_command("Format", "List nesting", "Indent list item")
    wait(lambda n: n.name == "Outdent list item" and visible(n) and n.getState().contains(pyatspi.STATE_SENSITIVE),
         "activated native Outdent", timeout=12)

    def check(value):
        if isinstance(value, dict):
            if value.get("type") == "list":
                items = value.get("children") or []
                if len(items) == 1 and (items[0].get("props") or {}).get("text") == "First point":
                    nested = items[0].get("children") or []
                    if len(nested) == 1 and nested[0].get("type") == "list":
                        leaves = nested[0].get("children") or []
                        if [((leaf.get("props") or {}).get("text")) for leaf in leaves] == ["Second point"]:
                            return True
            return any(check(child) for child in value.values())
        return isinstance(value, list) and any(check(child) for child in value)

    d, window, event = close_target(app.pid)
    try:
        window.send_event(event, event_mask=0, propagate=False)
        d.sync()
    finally:
        d.close()
    if app.wait(timeout=25):
        raise AssertionError("Native close did not preserve the nested list")
    saved = json.loads(project.read_text())
    if saved["revision"] <= baseline["revision"] or not check(saved):
        raise AssertionError("The saved nested list changed text or placement")
    reopened = subprocess.Popen([binary], stdout=log, stderr=log)
    try:
        open_project()
        wait(lambda n: (n.name or "") == "Second point" and visible(n), "reopened native nested item", timeout=15)
        if reopened.poll() is not None or not check(json.loads(project.read_text())):
            raise AssertionError("The native nested item did not survive reopen")
    finally:
        if reopened.poll() is None:
            reopened.terminate()
            try:
                reopened.wait(timeout=8)
            except subprocess.TimeoutExpired:
                reopened.kill()
                reopened.wait()
    print("Native list indent kept both items and the nesting across close and reopen.", flush=True)


def heading_values(value):
    if isinstance(value, dict):
        if value.get("type") == "heading":
            yield value.get("props") or {}
        for child in value.values():
            yield from heading_values(child)
    elif isinstance(value, list):
        for child in value:
            yield from heading_values(child)


def fixture_headings(value):
    return (props.get("text") for props in heading_values(value))


def type_expanded_heading(value):
    click("Expand editor")
    wait(lambda n: n.name == "Text" and visible(n)
                    and n.getState().contains(pyatspi.STATE_EDITABLE)
                    and n.getState().contains(pyatspi.STATE_FOCUSED), "focused expanded writer")
    send("key", "--clearmodifiers", "ctrl+a")
    send("type", "--clearmodifiers", "--delay", "0", value)
    wait(lambda n: n.name == "Text" and visible(n) and value in info(n), "unapplied expanded writing")


def expanded_shutdown(app, project, original):
    history = project.parent / "history"
    type_expanded_heading(DISCARDED_DRAFT)
    click("Cancel")
    wait(lambda n: n.name == "Expand editor" and n.getRoleName() in BUTTONS and visible(n),
         "inspector after cancelling expanded writing")
    if project.read_bytes() != original or any(
        DISCARDED_DRAFT in path.read_text() for path in history.glob("*.json")
    ):
        raise AssertionError("Cancelling expanded writing persisted the discarded draft")

    type_expanded_heading(EXPANDED_SIGNAL)
    send("key", "--clearmodifiers", "ctrl+a")
    sleep(.15)
    click_at_visible_bounds(app.pid, "Bold", BUTTONS | {"toggle button"})
    # Let the native input and formatting events reach the writer before signaling.
    sleep(1.5)
    if project.read_bytes() != original:
        raise AssertionError("Expanded writing changed site.json before shutdown")
    print("Native expanded writer contains a formatted, unapplied draft before SIGTERM.", flush=True)
    app.send_signal(signal.SIGTERM)
    try:
        if app.wait(timeout=8) != 0:
            raise AssertionError("SIGTERM did not exit with a clean private recovery")
    except subprocess.TimeoutExpired as exc:
        receipt(project, "SIGTERM left the expanded draft blocked in the live app", EXPANDED_SIGNAL)
        raise AssertionError("SIGTERM did not exit while the unapplied expanded writer was open") from exc
    if project.read_bytes() != original:
        raise AssertionError("Native shutdown replaced site.json instead of writing private history")

    versions = [json.loads(path.read_text()) for path in history.glob("*.json")]
    if any(DISCARDED_DRAFT in json.dumps(version) for version in versions):
        raise AssertionError("Native recovery contained unrelated discarded writing")
    if not any(version.get("draft") is True and version.get("interrupted") is True and exact_expanded_value(version.get("design")) for version in versions):
        raise AssertionError("Private history did not contain the complete formatted writer draft")
    print("Native SIGTERM kept plain and bold expanded writing privately without changing saved project bytes.", flush=True)


# WebKitGTK may include the entry's current value in its accessible name.
# Scope the match to the visible hex entry, not any palette button or text.
HEX_COLOUR_FIELD = re.compile(r"Hex code(?: #[0-9a-fA-F]{6})?")


def is_hex_colour_field(node):
    return (node.getRoleName() in {"entry", "text"} and visible(node)
            and any(HEX_COLOUR_FIELD.fullmatch((label or "").strip())
                    for label in (node.name, node.description, info(node))))


def expanded_hard_stop(app, binary, log, project, baseline):
    original = project.read_bytes()
    private = Path(os.environ["XDG_CONFIG_HOME"]) / "studiora" / "writer-recovery"
    canceled = "Canceled private writer checkpoint must not reappear"
    recover = "Native hard-stop checkpoint stays private until explicit Save"
    ink = {"slug": "custom-285179", "name": "#285179", "value": "#285179"}
    ink_rich = f'<span data-color="{ink["slug"]}">{recover}</span>'

    def records(plain):
        found = []
        for path in private.glob("*/*.json"):
            try:
                item = json.loads(path.read_text())
            except FileNotFoundError:
                continue
            if item.get("plain") == plain:
                found.append((path, item))
        return found

    def wait_record(plain, rich=None, colours=None):
        end = monotonic() + 16
        while monotonic() < end:
            for path, item in records(plain):
                if (rich is None or item.get("rich") == rich) and (colours is None or item.get("colours") == colours):
                    if (path.stat().st_mode & 0o777) != 0o600:
                        raise AssertionError("Native checkpoint was not owner-only")
                    return
            sleep(.1)
        raise AssertionError("Timed out waiting for the exact private writer checkpoint")

    type_expanded_heading(canceled)
    wait_record(canceled)
    click("Cancel")
    end = monotonic() + 10
    while records(canceled) and monotonic() < end:
        sleep(.1)
    if records(canceled) or project.read_bytes() != original:
        raise AssertionError("An explicit Cancel retained the writer copy or changed site.json")

    type_expanded_heading(recover)
    send("key", "--clearmodifiers", "ctrl+a")
    sleep(.15)
    click_at_visible_bounds(app.pid, "Colour of the selected words", BUTTONS)
    click_at_visible_bounds(app.pid, "Custom colour: Colour of the selected words", BUTTONS)
    field = wait(is_hex_colour_field, "visible colour hex field")
    click_control_at_visible_bounds(app.pid, field, "Hex code")
    wait(lambda n: is_hex_colour_field(n) and n.getState().contains(pyatspi.STATE_FOCUSED),
         "focused colour hex field")
    send("key", "--clearmodifiers", "ctrl+a")
    send("type", "--clearmodifiers", "--delay", "0", ink["value"])
    wait(lambda n: is_hex_colour_field(n) and editor_value(n) == ink["value"],
         "exact typed colour hex value")
    send("key", "--clearmodifiers", "Return")
    wait_record(recover, ink_rich, [ink])
    if project.read_bytes() != original:
        raise AssertionError("Native checkpoint wrote the primary design")
    app.kill()
    if app.wait(timeout=8) != -signal.SIGKILL:
        raise AssertionError("The disposable GUI fixture did not terminate abruptly")
    print("Hard stop preserved the precise text colour privately; Cancel removed its own copy.", flush=True)

    reopened = subprocess.Popen([binary], stdout=log, stderr=log)
    try:
        open_project()
        wait(lambda n: n.getRoleName() == "heading" and visible(n) and n.name == "What we do",
             "original saved canvas heading", timeout=15)
        click_at_visible_bounds(reopened.pid, "Review recovered writing", BUTTONS)
        wait(lambda n: n.name == "Recovered text" and visible(n) and recover in info(n),
             "native read-only writer checkpoint")
        click_at_visible_bounds(reopened.pid, "Review on canvas", BUTTONS)
        wait(lambda n: n.getRoleName() == "heading" and visible(n) and n.name == recover,
             "recovered writer heading in native canvas", timeout=12)
        if project.read_bytes() != original:
            raise AssertionError("Review silently replaced the saved design")
        click_at_visible_bounds(reopened.pid, "Save recovered writing", BUTTONS)
        end = monotonic() + 12
        while monotonic() < end:
            saved = json.loads(project.read_text())
            if (saved["revision"] > baseline["revision"] and any(
                props.get("text") == recover and props.get("rich") == ink_rich
                for props in heading_values(saved)
            ) and ink in saved["tokens"]["colors"] and not records(recover)):
                print("Native reopened the private checkpoint; only explicit Save committed and cleared it.", flush=True)
                return
            sleep(.1)
        raise AssertionError("Explicit native recovery save did not preserve formatting and clear the slot")
    finally:
        if reopened.poll() is None:
            reopened.terminate()
            try:
                reopened.wait(timeout=8)
            except subprocess.TimeoutExpired:
                reopened.kill()
                reopened.wait()


def exact_expanded_value(value):
    return any(props.get("text") == EXPANDED_SIGNAL and props.get("rich") == f"<strong>{EXPANDED_SIGNAL}</strong>"
               for props in heading_values(value))


def focus_editor(node, description):
    if not node.queryComponent().grabFocus():
        raise AssertionError(f"Could not focus the {description}")
    wait(lambda n: n == node and n.getState().contains(pyatspi.STATE_FOCUSED), description + " focus", timeout=5)


def editor_value(node):
    try:
        return node.queryText().getText(0, -1).strip()
    except (AttributeError, NotImplementedError, RuntimeError):
        return ""


def prepare_x_clipboard(text):
    # One input event, rather than a burst of keys while React redraws.
    subprocess.run(["xclip", "-selection", "clipboard"], input=text, text=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=4)


def screenshot(name):
    directory = os.environ.get("STUDIORA_NATIVE_DIAGNOSTICS")
    if not directory:
        return
    try:
        root_dir = Path(directory)
        root_dir.mkdir(parents=True, exist_ok=True)
        d = display.Display()
        try:
            root = d.screen().root
            geometry = root.get_geometry()
            width, height = geometry.width, geometry.height
            data = root.get_image(0, 0, width, height, X.ZPixmap, 0xffffffff).data
            if len(data) != width * height * 4 or sys.byteorder != "little":
                raise ValueError("Expected the Xvfb runner's 32-bit little-endian pixel buffer")
            scanlines = []
            for offset in range(0, len(data), width * 4):
                row = data[offset:offset + width * 4]
                rgb = bytearray(width * 3)
                rgb[0::3], rgb[1::3], rgb[2::3] = row[2::4], row[1::4], row[0::4]
                scanlines.append(b"\x00" + rgb)
            def chunk(kind, payload):
                return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))
            (root_dir / f"{name}.png").write_bytes(
                b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">2I5B", width, height, 8, 2, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(b"".join(scanlines))) + chunk(b"IEND", b""))
        finally:
            d.close()
    except (AttributeError, OSError, RuntimeError, ValueError) as error:
        print(f"Could not collect the native diagnostic screenshot: {error}", flush=True)


def receipt(project, message, expected):
    current = json.loads(project.read_text())
    relevant = []
    for node in tree():
        try:
            if visible(node) and (node.getRoleName() in {"alert", "status", "dialog"} or node.name in {"Text", "Inspector", "Selection path", "Expand editor", "Element source", "Selected element actions"}):
                relevant.append((node.getRoleName(), node.name, editor_value(node)))
        except (AttributeError, RuntimeError, TypeError):
            continue
    print(f"{message}: revision={current['revision']} exact_text_on_disk={expected in json.dumps(current)} "
          f"visible_controls={relevant[:20]}", flush=True)


def main():
    project = Path(os.environ["STUDIORA_NATIVE_PROJECT_PARENT"]) / "studiora-native-bakery" / "design/site.json"
    baseline = json.loads(project.read_text())
    with open(sys.argv[2], "w", encoding="utf-8") as log:
        app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
        try:
            open_project()
            pointer_only = "--canvas-pointer" in sys.argv[3:]
            initial_heading = "Say what you do in one line" if pointer_only else "What we do"
            wait(lambda n: n.name == initial_heading and n.getRoleName() == "heading" and visible(n), "canvas")
            focus_x_window(app.pid)
            if "--canvas-link" in sys.argv[3:]:
                canvas_link_case(app, project, baseline)
                return
            if "--nested-list" in sys.argv[3:]:
                nested_list_case(app, sys.argv[1], log, project, baseline)
                return
            if "--grid-picker" in sys.argv[3:]:
                grid_picker_case(app, sys.argv[1], log, project, baseline)
                return
            if "--divider-gallery" in sys.argv[3:]:
                divider_gallery_case(app, sys.argv[1], log, project, baseline)
                return
            if "--section-library" in sys.argv[3:]:
                click_at_visible_bounds(app.pid, "Components", BUTTONS | {"page tab", "tab", "toggle button"})
                open_ribbon_launcher(app.pid, "Section library…", "Ready-made sections",
                                     BUTTONS | {"combo box", "toggle button"})
                label = "Introduce your work"
                heading = lambda n: n.name == label and n.getRoleName() == "heading" and visible(n)
                wait(heading, "rendered ready-made hero preview")
                if json.loads(project.read_text())["revision"] != baseline["revision"]:
                    raise AssertionError("Opening the section preview wrote to the project")
                click_at_visible_bounds(app.pid, "Phone preview", BUTTONS | {"toggle button"})
                wait(heading, "phone section preview")
                click_at_visible_bounds(app.pid, "Insert section", BUTTONS)
                def canvas_heading(n):
                    if not heading(n):
                        return False
                    parent = n.parent
                    while parent is not None:
                        if parent.getRoleName() == "document web" and parent.name == "Design canvas":
                            return True
                        parent = parent.parent
                    return False
                wait(canvas_heading, "section inserted into the real native design canvas", timeout=15)
                d, window, event = close_target(app.pid)
                try:
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                finally:
                    d.close()
                if app.wait(timeout=25):
                    raise AssertionError("Native close did not persist the new section")
                saved = json.loads(project.read_text())
                if saved["revision"] <= baseline["revision"] or not any(
                    (n.get("props") or {}).get("sectionCategory") == "hero" and label in json.dumps(n)
                    for p in saved["pages"] for n in (p.get("nodes") or [])
                ):
                    raise AssertionError("No native ready-made section on disk after normal close")
                app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
                open_project()
                search = wait(lambda n: n.name == "Find an element" and visible(n), "reopened Structure search")
                focus_x_window(app.pid)
                focus_editor(search, "reopened Structure search")
                send("type", "--clearmodifiers", "--delay", "0", label)
                click("Heading: " + label, timeout=12)
                wait(canvas_heading, "ready-made section in reopened native canvas", timeout=15)
                print("Native WebKit section library previewed without writing, inserted a hero, saved and reopened it.", flush=True)
                return
            if pointer_only:
                # Separate from the close proof. The physical X click must
                # select a node in a preview whose sandbox still forbids scripts.
                heading = wait(lambda n: n.name == initial_heading and n.getRoleName() == "heading" and visible(n),
                               "the canvas heading")
                # WebKitGTK reports screen extents in client coordinates
                # under bare Xvfb. Take explicit window coordinates and
                # translate with the actual top-level X window origin.
                d, window, _ = close_target(app.pid)
                try:
                    geometry = window.get_geometry()
                    origin_x = geometry.x + geometry.border_width
                    origin_y = geometry.y + geometry.border_width
                finally:
                    d.close()
                rect = heading.queryComponent().getExtents(pyatspi.WINDOW_COORDS)
                x = origin_x + rect.x + rect.width // 2
                y = origin_y + rect.y + rect.height // 2
                canvas = wait(lambda n: n.name == "Design canvas" and n.getRoleName() == "document web"
                              and visible(n), "native canvas document", timeout=8)
                frame_rect = canvas.queryComponent().getExtents(pyatspi.WINDOW_COORDS)
                if not (frame_rect.x <= x - origin_x < frame_rect.x + frame_rect.width
                        and frame_rect.y <= y - origin_y < frame_rect.y + frame_rect.height):
                    raise AssertionError("Heading click is outside the visible native canvas")
                print(f"Pointer target {initial_heading!r} rect={rect} canvas={frame_rect} "
                      f"window-origin=({origin_x},{origin_y}) click=({x},{y})", flush=True)
                send("mousemove", str(x), str(y))
                screenshot("pointer-before")
                send("click", "1")
                def selected(n):
                    if n.name != "Text" or not visible(n):
                        return False
                    return editor_value(n) == initial_heading
                try:
                    wait(selected, "Inspector text matching the pointer-selected heading", timeout=10)
                except AssertionError:
                    receipt(project, "Pointer selection mismatch", initial_heading)
                    screenshot("pointer-after")
                    raise
                print(f"Physical X click selected {initial_heading!r} in the scriptless WebKit canvas and Inspector.")
                return
            # The section is selected through Structure so this close case
            # does not depend on the separate WebKit canvas-pointer bug.
            find = wait(lambda n: n.name == "Find an element" and visible(n), "Structure search")
            focus_editor(find, "Structure search")
            send("type", "--clearmodifiers", "--delay", "0", "What we do")
            wait(lambda n: n == find and "What we do" in info(n), "text entered into Structure search", timeout=5)
            # Search exposes matches even in collapsed layout groups.
            click("Heading: What we do")
            editor = wait(lambda n: n.name == "Text" and visible(n) and n.getState().contains(pyatspi.STATE_EDITABLE),
                          "editable heading field")
            if "--failed-close" in sys.argv[3:] or "--signal-recovery" in sys.argv[3:]:
                forced_stop = "--signal-recovery" in sys.argv[3:]
                history = project.parent / "history"
                if forced_stop:
                    # Preserve an available private recovery directory while
                    # denying only replacement of the current design file.
                    history.mkdir(exist_ok=True)
                focus_editor(editor, "Inspector heading editor for failed close")
                prepare_x_clipboard(FAILED_CLOSE)
                mode = project.parent.stat().st_mode & 0o777
                d, window, event = close_target(app.pid)
                try:
                    project.parent.chmod(mode & ~0o222)
                    send("key", "--clearmodifiers", "ctrl+a")
                    send("key", "--clearmodifiers", "ctrl+v")
                    if editor_value(editor) != FAILED_CLOSE:
                        wait(lambda n: n.name == "Text" and editor_value(n) == FAILED_CLOSE,
                             "full native draft before close", timeout=2)
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                    wait(lambda n: visible(n) and "Some edits could not be saved" in info(n),
                         "prompt after first failed close write", timeout=3)
                    if forced_stop:
                        app.send_signal(signal.SIGTERM)
                        try:
                            if app.wait(timeout=8) != 0:
                                raise AssertionError("Normal SIGTERM did not produce a clean recovery shutdown")
                        except subprocess.TimeoutExpired as exc:
                            raise AssertionError("Normal SIGTERM ignored while the recovery dialog was visible") from exc
                        copies = [json.loads(path.read_text()) for path in history.glob("*.json")]
                        if not any(version.get("draft") is True and FAILED_CLOSE in list(fixture_headings(version.get("design"))) for version in copies):
                            raise AssertionError("No durable, complete recovery copy was written before exit")
                        if json.loads(project.read_text())["revision"] != baseline["revision"]:
                            raise AssertionError("Recovery replaced the protected primary design")
                        print("Normal SIGTERM while prompting exited with the complete private recovery copy.", flush=True)
                        # Restore ordinary permissions for the reopened app;
                        # the preserved bytes are safe, but must be discoverable.
                        project.parent.chmod(mode)
                        app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
                        open_project()
                        wait(lambda n: n.getRoleName() == "heading" and visible(n) and n.name == "What we do",
                             "old saved heading is still visible, no automatic replacement", timeout=12)
                        wait(lambda n: n.name == "Review recovery copy" and n.getRoleName() in BUTTONS and visible(n),
                             "the latest interrupted native recovery is announced on reopen", timeout=14)
                        click_at_visible_bounds(app.pid, "Review recovery copy", BUTTONS)
                        wait(lambda n: n.getRoleName() == "heading" and visible(n) and n.name == FAILED_CLOSE,
                             "complete recovery is available to review in the real native canvas", timeout=12)
                        reviewed = json.loads(project.read_text())
                        if reviewed["revision"] != baseline["revision"] or FAILED_CLOSE in list(fixture_headings(reviewed)):
                            raise AssertionError("Review wrote the primary design without an explicit save")
                        focus_x_window(app.pid)
                        send("key", "--clearmodifiers", "ctrl+s")
                        end = monotonic() + 12
                        while monotonic() < end:
                            final = json.loads(project.read_text())
                            if final["revision"] > baseline["revision"] and FAILED_CLOSE in list(fixture_headings(final)):
                                print("Native recovery was announced, reviewed without writing, and applied only on Save.", flush=True)
                                return
                            sleep(.12)
                        raise AssertionError("Explicit native save did not apply the complete recovery")
                    click("Cancel")
                    if app.poll() is not None or json.loads(project.read_text())["revision"] != baseline["revision"]:
                        raise AssertionError("The failed close mutated the file or quit")
                    wait(lambda n: n.name == "Text" and editor_value(n) == FAILED_CLOSE,
                         "full retained edit after Cancel", timeout=3)
                    project.parent.chmod(mode)
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                finally:
                    project.parent.chmod(mode)
                    d.close()
                if app.wait(timeout=25) or FAILED_CLOSE not in project.read_text():
                    raise AssertionError("Normal close after restoring permissions did not save the draft")
                print("A failed native close offered early recovery, kept the full draft on Cancel, and saved on retry.")
                return
            if "--typed-save" in sys.argv[3:]:
                focus_editor(editor, "Inspector keyboard editor")
                send("key", "--clearmodifiers", "ctrl+a")
                send("type", "--clearmodifiers", "--delay", "35", TYPED)
                try:
                    wait(lambda n: n.name == "Text" and editor_value(n) == TYPED, "complete keyboard edit", timeout=5)
                    expiry = monotonic() + 8
                    while monotonic() < expiry:
                        current = json.loads(project.read_text())
                        if current["revision"] > baseline["revision"] and TYPED in json.dumps(current):
                            print("Normal-speed native keyboard input saved the complete Inspector edit.")
                            return
                        sleep(0.05)
                    raise AssertionError("Complete native keyboard edit did not reach disk")
                except AssertionError:
                    receipt(project, "Native keyboard persistence failed", TYPED)
                    screenshot("typed-after")
                    raise
            if "--expanded-hard-stop" in sys.argv[3:]:
                expanded_hard_stop(app, sys.argv[1], log, project, baseline)
                return
            if "--expanded-shutdown" in sys.argv[3:]:
                original = project.read_bytes()
                expanded_shutdown(app, project, original)
                app = subprocess.Popen([sys.argv[1]], stdout=log, stderr=log)
                open_project()
                wait(lambda n: n.getRoleName() == "heading" and visible(n) and n.name == "What we do",
                     "original heading before reviewing private expanded draft", timeout=12)
                click_at_visible_bounds(app.pid, "Review recovery copy", BUTTONS)
                wait(lambda n: n.getRoleName() == "heading" and visible(n) and n.name == EXPANDED_SIGNAL,
                     "recovered expanded heading in the real native canvas", timeout=12)
                if project.read_bytes() != original:
                    raise AssertionError("Review promoted the expanded draft without an explicit save")
                focus_x_window(app.pid)
                send("key", "--clearmodifiers", "ctrl+s")
                end = monotonic() + 12
                while monotonic() < end:
                    final = json.loads(project.read_text())
                    if final["revision"] > baseline["revision"] and exact_expanded_value(final):
                        print("Native expanded recovery was announced and reviewed; only Save wrote the formatted draft.", flush=True)
                        return
                    sleep(.12)
                raise AssertionError("Explicit native save did not preserve the reviewed expanded draft")
            if "--expanded-writer" in sys.argv[3:]:
                click("Expand editor")
                # The modal focuses its rich-text box on mount. Check the
                # focused editor rather than accidentally typing in Inspector.
                wait(lambda n: n.name == "Text" and visible(n)
                                and n.getState().contains(pyatspi.STATE_EDITABLE)
                                and n.getState().contains(pyatspi.STATE_FOCUSED), "focused expanded writer")
                send("key", "--clearmodifiers", "ctrl+a")
                send("type", "--clearmodifiers", "--delay", "0", EXPANDED)
                wait(lambda n: n.name == "Text" and visible(n) and EXPANDED in info(n), "unapplied expanded writing")
                d, window, event = close_target(app.pid)
                try:
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                    wait(lambda n: visible(n) and BLOCKED in info(n), "expanded writer close warning", timeout=15)
                    before_apply = json.loads(project.read_text())
                    if app.poll() is not None or before_apply["revision"] != baseline["revision"] or EXPANDED in json.dumps(before_apply):
                        raise AssertionError("Native close exited or wrote unapplied text instead of protecting the writer")
                    click("Apply text")
                    wait(lambda n: visible(n) and n.name == EXPANDED and n.getRoleName() == "heading", "applied heading")
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                finally:
                    d.close()
                if app.wait(timeout=25):
                    raise AssertionError("App did not exit normally after applying expanded writing")
                final = json.loads(project.read_text())
                if EXPANDED not in json.dumps(final) or final["revision"] <= baseline["revision"]:
                    raise AssertionError("Applied expanded writing did not reach disk")
                print("Native close protected unapplied expanded text, then saved it after Apply.")
                return
            if "--queued-native-keys" in sys.argv[3:]:
                # Native input may still be in the GTK-to-WebKit dispatch
                # queue after the window-manager close event reaches JS.
                # The prefix is already saved: the guard must not mistake
                # that acknowledgement for completion of the focused edit.
                first = "Pending "
                focus_editor(editor, "Inspector heading editor")
                send("key", "--clearmodifiers", "ctrl+a")
                send("type", "--clearmodifiers", "--delay", "0", first)
                send("key", "--clearmodifiers", "ctrl+s")
                deadline = monotonic() + 8
                while True:
                    written = json.loads(project.read_text())
                    if written["revision"] > baseline["revision"] and first in fixture_headings(written):
                        break
                    if monotonic() >= deadline:
                        raise AssertionError("Queued native key fixture could not acknowledge its exact prefix")
                    sleep(0.02)
                d, window, event = close_target(app.pid)
                try:
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                    sleep(0.14)
                    if app.poll() is not None:
                        raise AssertionError("Native close exited before the queued remainder could reach the focused editor")
                    send("type", "--clearmodifiers", "--delay", "0", TEXT[len(first):])
                finally:
                    d.close()
                if app.wait(timeout=25):
                    raise AssertionError("Native close failed after receiving the queued remainder")
                final = json.loads(project.read_text())
                if TEXT not in fixture_headings(final) or final["revision"] <= written["revision"]:
                    raise AssertionError(f"Native close lost queued keyboard text: {list(fixture_headings(final))!r}")
                print("Native close accepted queued keyboard text after dispatch and saved the complete heading.", flush=True)
                return
            # Studiora draws its own close button. Find it first: reading the
            # tree takes longer than the autosave that this check must beat.
            button = wait(lambda n: n.name == "Close window" and n.getRoleName() in BUTTONS and visible(n),
                          "Studiora's own close button") if "--window-button" in sys.argv[3:] else None
            d, window, event = close_target(app.pid)
            try:
                focus_editor(editor, "Inspector heading editor")
                fast = "--fast-close" in sys.argv[3:]
                send("key", "--clearmodifiers", "ctrl+a")
                if fast:
                    # Let immediate Save race the rest of the line. Preserve
                    # the paste-before-debounce case as a separate check.
                    first = "Pending "
                    send("type", "--clearmodifiers", "--delay", "0", first)
                    send("key", "--clearmodifiers", "ctrl+s")
                    send("type", "--clearmodifiers", "--delay", "0", TEXT[len(first):])
                    # Close as soon as the X keyboard burst ends. A retained
                    # AT-SPI entry can lag the active WebKit input after rapid
                    # edits. Polling it before close also removes the race.
                    started = monotonic()
                    before_close = json.loads(project.read_text())
                    if TEXT in json.dumps(before_close):
                        raise AssertionError("The entire fast edit was already on disk before the close request")
                else:
                    prepare_x_clipboard(TEXT)
                    started = monotonic()
                    send("key", "--clearmodifiers", "ctrl+v")
                    while monotonic() - started < 0.45 and editor_value(editor) != TEXT:
                        sleep(0.01)
                    if editor_value(editor) != TEXT:
                        receipt(project, "Plain close did not get the complete text", TEXT)
                        raise AssertionError("Expected the complete edit in the Inspector before requesting close")
                    # The ordinary paste check must beat its 600 ms debounce.
                    before_close = json.loads(project.read_text())
                    if before_close["revision"] != baseline["revision"] or monotonic() - started >= 0.55:
                        raise AssertionError("The close fixture did not send its request before the normal autosave")
                if button:
                    click_control_at_visible_bounds(app.pid, button, "Close window")
                else:
                    window.send_event(event, event_mask=0, propagate=False)
                    d.sync()
                if fast:
                    print(f"Fast close sent with full text pending, disk revision {before_close['revision']}, "
                          f"{1000 * (monotonic() - started):.1f} ms after key burst.", flush=True)
            finally:
                d.close()
            try:
                if app.wait(timeout=25):
                    raise AssertionError("App did not exit normally after the native close request")
            except subprocess.TimeoutExpired:
                receipt(project, "Native close request did not finish", TEXT)
                raise
            final = json.loads(project.read_text())
            if TEXT not in json.dumps(final) or final["revision"] <= before_close["revision"]:
                raise AssertionError(f"The native close did not persist the exact pending heading "
                                     f"(revision {before_close['revision']} → {final['revision']}; "
                                     f"headings before close={list(fixture_headings(before_close))[:8]!r}; "
                                     f"headings after exit={list(fixture_headings(final))[:8]!r})")
            print(("Fast real keyboard input and " if fast else "") +
                  f"{'the window bar close button' if button else 'normal native WM_DELETE_WINDOW'} saved the entire pending heading before exit "
                  f"(revision {before_close['revision']} → {final['revision']}).", flush=True)
        finally:
            if app.poll() is None:
                app.terminate()
                try:
                    app.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    app.kill()
                    app.wait()


if __name__ == "__main__":
    main()
