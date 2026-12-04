import json
from pathlib import Path

root = Path("src/data/experiences")

documents = {}

# ==================================================
# SHARED ORANGE BAY — ENGLISH
# ==================================================

documents[("en", "11714")] = {
    "title": "Orange Bay Island Boat Trip from Hurghada",

    "shortDescription": (
        "Spend a full day exploring the Red Sea with two "
        "guided snorkeling stops, two hours at Orange Bay, "
        "lunch on board and hotel transfers."
    ),

    "overview": [
        "Discover why Orange Bay is one of Hurghada's most popular island destinations. Spend eight hours combining a scenic boat journey, colorful coral reefs and time on a white sandy beach.",

        "Explore the underwater world during two guided snorkeling stops before enjoying approximately two hours at Orange Bay. Swim in turquoise water, relax under an umbrella or simply enjoy the island atmosphere.",

        "With snorkeling equipment, lunch, soft drinks, island entrance and hotel transportation included, this shared excursion offers a convenient way to experience the Red Sea without arranging every activity separately."
    ],

    "highlights": [
        "Full-day Red Sea boat excursion",
        "Approximately two hours at Orange Bay",
        "Two guided snorkeling stops",
        "Colorful coral reefs and tropical fish",
        "Lunch and refreshments on board",
        "Island entrance and snorkeling equipment included"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Hotel pickup",
            "description": "Travel from your hotel to the departure marina in an air-conditioned vehicle."
        },
        {
            "id": "boat-departure",
            "title": "Departure onto the Red Sea",
            "description": "Board the shared excursion boat and enjoy the coastal scenery as you head towards the island area."
        },
        {
            "id": "snorkeling",
            "title": "Two snorkeling stops",
            "description": "Discover coral reefs and marine life with snorkeling equipment and a professional snorkeling guide."
        },
        {
            "id": "island-visit",
            "title": "Relax at Orange Bay",
            "description": "Enjoy approximately two hours on the island, with time for swimming, sunbathing and relaxing."
        },
        {
            "id": "lunch",
            "title": "Lunch on board",
            "description": "Enjoy an included lunch, drinking water and soft drinks during your boat excursion."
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
        "Orange Bay entrance fee",
        "Snorkeling equipment",
        "Professional snorkeling guide",
        "Two snorkeling stops",
        "Lunch on board",
        "Soft drinks and drinking water",
        "Environmental fees",
        "Sunbeds and umbrellas at Orange Bay"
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
        "Snorkeling locations and the order of activities may change according to weather and sea conditions.",
        "Marine wildlife sightings cannot be guaranteed.",
        "Contact us before booking if you have specific flotation equipment or accessibility requirements.",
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
            "question": "How long is the Orange Bay excursion?",
            "answer": "The shared excursion lasts approximately eight hours, including transportation."
        },
        {
            "id": "island-time",
            "question": "How much time will we spend at Orange Bay?",
            "answer": "Approximately two hours are planned for your island visit."
        },
        {
            "id": "snorkeling",
            "question": "Is snorkeling included?",
            "answer": "Yes. Two snorkeling stops, snorkeling equipment and a professional snorkeling guide are included."
        },
        {
            "id": "food",
            "question": "Are lunch and drinks included?",
            "answer": "Yes. Lunch on board, soft drinks and drinking water are included."
        },
        {
            "id": "children",
            "question": "Can children join the excursion?",
            "answer": "Yes. Children and infants can be included in the booking. Please discuss any specific safety or equipment requirements with us in advance."
        },
        {
            "id": "pickup",
            "question": "Is hotel transportation included?",
            "answer": "Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
        },
        {
            "id": "private-option",
            "question": "Can I visit Orange Bay on a private speedboat?",
            "answer": "Yes. Visit Hurghada offers a separate private Orange Bay speedboat experience for groups of up to six guests."
        }
    ],

    "imageAlt": "Turquoise Red Sea water and the beach at Orange Bay near Hurghada",

    "seo": {
        "title": "Orange Bay Island Boat Trip from Hurghada",
        "description": "Discover Orange Bay on an 8-hour boat trip from Hurghada with two guided snorkeling stops, island entrance, lunch, drinks and hotel transfers."
    }
}


