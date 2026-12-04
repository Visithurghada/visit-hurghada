import json
from pathlib import Path

root = Path("src/data/experiences")
experience_id = "11821"

documents = {}

# ==================================================
# ENGLISH CONTENT
# ==================================================

documents["en"] = {

    "title": "Mega Desert Safari in Hurghada",

    "shortDescription": (
        "Seven hours, two off-road adventures and one "
        "desert sunset. Experience quad biking, spider "
        "buggy riding, a Jeep safari, Bedouin hospitality, "
        "camel riding, BBQ dinner and evening entertainment."
    ),

    "overview": [
        "Why choose between a quad safari, a desert cultural experience and an evening dinner when you can experience all three in one excursion?",

        "Explore the desert surrounding Hurghada during a seven-hour Mega Safari that combines 30 minutes of quad riding, 45 minutes of spider buggy riding and a Jeep safari.",

        "Visit a Bedouin village, enjoy traditional tea and discover a different side of Egypt beyond the beaches and resorts. A camel ride offers another perspective of the surrounding desert landscape.",

        "As the afternoon gives way to evening, enjoy the desert sunset, a BBQ dinner and an oriental entertainment show before returning to your hotel.",

        "Hotel transportation, the scheduled activities, professional safari guidance, dinner and refreshments are included, making this a comprehensive desert experience."
    ],

    "highlights": [
        "Seven-hour desert adventure from Hurghada",
        "30-minute quad bike ride",
        "45-minute spider buggy ride",
        "Jeep safari through the desert",
        "Bedouin village visit and traditional tea",
        "Camel riding experience",
        "Desert sunset viewing",
        "BBQ dinner and oriental entertainment show",
        "Hotel transportation and professional safari guide"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Hotel pickup",
            "description": "Travel from your hotel to the safari departure location in an air-conditioned vehicle."
        },
        {
            "id": "safety-briefing",
            "title": "Preparation and safety briefing",
            "description": "Meet your safari guide, receive instructions and have your vehicle participation arrangements checked."
        },
        {
            "id": "quad-safari",
            "title": "30-minute quad safari",
            "description": "Explore desert trails during a guided quad bike activity, subject to the applicable driving age and safety requirements."
        },
        {
            "id": "buggy-safari",
            "title": "45-minute spider buggy adventure",
            "description": "Experience the desert landscape in a two-person spider buggy, with driving arrangements subject to operator approval."
        },
        {
            "id": "jeep-safari",
            "title": "Jeep safari",
            "description": "Continue your desert adventure by Jeep and discover the landscape surrounding Hurghada."
        },
        {
            "id": "bedouin-village",
            "title": "Bedouin village visit",
            "description": "Visit a Bedouin village and enjoy traditional tea while discovering aspects of local desert life."
        },
        {
            "id": "camel-ride",
            "title": "Camel riding",
            "description": "Experience a camel ride and enjoy the desert scenery at a slower pace."
        },
        {
            "id": "sunset",
            "title": "Desert sunset",
            "description": "Enjoy the changing colours of the desert landscape as the sun approaches the horizon."
        },
        {
            "id": "dinner-show",
            "title": "BBQ dinner and evening entertainment",
            "description": "Relax with an included BBQ dinner, refreshments and an oriental entertainment show."
        },
        {
            "id": "hotel-return",
            "title": "Return to your hotel",
            "description": "Return to your hotel after completing the evening programme."
        }
    ],

    "included": [
        "Hotel pickup and drop-off according to pickup-zone pricing",
        "Air-conditioned hotel transportation",
        "Jeep safari",
        "30-minute quad bike activity",
        "45-minute spider buggy activity",
        "Bedouin village visit",
        "Camel ride",
        "Traditional Bedouin tea",
        "Sunset viewing",
        "BBQ dinner",
        "Soft drinks",
        "Drinking water",
        "Oriental entertainment show",
        "Professional safari guide",
        "Safety helmet"
    ],

    "excluded": [
        "Protective goggles",
        "Desert scarf",
        "Photography and video services",
        "Applicable pickup-zone surcharges"
    ],

    "importantInformation": [
        "The overall excursion duration is approximately seven hours.",
        "The scheduled departure is daily at 12:00.",
        "Your individual hotel pickup time will be confirmed separately.",
        "The minimum participant age is 10 years.",
        "Participants must be at least 18 years old to drive a quad independently.",
        "Participants must be at least 16 years old to drive a spider buggy.",
        "Each spider buggy accommodates a maximum of two people, including the driver.",
        "Children may participate in quad riding only as passengers, subject to instructor approval.",
        "A driving licence is not required for the scheduled vehicle activities.",
        "Safety helmets are included. Protective goggles and desert scarves are not included.",
        "Participants must follow the instructions of the safari guide and operator.",
        "All driving and passenger arrangements are subject to final operator safety approval.",
        "The activity sequence may vary according to operational requirements, weather and safety conditions.",
        "Please discuss any relevant health or mobility concerns with the operator before participating."
    ],

    "whatToBring": [
        "Comfortable clothing suitable for desert activities",
        "Closed-toe shoes",
        "Protective goggles",
        "Desert scarf",
        "Sun protection",
        "A light jacket for cooler evenings",
        "Money for personal expenses"
    ],

    "faqs": [
        {
            "id": "duration",
            "question": "How long is the Mega Safari in Hurghada?",
            "answer": "The complete excursion lasts approximately seven hours, including transportation and the scheduled desert and evening activities."
        },
        {
            "id": "quad-duration",
            "question": "How long is the quad bike ride?",
            "answer": "The programme includes approximately 30 minutes of quad riding."
        },
        {
            "id": "buggy-duration",
            "question": "How long is the spider buggy ride?",
            "answer": "The programme includes approximately 45 minutes of spider buggy riding."
        },
        {
            "id": "children",
            "question": "Can children join the Mega Safari?",
            "answer": "Yes, the minimum participant age is 10 years. Children may ride a quad only as passengers, subject to instructor approval."
        },
        {
            "id": "driving-age",
            "question": "What is the minimum driving age?",
            "answer": "You must be at least 18 years old to drive a quad and at least 16 years old to drive a spider buggy."
        },
        {
            "id": "driving-licence",
            "question": "Do I need a driving licence?",
            "answer": "No. A driving licence is not required, but the applicable minimum driving ages and operator safety requirements must be met."
        },
        {
            "id": "buggy-capacity",
            "question": "How many people can ride in one spider buggy?",
            "answer": "Each spider buggy accommodates a maximum of two people, including the driver."
        },
        {
            "id": "dinner",
            "question": "Are dinner and drinks included?",
            "answer": "Yes. BBQ dinner, traditional Bedouin tea, soft drinks and drinking water are included."
        },
        {
            "id": "equipment",
            "question": "Is protective equipment included?",
            "answer": "Safety helmets are included. Protective goggles and desert scarves are not included."
        },
        {
            "id": "comparison",
            "question": "What is the difference between Mega Safari and a regular quad safari?",
            "answer": "Mega Safari combines quad riding with spider buggy riding, a Jeep safari, a Bedouin village visit, camel riding, sunset viewing, dinner and evening entertainment in one seven-hour excursion."
        },
        {
            "id": "pickup",
            "question": "Is hotel transportation included?",
            "answer": "Yes. Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
        }
    ],

    "imageAlt": (
        "Quad bikes and spider buggies in the desert "
        "surrounding Hurghada"
    ),

    "seo": {
        "title": "Hurghada Mega Safari – Quad, Buggy, Jeep & BBQ",
        "description": (
            "Explore Hurghada on a 7-hour Mega Safari with "
            "quad biking, spider buggy riding, Jeep safari, "
            "camel riding, Bedouin village, BBQ and evening show."
        )
    }
}


