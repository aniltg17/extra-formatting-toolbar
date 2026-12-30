#!/usr/bin/env python3
"""Builds the add-on. The same source always gives the same file."""
import hashlib
import pathlib
import zipfile

root = pathlib.Path(__file__).resolve().parent
src = root / "src"
out = root / "extra-formatting-toolbar.xpi"

files = {p.relative_to(src).as_posix(): p for p in src.rglob("*") if p.is_file()}
files["LICENSE"] = root / "LICENSE"

with zipfile.ZipFile(out, "w") as xpi:
    for name in sorted(files):
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o644 << 16
        # Stored uncompressed: compressed output can differ between systems.
        xpi.writestr(info, files[name].read_bytes())

print(out.name, hashlib.sha256(out.read_bytes()).hexdigest())
