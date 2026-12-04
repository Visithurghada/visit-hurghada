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
        "title": "Private Cairo Tour from Hurghada",

        "shortDescription": "Discover the Pyramids of Giza, the Great Sphinx and the Grand Egyptian Museum in one extraordinary day. Travel privately with an Egyptologist, included entrance tickets and lunch.",

        "overview": [
            "The Great Pyramid of Giza is the only surviving Wonder of the Ancient World. On this private day trip from Hurghada, you can stand beside it, discover the stories behind its construction and explore thousands of years of Egyptian history.",

            "Your experience combines two of Egypt's most remarkable cultural destinations: the Giza Plateau and the Grand Egyptian Museum. With a professional Egyptologist, discover the monuments, artifacts and stories that bring ancient Egypt to life.",

            "Unlike a shared coach excursion, this private Cairo tour is reserved exclusively for your own party. Travel in an air-conditioned vehicle and enjoy a more personal sightseeing experience.",

            "Entrance tickets to the Giza Pyramids archaeological site and the Grand Egyptian Museum are included, together with lunch at a local restaurant. An optional Nile boat trip and shopping stops can be arranged on request."
        ],

        "highlights": [
            "Stand beside the legendary Great Pyramid of Giza.",
            "Discover the pyramids of Khufu, Khafre and Menkaure.",
            "Visit the Great Sphinx and Valley Temple.",
            "Explore the Grand Egyptian Museum.",
            "Learn from a professional Egyptologist.",
            "Enjoy lunch at a local restaurant.",
            "Travel privately in an air-conditioned vehicle.",
            "Benefit from included admission to the main sightseeing sites."
        ],

        "itinerary": itinerary([
            (
                "pickup",
                "Hotel pickup and journey to Cairo",
                "Begin your excursion with an early departure in a private air-conditioned vehicle and travel from the Red Sea coast towards Cairo."
            ),
            (
                "museum",
                "Grand Egyptian Museum",
                "Explore remarkable collections of ancient Egyptian artifacts with your Egyptologist and discover the history of Egypt's ancient civilization."
            ),
            (
                "nile",
                "Optional Nile boat trip",
                "Experience Cairo from the water with an optional Nile boat trip, available on request and subject to availability."
            ),
            (
                "lunch",
                "Lunch at a local restaurant",
                "Take a break and enjoy an included meal at a local restaurant. Beverages are paid separately."
            ),
            (
                "pyramids",
                "Pyramids of Giza",
                "Discover the famous pyramids of Khufu, Khafre and Menkaure. Your Egyptologist explains their historical significance and the civilization that built them."
            ),
            (
                "sphinx",
                "Great Sphinx and Valley Temple",
                "Admire the monumental Great Sphinx and discover the historical significance of the nearby Valley Temple."
            ),
            (
                "shopping",
                "Optional shopping stops",
                "If you wish, arrange a stop to browse Egyptian souvenirs, papyrus or local products."
            ),
            (
                "return",
                "Return to Hurghada",
                "Relax during the return journey to your accommodation after a full day of cultural exploration."
            )
        ]),

        "included": [
            "Private air-conditioned transportation.",
            "Hotel pickup and return transfer according to the applicable pickup-zone pricing.",
            "Professional Egyptologist guide.",
            "Entrance tickets to the Giza Pyramids archaeological site.",
            "Entrance tickets to the Grand Egyptian Museum.",
            "Lunch at a local restaurant."
        ],

        "excluded": [
            "Entrance inside the Great Pyramid.",
            "Beverages during lunch.",
            "Personal purchases.",
            "Optional Nile boat trip."
        ],

        "importantInformation": [
            "The approximate duration is 17 hours.",
            "This excursion involves an early departure and a long road journey.",
            "The sightseeing itinerary may be adjusted according to traffic, opening hours and local conditions.",
            "Walking on uneven surfaces may be required.",
            "Entrance inside the Great Pyramid is not included.",
            "Additional pickup charges may apply depending on your hotel location.",
            "Your booking is subject to manual confirmation."
        ],

        "whatToBring": [
            "Comfortable walking shoes.",
            "Sunscreen, sunglasses and a hat.",
            "Drinking water.",
            "Camera or smartphone.",
            "Money for beverages and optional activities.",
            "Comfortable clothing suitable for a full-day excursion."
        ],

        "faqs": faqs([
            (
                "private",
                "Is the Cairo tour completely private?",
                "Yes. Transportation and the sightseeing experience are arranged exclusively for your own party."
            ),
            (
                "duration",
                "How long is the Cairo day trip from Hurghada?",
                "The excursion lasts approximately 17 hours, including transportation and sightseeing."
            ),
            (
                "museum",
                "Which Egyptian museum will we visit?",
                "The itinerary includes the Grand Egyptian Museum, also known as GEM."
            ),
            (
                "tickets",
                "Are entrance tickets included?",
                "Yes. Admission to the Giza Pyramids archaeological site and the Grand Egyptian Museum is included."
            ),
            (
                "pyramid-interior",
                "Can I enter the Great Pyramid?",
                "Interior admission to the Great Pyramid is not included in the tour price and is subject to separate ticket availability."
            ),
            (
                "guide",
                "Is an Egyptologist included?",
                "Yes. A professional Egyptologist accompanies your sightseeing experience."
            ),
            (
                "lunch",
                "Is lunch included?",
                "Yes. Lunch at a local restaurant is included. Beverages are paid separately."
            ),
            (
                "nile",
                "Can we take a boat trip on the Nile?",
                "An optional Nile boat trip can be arranged on request, subject to availability. It is not included in the standard tour price."
            ),
            (
                "shopping",
                "Are shopping stops compulsory?",
                "No. Shopping stops are arranged according to your preferences."
            ),
            (
                "pickup",
                "Is hotel pickup included?",
                "Hotel pickup and return transportation are provided. Additional transfer charges may apply depending on your hotel location."
            )
        ]),

        "imageAlt": "Private Cairo sightseeing tour from Hurghada to the Pyramids of Giza",

        "seo": {
            "title": "Private Cairo Tour from Hurghada | Pyramids & GEM",
            "description": "Visit the Giza Pyramids, Great Sphinx and Grand Egyptian Museum on a private Cairo day trip from Hurghada. Egyptologist, entrance tickets and lunch included."
        }
    },

    "de": {
        "title": "Privater Kairo-Ausflug ab Hurghada",

        "shortDescription": "Erleben Sie die Pyramiden von Gizeh, die Große Sphinx und das Grand Egyptian Museum an einem Tag. Privater Transport, Ägyptologe, Eintrittsgelder und Mittagessen inklusive.",

        "overview": [
            "Die Cheops-Pyramide ist das einzige erhaltene Weltwunder der Antike. Bei diesem privaten Tagesausflug ab Hurghada erleben Sie das beeindruckende Bauwerk aus nächster Nähe und entdecken die faszinierende Geschichte des alten Ägyptens.",

            "Ihr Ausflug verbindet zwei der bedeutendsten kulturellen Sehenswürdigkeiten Ägyptens: das Pyramidenplateau von Gizeh und das Grand Egyptian Museum. Gemeinsam mit einem professionellen Ägyptologen entdecken Sie antike Monumente, wertvolle Fundstücke und die Geschichte der Pharaonen.",

            "Anders als bei einem Gruppenausflug im Reisebus steht Ihnen ein privates, klimatisiertes Fahrzeug ausschließlich für Ihre eigene Reisegruppe zur Verfügung. So genießen Sie ein persönlicheres Besichtigungserlebnis.",

            "Die Eintrittsgelder für das Pyramidenplateau von Gizeh und das Grand Egyptian Museum sowie ein Mittagessen in einem lokalen Restaurant sind bereits enthalten. Eine optionale Nilfahrt und Einkaufsstopps können auf Wunsch organisiert werden."
        ],

        "highlights": [
            "Erleben Sie die weltberühmte Cheops-Pyramide.",
            "Entdecken Sie die Pyramiden von Cheops, Chephren und Mykerinos.",
            "Besuchen Sie die Große Sphinx und den Taltempel.",
            "Erkunden Sie das Grand Egyptian Museum.",
            "Profitieren Sie vom Fachwissen eines professionellen Ägyptologen.",
            "Genießen Sie ein Mittagessen in einem lokalen Restaurant.",
            "Reisen Sie privat im klimatisierten Fahrzeug.",
            "Die Eintrittsgelder für die wichtigsten Besichtigungsstätten sind enthalten."
        ],

        "itinerary": itinerary([
            (
                "pickup",
                "Hotelabholung und Fahrt nach Kairo",
                "Ihr Ausflug beginnt früh am Morgen mit der Abholung im privaten, klimatisierten Fahrzeug und der Fahrt von der Rotmeerküste nach Kairo."
            ),
            (
                "museum",
                "Grand Egyptian Museum",
                "Entdecken Sie gemeinsam mit Ihrem Ägyptologen beeindruckende Sammlungen antiker Fundstücke und erfahren Sie mehr über die Geschichte des alten Ägyptens."
            ),
            (
                "nile",
                "Optionale Nilfahrt",
                "Erleben Sie Kairo auf Wunsch vom Wasser aus. Eine optionale Bootsfahrt auf dem Nil ist abhängig von der Verfügbarkeit."
            ),
            (
                "lunch",
                "Mittagessen im lokalen Restaurant",
                "Genießen Sie eine Pause mit einem inkludierten Mittagessen. Getränke werden separat bezahlt."
            ),
            (
                "pyramids",
                "Pyramiden von Gizeh",
                "Entdecken Sie die berühmten Pyramiden von Cheops, Chephren und Mykerinos. Ihr Ägyptologe erläutert ihre historische Bedeutung und die Geschichte ihrer Erbauer."
            ),
            (
                "sphinx",
                "Große Sphinx und Taltempel",
                "Bestaunen Sie die monumentale Große Sphinx und erfahren Sie mehr über die historische Bedeutung des nahegelegenen Taltempels."
            ),
            (
                "shopping",
                "Optionale Einkaufsstopps",
                "Auf Wunsch können Sie einen Einkaufsstopp einlegen und ägyptische Souvenirs, Papyrus oder lokale Produkte entdecken."
            ),
            (
                "return",
                "Rückfahrt nach Hurghada",
                "Entspannen Sie sich nach einem erlebnisreichen Tag während der Rückfahrt zu Ihrer Unterkunft."
            )
        ]),

        "included": [
            "Privater Transport im klimatisierten Fahrzeug.",
            "Hotelabholung und Rücktransfer gemäß den geltenden Transferzonenpreisen.",
            "Professioneller Ägyptologe.",
            "Eintritt zum Pyramidenplateau von Gizeh.",
            "Eintritt zum Grand Egyptian Museum.",
            "Mittagessen in einem lokalen Restaurant."
        ],

        "excluded": [
            "Eintritt in das Innere der Cheops-Pyramide.",
            "Getränke beim Mittagessen.",
            "Persönliche Einkäufe.",
            "Optionale Bootsfahrt auf dem Nil."
        ],

        "importantInformation": [
            "Die Gesamtdauer beträgt etwa 17 Stunden.",
            "Der Ausflug beinhaltet eine frühe Abfahrt und eine längere Fahrtstrecke.",
            "Das Besichtigungsprogramm kann sich aufgrund von Verkehr, Öffnungszeiten und örtlichen Gegebenheiten ändern.",
            "Teilweise müssen unebene Wege zu Fuß zurückgelegt werden.",
            "Der Eintritt in das Innere der Cheops-Pyramide ist nicht enthalten.",
            "Je nach Hotelstandort können zusätzliche Transferkosten anfallen.",
            "Ihre Buchung bedarf einer manuellen Bestätigung."
        ],

        "whatToBring": [
            "Bequeme Schuhe.",
            "Sonnencreme, Sonnenbrille und Kopfbedeckung.",
            "Trinkwasser.",
            "Kamera oder Smartphone.",
            "Geld für Getränke und optionale Aktivitäten.",
            "Bequeme Kleidung für einen ganztägigen Ausflug."
        ],

        "faqs": faqs([
            (
                "private",
                "Ist der Kairo-Ausflug vollständig privat?",
                "Ja. Der Transport und das Besichtigungsprogramm werden ausschließlich für Ihre eigene Reisegruppe organisiert."
            ),
            (
                "duration",
                "Wie lange dauert der Tagesausflug von Hurghada nach Kairo?",
                "Der Ausflug dauert einschließlich Fahrt und Besichtigungen etwa 17 Stunden."
            ),
            (
                "museum",
                "Welches ägyptische Museum wird besucht?",
                "Das Programm beinhaltet das Grand Egyptian Museum, auch bekannt als GEM."
            ),
            (
                "tickets",
                "Sind die Eintrittsgelder inklusive?",
                "Ja. Der Eintritt zum Pyramidenplateau von Gizeh und zum Grand Egyptian Museum ist enthalten."
            ),
            (
                "pyramid-interior",
                "Kann ich das Innere der Cheops-Pyramide besichtigen?",
                "Der Eintritt in das Innere der Cheops-Pyramide ist nicht im Ausflugspreis enthalten und hängt von der Verfügbarkeit separater Eintrittskarten ab."
            ),
            (
                "guide",
                "Ist ein Ägyptologe inklusive?",
                "Ja. Ein professioneller Ägyptologe begleitet Sie während der Besichtigungen."
            ),
            (
                "lunch",
                "Ist das Mittagessen inklusive?",
                "Ja. Ein Mittagessen in einem lokalen Restaurant ist enthalten. Getränke werden separat bezahlt."
            ),
            (
                "nile",
                "Ist eine Bootsfahrt auf dem Nil möglich?",
                "Eine optionale Nilfahrt kann auf Wunsch und je nach Verfügbarkeit organisiert werden. Sie ist nicht im regulären Ausflugspreis enthalten."
            ),
            (
                "shopping",
                "Sind Einkaufsstopps verpflichtend?",
                "Nein. Einkaufsstopps werden nach Ihren persönlichen Wünschen eingeplant."
            ),
            (
                "pickup",
                "Ist die Hotelabholung inklusive?",
                "Hotelabholung und Rücktransfer werden angeboten. Je nach Hotelstandort können zusätzliche Transferkosten anfallen."
            )
        ]),

        "imageAlt": "Privater Kairo-Ausflug ab Hurghada zu den Pyramiden von Gizeh",

        "seo": {
            "title": "Privater Kairo-Ausflug ab Hurghada | Pyramiden & GEM",
            "description": "Erleben Sie die Pyramiden von Gizeh, die Sphinx und das Grand Egyptian Museum. Privater Kairo-Ausflug ab Hurghada mit Ägyptologe, Eintritt und Mittagessen."
        }
    }
}

for language, content in contents.items():

    path = root / language / "11636.json"
    existing = json.loads(path.read_text())

    assert existing["experienceId"] == "11636"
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

print("\nSUCCESS: Both localized Cairo documents created.")