# ==================================================
# SHARED ORANGE BAY — GERMAN
# ==================================================

documents[("de", "11714")] = {
    "title": "Orange Bay Bootsausflug ab Hurghada",

    "shortDescription": (
        "Erleben Sie einen ganzen Tag auf dem Roten Meer "
        "mit zwei geführten Schnorchelstopps, zwei Stunden "
        "in Orange Bay, Mittagessen an Bord und Hoteltransfer."
    ),

    "overview": [
        "Entdecken Sie eines der beliebtesten Ausflugsziele rund um Hurghada. Dieser achtstündige Bootsausflug verbindet eine Fahrt über das Rote Meer mit farbenfrohen Korallenriffen und einem Aufenthalt am weißen Sandstrand.",

        "Erkunden Sie die Unterwasserwelt bei zwei geführten Schnorchelstopps und verbringen Sie anschließend etwa zwei Stunden in Orange Bay. Schwimmen Sie im türkisblauen Wasser, entspannen Sie unter einem Sonnenschirm oder genießen Sie die besondere Inselatmosphäre.",

        "Schnorchelausrüstung, Mittagessen, alkoholfreie Getränke, Inseleintritt und Hoteltransfer sind bereits enthalten. So genießen Sie einen abwechslungsreichen Urlaubstag, ohne jede Aktivität einzeln organisieren zu müssen."
    ],

    "highlights": [
        "Ganztägiger Bootsausflug auf dem Roten Meer",
        "Etwa zwei Stunden Aufenthalt in Orange Bay",
        "Zwei geführte Schnorchelstopps",
        "Farbenfrohe Korallenriffe und tropische Fische",
        "Mittagessen und Erfrischungen an Bord",
        "Inseleintritt und Schnorchelausrüstung inklusive"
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
            "title": "Zwei Schnorchelstopps",
            "description": "Entdecken Sie mit Schnorchelausrüstung und einem professionellen Schnorchelguide die Korallenriffe und ihre Unterwasserwelt."
        },
        {
            "id": "island-visit",
            "title": "Aufenthalt in Orange Bay",
            "description": "Verbringen Sie etwa zwei Stunden auf der Insel mit Zeit zum Schwimmen, Sonnenbaden und Entspannen."
        },
        {
            "id": "lunch",
            "title": "Mittagessen an Bord",
            "description": "Genießen Sie während des Bootsausflugs ein inkludiertes Mittagessen sowie Trinkwasser und alkoholfreie Getränke."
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
        "Eintritt nach Orange Bay",
        "Schnorchelausrüstung",
        "Professioneller Schnorchelguide",
        "Zwei Schnorchelstopps",
        "Mittagessen an Bord",
        "Alkoholfreie Getränke und Trinkwasser",
        "Umweltgebühren",
        "Sonnenliegen und Sonnenschirme in Orange Bay"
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
        "Schnorchelplätze und die Reihenfolge der Aktivitäten können sich aufgrund der Wetter- und Seebedingungen ändern.",
        "Sichtungen bestimmter Meerestiere können nicht garantiert werden.",
        "Bitte kontaktieren Sie uns vor der Buchung bei besonderen Anforderungen an Schwimmhilfen oder Barrierefreiheit.",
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
            "question": "Wie lange dauert der Orange Bay Ausflug?",
            "answer": "Der Gruppenausflug dauert einschließlich Transport etwa acht Stunden."
        },
        {
            "id": "island-time",
            "question": "Wie lange bleiben wir in Orange Bay?",
            "answer": "Für den Inselaufenthalt sind etwa zwei Stunden vorgesehen."
        },
        {
            "id": "snorkeling",
            "question": "Ist Schnorcheln im Preis enthalten?",
            "answer": "Ja. Zwei Schnorchelstopps, Schnorchelausrüstung und ein professioneller Schnorchelguide sind inklusive."
        },
        {
            "id": "food",
            "question": "Sind Mittagessen und Getränke inklusive?",
            "answer": "Ja. Mittagessen an Bord, alkoholfreie Getränke und Trinkwasser sind enthalten."
        },
        {
            "id": "children",
            "question": "Können Kinder am Ausflug teilnehmen?",
            "answer": "Ja. Kinder und Kleinkinder können mitgebucht werden. Besondere Anforderungen an Sicherheit oder Ausrüstung sollten vorab mit uns besprochen werden."
        },
        {
            "id": "pickup",
            "question": "Ist der Hoteltransfer inklusive?",
            "answer": "Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
        },
        {
            "id": "private-option",
            "question": "Kann ich Orange Bay mit einem privaten Speedboot besuchen?",
            "answer": "Ja. Visit Hurghada bietet einen separaten privaten Speedboot-Ausflug nach Orange Bay für bis zu sechs Gäste an."
        }
    ],

    "imageAlt": "Türkisblaues Wasser des Roten Meeres und der Strand von Orange Bay bei Hurghada",

    "seo": {
        "title": "Orange Bay Bootsausflug ab Hurghada mit Schnorcheln",
        "description": "8 Stunden Orange Bay ab Hurghada mit zwei Schnorchelstopps, Inseleintritt, Mittagessen, Getränken und Hoteltransfer. Entdecken Sie das Rote Meer."
    }
}


