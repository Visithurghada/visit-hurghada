import hashlib
import json
from pathlib import Path
from datetime import date

root = Path("src/data/legal")
manifest = json.loads(
    (root / "manifest.json").read_text()
)

registry = {
    "schemaVersion": 1,
    "algorithm": "SHA-256",
    "hashFormat": "raw-json-file",
    "documentsApproved": manifest["documentsApproved"],
    "documents": {}
}

for document in manifest["documents"]:

    document_id = document["id"]

    registry["documents"][document_id] = {}

    for language in manifest["supportedLanguages"]:

        path = root / language / f"{document_id}.json"

        raw = path.read_bytes()
        content = json.loads(raw)

        assert content["documentId"] == document_id
        assert content["language"] == language
        assert content["version"] == document["version"]
        assert content["status"] == document["status"]
        assert content["effectiveDate"] == document["effectiveDate"]

        published = (
            manifest["documentsApproved"] is True
            and document["status"] == "published"
            and bool(document["effectiveDate"])
        )

        if published:
            date.fromisoformat(document["effectiveDate"])

        fingerprint = hashlib.sha256(raw).hexdigest()

        registry["documents"][document_id][language] = {
            "documentId": document_id,
            "language": language,
            "version": content["version"],
            "status": content["status"],
            "effectiveDate": content["effectiveDate"],
            "published": published,
            "contentHash": fingerprint
        }

        print(
            f"PASS: {language.upper()} | "
            f"{document_id} | "
            f"{content['version']} | "
            f"{fingerprint[:16]}..."
        )

output = root / "fingerprints.json"

output.write_text(
    json.dumps(
        registry,
        indent=2,
        ensure_ascii=False
    ) + "\n"
)

print("\nSUCCESS: Legal fingerprint registry generated.")
