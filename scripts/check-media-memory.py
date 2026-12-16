"""Measure only each isolated editor/export/live test process, not the compiler."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
STUDIO = ROOT / "internal" / "application" / "studio"
BUDGETS = {"editor": 150_000_000, "export": 250_000_000, "live": 150_000_000}
with tempfile.TemporaryDirectory(prefix="studiora-media-budget-") as directory:
    binary = str(Path(directory) / "studio.test")
    subprocess.run(["go", "test", "-tags", "server", "-c", "-o", binary, "./internal/application/studio"],
                   cwd=ROOT, check=True)
    for mode, limit in BUDGETS.items():
        env = {**os.environ, "STUDIORA_PROFILE_MEDIA": mode, "STUDIORA_STRICT_PERF": "1"}
        child = subprocess.Popen([binary, "-test.v", "-test.run", "^TestLargeMediaProfile$"],
                                 cwd=STUDIO, env=env)
        _, status, resource = os.wait4(child.pid, 0)
        child.returncode = os.waitstatus_to_exitcode(status)
        if child.returncode != 0:
            raise SystemExit(f"{mode} media profile failed: {child.returncode}")
        multiplier = 1 if sys.platform == "darwin" else 1024
        peak = resource.ru_maxrss * multiplier
        print(f"{mode}: {peak:,} peak process RSS bytes (limit {limit:,})", flush=True)
        if peak > limit:
            raise SystemExit(f"{mode} exceeds its backend memory budget")
