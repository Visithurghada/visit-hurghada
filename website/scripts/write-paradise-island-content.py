import json
from pathlib import Path

root = Path("src/data/experiences")
experience_id = "11728"

documents = {}

# ==================================================
# ENGLISH CONTENT
# ==================================================

documents["en"] = {
    "title": "Paradise Island Boat Trip from Hurghada",

    "shortDescription": (
        "Discover Paradise Island on an eight-hour Red Sea "
        "boat excursion with two guided snorkeling stops, "
        "two hours at the beach, lunch on board and hotel transfers."
    ),

    "overview": [
        "Combine a relaxing island escape with an underwater adventure on this full-day excursion from Hurghada to Paradise Island.",

        "Explore colorful coral reefs and tropical marine life during two guided snorkeling stops. Snorkeling equipment and life jackets are included, together with the assistance of a professional snorkeling guide.",

        "Spend approximately two hours at Paradise Island, where you can swim in the turquoise water, relax on a sunbed or enjoy the sandy beach.",

        "With island entrance, lunch on board, refreshments and hotel transportation included, you can enjoy a complete day on the Red Sea without organizing each activity separately."
    ],

    "highlights": [
        "Eight-hour Red Sea excursion",
        "Approximately two hours at Paradise Island",
        "Two guided snorkeling stops",
        "Coral reefs and tropical marine life",
        "Sunbeds and umbrellas included",
        "Lunch and refreshments on board",
        "Snorkeling equipment and life jackets included"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Hotel pickup",
            "description": "Travel from your hotel to the departure marina in an air-conditioned vehicle."
        },
        {
            "id": "boat-departure",
            "title": "Set sail on the Red Sea",
            "description": "Board the shared excursion boat and enjoy the coastal scenery as you travel towards the island area."
        },
        {
            "id": "snorkeling",
            "title": "Two guided snorkeling stops",
            "description": "Explore coral reefs and marine life with a professional snorkeling guide. Snorkeling equipment and life jackets are provided."
        },
        {
            "id": "island-visit",
            "title": "Relax at Paradise Island",
            "description": "Enjoy approximately two hours on the island, with time for swimming, sunbathing and relaxing."
        },
        {
            "id": "lunch",
            "title": "Lunch on board",
            "description": "Enjoy an included lunch, soft drinks and drinking water during your boat excursion."
        },
        {
            "id": "hotel-return",
            "title": "Return to your hotel",
            "description": "Return to the marina and continue to your hotel by air-conditioned transportation."
        }
    ],

    "included": [
        "Hotel pickup and drop-off according to pickup-zone pricing",
        "Air-conditioned transportation",
        "Shared boat excursion",
        "Paradise Island entrance fee",
        "Snorkeling equipment",
        "Professional snorkeling guide",
        "Two snorkeling stops",
        "Lunch on board",
        "Soft drinks and drinking water",
        "Environmental fees",
        "Sunbeds and umbrellas at Paradise Island",
        "Life jackets"
    ],

    "excluded": [
        "Applicable pickup-zone surcharges",
        "Personal purchases and expenses",
        "Voluntary gratuities"
    ],

    "importantInformation": [
        "The excursion lasts approximately eight hours.",
        "The scheduled departure is daily at 08:00.",
        "Your individual hotel pickup time will be confirmed separately.",
        "This is a shared boat excursion, not a private charter.",
        "The maximum booking size is 16 participants, including infants.",
        "Approximately two hours are planned for the island visit.",
        "Snorkeling locations and the order of activities may change according to weather and sea conditions.",
        "Marine wildlife sightings cannot be guaranteed.",
        "Please inform us in advance of any specific accessibility or equipment requirements.",
        "Please do not touch coral reefs or disturb marine wildlife."
    ],

    "whatToBring": [
        "Swimwear",
        "Beach towel",
        "Sun protection",
        "Hat and sunglasses",
        "Comfortable clothing",
        "Waterproof phone pouch",
        "Money for personal purchases"
    ],

    "faqs": [
        {
            "id": "duration",
            "question": "How long is the Paradise Island excursion?",
            "answer": "The excursion lasts approximately eight hours, including hotel transportation."
        },
        {
            "id": "island-time",
            "question": "How much time will we spend at Paradise Island?",
            "answer": "Approximately two hours are planned for your island visit."
        },
        {
            "id": "snorkeling",
            "question": "Is snorkeling included?",
            "answer": "Yes. Two snorkeling stops, snorkeling equipment, life jackets and a professional snorkeling guide are included."
        },
        {
            "id": "beginners",
            "question": "Can beginners join the snorkeling activities?",
            "answer": "A professional snorkeling guide and life jackets are provided. Please inform the guide about your swimming ability before entering the water."
        },
        {
            "id": "food",
            "question": "Where is lunch served?",
            "answer": "Lunch is served on board the excursion boat. Soft drinks and drinking water are also included."
        },
        {
            "id": "beach-facilities",
            "question": "Are sunbeds and umbrellas included?",
            "answer": "Yes. Sunbeds and umbrellas at Paradise Island are included."
        },
        {
            "id": "children",
            "question": "Can children join the excursion?",
            "answer": "Yes. Children and infants can be included in the booking. Please discuss specific safety and equipment requirements with us in advance."
        },
        {
            "id": "pickup",
            "question": "Is hotel transportation included?",
            "answer": "Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
        },
        {
            "id": "shared-boat",
            "question": "Is this a private boat excursion?",
            "answer": "No. This is a shared excursion boat with other guests."
        }
    ],

    "imageAlt": "Paradise Island beach and turquoise Red Sea water near Hurghada",

    "seo": {
        "title": "Paradise Island Boat Trip from Hurghada",
        "description": "Explore Paradise Island on an 8-hour boat trip from Hurghada with two guided snorkeling stops, beach access, lunch, drinks and hotel transfers."
    }
}


