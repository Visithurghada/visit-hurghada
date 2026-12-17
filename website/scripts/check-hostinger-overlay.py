"""Exercise the inactive file overlay in a loopback Apache 2.4 fixture."""
import csv
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[1]
apache = os.environ.get("APACHE_BIN", "apache2")
modules = Path(os.environ.get("APACHE_MODULES", "/usr/lib/apache2/modules"))
with tempfile.TemporaryDirectory(prefix="vh-apache-overlay-") as scratch:
    work = Path(scratch)
    model = work / "model"
    subprocess.run([sys.executable, str(root / "scripts/model-hostinger-overlay.py"), str(root / "dist-phase-a"), str(model)], check=True)
    public = work / "wordpress"
    public.mkdir()
    with (root / "docs/engineering/wordpress-migration-matrix.csv").open(newline="") as stream:
        old = sorted({row["Original URL"] for row in csv.DictReader(stream) if row["WordPress HTTP"] == "200"})
    assert len(old) == 62
    sitemap = ElementTree.Element("urlset")
    for url in old:
        ElementTree.SubElement(ElementTree.SubElement(sitemap, "url"), "loc").text = url
    fixture = {
        "index.html": b"WordPress root", "robots.txt": b"User-agent: *\nDisallow: /wp-admin/\n",
        "sitemap.xml": ElementTree.tostring(sitemap), "wp-admin/index.html": b"WordPress admin",
        "wp-content/uploads/original.jpg": b"WordPress media"
    }
    for name, data in fixture.items():
        file = public / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)
    # WordPress behavior observed on December 9, 2026 on the six Phase A URLs.
    # Use relative targets so the rehearsal stays on loopback.
    wordpress_candidates = {
        "/en/": "/enquiry-thank-you-page-2/",
        "/de/": "/destination/",
        "/en/contact/": "/contact-us-2/",
        "/en/transfers/": None,
        "/de/flughafentransfer/": None,
        "/de/kontakt/": None,
    }
    rewrite = "RewriteEngine On\n"
    for path, target in wordpress_candidates.items():
        rewrite += "RewriteCond %{REQUEST_METHOD} ^(GET|HEAD)$\n"
        rule = f"RewriteRule ^{path.lstrip('/')}$"
        rewrite += f"{rule} {target} [R=301,L]\n" if target else f"{rule} - [R=404,L]\n"
    rewrite += """
# Model the existing WordPress front controller and preserve the original query.
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [END]
"""
    (public / ".htaccess").write_text(rewrite)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    config = work / "httpd.conf"
    load = "\n".join(f"LoadModule {name}_module {modules}/mod_{name}.so"
                     for name in ("mpm_event", "authz_core", "rewrite", "dir", "headers", "mime"))
    config.write_text(f'''ServerRoot "{work}"
ServerName localhost
Listen 127.0.0.1:{port}
PidFile "{work}/apache.pid"
ErrorLog "{work}/error.log"
{load}
TypesConfig /etc/mime.types
DocumentRoot "{public}"
<Directory "{public}">
    AllowOverride FileInfo
    Options FollowSymLinks
    DirectoryIndex index.html
    Require all granted
</Directory>
Header always set X-Fixture-Query "expr=%{{QUERY_STRING}}"
<Location /wp-admin/>
    Header set X-Robots-Tag "noindex, nofollow"
</Location>
''')

    def request(path, method="GET"):
        conn = HTTPConnection("127.0.0.1", port, timeout=5)
        try:
            conn.request(method, path)
            response = conn.getresponse()
            return response.status, response.read(), dict(response.getheaders())
        finally:
            conn.close()

    def route_outcome(path):
        status, _, headers = request(path)
        location = headers.get("Location")
        return status, urlsplit(location).path if location else None

    with subprocess.Popen([apache, "-X", "-f", str(config)], stdout=subprocess.DEVNULL) as process:
        try:
            for _ in range(50):
                try:
                    request("/")
                    break
                except ConnectionRefusedError:
                    time.sleep(.1)
            untouched = ["/", "/robots.txt", "/sitemap.xml", "/wp-admin/", "/wp-content/uploads/original.jpg"]
            historical = list({urlsplit(url).path + "?source=wordpress" for url in old})
            baseline = {path: request(path)[:2] for path in untouched + historical}
            fallback = {path: (301, target) if target else (404, None)
                        for path, target in wordpress_candidates.items()}
            assert {path: route_outcome(path) for path in fallback} == fallback
            for directory in ("_vh_phase_a_pages", "vh-phase-a"):
                shutil.copytree(model / directory, public / directory)
            fragment = (model / "inactive-overlay.htaccess.txt").read_text()
            (public / ".htaccess").write_text(fragment + rewrite)
            for path, expected in baseline.items():
                assert request(path)[:2] == expected, path
            assert all(request(path)[2]["X-Fixture-Query"] == "source=wordpress" for path in historical)
            assert request("/wp-admin/")[2]["X-Robots-Tag"] == "noindex, nofollow"
            pages = sorted((model / "_vh_phase_a_pages").rglob("index.html"))
            assert {"/" + file.parent.relative_to(model / "_vh_phase_a_pages").as_posix() + "/"
                    for file in pages} == set(fallback)
            for file in pages:
                path = "/" + str(file.parent.relative_to(model / "_vh_phase_a_pages")) + "/"
                status, body, headers = request(path + "?utm_source=fixture")
                assert status == 200 and body == file.read_bytes(), path
                assert f'https://visit-hurghada.de{path}'.encode() in body
                assert "X-Robots-Tag" not in headers and b'name="robots"' not in body
                assert headers["X-Fixture-Query"] == "utm_source=fixture", path
                assert request(path, "HEAD")[:2] == (200, b""), path
                assert request("/_vh_phase_a_pages" + path + "index.html")[0] == 404
                assert request(path, "POST")[:2] == (200, b"WordPress root")
            asset = next(file for file in (model / "vh-phase-a").rglob("*") if file.is_file())
            assert request("/" + asset.relative_to(model).as_posix())[:2] == (200, asset.read_bytes())
            assert request("/vh-phase-a/not-present.css")[:2] == (200, b"WordPress root")
            # Losing one staged page fails back to the original front controller.
            shutil.rmtree(public / "_vh_phase_a_pages")
            assert {path: route_outcome(path) for path in fallback} == fallback
            (public / ".htaccess").write_text(rewrite)
            assert all(request(path)[:2] == expected for path, expected in baseline.items())
            assert {path: route_outcome(path) for path in fallback} == fallback
        finally:
            process.terminate()
            process.wait(timeout=10)
    print("Apache overlay passed six exact paths, 62 historical URLs, WordPress assets, and redirect/404 rollback.")
