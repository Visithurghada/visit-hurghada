"""Regression tests for the hosted probe's response policy."""
import io
import json
import runpy
import unittest
from http.client import HTTPMessage
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urlsplit

probe = runpy.run_path(Path(__file__).with_name("check-hosted-probe.py"))
check_protection = probe["check_protection"]
allowed_hostname = probe["allowed_hostname"]
verify = probe["verify"]
database_diagnostic = probe["database_diagnostic"]


def response(*vary, status=200, **extra):
    headers = HTTPMessage()
    headers.add_header("Cache-Control", "private, no-store")
    headers.add_header("X-Robots-Tag", "noindex, nofollow")
    for value in vary:
        headers.add_header("Vary", value)
    for name, value in extra.items():
        headers.add_header(name, value)
    return SimpleNamespace(status=status, headers=headers)


class ProbeTests(unittest.TestCase):
    def test_database_diagnostic_only_displays_allowlisted_values(self):
        for body, expected in (
            ({"reason": "database-check-failed", "step": "connection", "code": "ACCESS_DENIED",
              "message": "secret-fixture"}, "connection / ACCESS_DENIED"),
            ({"reason": "database-check-failed", "step": "grants", "code": "GRANT_SCOPE_MISMATCH"},
             "grants / GRANT_SCOPE_MISMATCH"),
            ({"reason": "database-check-failed", "step": "secret-fixture", "code": "secret-fixture"},
             "no safe diagnostic"),
            ({"reason": "database-check-failed", "step": [], "code": {}}, "no safe diagnostic"),
            ({"reason": "isolated-database-configuration-required"}, "configuration required"),
        ):
            result = database_diagnostic(json.dumps(body).encode())
            self.assertIn(expected, result)
            self.assertNotIn("secret-fixture", result)
        self.assertIn("no safe diagnostic", database_diagnostic(b"secret-fixture"))

    def test_exact_or_split_vary_is_accepted(self):
        for vary in (("Authorization, Accept-Encoding",), ("accept-encoding", "AUTHORIZATION")):
            check_protection(response(*vary), 200, "GET", "/")

    def test_cdn_rewrite_and_missing_vary_are_rejected(self):
        for vary in ((), ("Accept-Encoding",), ("Authorization",), ("*, Authorization, Accept-Encoding",)):
            with self.subTest(vary=vary), self.assertRaises(SystemExit):
                check_protection(response(*vary), 200, "GET", "/")

    def test_aged_and_cached_responses_still_fail(self):
        vary = "Authorization, Accept-Encoding"
        for metadata in ({"Age": "1"}, {"X-HCDN-Cache-Status": "HIT"}):
            with self.subTest(metadata=metadata), self.assertRaises(SystemExit):
                check_protection(response(vary, **metadata), 200, "GET", "/")

    def test_unauthorized_responses_require_a_challenge_and_private_headers(self):
        vary = "Authorization, Accept-Encoding"
        with self.assertRaises(SystemExit):
            check_protection(response(vary, status=401), 401, "GET", "/")
        check_protection(response(vary, status=401, **{"WWW-Authenticate": 'Basic realm="probe"'}), 401, "GET", "/")

    def test_only_the_dedicated_custom_subdomain_is_allowed(self):
        self.assertTrue(allowed_hostname("booking-probe-test.visit-hurghada.de"))
        for host in ("visit-hurghada.de", "www.visit-hurghada.de", "rustic-azure-jellyfish-56.hostingersite.com",
                     "booking-probe-test.visit-hurghada.de.example.net"):
            self.assertFalse(allowed_hostname(host))


    def test_custom_probe_accepts_only_the_ignore_untrusted_ingress_report(self):
        class Fixture:
            def __init__(self, ingress, database_failure=False):
                self.ingress = ingress
                self.database_failure = database_failure
                self.forwarded_requests = []

            def open(self, request, timeout):
                path = urlsplit(request.full_url).path
                if not request.get_header("Authorization"):
                    status, payload = 401, {}
                elif path == "/":
                    status, payload = 200, {"node": "24.22.2"}
                elif path == "/_probe/ingress":
                    self.forwarded_requests.append(request.get_header("X-forwarded-host"))
                    status, payload = 200, self.ingress
                elif path == "/_probe/database" and self.database_failure:
                    status, payload = 503, {"reason": "database-check-failed", "step": "connection",
                                            "code": "ACCESS_DENIED", "message": "secret-fixture"}
                elif path == "/_probe/database":
                    status, payload = 200, dict.fromkeys(
                        ("reachable", "mariadb", "utcSession", "transactionalInnoDB", "databaseScopedGrants"), True
                    )
                else:
                    status, payload = 404, {}
                result = io.BytesIO(json.dumps(payload).encode())
                result.status = status
                result.headers = response("Authorization, Accept-Encoding",
                                          **{"WWW-Authenticate": 'Basic realm="probe"'}).headers
                return result

        accepted = Fixture(probe["EXPECTED_CUSTOM_INGRESS"])
        with patch.dict(verify.__globals__, {"build_opener": lambda *args: accepted, "print": lambda *args: None}):
            verify("booking-probe-test.visit-hurghada.de", "0" * 48)
        self.assertEqual(accepted.forwarded_requests, [None, "spoof.invalid"])

        failure = Fixture(probe["EXPECTED_CUSTOM_INGRESS"], database_failure=True)
        with patch.dict(verify.__globals__, {"build_opener": lambda *args: failure}), self.assertRaisesRegex(SystemExit, 'connection / ACCESS_DENIED'):
            verify("booking-probe-test.visit-hurghada.de", "0" * 48)

        rejected = Fixture(probe["EXPECTED_INGRESS"])
        with patch.dict(verify.__globals__, {"build_opener": lambda *args: rejected}), self.assertRaises(SystemExit):
            verify("booking-probe-test.visit-hurghada.de", "0" * 48)


if __name__ == "__main__":
    unittest.main()
