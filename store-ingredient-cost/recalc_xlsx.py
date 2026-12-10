#!/usr/bin/env python3
"""Recalculate an .xlsx file in place with a local LibreOffice.

Usage: python3 recalc_xlsx.py <workbook.xlsx>
Requires soffice or libreoffice on PATH. The workbook is converted through
LibreOffice Calc so formula cells gain cached results; keep a copy if exact
OOXML preservation matters.
"""

import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def recalculate(path):
    path = Path(path).resolve()
    if not path.exists():
        raise FileNotFoundError(path)
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        raise RuntimeError("soffice/libreoffice not found on PATH; LibreOffice is required")
    with tempfile.TemporaryDirectory(prefix="recalc-xlsx-") as tmp:
        tmp = Path(tmp)
        source = tmp / path.name
        outdir = tmp / "out"
        profile = tmp / "profile"
        outdir.mkdir()
        profile.mkdir()
        shutil.copyfile(path, source)
        env = dict(os.environ)
        if not env.get("HOME") or not os.access(env["HOME"], os.W_OK):
            env["HOME"] = str(tmp)
        result = subprocess.run(
            [
                soffice,
                "--headless",
                f"-env:UserInstallation={profile.as_uri()}",
                "--convert-to",
                "xlsx",
                "--outdir",
                str(outdir),
                str(source),
            ],
            capture_output=True,
            text=True,
            timeout=180,
            env=env,
        )
        converted = outdir / path.name
        if result.returncode != 0 or not converted.exists():
            raise RuntimeError(
                f"LibreOffice recalculation failed: {result.stdout} {result.stderr}"
            )
        shutil.copyfile(converted, path)
    return path


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print(__doc__.strip())
        raise SystemExit(2)
    print(recalculate(sys.argv[1]))
