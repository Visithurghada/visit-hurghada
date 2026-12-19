"""Regression tests for the hosted probe's response policy."""
import runpy
import unittest
from http.client import HTTPMessage
from pathlib import Path
from types import SimpleNamespace

probe = runpy.run_path(Path(__file__).with_name("check-hosted-probe.py"))
check_protection = probe["check_protection"]
allowed_hostname = probe["allowed_hostname"]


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


if __name__ == "__main__":
    unittest.main()
