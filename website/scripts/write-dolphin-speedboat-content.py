import json
from pathlib import Path

root = Path("src/data/experiences")
experience_id = "12718"

content = {
    "en": {
        "title": "Private Dolphin Speedboat Tour",
        "shortDescription": (
            "Explore the Red Sea on a private four-hour "
            "speedboat adventure with wild dolphin encounters, "
            "White Island and two snorkelling stops."
        ),
        "overview": [
            "Discover the Red Sea exclusively with your own group aboard a private speedboat.",
            "Explore the Dolphin House area, where wild dolphins may be encountered in their natural habitat.",
            "Visit White Island and, depending on sea conditions, another island along the route.",
            "Enjoy two snorkelling stops to discover colourful coral reefs and marine life.",
            "Your experience includes four hours on the water, with private hotel transfers arranged separately around the boat departure."
        ],
        "highlights": [
            "Private speedboat for up to six guests",
            "Opportunity to encounter wild dolphins",
            "Visit White Island",
            "Two snorkelling stops",
            "Four hours on the Red Sea",
            "Morning or afternoon departure",
            "Family-friendly experience from age three"
        ],
        "itinerary": [
            {
                "id": "hotel-pickup",
                "title": "Private hotel pickup",
                "description": "Travel from your hotel to the marina in an air-conditioned vehicle. Your pickup time will be confirmed separately."
            },
            {
                "id": "boat-departure",
                "title": "Begin your private speedboat adventure",
                "description": "Meet your skipper and guide before departing at 08:00 or 13:00."
            },
            {
                "id": "dolphin-house",
                "title": "Explore Dolphin House",
                "description": "Look for wild dolphins in their natural habitat. Encounters and swimming opportunities depend on animal behaviour and safety conditions."
            },
            {
                "id": "island-visit",
                "title": "Discover White Island",
                "description": "Enjoy the island scenery and turquoise waters. An additional island may be visited depending on conditions."
            },
            {
                "id": "snorkelling",
                "title": "Two snorkelling stops",
                "description": "Explore Red Sea coral reefs and marine life with your snorkelling guide."
            },
            {
                "id": "hotel-return",
                "title": "Return to your hotel",
                "description": "Return to the marina after approximately four hours on the water, followed by your hotel transfer."
            }
        ],
        "included": [
            "Private speedboat",
            "Air-conditioned hotel pickup and return transfer",
            "Professional skipper",
            "Snorkelling guide",
            "Snorkelling equipment",
            "Life jackets",
            "Drinking water",
            "Soft drinks",
            "Fresh fruit and snacks",
            "Marine park and environmental fees"
        ],
        "excluded": [
            "Lunch",
            "Photography and video services"
        ],
        "importantInformation": [
            "Minimum participant age is three years.",
            "At least two adults are required per booking.",
            "Maximum capacity is six participants.",
            "Adults and children pay EUR 60 per person.",
            "Children may snorkel subject to swimming ability, adult supervision and safety conditions.",
            "Dolphins are wild animals. Sightings and swimming encounters cannot be guaranteed.",
            "Never chase, touch, feed or disturb marine wildlife.",
            "Boat departures are at 08:00 and 13:00. Hotel pickup times are confirmed separately.",
            "The four-hour duration excludes hotel transfers.",
            "Regional hotel pickup surcharges may apply.",
            "The itinerary and order of stops may change according to weather, sea conditions and safety requirements."
        ],
        "whatToBring": [
            "Swimwear",
            "Towel",
            "Sun protection",
            "Sunglasses",
            "Comfortable clothing",
            "Waterproof bag for personal belongings"
        ],
        "faqs": [
            {
                "id": "private",
                "question": "Is the speedboat exclusively for our group?",
                "answer": "Yes. This experience is private and accommodates a maximum of six participants."
            },
            {
                "id": "price",
                "question": "How much does the tour cost?",
                "answer": "Adults and children pay EUR 60 per person. A minimum of two adults is required. Regional pickup surcharges may apply."
            },
            {
                "id": "dolphins",
                "question": "Are dolphin sightings guaranteed?",
                "answer": "No. Dolphins are wild animals, and sightings or swimming encounters cannot be guaranteed."
            },
            {
                "id": "children",
                "question": "Can children participate?",
                "answer": "Yes, from age three. Snorkelling depends on swimming ability, adult supervision and safety conditions."
            },
            {
                "id": "duration",
                "question": "How long is the experience?",
                "answer": "The speedboat experience lasts approximately four hours on the water. Hotel transfers require additional time."
            },
            {
                "id": "departures",
                "question": "What departure times are available?",
                "answer": "Boat departures are scheduled daily at 08:00 and 13:00, subject to confirmation. Hotel pickup times are arranged separately."
            },
            {
                "id": "islands",
                "question": "Which islands will we visit?",
                "answer": "The planned route includes White Island and the Dolphin House area. An additional island may be visited depending on conditions."
            },
            {
                "id": "equipment",
                "question": "Is snorkelling equipment included?",
                "answer": "Yes. Snorkelling equipment, life jackets and a snorkelling guide are included."
            },
            {
                "id": "food",
                "question": "Are food and drinks included?",
                "answer": "Drinking water, soft drinks, fresh fruit and snacks are included. Lunch is not included."
            },
            {
                "id": "pickup",
                "question": "Are hotel transfers included?",
                "answer": "Private air-conditioned hotel transfers are provided. Additional charges may apply depending on your hotel region."
            }
        ],
        "imageAlt": "Private speedboat excursion on the Red Sea near Hurghada",
        "seo": {
            "title": "Private Dolphin Speedboat Tour Hurghada",
            "description": "Explore Dolphin House, White Island and Red Sea coral reefs on a private four-hour speedboat tour from Hurghada, from EUR 60 per person."
        }
    },
    "de": {
        "title": "Private Delfin-Speedboot-Tour",
        "shortDescription": (
            "Entdecken Sie das Rote Meer auf einer privaten "
            "vierstündigen Speedboot-Tour mit möglichen "
            "Delfinbegegnungen, White Island und zwei Schnorchelstopps."
        ),
        "overview": [
            "Entdecken Sie das Rote Meer exklusiv mit Ihrer eigenen Gruppe an Bord eines privaten Speedboots.",
            "Erkunden Sie das Gebiet Dolphin House, in dem Sie mit etwas Glück freilebende Delfine in ihrem natürlichen Lebensraum beobachten können.",
            "Besuchen Sie White Island und abhängig von den Meeresbedingungen eine weitere Insel entlang der Route.",
            "Entdecken Sie bei zwei Schnorchelstopps farbenfrohe Korallenriffe und die faszinierende Unterwasserwelt.",
            "Das Erlebnis umfasst vier Stunden auf dem Wasser. Die privaten Hoteltransfers werden separat auf die Abfahrtszeit des Bootes abgestimmt."
        ],
        "highlights": [
            "Privates Speedboot für bis zu sechs Gäste",
            "Mögliche Begegnungen mit freilebenden Delfinen",
            "Besuch von White Island",
            "Zwei Schnorchelstopps",
            "Vier Stunden auf dem Roten Meer",
            "Abfahrt am Vormittag oder Nachmittag",
            "Familienfreundliches Erlebnis ab drei Jahren"
        ],
        "itinerary": [
            {
                "id": "hotel-pickup",
                "title": "Private Abholung vom Hotel",
                "description": "Fahren Sie in einem klimatisierten Fahrzeug vom Hotel zum Yachthafen. Ihre Abholzeit wird separat bestätigt."
            },
            {
                "id": "boat-departure",
                "title": "Beginn Ihrer privaten Speedboot-Tour",
                "description": "Lernen Sie Ihren Skipper und Schnorchelguide kennen, bevor das Boot um 08:00 oder 13:00 Uhr ablegt."
            },
            {
                "id": "dolphin-house",
                "title": "Dolphin House entdecken",
                "description": "Halten Sie Ausschau nach freilebenden Delfinen. Begegnungen und Schwimmmöglichkeiten hängen vom Verhalten der Tiere und den Sicherheitsbedingungen ab."
            },
            {
                "id": "island-visit",
                "title": "White Island entdecken",
                "description": "Genießen Sie die Insellandschaft und das türkisfarbene Wasser. Je nach Bedingungen kann eine weitere Insel besucht werden."
            },
            {
                "id": "snorkelling",
                "title": "Zwei Schnorchelstopps",
                "description": "Erkunden Sie gemeinsam mit Ihrem Schnorchelguide die Korallenriffe und Unterwasserwelt des Roten Meeres."
            },
            {
                "id": "hotel-return",
                "title": "Rücktransfer zum Hotel",
                "description": "Nach etwa vier Stunden auf dem Wasser kehren Sie zum Yachthafen zurück. Anschließend erfolgt der Transfer zu Ihrem Hotel."
            }
        ],
        "included": [
            "Privates Speedboot",
            "Klimatisierter privater Hoteltransfer",
            "Professioneller Skipper",
            "Schnorchelguide",
            "Schnorchelausrüstung",
            "Schwimmwesten",
            "Trinkwasser",
            "Alkoholfreie Getränke",
            "Frisches Obst und Snacks",
            "Nationalpark- und Umweltgebühren"
        ],
        "excluded": [
            "Mittagessen",
            "Foto- und Videoservice"
        ],
        "importantInformation": [
            "Das Mindestalter beträgt drei Jahre.",
            "Pro Buchung sind mindestens zwei Erwachsene erforderlich.",
            "Die maximale Teilnehmerzahl beträgt sechs Personen.",
            "Erwachsene und Kinder zahlen jeweils 60 EUR pro Person.",
            "Kinder dürfen abhängig von ihren Schwimmfähigkeiten, unter Aufsicht eines Erwachsenen und bei geeigneten Sicherheitsbedingungen schnorcheln.",
            "Delfine sind freilebende Wildtiere. Sichtungen und Schwimmbegegnungen können nicht garantiert werden.",
            "Meerestiere dürfen nicht verfolgt, berührt, gefüttert oder gestört werden.",
            "Die Bootsabfahrten erfolgen um 08:00 und 13:00 Uhr. Hotelabholzeiten werden separat bestätigt.",
            "Die vierstündige Dauer beinhaltet keine Hoteltransfers.",
            "Je nach Hotelregion können Transferzuschläge anfallen.",
            "Die Route und Reihenfolge der Stopps können wetter-, meeres- und sicherheitsbedingt angepasst werden."
        ],
        "whatToBring": [
            "Badebekleidung",
            "Handtuch",
            "Sonnenschutz",
            "Sonnenbrille",
            "Bequeme Kleidung",
            "Wasserdichte Tasche für persönliche Gegenstände"
        ],
        "faqs": [
            {
                "id": "private",
                "question": "Ist das Speedboot ausschließlich für unsere Gruppe?",
                "answer": "Ja. Die Tour ist privat und bietet Platz für maximal sechs Teilnehmer."
            },
            {
                "id": "price",
                "question": "Was kostet die Tour?",
                "answer": "Erwachsene und Kinder zahlen jeweils 60 EUR pro Person. Mindestens zwei Erwachsene sind erforderlich. Regionale Transferzuschläge können anfallen."
            },
            {
                "id": "dolphins",
                "question": "Sind Delfinsichtungen garantiert?",
                "answer": "Nein. Delfine sind freilebende Wildtiere. Sichtungen und Schwimmbegegnungen können nicht garantiert werden."
            },
            {
                "id": "children",
                "question": "Können Kinder teilnehmen?",
                "answer": "Ja, ab drei Jahren. Das Schnorcheln hängt von den Schwimmfähigkeiten, der Aufsicht durch Erwachsene und den Sicherheitsbedingungen ab."
            },
            {
                "id": "duration",
                "question": "Wie lange dauert das Erlebnis?",
                "answer": "Die Speedboot-Tour dauert etwa vier Stunden auf dem Wasser. Hoteltransfers benötigen zusätzliche Zeit."
            },
            {
                "id": "departures",
                "question": "Welche Abfahrtszeiten stehen zur Verfügung?",
                "answer": "Die Bootsabfahrten sind täglich um 08:00 und 13:00 Uhr vorgesehen und müssen bestätigt werden. Hotelabholzeiten werden separat vereinbart."
            },
            {
                "id": "islands",
                "question": "Welche Inseln werden besucht?",
                "answer": "Die geplante Route umfasst White Island und das Gebiet Dolphin House. Je nach Bedingungen kann eine weitere Insel besucht werden."
            },
            {
                "id": "equipment",
                "question": "Ist die Schnorchelausrüstung inklusive?",
                "answer": "Ja. Schnorchelausrüstung, Schwimmwesten und ein Schnorchelguide sind im Preis enthalten."
            },
            {
                "id": "food",
                "question": "Sind Speisen und Getränke inklusive?",
                "answer": "Trinkwasser, alkoholfreie Getränke, frisches Obst und Snacks sind inklusive. Mittagessen ist nicht enthalten."
            },
            {
                "id": "pickup",
                "question": "Sind Hoteltransfers inklusive?",
                "answer": "Private klimatisierte Hoteltransfers werden angeboten. Je nach Hotelregion können zusätzliche Kosten anfallen."
            }
        ],
        "imageAlt": "Private Speedboot-Tour auf dem Roten Meer bei Hurghada",
        "seo": {
            "title": "Private Delfin-Speedboot-Tour Hurghada",
            "description": "Entdecken Sie Dolphin House, White Island und Korallenriffe auf einer privaten vierstündigen Speedboot-Tour ab Hurghada für 60 EUR pro Person."
        }
    }
}

for field in ["itinerary", "faqs"]:
    assert [
        item["id"] for item in content["en"][field]
    ] == [
        item["id"] for item in content["de"][field]
    ]

documents = {}

for lang, fields in content.items():
    path = root / lang / f"{experience_id}.json"

    existing = json.loads(path.read_text())

    assert existing["status"] == "draft"
    assert existing["experienceId"] == experience_id
    assert existing["language"] == lang

    documents[lang] = {
        "schemaVersion": 1,
        "experienceId": experience_id,
        "language": lang,
        "version": "1.0.0",
        "status": "draft",
        **fields
    }

for lang, document in documents.items():
    path = root / lang / f"{experience_id}.json"

    path.write_text(
        json.dumps(
            document,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print(f"PASS: {lang.upper()} content generated")
    print(f"  Highlights: {len(document['highlights'])}")
    print(f"  Itinerary stages: {len(document['itinerary'])}")
    print(f"  FAQs: {len(document['faqs'])}")

print("PASS: Bilingual itinerary parity")
print("PASS: Bilingual FAQ parity")
print("PASS: Both documents remain unpublished drafts")
