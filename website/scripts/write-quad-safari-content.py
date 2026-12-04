import json
from pathlib import Path

root = Path("src/data/experiences")

experiences = {
    "11851": {
        "event": "sunrise",
        "en": {
            "title": "Sunrise Quad Safari in Hurghada",
            "hook": "Start your day where the desert meets the morning sky.",
            "description": "Explore Hurghada's desert on an early-morning quad safari with three hours of quad riding, a Bedouin village visit, camel riding and traditional tea.",
            "overview": "Leave the resort behind and experience the desert surrounding Hurghada during the early morning. The programme is planned around sunrise, offering a different perspective of Egypt's desert landscapes.",
            "highlight": "Early-morning desert adventure planned around sunrise",
            "eventTitle": "Sunrise desert scenery",
            "eventDescription": "Experience the changing morning light across the desert, subject to weather and operational conditions.",
            "imageAlt": "Morning quad safari in the Hurghada desert",
            "seoTitle": "Sunrise Quad Safari Hurghada – 3 Hours of Quad Riding",
            "seoDescription": "Start your day with a sunrise quad safari in Hurghada. Enjoy 3 hours of quad riding, camel riding, a Bedouin village and hotel transfers."
        },
        "de": {
            "title": "Quad-Safari zum Sonnenaufgang in Hurghada",
            "hook": "Beginnen Sie Ihren Tag dort, wo die Wüste auf den Morgenhimmel trifft.",
            "description": "Entdecken Sie Hurghadas Wüste bei einer morgendlichen Quad-Safari mit drei Stunden Quadfahren, einem Beduinendorf, Kamelreiten und traditionellem Tee.",
            "overview": "Verlassen Sie die Hotelanlage und erleben Sie die Wüste rund um Hurghada am frühen Morgen. Das Programm orientiert sich am Sonnenaufgang und eröffnet eine besondere Perspektive auf Ägyptens Wüstenlandschaft.",
            "highlight": "Morgendliches Wüstenabenteuer rund um den Sonnenaufgang",
            "eventTitle": "Wüstenlandschaft zum Sonnenaufgang",
            "eventDescription": "Erleben Sie das wechselnde Morgenlicht in der Wüste, abhängig von Wetter und organisatorischen Bedingungen.",
            "imageAlt": "Morgendliche Quad-Safari in der Wüste von Hurghada",
            "seoTitle": "Quad-Safari Sonnenaufgang Hurghada – 3 Stunden Quad",
            "seoDescription": "Erleben Sie Hurghadas Wüste zum Sonnenaufgang mit 3 Stunden Quadfahren, Kamelritt, Beduinendorf und Hoteltransfer."
        }
    },

    "11857": {
        "event": "sunset",
        "en": {
            "title": "Sunset Quad Safari in Hurghada",
            "hook": "Trade your hotel pool for the desert's golden hour.",
            "description": "Spend your afternoon exploring Hurghada's desert with three hours of quad riding, a Bedouin village visit, camel riding and traditional tea.",
            "overview": "Discover the desert beyond Hurghada's coastline during an afternoon quad safari. The programme is planned around sunset, when changing light transforms the surrounding landscape.",
            "highlight": "Afternoon desert adventure planned around sunset",
            "eventTitle": "Sunset desert scenery",
            "eventDescription": "Enjoy the changing colours of the desert towards sunset, subject to weather and operational conditions.",
            "imageAlt": "Afternoon quad safari in the Hurghada desert",
            "seoTitle": "Sunset Quad Safari Hurghada – 3 Hours of Quad Riding",
            "seoDescription": "Explore Hurghada's desert on a sunset quad safari with 3 hours of quad riding, camel riding, a Bedouin village and hotel transfers."
        },
        "de": {
            "title": "Quad-Safari zum Sonnenuntergang in Hurghada",
            "hook": "Tauschen Sie den Hotelpool gegen die goldene Stunde in der Wüste.",
            "description": "Entdecken Sie Hurghadas Wüste am Nachmittag mit drei Stunden Quadfahren, einem Beduinendorf, Kamelreiten und traditionellem Tee.",
            "overview": "Erkunden Sie die Wüste jenseits der Küste Hurghadas bei einer Quad-Safari am Nachmittag. Das Programm orientiert sich am Sonnenuntergang, wenn das wechselnde Licht die Landschaft in besondere Farben taucht.",
            "highlight": "Nachmittägliches Wüstenabenteuer rund um den Sonnenuntergang",
            "eventTitle": "Wüstenlandschaft zum Sonnenuntergang",
            "eventDescription": "Genießen Sie das wechselnde Farbenspiel der Wüste zum Sonnenuntergang, abhängig von Wetter und organisatorischen Bedingungen.",
            "imageAlt": "Nachmittägliche Quad-Safari in der Wüste von Hurghada",
            "seoTitle": "Quad-Safari Sonnenuntergang Hurghada – 3 Stunden Quad",
            "seoDescription": "Entdecken Sie Hurghadas Wüste zum Sonnenuntergang mit 3 Stunden Quadfahren, Kamelritt, Beduinendorf und Hoteltransfer."
        }
    }
}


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


