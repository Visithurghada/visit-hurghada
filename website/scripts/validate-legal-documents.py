import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / "src/data"
LEGAL = DATA / "legal"

manifest = json.loads(
    (LEGAL / "manifest.json").read_text()
)

privacy = json.loads(
    (DATA / "privacy-config.json").read_text()
)

storage = json.loads(
    (DATA / "storage-config.json").read_text()
)

verification = json.loads(
    (DATA / "legal-verification.json").read_text()
)

expected_sections = {
    "terms": 20,
    "privacy": 24,
    "legal-notice": 7,
    "cancellation": 14,
    "cookies": 14
}

assert len(manifest["documents"]) == 5
assert manifest["documentsApproved"] is False

registry_ids = [
    item["id"] for item in manifest["documents"]
]

assert len(registry_ids) == len(set(registry_ids))
assert set(registry_ids) == set(expected_sections)

document_count = 0
section_count = 0
word_count = 0

for registry in manifest["documents"]:

    document_id = registry["id"]
    documents = {}

    assert registry["status"] == "draft"
    assert registry["effectiveDate"] is None

    for lang in ("en", "de"):

        path = LEGAL / lang / f"{document_id}.json"

        assert path.exists(), f"Missing document: {path}"

        document = json.loads(path.read_text())
        documents[lang] = document

        assert document["documentId"] == document_id
        assert document["language"] == lang
        assert document["version"] == registry["version"]
        assert document["status"] == "draft"
        assert document["effectiveDate"] is None

        sections = document["sections"]
        ids = [section["id"] for section in sections]

        assert len(sections) == expected_sections[document_id]
        assert len(ids) == len(set(ids))

        for section in sections:

            assert section["heading"].strip()
            assert section.get("paragraphs") or section.get("bullets")

            for field in ("paragraphs", "bullets"):
                for text in section.get(field, []):
                    assert isinstance(text, str)
                    assert text.strip()

        words = sum(
            len(text.split())
            for section in sections
            for field in ("paragraphs", "bullets")
            for text in section.get(field, [])
        )

        if document_id == "cookies":

            content = json.dumps(
                document,
                ensure_ascii=False
            )

            for item in storage["items"]:
                assert item["key"] in content

            months = privacy["consent"]["validityMonths"]

            expected_duration = (
                f"{months} months"
                if lang == "en"
                else f"{months} Monate"
            )

            assert expected_duration in content

        document_count += 1
        section_count += len(sections)
        word_count += words

        print(
            f"PASS: {lang.upper()} | "
            f"{document_id} | "
            f"{len(sections)} sections | "
            f"{words} words"
        )

    en = documents["en"]["sections"]
    de = documents["de"]["sections"]

    assert [s["id"] for s in en] == [
        s["id"] for s in de
    ]

    for en_section, de_section in zip(en, de):

        for field in ("paragraphs", "bullets"):

            assert len(en_section.get(field, [])) == len(
                de_section.get(field, [])
            ), f"Bilingual mismatch: {document_id}"

    print(f"PASS: Bilingual consistency | {document_id}")

assert document_count == 10
assert section_count == 158

assert privacy["consent"]["validityMonths"] == 12
assert privacy["consent"]["nonEssentialDefault"] is False
assert privacy["tracking"]["analytics"]["enabled"] is False
assert privacy["tracking"]["advertising"]["enabled"] is False


currency_storage = next(
    item for item in storage["items"]
    if item["key"] == "vh-currency"
)

consent_storage = next(
    item for item in storage["items"]
    if item["key"] == "vh-consent"
)

assert currency_storage["consentRequired"] is True
assert currency_storage["consentEnforced"] is True
assert currency_storage["retention"]["expiryImplemented"] is True
assert currency_storage["retention"]["maximumMonths"] == 12
assert currency_storage["retention"]["boundedByConsentExpiry"] is True
assert currency_storage["withdrawalCleanupImplemented"] is True
assert currency_storage["legacyStorageCleanupImplemented"] is True

assert consent_storage["status"] == "implemented"
assert consent_storage["productionEnabled"] is False
assert consent_storage["retention"]["months"] == 12
assert privacy["consent"]["enabled"] is False

for lang in ("en", "de"):

    for document_id in ("privacy", "cookies"):

        content = (
            LEGAL / lang / f"{document_id}.json"
        ).read_text()

        assert "vh-currency" in content
        assert "vh-consent" in content

        assert (
            "12 months" if lang == "en"
            else "12 Monate"
        ) in content

        for outdated in (
            "does not enforce an automatic expiry",
            "The planned consent manager",
            "planned localStorage record",
            "Die geplante Einwilligungsverwaltung",
            "geplanter localStorage-Eintrag",
            "erzwingt weder eine automatische Ablauffrist"
        ):
            assert outdated not in content, (
                f"Outdated wording: {lang}/{document_id}"
            )

print("PASS: Currency consent documentation")
print("PASS: Currency expiration configuration")
print("PASS: Persistent consent documentation")
print("PASS: Outdated storage descriptions removed")
print("PASS: Production consent activation safeguard")


assert storage["analyticsEnabled"] is False
assert storage["publicationApproved"] is False

for service in storage["externalServices"].values():
    assert service["enabled"] is False
    assert service["consentRequired"] is True

assert verification["reviewCompleted"] is False
assert verification["publicationApproved"] is False

print("\nPASS: Storage inventory consistency")
print("PASS: Consent configuration consistency")
print("PASS: External service safeguards")
print("PASS: Legal publication safeguards")

print("\n=== LEGAL DOCUMENT SUMMARY ===")
print(f"Documents: {document_count}")
print(f"Sections: {section_count}")
print(f"Words: {word_count}")
print("Languages: EN, DE")
print("Publication status: DRAFT")

print("\nSUCCESS: All legal documents validated.")
