#!/usr/bin/env python3
"""Package the regular edition for itch.io, with no runtime dependency changes."""
import argparse
import subprocess
from pathlib import Path, PurePosixPath
import zipfile
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = {"index.html", "feedback.html", "beta-vision-preview.html", "favicon.ico"}
MAX_FILES = 1000
MAX_TOTAL = 500_000_000
MAX_SINGLE = 200_000_000
MAX_PATH = 240

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "the-office-html5.zip")
    parser.add_argument("--approved-file-limit", type=int, default=MAX_FILES, help="Use only after itch.io confirms a higher limit for your account.")
    parser.add_argument("--candidate", action="store_true", help="Produce a clearly labelled local test ZIP if only file count exceeds the default.")
    args = parser.parse_args()
    if args.approved_file_limit < MAX_FILES:
        parser.error("Approved limit cannot be lower than the default")
    if args.candidate and args.approved_file_limit != MAX_FILES:
        parser.error("Candidate mode cannot be combined with an approved higher limit")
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
    # Check local entry-page dependencies before packaging. Dynamic asset
    # references still require a browser smoke test of the extracted ZIP.
    class References(HTMLParser):
        def __init__(self):
            super().__init__()
            self.paths = []
        def handle_starttag(self, tag, attrs):
            for key, value in attrs:
                if value and key in {"src", "href"}:
                    url = urlsplit(value)
                    if not url.scheme and not url.netloc and url.path:
                        self.paths.append(unquote(url.path))
    for name, data in entries:
        if name in REQUIRED and name.endswith(".html"):
            refs = References()
            refs.feed(data.decode("utf-8"))
            for ref in refs.paths:
                if ref not in names and not ref.endswith("/"):
                    raise SystemExit(f"Missing local HTML dependency: {name}: {ref}")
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
    over_count = len(entries) > args.approved_file_limit
    if over_count and not args.candidate:
        violations.append(f"File count exceeds configured itch.io limit by {len(entries)-args.approved_file_limit}")
    if total > MAX_TOTAL:
        violations.append("Extracted size exceeds 500 MB")
    for name, data in entries:
        if len(name) > MAX_PATH:
            violations.append("Path exceeds 240 characters: " + name)
        if len(data) > MAX_SINGLE:
            violations.append("Single file exceeds 200 MB: " + name)
    if violations:
        raise SystemExit("\n".join(violations) + "\nDo not upload: request increased limits or audit/optimise assets without removing required files.")
    if args.candidate:
        output = output.with_name(output.stem + "-candidate-NOT-FOR-UPLOAD.zip")
        print("CANDIDATE ONLY: Do not upload until itch.io confirms the file limit or a compliant ZIP is built.")
        if over_count:
            print(f"Default file limit exceeded by {len(entries)-MAX_FILES}")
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
