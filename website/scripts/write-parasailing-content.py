import json
from pathlib import Path

root = Path("src/data/experiences")
experience_id = "11809"

documents = {}

# ==================================================
# ENGLISH CONTENT
# ==================================================

documents["en"] = {
    "title": "Parasailing in Hurghada",

    "shortDescription": (
        "See Hurghada from above during a 5–10-minute "
        "parasailing flight over the Red Sea, with single "
        "and tandem flights, professional instruction "
        "and hotel transfers included."
    ),

    "overview": [
        "Discover a completely different perspective of Hurghada as you rise above the Red Sea during a parasailing flight.",

        "Enjoy panoramic views of the coastline, turquoise water and surrounding seascape while being towed by a speedboat.",

        "Choose between a single flight or a tandem flight with a companion, subject to the applicable participation requirements and final operator approval.",

        "The experience includes hotel transportation, speedboat transportation, professional instruction, safety equipment, life jackets and refreshments. The actual flight lasts approximately 5–10 minutes, while the overall excursion duration is flexible."
    ],

    "highlights": [
        "Panoramic views of Hurghada and the Red Sea",
        "Approximately 5–10 minutes of flight time",
        "Single and tandem flight arrangements",
        "Professional instruction",
        "Safety equipment and life jackets included",
        "Hotel and speedboat transportation included",
        "Soft drinks and drinking water included"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Hotel pickup",
            "description": "Travel from your hotel to the departure location in an air-conditioned vehicle."
        },
        {
            "id": "safety-briefing",
            "title": "Preparation and safety briefing",
            "description": "Meet the instructor, receive a safety briefing and have your flight arrangement and participation requirements checked."
        },
        {
            "id": "speedboat",
            "title": "Speedboat experience",
            "description": "Board the speedboat and travel to the parasailing activity area."
        },
        {
            "id": "parasailing",
            "title": "Fly above the Red Sea",
            "description": "Enjoy approximately 5–10 minutes of parasailing, with panoramic views of Hurghada and the coastline."
        },
        {
            "id": "hotel-return",
            "title": "Return to your hotel",
            "description": "After completing the activity, return to your hotel by air-conditioned transportation."
        }
    ],

    "included": [
        "Hotel pickup and drop-off according to pickup-zone pricing",
        "Air-conditioned transportation",
        "Parasailing flight",
        "Speedboat transportation",
        "Professional instructor",
        "Safety equipment and life jackets",
        "Drinking water",
        "Soft drinks"
    ],

    "excluded": [
        "Photography and video services",
        "Applicable pickup-zone surcharges",
        "Personal purchases and expenses",
        "Voluntary gratuities"
    ],

    "importantInformation": [
        "The overall excursion duration is flexible.",
        "The actual parasailing flight lasts approximately 5–10 minutes.",
        "The scheduled departure is daily at 09:00.",
        "Your individual hotel pickup time will be confirmed separately.",
        "The minimum participant age is six years.",
        "Children may participate only in a tandem flight accompanied by an adult.",
        "The minimum weight for a single flight is 50 kg.",
        "The maximum individual participant weight is 100 kg.",
        "The maximum combined weight for a tandem flight is 200 kg.",
        "Infants cannot participate in this experience.",
        "All flight arrangements are subject to final operator approval, equipment limitations and prevailing weather conditions.",
        "Please disclose any relevant health or mobility concerns to the operator before participating.",
        "The activity may be postponed, modified or cancelled when conditions do not permit safe operation."
    ],

    "whatToBring": [
        "Comfortable clothing",
        "Swimwear",
        "Towel",
        "Sun protection",
        "Hat and sunglasses",
        "Money for personal expenses"
    ],

    "faqs": [
        {
            "id": "flight-duration",
            "question": "How long is the parasailing flight?",
            "answer": "The actual flight lasts approximately 5–10 minutes. The overall excursion duration is flexible."
        },
        {
            "id": "tandem",
            "question": "Can two people fly together?",
            "answer": "Yes. Tandem flights are available, subject to individual and combined weight limits and final operator approval."
        },
        {
            "id": "minimum-age",
            "question": "What is the minimum age for parasailing?",
            "answer": "The minimum age is six years. Children must fly in tandem with an accompanying adult."
        },
        {
            "id": "weight-restrictions",
            "question": "Are there weight restrictions?",
            "answer": "The minimum weight for a single flight is 50 kg. The maximum individual weight is 100 kg, and the maximum combined tandem weight is 200 kg. The operator must approve each flight arrangement."
        },
        {
            "id": "equipment",
            "question": "Is safety equipment included?",
            "answer": "Yes. Safety equipment, life jackets and professional instruction are included."
        },
        {
            "id": "photography",
            "question": "Are photos and videos included?",
            "answer": "No. Photography and video services are not included in the excursion price."
        },
        {
            "id": "weather",
            "question": "What happens if the weather is unsuitable?",
            "answer": "The operator assesses weather and sea conditions before the activity. If conditions are unsuitable, the experience may be postponed, modified or cancelled."
        },
        {
            "id": "pickup",
            "question": "Is hotel transportation included?",
            "answer": "Yes. Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
        }
    ],

    "imageAlt": "Parasailing above the Red Sea coastline in Hurghada",

    "seo": {
        "title": "Parasailing in Hurghada with Hotel Transfer",
        "description": "Experience parasailing in Hurghada with a 5–10-minute Red Sea flight, single or tandem options, professional instruction and hotel transfers."
    }
}


