"""Build the same Hostinger ZIP from the same probe files."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZIP_STORED, ZipFile, ZipInfo

FILES = ("package-lock.json", "package.json", "probe.cjs", "server.cjs")
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
output = parser.parse_args().output
if output.suffix != ".zip":
    parser.error("Choose an output path ending in .zip")

root = Path(__file__).resolve().parent
with ZipFile(output, "x", ZIP_STORED) as archive:
    for name in FILES:
        info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, (root / name).read_bytes())
with ZipFile(output) as archive:
    if archive.namelist() != list(FILES) or archive.testzip() is not None:
        raise SystemExit("Probe ZIP did not pass integrity verification")
with output.open("rb") as stream:
    checksum = hashlib.file_digest(stream, "sha256").hexdigest()
print(f"{checksum}  {output.name}")
