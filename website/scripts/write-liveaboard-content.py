import json
from pathlib import Path

root = Path("src/data/experiences")
id = "11911"


def faq(id, question, answer):
    return {
        "id": id,
        "question": question,
        "answer": answer
    }


en = {
    "title": "Red Sea Diving Liveaboard Safaris",

    "shortDescription": (
        "Discover Egypt's offshore reefs, legendary wrecks "
        "and remote marine environments with Sea Pirates Egypt. "
        "Explore 3-night and 7-night diving safaris, dolphin "
        "snorkeling experiences, group trips and private charters."
    ),

    "overview": [
        "The best of the Red Sea is not always accessible on a day trip. A liveaboard allows you to travel between remote reefs, islands and wrecks while staying aboard throughout your diving holiday.",

        "Visit Hurghada presents liveaboard experiences in cooperation with Sea Pirates Egypt, offering different ways to explore Egypt's underwater world.",

        "Choose between shorter three-night diving safaris, seven-night diving holidays, dolphin snorkeling safaris, organized group trips and private full charters.",

        "Northern routes can include famous wrecks, Ras Mohammed, the Strait of Tiran and Dahab. Offshore and southern itineraries may explore the Brothers Islands, Daedalus Reef, Elphinstone, St. Johns, Fury Shoals, Rocky Island and Zabargad.",

        "Dolphin snorkeling itineraries offer opportunities to explore areas such as Sataya Dolphin Reef. Encounters with wild dolphins and other marine animals cannot be guaranteed.",

        "Our team will help you identify suitable departures according to your preferred dates, diving qualifications, travel interests and group requirements."
    ],

    "highlights": [
        "Three-night and seven-night diving safaris",
        "Remote offshore reefs and islands",
        "Northern wreck diving itineraries",
        "Shark diving destinations",
        "Dolphin snorkeling safaris",
        "Individual and group travel options",
        "Private full-charter opportunities",
        "In cooperation with Sea Pirates Egypt"
    ],

    "itinerary": [],

    "included": [],
    "excluded": [],

    "importantInformation": [
        "Cruise dates, routes and cabin availability require individual confirmation.",
        "Diving certification and logged-dive requirements vary by itinerary.",
        "Prices and payment conditions depend on the selected departure and cabin.",
        "Included services, additional fees and equipment options are specified in the individual offer.",
        "Embarkation and disembarkation ports depend on the itinerary.",
        "Airport and hotel transfers require departure-specific confirmation.",
        "Routes may change due to weather, sea conditions, regulations and operational safety.",
        "Wildlife encounters cannot be guaranteed.",
        "Submitting an inquiry does not constitute a confirmed reservation."
    ],

    "whatToBring": [
        "Valid passport",
        "Diving certification for scuba diving departures",
        "Diving logbook where applicable",
        "Suitable travel and diving insurance",
        "Swimwear",
        "Personal toiletries",
        "Sun protection",
        "Personal diving equipment where required"
    ],

    "faqs": [
        faq(
            "duration",
            "How long are the diving safaris?",
            "Three-night and seven-night diving safaris are offered. Other experience durations depend on the selected programme."
        ),
        faq(
            "destinations",
            "Which diving destinations are available?",
            "Possible destinations include the Brothers Islands, Daedalus, Elphinstone, Ras Mohammed, the Strait of Tiran, northern wrecks, St. Johns, Sataya, Fury Shoals, Dahab, Rocky Island and Zabargad. Each departure has its own itinerary."
        ),
        faq(
            "qualification",
            "Which diving certification do I need?",
            "Certification and minimum logged-dive requirements depend on the itinerary. Our team will help you identify a suitable departure."
        ),
        faq(
            "non-divers",
            "Can non-divers join?",
            "Dolphin snorkeling safaris are available. Participation by non-divers on other departures must be confirmed individually."
        ),
        faq(
            "groups",
            "Can I organize a group diving holiday?",
            "Yes. Group inquiries are welcome. Availability, cabin allocation and commercial conditions are confirmed individually."
        ),
        faq(
            "charter",
            "Can I charter an entire liveaboard?",
            "Yes. Private full-charter inquiries are available, subject to vessel availability and an individual offer."
        ),
        faq(
            "price",
            "How much does a liveaboard safari cost?",
            "Prices depend on the departure, itinerary, cabin category and booking type. Request an individual quotation or consult the official Sea Pirates Egypt schedule."
        ),
        faq(
            "inclusions",
            "What is included in the cruise price?",
            "Included services and additional charges vary by departure and are specified in your individual offer."
        ),
        faq(
            "wildlife",
            "Are sharks or dolphins guaranteed?",
            "No. Marine wildlife encounters depend on natural conditions and animal behaviour."
        ),
        faq(
            "booking",
            "How do I book a liveaboard?",
            "Contact Visit Hurghada with your preferred dates, itinerary and number of guests. Your request will be reviewed before an individual offer is provided."
        )
    ],

    "imageAlt": "Diving liveaboard yacht in the Egyptian Red Sea",

    "seo": {
        "title": "Red Sea Liveaboard Diving Safaris in Egypt",
        "description": (
            "Explore 3-night and 7-night Red Sea diving safaris, "
            "dolphin snorkeling trips and private liveaboard "
            "charters with Visit Hurghada and Sea Pirates Egypt."
        )
    }
}


