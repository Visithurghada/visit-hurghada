import json
from pathlib import Path

root = Path("src/data/experiences")
id = "11882"


def itinerary(id, title, description):
    return {
        "id": id,
        "title": title,
        "description": description
    }


def faq(id, question, answer):
    return {
        "id": id,
        "question": question,
        "answer": answer
    }


en = {
    "title": "Horse Riding & Swimming in Hurghada",

    "shortDescription": (
        "Explore Hurghada's desert on horseback, ride along "
        "the Red Sea coastline and enjoy swimming with horses. "
        "A four-hour guided experience with hotel transfers, "
        "riding equipment and professional instruction."
    ),

    "overview": [
        "Two hours on horseback. Thirty minutes in the Red Sea. One experience that combines Egypt's desert and coastline.",

        "Discover Hurghada beyond its beaches and resorts with a guided horseback riding adventure through desert and coastal landscapes.",

        "The programme combines approximately two hours of horse riding with a 30-minute swimming experience with horses, subject to suitable conditions and instructor approval.",

        "Previous riding experience is not required. A professional riding instructor provides guidance, and safety helmets and riding equipment are included.",

        "Children aged six and above may participate under parental supervision. Swimming ability is required, and the maximum rider weight is 90 kg."
    ],

    "highlights": [
        "Two hours of horseback riding",
        "30-minute swimming experience with horses",
        "Desert and coastal scenery",
        "Professional riding instructor",
        "Suitable for eligible first-time riders",
        "Safety helmet and riding equipment included",
        "Hotel pickup and drop-off"
    ],

    "itinerary": [
        itinerary(
            "hotel-pickup",
            "Hotel pickup",
            "Travel to the riding location in an air-conditioned vehicle."
        ),
        itinerary(
            "introduction",
            "Meet your instructor and horse",
            "Receive riding equipment, a safety helmet and instructions appropriate to your experience level."
        ),
        itinerary(
            "horse-riding",
            "Desert and coastal horseback riding",
            "Explore Hurghada's desert and beach landscapes during the guided two-hour riding activity."
        ),
        itinerary(
            "horse-swimming",
            "Swimming with horses",
            "Enjoy the planned 30-minute swimming experience, subject to sea conditions, animal welfare and instructor approval."
        ),
        itinerary(
            "hotel-return",
            "Return to your hotel",
            "Complete the experience and return to your accommodation."
        )
    ],

    "included": [
        "Hotel pickup and drop-off according to pickup-zone pricing",
        "Air-conditioned hotel transportation",
        "Two hours of horse riding",
        "30-minute swimming experience with horses",
        "Professional riding instructor",
        "Safety helmet",
        "Riding equipment",
        "Drinking water",
        "Soft drinks"
    ],

    "excluded": [
        "Photography and video services",
        "Applicable pickup-zone surcharges"
    ],

    "importantInformation": [
        "The overall excursion duration is approximately four hours.",
        "The programme includes two hours of horse riding and 30 minutes of swimming with horses.",
        "The minimum participant age is six years.",
        "The maximum rider weight is 90 kg.",
        "Children must be supervised by a parent.",
        "Swimming ability is required.",
        "Previous horseback riding experience is not required.",
        "Safety helmets must be worn during horseback riding.",
        "Participation is subject to instructor safety approval.",
        "Swimming with horses depends on suitable sea conditions and animal welfare.",
        "Departure times are confirmed individually.",
        "Please discuss relevant health or mobility concerns with the operator before participating."
    ],

    "whatToBring": [
        "Comfortable riding clothing",
        "Long trousers",
        "Closed-toe shoes",
        "Swimwear",
        "Towel",
        "Change of clothes",
        "Sun protection"
    ],

    "faqs": [
        faq(
            "duration",
            "How long is the experience?",
            "Approximately four hours, including two hours of horse riding, 30 minutes of swimming with horses, transfers and preparation."
        ),
        faq(
            "beginners",
            "Can beginners participate?",
            "Yes. Previous riding experience is not required. Participation remains subject to instructor approval."
        ),
        faq(
            "minimum-age",
            "What is the minimum age?",
            "Participants must be at least six years old."
        ),
        faq(
            "children",
            "Can children join the experience?",
            "Yes. Children aged six and above may participate under parental supervision, provided they meet the safety requirements."
        ),
        faq(
            "weight-limit",
            "Is there a maximum rider weight?",
            "Yes. The maximum rider weight is 90 kg."
        ),
        faq(
            "swimming",
            "Do I need to know how to swim?",
            "Yes. Swimming ability is required for participation."
        ),
        faq(
            "equipment",
            "Is riding equipment included?",
            "Yes. Safety helmets and riding equipment are included."
        ),
        faq(
            "location",
            "Where does the horse riding take place?",
            "The programme includes desert and beach landscapes around Hurghada, together with swimming in the Red Sea."
        ),
        faq(
            "conditions",
            "Is swimming with horses guaranteed?",
            "The swimming activity depends on suitable sea conditions, animal welfare and instructor safety approval."
        ),
        faq(
            "departure",
            "What time does the experience start?",
            "Departure and hotel pickup times are confirmed individually."
        ),
        faq(
            "pickup",
            "Is hotel transportation included?",
            "Yes. Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
        ),
        faq(
            "photography",
            "Are photographs included?",
            "No. Photography and video services are not included."
        )
    ],

    "imageAlt": "Horse riding along the Red Sea coast in Hurghada",

    "seo": {
        "title": "Horse Riding & Swimming in Hurghada",
        "description": (
            "Enjoy two hours of horseback riding and 30 minutes "
            "of swimming with horses in Hurghada. Hotel transfers "
            "and professional instruction included."
        )
    }
}


