import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / "src/data"

business = json.loads(
    (DATA / "business-config.json").read_text()
)

manifest = json.loads(
    (DATA / "legal/manifest.json").read_text()
)

registry = next(
    item for item in manifest["documents"]
    if item["id"] == "legal-notice"
)

registration = business["registration"]
address = business["address"]
contact = business["contact"]

def make_document(lang):
    de = lang == "de"

    country = "Ägypten" if de else address["country"]

    full_address = ", ".join([
        address["streetAddress"],
        address["district"],
        address["region"] + " " + address["postalCode"],
        country
    ])

    sections = [
        {
            "id": "website-operator",
            "heading": (
                "Websitebetreiber"
                if de else "Website operator"
            ),
            "paragraphs": [
                (
                    "Die Website Visit Hurghada wird von "
                    "Visit Hurghada Tours betrieben."
                    if de else
                    "The Visit Hurghada website is operated "
                    "by Visit Hurghada Tours."
                )
            ],
            "bullets": [
                (
                    "Unternehmensname: "
                    if de else "Company name: "
                ) + business["legalName"],
                (
                    "Marke: "
                    if de else "Brand: "
                ) + business["brandName"],
                (
                    "Geschäftsanschrift: "
                    if de else "Registered address: "
                ) + full_address
            ]
        },
        {
            "id": "legal-representation",
            "heading": (
                "Gesetzliche Vertretung"
                if de else "Legal representation"
            ),
            "bullets": [
                (
                    "Gesetzlicher Vertreter: "
                    if de else "Legal representative: "
                ) + registration["legalRepresentative"]
            ]
        },
        {
            "id": "registration",
            "heading": (
                "Unternehmensregistrierung"
                if de else "Company registration"
            ),
            "bullets": [
                (
                    "Registrierungsland: "
                    if de else "Country of registration: "
                ) + country,
                (
                    "Handelsregisternummer: "
                    if de else "Commercial registration number: "
                ) + registration["commercialRegistrationNumber"],
                (
                    "Steuerregistrierungsnummer: "
                    if de else "Tax registration number: "
                ) + registration["taxRegistrationNumber"]
            ]
        },
        {
            "id": "contact",
            "heading": (
                "Kontakt"
                if de else "Contact information"
            ),
            "bullets": [
                "E-Mail: " + contact["email"],
                (
                    "Telefon: "
                    if de else "Telephone: "
                ) + contact["telephoneDisplay"],
                "Website: " + business["website"]
            ]
        },
        {
            "id": "business-activities",
            "heading": (
                "Geschäftstätigkeit"
                if de else "Business activities"
            ),
            "paragraphs": [
                (
                    "Visit Hurghada ist eine internationale "
                    "Tourismus- und Buchungsplattform."
                    if de else
                    "Visit Hurghada is an international "
                    "tourism and booking platform."
                ),
                (
                    "Das Unternehmen erbringt touristische "
                    "Leistungen selbst und vermittelt Leistungen "
                    "unabhängiger Drittanbieter."
                    if de else
                    "The company provides tourism services "
                    "directly and arranges services delivered "
                    "by independent third-party operators."
                ),
                (
                    "Die Identität des tatsächlichen "
                    "Leistungserbringers und die vertragliche "
                    "Rolle von Visit Hurghada werden vor "
                    "Vertragsschluss mitgeteilt."
                    if de else
                    "The identity of the actual operator "
                    "and the contractual role of Visit Hurghada "
                    "are disclosed before contract formation."
                )
            ]
        },
        {
            "id": "consumer-complaints",
            "heading": (
                "Verbraucherbeschwerden und Streitbeilegung"
                if de else
                "Consumer complaints and dispute resolution"
            ),
            "paragraphs": [
                (
                    "Kunden können Beschwerden über die "
                    "angegebenen Kontaktdaten einreichen."
                    if de else
                    "Customers may submit complaints using "
                    "the published contact information."
                ),
                (
                    "Zwingende gesetzliche Verbraucherrechte "
                    "und der Zugang zu zuständigen Gerichten "
                    "und Behörden bleiben unberührt."
                    if de else
                    "Mandatory consumer rights and access "
                    "to competent courts and authorities "
                    "remain unaffected."
                )
            ]
        },
        {
            "id": "copyright",
            "heading": (
                "Urheberrecht und Inhalte"
                if de else "Copyright and website content"
            ),
            "paragraphs": [
                (
                    "Die auf dieser Website veröffentlichten "
                    "Inhalte können urheberrechtlich geschützt sein."
                    if de else
                    "Content published on this website "
                    "may be protected by copyright."
                ),
                (
                    "Rechte Dritter sowie gesetzlich erlaubte "
                    "Nutzungen bleiben unberührt."
                    if de else
                    "Third-party rights and uses permitted "
                    "by applicable law remain unaffected."
                )
            ]
        }
    ]

    return {
        "documentId": "legal-notice",
        "language": lang,
        "version": registry["version"],
        "status": "draft",
        "effectiveDate": None,
        "sections": sections
    }

assert registry["status"] == "draft"
assert manifest["documentsApproved"] is False

for lang in ("en", "de"):
    document = make_document(lang)

    path = DATA / "legal" / lang / "legal-notice.json"

    path.parent.mkdir(parents=True, exist_ok=True)

    path.write_text(
        json.dumps(
            document,
            indent=2,
            ensure_ascii=False
        ) + "\n",
        encoding="utf-8"
    )

    print(f"CREATED: {path.relative_to(BASE)}")
    print(f"Sections: {len(document['sections'])}")

print("\nSUCCESS: Bilingual legal notices generated.")
