#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT_DIR/dist"
VERSION="$(python3 -c "import json; print(json.load(open('$ROOT_DIR/manifest.json'))['version'])")"

# Note: dist/ holds both WPJZB-URL-Remover-v<version>.zip and -cws.zip for the current release,
# while dist/archive/ keeps only standard WPJZB-URL-Remover-v*.zip (never *-cws.zip).
UNPACKED_ZIP="$DIST_DIR/WPJZB-URL-Remover-v${VERSION}.zip"
CWS_ZIP="$DIST_DIR/WPJZB-URL-Remover-v${VERSION}-cws.zip"

mkdir -p "$DIST_DIR"
rm -f "$UNPACKED_ZIP" "$CWS_ZIP"

python3 - "$ROOT_DIR" "$UNPACKED_ZIP" "$CWS_ZIP" << 'EOF'
import hashlib
import os
import sys
import zipfile

root_dir, unpacked_zip, cws_zip = sys.argv[1:4]
exclude_dirs = {".git", "dist", "keys", "scripts", "docs", "node_modules"}
exclude_files = {".gitignore", ".DS_Store", "Thumbs.db", "LICENSE", "CHROMEWEBSTORE.md", "PRIVACY.md"}
exclude_exts = (".pem", ".crx", ".zip", ".log")

runtime_files = []
for current_root, dirs, files in os.walk(root_dir):
    dirs[:] = sorted(d for d in dirs if d not in exclude_dirs and not d.startswith("."))
    for name in sorted(files):
        if name.startswith(".") or name in exclude_files or name.endswith(exclude_exts):
            continue
        full = os.path.join(current_root, name)
        rel = os.path.relpath(full, root_dir)
        runtime_files.append((full, rel))

with zipfile.ZipFile(unpacked_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for full, rel in runtime_files:
        zf.write(full, arcname=f"WPJZB-URL-Remover/{rel}")

with zipfile.ZipFile(cws_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for full, rel in runtime_files:
        if rel == "README.md":
            continue
        zf.write(full, arcname=rel)

for path in (unpacked_zip, cws_zip):
    with zipfile.ZipFile(path, "r") as zf:
        assert zf.testzip() is None, f"Corrupt archive: {path}"
    print(f"Packaged: {path} ({os.path.getsize(path)} bytes)")
EOF
