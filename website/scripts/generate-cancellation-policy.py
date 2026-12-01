import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / "src/data"

checkout = json.loads(
    (DATA / "checkout-config.json").read_text()
)

business = json.loads(
    (DATA / "business-config.json").read_text()
)

manifest = json.loads(
    (DATA / "legal/manifest.json").read_text()
)

policy = checkout["cancellation"]
rescheduling = policy["rescheduling"]

registry = next(
    item for item in manifest["documents"]
    if item["id"] == "cancellation"
)

hours = policy["freeCancellationDeadlineHours"]
late = policy["lateCancellationFeePercent"]
no_show = policy["noShowFeePercent"]
refund_days = policy["refundProcessingDays"]
change_hours = rescheduling["freeBeforeHours"]

email = business["contact"]["email"]
phone = business["contact"]["telephoneDisplay"]

assert registry["status"] == "draft"
assert manifest["documentsApproved"] is False

assert policy["freeCancellationEnabled"] is True
assert policy["operatorCancellationFeePercent"] == 0
assert policy["pendingApprovalCancellationFeePercent"] == 0
assert policy["feeCalculationBasis"] == "total"
assert policy["refundProcessingDayType"] == "calendar"
assert policy["refundApproval"] == "manual"
assert policy["refundCurrencyPolicy"] == "original-booking-currency"
assert policy["noShowVerificationRequired"] is True
assert policy["unpaidFeePolicy"] == "manual-collection"
assert policy["unconfirmedDeparturePolicy"] == "manual-review"

assert rescheduling["enabled"] is True
assert rescheduling["higherPricePolicy"] == "charge"
assert rescheduling["lowerPricePolicy"] == "preserve"
assert rescheduling["approval"] == "manual"
assert rescheduling["subjectToAvailability"] is True
assert rescheduling["requireInventoryConfirmation"] is True
assert rescheduling["preserveOriginalBookingUntilApproval"] is True

def section(id, en_heading, de_heading, en, de, lang):
    return {
        "id": id,
        "heading": de_heading if lang == "de" else en_heading,
        "paragraphs": de if lang == "de" else en
    }

