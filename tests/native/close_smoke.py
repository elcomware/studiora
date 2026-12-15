"""Verify a real Linux Wails window-manager close preserves a pending edit."""

import json
import os
from pathlib import Path
import subprocess
import sys
from time import monotonic, sleep

import pyatspi
from Xlib import X, display, protocol

from smoke import BUTTONS, PROJECT, click, info, tree, visible, wait

TEXT = "Pending native edit saved on window close"
EXPANDED = "Unapplied expanded writing survives a native close attempt"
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


def receipt(project, message, expected):
    current = json.loads(project.read_text())
    relevant = []
    for node in tree():
        try:
            if visible(node) and (node.getRoleName() in {"alert", "status", "dialog"} or node.name == "Text"):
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
            click(PROJECT, prefix=True)
            click("Open Studio")
            pointer_only = "--canvas-pointer" in sys.argv[3:]
            initial_heading = "Say what you do in one line" if pointer_only else "What we do"
            wait(lambda n: n.name == initial_heading and n.getRoleName() == "heading" and visible(n), "canvas")
            focus_x_window(app.pid)
            if pointer_only:
                # Separate from the close proof. The physical X click must
                # select a node in a preview whose sandbox still forbids scripts.
                heading = wait(lambda n: n.name == initial_heading and n.getRoleName() == "heading" and visible(n),
                               "the canvas heading")
                rect = heading.queryComponent().getExtents(pyatspi.DESKTOP_COORDS)
                x, y = rect.x + rect.width // 2, rect.y + rect.height // 2
                canvas = wait(lambda n: n.name == "Design canvas" and n.getRoleName() == "document web"
                              and visible(n), "native canvas document", timeout=8)
                frame_rect = canvas.queryComponent().getExtents(pyatspi.DESKTOP_COORDS)
                print(f"Pointer target {initial_heading!r} rect={rect} canvas={frame_rect} click=({x},{y})", flush=True)
                send("mousemove", str(x), str(y), "click", "1")
                def selected(n):
                    if n.name != "Text" or not visible(n):
                        return False
                    return editor_value(n) == initial_heading
                try:
                    wait(selected, "Inspector text matching the pointer-selected heading", timeout=10)
                except AssertionError:
                    receipt(project, "Pointer selection mismatch", initial_heading)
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
            d, window, event = close_target(app.pid)
            try:
                focus_editor(editor, "Inspector heading editor")
                send("key", "--clearmodifiers", "ctrl+a")
                prepare_x_clipboard(TEXT)
                started = monotonic()
                send("key", "--clearmodifiers", "ctrl+v")
                while monotonic() - started < 0.45 and editor_value(editor) != TEXT:
                    sleep(0.01)
                if editor_value(editor) != TEXT:
                    receipt(project, "Plain close did not get the complete text", TEXT)
                    raise AssertionError("Expected the complete edit in the Inspector before requesting close")
                # The default debounce is 600 ms. Fail instead of claiming
                # a close-save if this runner let ordinary autosave finish.
                before_close = json.loads(project.read_text())
                if before_close["revision"] != baseline["revision"] or monotonic() - started >= 0.55:
                    raise AssertionError("The close fixture did not send its request before the normal autosave")
                window.send_event(event, event_mask=0, propagate=False)
                d.sync()
            finally:
                d.close()
            try:
                if app.wait(timeout=25):
                    raise AssertionError("App did not exit normally after the native close request")
            except subprocess.TimeoutExpired:
                receipt(project, "Native close request did not finish", TEXT)
                raise
            final = json.loads(project.read_text())
            if TEXT not in json.dumps(final) or final["revision"] <= baseline["revision"]:
                raise AssertionError("The pending native edit did not reach disk")
            print("Normal native WM_DELETE_WINDOW saved the pending heading before exit.")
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