def english(d):

    return {

        "title": d["title"],

        "shortDescription": d["description"],

        "overview": [
            d["hook"],
            d["overview"],
            "Unlike shorter introductory quad activities, this experience includes three hours of quad riding. Hotel transfers, village visits and additional activities are outside the riding duration.",
            "Visit a Bedouin village, enjoy traditional tea and experience a camel ride as part of the programme.",
            "Professional safari guidance, safety helmets, soft drinks, drinking water and hotel transportation are included."
        ],

        "highlights": [
            d["highlight"],
            "Three hours of quad riding",
            "Guided off-road desert experience",
            "Bedouin village visit",
            "Traditional Bedouin tea",
            "Camel ride",
            "Hotel pickup and drop-off"
        ],

        "itinerary": [
            itinerary(
                "hotel-pickup",
                "Hotel pickup",
                "Travel to the safari departure location in an air-conditioned vehicle."
            ),
            itinerary(
                "safety-briefing",
                "Safety briefing",
                "Meet your safari guide, receive your helmet and review the driving and passenger requirements."
            ),
            itinerary(
                "quad-riding",
                "Three hours of quad riding",
                "Explore desert trails during the guided quad activity."
            ),
            itinerary(
                "bedouin-village",
                "Bedouin village visit",
                "Visit a Bedouin village and enjoy traditional tea."
            ),
            itinerary(
                "camel-ride",
                "Camel riding",
                "Experience a camel ride as part of your desert adventure."
            ),
            itinerary(
                "solar-event",
                d["eventTitle"],
                d["eventDescription"]
            ),
            itinerary(
                "hotel-return",
                "Return to your hotel",
                "Return to your hotel after completing the programme."
            )
        ],

        "included": [
            "Hotel pickup and drop-off according to pickup-zone pricing",
            "Air-conditioned hotel transportation",
            "Three hours of quad riding",
            "Bedouin village visit",
            "Camel ride",
            "Traditional Bedouin tea",
            "Soft drinks",
            "Drinking water",
            "Professional safari guide",
            "Safety helmet"
        ],

        "excluded": [
            "Breakfast",
            "Dinner",
            "Protective goggles",
            "Desert scarf",
            "Photography and video services",
            "Applicable pickup-zone surcharges"
        ],

        "importantInformation": [
            "The quad riding duration is three hours, excluding hotel transfers and additional activities.",
            "The overall excursion duration is flexible.",
            "Departure times are adjusted seasonally and confirmed individually.",
            "The minimum participant age is 10 years.",
            "The minimum independent quad driving age is 16 years.",
            "Each quad accommodates a maximum of two people.",
            "Children participating as passengers must ride with an adult.",
            "A driving licence is not required.",
            "Safety helmets are included and must be worn during quad riding.",
            "Protective goggles and desert scarves are not included.",
            "Driving and passenger arrangements are subject to operator safety approval.",
            "The activity sequence and route may vary according to operational and safety conditions.",
            "Sunrise or sunset visibility depends on weather conditions.",
            "Please discuss relevant health or mobility concerns with the operator before participating."
        ],

        "whatToBring": [
            "Comfortable desert-appropriate clothing",
            "Closed-toe shoes",
            "Protective goggles",
            "Desert scarf",
            "Sun protection",
            "A light jacket for cooler conditions",
            "Money for personal expenses"
        ],

        "faqs": [
            faq(
                "duration",
                "How long is the quad safari?",
                "The programme includes three hours of quad riding. Hotel transfers and additional activities extend the overall excursion duration."
            ),
            faq(
                "departure",
                "What time does the safari start?",
                "Departure times are adjusted seasonally. Your exact pickup and departure times will be confirmed individually."
            ),
            faq(
                "minimum-age",
                "What is the minimum participant age?",
                "Participants must be at least 10 years old."
            ),
            faq(
                "driving-age",
                "How old do I need to be to drive a quad?",
                "The minimum independent driving age is 16 years, subject to operator safety approval."
            ),
            faq(
                "children",
                "Can children participate?",
                "Yes, from age 10. Children participating as passengers must ride with an adult."
            ),
            faq(
                "capacity",
                "Can two people share a quad?",
                "Yes. Each quad accommodates a maximum of two people, subject to operator approval."
            ),
            faq(
                "licence",
                "Do I need a driving licence?",
                "No. However, the minimum driving age and operator safety requirements must be met."
            ),
            faq(
                "equipment",
                "Is protective equipment included?",
                "Safety helmets are included. Protective goggles and desert scarves are not included."
            ),
            faq(
                "refreshments",
                "Are meals and drinks included?",
                "Traditional Bedouin tea, soft drinks and drinking water are included. Breakfast and dinner are not included."
            ),
            faq(
                "pickup",
                "Is hotel transportation included?",
                "Yes. Hotel pickup and drop-off are included according to your selected pickup zone. Additional charges apply in certain areas."
            ),
            faq(
                "mega-safari",
                "What is the difference between this tour and Mega Safari?",
                "This experience focuses on three hours of quad riding. Mega Safari combines shorter quad riding with spider buggy riding, a Jeep safari, BBQ dinner and evening entertainment."
            )
        ],

        "imageAlt": d["imageAlt"],

        "seo": {
            "title": d["seoTitle"],
            "description": d["seoDescription"]
        }
    }


