"""Generate an inactive Apache fixture from the existing Phase A overlay model."""
import argparse
import importlib.util
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("phase_a_audit", HERE / "audit-phase-a.py")
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)

INTERNAL = "_vh_phase_a_pages"


def generate(build, output):
    audit.model_overlay(build, output)
    internal = output / INTERNAL
    internal.mkdir()
    rules = [
        "# Inactive fixture. Do not copy to a live .htaccess.",
        "RewriteEngine On",
        f"RewriteRule ^{INTERNAL}(?:/|$) - [R=404,END]",
    ]
    for path in sorted(audit.pages):
        relative = path.strip("/")
        target = f"{INTERNAL}/{relative}/index.html"
        source = output / relative
        (output / target).parent.mkdir(parents=True, exist_ok=True)
        (source / "index.html").rename(output / target)
        if not any(source.iterdir()):
            source.rmdir()
        rules.extend([
            f"RewriteCond %{{THE_REQUEST}} \"^(?:GET|HEAD)[[:space:]]+{re.escape(path)}(?:\\?[^[:space:]]*)?[[:space:]]\"",
            f"RewriteCond %{{DOCUMENT_ROOT}}/{target} -f",
            f"RewriteRule ^{re.escape(relative)}/$ {target} [END]",
        ])
    # The sorted paths can share parents, which should never be part of the upload.
    for path in sorted(audit.pages, key=len, reverse=True):
        parent = (output / path.strip("/")).parent
        if parent != output and parent.is_dir() and not any(parent.iterdir()):
            parent.rmdir()
    (output / "inactive-overlay.htaccess.txt").write_text("\n".join(rules) + "\n")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("build", type=Path)
    cli.add_argument("output", type=Path)
    args = cli.parse_args()
    generate(args.build, args.output)