# ==================================================
# GERMAN CONTENT
# ==================================================

documents["de"] = {
    "title": "Parasailing in Hurghada",

    "shortDescription": (
        "Erleben Sie Hurghada aus der Vogelperspektive "
        "bei einem 5–10-minütigen Parasailing-Flug "
        "über dem Roten Meer. Einzel- und Tandemflüge, "
        "professionelle Betreuung und Hoteltransfer inklusive."
    ),

    "overview": [
        "Entdecken Sie Hurghada aus einer völlig neuen Perspektive, während Sie bei einem Parasailing-Flug über dem Roten Meer schweben.",

        "Genießen Sie den Panoramablick auf die Küste, das türkisfarbene Wasser und die umliegende Meereslandschaft, während Sie von einem Schnellboot gezogen werden.",

        "Wählen Sie zwischen einem Einzelflug oder einem Tandemflug mit einer Begleitperson. Voraussetzung sind die Einhaltung der Teilnahmebedingungen und die abschließende Freigabe durch den Veranstalter.",

        "Hoteltransfer, Schnellbootfahrt, professionelle Einweisung, Sicherheitsausrüstung, Schwimmwesten und Erfrischungen sind inklusive. Die reine Flugzeit beträgt etwa 5–10 Minuten, während die Gesamtdauer des Ausflugs flexibel ist."
    ],

    "highlights": [
        "Panoramablick auf Hurghada und das Rote Meer",
        "Etwa 5–10 Minuten reine Flugzeit",
        "Einzel- und Tandemflüge möglich",
        "Professionelle Einweisung",
        "Sicherheitsausrüstung und Schwimmwesten inklusive",
        "Hoteltransfer und Schnellbootfahrt inklusive",
        "Alkoholfreie Getränke und Trinkwasser inklusive"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Abholung vom Hotel",
            "description": "Ein klimatisiertes Fahrzeug bringt Sie von Ihrem Hotel zum Abfahrtsort."
        },
        {
            "id": "safety-briefing",
            "title": "Vorbereitung und Sicherheitseinweisung",
            "description": "Lernen Sie den Instruktor kennen, erhalten Sie eine Sicherheitseinweisung und lassen Sie Ihre Flugkonstellation sowie die Teilnahmevoraussetzungen überprüfen."
        },
        {
            "id": "speedboat",
            "title": "Fahrt mit dem Schnellboot",
            "description": "Gehen Sie an Bord des Schnellbootes und fahren Sie zum Bereich, in dem das Parasailing stattfindet."
        },
        {
            "id": "parasailing",
            "title": "Flug über dem Roten Meer",
            "description": "Genießen Sie etwa 5–10 Minuten Parasailing mit Panoramablick auf Hurghada und die Küste."
        },
        {
            "id": "hotel-return",
            "title": "Rückfahrt zum Hotel",
            "description": "Nach Abschluss der Aktivität werden Sie mit einem klimatisierten Fahrzeug zu Ihrem Hotel zurückgebracht."
        }
    ],

    "included": [
        "Hotelabholung und Rücktransfer gemäß Transferzone",
        "Klimatisierter Transport",
        "Parasailing-Flug",
        "Schnellbootfahrt",
        "Professioneller Instruktor",
        "Sicherheitsausrüstung und Schwimmwesten",
        "Trinkwasser",
        "Alkoholfreie Getränke"
    ],

    "excluded": [
        "Foto- und Videoaufnahmen",
        "Gegebenenfalls anfallende Transferzuschläge",
        "Persönliche Einkäufe und Ausgaben",
        "Freiwillige Trinkgelder"
    ],

    "importantInformation": [
        "Die Gesamtdauer des Ausflugs ist flexibel.",
        "Die reine Parasailing-Flugzeit beträgt etwa 5–10 Minuten.",
        "Die planmäßige Abfahrt erfolgt täglich um 09:00 Uhr.",
        "Ihre individuelle Hotelabholzeit wird separat bestätigt.",
        "Das Mindestalter für die Teilnahme beträgt sechs Jahre.",
        "Kinder dürfen ausschließlich bei einem Tandemflug in Begleitung eines Erwachsenen teilnehmen.",
        "Das Mindestgewicht für einen Einzelflug beträgt 50 kg.",
        "Das maximale Körpergewicht pro Teilnehmer beträgt 100 kg.",
        "Das maximale Gesamtgewicht bei einem Tandemflug beträgt 200 kg.",
        "Kleinkinder können an diesem Ausflug nicht teilnehmen.",
        "Alle Flugkonstellationen unterliegen der abschließenden Freigabe durch den Veranstalter, den technischen Ausrüstungsgrenzen und den aktuellen Wetterbedingungen.",
        "Bitte informieren Sie den Veranstalter vor der Teilnahme über relevante gesundheitliche oder mobilitätsbezogene Einschränkungen.",
        "Bei ungeeigneten Bedingungen kann die Aktivität verschoben, angepasst oder abgesagt werden."
    ],

    "whatToBring": [
        "Bequeme Kleidung",
        "Badekleidung",
        "Handtuch",
        "Sonnenschutz",
        "Kopfbedeckung und Sonnenbrille",
        "Geld für persönliche Ausgaben"
    ],

    "faqs": [
        {
            "id": "flight-duration",
            "question": "Wie lange dauert der Parasailing-Flug?",
            "answer": "Die reine Flugzeit beträgt etwa 5–10 Minuten. Die Gesamtdauer des Ausflugs ist flexibel."
        },
        {
            "id": "tandem",
            "question": "Können zwei Personen gemeinsam fliegen?",
            "answer": "Ja. Tandemflüge sind unter Einhaltung der individuellen und gemeinsamen Gewichtsgrenzen sowie nach Freigabe durch den Veranstalter möglich."
        },
        {
            "id": "minimum-age",
            "question": "Ab welchem Alter ist Parasailing möglich?",
            "answer": "Das Mindestalter beträgt sechs Jahre. Kinder dürfen ausschließlich gemeinsam mit einem Erwachsenen im Tandem fliegen."
        },
        {
            "id": "weight-restrictions",
            "question": "Gibt es Gewichtsbeschränkungen?",
            "answer": "Das Mindestgewicht für einen Einzelflug beträgt 50 kg. Das maximale Körpergewicht pro Teilnehmer beträgt 100 kg und das maximale Gesamtgewicht beim Tandemflug 200 kg. Jede Flugkonstellation muss vom Veranstalter freigegeben werden."
        },
        {
            "id": "equipment",
            "question": "Ist die Sicherheitsausrüstung inklusive?",
            "answer": "Ja. Sicherheitsausrüstung, Schwimmwesten und eine professionelle Einweisung sind im Preis enthalten."
        },
        {
            "id": "photography",
            "question": "Sind Fotos und Videos inklusive?",
            "answer": "Nein. Foto- und Videoaufnahmen sind nicht im Ausflugspreis enthalten."
        },
        {
            "id": "weather",
            "question": "Was passiert bei ungeeignetem Wetter?",
            "answer": "Der Veranstalter beurteilt vor der Aktivität die Wetter- und Seebedingungen. Bei ungeeigneten Bedingungen kann der Ausflug verschoben, angepasst oder abgesagt werden."
        },
        {
            "id": "pickup",
            "question": "Ist der Hoteltransfer inklusive?",
            "answer": "Ja. Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
        }
    ],

    "imageAlt": "Parasailing über der Küste des Roten Meeres bei Hurghada",

    "seo": {
        "title": "Parasailing in Hurghada mit Hoteltransfer",
        "description": "Parasailing in Hurghada mit 5–10 Minuten Flugzeit über dem Roten Meer, Einzel- und Tandemflügen, professioneller Betreuung und Hoteltransfer."
    }
}


