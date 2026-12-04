import json
from pathlib import Path

root = Path("src/data/experiences")

common = {
    "en": {
        "included": [
            "Private air-conditioned transportation.",
            "Hotel pickup and return transfer according to the applicable pickup-zone pricing.",
            "Flexible sightseeing stops according to your preferences.",
            "Shopping stops on request."
        ],
        "excluded": [
            "Tour guide.",
            "Entrance tickets where applicable.",
            "Meals and beverages.",
            "Personal purchases."
        ],
        "importantInformation": [
            "This is a private sightseeing experience with a driver, not a guided tour.",
            "The duration and sightseeing itinerary are flexible.",
            "Attraction access depends on opening hours and local conditions.",
            "Applicable pickup surcharges depend on your hotel location.",
            "Your booking is subject to manual confirmation."
        ],
        "whatToBring": [
            "Comfortable walking shoes.",
            "Sunscreen and sunglasses.",
            "Drinking water.",
            "Camera or smartphone.",
            "Money for personal purchases and additional activities."
        ]
    },
    "de": {
        "included": [
            "Privater Transport im klimatisierten Fahrzeug.",
            "Hotelabholung und Rücktransfer gemäß den geltenden Transferzonenpreisen.",
            "Flexible Besichtigungsstopps nach Ihren Wünschen.",
            "Einkaufsstopps auf Wunsch."
        ],
        "excluded": [
            "Reiseleiter.",
            "Eventuelle Eintrittsgelder.",
            "Speisen und Getränke.",
            "Persönliche Einkäufe."
        ],
        "importantInformation": [
            "Es handelt sich um eine private Besichtigungstour mit Fahrer, nicht um eine geführte Tour.",
            "Die Dauer und das Besichtigungsprogramm sind flexibel.",
            "Der Zugang zu Sehenswürdigkeiten hängt von Öffnungszeiten und örtlichen Gegebenheiten ab.",
            "Eventuelle Transferzuschläge richten sich nach Ihrem Hotelstandort.",
            "Ihre Buchung bedarf einer manuellen Bestätigung."
        ],
        "whatToBring": [
            "Bequeme Schuhe.",
            "Sonnencreme und Sonnenbrille.",
            "Trinkwasser.",
            "Kamera oder Smartphone.",
            "Geld für persönliche Einkäufe und zusätzliche Aktivitäten."
        ]
    }
}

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
    ("11464", "en"): {
        "title": "Private Hurghada City Tour",
        "shortDescription": "Leave the resort behind and discover the real Hurghada. Explore waterfront promenades, traditional markets and cultural landmarks with a private driver and a flexible itinerary.",
        "overview": [
            "Hurghada is more than beaches and all-inclusive resorts. Beyond the hotel entrances, you will find bustling markets, fishing traditions, religious landmarks and a vibrant coastal city waiting to be explored.",
            "Discover the contrast between modern Hurghada Marina and the traditional markets where local residents shop for fresh seafood, fruit, vegetables and spices.",
            "Visit the impressive El Mina Mosque, discover Hurghada's Coptic Christian heritage and enjoy panoramic views of the city and the Red Sea.",
            "With private transportation and a flexible itinerary, you decide which places interest you most. Spend more time exploring your favourite locations, stop for a coffee or browse local shops without following a shared group schedule."
        ],
        "highlights": [
            "Discover Hurghada beyond the tourist resorts.",
            "Enjoy panoramic views of the city and Red Sea.",
            "Explore Hurghada Marina and its waterfront promenade.",
            "Experience traditional fish and produce markets.",
            "Discover Islamic and Coptic Christian landmarks.",
            "Enjoy flexible shopping and sightseeing stops.",
            "Travel privately with your own party."
        ],
        "itinerary": itinerary([
            ("pickup", "Hotel pickup", "Begin your private city tour with pickup from your accommodation."),
            ("viewpoint", "Panoramic viewpoint", "Enjoy views across Hurghada, the desert landscape and the Red Sea."),
            ("marina", "Hurghada Marina", "Explore the waterfront promenade, yachts, cafés and shops."),
            ("markets", "Traditional markets", "Discover the local fish market and colourful fruit and vegetable stalls."),
            ("mosque", "El Mina Mosque", "Admire the mosque's architecture and minarets. Interior access is subject to local visitor rules."),
            ("church", "Coptic Church of St. Shenouda", "Discover a landmark of Hurghada's Coptic Christian community, subject to visitor access."),
            ("shopping", "Shopping and café stops", "Browse local shops or take a break at a café according to your preferences. Purchases are paid separately."),
            ("return", "Return to your hotel", "Your driver takes you back to your accommodation.")
        ]),
        "faqs": faqs([
            ("private", "Is this a private city tour?", "Yes. Transportation is reserved exclusively for your own party."),
            ("duration", "How long does the Hurghada city tour take?", "The duration is flexible and depends on your preferred sightseeing stops and agreed arrangements."),
            ("customize", "Can I customize the itinerary?", "Yes. Sightseeing and shopping stops can be adapted to your interests, subject to practical arrangements."),
            ("guide", "Is a tour guide included?", "No. This experience provides private transportation with a driver rather than a guided sightseeing service."),
            ("shopping", "Can we stop for shopping?", "Yes. Shopping stops are included according to your preferences. Personal purchases are paid separately."),
            ("religious-sites", "What should I wear when visiting religious sites?", "Dress respectfully, covering shoulders and knees, and follow the visitor requirements at each religious site."),
            ("pickup", "Is hotel pickup included?", "Hotel pickup and return transportation are provided. Additional transfer charges may apply depending on your hotel location.")
        ]),
        "imageAlt": "Hurghada city and Red Sea sightseeing",
        "seo": {
            "title": "Private Hurghada City Tour | Flexible Sightseeing",
            "description": "Explore Hurghada Marina, local markets and El Mina Mosque with private transportation, hotel pickup and flexible sightseeing and shopping stops."
        }
    },

    ("11464", "de"): {
        "title": "Private Stadtrundfahrt durch Hurghada",
        "shortDescription": "Entdecken Sie Hurghada abseits der Hotelanlagen. Erleben Sie traditionelle Märkte, die Marina und kulturelle Sehenswürdigkeiten mit privatem Fahrer und flexiblem Besichtigungsprogramm.",
        "overview": [
            "Hurghada hat weit mehr zu bieten als Strände und Hotelanlagen. Entdecken Sie eine lebendige ägyptische Küstenstadt mit traditionellen Märkten, kulturellen Sehenswürdigkeiten und modernen Uferpromenaden.",
            "Erleben Sie den Kontrast zwischen der modernen Hurghada Marina und den traditionellen Märkten, auf denen Einheimische frischen Fisch, Obst, Gemüse und Gewürze einkaufen.",
            "Bestaunen Sie die beeindruckende El-Mina-Moschee, entdecken Sie das koptisch-christliche Erbe der Stadt und genießen Sie den Panoramablick auf Hurghada und das Rote Meer.",
            "Mit einem privaten Fahrzeug und flexiblem Besichtigungsprogramm gestalten Sie Ihren Ausflug nach Ihren Interessen. Nehmen Sie sich Zeit für Ihre Lieblingsorte, einen Cafébesuch oder einen Einkaufsbummel."
        ],
        "highlights": [
            "Entdecken Sie Hurghada abseits der Hotelanlagen.",
            "Genießen Sie den Panoramablick auf das Rote Meer.",
            "Erkunden Sie die Hurghada Marina.",
            "Besuchen Sie traditionelle Fisch-, Obst- und Gemüsemärkte.",
            "Entdecken Sie islamische und koptisch-christliche Sehenswürdigkeiten.",
            "Gestalten Sie Ihre Einkaufs- und Besichtigungsstopps flexibel.",
            "Reisen Sie privat mit Ihrer eigenen Gruppe."
        ],
        "itinerary": itinerary([
            ("pickup", "Hotelabholung", "Ihr privater Ausflug beginnt mit der Abholung an Ihrer Unterkunft."),
            ("viewpoint", "Panorama-Aussichtspunkt", "Genießen Sie den Blick über Hurghada, die Wüstenlandschaft und das Rote Meer."),
            ("marina", "Hurghada Marina", "Erkunden Sie die Uferpromenade mit ihren Yachten, Cafés und Geschäften."),
            ("markets", "Traditionelle Märkte", "Entdecken Sie den Fischmarkt sowie die bunten Obst- und Gemüsestände."),
            ("mosque", "El-Mina-Moschee", "Bestaunen Sie die Architektur und Minarette der Moschee. Der Zutritt richtet sich nach den örtlichen Besucherregeln."),
            ("church", "Koptische Kirche St. Shenouda", "Entdecken Sie eine bedeutende Stätte der koptischen Gemeinde Hurghadas, sofern der Zutritt möglich ist."),
            ("shopping", "Einkaufsbummel und Cafébesuch", "Besuchen Sie Geschäfte oder Cafés nach Ihren Wünschen. Persönliche Ausgaben werden separat bezahlt."),
            ("return", "Rückfahrt zum Hotel", "Ihr Fahrer bringt Sie zurück zu Ihrer Unterkunft.")
        ]),
        "faqs": faqs([
            ("private", "Ist die Stadtrundfahrt privat?", "Ja. Das Fahrzeug steht ausschließlich Ihrer eigenen Reisegruppe zur Verfügung."),
            ("duration", "Wie lange dauert die Stadtrundfahrt durch Hurghada?", "Die Dauer ist flexibel und richtet sich nach Ihren gewünschten Besichtigungsstopps und den vereinbarten Modalitäten."),
            ("customize", "Kann ich das Programm individuell gestalten?", "Ja. Die Besichtigungs- und Einkaufsstopps können nach Ihren Interessen und den praktischen Möglichkeiten angepasst werden."),
            ("guide", "Ist ein Reiseleiter inklusive?", "Nein. Dieser Ausflug beinhaltet privaten Transport mit Fahrer, jedoch keine geführte Besichtigung."),
            ("shopping", "Sind Einkaufsstopps möglich?", "Ja. Einkaufsstopps sind nach Ihren Wünschen möglich. Persönliche Einkäufe werden separat bezahlt."),
            ("religious-sites", "Welche Kleidung sollte ich beim Besuch religiöser Stätten tragen?", "Tragen Sie respektvolle Kleidung, die Schultern und Knie bedeckt, und beachten Sie die jeweiligen Besucherregeln."),
            ("pickup", "Ist die Hotelabholung inklusive?", "Hotelabholung und Rücktransfer werden angeboten. Je nach Hotelstandort können Transferzuschläge anfallen.")
        ]),
        "imageAlt": "Stadtrundfahrt durch Hurghada am Roten Meer",
        "seo": {
            "title": "Private Stadtrundfahrt Hurghada | Individueller Ausflug",
            "description": "Entdecken Sie die Hurghada Marina, traditionelle Märkte und die El-Mina-Moschee mit privatem Fahrer, Hotelabholung und flexiblen Besichtigungsstopps."
        }
    },

    ("11535", "en"): {
        "title": "Private El Gouna City Tour",
        "shortDescription": "Discover El Gouna's elegant marinas, turquoise lagoons and charming town centre with private transportation and flexible sightseeing stops.",
        "overview": [
            "Discover a different side of Egypt's Red Sea coast in El Gouna, a coastal town known for its distinctive architecture, interconnected lagoons and elegant waterfront neighbourhoods.",
            "Explore Abu Tig Marina, where yachts, waterfront cafés and boutiques create a relaxed atmosphere. Continue to Tamr Henna Square to discover the town centre, local shops and inviting cafés.",
            "Enjoy scenic views of El Gouna's waterways and waterfront villas. For an additional charge, you can choose an optional lagoon boat trip, subject to availability.",
            "Your private driver allows you to explore at your own pace, with flexible sightseeing, photography and shopping stops according to your preferences."
        ],
        "highlights": [
            "Discover the distinctive architecture of El Gouna.",
            "Explore Abu Tig Marina.",
            "Visit Tamr Henna Square.",
            "Enjoy views of turquoise lagoons and waterfront villas.",
            "Choose an optional lagoon boat trip.",
            "Enjoy flexible shopping and café stops.",
            "Travel with private transportation."
        ],
        "itinerary": itinerary([
            ("pickup", "Hotel pickup", "Begin your private excursion with pickup from your accommodation."),
            ("marina", "Abu Tig Marina", "Explore the elegant marina, waterfront cafés, yachts and boutiques."),
            ("downtown", "Tamr Henna Square", "Discover El Gouna's town centre, shops and relaxed atmosphere."),
            ("lagoons", "El Gouna lagoons", "Enjoy scenic views of the waterways and waterfront architecture."),
            ("boat", "Optional lagoon boat trip", "Explore El Gouna from the water if you choose this optional activity. The boat trip is paid separately and subject to availability."),
            ("shopping", "Shopping and café stops", "Enjoy additional stops according to your interests. Personal purchases are paid separately."),
            ("return", "Return to your hotel", "Your driver takes you back to your accommodation.")
        ]),
        "faqs": faqs([
            ("private", "Is the El Gouna city tour private?", "Yes. Transportation is reserved exclusively for your own party."),
            ("duration", "How long does the El Gouna city tour take?", "The duration is flexible and depends on your preferred stops and agreed arrangements."),
            ("boat", "Is the lagoon boat trip included?", "No. The lagoon boat trip is an optional activity, paid separately and subject to availability."),
            ("guide", "Is a tour guide included?", "No. This is a private sightseeing experience with a driver."),
            ("shopping", "Can we stop for shopping or coffee?", "Yes. Stops can be arranged according to your preferences. Purchases, food and beverages are paid separately."),
            ("pickup", "Is hotel pickup available?", "Hotel pickup and return transportation are provided. Additional transfer charges may apply depending on your hotel location.")
        ]),
        "imageAlt": "El Gouna marina and coastal lagoons",
        "seo": {
            "title": "Private El Gouna City Tour | Marinas & Lagoons",
            "description": "Discover Abu Tig Marina, Tamr Henna Square and El Gouna's lagoons with private transportation, flexible sightseeing and an optional boat trip."
        }
    },

    ("11535", "de"): {
        "title": "Private Stadtrundfahrt durch El Gouna",
        "shortDescription": "Entdecken Sie elegante Yachthäfen, türkisfarbene Lagunen und das charmante Ortszentrum von El Gouna mit privatem Fahrer und flexiblen Besichtigungsstopps.",
        "overview": [
            "Entdecken Sie mit El Gouna eine besondere Seite der ägyptischen Rotmeerküste. Der Küstenort begeistert mit seiner charakteristischen Architektur, malerischen Lagunen und eleganten Wohnvierteln am Wasser.",
            "Erkunden Sie die Abu Tig Marina mit ihren Yachten, Boutiquen und Cafés. Anschließend können Sie am Tamr-Henna-Platz das Ortszentrum mit seinen Geschäften und gemütlichen Cafés entdecken.",
            "Genießen Sie den Blick auf die Lagunen und Villen am Wasser. Auf Wunsch können Sie gegen Aufpreis und je nach Verfügbarkeit eine Bootsfahrt durch die Lagunen unternehmen.",
            "Mit Ihrem privaten Fahrer erkunden Sie El Gouna in Ihrem eigenen Tempo. Gestalten Sie Ihre Besichtigungs-, Foto- und Einkaufsstopps nach Ihren persönlichen Interessen."
        ],
        "highlights": [
            "Entdecken Sie die charakteristische Architektur El Gounas.",
            "Erkunden Sie die elegante Abu Tig Marina.",
            "Besuchen Sie den Tamr-Henna-Platz.",
            "Genießen Sie den Blick auf Lagunen und Villen am Wasser.",
            "Unternehmen Sie auf Wunsch eine optionale Lagunenfahrt.",
            "Gestalten Sie Einkaufs- und Caféstopps flexibel.",
            "Genießen Sie privaten Transport."
        ],
        "itinerary": itinerary([
            ("pickup", "Hotelabholung", "Ihr privater Ausflug beginnt mit der Abholung an Ihrer Unterkunft."),
            ("marina", "Abu Tig Marina", "Entdecken Sie den eleganten Yachthafen mit seinen Cafés, Boutiquen und Uferpromenaden."),
            ("downtown", "Tamr-Henna-Platz", "Erkunden Sie das Ortszentrum mit seinen Geschäften und seiner entspannten Atmosphäre."),
            ("lagoons", "Lagunen von El Gouna", "Genießen Sie den Blick auf die Wasserwege und die charakteristische Architektur."),
            ("boat", "Optionale Lagunenfahrt", "Entdecken Sie El Gouna auf Wunsch vom Wasser aus. Die Bootsfahrt wird separat bezahlt und ist abhängig von der Verfügbarkeit."),
            ("shopping", "Einkaufsbummel und Cafébesuch", "Gestalten Sie weitere Stopps nach Ihren Interessen. Persönliche Ausgaben werden separat bezahlt."),
            ("return", "Rückfahrt zum Hotel", "Ihr Fahrer bringt Sie zurück zu Ihrer Unterkunft.")
        ]),
        "faqs": faqs([
            ("private", "Ist der Ausflug nach El Gouna privat?", "Ja. Das Fahrzeug steht ausschließlich Ihrer eigenen Reisegruppe zur Verfügung."),
            ("duration", "Wie lange dauert die Stadtrundfahrt durch El Gouna?", "Die Dauer ist flexibel und richtet sich nach Ihren gewünschten Stopps und den vereinbarten Modalitäten."),
            ("boat", "Ist die Lagunenfahrt im Preis enthalten?", "Nein. Die Lagunenfahrt ist eine optionale Aktivität, die separat bezahlt wird und von der Verfügbarkeit abhängt."),
            ("guide", "Ist ein Reiseleiter inklusive?", "Nein. Es handelt sich um einen privaten Besichtigungsausflug mit Fahrer."),
            ("shopping", "Sind Einkaufsstopps oder Cafébesuche möglich?", "Ja. Stopps können nach Ihren Wünschen eingeplant werden. Einkäufe, Speisen und Getränke werden separat bezahlt."),
            ("pickup", "Ist eine Hotelabholung möglich?", "Hotelabholung und Rücktransfer werden angeboten. Je nach Hotelstandort können Transferzuschläge anfallen.")
        ]),
        "imageAlt": "Yachthafen und Lagunen von El Gouna",
        "seo": {
            "title": "Private Stadtrundfahrt El Gouna | Marina & Lagunen",
            "description": "Entdecken Sie Abu Tig Marina, den Tamr-Henna-Platz und El Gounas Lagunen mit privatem Fahrer, flexiblen Stopps und optionaler Bootsfahrt."
        }
    }
}

for (tour_id, language), content in contents.items():

    path = root / language / f"{tour_id}.json"
    existing = json.loads(path.read_text())

    assert existing["experienceId"] == tour_id
    assert existing["language"] == language
    assert existing["status"] == "draft"

    shared = {
        key: list(value)
        for key, value in common[language].items()
    }

    if tour_id == "11535":
        shared["excluded"].append(
            "Optional lagoon boat trip."
            if language == "en"
            else "Optionale Bootsfahrt durch die Lagunen."
        )

    existing.update(shared)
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

print("\nSUCCESS: Four localized city tour documents created.")
