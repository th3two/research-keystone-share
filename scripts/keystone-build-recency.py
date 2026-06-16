#!/usr/bin/env python3
"""Build .keystone-recency.json for a domain repo.

For every file currently tracked by HEAD, record the most recent non-merge
commit that touched it (sha, ISO time, author email/name, subject).
Also captures the local git user so the browser can distinguish
"my commits" from "collaborator commits".

Usage:
    keystone-build-recency.py <domain-path>

Writes <domain-path>/.keystone-recency.json. Exit 0 on success, 1 on failure.
"""

from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path


def run_git(repo: Path, *args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(repo), *args],
        check=False,
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout


def build_manifest(repo: Path) -> dict:
    if not (repo / ".git").exists():
        raise RuntimeError(f"{repo} is not a git repo")

    try:
        local_email = run_git(repo, "config", "user.email").strip()
    except RuntimeError:
        local_email = ""

    # %H sha · %aI author ISO date · %ae author email · %an author name · %s subject
    # Tab-separated to avoid common-character collisions.
    fmt = "%H%x09%aI%x09%ae%x09%an%x09%s"
    raw = run_git(
        repo,
        "log",
        "--name-only",
        "--no-merges",
        f"--pretty=format:COMMIT{chr(31)}{fmt}",
        "HEAD",
        "--",
    )

    files: dict[str, dict] = {}
    current = None
    for line in raw.split("\n"):
        if line.startswith("COMMIT\x1f"):
            payload = line[len("COMMIT\x1f"):]
            parts = payload.split("\t", 4)
            if len(parts) < 5:
                current = None
                continue
            sha, committed_at, author_email, author_name, message = parts
            current = {
                "sha": sha,
                "committed_at": committed_at,
                "author_email": author_email,
                "author_name": author_name,
                "message": message,
            }
        elif line.strip() and current is not None:
            path = line.strip()
            # Keep only the first (= most recent) occurrence per file.
            if path not in files:
                files[path] = current

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "local_user_email": local_email,
        "files": files,
    }


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(f"usage: {argv[0]} <domain-path>", file=sys.stderr)
        return 1

    repo = Path(argv[1]).resolve()
    if not repo.is_dir():
        print(f"not a directory: {repo}", file=sys.stderr)
        return 1

    try:
        manifest = build_manifest(repo)
    except RuntimeError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    out_path = repo / ".keystone-recency.json"
    out_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {out_path} ({len(manifest['files'])} files)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
