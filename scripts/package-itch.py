#!/usr/bin/env python3
"""Package the regular edition for itch.io, with no runtime dependency changes."""
import argparse
import subprocess
from pathlib import Path, PurePosixPath
import zipfile

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = {"index.html", "feedback.html", "beta-vision-preview.html", "favicon.ico"}
MAX_FILES = 1000
MAX_TOTAL = 500_000_000
MAX_SINGLE = 200_000_000
MAX_PATH = 240

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "the-office-html5.zip")
    args = parser.parse_args()
    output = args.output.resolve()
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode("utf-8").split("\0")
    names = sorted({n for n in tracked if n in REQUIRED or n.startswith("assets/")})
    missing = REQUIRED - set(names)
    if missing:
        raise SystemExit("Missing required game files: " + ", ".join(sorted(missing)))
    entries = []
    for name in names:
        path = ROOT / name
        if not path.is_file() or path.is_symlink() or ".." in PurePosixPath(name).parts:
            raise SystemExit("Unsupported game file: " + name)
        data = path.read_bytes()
        if data.startswith(b"version https://git-lfs.github.com/spec/v1\n"):
            raise SystemExit("Unresolved Git LFS asset: " + name)
        # itch.io serves files rather than directory indexes. Preserve relative navigation.
        if name in {"feedback.html", "beta-vision-preview.html"}:
            data = data.replace(b'href="./"', b'href="index.html"')
        entries.append((name, data))
    total = sum(len(data) for _, data in entries)
    print(f"Runtime candidate: {len(entries)} files, {total:,} extracted bytes")
    counts = {}
    for name, data in entries:
        folder = "/".join(PurePosixPath(name).parts[:2]) if name.startswith("assets/") else "(root)"
        count, size = counts.get(folder, (0, 0))
        counts[folder] = (count+1, size+len(data))
    for folder, (count, size) in sorted(counts.items(), key=lambda p: -p[1][0]):
        print(f"{folder}: {count} files, {size:,} bytes")
    violations = []
    if len(entries) > MAX_FILES:
        violations.append(f"File count exceeds itch.io default by {len(entries)-MAX_FILES}")
    if total > MAX_TOTAL:
        violations.append("Extracted size exceeds 500 MB")
    for name, data in entries:
        if len(name) > MAX_PATH:
            violations.append("Path exceeds 240 characters: " + name)
        if len(data) > MAX_SINGLE:
            violations.append("Single file exceeds 200 MB: " + name)
    if violations:
        raise SystemExit("\n".join(violations) + "\nDo not upload: request increased limits or audit/optimise assets without removing required files.")
    output.parent.mkdir(parents=True, exist_ok=True)
    temp = output.with_suffix(".tmp")
    try:
        with zipfile.ZipFile(temp, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
            for name, data in entries:
                archive.writestr(name, data)
        with zipfile.ZipFile(temp) as archive:
            if archive.testzip() is not None or set(archive.namelist()) != set(names):
                raise SystemExit("ZIP integrity check failed")
        temp.replace(output)
    finally:
        temp.unlink(missing_ok=True)
    print(f"Created {output} ({output.stat().st_size:,} bytes). Browser smoke test still required.")

if __name__ == "__main__":
    main()
