#!/usr/bin/env python3
"""Bind a clean source revision to ordered migrations and local build artifacts."""

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path


VARIANTS = ("phase-a", "storefront", "editorial-review", "booking-server")


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args])


def checksums(root):
    if not root.is_dir() or root.is_symlink():
        raise ValueError(f"Expected a real build directory at {root}")
    entries = []
    for path in sorted(root.rglob("*"), key=lambda item: item.relative_to(root).as_posix()):
        relative = path.relative_to(root).as_posix()
        if path.is_symlink() or path.name.startswith(".env") or path.name in (".git", "node_modules"):
            raise ValueError(f"Unsafe build entry: {relative}")
        if path.is_file():
            with path.open("rb") as stream:
                checksum = hashlib.file_digest(stream, "sha256").hexdigest()
            entries.append({"path": relative, "sha256": checksum, "bytes": path.stat().st_size})
        elif not path.is_dir():
            raise ValueError(f"Unsupported build entry: {relative}")
    if not entries:
        raise ValueError(f"Empty build directory: {root}")
    return entries


def encode(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode()


def digest(value):
    return hashlib.sha256(value).hexdigest()


def build_manifest(repo, revision, artifacts, node):
    if not re.fullmatch(r"[a-f0-9]{40}", revision) or git(repo, "rev-parse", "HEAD").decode().strip() != revision:
        raise ValueError("Check out the exact full source SHA")
    if git(repo, "status", "--porcelain", "--untracked-files=normal"):
        raise ValueError("Use a clean checkout before building the private candidate")
    migration_config = json.loads(git(repo, "show", f"{revision}:website/database/migration-order.json"))
    migrations = migration_config["files"]
    tracked = git(repo, "ls-tree", "--name-only", f"{revision}:website/database").decode().splitlines()
    if len(set(migrations)) != len(migrations) or set(migrations) != {name for name in tracked if name.endswith(".sql")}:
        raise ValueError("Migration order must enumerate every tracked SQL file exactly once")
    catalog_tree = git(repo, "rev-parse", f"{revision}:website/src/data").decode().strip()
    catalog_files = []
    for row in git(repo, "ls-tree", "-r", "-z", "--name-only", revision, "website/src/data").decode().split("\0"):
        if row:
            catalog_files.append({"path": row, "sha256": digest(git(repo, "show", f"{revision}:{row}"))})
    catalog_identity = json.loads(subprocess.check_output(
        [node, "--input-type=module", "-e", 'import { identity } from "./src/data/catalog-release.ts"; console.log(JSON.stringify(identity))'],
        cwd=repo / "website"
    ))
    results = {}
    for variant, root in artifacts.items():
        files = checksums(root)
        paths = {entry["path"] for entry in files}
        entry = "server/entry.mjs" if variant == "booking-server" else "index.html"
        if entry not in paths or (variant == "booking-server" and "client/index.html" not in paths):
            raise ValueError(f"Missing expected {variant} entry point")
        if variant in ("phase-a", "storefront") and any(path.startswith(("admin/", "dev/")) for path in paths):
            raise ValueError(f"Private routes present in {variant}")
        results[variant] = {"files": files, "sha256": digest(encode(files))}
    return {
        "schema": 1,
        "purpose": "private-owner-acceptance",
        "source": {"revision": revision, "tree": git(repo, "rev-parse", f"{revision}^{{tree}}").decode().strip()},
        "build": {"node": subprocess.check_output([node, "--version"], text=True).strip(),
                  "lockSha256": digest(git(repo, "show", f"{revision}:website/package-lock.json"))},
        "catalog": {"identity": catalog_identity, "tree": catalog_tree, "files": catalog_files,
                    "sha256": digest(encode(catalog_files))},
        "database": {"engine": migration_config["engine"], "migrations": [
            {"file": file, "sha256": digest(git(repo, "show", f"{revision}:website/database/{file}"))} for file in migrations]},
        "artifacts": results,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--build-root", type=Path, required=True)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--node", default="node")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[2]
    base = args.build_root.resolve()
    try:
        manifest = build_manifest(repo, args.revision, {name: base / name for name in VARIANTS}, args.node)
        payload = encode(manifest)
        if args.verify:
            if args.manifest.read_bytes() != payload:
                raise ValueError("Candidate manifest or a referenced artifact differs")
        else:
            with args.manifest.open("xb") as stream:
                stream.write(payload)
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        parser.exit(1, f"{error}\n")
    print(f"Private candidate {args.revision} SHA-256 {digest(payload)}")
    for variant, artifact in manifest["artifacts"].items():
        print(f"{variant}: {len(artifact['files'])} files, SHA-256 {artifact['sha256']}")


if __name__ == "__main__":
    main()
