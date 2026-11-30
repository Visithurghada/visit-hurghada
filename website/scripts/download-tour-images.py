import json
import urllib.request
from urllib.parse import urlparse
from pathlib import Path

path = Path("src/data/tours.json")
tours = json.loads(path.read_text(encoding="utf-8"))

folder = Path("public/images/tours")
folder.mkdir(parents=True, exist_ok=True)

success = 0

for tour in tours:
    url = tour.get("imageUrl", "")

    if not url:
        print("MISSING:", tour["title"])
        continue

    try:
        extension = Path(urlparse(url).path).suffix.lower()

        if extension not in [".jpg", ".jpeg", ".png", ".webp", ".avif"]:
            raise ValueError("Unsupported image extension")

        filename = tour["id"] + extension
        destination = folder / filename

        request = urllib.request.Request(
            url,
            headers={"User-Agent": "Mozilla/5.0"}
        )

        with urllib.request.urlopen(request, timeout=30) as response:
            if not response.headers.get_content_type().startswith("image/"):
                raise ValueError("Response is not an image")

            data = response.read()

        destination.write_bytes(data)
        tour["localImage"] = "/images/tours/" + filename

        success += 1
        print("OK:", tour["title"])

    except Exception as error:
        print("FAILED:", tour["title"], error)

path.write_text(
    json.dumps(tours, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

print(f"\nSUCCESS: {success}/{len(tours)} images downloaded.")
