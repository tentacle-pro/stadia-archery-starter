#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(node -p "require('./package.json').version")"
OUT_DIR="$ROOT_DIR/release"
OUT_ZIP="$OUT_DIR/stadiawave-starter-v${VERSION}.zip"
mkdir -p "$OUT_DIR"

python3 - "$ROOT_DIR" "$OUT_ZIP" <<'PY'
import os
import sys
import zipfile

root_dir = sys.argv[1]
out_zip = sys.argv[2]

exclude_dirs = {'node_modules', '.git', 'dist', 'release', '.wrangler'}
exclude_files = {'.DS_Store', '.env', 'wrangler.jsonc'}
# Keep student publish client (scripts/publish.mjs, publish/shared.mjs, .publish.example),
# exclude maintainer-only Worker gateway & team token generator files.
exclude_relpaths = {
    'scripts/team-cards.mjs',
    'publish/worker.mjs',
    'publish/gallery.mjs',
    'publish/README.md',
}
top_folder = 'stadiawave-starter'
file_count = 0

with zipfile.ZipFile(out_zip, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root_dir):
        dirnames[:] = sorted(d for d in dirnames if d not in exclude_dirs)
        for name in sorted(filenames):
            if name in exclude_files or name.endswith('.local'):
                continue
            abs_path = os.path.join(dirpath, name)
            rel_path = os.path.relpath(abs_path, root_dir).replace(os.sep, '/')
            if rel_path in exclude_relpaths:
                continue
            arcname = os.path.join(top_folder, rel_path)
            zf.write(abs_path, arcname)
            file_count += 1

size_kb = os.path.getsize(out_zip) / 1024
print(f"Packed {file_count} files -> {out_zip} ({size_kb:.1f} KB)")
PY