# ==================================================
# GERMAN CONTENT
# ==================================================

documents["de"] = {
    "title": "Paradise Island Bootsausflug ab Hurghada",

    "shortDescription": (
        "Entdecken Sie Paradise Island bei einem achtstündigen "
        "Bootsausflug auf dem Roten Meer mit zwei geführten "
        "Schnorchelstopps, zwei Stunden am Strand, "
        "Mittagessen an Bord und Hoteltransfer."
    ),

    "overview": [
        "Verbinden Sie einen entspannten Inselaufenthalt mit einem Abenteuer unter Wasser. Dieser ganztägige Bootsausflug führt Sie von Hurghada nach Paradise Island.",

        "Entdecken Sie farbenfrohe Korallenriffe und die tropische Unterwasserwelt bei zwei geführten Schnorchelstopps. Schnorchelausrüstung, Schwimmwesten und die Betreuung durch einen professionellen Schnorchelguide sind inklusive.",

        "Verbringen Sie etwa zwei Stunden auf Paradise Island. Schwimmen Sie im türkisblauen Wasser, entspannen Sie auf einer Sonnenliege oder genießen Sie den Sandstrand.",

        "Inseleintritt, Mittagessen an Bord, Erfrischungen und Hoteltransfer sind bereits enthalten. So erleben Sie einen abwechslungsreichen Tag auf dem Roten Meer, ohne jede Aktivität einzeln organisieren zu müssen."
    ],

    "highlights": [
        "Achtstündiger Ausflug auf dem Roten Meer",
        "Etwa zwei Stunden Aufenthalt auf Paradise Island",
        "Zwei geführte Schnorchelstopps",
        "Korallenriffe und tropische Unterwasserwelt",
        "Sonnenliegen und Sonnenschirme inklusive",
        "Mittagessen und Erfrischungen an Bord",
        "Schnorchelausrüstung und Schwimmwesten inklusive"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Abholung vom Hotel",
            "description": "Ein klimatisiertes Fahrzeug bringt Sie von Ihrem Hotel zum Abfahrtshafen."
        },
        {
            "id": "boat-departure",
            "title": "Bootsfahrt auf dem Roten Meer",
            "description": "Gehen Sie an Bord des Ausflugsbootes und genießen Sie die Aussicht auf die Küste während der Fahrt in Richtung Inselgebiet."
        },
        {
            "id": "snorkeling",
            "title": "Zwei geführte Schnorchelstopps",
            "description": "Entdecken Sie Korallenriffe und die Unterwasserwelt mit einem professionellen Schnorchelguide. Schnorchelausrüstung und Schwimmwesten werden bereitgestellt."
        },
        {
            "id": "island-visit",
            "title": "Entspannung auf Paradise Island",
            "description": "Verbringen Sie etwa zwei Stunden auf der Insel mit Zeit zum Schwimmen, Sonnenbaden und Entspannen."
        },
        {
            "id": "lunch",
            "title": "Mittagessen an Bord",
            "description": "Genießen Sie während des Bootsausflugs ein inkludiertes Mittagessen sowie alkoholfreie Getränke und Trinkwasser."
        },
        {
            "id": "hotel-return",
            "title": "Rückfahrt zum Hotel",
            "description": "Nach der Rückkehr zum Hafen werden Sie mit einem klimatisierten Fahrzeug zu Ihrem Hotel gebracht."
        }
    ],

    "included": [
        "Hotelabholung und Rücktransfer gemäß Transferzone",
        "Klimatisierter Transport",
        "Bootsausflug in einer Gruppe",
        "Eintritt nach Paradise Island",
        "Schnorchelausrüstung",
        "Professioneller Schnorchelguide",
        "Zwei Schnorchelstopps",
        "Mittagessen an Bord",
        "Alkoholfreie Getränke und Trinkwasser",
        "Umweltgebühren",
        "Sonnenliegen und Sonnenschirme auf Paradise Island",
        "Schwimmwesten"
    ],

    "excluded": [
        "Gegebenenfalls anfallende Transferzuschläge",
        "Persönliche Einkäufe und Ausgaben",
        "Freiwillige Trinkgelder"
    ],

    "importantInformation": [
        "Der Ausflug dauert etwa acht Stunden.",
        "Die planmäßige Abfahrt erfolgt täglich um 08:00 Uhr.",
        "Ihre individuelle Hotelabholzeit wird separat bestätigt.",
        "Es handelt sich um einen Gruppenausflug und nicht um einen privaten Bootscharter.",
        "Pro Buchung sind maximal 16 Teilnehmer einschließlich Kleinkindern möglich.",
        "Für den Inselaufenthalt sind etwa zwei Stunden vorgesehen.",
        "Schnorchelplätze und die Reihenfolge der Aktivitäten können sich aufgrund der Wetter- und Seebedingungen ändern.",
        "Sichtungen bestimmter Meerestiere können nicht garantiert werden.",
        "Bitte informieren Sie uns vorab über besondere Anforderungen an Barrierefreiheit oder Ausrüstung.",
        "Bitte berühren Sie keine Korallen und stören Sie keine Meerestiere."
    ],

    "whatToBring": [
        "Badekleidung",
        "Strandtuch",
        "Sonnenschutz",
        "Kopfbedeckung und Sonnenbrille",
        "Bequeme Kleidung",
        "Wasserdichte Handyhülle",
        "Geld für persönliche Einkäufe"
    ],

    "faqs": [
        {
            "id": "duration",
            "question": "Wie lange dauert der Paradise Island Ausflug?",
            "answer": "Der Ausflug dauert einschließlich Hoteltransfer etwa acht Stunden."
        },
        {
            "id": "island-time",
            "question": "Wie lange bleiben wir auf Paradise Island?",
            "answer": "Für den Inselaufenthalt sind etwa zwei Stunden vorgesehen."
        },
        {
            "id": "snorkeling",
            "question": "Ist Schnorcheln im Preis enthalten?",
            "answer": "Ja. Zwei Schnorchelstopps, Schnorchelausrüstung, Schwimmwesten und ein professioneller Schnorchelguide sind inklusive."
        },
        {
            "id": "beginners",
            "question": "Können Anfänger am Schnorcheln teilnehmen?",
            "answer": "Ein professioneller Schnorchelguide und Schwimmwesten stehen zur Verfügung. Bitte informieren Sie den Guide vor dem Einstieg ins Wasser über Ihre Schwimmkenntnisse."
        },
        {
            "id": "food",
            "question": "Wo wird das Mittagessen serviert?",
            "answer": "Das Mittagessen wird an Bord des Ausflugsbootes serviert. Alkoholfreie Getränke und Trinkwasser sind ebenfalls inklusive."
        },
        {
            "id": "beach-facilities",
            "question": "Sind Sonnenliegen und Sonnenschirme inklusive?",
            "answer": "Ja. Sonnenliegen und Sonnenschirme auf Paradise Island sind im Preis enthalten."
        },
        {
            "id": "children",
            "question": "Können Kinder am Ausflug teilnehmen?",
            "answer": "Ja. Kinder und Kleinkinder können mitgebucht werden. Besondere Anforderungen an Sicherheit und Ausrüstung sollten vorab mit uns besprochen werden."
        },
        {
            "id": "pickup",
            "question": "Ist der Hoteltransfer inklusive?",
            "answer": "Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
        },
        {
            "id": "shared-boat",
            "question": "Handelt es sich um einen privaten Bootsausflug?",
            "answer": "Nein. Es handelt sich um einen Gruppenausflug mit weiteren Gästen an Bord."
        }
    ],

    "imageAlt": "Sandstrand von Paradise Island und türkisblaues Wasser des Roten Meeres bei Hurghada",

    "seo": {
        "title": "Paradise Island Bootsausflug ab Hurghada",
        "description": "8 Stunden Paradise Island ab Hurghada mit zwei Schnorchelstopps, Inseleintritt, Mittagessen, Getränken, Sonnenliegen und Hoteltransfer."
    }
}


# ==================================================
# TRANSLATION VALIDATION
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
    assert existing["status"] == "draft"
    assert existing["schemaVersion"] == 1

    updated = {
        **existing,
        **content
    }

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

print("\nSUCCESS: Paradise Island bilingual content generated.")
print("PASS: Matching itinerary IDs")
print("PASS: Matching FAQ IDs")
print("PASS: Matching translation section counts")
print("PASS: Both documents remain drafts")