# ==================================================
# GERMAN CONTENT
# ==================================================

documents["de"] = {

    "title": "Mega Wüstensafari in Hurghada",

    "shortDescription": (
        "Sieben Stunden, zwei Offroad-Abenteuer und ein "
        "Sonnenuntergang in der Wüste. Erleben Sie Quadfahren, "
        "Spider-Buggy, Jeep-Safari, Beduinenkultur, Kamelreiten, "
        "BBQ-Abendessen und orientalische Unterhaltung."
    ),

    "overview": [
        "Warum zwischen einer Quad-Safari, einem kulturellen Wüstenerlebnis und einem stimmungsvollen Abendessen wählen, wenn Sie alles in einem Ausflug erleben können?",

        "Entdecken Sie die Wüste rund um Hurghada bei einer siebenstündigen Mega-Safari mit 30 Minuten Quadfahren, 45 Minuten Spider-Buggy-Fahrt und einer Jeep-Safari.",

        "Besuchen Sie ein Beduinendorf, genießen Sie traditionellen Tee und lernen Sie eine andere Seite Ägyptens abseits der Strände und Hotelanlagen kennen. Bei einem Kamelritt erleben Sie die Wüstenlandschaft aus einer weiteren Perspektive.",

        "Wenn sich der Nachmittag dem Ende neigt, genießen Sie den Sonnenuntergang in der Wüste, ein BBQ-Abendessen und eine orientalische Unterhaltungsshow, bevor Sie zu Ihrem Hotel zurückkehren.",

        "Hoteltransfer, die vorgesehenen Aktivitäten, professionelle Safaribegleitung, Abendessen und Erfrischungen sind inklusive."
    ],

    "highlights": [
        "Siebenstündiges Wüstenabenteuer ab Hurghada",
        "30 Minuten Quadfahren",
        "45 Minuten Spider-Buggy-Fahrt",
        "Jeep-Safari durch die Wüste",
        "Besuch eines Beduinendorfes mit traditionellem Tee",
        "Kamelritt",
        "Sonnenuntergang in der Wüste",
        "BBQ-Abendessen und orientalische Unterhaltungsshow",
        "Hoteltransfer und professioneller Safariguide"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Abholung vom Hotel",
            "description": "Ein klimatisiertes Fahrzeug bringt Sie von Ihrem Hotel zum Ausgangspunkt der Safari."
        },
        {
            "id": "safety-briefing",
            "title": "Vorbereitung und Sicherheitseinweisung",
            "description": "Lernen Sie Ihren Safariguide kennen, erhalten Sie eine Einweisung und lassen Sie Ihre Teilnahmevoraussetzungen für die Fahrzeugaktivitäten überprüfen."
        },
        {
            "id": "quad-safari",
            "title": "30-minütige Quad-Safari",
            "description": "Erkunden Sie die Wüstenwege bei einer geführten Quad-Aktivität unter Einhaltung der Alters- und Sicherheitsvorgaben."
        },
        {
            "id": "buggy-safari",
            "title": "45-minütiges Spider-Buggy-Abenteuer",
            "description": "Erleben Sie die Wüstenlandschaft in einem Spider-Buggy für zwei Personen. Die Fahrer- und Beifahrerkonstellation muss vom Veranstalter freigegeben werden."
        },
        {
            "id": "jeep-safari",
            "title": "Jeep-Safari",
            "description": "Setzen Sie Ihr Wüstenabenteuer mit dem Jeep fort und entdecken Sie die Landschaft rund um Hurghada."
        },
        {
            "id": "bedouin-village",
            "title": "Besuch eines Beduinendorfes",
            "description": "Besuchen Sie ein Beduinendorf, genießen Sie traditionellen Tee und erhalten Sie Einblicke in das lokale Wüstenleben."
        },
        {
            "id": "camel-ride",
            "title": "Kamelritt",
            "description": "Erleben Sie einen Kamelritt und genießen Sie die Wüstenlandschaft in einem ruhigeren Tempo."
        },
        {
            "id": "sunset",
            "title": "Sonnenuntergang in der Wüste",
            "description": "Genießen Sie das wechselnde Farbenspiel der Wüstenlandschaft, während sich die Sonne dem Horizont nähert."
        },
        {
            "id": "dinner-show",
            "title": "BBQ-Abendessen und Unterhaltung",
            "description": "Lassen Sie den Tag bei einem BBQ-Abendessen, Erfrischungen und einer orientalischen Unterhaltungsshow ausklingen."
        },
        {
            "id": "hotel-return",
            "title": "Rückfahrt zum Hotel",
            "description": "Nach Abschluss des Abendprogramms werden Sie zu Ihrem Hotel zurückgebracht."
        }
    ],

    "included": [
        "Hotelabholung und Rücktransfer gemäß Transferzone",
        "Klimatisierter Hoteltransfer",
        "Jeep-Safari",
        "30 Minuten Quad-Aktivität",
        "45 Minuten Spider-Buggy-Aktivität",
        "Besuch eines Beduinendorfes",
        "Kamelritt",
        "Traditioneller Beduinentee",
        "Sonnenuntergang in der Wüste",
        "BBQ-Abendessen",
        "Alkoholfreie Getränke",
        "Trinkwasser",
        "Orientalische Unterhaltungsshow",
        "Professioneller Safariguide",
        "Schutzhelm"
    ],

    "excluded": [
        "Schutzbrille",
        "Wüstenschal",
        "Foto- und Videoaufnahmen",
        "Gegebenenfalls anfallende Transferzuschläge"
    ],

    "importantInformation": [
        "Die Gesamtdauer des Ausflugs beträgt etwa sieben Stunden.",
        "Die planmäßige Abfahrt erfolgt täglich um 12:00 Uhr.",
        "Ihre individuelle Hotelabholzeit wird separat bestätigt.",
        "Das Mindestalter für die Teilnahme beträgt 10 Jahre.",
        "Das Mindestalter zum selbstständigen Quadfahren beträgt 18 Jahre.",
        "Das Mindestalter zum Fahren eines Spider-Buggys beträgt 16 Jahre.",
        "Ein Spider-Buggy bietet Platz für maximal zwei Personen einschließlich Fahrer.",
        "Kinder dürfen beim Quadfahren ausschließlich als Beifahrer und nach Freigabe durch den Instruktor teilnehmen.",
        "Für die vorgesehenen Fahrzeugaktivitäten ist kein Führerschein erforderlich.",
        "Schutzhelme sind inklusive. Schutzbrillen und Wüstenschals sind nicht enthalten.",
        "Die Anweisungen des Safariguides und des Veranstalters sind zu befolgen.",
        "Alle Fahrer- und Beifahrerkonstellationen unterliegen der abschließenden Sicherheitsfreigabe durch den Veranstalter.",
        "Die Reihenfolge der Aktivitäten kann sich aus organisatorischen, wetterbedingten oder sicherheitsrelevanten Gründen ändern.",
        "Bitte besprechen Sie relevante gesundheitliche oder mobilitätsbezogene Einschränkungen vor der Teilnahme mit dem Veranstalter."
    ],

    "whatToBring": [
        "Bequeme, für Wüstenaktivitäten geeignete Kleidung",
        "Geschlossene Schuhe",
        "Schutzbrille",
        "Wüstenschal",
        "Sonnenschutz",
        "Leichte Jacke für kühlere Abende",
        "Geld für persönliche Ausgaben"
    ],

    "faqs": [
        {
            "id": "duration",
            "question": "Wie lange dauert die Mega-Safari in Hurghada?",
            "answer": "Der gesamte Ausflug dauert etwa sieben Stunden einschließlich Transfers sowie der vorgesehenen Wüstenaktivitäten und des Abendprogramms."
        },
        {
            "id": "quad-duration",
            "question": "Wie lange dauert die Quadfahrt?",
            "answer": "Das Programm beinhaltet etwa 30 Minuten Quadfahren."
        },
        {
            "id": "buggy-duration",
            "question": "Wie lange dauert die Spider-Buggy-Fahrt?",
            "answer": "Das Programm beinhaltet etwa 45 Minuten Spider-Buggy-Fahrt."
        },
        {
            "id": "children",
            "question": "Können Kinder an der Mega-Safari teilnehmen?",
            "answer": "Ja, das Mindestalter beträgt 10 Jahre. Beim Quadfahren dürfen Kinder ausschließlich als Beifahrer und nach Freigabe durch den Instruktor teilnehmen."
        },
        {
            "id": "driving-age",
            "question": "Wie hoch ist das Mindestalter zum Fahren?",
            "answer": "Zum Quadfahren müssen Sie mindestens 18 Jahre alt sein. Das Mindestalter zum Fahren eines Spider-Buggys beträgt 16 Jahre."
        },
        {
            "id": "driving-licence",
            "question": "Benötige ich einen Führerschein?",
            "answer": "Nein. Ein Führerschein ist nicht erforderlich. Die jeweiligen Altersgrenzen und Sicherheitsvorgaben des Veranstalters müssen jedoch eingehalten werden."
        },
        {
            "id": "buggy-capacity",
            "question": "Wie viele Personen passen in einen Spider-Buggy?",
            "answer": "Ein Spider-Buggy bietet Platz für maximal zwei Personen einschließlich Fahrer."
        },
        {
            "id": "dinner",
            "question": "Sind Abendessen und Getränke inklusive?",
            "answer": "Ja. BBQ-Abendessen, traditioneller Beduinentee, alkoholfreie Getränke und Trinkwasser sind enthalten."
        },
        {
            "id": "equipment",
            "question": "Ist die Schutzausrüstung inklusive?",
            "answer": "Schutzhelme sind inklusive. Schutzbrillen und Wüstenschals sind nicht enthalten."
        },
        {
            "id": "comparison",
            "question": "Was unterscheidet die Mega-Safari von einer normalen Quad-Safari?",
            "answer": "Die Mega-Safari kombiniert Quadfahren, Spider-Buggy, Jeep-Safari, Beduinendorf, Kamelreiten, Sonnenuntergang, Abendessen und Unterhaltung in einem siebenstündigen Ausflug."
        },
        {
            "id": "pickup",
            "question": "Ist der Hoteltransfer inklusive?",
            "answer": "Ja. Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
        }
    ],

    "imageAlt": (
        "Quads und Spider-Buggys in der Wüste "
        "rund um Hurghada"
    ),

    "seo": {
        "title": "Hurghada Mega-Safari – Quad, Buggy, Jeep & BBQ",
        "description": (
            "7 Stunden Mega-Safari in Hurghada mit Quad, "
            "Spider-Buggy, Jeep-Safari, Kamelritt, Beduinendorf, "
            "Sonnenuntergang, BBQ und Abendshow."
        )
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
        "terrarium",
        "desert fox",
        "fire show",
        "belly dancing",
        "feuershow",
        "bauchtanz"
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

print("\nSUCCESS: Mega Safari bilingual content generated")
print("PASS: Translation parity verified")
print("PASS: Unconfirmed activities removed")
print("PASS: Both documents remain drafts")
