"""Regression cases for the hosted preview response acceptance checks."""
import runpy
import unittest
from pathlib import Path
from unittest.mock import Mock

verify_response = runpy.run_path(Path(__file__).with_name("check-hostinger-ingress.py"))["verify_response"]


class IngressChecks(unittest.TestCase):
    def response(self, status, **changes):
        headers = {
            "Cache-Control": "private, no-store",
            "X-Robots-Tag": "noindex, nofollow",
            "WWW-Authenticate": 'Basic realm="preview"',
            "X-Visit-Hurghada-Revision": "fixture",
            **changes,
        }
        return Mock(status=status, getheader=headers.get, read=lambda: b"")

    def test_denial_and_revision(self):
        verify_response(self.response(401), 401, "/favicon.svg", "HEAD")
        verify_response(self.response(200), 200, "/de/", "GET", "fixture")
        with self.assertRaises(SystemExit):
            verify_response(self.response(200), 200, "/de/", "GET", "other")

    def test_cache_control_and_public_asset_bypass(self):
        for changes in ({"Cache-Control": "public, max-age=3600"}, {"Age": "6"},
                        {"X-HCDN-Cache-Status": "HIT"}, {"X-Robots-Tag": "index"},
                        {"WWW-Authenticate": None}):
            with self.subTest(changes=changes), self.assertRaises(SystemExit):
                verify_response(self.response(401, **changes), 401, "/images/fixture.webp", "GET")
        with self.assertRaises(SystemExit):
            verify_response(self.response(200), 401, "/robots.txt", "HEAD")


if __name__ == "__main__":
    unittest.main()
