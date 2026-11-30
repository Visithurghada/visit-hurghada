import json
from pathlib import Path

data = json.loads(
    Path("migration/booking-packages.json").read_text()
)

packages = list(data.values()) if isinstance(data, dict) else data

def number(value):
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (ValueError, TypeError):
        return None

catalogue = {}

for package in packages:
    tour_id = str(package["tourId"])
    categories = package.get("categories", {})
    rates = []

    for cid, label in categories.get("labels", {}).items():
        regular = number(categories.get("prices", {}).get(cid))
        sale = number(categories.get("sale_prices", {}).get(cid))

        enabled = str(
            categories.get("enabled_sale", {}).get(cid, "")
        ).lower() in ["1", "true", "yes"]

        rates.append({
            "categoryId": cid,
            "label": label,
            "regularPrice": regular,
            "salePrice": sale,
            "saleEnabled": enabled,
            "effectivePrice": sale if enabled and sale is not None else regular,
            "pricingType": categories.get("pricing_types", {}).get(cid),
            "minimum": categories.get("min_paxes", {}).get(cid),
            "maximum": categories.get("max_paxes", {}).get(cid)
        })

    catalogue.setdefault(tour_id, []).append({
        "id": package["id"],
        "title": package["title"],
        "bookingType": "unclassified",
        "rates": rates,
        "groupPricing": package.get("groupPricing", {}),
        "weekDays": package.get("weekDays", {}),
        "dates": package.get("dates", {}),
        "timeSlots": package.get("timeSlots", {})
    })

Path("src/data/pricing.json").write_text(
    json.dumps(catalogue, indent=2, ensure_ascii=False)
)

print("SUCCESS: Pricing catalogue created")
print("Tours:", len(catalogue))
print("Packages:", sum(len(p) for p in catalogue.values()))
print("Saved to: src/data/pricing.json")
