import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / "src/data"

privacy = json.loads(
    (DATA / "privacy-config.json").read_text()
)

storage = json.loads(
    (DATA / "storage-config.json").read_text()
)

business = json.loads(
    (DATA / "business-config.json").read_text()
)

manifest = json.loads(
    (DATA / "legal/manifest.json").read_text()
)

registry = next(
    item for item in manifest["documents"]
    if item["id"] == "cookies"
)

months = privacy["consent"]["validityMonths"]
email = business["contact"]["email"]
consent_key = storage["consentStorageKey"]

assert registry["status"] == "draft"
assert manifest["documentsApproved"] is False
assert privacy["consent"]["nonEssentialDefault"] is False
assert privacy["tracking"]["analytics"]["enabled"] is False
assert storage["publicationApproved"] is False

currency_storage = next(
    item for item in storage["items"]
    if item["key"] == "vh-currency"
)

consent_storage = next(
    item for item in storage["items"]
    if item["key"] == consent_key
)

assert currency_storage["consentEnforced"] is True
assert currency_storage["retention"]["expiryImplemented"] is True
assert currency_storage["retention"]["maximumMonths"] == months
assert currency_storage["retention"]["boundedByConsentExpiry"] is True
assert consent_storage["status"] == "implemented"
assert consent_storage["productionEnabled"] is False
assert privacy["consent"]["enabled"] is False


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
            "About this cookie policy",
            "Über diese Cookie-Richtlinie",
            [
                "This cookie policy explains how Visit Hurghada uses cookies, browser storage and comparable technologies.",
                "It supplements our Privacy Policy and describes the purposes, categories and retention of these technologies.",
                "This draft distinguishes currently implemented functionality from planned integrations."
            ],
            [
                "Diese Cookie-Richtlinie erläutert, wie Visit Hurghada Cookies, Browserspeicher und vergleichbare Technologien verwendet.",
                "Sie ergänzt unsere Datenschutzerklärung und beschreibt die Zwecke, Kategorien und Speicherdauer dieser Technologien.",
                "Dieser Entwurf unterscheidet zwischen bereits implementierten Funktionen und geplanten Integrationen."
            ],
            lang
        ),

        section(
            "storage-technologies",
            "Cookies and browser storage",
            "Cookies und Browserspeicher",
            [
                "Cookies are small data records that may be stored on a user's device.",
                "Browser storage technologies, including localStorage and sessionStorage, can also store information on a user's device.",
                "These technologies may be used for essential website functionality, user preferences and optional external services."
            ],
            [
                "Cookies sind kleine Datensätze, die auf dem Endgerät eines Nutzers gespeichert werden können.",
                "Auch Browserspeichertechnologien wie localStorage und sessionStorage können Informationen auf dem Endgerät eines Nutzers speichern.",
                "Diese Technologien können für notwendige Website-Funktionen, Nutzereinstellungen und optionale externe Dienste eingesetzt werden."
            ],
            lang
        ),

        section(
            "necessary",
            "Strictly necessary technologies",
            "Unbedingt erforderliche Technologien",
            [
                "Strictly necessary technologies support functionality explicitly requested by the user or other essential website operations.",
                "These technologies do not require optional consent where the applicable statutory exemption applies.",
                "Rejecting optional categories must not prevent customers from using essential booking functionality."
            ],
            [
                "Unbedingt erforderliche Technologien unterstützen ausdrücklich vom Nutzer angeforderte Funktionen oder andere notwendige Website-Funktionen.",
                "Diese Technologien erfordern keine optionale Einwilligung, soweit die maßgebliche gesetzliche Ausnahme anwendbar ist.",
                "Die Ablehnung optionaler Kategorien darf Kunden nicht an der Nutzung notwendiger Buchungsfunktionen hindern."
            ],
            lang
        ),

        section(
            "preferences",
            "Preference technologies",
            "Präferenztechnologien",
            [
                "Preference technologies may remember optional settings across website visits.",
                "Visit Hurghada has implemented consent-controlled localStorage for remembering the selected currency.",
                "Persistent currency preferences may only be stored and restored when valid preference consent exists.",
                "Customers can select a currency for immediate use without consenting to persistent optional storage."
            ],
            [
                "Präferenztechnologien können optionale Einstellungen über einzelne Websitebesuche hinaus speichern.",
                "Visit Hurghada hat eine einwilligungsabhängige Speicherung der ausgewählten Währung mittels localStorage implementiert.",
                "Dauerhafte Währungseinstellungen dürfen nur bei gültiger Präferenzeinwilligung gespeichert und wiederhergestellt werden.",
                "Kunden können eine Währung zur unmittelbaren Nutzung auswählen, ohne einer dauerhaften optionalen Speicherung zuzustimmen."
            ],
            lang
        ),

        section(
            "marketing",
            "Marketing technologies",
            "Marketingtechnologien",
            [
                "Meta Pixel and Google Ads conversion tracking are planned for measuring advertising performance.",
                "These services are currently disabled and must not be activated before the applicable marketing consent has been granted.",
                "Advanced matching, enhanced conversions, customer-list uploads and server-side advertising tracking are excluded from the approved implementation.",
                "Provider-specific storage keys, purposes and retention periods must be verified before activation."
            ],
            [
                "Meta Pixel und Google Ads Conversion-Tracking sind zur Messung der Werbewirkung vorgesehen.",
                "Diese Dienste sind derzeit deaktiviert und dürfen erst nach Erteilung der entsprechenden Marketingeinwilligung aktiviert werden.",
                "Erweiterter Datenabgleich, erweiterte Conversions, Uploads von Kundenlisten und serverseitiges Werbetracking sind von der freigegebenen Implementierung ausgeschlossen.",
                "Anbieterspezifische Speicherschlüssel, Verarbeitungszwecke und Speicherfristen müssen vor Aktivierung überprüft werden."
            ],
            lang
        ),

        section(
            "external-media",
            "External media",
            "Externe Medien",
            [
                "Google Maps is planned for displaying geographical information and relevant locations.",
                "Embedded external content must remain inactive until the applicable external media consent has been granted.",
                "External providers may process connection information and use their own storage technologies when their services are activated."
            ],
            [
                "Google Maps ist zur Darstellung geografischer Informationen und relevanter Standorte vorgesehen.",
                "Eingebettete externe Inhalte bleiben deaktiviert, bis die entsprechende Einwilligung für externe Medien erteilt wurde.",
                "Externe Anbieter können bei Aktivierung ihrer Dienste Verbindungsinformationen verarbeiten und eigene Speichertechnologien einsetzen."
            ],
            lang
        ),

        section(
            "analytics",
            "Website analytics",
            "Website-Analyse",
            [
                "Visit Hurghada does not currently include Google Analytics or another dedicated website analytics service in its approved platform configuration.",
                "Any future analytics integration would require a separate assessment and an update to the applicable privacy documentation."
            ],
            [
                "Die freigegebene Plattformkonfiguration von Visit Hurghada enthält derzeit weder Google Analytics noch einen anderen eigenständigen Website-Analysedienst.",
                "Eine zukünftige Integration von Analysediensten würde eine gesonderte Prüfung und Aktualisierung der maßgeblichen Datenschutzinformationen erfordern."
            ],
            lang
        ),

        section(
            "storage-inventory",
            "Browser storage inventory",
            "Verzeichnis der Browserspeicher",
            [
                "vh-checkout-selection: sessionStorage used to transfer the selected experience, departure, participant numbers and currency to checkout. Intended retention is the browser session.",
                "vh-checkout-language-transfer: temporary sessionStorage used to preserve checkout details during a user-initiated language change. It may contain customer contact details, country, special requests, pickup information, booking selection identity, payment-method preference and language-transition information.",
                "The transfer is valid for a maximum of 60 seconds and is intended for single-use restoration. Removal is attempted after consumption, expiry or cancellation. Browser suspension or storage errors may delay actual removal. Expired data cannot be restored. The transfer mechanism does not transmit the data to a server and does not include payment credentials, legal acceptance records or calculated quotation amounts. It is not used for advertising or analytics.",
                "vh-currency: consent-controlled localStorage containing the selected currency, creation date and expiration date.",
                f"Persistent currency preferences have a maximum validity of {months} months and cannot remain valid beyond the applicable consent expiry. Invalid or expired preferences are rejected when checked.",
                f"{consent_key}: implemented localStorage record used to remember consent decisions with a maximum validity of {months} months. Production activation remains pending.",
                "The inventory must be verified through runtime testing before production publication."
            ],
            [
                "vh-checkout-selection: sessionStorage zur Übertragung des ausgewählten Erlebnisses, Abfahrtstermins, der Teilnehmeranzahl und Währung in den Buchungsprozess. Die vorgesehene Speicherdauer entspricht der Browsersitzung.",
                "vh-checkout-language-transfer: vorübergehender sessionStorage-Eintrag zur Erhaltung der Buchungsangaben bei einem vom Nutzer ausgelösten Sprachwechsel. Er kann Kontaktdaten, Land, besondere Wünsche, Abholinformationen, die Identifikation der Buchungsauswahl, die bevorzugte Zahlungsmethode und Informationen zum Sprachwechsel enthalten.",
                "Die Übertragung ist höchstens 60 Sekunden gültig und zur einmaligen Wiederherstellung vorgesehen. Die Entfernung wird nach Verwendung, Ablauf oder Abbruch versucht. Eine Unterbrechung der Browserausführung oder Speicherfehler können die tatsächliche Entfernung verzögern. Abgelaufene Daten können nicht wiederhergestellt werden. Der Übertragungsmechanismus übermittelt die Daten nicht an einen Server und enthält weder Zahlungszugangsdaten noch Angaben zur Zustimmung zu rechtlichen Bedingungen oder berechnete Angebotsbeträge. Eine Nutzung für Werbung oder Analysezwecke erfolgt nicht.",
                "vh-currency: einwilligungsabhängiger localStorage-Eintrag mit ausgewählter Währung, Erstellungsdatum und Ablaufdatum.",
                f"Dauerhafte Währungseinstellungen sind höchstens {months} Monate und nicht über den Ablauf der maßgeblichen Einwilligung hinaus gültig. Ungültige oder abgelaufene Einstellungen werden bei der Prüfung zurückgewiesen.",
                f"{consent_key}: implementierter localStorage-Eintrag zur Speicherung von Einwilligungsentscheidungen mit einer Gültigkeit von höchstens {months} Monaten. Die Aktivierung im Produktivbetrieb steht noch aus.",
                "Das Verzeichnis muss vor der Veröffentlichung im Produktivbetrieb durch Laufzeittests überprüft werden."
            ],
            lang
        ),

        section(
            "legal-bases",
            "Legal bases",
            "Rechtsgrundlagen",
            [
                "Storage of information on a user's device and access to stored information are subject to applicable electronic privacy and device-storage requirements.",
                "Where applicable, strictly necessary storage may qualify for a statutory exemption from consent requirements.",
                "Optional storage and tracking technologies will require consent under the approved implementation.",
                "Where personal data is processed, an appropriate additional legal basis under applicable data protection legislation is required."
            ],
            [
                "Die Speicherung von Informationen auf Endgeräten und der Zugriff auf gespeicherte Informationen unterliegen den anwendbaren Vorschriften zum Endgeräteschutz und zur elektronischen Privatsphäre.",
                "Soweit anwendbar, kann für unbedingt erforderliche Speichertechnologien eine gesetzliche Ausnahme von der Einwilligungspflicht bestehen.",
                "Optionale Speicher- und Trackingtechnologien erfordern nach der freigegebenen Implementierung eine Einwilligung.",
                "Bei der Verarbeitung personenbezogener Daten ist zusätzlich eine geeignete Rechtsgrundlage nach den anwendbaren Datenschutzvorschriften erforderlich."
            ],
            lang
        ),

        section(
            "consent-management",
            "Managing your consent",
            "Verwaltung Ihrer Einwilligung",
            [
                "The implemented consent manager supports acceptance, rejection and individual selection of optional categories. Production activation remains pending.",
                "Optional categories will be disabled by default.",
                "Acceptance and rejection options will be presented with comparable prominence.",
                "Consent will not be a condition of accessing essential website and booking functionality."
            ],
            [
                "Die implementierte Einwilligungsverwaltung unterstützt die Annahme, Ablehnung und individuelle Auswahl optionaler Kategorien. Die Aktivierung im Produktivbetrieb steht noch aus.",
                "Optionale Kategorien sind standardmäßig deaktiviert.",
                "Die Möglichkeiten zur Annahme und Ablehnung werden vergleichbar hervorgehoben dargestellt.",
                "Eine Einwilligung ist keine Voraussetzung für den Zugang zu notwendigen Website- und Buchungsfunktionen."
            ],
            lang
        ),

        section(
            "consent-duration",
            "Consent validity and renewal",
            "Gültigkeit und Erneuerung der Einwilligung",
            [
                f"Consent preferences are intended to remain valid for a maximum of {months} months.",
                "Consent may need to be renewed earlier when relevant processing purposes, providers or consent conditions change.",
                "Expired consent must not be used to authorize optional technologies.",
                "Consent records may be retained separately where necessary to demonstrate compliance with applicable legal requirements."
            ],
            [
                f"Einwilligungseinstellungen sollen höchstens {months} Monate gültig bleiben.",
                "Bei relevanten Änderungen der Verarbeitungszwecke, Anbieter oder Einwilligungsbedingungen kann eine frühere Erneuerung erforderlich sein.",
                "Abgelaufene Einwilligungen dürfen nicht zur Freigabe optionaler Technologien verwendet werden.",
                "Einwilligungsnachweise können gesondert gespeichert werden, soweit dies zum Nachweis der Einhaltung anwendbarer gesetzlicher Anforderungen erforderlich ist."
            ],
            lang
        ),

        section(
            "withdrawal",
            "Changing or withdrawing consent",
            "Änderung oder Widerruf der Einwilligung",
            [
                "The implemented cookie settings allow users to change or withdraw consent once the consent manager is activated.",
                "Withdrawal must be as easy as granting consent.",
                "After withdrawal, the affected optional processing must cease and relevant first-party optional storage must be removed where appropriate.",
                "Withdrawal does not affect the lawfulness of processing carried out before withdrawal.",
                "Information previously transferred to external providers may be subject to their own retention and deletion procedures."
            ],
            [
                "Nach Aktivierung der Einwilligungsverwaltung können Nutzer ihre Einwilligung über die implementierten Cookie-Einstellungen ändern oder widerrufen.",
                "Der Widerruf muss ebenso einfach sein wie die Erteilung der Einwilligung.",
                "Nach einem Widerruf muss die betroffene optionale Verarbeitung beendet und der entsprechende optionale Erstanbieterspeicher gegebenenfalls entfernt werden.",
                "Der Widerruf berührt nicht die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung.",
                "Bereits an externe Anbieter übermittelte Informationen können deren eigenen Speicher- und Löschverfahren unterliegen."
            ],
            lang
        ),

        section(
            "browser-controls",
            "Browser settings",
            "Browsereinstellungen",
            [
                "Users may also manage or delete cookies and browser storage through their browser settings.",
                "Deleting essential browser storage may interrupt an active checkout session.",
                "Deleting consent preferences may require users to make a new consent selection."
            ],
            [
                "Nutzer können Cookies und Browserspeicher auch über ihre Browsereinstellungen verwalten oder löschen.",
                "Das Löschen notwendiger Browserspeicher kann einen laufenden Buchungsvorgang unterbrechen.",
                "Das Löschen von Einwilligungseinstellungen kann eine erneute Auswahl der Einwilligungspräferenzen erforderlich machen."
            ],
            lang
        ),

        section(
            "contact-and-updates",
            "Contact and policy updates",
            "Kontakt und Aktualisierungen",
            [
                f"Questions concerning cookies, browser storage and privacy may be directed to {email}.",
                "This policy will be updated when relevant storage technologies, service providers or processing purposes change.",
                "Additional information about personal data processing and privacy rights is provided in our Privacy Policy."
            ],
            [
                f"Fragen zu Cookies, Browserspeichern und Datenschutz können an {email} gerichtet werden.",
                "Diese Richtlinie wird bei relevanten Änderungen der Speichertechnologien, Dienstleister oder Verarbeitungszwecke aktualisiert.",
                "Weitere Informationen zur Verarbeitung personenbezogener Daten und zu Datenschutzrechten enthält unsere Datenschutzerklärung."
            ],
            lang
        )
    ]

    return {
        "documentId": "cookies",
        "language": lang,
        "version": registry["version"],
        "status": "draft",
        "effectiveDate": None,
        "sections": sections
    }

for lang in ("en", "de"):

    document = make_document(lang)

    path = DATA / "legal" / lang / "cookies.json"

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

print("\nSUCCESS: Bilingual cookie policies generated.")
