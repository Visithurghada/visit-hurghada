import xml.etree.ElementTree as ET
import json
from pathlib import Path

file = next(Path("migration").glob("*.xml"))

root = ET.parse(file).getroot()

ns = {
    "wp": "http://wordpress.org/export/1.2/",
    "content": "http://purl.org/rss/1.0/modules/content/"
}

tours = []

for item in root.findall("./channel/item"):
    if item.findtext("wp:post_type", "", ns) != "trip":
        continue

    if item.findtext("wp:status", "", ns) != "publish":
        continue

    meta = {
        m.findtext("wp:meta_key", "", ns):
        m.findtext("wp:meta_value", "", ns)
        for m in item.findall("wp:postmeta", ns)
    }

    tours.append({
        "id": item.findtext("wp:post_id", "", ns),
        "title": item.findtext("title", ""),
        "slug": item.findtext("wp:post_name", "", ns),
        "originalUrl": item.findtext("link", ""),
        "description": item.findtext("content:encoded", "", ns),
        "thumbnailId": meta.get("_thumbnail_id", ""),
        "categories": [
            {
                "name": c.text or "",
                "type": c.get("domain", ""),
                "slug": c.get("nicename", "")
            }
            for c in item.findall("category")
        ]
    })

if not tours:
    raise SystemExit("ERROR: No published tours found.")

Path("src/data/tours.json").write_text(
    json.dumps(tours, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

print(f"SUCCESS: {len(tours)} tours imported.")

for tour in tours:
    print("-", tour["title"])
