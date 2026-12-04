import json
from pathlib import Path

root = Path("src/data/experiences")

def itinerary(items):
    return [
        {
            "id": item[0],
            "title": item[1],
            "description": item[2]
        }
        for item in items
    ]

def faqs(items):
    return [
        {
            "id": item[0],
            "question": item[1],
            "answer": item[2]
        }
        for item in items
    ]

contents = {
    "en": {
        "title": "Private Abu Dabbab Snorkeling Tour from Hurghada",

        "shortDescription": "Explore one of the Red Sea's most fascinating marine habitats. Discover coral reefs, search for sea turtles and dugongs, and enjoy a relaxing beach experience with private transportation and essential services included.",

        "overview": [
            "What makes Abu Dabbab different from many other Red Sea snorkeling destinations is its combination of coral reefs, sandy seabed and seagrass meadows. These habitats support an extraordinary variety of marine life, including sea turtles and the elusive dugong.",

            "Located near Marsa Alam, Abu Dabbab Bay offers direct access to the underwater world from the beach. There is no need to board a snorkeling boat to explore its marine habitats.",

            "With professional snorkeling assistance and included equipment, you can discover colorful reef fish, coral formations and the seagrass areas where marine animals may be encountered.",

            "Your excursion includes private air-conditioned transportation, beach admission, snorkeling equipment, life jackets, lunch, beverages, sunbeds, umbrellas and applicable environmental fees.",

            "Between snorkeling sessions, relax on the beach and enjoy your surroundings. The flexible duration allows the experience to be adapted to your preferences and agreed arrangements."
        ],

        "highlights": [
            "Discover Abu Dabbab Bay near Marsa Alam.",
            "Explore coral reefs directly from the beach.",
            "Look for sea turtles in their natural habitat.",
            "Enjoy the opportunity to encounter a rare dugong.",
            "Benefit from professional snorkeling assistance.",
            "Snorkeling equipment and life jackets included.",
            "Relax with included sunbeds and umbrellas.",
            "Enjoy lunch and beverages during your visit.",
            "Travel with private air-conditioned transportation."
        ],

        "itinerary": itinerary([
            (
                "pickup",
                "Hotel pickup",
                "Begin your excursion with private transportation from your accommodation towards Abu Dabbab."
            ),
            (
                "arrival",
                "Arrival at Abu Dabbab Bay",
                "Discover the beach and its facilities before preparing for your snorkeling experience."
            ),
            (
                "preparation",
                "Snorkeling equipment and preparation",
                "Prepare your included snorkeling equipment and life jacket, and follow the instructions of your snorkeling guide."
            ),
            (
                "snorkeling",
                "Explore the coral reefs",
                "Enter the water directly from the beach and discover coral formations and colorful marine life, subject to suitable conditions."
            ),
            (
                "wildlife",
                "Discover marine wildlife",
                "Explore suitable marine habitats with the opportunity to observe sea turtles and, with luck, a dugong. Wildlife encounters are never guaranteed."
            ),
            (
                "lunch",
                "Lunch and refreshments",
                "Take a break from snorkeling and enjoy your included lunch and beverages."
            ),
            (
                "relaxation",
                "Beach relaxation",
                "Relax on your sunbed, enjoy the beach or continue snorkeling when conditions permit."
            ),
            (
                "return",
                "Return to your accommodation",
                "Return to your hotel in your private vehicle according to the agreed arrangements."
            )
        ]),

        "included": [
            "Private air-conditioned transportation.",
            "Hotel pickup and return transfer according to the applicable pickup-zone pricing.",
            "Abu Dabbab beach entrance.",
            "Snorkeling equipment.",
            "Professional snorkeling guide.",
            "Life jackets.",
            "Lunch.",
            "Beverages.",
            "Sunbeds and umbrellas.",
            "Applicable marine park and environmental fees."
        ],

        "excluded": [
            "Personal purchases.",
            "Additional activities outside the confirmed package."
        ],

        "importantInformation": [
            "The experience has a flexible duration, subject to agreed arrangements.",
            "Snorkeling takes place directly from the beach.",
            "Private transportation does not imply exclusive use of the beach or an exclusively assigned snorkeling guide.",
            "Sea turtles, dugongs and other marine animals live in their natural environment. Sightings cannot be guaranteed.",
            "Snorkeling is subject to weather, sea conditions and the instructions of the snorkeling guide.",
            "Participants should assess their swimming ability and inform the guide of any concerns before entering the water.",
            "Children must remain under appropriate adult supervision.",
            "Do not touch, chase, feed or disturb marine animals.",
            "Do not stand on or touch coral formations.",
            "Additional pickup charges may apply depending on your hotel location.",
            "Your booking is subject to manual confirmation."
        ],

        "whatToBring": [
            "Swimwear.",
            "Beach towel.",
            "Sun-protective clothing.",
            "Sunscreen, sunglasses and a hat.",
            "Comfortable clothing for the journey.",
            "Underwater camera if available.",
            "Money for personal purchases."
        ],

        "faqs": faqs([
            (
                "turtles",
                "Can I see sea turtles at Abu Dabbab?",
                "Abu Dabbab is known for marine habitats that support sea turtles. Encounters are possible but depend on natural conditions and animal behavior."
            ),
            (
                "dugong",
                "Will I see a dugong during the excursion?",
                "Dugongs inhabit seagrass areas along this part of the Red Sea coast. An encounter is possible, but sightings cannot be guaranteed."
            ),
            (
                "boat",
                "Do I need a boat to snorkel at Abu Dabbab?",
                "No. This experience provides snorkeling access directly from the beach."
            ),
            (
                "equipment",
                "Is snorkeling equipment included?",
                "Yes. Snorkeling equipment and life jackets are included."
            ),
            (
                "guide",
                "Is a snorkeling guide included?",
                "Yes. Professional snorkeling assistance is included."
            ),
            (
                "beginners",
                "Is Abu Dabbab suitable for beginners?",
                "Direct beach access may be convenient for beginners. Participation depends on swimming ability, sea conditions and the snorkeling guide's instructions."
            ),
            (
                "private",
                "Is the Abu Dabbab excursion private?",
                "Your transportation is reserved exclusively for your own party. Beach facilities and snorkeling areas may be shared with other visitors."
            ),
            (
                "duration",
                "How long does the Abu Dabbab excursion take?",
                "The duration is flexible and depends on your preferences, transportation and agreed arrangements."
            ),
            (
                "food",
                "Are lunch and beverages included?",
                "Yes. Lunch and beverages are included in the confirmed excursion package."
            ),
            (
                "fees",
                "Are beach entrance and environmental fees included?",
                "Yes. Abu Dabbab beach admission and applicable marine park and environmental fees are included."
            ),
            (
                "facilities",
                "Are sunbeds and umbrellas included?",
                "Yes. Sunbeds and umbrellas are included."
            ),
            (
                "pickup",
                "Is hotel pickup included?",
                "Hotel pickup and return transportation are provided. Additional transfer charges may apply depending on your hotel location."
            )
        ]),

        "imageAlt": "Snorkeling and marine wildlife at Abu Dabbab Bay in Egypt",

        "seo": {
            "title": "Private Abu Dabbab Snorkeling Tour from Hurghada",
            "description": "Explore Abu Dabbab's coral reefs and sea turtle habitats. Private transfers, beach entrance, snorkeling equipment, guide, lunch and beverages included."
        }
    },

    "de": {
        "title": "Privater Schnorchelausflug nach Abu Dabbab ab Hurghada",

        "shortDescription": "Entdecken Sie faszinierende Korallenriffe, beobachten Sie mit etwas Glück Meeresschildkröten und Dugongs und genießen Sie einen entspannten Strandaufenthalt mit privatem Transfer und zahlreichen Inklusivleistungen.",

        "overview": [
            "Abu Dabbab unterscheidet sich von vielen anderen Schnorchelrevieren am Roten Meer durch seine Kombination aus Korallenriffen, sandigem Meeresboden und Seegraswiesen. Diese Lebensräume bieten zahlreichen Meerestieren ein Zuhause, darunter Meeresschildkröten und seltene Dugongs.",

            "Die Bucht liegt in der Nähe von Marsa Alam und ermöglicht einen direkten Zugang zur Unterwasserwelt vom Strand aus. Eine Bootsfahrt ist für dieses Schnorchelerlebnis nicht erforderlich.",

            "Mit professioneller Schnorchelbegleitung und inkludierter Ausrüstung entdecken Sie farbenprächtige Rifffische, Korallenformationen und Seegraswiesen, in denen sich verschiedene Meerestiere beobachten lassen.",

            "Ihr Ausflug beinhaltet privaten Transport im klimatisierten Fahrzeug, Strandeintritt, Schnorchelausrüstung, Schwimmwesten, Mittagessen, Getränke, Sonnenliegen, Sonnenschirme sowie die anfallenden Umweltschutzgebühren.",

            "Zwischen den Schnorchelgängen können Sie am Strand entspannen. Dank der flexiblen Dauer lässt sich der Aufenthalt entsprechend Ihren Wünschen und den vereinbarten Modalitäten gestalten."
        ],

        "highlights": [
            "Entdecken Sie die Bucht von Abu Dabbab bei Marsa Alam.",
            "Erkunden Sie Korallenriffe direkt vom Strand aus.",
            "Beobachten Sie mit etwas Glück Meeresschildkröten.",
            "Nutzen Sie die Chance auf eine Begegnung mit einem seltenen Dugong.",
            "Profitieren Sie von professioneller Schnorchelbegleitung.",
            "Schnorchelausrüstung und Schwimmwesten inklusive.",
            "Entspannen Sie auf inkludierten Sonnenliegen unter Sonnenschirmen.",
            "Genießen Sie Mittagessen und Getränke.",
            "Reisen Sie privat im klimatisierten Fahrzeug."
        ],

        "itinerary": itinerary([
            (
                "pickup",
                "Hotelabholung",
                "Ihr Ausflug beginnt mit dem privaten Transfer von Ihrer Unterkunft nach Abu Dabbab."
            ),
            (
                "arrival",
                "Ankunft in der Bucht von Abu Dabbab",
                "Entdecken Sie den Strand und seine Einrichtungen, bevor Sie sich auf Ihr Schnorchelerlebnis vorbereiten."
            ),
            (
                "preparation",
                "Schnorchelausrüstung und Vorbereitung",
                "Bereiten Sie Ihre inkludierte Schnorchelausrüstung und Schwimmweste vor und beachten Sie die Anweisungen Ihrer Schnorchelbegleitung."
            ),
            (
                "snorkeling",
                "Schnorcheln an den Korallenriffen",
                "Gehen Sie direkt vom Strand ins Wasser und entdecken Sie bei geeigneten Bedingungen Korallenformationen und farbenprächtige Meerestiere."
            ),
            (
                "wildlife",
                "Entdeckung der Meereswelt",
                "Erkunden Sie geeignete Lebensräume mit der Chance, Meeresschildkröten und mit etwas Glück einen Dugong zu beobachten. Begegnungen mit Wildtieren sind nicht garantiert."
            ),
            (
                "lunch",
                "Mittagessen und Getränke",
                "Genießen Sie eine Pause mit dem inkludierten Mittagessen und Getränken."
            ),
            (
                "relaxation",
                "Entspannung am Strand",
                "Entspannen Sie auf Ihrer Sonnenliege, genießen Sie den Strand oder gehen Sie bei geeigneten Bedingungen erneut schnorcheln."
            ),
            (
                "return",
                "Rückfahrt zur Unterkunft",
                "Ihr privater Fahrer bringt Sie entsprechend den vereinbarten Modalitäten zurück zu Ihrem Hotel."
            )
        ]),

        "included": [
            "Privater Transport im klimatisierten Fahrzeug.",
            "Hotelabholung und Rücktransfer gemäß den geltenden Transferzonenpreisen.",
            "Strandeintritt in Abu Dabbab.",
            "Schnorchelausrüstung.",
            "Professionelle Schnorchelbegleitung.",
            "Schwimmwesten.",
            "Mittagessen.",
            "Getränke.",
            "Sonnenliegen und Sonnenschirme.",
            "Anfallende Meeresschutz- und Umweltgebühren."
        ],

        "excluded": [
            "Persönliche Einkäufe.",
            "Zusätzliche Aktivitäten außerhalb des bestätigten Leistungspakets."
        ],

        "importantInformation": [
            "Die Dauer des Ausflugs ist entsprechend den vereinbarten Modalitäten flexibel.",
            "Der Einstieg zum Schnorcheln erfolgt direkt vom Strand aus.",
            "Der private Transfer beinhaltet keine exklusive Strandnutzung oder ausschließlich Ihrer Gruppe zugeteilte Schnorchelbegleitung.",
            "Meeresschildkröten, Dugongs und andere Meerestiere leben in ihrer natürlichen Umgebung. Sichtungen können nicht garantiert werden.",
            "Das Schnorcheln hängt von den Wetter- und Meeresbedingungen sowie den Anweisungen der Schnorchelbegleitung ab.",
            "Teilnehmer sollten ihre Schwimmfähigkeiten realistisch einschätzen und mögliche Bedenken vor dem Einstieg ins Wasser mitteilen.",
            "Kinder müssen angemessen von Erwachsenen beaufsichtigt werden.",
            "Meerestiere dürfen nicht berührt, verfolgt, gefüttert oder gestört werden.",
            "Korallen dürfen weder berührt noch betreten werden.",
            "Je nach Hotelstandort können zusätzliche Transferkosten anfallen.",
            "Ihre Buchung bedarf einer manuellen Bestätigung."
        ],

        "whatToBring": [
            "Badekleidung.",
            "Strandtuch.",
            "Sonnenschutzkleidung.",
            "Sonnencreme, Sonnenbrille und Kopfbedeckung.",
            "Bequeme Kleidung für die Fahrt.",
            "Unterwasserkamera, falls vorhanden.",
            "Geld für persönliche Einkäufe."
        ],

        "faqs": faqs([
            (
                "turtles",
                "Kann ich in Abu Dabbab Meeresschildkröten sehen?",
                "Abu Dabbab ist für seine Lebensräume bekannt, in denen Meeresschildkröten vorkommen. Begegnungen sind möglich, hängen jedoch von natürlichen Bedingungen und dem Verhalten der Tiere ab."
            ),
            (
                "dugong",
                "Werde ich bei diesem Ausflug einen Dugong sehen?",
                "Dugongs leben in den Seegrasgebieten dieses Küstenabschnitts. Eine Begegnung ist möglich, kann aber nicht garantiert werden."
            ),
            (
                "boat",
                "Benötige ich ein Boot zum Schnorcheln in Abu Dabbab?",
                "Nein. Bei diesem Ausflug erfolgt der Einstieg zum Schnorcheln direkt vom Strand aus."
            ),
            (
                "equipment",
                "Ist die Schnorchelausrüstung inklusive?",
                "Ja. Schnorchelausrüstung und Schwimmwesten sind enthalten."
            ),
            (
                "guide",
                "Ist eine Schnorchelbegleitung inklusive?",
                "Ja. Eine professionelle Schnorchelbegleitung ist enthalten."
            ),
            (
                "beginners",
                "Ist Abu Dabbab für Anfänger geeignet?",
                "Der direkte Strandzugang kann für Anfänger von Vorteil sein. Die Teilnahme hängt von den Schwimmfähigkeiten, den Meeresbedingungen und den Anweisungen der Schnorchelbegleitung ab."
            ),
            (
                "private",
                "Ist der Ausflug nach Abu Dabbab privat?",
                "Der Transfer steht ausschließlich Ihrer eigenen Reisegruppe zur Verfügung. Strandeinrichtungen und Schnorchelbereiche können gemeinsam mit anderen Besuchern genutzt werden."
            ),
            (
                "duration",
                "Wie lange dauert der Ausflug nach Abu Dabbab?",
                "Die Dauer ist flexibel und richtet sich nach Ihren Wünschen, der Fahrtstrecke und den vereinbarten Modalitäten."
            ),
            (
                "food",
                "Sind Mittagessen und Getränke inklusive?",
                "Ja. Mittagessen und Getränke sind im bestätigten Leistungspaket enthalten."
            ),
            (
                "fees",
                "Sind Strandeintritt und Umweltgebühren enthalten?",
                "Ja. Der Strandeintritt in Abu Dabbab sowie die anfallenden Meeresschutz- und Umweltgebühren sind enthalten."
            ),
            (
                "facilities",
                "Sind Sonnenliegen und Sonnenschirme inklusive?",
                "Ja. Sonnenliegen und Sonnenschirme sind enthalten."
            ),
            (
                "pickup",
                "Ist die Hotelabholung inklusive?",
                "Hotelabholung und Rücktransfer werden angeboten. Je nach Hotelstandort können zusätzliche Transferkosten anfallen."
            )
        ]),

        "imageAlt": "Schnorcheln und Meereswelt in der Bucht von Abu Dabbab in Ägypten",

        "seo": {
            "title": "Abu Dabbab Schnorchelausflug ab Hurghada | Privat",
            "description": "Entdecken Sie Korallenriffe und Meeresschildkröten in Abu Dabbab. Privater Transfer, Strandeintritt, Schnorchelausrüstung, Mittagessen und Getränke inklusive."
        }
    }
}

for language, content in contents.items():

    path = root / language / "11683.json"
    existing = json.loads(path.read_text())

    assert existing["experienceId"] == "11683"
    assert existing["language"] == language
    assert existing["status"] == "draft"

    existing.update(content)
    existing.pop("modeSpecificServices", None)

    path.write_text(
        json.dumps(
            existing,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print("UPDATED:", path)
    print("Highlights:", len(existing["highlights"]))
    print("Itinerary stops:", len(existing["itinerary"]))
    print("FAQs:", len(existing["faqs"]))

print("\nSUCCESS: Both localized Abu Dabbab documents created.")
