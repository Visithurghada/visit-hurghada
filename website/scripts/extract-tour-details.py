import json
import xml.etree.ElementTree as ET
import phpserialize
from pathlib import Path

ns = {"wp": "http://wordpress.org/export/1.2/"}

source = next(Path("migration").glob("*.xml"))
root = ET.parse(source).getroot()

tours = json.loads(
    Path("src/data/tours.json").read_text()
)

tour_ids = {str(t["id"]) for t in tours}

details = {}

for item in root.findall("./channel/item"):
    post_id = item.findtext("wp:post_id", "", ns)

    if post_id not in tour_ids:
        continue

    title = item.findtext("title", "")
    settings = {}
    metadata = {}

    for meta in item.findall("wp:postmeta", ns):
        key = meta.findtext("wp:meta_key", "", ns)
        value = meta.findtext("wp:meta_value", "", ns)

        if key == "wp_travel_engine_setting":
            try:
                settings = phpserialize.loads(
                    value.encode("utf-8"),
                    decode_strings=True
                )
            except Exception as e:
                print("DECODE ERROR:", title, e)

        elif key in [
            "wpte_gallery_id",
            "packages_ids",
            "primary_package",
            "wp_travel_engine_setting_trip_price",
            "wp_travel_engine_setting_trip_actual_price",
            "wp_travel_engine_setting_trip_duration"
        ]:
            metadata[key] = value

    details[post_id] = {
        "title": title,
        "settings": settings,
        "metadata": metadata
    }

    print("EXTRACTED:", post_id, title)

output = Path("migration/tour-details.json")

output.write_text(
    json.dumps(
        details,
        ensure_ascii=False,
        indent=2,
        default=str
    ),
    encoding="utf-8"
)

print("=" * 50)
print("SUCCESS:", len(details), "tour records extracted")
print("Saved to:", output)
print("=" * 50)