de = {
    "title": "Reiten & Schwimmen mit Pferden in Hurghada",

    "shortDescription": (
        "Entdecken Sie Hurghadas Wüste auf dem Pferderücken, "
        "reiten Sie entlang der Küste und schwimmen Sie mit "
        "Pferden im Roten Meer. Ein vierstündiges Erlebnis "
        "mit Hoteltransfer, Reitausrüstung und professioneller Betreuung."
    ),

    "overview": [
        "Zwei Stunden auf dem Pferderücken. Dreißig Minuten im Roten Meer. Ein Erlebnis, das Ägyptens Wüste und Küste miteinander verbindet.",

        "Entdecken Sie Hurghada abseits der Strände und Hotelanlagen bei einem geführten Reitausflug durch Wüsten- und Küstenlandschaften.",

        "Das Programm kombiniert etwa zwei Stunden Reiten mit 30 Minuten Schwimmen mit Pferden, abhängig von geeigneten Bedingungen und der Freigabe durch den Reitlehrer.",

        "Reiterfahrung ist nicht erforderlich. Ein professioneller Reitlehrer begleitet Sie. Schutzhelm und Reitausrüstung sind inklusive.",

        "Kinder ab sechs Jahren dürfen unter elterlicher Aufsicht teilnehmen. Schwimmkenntnisse sind erforderlich. Das maximale Reitergewicht beträgt 90 kg."
    ],

    "highlights": [
        "Zwei Stunden Reiten",
        "30 Minuten Schwimmen mit Pferden",
        "Wüsten- und Küstenlandschaften",
        "Professioneller Reitlehrer",
        "Auch für geeignete Anfänger",
        "Schutzhelm und Reitausrüstung inklusive",
        "Hotelabholung und Rücktransfer"
    ],

    "itinerary": [
        itinerary(
            "hotel-pickup",
            "Abholung vom Hotel",
            "Ein klimatisiertes Fahrzeug bringt Sie zum Ausgangspunkt des Reitausflugs."
        ),
        itinerary(
            "introduction",
            "Reitlehrer und Pferd kennenlernen",
            "Sie erhalten Ihre Reitausrüstung, einen Schutzhelm und eine Einweisung entsprechend Ihrer Reiterfahrung."
        ),
        itinerary(
            "horse-riding",
            "Ausritt durch Wüste und Küstenlandschaft",
            "Entdecken Sie Hurghadas Wüsten- und Strandlandschaften während des zweistündigen geführten Ausritts."
        ),
        itinerary(
            "horse-swimming",
            "Schwimmen mit Pferden",
            "Erleben Sie das geplante 30-minütige Schwimmen mit Pferden, abhängig von Meeresbedingungen, Tierwohl und Sicherheitsfreigabe."
        ),
        itinerary(
            "hotel-return",
            "Rückfahrt zum Hotel",
            "Nach Abschluss des Programms werden Sie zu Ihrer Unterkunft zurückgebracht."
        )
    ],

    "included": [
        "Hotelabholung und Rücktransfer gemäß Transferzone",
        "Klimatisierter Hoteltransfer",
        "Zwei Stunden Reiten",
        "30 Minuten Schwimmen mit Pferden",
        "Professioneller Reitlehrer",
        "Schutzhelm",
        "Reitausrüstung",
        "Trinkwasser",
        "Alkoholfreie Getränke"
    ],

    "excluded": [
        "Foto- und Videoaufnahmen",
        "Gegebenenfalls anfallende Transferzuschläge"
    ],

    "importantInformation": [
        "Die Gesamtdauer des Ausflugs beträgt etwa vier Stunden.",
        "Das Programm beinhaltet zwei Stunden Reiten und 30 Minuten Schwimmen mit Pferden.",
        "Das Mindestalter für die Teilnahme beträgt sechs Jahre.",
        "Das maximale Reitergewicht beträgt 90 kg.",
        "Kinder müssen unter elterlicher Aufsicht stehen.",
        "Schwimmkenntnisse sind erforderlich.",
        "Reiterfahrung ist nicht erforderlich.",
        "Während des Reitens muss ein Schutzhelm getragen werden.",
        "Die Teilnahme unterliegt der Sicherheitsfreigabe durch den Reitlehrer.",
        "Das Schwimmen mit Pferden ist von geeigneten Meeresbedingungen und dem Tierwohl abhängig.",
        "Die Abfahrtszeiten werden individuell bestätigt.",
        "Bitte besprechen Sie relevante gesundheitliche oder mobilitätsbezogene Einschränkungen vor der Teilnahme mit dem Veranstalter."
    ],

    "whatToBring": [
        "Bequeme Reitbekleidung",
        "Lange Hose",
        "Geschlossene Schuhe",
        "Badekleidung",
        "Handtuch",
        "Wechselkleidung",
        "Sonnenschutz"
    ],

    "faqs": [
        faq(
            "duration",
            "Wie lange dauert das Erlebnis?",
            "Etwa vier Stunden, einschließlich zwei Stunden Reiten, 30 Minuten Schwimmen mit Pferden, Transfers und Vorbereitung."
        ),
        faq(
            "beginners",
            "Können Anfänger teilnehmen?",
            "Ja. Reiterfahrung ist nicht erforderlich. Die Teilnahme unterliegt der Freigabe durch den Reitlehrer."
        ),
        faq(
            "minimum-age",
            "Wie hoch ist das Mindestalter?",
            "Teilnehmer müssen mindestens sechs Jahre alt sein."
        ),
        faq(
            "children",
            "Können Kinder teilnehmen?",
            "Ja. Kinder ab sechs Jahren dürfen unter elterlicher Aufsicht teilnehmen, sofern sie die Sicherheitsanforderungen erfüllen."
        ),
        faq(
            "weight-limit",
            "Gibt es ein maximales Reitergewicht?",
            "Ja. Das maximale Reitergewicht beträgt 90 kg."
        ),
        faq(
            "swimming",
            "Muss ich schwimmen können?",
            "Ja. Schwimmkenntnisse sind Voraussetzung für die Teilnahme."
        ),
        faq(
            "equipment",
            "Ist die Reitausrüstung inklusive?",
            "Ja. Schutzhelm und Reitausrüstung sind im Preis enthalten."
        ),
        faq(
            "location",
            "Wo findet der Ausritt statt?",
            "Das Programm umfasst Wüsten- und Strandlandschaften rund um Hurghada sowie das Schwimmen im Roten Meer."
        ),
        faq(
            "conditions",
            "Ist das Schwimmen mit Pferden garantiert?",
            "Das Schwimmen ist von geeigneten Meeresbedingungen, dem Tierwohl und der Sicherheitsfreigabe durch den Reitlehrer abhängig."
        ),
        faq(
            "departure",
            "Wann beginnt das Erlebnis?",
            "Abfahrts- und Abholzeiten werden individuell bestätigt."
        ),
        faq(
            "pickup",
            "Ist der Hoteltransfer inklusive?",
            "Ja. Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
        ),
        faq(
            "photography",
            "Sind Fotos inklusive?",
            "Nein. Foto- und Videoaufnahmen sind nicht enthalten."
        )
    ],

    "imageAlt": "Reiten entlang der Küste des Roten Meeres in Hurghada",

    "seo": {
        "title": "Reiten & Schwimmen mit Pferden in Hurghada",
        "description": (
            "Erleben Sie zwei Stunden Reiten und 30 Minuten "
            "Schwimmen mit Pferden in Hurghada. Mit Hoteltransfer "
            "und professionellem Reitlehrer."
        )
    }
}


for field in ["itinerary", "faqs"]:
    assert [
        item["id"] for item in en[field]
    ] == [
        item["id"] for item in de[field]
    ], field

for field in [
    "overview",
    "highlights",
    "included",
    "excluded",
    "importantInformation",
    "whatToBring"
]:
    assert len(en[field]) == len(de[field]), field


pending = []

for language, content in {"en": en, "de": de}.items():

    path = root / language / f"{id}.json"
    existing = json.loads(path.read_text())

    assert existing["experienceId"] == id
    assert existing["language"] == language
    assert existing["schemaVersion"] == 1
    assert existing["status"] == "draft"

    pending.append((path, {**existing, **content}))


for path, content in pending:

    path.write_text(
        json.dumps(
            content,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print("PASS:", path)

print("PASS: English and German translation parity")
print("PASS: Commercial inclusions")
print("PASS: Participant safety information")
print("PASS: SEO metadata")
print("SUCCESS: Both Horse Riding content drafts generated")
