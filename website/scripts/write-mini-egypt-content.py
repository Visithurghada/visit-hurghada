import json
from pathlib import Path

root = Path("src/data/experiences")
experience_id = "11917"

content = {
    "en": {
        "title": "Mini Egypt Park Private Tour",
        "shortDescription": "Discover Egypt's famous landmarks in miniature with private hotel transfers to Mini Egypt Park in Makadi Bay and optional entrance tickets.",
        "overview": [
            "Explore Egypt's architectural heritage in one location at Mini Egypt Park in Makadi Bay.",
            "Discover miniature representations of famous Egyptian monuments without travelling between the country's major sightseeing destinations.",
            "Enjoy private air-conditioned transportation and approximately two hours inside the park.",
            "Choose transportation only or add optional entrance tickets for every participant."
        ],
        "highlights": [
            "Discover Egyptian landmarks in miniature",
            "Private air-conditioned hotel transfers",
            "Approximately two hours inside the park",
            "Family-friendly experience from age one",
            "Optional age-dependent entrance tickets",
            "Wheelchair-accessible park"
        ],
        "itinerary": [
            {
                "id": "hotel-pickup",
                "title": "Private hotel pickup",
                "description": "Your driver collects you from your hotel at the confirmed departure time."
            },
            {
                "id": "park-visit",
                "title": "Explore Mini Egypt Park",
                "description": "Spend approximately two hours discovering Egyptian landmarks in miniature."
            },
            {
                "id": "hotel-return",
                "title": "Return to your hotel",
                "description": "Return to your accommodation by private air-conditioned vehicle."
            }
        ],
        "included": [
            "Private air-conditioned transportation",
            "Hotel pickup and drop-off",
            "Drinking water",
            "Soft drinks"
        ],
        "excluded": [
            "Mini Egypt Park entrance tickets",
            "Photography services"
        ],
        "importantInformation": [
            "Total experience duration is approximately four hours.",
            "Approximately two hours are spent inside the park.",
            "Transportation costs EUR 10 per participant.",
            "Minimum two paying participants.",
            "At least one participant must be aged 18 or older.",
            "Minimum participant age is one year.",
            "Maximum group size is 16 participants.",
            "Optional admission: ages 1–5 free, ages 6–11 EUR 15, ages 12+ EUR 30.",
            "Participant ages refer to the experience date.",
            "Regional hotel pickup surcharges may apply.",
            "The park is wheelchair accessible. Accessible transportation requires separate confirmation.",
            "Departure time and final price require confirmation."
        ],
        "whatToBring": [
            "Comfortable walking shoes",
            "Sun protection",
            "Comfortable clothing",
            "Camera or smartphone"
        ],
        "faqs": [
            {
                "id": "duration",
                "question": "How long does the experience take?",
                "answer": "Approximately four hours, including around two hours inside the park."
            },
            {
                "id": "transport-price",
                "question": "How much does transportation cost?",
                "answer": "EUR 10 per participant, with a minimum of two paying participants. Regional pickup surcharges may apply."
            },
            {
                "id": "admission",
                "question": "Are entrance tickets included?",
                "answer": "No. Entrance tickets can be added as an optional extra for all participants."
            },
            {
                "id": "admission-prices",
                "question": "How much are entrance tickets?",
                "answer": "Ages 1–5 are free, ages 6–11 cost EUR 15 and ages 12+ cost EUR 30."
            },
            {
                "id": "children",
                "question": "Can children participate?",
                "answer": "Yes, from age one. At least one adult aged 18 or older must accompany the group."
            },
            {
                "id": "private",
                "question": "Is this a private tour?",
                "answer": "Yes. Transportation is private for a maximum of 16 participants."
            },
            {
                "id": "accessibility",
                "question": "Is the park wheelchair accessible?",
                "answer": "Yes. Accessible transportation must be confirmed separately."
            },
            {
                "id": "departure",
                "question": "When does the tour depart?",
                "answer": "Daily on request. Departure times are confirmed individually."
            }
        ],
        "imageAlt": "Egyptian monuments in miniature at Mini Egypt Park in Makadi Bay",
        "seo": {
            "title": "Mini Egypt Park Private Tour from Hurghada",
            "description": "Explore Mini Egypt Park with private hotel transfers from EUR 10 per person and optional entrance tickets for the whole family."
        }
    },
    "de": {
        "title": "Mini Egypt Park – Privatausflug",
        "shortDescription": "Entdecken Sie Ägyptens berühmte Sehenswürdigkeiten im Miniaturformat mit privatem Hoteltransfer zum Mini Egypt Park in Makadi Bay und optionalen Eintrittskarten.",
        "overview": [
            "Entdecken Sie Ägyptens architektonisches Erbe im Mini Egypt Park in Makadi Bay.",
            "Bewundern Sie berühmte ägyptische Bauwerke im Miniaturformat, ohne zwischen den großen Sehenswürdigkeiten des Landes reisen zu müssen.",
            "Genießen Sie einen privaten, klimatisierten Hoteltransfer und etwa zwei Stunden Aufenthalt im Park.",
            "Wählen Sie zwischen einem reinen Transfer und einem Transfer mit optionalen Eintrittskarten für alle Teilnehmer."
        ],
        "highlights": [
            "Ägyptische Sehenswürdigkeiten im Miniaturformat",
            "Privater, klimatisierter Hoteltransfer",
            "Etwa zwei Stunden Aufenthalt im Park",
            "Familienfreundlicher Ausflug ab einem Jahr",
            "Optionale Eintrittskarten nach Altersgruppen",
            "Rollstuhlgerechter Park"
        ],
        "itinerary": [
            {
                "id": "hotel-pickup",
                "title": "Private Abholung vom Hotel",
                "description": "Ihr Fahrer holt Sie zur bestätigten Abfahrtszeit von Ihrem Hotel ab."
            },
            {
                "id": "park-visit",
                "title": "Mini Egypt Park entdecken",
                "description": "Entdecken Sie etwa zwei Stunden lang ägyptische Sehenswürdigkeiten im Miniaturformat."
            },
            {
                "id": "hotel-return",
                "title": "Rückfahrt zum Hotel",
                "description": "Kehren Sie mit einem privaten, klimatisierten Fahrzeug zu Ihrer Unterkunft zurück."
            }
        ],
        "included": [
            "Privater, klimatisierter Transport",
            "Abholung vom Hotel und Rücktransfer",
            "Trinkwasser",
            "Alkoholfreie Getränke"
        ],
        "excluded": [
            "Eintrittskarten für den Mini Egypt Park",
            "Fotografiedienstleistungen"
        ],
        "importantInformation": [
            "Der Ausflug dauert etwa vier Stunden.",
            "Der Aufenthalt im Park beträgt etwa zwei Stunden.",
            "Der Transfer kostet 10 EUR pro Teilnehmer.",
            "Mindestens zwei zahlende Teilnehmer sind erforderlich.",
            "Mindestens ein Teilnehmer muss 18 Jahre oder älter sein.",
            "Das Mindestalter beträgt ein Jahr.",
            "Die maximale Gruppengröße beträgt 16 Teilnehmer.",
            "Optionaler Eintritt: 1–5 Jahre kostenlos, 6–11 Jahre 15 EUR, ab 12 Jahren 30 EUR.",
            "Maßgeblich ist das Alter am Ausflugstag.",
            "Je nach Abholregion können Transferzuschläge anfallen.",
            "Der Park ist rollstuhlgerecht. Ein barrierefreier Transfer muss separat bestätigt werden.",
            "Abfahrtszeit und Endpreis müssen bestätigt werden."
        ],
        "whatToBring": [
            "Bequeme Schuhe",
            "Sonnenschutz",
            "Bequeme Kleidung",
            "Kamera oder Smartphone"
        ],
        "faqs": [
            {
                "id": "duration",
                "question": "Wie lange dauert der Ausflug?",
                "answer": "Etwa vier Stunden, einschließlich rund zwei Stunden im Park."
            },
            {
                "id": "transport-price",
                "question": "Wie viel kostet der Transfer?",
                "answer": "10 EUR pro Teilnehmer bei mindestens zwei zahlenden Teilnehmern. Regionale Transferzuschläge können anfallen."
            },
            {
                "id": "admission",
                "question": "Sind die Eintrittskarten inklusive?",
                "answer": "Nein. Eintrittskarten können optional für alle Teilnehmer hinzugebucht werden."
            },
            {
                "id": "admission-prices",
                "question": "Wie viel kostet der Eintritt?",
                "answer": "Kinder von 1–5 Jahren haben freien Eintritt. Von 6–11 Jahren kostet der Eintritt 15 EUR und ab 12 Jahren 30 EUR."
            },
            {
                "id": "children",
                "question": "Können Kinder teilnehmen?",
                "answer": "Ja, ab einem Jahr. Mindestens ein Erwachsener ab 18 Jahren muss die Gruppe begleiten."
            },
            {
                "id": "private",
                "question": "Ist dies ein privater Ausflug?",
                "answer": "Ja. Der Transfer erfolgt privat für maximal 16 Teilnehmer."
            },
            {
                "id": "accessibility",
                "question": "Ist der Park rollstuhlgerecht?",
                "answer": "Ja. Ein barrierefreier Transfer muss separat bestätigt werden."
            },
            {
                "id": "departure",
                "question": "Wann findet der Ausflug statt?",
                "answer": "Täglich auf Anfrage. Die Abfahrtszeit wird individuell bestätigt."
            }
        ],
        "imageAlt": "Ägyptische Bauwerke im Miniaturformat im Mini Egypt Park in Makadi Bay",
        "seo": {
            "title": "Mini Egypt Park Hurghada – Privater Ausflug",
            "description": "Entdecken Sie den Mini Egypt Park mit privatem Hoteltransfer ab 10 EUR pro Person und optionalen Eintrittskarten für die ganze Familie."
        }
    }
}

for lang, fields in content.items():
    path = root / lang / f"{experience_id}.json"

    assert path.is_file(), path

    existing = json.loads(path.read_text())

    assert existing["experienceId"] == experience_id
    assert existing["language"] == lang
    assert existing["status"] == "draft"

    document = {
        "schemaVersion": 1,
        "experienceId": experience_id,
        "language": lang,
        "version": "1.0.0",
        "status": "draft",
        **fields
    }

    path.write_text(
        json.dumps(
            document,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print(f"PASS: {lang.upper()} experience content generated")
    print(f"  Highlights: {len(document['highlights'])}")
    print(f"  Itinerary stages: {len(document['itinerary'])}")
    print(f"  FAQs: {len(document['faqs'])}")

for field in ["itinerary", "faqs"]:
    assert [
        item["id"] for item in content["en"][field]
    ] == [
        item["id"] for item in content["de"][field]
    ]

    print(f"PASS: Bilingual {field} parity")

print("PASS: Both documents remain unpublished drafts")
