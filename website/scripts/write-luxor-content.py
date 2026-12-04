import json
from pathlib import Path

root = Path("src/data/experiences")

contents = {
    "en": {
        "title": "Luxor Day Trip from Hurghada",
        "shortDescription": (
            "Explore the temples, royal tombs and ancient "
            "monuments of Luxor in one remarkable day. "
            "Choose a private or small-group tour with an "
            "Egyptologist guide, entrance tickets, "
            "transportation and lunch included."
        ),
        "overview": [
            "Beyond the beaches of the Red Sea lies a different side of Egypt. Discover Luxor, the ancient city of Thebes, where monumental temples and royal tombs reveal the history of one of the world's most fascinating civilizations.",

            "Walk through the towering columns of Karnak Temple, explore the royal burial grounds of the Valley of the Kings and discover the remarkable story of Queen Hatshepsut at her mortuary temple.",

            "Your professional Egyptologist guide brings the monuments to life, explaining their history, symbolism and significance. Enjoy lunch at a local restaurant and visit the impressive Colossi of Memnon before returning to the Red Sea coast.",

            "Choose a private experience for your own party or join a shared excursion with a maximum of eight guests. Entrance tickets to the scheduled historical sites, transportation and lunch are included."
        ],
        "highlights": [
            "Explore the monumental Karnak Temple complex.",
            "Discover the royal tombs of the Valley of the Kings.",
            "Visit the mortuary temple of Queen Hatshepsut.",
            "See the impressive Colossi of Memnon.",
            "Learn about ancient Egypt with an Egyptologist guide.",
            "Enjoy lunch at a local restaurant.",
            "Choose between a private and small-group experience."
        ],
        "itinerary": [
            {
                "id": "hotel-pickup",
                "title": "Early morning hotel pickup",
                "description": "Begin your journey with hotel pickup and travel towards Luxor in an air-conditioned vehicle."
            },
            {
                "id": "karnak-temple",
                "title": "Karnak Temple",
                "description": "Discover the vast temple complex, monumental columns, ancient inscriptions and religious traditions of Thebes."
            },
            {
                "id": "valley-of-the-kings",
                "title": "Valley of the Kings",
                "description": "Explore the ancient royal burial grounds and learn about the beliefs and burial traditions of Egypt's pharaohs."
            },
            {
                "id": "hatshepsut-temple",
                "title": "Temple of Hatshepsut",
                "description": "Visit the terraced temple built against the cliffs of Deir el-Bahari and discover the story of one of ancient Egypt's most remarkable rulers."
            },
            {
                "id": "lunch",
                "title": "Lunch at a local restaurant",
                "description": "Take a break from sightseeing and enjoy an included lunch. Beverages during lunch are not included."
            },
            {
                "id": "colossi-of-memnon",
                "title": "Colossi of Memnon",
                "description": "See the monumental statues of Pharaoh Amenhotep III on Luxor's West Bank."
            },
            {
                "id": "return",
                "title": "Return to your hotel",
                "description": "Travel back to the Red Sea coast after your day exploring ancient Thebes."
            }
        ],
        "included": [
            "Hotel pickup and drop-off according to the applicable pickup-zone pricing.",
            "Air-conditioned transportation.",
            "Professional Egyptologist guide.",
            "Entrance tickets to the scheduled historical sites.",
            "Lunch at a local restaurant."
        ],
        "excluded": [
            "Beverages during lunch.",
            "Banana Island visit."
        ],
        "modeSpecificServices": {
            "private": {
                "included": [
                    "Nile boat crossing from the East Bank to the West Bank."
                ],
                "excluded": []
            },
            "shared": {
                "included": [],
                "excluded": [
                    "Nile boat crossing."
                ]
            }
        },
        "importantInformation": [
            "This is a full-day excursion involving an early start and a long road journey.",
            "The order of sightseeing stops may vary.",
            "Some archaeological sites involve stairs, uneven surfaces and walking in direct sunlight.",
            "Pickup arrangements and applicable surcharges depend on your hotel location and selected booking option.",
            "Your booking is subject to manual confirmation."
        ],
        "whatToBring": [
            "Comfortable walking shoes.",
            "Sunscreen and sunglasses.",
            "A sun hat.",
            "Drinking water.",
            "A camera or smartphone.",
            "Money for personal expenses and beverages."
        ],
        "faqs": [
            {
                "id": "worth-visiting",
                "question": "Is Luxor worth visiting from Hurghada?",
                "answer": "Luxor offers a remarkable contrast to the Red Sea resorts. A day trip allows you to explore major ancient Egyptian landmarks, including Karnak Temple, the Valley of the Kings and the Temple of Hatshepsut."
            },
            {
                "id": "entrance-tickets",
                "question": "Are entrance tickets included?",
                "answer": "Yes. Entrance tickets to the historical sites included in the scheduled itinerary are covered by the tour price."
            },
            {
                "id": "private-shared",
                "question": "What is the difference between private and shared tours?",
                "answer": "A private tour is reserved for your own party. A shared tour brings together guests from different bookings. The Nile boat crossing is included in the private option only."
            },
            {
                "id": "lunch",
                "question": "Is lunch included?",
                "answer": "Yes. Lunch at a local restaurant is included. Beverages during lunch are not included."
            },
            {
                "id": "hotel-pickup",
                "question": "Will I be picked up from my hotel?",
                "answer": "Yes. Hotel pickup and return transportation are provided according to the selected booking option. Any applicable pickup surcharge is calculated during checkout."
            },
            {
                "id": "nile-crossing",
                "question": "Does the tour include a boat trip on the Nile?",
                "answer": "The private tour includes a boat crossing from the East Bank to the West Bank. This crossing is not included in the shared tour. A visit to Banana Island is not included in either option."
            }
        ],
        "imageAlt": "Ancient Egyptian monuments in Luxor",
        "seo": {
            "title": "Luxor Day Trip from Hurghada | Private & Shared Tours",
            "description": "Explore Karnak Temple, the Valley of the Kings and Hatshepsut Temple on a Luxor day trip from Hurghada. Guide, entrance tickets, transport and lunch included."
        }
    },

    "de": {
        "title": "Luxor Tagesausflug ab Hurghada",
        "shortDescription": (
            "Entdecken Sie die beeindruckenden Tempel und "
            "Königsgräber des alten Ägyptens. Wählen Sie "
            "zwischen einem privaten Ausflug und einer "
            "Kleingruppentour inklusive Ägyptologe, "
            "Eintrittsgeldern, Transport und Mittagessen."
        ),
        "overview": [
            "Erleben Sie Ägypten abseits der Strände des Roten Meeres. Luxor, das antike Theben, begeistert mit monumentalen Tempelanlagen, faszinierenden Königsgräbern und jahrtausendealter Geschichte.",

            "Spazieren Sie durch die gewaltigen Säulenhallen des Karnak-Tempels, entdecken Sie die Grabstätten der Pharaonen im Tal der Könige und erfahren Sie mehr über das Leben und die Herrschaft der Königin Hatschepsut.",

            "Ihr professioneller Ägyptologe vermittelt Ihnen spannende Hintergründe zur Geschichte, Religion und Architektur des alten Ägyptens. Ein Mittagessen in einem lokalen Restaurant sowie ein Besuch der beeindruckenden Memnonkolosse runden Ihren Ausflug ab.",

            "Ob als privater Ausflug mit Ihrer eigenen Reisegruppe oder als gemeinsame Tour mit maximal acht Gästen: Der Transport, die Eintrittsgelder für die vorgesehenen Sehenswürdigkeiten und das Mittagessen sind bereits im Reisepreis enthalten."
        ],
        "highlights": [
            "Besichtigen Sie die monumentale Tempelanlage von Karnak.",
            "Entdecken Sie die Königsgräber im Tal der Könige.",
            "Besuchen Sie den Totentempel der Königin Hatschepsut.",
            "Bestaunen Sie die beeindruckenden Memnonkolosse.",
            "Erfahren Sie mehr über das alte Ägypten mit einem Ägyptologen.",
            "Genießen Sie ein Mittagessen in einem lokalen Restaurant.",
            "Wählen Sie zwischen einem privaten Ausflug und einer Kleingruppentour."
        ],
        "itinerary": [
            {
                "id": "hotel-pickup",
                "title": "Abholung am Hotel",
                "description": "Ihr Ausflug beginnt früh am Morgen mit der Abholung am Hotel und der Fahrt nach Luxor in einem klimatisierten Fahrzeug."
            },
            {
                "id": "karnak-temple",
                "title": "Karnak-Tempel",
                "description": "Entdecken Sie die weitläufige Tempelanlage mit ihren monumentalen Säulen, antiken Inschriften und religiösen Bauwerken."
            },
            {
                "id": "valley-of-the-kings",
                "title": "Tal der Könige",
                "description": "Erkunden Sie die antiken Königsgräber und erfahren Sie mehr über die Jenseitsvorstellungen und Bestattungsrituale der Pharaonen."
            },
            {
                "id": "hatshepsut-temple",
                "title": "Hatschepsut-Tempel",
                "description": "Besuchen Sie den beeindruckenden Terrassentempel vor der Felskulisse von Deir el-Bahari und entdecken Sie die Geschichte einer außergewöhnlichen Herrscherin."
            },
            {
                "id": "lunch",
                "title": "Mittagessen im lokalen Restaurant",
                "description": "Genießen Sie eine Pause mit einem inkludierten Mittagessen. Getränke während des Essens sind nicht im Preis enthalten."
            },
            {
                "id": "colossi-of-memnon",
                "title": "Memnonkolosse",
                "description": "Bestaunen Sie die monumentalen Statuen des Pharaos Amenophis III. am Westufer des Nils."
            },
            {
                "id": "return",
                "title": "Rückfahrt zum Hotel",
                "description": "Nach einem erlebnisreichen Tag im antiken Theben fahren Sie zurück an die Küste des Roten Meeres."
            }
        ],
        "included": [
            "Hotelabholung und Rücktransfer gemäß der geltenden Transferzonenpreise.",
            "Transport im klimatisierten Fahrzeug.",
            "Professioneller Ägyptologe als Reiseleiter.",
            "Eintrittsgelder für die vorgesehenen historischen Sehenswürdigkeiten.",
            "Mittagessen in einem lokalen Restaurant."
        ],
        "excluded": [
            "Getränke während des Mittagessens.",
            "Besuch der Bananeninsel."
        ],
        "modeSpecificServices": {
            "private": {
                "included": [
                    "Bootsüberfahrt auf dem Nil vom Ost- zum Westufer."
                ],
                "excluded": []
            },
            "shared": {
                "included": [],
                "excluded": [
                    "Bootsüberfahrt auf dem Nil."
                ]
            }
        },
        "importantInformation": [
            "Es handelt sich um einen Ganztagesausflug mit früher Abholung und längerer Fahrzeit.",
            "Die Reihenfolge der Besichtigungen kann variieren.",
            "Einige archäologische Stätten erfordern das Gehen auf unebenem Untergrund, das Treppensteigen und Aufenthalte in direkter Sonne.",
            "Die Abholmodalitäten und mögliche Transferzuschläge richten sich nach Ihrem Hotelstandort und der gewählten Buchungsoption.",
            "Ihre Buchung bedarf einer manuellen Bestätigung."
        ],
        "whatToBring": [
            "Bequeme Schuhe.",
            "Sonnencreme und Sonnenbrille.",
            "Kopfbedeckung.",
            "Trinkwasser.",
            "Kamera oder Smartphone.",
            "Geld für persönliche Ausgaben und Getränke."
        ],
        "faqs": [
            {
                "id": "worth-visiting",
                "question": "Lohnt sich ein Tagesausflug von Hurghada nach Luxor?",
                "answer": "Luxor bietet einen faszinierenden Kontrast zum Badeurlaub am Roten Meer. Bei einem Tagesausflug entdecken Sie bedeutende Sehenswürdigkeiten des alten Ägyptens, darunter den Karnak-Tempel, das Tal der Könige und den Hatschepsut-Tempel."
            },
            {
                "id": "entrance-tickets",
                "question": "Sind die Eintrittsgelder im Preis enthalten?",
                "answer": "Ja. Die Eintrittsgelder für die im vorgesehenen Reiseprogramm enthaltenen historischen Sehenswürdigkeiten sind bereits im Ausflugspreis enthalten."
            },
            {
                "id": "private-shared",
                "question": "Was ist der Unterschied zwischen einem privaten Ausflug und einer Gruppentour?",
                "answer": "Ein privater Ausflug ist ausschließlich für Ihre eigene Reisegruppe reserviert. Bei einer Gruppentour reisen Sie gemeinsam mit anderen Gästen. Die Bootsüberfahrt auf dem Nil ist ausschließlich beim privaten Ausflug enthalten."
            },
            {
                "id": "lunch",
                "question": "Ist das Mittagessen inklusive?",
                "answer": "Ja. Ein Mittagessen in einem lokalen Restaurant ist im Preis enthalten. Getränke während des Mittagessens sind nicht inklusive."
            },
            {
                "id": "hotel-pickup",
                "question": "Werde ich direkt am Hotel abgeholt?",
                "answer": "Ja. Die Hotelabholung und der Rücktransfer erfolgen entsprechend Ihrer gewählten Buchungsoption. Eventuelle Transferzuschläge werden während des Buchungsvorgangs berechnet."
            },
            {
                "id": "nile-crossing",
                "question": "Ist eine Bootsfahrt auf dem Nil enthalten?",
                "answer": "Beim privaten Ausflug ist eine Bootsüberfahrt vom Ost- zum Westufer des Nils enthalten. Bei der Gruppentour ist diese Überfahrt nicht inklusive. Ein Besuch der Bananeninsel ist bei beiden Optionen nicht enthalten."
            }
        ],
        "imageAlt": "Altägyptische Sehenswürdigkeiten in Luxor",
        "seo": {
            "title": "Luxor Tagesausflug ab Hurghada | Privat & Kleingruppe",
            "description": "Entdecken Sie Karnak, das Tal der Könige und den Hatschepsut-Tempel. Luxor Tagesausflug ab Hurghada inklusive Eintritt, Ägyptologe, Transfer und Mittagessen."
        }
    }
}

for language, content in contents.items():

    path = root / language / "3072.json"

    existing = json.loads(path.read_text())

    assert existing["experienceId"] == "3072"
    assert existing["language"] == language
    assert existing["status"] == "draft"

    existing.update(content)

    path.write_text(
        json.dumps(
            existing,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print("UPDATED:", path)
    print("Highlights:", len(content["highlights"]))
    print("Itinerary stops:", len(content["itinerary"]))
    print("FAQs:", len(content["faqs"]))

print("\nSUCCESS: English and German Luxor content created.")
