import xml.etree.ElementTree as ET
import json
import html
import re
from pathlib import Path

ns = {"wp": "http://wordpress.org/export/1.2/"}

root = ET.parse(next(Path("migration").glob("*.xml"))).getroot()
items = root.findall("./channel/item")

attachments = {}
metadata = {}

for item in items:
    post_id = item.findtext("wp:post_id", "", ns)
    post_type = item.findtext("wp:post_type", "", ns)

    if post_type == "attachment":
        attachments[post_id] = item.findtext(
            "wp:attachment_url", "", ns
        )

    if post_type == "trip":
        metadata[post_id] = {
            m.findtext("wp:meta_key", "", ns):
            m.findtext("wp:meta_value", "", ns)
            for m in item.findall("wp:postmeta", ns)
        }

path = Path("src/data/tours.json")
tours = json.loads(path.read_text(encoding="utf-8"))

for tour in tours:
    meta = metadata.get(tour["id"], {})
    settings = meta.get("wp_travel_engine_setting", "")

    tour["title"] = html.unescape(tour["title"])

    tour["price"] = meta.get(
        "wp_travel_engine_setting_trip_price", ""
    )

    tour["actualPrice"] = meta.get(
        "wp_travel_engine_setting_trip_actual_price", ""
    )

    tour["duration"] = meta.get(
        "wp_travel_engine_setting_trip_duration", ""
    )

    unit = re.search(
        r's:18:"trip_duration_unit";s:\d+:"([^"]*)"',
        settings
    )

    tour["durationUnit"] = unit.group(1) if unit else ""

    tour["imageUrl"] = attachments.get(
        tour.get("thumbnailId", ""), ""
    )

path.write_text(
    json.dumps(tours, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

print(f"SUCCESS: {len(tours)} tours updated.")

for tour in tours:
    print("-" * 40)
    print(tour["title"])
    print("Price:", tour["price"] or "Missing")
    print("Actual price:", tour["actualPrice"] or "Missing")
    print("Duration:", tour["duration"], tour["durationUnit"])
    print("Image:", "Found" if tour["imageUrl"] else "Missing")