def make_document(lang):

    sections = [

        section(
            "scope",
            "Scope of this policy",
            "Geltungsbereich",
            [
                "This policy explains the standard cancellation, refund and rescheduling conditions for tourism experiences booked through Visit Hurghada.",
                "It supplements our Terms and Conditions. Mandatory statutory consumer rights remain unaffected."
            ],
            [
                "Diese Richtlinie erläutert die regulären Stornierungs-, Erstattungs- und Umbuchungsbedingungen für touristische Leistungen, die über Visit Hurghada gebucht werden.",
                "Sie ergänzt unsere Allgemeinen Geschäftsbedingungen. Zwingende gesetzliche Verbraucherrechte bleiben unberührt."
            ],
            lang
        ),

        section(
            "unconfirmed-requests",
            "Unconfirmed booking requests",
            "Unbestätigte Buchungsanfragen",
            [
                "An initial booking request does not create a binding reservation.",
                "Customers may withdraw an unconfirmed booking request without cancellation charges."
            ],
            [
                "Eine erste Buchungsanfrage begründet keine verbindliche Reservierung.",
                "Kunden können eine unbestätigte Buchungsanfrage ohne Stornierungsgebühren zurückziehen."
            ],
            lang
        ),

        section(
            "free-cancellation",
            "Free cancellation",
            "Kostenfreie Stornierung",
            [
                f"Confirmed reservations may be cancelled free of charge at least {hours} hours before the confirmed experience departure.",
                "Where payment has already been received, the refundable amount will be returned in accordance with this policy."
            ],
            [
                f"Bestätigte Buchungen können mindestens {hours} Stunden vor dem bestätigten Leistungsbeginn kostenfrei storniert werden.",
                "Bereits geleistete Zahlungen werden entsprechend dieser Richtlinie erstattet."
            ],
            lang
        ),

        section(
            "late-cancellation",
            "Late cancellation",
            "Kurzfristige Stornierung",
            [
                f"For customer cancellations received less than {hours} hours before departure, the standard cancellation fee is {late} percent of the confirmed booking total.",
                "Requests received after the confirmed departure time require individual review.",
                "Where legally required, avoided expenses, alternative use of reserved capacity and evidence of lower actual losses will be taken into account."
            ],
            [
                f"Bei einer Stornierung durch den Kunden weniger als {hours} Stunden vor Leistungsbeginn beträgt die reguläre Stornierungsgebühr {late} Prozent des bestätigten Gesamtbuchungspreises.",
                "Nach dem bestätigten Leistungsbeginn eingehende Stornierungsanfragen werden individuell geprüft.",
                "Soweit gesetzlich erforderlich, werden ersparte Aufwendungen, eine anderweitige Nutzung reservierter Kapazitäten und der Nachweis eines geringeren tatsächlichen Schadens berücksichtigt."
            ],
            lang
        ),

        section(
            "no-show",
            "No-show",
            "Nichterscheinen",
            [
                f"A verified no-show is subject to a standard fee of {no_show} percent of the confirmed booking total, subject to applicable law.",
                "Nonattendance must be verified before a no-show fee is applied.",
                "Circumstances attributable to the operator must be considered before determining whether a customer has failed to attend."
            ],
            [
                f"Bei nachgewiesenem Nichterscheinen beträgt die reguläre Gebühr {no_show} Prozent des bestätigten Gesamtbuchungspreises, vorbehaltlich des anwendbaren Rechts.",
                "Das Nichterscheinen muss überprüft werden, bevor eine entsprechende Gebühr erhoben wird.",
                "Dem Leistungserbringer zurechenbare Umstände müssen bei der Beurteilung des Nichterscheinens berücksichtigt werden."
            ],
            lang
        ),

        section(
            "fee-calculation",
            "Calculation of cancellation fees",
            "Berechnung der Stornierungsgebühren",
            [
                "Cancellation fees are calculated using the confirmed total booking price, including agreed transportation charges and selected extras after applicable discounts.",
                "Payments already received and previous refunds are taken into account when determining the remaining refundable amount or outstanding fee.",
                "For unpaid bookings, legally permissible outstanding cancellation fees may be recorded for individual collection."
            ],
            [
                "Stornierungsgebühren werden auf Grundlage des bestätigten Gesamtbuchungspreises einschließlich vereinbarter Transferkosten und ausgewählter Zusatzleistungen abzüglich anwendbarer Rabatte berechnet.",
                "Bereits geleistete Zahlungen und frühere Erstattungen werden bei der Ermittlung des verbleibenden Erstattungsbetrags oder der offenen Gebühr berücksichtigt.",
                "Bei unbezahlten Buchungen können rechtlich zulässige offene Stornierungsgebühren zur individuellen Einziehung erfasst werden."
            ],
            lang
        ),

        section(
            "operator-cancellation",
            "Cancellation by the operator",
            "Absage durch den Leistungserbringer",
            [
                "If the operator cancels an experience, the customer is entitled to a full refund of payments received for the cancelled reservation unless the customer voluntarily accepts an alternative arrangement.",
                "No customer cancellation fee applies when the operator cancels the experience.",
                "Mandatory statutory rights remain unaffected."
            ],
            [
                "Wird ein Erlebnis durch den Leistungserbringer abgesagt, hat der Kunde Anspruch auf vollständige Erstattung der für die abgesagte Buchung erhaltenen Zahlungen, sofern er nicht freiwillig einer alternativen Vereinbarung zustimmt.",
                "Bei einer Absage durch den Leistungserbringer fällt keine Stornierungsgebühr für den Kunden an.",
                "Zwingende gesetzliche Ansprüche bleiben unberührt."
            ],
            lang
        ),

        section(
            "weather-and-safety",
            "Weather and safety-related changes",
            "Wetter- und sicherheitsbedingte Änderungen",
            [
                "Reasonable itinerary adjustments may be necessary due to weather, sea conditions, safety requirements or official restrictions.",
                "Where a change materially affects the agreed experience, an appropriate alternative, price reduction or refund will be offered as required by the circumstances and applicable law."
            ],
            [
                "Aufgrund von Wetterbedingungen, Seegang, Sicherheitsanforderungen oder behördlichen Einschränkungen können angemessene Programmänderungen erforderlich werden.",
                "Beeinträchtigt eine Änderung die vereinbarte Leistung wesentlich, wird entsprechend den Umständen und dem anwendbaren Recht eine angemessene Alternative, Preisminderung oder Erstattung angeboten."
            ],
            lang
        ),

        section(
            "refund-processing",
            "Refund processing",
            "Abwicklung von Erstattungen",
            [
                f"Refunds are processed within {refund_days} calendar days after the refund entitlement arises, or sooner where required by applicable law.",
                "Refunds are calculated in the original booking currency and normally returned through the original payment method where possible.",
                "Refund requests are reviewed individually. Internal approval procedures do not restrict statutory refund rights or extend mandatory deadlines."
            ],
            [
                f"Erstattungen werden innerhalb von {refund_days} Kalendertagen nach Entstehung des Erstattungsanspruchs bearbeitet, sofern gesetzlich keine kürzere Frist vorgeschrieben ist.",
                "Erstattungen werden in der ursprünglichen Buchungswährung berechnet und nach Möglichkeit über die ursprünglich verwendete Zahlungsmethode abgewickelt.",
                "Erstattungsanfragen werden individuell geprüft. Interne Freigabeverfahren schränken gesetzliche Erstattungsansprüche nicht ein und verlängern keine zwingenden gesetzlichen Fristen."
            ],
            lang
        ),

        section(
            "rescheduling",
            "Rescheduling and date changes",
            "Umbuchungen und Terminänderungen",
            [
                f"Customers may request a date change without an amendment fee at least {change_hours} hours before the original confirmed departure.",
                "All changes remain subject to availability, capacity confirmation and manual approval.",
                f"Requests received less than {change_hours} hours before departure are reviewed individually.",
                "The original reservation remains unchanged until the proposed amendment has been accepted and explicitly confirmed."
            ],
            [
                f"Kunden können mindestens {change_hours} Stunden vor dem ursprünglich bestätigten Leistungsbeginn eine Terminänderung ohne Umbuchungsgebühr beantragen.",
                "Sämtliche Änderungen unterliegen der Verfügbarkeit, der Bestätigung ausreichender Kapazitäten und einer individuellen Freigabe.",
                f"Umbuchungsanfragen weniger als {change_hours} Stunden vor Leistungsbeginn werden individuell geprüft.",
                "Die ursprüngliche Buchung bleibt unverändert bestehen, bis die vorgeschlagene Änderung angenommen und ausdrücklich bestätigt wurde."
            ],
            lang
        ),

        section(
            "rescheduling-price",
            "Price differences when rescheduling",
            "Preisunterschiede bei Umbuchungen",
            [
                "If the replacement departure or experience is more expensive, the customer must accept and pay the applicable price difference.",
                "If the replacement is less expensive, the original booking price is maintained under the standard voluntary rescheduling policy, subject to mandatory legal rights.",
                "Any revised price will be communicated before the amendment is accepted."
            ],
            [
                "Ist der alternative Termin oder das alternative Erlebnis teurer, muss der Kunde die entsprechende Preisdifferenz akzeptieren und bezahlen.",
                "Ist die alternative Leistung günstiger, bleibt bei einer freiwilligen Umbuchung nach der regulären Umbuchungsregelung der ursprüngliche Buchungspreis bestehen. Zwingende gesetzliche Ansprüche bleiben unberührt.",
                "Ein geänderter Preis wird vor Annahme der Buchungsänderung mitgeteilt."
            ],
            lang
        ),

        section(
            "deadlines",
            "Cancellation deadlines and time zone",
            "Stornierungsfristen und Zeitzone",
            [
                "Cancellation deadlines are calculated using the confirmed experience departure in the Africa/Cairo time zone.",
                "Where the confirmed departure time is unavailable or unclear, the cancellation request requires individual review."
            ],
            [
                "Stornierungsfristen werden anhand des bestätigten Leistungsbeginns in der Zeitzone Africa/Cairo berechnet.",
                "Ist der bestätigte Leistungsbeginn nicht verfügbar oder unklar, wird die Stornierungsanfrage individuell geprüft."
            ],
            lang
        ),

        section(
            "request-cancellation",
            "How to request a cancellation or amendment",
            "Stornierung oder Buchungsänderung beantragen",
            [
                f"Customers may submit cancellation and amendment requests by email to {email}.",
                "Please include your booking reference, booking name and relevant experience date so that we can identify your reservation.",
                f"For assistance, contact our customer service team on {phone}.",
                "Customers should retain a copy of their request. Internal processing delays do not automatically change the time at which a valid cancellation notice was received."
            ],
            [
                f"Kunden können Stornierungs- und Änderungsanfragen per E-Mail an {email} richten.",
                "Bitte geben Sie Ihre Buchungsnummer, den Buchungsnamen und das betreffende Leistungsdatum an, damit wir Ihre Reservierung zuordnen können.",
                f"Bei Fragen erreichen Sie unseren Kundenservice unter {phone}.",
                "Kunden sollten eine Kopie ihrer Anfrage aufbewahren. Interne Bearbeitungsverzögerungen ändern nicht automatisch den Zeitpunkt des Eingangs einer wirksamen Stornierungserklärung."
            ],
            lang
        ),

        section(
            "consumer-rights",
            "Mandatory consumer rights",
            "Zwingende Verbraucherrechte",
            [
                "This policy does not exclude or restrict mandatory statutory cancellation, withdrawal, refund or compensation rights.",
                "Where mandatory legal provisions provide greater protection than the standard contractual conditions, those legal provisions take precedence."
            ],
            [
                "Diese Richtlinie schließt zwingende gesetzliche Stornierungs-, Widerrufs-, Erstattungs- oder Entschädigungsansprüche weder aus noch schränkt sie diese ein.",
                "Soweit zwingende gesetzliche Vorschriften einen weitergehenden Schutz als die regulären vertraglichen Bedingungen gewähren, haben diese gesetzlichen Vorschriften Vorrang."
            ],
            lang
        )
    ]

    return {
        "documentId": "cancellation",
        "language": lang,
        "version": registry["version"],
        "status": "draft",
        "effectiveDate": None,
        "sections": sections
    }

for lang in ("en", "de"):

    document = make_document(lang)

    path = DATA / "legal" / lang / "cancellation.json"

    path.parent.mkdir(parents=True, exist_ok=True)

    path.write_text(
        json.dumps(
            document,
            indent=2,
            ensure_ascii=False
        ) + "\n",
        encoding="utf-8"
    )

    print(f"CREATED: {path.relative_to(BASE)}")
    print(f"Sections: {len(document['sections'])}")

print("\nSUCCESS: Bilingual cancellation policies generated.")