# ==================================================
# PRIVATE ORANGE BAY — ENGLISH
# ==================================================

documents[("en", "vh-000001")] = {
    "title": "Private Orange Bay Speedboat Tour from Hurghada",

    "shortDescription": (
        "Your own speedboat, your own group and four hours "
        "on the Red Sea. Visit Orange Bay and explore two "
        "snorkeling locations without sharing your boat "
        "with other bookings."
    ),

    "overview": [
        "Experience Orange Bay without joining a shared excursion boat. This private speedboat tour is designed for couples, families and small groups who want a more personal Red Sea experience.",

        "Spend approximately four hours on the water, including two snorkeling stops and a planned two to three hours at Orange Bay. Enjoy the turquoise lagoon, white sandy beach and coral reefs with a speedboat reserved exclusively for your group.",

        "Island entrance, snorkeling equipment, a professional snorkeling guide, refreshments and hotel transportation are included. Lunch is not included, giving you the option to arrange your own meal separately.",

        "The private boat accommodates up to six guests, including infants, and requires a minimum of two adults."
    ],

    "highlights": [
        "Speedboat exclusively reserved for your group",
        "Maximum six guests including infants",
        "Four-hour experience on the water",
        "Approximately two to three hours at Orange Bay",
        "Two guided snorkeling stops",
        "Island entrance, equipment and refreshments included"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Hotel pickup",
            "description": "Travel from your hotel to the departure marina in an air-conditioned vehicle."
        },
        {
            "id": "speedboat-departure",
            "title": "Board your private speedboat",
            "description": "Begin your Red Sea excursion aboard a speedboat reserved exclusively for your group."
        },
        {
            "id": "snorkeling",
            "title": "Explore two snorkeling locations",
            "description": "Discover coral reefs and marine life with your snorkeling guide and included equipment."
        },
        {
            "id": "island-visit",
            "title": "Enjoy Orange Bay",
            "description": "Spend approximately two to three hours enjoying the beach and turquoise water, depending on sea conditions and the time available."
        },
        {
            "id": "hotel-return",
            "title": "Return to the marina and hotel",
            "description": "Complete your private speedboat excursion and return to your hotel by air-conditioned transportation."
        }
    ],

    "included": [
        "Hotel pickup and drop-off according to pickup-zone pricing",
        "Air-conditioned transportation",
        "Private speedboat for your group",
        "Orange Bay entrance fee",
        "Snorkeling equipment",
        "Professional snorkeling guide",
        "Two snorkeling stops",
        "Soft drinks and drinking water",
        "Environmental fees",
        "Life jackets",
        "Sunbeds and umbrellas at Orange Bay"
    ],

    "excluded": [
        "Lunch and meals",
        "Applicable pickup-zone surcharges",
        "Personal purchases and expenses",
        "Voluntary gratuities"
    ],

    "importantInformation": [
        "The speedboat experience lasts approximately four hours, excluding hotel transfers.",
        "The scheduled departure is daily at 08:00.",
        "Your individual hotel pickup time will be confirmed separately.",
        "A minimum of two adults is required.",
        "Maximum capacity is six guests, including children and infants.",
        "Pricing is per person, not a fixed charter price for the entire boat.",
        "The speedboat is private; Orange Bay and snorkeling locations are accessible to other visitors.",
        "Island time and snorkeling stops must fit within the four-hour experience.",
        "The route, snorkeling locations and activity order may change according to weather and sea conditions.",
        "Marine wildlife sightings cannot be guaranteed.",
        "Please do not touch coral reefs or disturb marine wildlife."
    ],

    "whatToBring": [
        "Swimwear",
        "Beach towel",
        "Sun protection",
        "Hat and sunglasses",
        "Light clothing",
        "Waterproof phone pouch",
        "Money for meals and personal purchases"
    ],

    "faqs": [
        {
            "id": "privacy",
            "question": "Will we share the speedboat with other guests?",
            "answer": "No. The speedboat is reserved exclusively for your booking. The island and snorkeling locations are not private."
        },
        {
            "id": "duration",
            "question": "How long does the private speedboat tour last?",
            "answer": "Approximately four hours on the water. Hotel pickup and return transportation are additional to this duration."
        },
        {
            "id": "capacity",
            "question": "How many people can join the private speedboat?",
            "answer": "A minimum of two adults and a maximum of six guests, including children and infants."
        },
        {
            "id": "pricing",
            "question": "Is the price per person or per boat?",
            "answer": "Pricing is per person. Adult, child and infant rates are calculated automatically according to your selected participants."
        },
        {
            "id": "island-time",
            "question": "How long will we stay at Orange Bay?",
            "answer": "Approximately two to three hours are planned, subject to sea conditions and the time available within the four-hour excursion."
        },
        {
            "id": "snorkeling",
            "question": "Is snorkeling equipment included?",
            "answer": "Yes. Snorkeling equipment, a professional snorkeling guide, two snorkeling stops and life jackets are included."
        },
        {
            "id": "food",
            "question": "Is lunch included?",
            "answer": "No. Lunch is not included. Soft drinks and drinking water are provided."
        },
        {
            "id": "pickup",
            "question": "Is hotel pickup included?",
            "answer": "Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
        },
        {
            "id": "shared-option",
            "question": "Is there a full-day alternative with lunch?",
            "answer": "Yes. Our separate shared Orange Bay boat excursion lasts approximately eight hours and includes lunch on board."
        }
    ],

    "imageAlt": "Private speedboat excursion on the turquoise waters of the Red Sea near Orange Bay",

    "seo": {
        "title": "Private Orange Bay Speedboat Tour from Hurghada",
        "description": "Visit Orange Bay on your own private speedboat for up to 6 guests. Enjoy 4 hours on the Red Sea, two snorkeling stops and included island entrance."
    }
}


