"""Reopen the exact installed Linux executable and read the saved canvas."""
import json
import os
from pathlib import Path
import subprocess
import sys

from close_smoke import TEXT, close_target, fixture_headings
from smoke import PROJECT, click, visible, wait

binary = Path(sys.argv[1]).resolve(strict=True)
if binary != Path("/usr/local/bin/studiora"):
    raise AssertionError(f"not the package's installed binary: {binary}")
project = Path(os.environ["STUDIORA_NATIVE_PROJECT_PARENT"]) / "studiora-native-bakery" / "design/site.json"
if TEXT not in fixture_headings(json.loads(project.read_text())):
    raise AssertionError("the edit from installed native close is absent from disk")

with open(sys.argv[2], "w", encoding="utf-8") as log:
    app = subprocess.Popen([str(binary)], stdout=log, stderr=log)
    try:
        click(PROJECT, prefix=True)
        click("Open Studio")
        wait(lambda n: n.name == TEXT and n.getRoleName() == "heading" and visible(n),
             "saved text in installed Linux canvas", timeout=20)
        if Path(f"/proc/{app.pid}/exe").resolve() != binary:
            raise AssertionError("the reopened process is not running the installed executable")
        display, window, event = close_target(app.pid)
        try:
            window.send_event(event, event_mask=0, propagate=False)
            display.sync()
        finally:
            display.close()
        if app.wait(timeout=25):
            raise AssertionError("reopened installed Linux app did not close normally")
    finally:
        if app.poll() is None:
            app.terminate()
            try:
                app.wait(timeout=8)
            except subprocess.TimeoutExpired:
                app.kill()
                app.wait()
print("Installed Linux Studiora reopened the exact saved heading in its native canvas and closed normally.", flush=True)
