# Catlink

Steuern Sie Ihre selbstreinigenden Catlink-Katzentoiletten, Futterautomaten und Trinkbrunnen mit Gladys Assistant. Die Integration nutzt die Catlink-Cloud, wie die Catlink-App: Eine Internetverbindung ist erforderlich.

## Unterstützte Geräte

| Gerät                                  | In Gladys                                                                                                                   |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Scooper SE / Pro (`SCOOPER`)           | Zustand, Reinigung (ein/aus), Modus, verbleibende Streu- und Deodorant-Tage, Reinigungen, Warnung, Temperatur, Feuchtigkeit |
| Scooper C1 (`LITTER_BOX_599`)          | Zustand, Reinigung (ein/aus), Modus, verbleibende Streu- und Deodorant-Tage, Reinigungen, Warnung                           |
| Open-X / C08 (`C08`)                   | Zustand, Reinigung (ein/aus), Modus, verbleibende Streu- und Deodorant-Tage, Reinigungen, Warnung                           |
| Scooper Pro Ultra (`VISUAL_PRO_ULTRA`) | nur lesend: verbleibende Streu- und Deodorant-Tage, Reinigungen, Warnung                                                    |
| Futterautomaten (`FEEDER`)             | Zustand, Schalter „Eine Portion ausgeben“, Warnung; Futter im Napf im Widget                                                |
| PurePro-Brunnen (`PUREPRO`)            | Zustand, Modus (Durchfluss, Eco, Smart), Wasserstand, Filterlebensdauer, Wassertemperatur, Warnung                          |

Andere Catlink-Geräte werden ignoriert (die Logs nennen ihren Typ): Eröffnen Sie ein Issue, um sie anzufragen.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Catlink** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Catlink erlaubt **nur eine Sitzung pro Konto**: Jede Anmeldung aus Gladys meldet die App ab und umgekehrt. Legen Sie ein zweites Catlink-Konto an, teilen Sie Ihre Geräte in der App mit ihm (Geräteeinstellungen → Teilen) und verwenden Sie dieses zweite Konto in Gladys.

Im Reiter **Konfiguration** der Integration:

- **Ländervorwahl**: nur Ziffern, zum Beispiel `49` für Deutschland, `43` für Österreich, `41` für die Schweiz.
- **Telefonnummer**: die Nummer des Catlink-Kontos, ohne Ländervorwahl (`15112345678` oder `015112345678`).
- **Passwort**: das Passwort des Catlink-Kontos. Es wird verschlüsselt gesendet und nie in die Logs geschrieben.
- **Serverregion**: auf **Automatisch** lassen, die Integration findet den Server Ihres Kontos.
- **Aktualisierungsintervall**: wie oft die Geräte gelesen werden, in Sekunden (standardmäßig 120, mindestens 60).

Speichern Sie und klicken Sie auf **Verbindung testen**: Die Meldung zeigt die Anzahl der gefundenen Geräte. Die Geräte erscheinen dann im Reiter **Erkennung**: Fügen Sie die gewünschten hinzu. Das Sitzungstoken bleibt im Volume der Integration gespeichert, ein Neustart meldet sich also nicht erneut an.

## Verwendung

Die Gerätefunktionen tragen in Gladys ihren englischen Namen.

- Der Schalter **Cleaning** (Reinigung) einer Katzentoilette startet (ein) oder pausiert (aus) einen Reinigungszyklus.
- Die Liste **Modus** ändert den Modus einer Katzentoilette (automatisch, manuell, Zeitplan…) oder eines Brunnens.
- Der Schalter **Dispense a portion** (eine Portion ausgeben) eines Futterautomaten gibt eine Portion aus und geht danach von selbst auf aus.
- Die Funktion **Alert** (Warnung) zeigt die aktuelle Warnung des Geräts (Abfallbehälter voll, Blockierung, Futtermangel…) oder `OK`.
- Das Verbindungsabzeichen jedes Geräts zeigt **Cloud**, oder **nicht erreichbar**, wenn das Gerät oder die Catlink-Cloud offline ist.

## Szenen und Dashboards

**Auslöser** (Szeneneditor → „Catlink“), jeder kann auf ein Gerät beschränkt werden:

- **Neue Catlink-Aktivität**: ein neuer Eintrag im Aktivitätsprotokoll eines Geräts (Katzenbesuch, Reinigung, Mahlzeit, Trinken…). Variablen: `event`, `time`, `details` (zum Beispiel Name und Gewicht der Katze).
- **Catlink-Warnung**: ein Gerät meldet eine neue Warnung. Variable: `message`.
- **Catlink-Gerät offline oder wieder online**: Filter auf „Offline“ oder „Wieder online“. Variable: `state` (`offline` oder `online`).

Was beim Start der Integration bereits vorhanden war, löst nichts aus.

**Aktionen**:

- **Katzentoilette reinigen**: startet oder pausiert die Reinigung. Ausgabe: `success`.
- **Futter ausgeben**: 1 bis 10 Portionen aus einem Futterautomaten. Ausgabe: `portions`.
- **Catlink-Geräte aktualisieren**: liest sofort alle Geräte, zum Beispiel vor einer Bedingung. Ausgaben: `device_count`, `alert_count`.

**Dashboard-Widget „Catlink-Geräte“**: ohne gewähltes Gerät eine Zeile pro Gerät (Zustand, Warnung, offline in Rot) und eine Schaltfläche zum Aktualisieren. Mit einem in den Widget-Einstellungen gewählten Gerät: seine Live-Werte (Streu- und Deodorant-Tage, Reinigungen, oder Wasserstand, Filter und Temperatur, oder Futter im Napf), sein Zustand, Modus, seine Warnung und Verbindung sowie die Schnellaktionen **Reinigen** / **Pause** oder **Füttern**.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-catlink/issues). Diese Integration ist nicht mit Catlink verbunden.