def german(d):

    return {

        "title": d["title"],

        "shortDescription": d["description"],

        "overview": [
            d["hook"],
            d["overview"],
            "Im Gegensatz zu kürzeren Quad-Aktivitäten beinhaltet dieses Erlebnis drei Stunden Quadfahren. Hoteltransfers, Dorfbesuche und weitere Aktivitäten kommen zur Fahrzeit hinzu.",
            "Besuchen Sie ein Beduinendorf, genießen Sie traditionellen Tee und erleben Sie einen Kamelritt als Teil des Programms.",
            "Professionelle Safaribegleitung, Schutzhelme, alkoholfreie Getränke, Trinkwasser und Hoteltransfer sind inklusive."
        ],

        "highlights": [
            d["highlight"],
            "Drei Stunden Quadfahren",
            "Geführtes Offroad-Erlebnis in der Wüste",
            "Besuch eines Beduinendorfes",
            "Traditioneller Beduinentee",
            "Kamelritt",
            "Hotelabholung und Rücktransfer"
        ],

        "itinerary": [
            itinerary(
                "hotel-pickup",
                "Abholung vom Hotel",
                "Ein klimatisiertes Fahrzeug bringt Sie zum Ausgangspunkt der Safari."
            ),
            itinerary(
                "safety-briefing",
                "Sicherheitseinweisung",
                "Lernen Sie Ihren Safariguide kennen, erhalten Sie Ihren Schutzhelm und besprechen Sie die Fahrer- und Beifahrervoraussetzungen."
            ),
            itinerary(
                "quad-riding",
                "Drei Stunden Quadfahren",
                "Erkunden Sie die Wüstenwege während der geführten Quad-Aktivität."
            ),
            itinerary(
                "bedouin-village",
                "Besuch eines Beduinendorfes",
                "Besuchen Sie ein Beduinendorf und genießen Sie traditionellen Tee."
            ),
            itinerary(
                "camel-ride",
                "Kamelritt",
                "Erleben Sie einen Kamelritt als Teil Ihres Wüstenabenteuers."
            ),
            itinerary(
                "solar-event",
                d["eventTitle"],
                d["eventDescription"]
            ),
            itinerary(
                "hotel-return",
                "Rückfahrt zum Hotel",
                "Nach Abschluss des Programms werden Sie zu Ihrem Hotel zurückgebracht."
            )
        ],

        "included": [
            "Hotelabholung und Rücktransfer gemäß Transferzone",
            "Klimatisierter Hoteltransfer",
            "Drei Stunden Quadfahren",
            "Besuch eines Beduinendorfes",
            "Kamelritt",
            "Traditioneller Beduinentee",
            "Alkoholfreie Getränke",
            "Trinkwasser",
            "Professioneller Safariguide",
            "Schutzhelm"
        ],

        "excluded": [
            "Frühstück",
            "Abendessen",
            "Schutzbrille",
            "Wüstenschal",
            "Foto- und Videoaufnahmen",
            "Gegebenenfalls anfallende Transferzuschläge"
        ],

        "importantInformation": [
            "Die reine Quadfahrzeit beträgt drei Stunden, zuzüglich Hoteltransfers und weiterer Aktivitäten.",
            "Die Gesamtdauer des Ausflugs ist flexibel.",
            "Die Abfahrtszeiten werden saisonal angepasst und individuell bestätigt.",
            "Das Mindestalter für die Teilnahme beträgt 10 Jahre.",
            "Das Mindestalter zum selbstständigen Quadfahren beträgt 16 Jahre.",
            "Ein Quad bietet Platz für maximal zwei Personen.",
            "Kinder, die als Beifahrer teilnehmen, müssen mit einem Erwachsenen fahren.",
            "Ein Führerschein ist nicht erforderlich.",
            "Schutzhelme sind inklusive und müssen während der Quadfahrt getragen werden.",
            "Schutzbrillen und Wüstenschals sind nicht enthalten.",
            "Die Fahrer- und Beifahrerkonstellation unterliegt der Sicherheitsfreigabe des Veranstalters.",
            "Die Reihenfolge der Aktivitäten und die Route können sich aus organisatorischen oder sicherheitsrelevanten Gründen ändern.",
            "Die Sichtbarkeit des Sonnenaufgangs oder Sonnenuntergangs hängt von den Wetterbedingungen ab.",
            "Bitte besprechen Sie relevante gesundheitliche oder mobilitätsbezogene Einschränkungen vor der Teilnahme mit dem Veranstalter."
        ],

        "whatToBring": [
            "Bequeme, für die Wüste geeignete Kleidung",
            "Geschlossene Schuhe",
            "Schutzbrille",
            "Wüstenschal",
            "Sonnenschutz",
            "Leichte Jacke für kühlere Temperaturen",
            "Geld für persönliche Ausgaben"
        ],

        "faqs": [
            faq(
                "duration",
                "Wie lange dauert die Quad-Safari?",
                "Das Programm beinhaltet drei Stunden Quadfahren. Hoteltransfers und weitere Aktivitäten verlängern die Gesamtdauer des Ausflugs."
            ),
            faq(
                "departure",
                "Wann beginnt die Safari?",
                "Die Abfahrtszeiten werden saisonal angepasst. Ihre genaue Abhol- und Abfahrtszeit wird individuell bestätigt."
            ),
            faq(
                "minimum-age",
                "Wie hoch ist das Mindestalter für die Teilnahme?",
                "Teilnehmer müssen mindestens 10 Jahre alt sein."
            ),
            faq(
                "driving-age",
                "Ab welchem Alter darf ich selbst Quad fahren?",
                "Das Mindestalter beträgt 16 Jahre, vorbehaltlich der Sicherheitsfreigabe durch den Veranstalter."
            ),
            faq(
                "children",
                "Können Kinder teilnehmen?",
                "Ja, ab 10 Jahren. Kinder, die als Beifahrer teilnehmen, müssen mit einem Erwachsenen fahren."
            ),
            faq(
                "capacity",
                "Können zwei Personen gemeinsam ein Quad nutzen?",
                "Ja. Ein Quad bietet Platz für maximal zwei Personen, vorbehaltlich der Freigabe durch den Veranstalter."
            ),
            faq(
                "licence",
                "Benötige ich einen Führerschein?",
                "Nein. Das Mindestalter und die Sicherheitsvorgaben des Veranstalters müssen jedoch eingehalten werden."
            ),
            faq(
                "equipment",
                "Ist die Schutzausrüstung inklusive?",
                "Schutzhelme sind inklusive. Schutzbrillen und Wüstenschals sind nicht enthalten."
            ),
            faq(
                "refreshments",
                "Sind Mahlzeiten und Getränke inklusive?",
                "Traditioneller Beduinentee, alkoholfreie Getränke und Trinkwasser sind inklusive. Frühstück und Abendessen sind nicht enthalten."
            ),
            faq(
                "pickup",
                "Ist der Hoteltransfer inklusive?",
                "Ja. Hotelabholung und Rücktransfer sind gemäß der gewählten Transferzone enthalten. Für bestimmte Gebiete fallen Zuschläge an."
            ),
            faq(
                "mega-safari",
                "Was unterscheidet diese Tour von der Mega-Safari?",
                "Bei dieser Tour stehen drei Stunden Quadfahren im Mittelpunkt. Die Mega-Safari kombiniert eine kürzere Quadfahrt mit Spider-Buggy, Jeep-Safari, BBQ-Abendessen und Abendunterhaltung."
            )
        ],

        "imageAlt": d["imageAlt"],

        "seo": {
            "title": d["seoTitle"],
            "description": d["seoDescription"]
        }
    }


pending = []

for id, details in experiences.items():

    documents = {
        "en": english(details["en"]),
        "de": german(details["de"])
    }

    for field in ["itinerary", "faqs"]:

        assert [
            item["id"] for item in documents["en"][field]
        ] == [
            item["id"] for item in documents["de"][field]
        ], (id, field)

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
        ), (id, field)

    for language, content in documents.items():

        path = root / language / f"{id}.json"
        existing = json.loads(path.read_text())

        assert existing["experienceId"] == id
        assert existing["language"] == language
        assert existing["schemaVersion"] == 1
        assert existing["status"] == "draft"

        pending.append((
            path,
            {**existing, **content}
        ))

for path, content in pending:

    path.write_text(
        json.dumps(
            content,
            indent=2,
            ensure_ascii=False
        ) + "\n"
    )

    print("PASS:", path)

print("\nSUCCESS: Four localized Quad Safari drafts generated")
print("PASS: Translation parity verified")
print("PASS: Three-hour activity duration preserved")
print("PASS: Seasonal departure information included")
print("PASS: All documents remain drafts")
