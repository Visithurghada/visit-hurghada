"""Exercise the actual ZIP using synthetic credentials."""
import argparse
import base64
import json
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from http.client import HTTPConnection
from pathlib import Path
from zipfile import ZipFile

cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument("--artifact", type=Path, help="Test the ZIP from this checkout instead of generating one")
args = cli.parse_args()

root = Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix="vh-hostinger-preview-") as directory:
    work = Path(directory)
    artifact = args.artifact or work / "preview.zip"
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    if not args.artifact:
        subprocess.run([sys.executable, str(root / "scripts/package-hostinger-preview.py"), str(artifact), "--revision", revision], check=True)
    with ZipFile(artifact) as bundle:
        assert bundle.testzip() is None
        assert all(not name.startswith(("public/", "database/")) and ".env" not in name for name in bundle.namelist())
        bundle.extractall(work)
    manifest = json.loads((work / "preview-manifest.json").read_text())
    assert manifest["revision"] == revision, "ZIP must match the checkout under test"
    assert len(manifest["pages"]) == 7
    assert any(path.endswith(".js") for path in manifest["assets"])
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    password = secrets.token_hex(24)
    token = "Basic " + base64.b64encode(f"reviewer:{password}".encode()).decode()
    env = {**os.environ, "PORT": str(port), "VH_PREVIEW_USERNAME": "reviewer", "VH_PREVIEW_PASSWORD": password}
    missing_password = {key: value for key, value in env.items() if key != "VH_PREVIEW_PASSWORD"}
    assert subprocess.run(["node", "server.cjs"], cwd=work, env=missing_password, capture_output=True, timeout=5).returncode != 0
    subprocess.run(["npm", "run", "build"], cwd=work, check=True)

    def request(path, method="GET", authorization=None):
        conn = HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            conn.request(method, path, headers={"Authorization": authorization} if authorization else {})
            response = conn.getresponse()
            assert response.headers["Cache-Control"] == "private, no-store"
            assert response.headers["X-Robots-Tag"] == "noindex, nofollow"
            return response.status, response.read(), response.headers
        finally:
            conn.close()

    with subprocess.Popen(["node", "server.cjs"], cwd=work, env=env) as process:
        try:
            for _ in range(50):
                try:
                    request("/")
                    break
                except ConnectionRefusedError:
                    time.sleep(.1)
            for path, file in (manifest["pages"] | manifest["assets"]).items():
                assert request(path)[0] == 401, path
                assert request(path, "HEAD")[0] == 401, path
                assert request(path, authorization="Basic aW52YWxpZA==")[0] == 401, path
                status, body, headers = request(path, authorization=token)
                assert status == 200 and body == (work / "preview-content" / file["name"]).read_bytes(), path
                assert headers["Content-Type"] == file["type"] and headers["X-Visit-Hurghada-Revision"] == revision
                assert request(path, "HEAD", token)[:2] == (200, b""), path
            for path in ["/api/booking-requests", "/api/synthetic-payment-events", "/admin/bookings/",
                         "/dev/content/en/index/", "/sitemap.xml", "/preview-content/index.html",
                         "/server.cjs", "/package.json", "/preview-manifest.json", "/.env"]:
                assert request(path)[0] == 401, path
                assert request(path, authorization=token)[0] == 404, path
            assert request("/api/booking-requests", "POST", token)[0] == 405
            assert request("/en/?utm_source=fixture", authorization=token)[0] == 200
        finally:
            process.terminate()
            process.wait(timeout=10)
    print(f"Protected {len(manifest['pages'])} pages and {len(manifest['assets'])} static assets in the Hostinger ZIP.")
