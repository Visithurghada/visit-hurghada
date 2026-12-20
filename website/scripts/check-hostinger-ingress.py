"""Check an authorized Hostinger temporary preview over public HTTPS without following redirects."""
import argparse
import base64
import getpass
import hashlib
import json
import re
from http.client import HTTPSConnection
from pathlib import Path
from zipfile import ZipFile


def verify_response(response, status, path, method, revision=None):
    control = {directive.strip().lower() for directive in (response.getheader("Cache-Control") or "").split(",")}
    robots = {directive.strip().lower() for directive in (response.getheader("X-Robots-Tag") or "").split(",")}
    age = response.getheader("Age")
    if (response.status != status or not {"private", "no-store"} <= control
            or not {"noindex", "nofollow"} <= robots or age not in {None, "0"}
            or re.search(r"\b(hit|stale|revalidated)\b", response.getheader("X-HCDN-Cache-Status") or "", re.I)
            or (revision and response.getheader("X-Visit-Hurghada-Revision") != revision)
            or (status == 401 and not (response.getheader("WWW-Authenticate") or "").startswith("Basic "))):
        raise SystemExit(f"Rejected {method} {path}: HTTP {response.status} or unexpected protection headers.")
    return response.read()


def request(host, path, method, status, authorization=None, revision=None):
    conn = HTTPSConnection(host, timeout=10)
    try:
        # Keep the outbound request equivalent to a normal client and avoid forced cache bypass.
        headers = {"Authorization": authorization} if authorization else {}
        conn.request(method, path, headers=headers)
        return verify_response(conn.getresponse(), status, path, method, revision)
    finally:
        conn.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hostname")
    parser.add_argument("archive", type=Path)
    parser.add_argument("sha256")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*\.hostingersite\.com", args.hostname):
        parser.error("Use an independent temporary Hostinger hostname")
    if args.hostname == "chosen-steelblue-clam-46.hostingersite.com":
        parser.error("Use the independent preview application")
    with args.archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != args.sha256:
            parser.error("Archive checksum mismatch")
    with ZipFile(args.archive) as archive:
        manifest = json.loads(archive.read("preview-manifest.json"))
        username = input("Preview username: ")
        password = getpass.getpass("Preview password: ")
        if not username or ":" in username or not password:
            parser.error("Valid preview credentials are required")
        auth = "Basic " + base64.b64encode(f"{username}:{password}".encode()).decode("ascii")
        sample = dict(manifest["pages"])
        seen_types = set()
        for path, file in manifest["assets"].items():
            if file["type"] not in seen_types or path.startswith(("/favicon", "/robots")):
                sample[path] = file
            seen_types.add(file["type"])
        for path, file in sample.items():
            body = request(args.hostname, path, "GET", 200, auth, manifest["revision"])
            if body != archive.read("preview-content/" + file["name"]):
                raise SystemExit(f"Installed content differs from ZIP at {path}.")
            request(args.hostname, path, "HEAD", 200, auth, manifest["revision"])
            for method in ("GET", "HEAD"):
                request(args.hostname, path, method, 401)
        for path in ("/sitemap.xml", "/admin/bookings/", "/api/booking-requests", "/api/synthetic-payment-events"):
            for method in ("GET", "HEAD"):
                request(args.hostname, path, method, 401)
                request(args.hostname, path, method, 404, auth)
        print(f"Verified HTTPS, revision {manifest['revision']} and private ingress for {len(sample)} archive paths.")


if __name__ == "__main__":
    main()
