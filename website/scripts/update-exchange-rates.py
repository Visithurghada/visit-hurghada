import os
import json
import math
import urllib.request
from pathlib import Path
from datetime import datetime, timezone

key = os.environ.get("ALLRATESTODAY_API_KEY")

if not key:
    raise SystemExit("ERROR: API key is missing")

url = "https://allratestoday.com/api/v1/central-bank/cbe/latest"

request = urllib.request.Request(
    url,
    headers={
        "Authorization": f"Bearer {key}",
        "Accept": "application/json"
    }
)

with urllib.request.urlopen(request, timeout=30) as response:
    data = json.load(response)

if data.get("bank") != "cbe":
    raise SystemExit("ERROR: Unexpected rate source")

if data.get("stale") is not False:
    raise SystemExit("ERROR: Rates are stale or unverified")

rate_date = data["rate_date"]
rates = {}

for item in data["rates"]:
    if item["quote"] == "EGP":
        value = float(item["value"])
        if not math.isfinite(value) or value <= 0:
            raise SystemExit("ERROR: Invalid exchange rate")
        rates.setdefault(item["base"], {})[
            item["type"]
        ] = value

def midpoint(code):
    if code == "EGP":
        return 1.0
    return (rates[code]["buy"] + rates[code]["sell"]) / 2

path = Path("src/data/platform-settings.json")
settings = json.loads(path.read_text())
currency = settings["currency"]
base = currency["base"]

for item in currency["supported"]:
    code = item["code"]

    if not item["enabled"]:
        continue

    rate = midpoint(base) / midpoint(code)
    item["exchangeRate"] = round(rate, 8)

    print(f"{base} -> {code}: {rate:.8f}")

currency["lastUpdated"] = datetime.now(timezone.utc).isoformat()
currency["rateDate"] = rate_date
currency["rateSource"] = "Central Bank of Egypt"
currency["rateProvider"] = "AllRatesToday"
currency["rateMethod"] = "midpoint"

temporary = path.with_suffix(".tmp")
temporary.write_text(
    json.dumps(settings, indent=2, ensure_ascii=False) + "\n"
)
temporary.replace(path)

print("\nSUCCESS: Exchange rates updated")
print("Source: Central Bank of Egypt")
print("Rate date:", rate_date)
