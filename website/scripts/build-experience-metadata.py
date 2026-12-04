import json
from pathlib import Path

source = Path("src/data/tours.json")
destination = Path("src/data/experiences/metadata.json")

tours = json.loads(source.read_text())

definitions = {
    "3072": {
        "category": "culture",
        "destination": "luxor",
        "durationMinutes": 1080,
        "durationStatus": "confirmed",
        "pickupTime": "04:00",
        "estimatedReturn": {
            "from": "21:00",
            "to": "22:00"
        }
    },
    "11464": {
        "category": "city-tour",
        "destination": "hurghada",
        "durationMinutes": None,
        "durationStatus": "confirmed",
        "durationType": "flexible"
    },
    "11535": {
        "category": "city-tour",
        "destination": "el-gouna",
        "durationMinutes": None,
        "durationStatus": "confirmed",
        "durationType": "flexible"
    },
    "11636": {
        "category": "culture",
        "destination": "cairo",
        "durationMinutes": 1020,
        "durationStatus": "confirmed"
    },
    "11683": {
        "category": "snorkeling",
        "destination": "abu-dabbab",
        "durationMinutes": None,
        "durationStatus": "confirmed",
        "durationType": "flexible"
    },
    "11714": {
        "category": "island",
        "destination": "orange-bay",
        "durationMinutes": 480,
        "durationStatus": "confirmed",
        "durationScope": "total-experience"
    },
    "11728": {
        "category": "island",
        "destination": "paradise-island",
        "durationMinutes": 480,
        "durationStatus": "confirmed",
        "durationScope": "total-experience"
    },
    "11809": {
        "category": "water-sports",
        "destination": "hurghada",
        "durationMinutes": None,
        "durationStatus": "confirmed",
        "durationType": "flexible"
    },
    "11821": {
        "category": "desert-safari",
        "destination": "hurghada",
        "durationMinutes": 420,
        "durationStatus": "confirmed",
        "durationScope": "total-experience"
    },
    "11851": {
        "category": "desert-safari",
        "destination": "hurghada",
        "durationMinutes": None,
        "durationStatus": "confirmed",
        "durationType": "flexible",
        "activityDurationMinutes": 180
    },
    "11857": {
        "category": "desert-safari",
        "destination": "hurghada",
        "durationMinutes": None,
        "durationStatus": "confirmed",
        "durationType": "flexible",
        "activityDurationMinutes": 180
    },
    "11882": {
        "category": "horse-riding",
        "destination": "hurghada",
        "durationMinutes": 240,
        "durationStatus": "confirmed",
        "durationScope": "total-experience"
    },
    "11911": {
        "category": "diving-liveaboard",
        "destination": "red-sea",
        "durationMinutes": None,
        "durationOptionsNights": [3, 7],
        "durationStatus": "confirmed",
        "partner": "Sea Pirates Egypt",
        "partnerWebsite": "https://seapiratesegypt.com/",
        "inquiryOnly": True
    },
    "11917": {
        "category": "attraction",
        "destination": "makadi-bay",
        "durationMinutes": 240,
        "durationStatus": "confirmed",
        "durationScope": "total-experience",
        "activityDurationMinutes": 120,
        "entranceTicketIncluded": False
    },
    "12718": {
        "category": "wildlife",
        "destination": "hurghada",
        "durationMinutes": 240,
        "durationStatus": "confirmed",
        "durationScope": "on-water"
    }
}

native_source = Path("src/data/native-experiences.json")
native_catalog = json.loads(native_source.read_text())

assert native_catalog["schemaVersion"] == 1

native_experiences = native_catalog["experiences"]

assert isinstance(native_experiences, dict)

previous_metadata = {}

if destination.exists():
    previous_metadata = json.loads(
        destination.read_text()
    )["experiences"]

assert len(tours) == len(definitions)
assert len({str(t["id"]) for t in tours}) == len(tours)
assert {str(t["id"]) for t in tours} == set(definitions)

metadata = {}

for tour in tours:
    tour_id = str(tour["id"])

    entry = {
        "id": tour_id,
        "durationStatus": "imported",
        "durationOptionsNights": [],
        "image": tour.get("localImage"),
        "gallery": [],
        "imageStatus": (
            "available"
            if tour.get("localImage")
            else "missing"
        ),
        "inquiryOnly": False,
        "contentStatus": "draft",
        "publicationApproved": False,
        "supportedLanguages": ["en", "de"],
        **definitions[tour_id]
    }

    entry["origin"] = "wordpress"

    metadata[tour_id] = entry

for experience_id, definition in native_experiences.items():

    import re

    assert re.fullmatch(
        r"vh-(?!000000)[0-9]{6}",
        experience_id
    ), experience_id

    assert experience_id not in metadata
    assert isinstance(definition, dict)

    assert definition["category"]
    assert definition["destination"]

    entry = {
        "durationStatus": "unconfirmed",
        "durationMinutes": None,
        "durationOptionsNights": [],
        "image": None,
        "gallery": [],
        "imageStatus": "missing",
        "inquiryOnly": False,
        **definition,
        "id": experience_id,
        "origin": "native",
        "contentStatus": "draft",
        "publicationApproved": False,
        "supportedLanguages": ["en", "de"]
    }

    metadata[experience_id] = entry

for experience_id, entry in metadata.items():

    previous = previous_metadata.get(experience_id)

    if previous:
        for field in [
            "contentStatus",
            "publicationApproved"
        ]:
            if field in previous:
                entry[field] = previous[field]

        if previous.get("publicationApproved") is True:
            assert entry == previous, (
                "Published metadata requires manual review: "
                + experience_id
            )

result = {
    "schemaVersion": 1,
    "experiences": metadata
}

destination.parent.mkdir(parents=True, exist_ok=True)

destination.write_text(
    json.dumps(result, indent=2, ensure_ascii=False) + "\n"
)

print("===== EXPERIENCE METADATA =====")

for tour_id, entry in metadata.items():
    print(
        tour_id,
        "|", entry["category"],
        "|", entry["destination"],
        "|", entry["durationMinutes"],
        "|", entry["durationStatus"]
    )

print("\nTotal experiences:", len(metadata))
print("SUCCESS: Experience metadata generated.")
