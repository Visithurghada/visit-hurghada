"""Verify an authorized isolated Hostinger probe over certificate-validated HTTPS."""
import argparse
import base64
import getpass
import json
import re
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

CUSTOM_PROBE_HOST = "booking-probe-test.visit-hurghada.de"
SPOOF_HEADERS = {
    "X-Forwarded-Proto": "http",
    "X-Forwarded-Host": "spoof.invalid",
    "X-Forwarded-Port": "81",
    "X-Forwarded-For": "203.0.113.254",
    "X-Real-IP": "203.0.113.254",
    "Forwarded": "for=203.0.113.254;host=spoof.invalid;proto=http",
}
EXPECTED_CUSTOM_INGRESS = {
    "hostMatches": True, "forwardingPolicy": "ignore-untrusted", "clientIdentity": "unavailable",
}
EXPECTED_INGRESS = {
    "hostMatches": True, "httpsForwarded": True, "forwardedHostMatches": True,
    "forwardedPortMatches": True, "clientMarkerSeen": False, "forwardedMarkerSeen": False,
}


SAFE_DATABASE_STEPS = {"connection", "session", "identity", "grants", "engine", "internal"}
SAFE_DATABASE_CODES = {"ACCESS_DENIED", "DATABASE_NOT_FOUND", "CONNECTION_REFUSED", "TIMEOUT",
                       "CONNECTION_LOST", "CHECK_FAILED", "IDENTITY_MISMATCH", "GRANT_SCOPE_MISMATCH"}


def database_diagnostic(raw):
    try:
        body = json.loads(raw)
    except (ValueError, UnicodeError):
        return "Isolated MariaDB readiness check failed (no safe diagnostic)"
    if isinstance(body, dict):
        if body.get("reason") == "isolated-database-configuration-required":
            return "Isolated MariaDB configuration required"
        step, code = body.get("step"), body.get("code")
        if (body.get("reason") == "database-check-failed" and isinstance(step, str) and isinstance(code, str)
            and step in SAFE_DATABASE_STEPS and code in SAFE_DATABASE_CODES):
            return f"Isolated MariaDB readiness check failed: {step} / {code}"
    return "Isolated MariaDB readiness check failed (no safe diagnostic)"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def check_protection(response, status, method, path):
    vary = {field.strip().lower() for line in response.headers.get_all("Vary", [])
            for field in line.split(",")}
    if (response.status != status or response.headers.get("Cache-Control") != "private, no-store"
        or response.headers.get("X-Robots-Tag") != "noindex, nofollow"
        or not {"authorization", "accept-encoding"} <= vary
        or "*" in vary
        or response.headers.get("Age") not in {None, "0"}
        or re.search(r"\b(hit|stale|revalidated)\b", response.headers.get("X-HCDN-Cache-Status", ""), re.I)):
        raise SystemExit(f"Unexpected status or protection headers on {method} {path}: {response.status}")
    if status == 401 and not response.headers.get("WWW-Authenticate", "").startswith("Basic "):
        raise SystemExit(f"Missing authentication challenge on {method} {path}")


def verify(host, password):
    token = "Basic " + base64.b64encode(f"probe:{password}".encode()).decode("ascii")
    opener = build_opener(NoRedirect)

    def request(path, status, *, method="GET", headers=None):
        try:
            response = opener.open(Request(f"https://{host}{path}", method=method, headers=headers or {}), timeout=12)
        except HTTPError as exc:
            response = exc
        with response:
            if path == '/_probe/database' and status == 200 and response.status == 503:
                check_protection(response, 503, method, path)
                raise SystemExit(database_diagnostic(response.read(8192)))
            check_protection(response, status, method, path)
            return response.read(8192)

    auth = {"Authorization": token}
    if not json.loads(request("/", 200, headers=auth)).get("node", "").startswith("24."):
        raise SystemExit("Expected Node.js 24")
    for path in ("/", "/_probe/ingress", "/_probe/database", "/api/booking-requests"):
        request(path, 401, headers=SPOOF_HEADERS)
        request(path, 401, method="HEAD")
    expected_ingress = EXPECTED_CUSTOM_INGRESS if host == CUSTOM_PROBE_HOST else EXPECTED_INGRESS
    for headers in (auth, {**auth, **SPOOF_HEADERS}):
        if json.loads(request("/_probe/ingress", 200, headers=headers)) != expected_ingress:
            raise SystemExit("Ingress did not verify the configured authority and required forwarding policy")
        if host == CUSTOM_PROBE_HOST:
            request("/", 200, headers=headers)
    database = json.loads(request("/_probe/database", 200, headers=auth))
    if not all(database.get(key) is True for key in
               ("reachable", "mariadb", "utcSession", "transactionalInnoDB", "databaseScopedGrants")):
        raise SystemExit("Isolated MariaDB readiness check failed")
    request("/_probe/database", 401)
    request("/_probe/ingress", 401)
    request("/api/booking-requests", 404, headers=auth)
    print("Verified Node.js 24, HTTPS, Authorization forwarding, anonymous access denial, cache protection and MariaDB grants.")
    if host == CUSTOM_PROBE_HOST:
        print("Custom-domain probe ignores untrusted forwarding headers. Client IP identity remains unverified.")
    print("Repeat on the authorized probe hostname after ingress, cache or database changes.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("hostname")
    args = parser.parse_args()
    if not allowed_hostname(args.hostname):
        parser.error("Use a separately authorized isolated Hostinger probe hostname")
    password = getpass.getpass("Probe password: ")
    if not re.fullmatch(r"[a-f0-9]{48}", password):
        parser.error("Use the configured 48-character hexadecimal probe password")
    verify(args.hostname, password)


def allowed_hostname(host):
    return host == CUSTOM_PROBE_HOST or (
        re.fullmatch(r"[a-z0-9][a-z0-9-]*\.hostingersite\.com", host) is not None
        and host not in {
            "rustic-azure-jellyfish-56.hostingersite.com", "chosen-steelblue-clam-46.hostingersite.com",
        }
    )


if __name__ == "__main__":
    main()