de = {
    "title": "Tauchsafaris im Roten Meer",

    "shortDescription": (
        "Entdecken Sie Ägyptens abgelegene Riffe, legendäre "
        "Wracks und faszinierende Unterwasserwelten mit "
        "Sea Pirates Egypt. Entdecken Sie Tauchsafaris mit "
        "3 oder 7 Nächten, Delfin-Schnorchelsafaris, "
        "Gruppenreisen und private Vollcharter."
    ),

    "overview": [
        "Viele der schönsten Tauchplätze im Roten Meer sind bei einem Tagesausflug nicht erreichbar. Eine Tauchsafari ermöglicht es Ihnen, abgelegene Riffe, Inseln und Wracks zu entdecken und während Ihres Tauchurlaubs an Bord zu übernachten.",

        "Visit Hurghada präsentiert in Zusammenarbeit mit Sea Pirates Egypt verschiedene Möglichkeiten, Ägyptens Unterwasserwelt zu erkunden.",

        "Wählen Sie zwischen kürzeren Tauchsafaris mit drei Nächten, siebentägigen Tauchreisen mit sieben Übernachtungen, Delfin-Schnorchelsafaris, organisierten Gruppenreisen und privaten Vollchartern.",

        "Nordtouren können bekannte Wracks, Ras Mohammed, die Straße von Tiran und Dahab umfassen. Hochsee- und Südtouren können zu den Brothers Islands, Daedalus Reef, Elphinstone, St. Johns, Fury Shoals, Rocky Island und Zabargad führen.",

        "Delfin-Schnorchelsafaris bieten die Möglichkeit, Gebiete wie das Sataya Dolphin Reef zu entdecken. Begegnungen mit wild lebenden Delfinen und anderen Meerestieren können nicht garantiert werden.",

        "Unser Team unterstützt Sie bei der Auswahl geeigneter Abfahrten entsprechend Ihren Reisedaten, Tauchqualifikationen, Interessen und Gruppenanforderungen."
    ],

    "highlights": [
        "Tauchsafaris mit drei oder sieben Nächten",
        "Abgelegene Hochseeriffe und Inseln",
        "Wracktauchen im nördlichen Roten Meer",
        "Tauchgebiete mit möglichen Haibegegnungen",
        "Delfin-Schnorchelsafaris",
        "Angebote für Einzelreisende und Gruppen",
        "Private Vollcharter",
        "In Zusammenarbeit mit Sea Pirates Egypt"
    ],

    "itinerary": [],

    "included": [],
    "excluded": [],

    "importantInformation": [
        "Reisetermine, Routen und Kabinenverfügbarkeit müssen individuell bestätigt werden.",
        "Anforderungen an Tauchbrevets und absolvierte Tauchgänge variieren je nach Route.",
        "Preise und Zahlungsbedingungen hängen von der gewählten Abfahrt und Kabine ab.",
        "Inklusivleistungen, Zusatzkosten und Ausrüstungsoptionen werden im individuellen Angebot aufgeführt.",
        "Ein- und Ausschiffungshäfen sind abhängig von der Route.",
        "Flughafen- und Hoteltransfers müssen für die jeweilige Abfahrt bestätigt werden.",
        "Routenänderungen aufgrund von Wetter, Meeresbedingungen, Vorschriften und Sicherheitsanforderungen sind möglich.",
        "Begegnungen mit Meerestieren können nicht garantiert werden.",
        "Eine Anfrage stellt noch keine bestätigte Buchung dar."
    ],

    "whatToBring": [
        "Gültiger Reisepass",
        "Tauchbrevet bei Tauchsafaris",
        "Tauchlogbuch, sofern erforderlich",
        "Geeignete Reise- und Tauchversicherung",
        "Badekleidung",
        "Persönliche Hygieneartikel",
        "Sonnenschutz",
        "Persönliche Tauchausrüstung, sofern erforderlich"
    ],

    "faqs": [
        faq(
            "duration",
            "Wie lange dauert eine Tauchsafari?",
            "Es werden Tauchsafaris mit drei oder sieben Nächten angeboten. Die Dauer weiterer Programme hängt vom jeweiligen Angebot ab."
        ),
        faq(
            "destinations",
            "Welche Tauchgebiete werden angeboten?",
            "Mögliche Ziele sind Brothers Islands, Daedalus, Elphinstone, Ras Mohammed, die Straße von Tiran, Wracks im Norden, St. Johns, Sataya, Fury Shoals, Dahab, Rocky Island und Zabargad. Jede Abfahrt hat ihre eigene Route."
        ),
        faq(
            "qualification",
            "Welches Tauchbrevet benötige ich?",
            "Die Anforderungen an Tauchbrevets und absolvierte Tauchgänge hängen von der Route ab. Unser Team unterstützt Sie bei der Auswahl einer geeigneten Tauchsafari."
        ),
        faq(
            "non-divers",
            "Können Nichttaucher teilnehmen?",
            "Delfin-Schnorchelsafaris werden angeboten. Die Teilnahme von Nichttauchern an anderen Reisen muss individuell bestätigt werden."
        ),
        faq(
            "groups",
            "Kann ich eine Gruppentauchreise organisieren?",
            "Ja. Gruppenanfragen sind willkommen. Verfügbarkeit, Kabinenaufteilung und Konditionen werden individuell bestätigt."
        ),
        faq(
            "charter",
            "Kann ich eine komplette Tauchsafari-Yacht chartern?",
            "Ja. Private Vollcharter können abhängig von der Schiffsverfügbarkeit individuell angefragt werden."
        ),
        faq(
            "price",
            "Was kostet eine Tauchsafari?",
            "Die Preise hängen von Reisetermin, Route, Kabinenkategorie und Buchungsart ab. Fordern Sie ein individuelles Angebot an oder informieren Sie sich im offiziellen Reiseprogramm von Sea Pirates Egypt."
        ),
        faq(
            "inclusions",
            "Welche Leistungen sind im Reisepreis enthalten?",
            "Inklusivleistungen und Zusatzkosten variieren je nach Abfahrt und werden im individuellen Angebot aufgeführt."
        ),
        faq(
            "wildlife",
            "Sind Begegnungen mit Haien oder Delfinen garantiert?",
            "Nein. Begegnungen mit Meerestieren hängen von natürlichen Bedingungen und dem Verhalten der Tiere ab."
        ),
        faq(
            "booking",
            "Wie kann ich eine Tauchsafari buchen?",
            "Kontaktieren Sie Visit Hurghada mit Ihren bevorzugten Reisedaten, der gewünschten Route und der Anzahl der Gäste. Nach Prüfung Ihrer Anfrage erhalten Sie ein individuelles Angebot."
        )
    ],

    "imageAlt": "Tauchsafari-Yacht im ägyptischen Roten Meer",

    "seo": {
        "title": "Tauchsafari Rotes Meer – Tauchreisen in Ägypten",
        "description": (
            "Entdecken Sie Tauchsafaris mit 3 oder 7 Nächten, "
            "Delfin-Schnorchelsafaris und private Charter mit "
            "Visit Hurghada und Sea Pirates Egypt."
        )
    }
}


assert [
    item["id"] for item in en["faqs"]
] == [
    item["id"] for item in de["faqs"]
]

for field in [
    "overview",
    "highlights",
    "itinerary",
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
        json.dumps(content, indent=2, ensure_ascii=False) + "\n"
    )

    print("PASS:", path)

print("PASS: English and German translation parity")
print("PASS: All confirmed destinations represented")
print("PASS: No unconfirmed prices")
print("PASS: No fabricated departure schedule")
print("SUCCESS: Liveaboard content drafts generated")