# ==================================================
# PRIVATE ORANGE BAY — GERMAN
# ==================================================

documents[("de", "vh-000001")] = {
    "title": "Private Speedboot-Tour nach Orange Bay ab Hurghada",

    "shortDescription": (
        "Ihr eigenes Speedboot, Ihre eigene Gruppe und vier "
        "Stunden auf dem Roten Meer. Entdecken Sie Orange Bay "
        "und zwei Schnorchelplätze, ohne Ihr Boot mit anderen "
        "Reisegruppen teilen zu müssen."
    ),

    "overview": [
        "Erleben Sie Orange Bay abseits eines klassischen Gruppenausflugs. Diese private Speedboot-Tour richtet sich an Paare, Familien und kleine Gruppen, die das Rote Meer in einem persönlicheren Rahmen entdecken möchten.",

        "Verbringen Sie etwa vier Stunden auf dem Wasser mit zwei Schnorchelstopps und einem geplanten Aufenthalt von zwei bis drei Stunden in Orange Bay. Genießen Sie die türkisfarbene Lagune, den weißen Sandstrand und die Korallenriffe mit einem exklusiv für Ihre Gruppe reservierten Speedboot.",

        "Inseleintritt, Schnorchelausrüstung, ein professioneller Schnorchelguide, Erfrischungen und Hoteltransfer sind enthalten. Das Mittagessen ist nicht inklusive und kann individuell organisiert werden.",

        "Das private Speedboot bietet Platz für maximal sechs Gäste einschließlich Kleinkindern. Voraussetzung sind mindestens zwei Erwachsene."
    ],

    "highlights": [
        "Exklusiv für Ihre Gruppe reserviertes Speedboot",
        "Maximal sechs Gäste einschließlich Kleinkindern",
        "Vierstündiges Erlebnis auf dem Wasser",
        "Etwa zwei bis drei Stunden in Orange Bay",
        "Zwei geführte Schnorchelstopps",
        "Inseleintritt, Ausrüstung und Erfrischungen inklusive"
    ],

    "itinerary": [
        {
            "id": "hotel-pickup",
            "title": "Abholung vom Hotel",
            "description": "Ein klimatisiertes Fahrzeug bringt Sie von Ihrem Hotel zum Abfahrtshafen."
        },
        {
            "id": "speedboat-departure",
            "title": "Abfahrt mit Ihrem privaten Speedboot",
            "description": "Beginnen Sie Ihren Ausflug auf dem Roten Meer mit einem exklusiv für Ihre Gruppe reservierten Speedboot."
        },
        {
            "id": "snorkeling",
            "title": "Zwei Schnorchelplätze entdecken",
            "description": "Erkunden Sie die Korallenriffe und ihre Unterwasserwelt mit Ihrem Schnorchelguide und der inkludierten Ausrüstung."
        },
        {
            "id": "island-visit",
            "title": "Orange Bay genießen",
            "description": "Verbringen Sie je nach Seebedingungen und verfügbarer Zeit etwa zwei bis drei Stunden am Strand und im türkisblauen Wasser."
        },
        {
            "id": "hotel-return",
            "title": "Rückfahrt zum Hafen und Hotel",
            "description": "Beenden Sie Ihren privaten Speedboot-Ausflug und kehren Sie mit einem klimatisierten Fahrzeug zu Ihrem Hotel zurück."
        }
    ],

    "included": [
        "Hotelabholung und Rücktransfer gemäß Transferzone",
        "Klimatisierter Transport",
        "Privates Speedboot für Ihre Gruppe",
        "Eintritt nach Orange Bay",
        "Schnorchelausrüstung",
        "Professioneller Schnorchelguide",
        "Zwei Schnorchelstopps",
        "Alkoholfreie Getränke und Trinkwasser",
        "Umweltgebühren",
        "Schwimmwesten",
        "Sonnenliegen und Sonnenschirme in Orange Bay"
    ],

    "excluded": [
        "Mittagessen und Mahlzeiten",
        "Gegebenenfalls anfallende Transferzuschläge",
        "Persönliche Einkäufe und Ausgaben",
        "Freiwillige Trinkgelder"
    ],

    "importantInformation": [
        "Das Speedboot-Erlebnis dauert etwa vier Stunden, zuzüglich Hoteltransfer.",
        "Die planmäßige Abfahrt erfolgt täglich um 08:00 Uhr.",
        "Ihre individuelle Hotelabholzeit wird separat bestätigt.",
        "Mindestens zwei Erwachsene sind erforderlich.",
        "Die maximale Kapazität beträgt sechs Gäste einschließlich Kindern und Kleinkindern.",
        "Die Abrechnung erfolgt pro Person und nicht zu einem pauschalen Charterpreis für das gesamte Boot.",
        "Das Speedboot ist privat. Orange Bay und die Schnorchelplätze sind auch für andere Besucher zugänglich.",
        "Inselaufenthalt und Schnorchelstopps finden innerhalb der vierstündigen Ausflugsdauer statt.",
        "Route, Schnorchelplätze und Reihenfolge der Aktivitäten können sich aufgrund der Wetter- und Seebedingungen ändern.",
        "Sichtungen bestimmter Meerestiere können nicht garantiert werden.",
        "Bitte berühren Sie keine Korallen und stören Sie keine Meerestiere."
    ],

    "whatToBring": [
        "Badekleidung",
        "Strandtuch",
        "Sonnenschutz",
        "Kopfbedeckung und Sonnenbrille",
        "Leichte Kleidung",
        "Wasserdichte Handyhülle",
        "Geld für Mahlzeiten und persönliche Einkäufe"
    ],

    "faqs": [
        {
            "id": "privacy",
            "question": "Teilen wir das Speedboot mit anderen Gästen?",
            "answer": "Nein. Das Speedboot wird exklusiv für Ihre Buchung reserviert. Die Insel und die Schnorchelplätze sind jedoch nicht privat."
        },
        {
            "id": "duration",
            "question": "Wie lange dauert die private Speedboot-Tour?",
            "answer": "Etwa vier Stunden auf dem Wasser. Die Hotelabholung und der Rücktransfer kommen zeitlich hinzu."
        },
        {
            "id": "capacity",
            "question": "Wie viele Personen können mitfahren?",
            "answer": "Mindestens zwei Erwachsene und maximal sechs Gäste einschließlich Kindern und Kleinkindern."
        },
        {
            "id": "pricing",
            "question": "Gilt der Preis pro Person oder pro Boot?",
            "answer": "Der Preis gilt pro Person. Die Preise für Erwachsene, Kinder und Kleinkinder werden anhand Ihrer Teilnehmerauswahl automatisch berechnet."
        },
        {
            "id": "island-time",
            "question": "Wie lange bleiben wir in Orange Bay?",
            "answer": "Etwa zwei bis drei Stunden sind vorgesehen, abhängig von den Seebedingungen und der verfügbaren Zeit innerhalb des vierstündigen Ausflugs."
        },
        {
            "id": "snorkeling",
            "question": "Ist die Schnorchelausrüstung inklusive?",
            "answer": "Ja. Schnorchelausrüstung, ein professioneller Schnorchelguide, zwei Schnorchelstopps und Schwimmwesten sind enthalten."
        },
        {
            "id": "food",
            "question": "Ist Mittagessen im Preis enthalten?",
            "answer": "Nein. Mittagessen ist nicht enthalten. Alkoholfreie Getränke und Trinkwasser werden bereitgestellt."
        },
        {
            "id": "pickup",
            "question": "Ist der Hoteltransfer inklusive?",
            "answer": "Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
        },
        {
            "id": "shared-option",
            "question": "Gibt es eine ganztägige Alternative mit Mittagessen?",
            "answer": "Ja. Unser separater Orange Bay Gruppenausflug dauert etwa acht Stunden und beinhaltet Mittagessen an Bord."
        }
    ],

    "imageAlt": "Privates Speedboot auf dem türkisblauen Roten Meer bei Orange Bay",

    "seo": {
        "title": "Private Orange Bay Speedboot-Tour ab Hurghada",
        "description": "Orange Bay mit Ihrem privaten Speedboot für bis zu 6 Gäste. Vier Stunden auf dem Roten Meer mit zwei Schnorchelstopps und Inseleintritt."
    }
}


# ==================================================
# VALIDATE AND WRITE DRAFT DOCUMENTS
# ==================================================

for experience_id in ["11714", "vh-000001"]:

    en = documents[("en", experience_id)]
    de = documents[("de", experience_id)]

    for field in ["itinerary", "faqs"]:
        assert [x["id"] for x in en[field]] == [
            x["id"] for x in de[field]
        ], f"Translation mismatch: {experience_id} {field}"

    for field in [
        "overview",
        "highlights",
        "included",
        "excluded",
        "importantInformation",
        "whatToBring"
    ]:
        assert len(en[field]) == len(de[field]), (
            experience_id, field
        )

pending = []

for (language, experience_id), content in documents.items():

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

    assert updated["status"] == "draft"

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

print("\nSUCCESS: Four Orange Bay content drafts generated.")
print("PASS: English and German itinerary IDs match")
print("PASS: English and German FAQ IDs match")
print("PASS: Translation section counts match")
print("PASS: All documents remain drafts")
