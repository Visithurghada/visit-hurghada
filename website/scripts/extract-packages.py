import json
import xml.etree.ElementTree as ET
import phpserialize
from pathlib import Path
from html import unescape

ns = {"wp": "http://wordpress.org/export/1.2/"}

source = next(Path("migration").glob("*.xml"))
root = ET.parse(source).getroot()

tours = json.loads(
    Path("src/data/tours.json").read_text()
)

tour_ids = {str(t["id"]) for t in tours}

packages = []

def decode(value):
    try:
        return phpserialize.loads(
            value.encode("utf-8"),
            decode_strings=True
        )
    except Exception:
        return value

for item in root.findall("./channel/item"):

    post_type = item.findtext("wp:post_type", "", ns)
    status = item.findtext("wp:status", "", ns)

    if post_type != "trip-packages":
        continue

    if status != "publish":
        continue

    metadata = {}

    for meta in item.findall("wp:postmeta", ns):
        key = meta.findtext("wp:meta_key", "", ns)
        value = meta.findtext("wp:meta_value", "", ns)
        metadata[key] = value

    tour_id = str(metadata.get("trip_ID", ""))

    if tour_id not in tour_ids:
        continue

    package = {
        "id": item.findtext("wp:post_id", "", ns),
        "tourId": tour_id,
        "title": unescape(item.findtext("title", "")),
        "categories": decode(
            metadata.get("package-categories", "")
        ),
        "groupPricing": decode(
            metadata.get("group-pricing", "")
        ),
        "dates": decode(
            metadata.get("package-dates", "")
        ),
        "weekDays": decode(
            metadata.get("enable_week_days", "")
        ),
        "timeSlots": decode(
            metadata.get("weekly_time_slots", "")
        ),
        "primaryCategoryId": metadata.get(
            "_primary_category_id", ""
        )
    }

    packages.append(package)

    print(tour_id, "|", package["title"])

output = Path("migration/booking-packages.json")

output.write_text(
    json.dumps(
        packages,
        ensure_ascii=False,
        indent=2,
        default=str
    ),
    encoding="utf-8"
)

print("=" * 60)
print("SUCCESS:", len(packages), "packages extracted")
print("Tours with packages:", len({p["tourId"] for p in packages}))
print("Saved to:", output)