# ==================================================
# VALIDATE TRANSLATION PARITY
# ==================================================

for field in ["itinerary", "faqs"]:

    assert [
        item["id"] for item in documents["en"][field]
    ] == [
        item["id"] for item in documents["de"][field]
    ], field

for field in [
    "overview",
    "highlights",
    "included",
    "excluded",
    "importantInformation",
    "whatToBring"
]:

    assert len(documents["en"][field]) == len(
        documents["de"][field]
    ), field


# ==================================================
# WRITE CONTENT DRAFTS
# ==================================================

pending = []

for language, content in documents.items():

    path = root / language / f"{experience_id}.json"

    existing = json.loads(path.read_text())

    assert existing["experienceId"] == experience_id
    assert existing["language"] == language
    assert existing["schemaVersion"] == 1
    assert existing["status"] == "draft"

    updated = {
        **existing,
        **content
    }

    serialized = json.dumps(
        updated,
        ensure_ascii=False
    ).lower()

    for prohibited in [
        "banana boat",
        "sofa boat",
        "jet skiing",
        "tube rides",
        "bananenboot",
        "sofaboot",
        "jetski"
    ]:

        assert prohibited not in serialized, prohibited

    pending.append((path, updated))

for path, updated in pending:

    path.write_text(
        json.dumps(
            updated,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print("PASS:", path)

print("\nSUCCESS: Parasailing bilingual content generated")
print("PASS: Translation parity verified")
print("PASS: Unrelated water activities removed")
print("PASS: Both documents remain drafts")
