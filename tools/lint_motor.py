#!/usr/bin/env python3
"""Fiscal das fronteiras do motor. Uso: npm ci --prefix tools; python3 tools/lint_motor.py."""
from pathlib import Path
import subprocess


if __name__ == "__main__":
    script = Path(__file__).with_suffix(".js")
    raise SystemExit(subprocess.call(["node", str(script)]))
