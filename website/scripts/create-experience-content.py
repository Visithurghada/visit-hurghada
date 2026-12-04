import json
from pathlib import Path

root = Path("src/data/experiences")

metadata = json.loads(
    (root / "metadata.json").read_text()
)["experiences"]

titles = {
    "3072": {
        "en": "Luxor Day Trip from Hurghada",
        "de": "Luxor Tagesausflug ab Hurghada"
    },
    "11464": {
        "en": "Private Hurghada City Tour",
        "de": "Private Stadtrundfahrt durch Hurghada"
    },
    "11535": {
        "en": "Private El Gouna City Tour",
        "de": "Private Stadtrundfahrt durch El Gouna"
    },
    "11636": {
        "en": "Private Cairo Tour from Hurghada",
        "de": "Privater Kairo-Ausflug ab Hurghada"
    },
    "11683": {
        "en": "Abu Dabbab Snorkeling Tour",
        "de": "Schnorchelausflug nach Abu Dabbab"
    },
    "11714": {
        "en": "Orange Bay Island Boat Trip",
        "de": "Bootsausflug nach Orange Bay"
    },
    "11728": {
        "en": "Paradise Island Boat Trip",
        "de": "Bootsausflug nach Paradise Island"
    },
    "11809": {
        "en": "Parasailing and Water Sports",
        "de": "Parasailing und Wassersport"
    },
    "11821": {
        "en": "Hurghada Mega Safari",
        "de": "Mega Safari in Hurghada"
    },
    "11851": {
        "en": "Sunrise Quad Safari",
        "de": "Quad-Safari zum Sonnenaufgang"
    },
    "11857": {
        "en": "Sunset Quad Safari",
        "de": "Quad-Safari zum Sonnenuntergang"
    },
    "11882": {
        "en": "Horse Riding and Swimming",
        "de": "Reiten und Schwimmen mit Pferden"
    },
    "11911": {
        "en": "Red Sea Diving Liveaboard",
        "de": "Tauchsafari im Roten Meer"
    },
    "11917": {
        "en": "Mini Egypt Park",
        "de": "Mini Egypt Park"
    },
    "12718": {
        "en": "Private Dolphin Speedboat Trip",
        "de": "Private Delfintour mit dem Speedboot"
    },
    "vh-000001": {
        "en": "Private Orange Bay Speedboat Tour",
        "de": "Private Speedboot-Tour nach Orange Bay"
    }
}

assert set(titles) == set(metadata)

created = 0
preserved = 0

for experience_id in metadata:
    for language in ["en", "de"]:

        directory = root / language
        directory.mkdir(parents=True, exist_ok=True)

        destination = directory / f"{experience_id}.json"

        if destination.exists():
            print("PRESERVED:", destination)
            preserved += 1
            continue

        content = {
            "schemaVersion": 1,
            "experienceId": experience_id,
            "language": language,
            "version": "1.0.0",
            "status": "draft",
            "title": titles[experience_id][language],
            "shortDescription": "",
            "overview": [],
            "highlights": [],
            "itinerary": [],
            "included": [],
            "excluded": [],
            "importantInformation": [],
            "whatToBring": [],
            "faqs": [],
            "imageAlt": "",
            "seo": {
                "title": "",
                "description": ""
            }
        }

        destination.write_text(
            json.dumps(
                content,
                indent=2,
                ensure_ascii=False
            ) + "\n"
        )

        created += 1
        print("CREATED:", destination)

print("\nCreated:", created)
print("Preserved:", preserved)
print("SUCCESS: Experience content templates ready.")
