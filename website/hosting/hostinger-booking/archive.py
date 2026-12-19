"""Assemble the private Node deployment with no credentials or node_modules."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile


revision, origin, dist_path, output_path = sys.argv[1:]
dist = Path(dist_path)
output = Path(output_path)
output.mkdir(parents=True, exist_ok=True)
archive = output / f"visit-hurghada-hostinger-booking-{revision}.zip"
runtime = Path(__file__).parent
manifest = Path("database/migration-order.json")
migrations = [manifest, *(manifest.parent / f for f in json.loads(manifest.read_text())["files"])]
migration_hashes = {str(f): hashlib.sha256(f.read_bytes()).hexdigest() for f in migrations}
assert (dist / "server/entry.mjs").is_file() and (dist / "client").is_dir()
# Verify the built adapter pins the HTTPS hostname before accepting a supplied build.
hostname = origin.removeprefix("https://")
assert any(hostname in f.read_text() for f in (dist / "server").rglob("*.mjs")), "Origin missing from build"
with zipfile.ZipFile(archive, "x", zipfile.ZIP_DEFLATED) as bundle:
    for name in ("server.cjs", "runtime.cjs"):
        bundle.write(runtime / name, name)
    package = json.loads(Path("package.json").read_text())
    package["scripts"] = {
        "start": "node server.cjs",
        "build": "node --check server.cjs && node --check runtime.cjs && node --check dist/server/entry.mjs",
    }
    package["engines"] = {"node": "24.x"}
    bundle.writestr("package.json", json.dumps(package, indent=2) + "\n")
    bundle.write("package-lock.json")
    for file in sorted(dist.rglob("*")):
        if file.is_file():
            assert not file.is_symlink() and not any(p.startswith(".") for p in file.relative_to(dist).parts)
            bundle.write(file, "dist/" + file.relative_to(dist).as_posix())
    bundle.writestr("release.json", json.dumps({
        "revision": revision, "origin": origin, "migrations": migration_hashes,
        "publicSubmission": False
    }, indent=2) + "\n")

with zipfile.ZipFile(archive) as bundle:
    assert bundle.testzip() is None
    assert "dist/server/entry.mjs" in bundle.namelist()
with archive.open("rb") as stream:
    checksum = hashlib.file_digest(stream, "sha256").hexdigest()
(output / "SHA256SUMS").write_text(f"{checksum}  {archive.name}\n")
print(checksum, archive.name)
