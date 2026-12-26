# Heizungsdashboard für Buderus Logatherm WLW186i

Karte für Home Assistant: animiertes Anlagenschema, Verlauf je Komponente, Energie und Effizienz.
Ausgelegt für WLW186i-12 TP70 mit Außengerät WLW-5 MB AR, einen Fußboden-Heizkreis, Warmwasserspeicher und Zirkulation.

Die Daten kommen lokal vom Buderus MX400 über die Integration [ha_bosch_k40rf](https://github.com/smoki3/ha_bosch_k40rf).
Die Karte findet deren Entitäten selbst, auch wenn du sie umbenannt hast. Weitere HACS-Karten sind nicht nötig.

## Installation über HACS (empfohlen)

1. In Home Assistant **HACS** öffnen, oben rechts **⋮ → Benutzerdefinierte Repositories**.
2. Die GitHub-Adresse dieses Repositories eintragen, Typ **Dashboard** wählen und hinzufügen.
3. „Buderus Heizung Card“ in HACS öffnen und **Herunterladen** wählen. HACS trägt die Ressource selbst ein.
4. Browser neu laden, dann die Karte wie unten beschrieben einfügen.

Neue Versionen zeigt HACS als Update an.

## Installation von Hand

1. `dist/buderus-heizung-card.js` nach `/config/www/` kopieren. Gab es den Ordner `www` vorher nicht, Home Assistant neu starten.
2. **Einstellungen → Dashboards → ⋮ → Ressourcen → Ressource hinzufügen**
   - URL: `/local/buderus-heizung-card.js?v=1`
   - Typ: JavaScript-Modul

   Fehlt der Menüpunkt, im Benutzerprofil den erweiterten Modus einschalten.

Nach einem Update der Datei die Zahl hinter `?v=` erhöhen.
Nur einen der beiden Wege nutzen, sonst wird die Karte doppelt geladen.

## Karte einfügen

Ein Dashboard anlegen, eine Ansicht vom Typ **Panel (eine Karte)** hinzufügen und als manuelle Karte eintragen:

```yaml
type: custom:buderus-heizung-card
```

Erscheint die Karte nicht, den Browser neu laden. In der HA-App: App-Einstellungen → Frontend-Cache zurücksetzen.

## Optionen

Alle Angaben sind freiwillig, gezeigt sind die Standardwerte.

```yaml
type: custom:buderus-heizung-card
title: Heizung
indoor_name: WLW186i-12 TP70
outdoor_name: WLW-5 MB AR
hc: hc1              # Heizkreis
dhw: dhw1            # Warmwasserkreis
pressure_min: 1.0    # Warnung unterhalb, in bar
pressure_max: 2.5    # Warnung oberhalb, in bar
entities: {}         # Zuordnung von Hand, z. B. circPump: switch.zirkulation
```

Ohne Raumfühler am MX400 zeigt das Schema den Raum-Sollwert. Ein anderer Temperatursensor lässt sich so einbinden:

```yaml
type: custom:buderus-heizung-card
entities:
  room: sensor.wohnzimmer_temperatur      # deine Entität
  humidity: sensor.wohnzimmer_feuchte     # optional
```

Die Druckgrenzen sind allgemeine Richtwerte. Bitte an den Solldruck deiner Anlage anpassen.

Welche Werte der MX400 nicht liefert, steht unten im Reiter **Alle Werte**, jeweils mit dem Namen für `entities`.

## So werden die Werte berechnet

| Wert | Berechnung |
| --- | --- |
| Wärmeleistung | Wert „Verdichter Leistung“ der Wärmepumpe (kW). Fehlt er: Durchfluss (l/h) × (Vorlauf − Rücklauf) × 1,163 |
| Effizienz jetzt | Wärmeleistung ÷ Leistung des Verdichters, ohne Zuheizer. Fehlen Messwerte: Mittel der letzten 3 Stunden aus den Zählern |
| Arbeitszahl (Tag bis Historisch) | erzeugte Wärme ÷ Strom (Verdichter und Zuheizer) aus den Zählern der Wärmepumpe |
| Effizienz seit Inbetriebnahme | dieselbe Rechnung mit den Gesamtzählerständen |

- Die Wärmepumpe ermittelt ihre Energiewerte selbst. Sie ersetzen keinen geeichten Strom- oder Wärmezähler.
- Tages- bis Jahreswerte gibt es erst ab dem Zeitpunkt, seit dem Home Assistant die Sensoren aufzeichnet.
- Zustände wie Pumpe an/aus sind so lange abrufbar, wie der Recorder sie aufbewahrt (Standard: 10 Tage). Messwerte mit Langzeitstatistik reichen weiter zurück.
- Die Ventilstellung kommt vom Signal „Dhw Ventil“. Fehlt es, wird sie daraus abgeleitet, ob gerade Warmwasser bereitet wird.
- „Primärpumpe Durchfluss“ steht bei manchen Anlagen dauerhaft auf 0. Die Karte rechnet dann im Heizbetrieb mit dem Durchfluss des Heizkreises.
- Das Schema ist vereinfacht und kein Hydraulikplan.

## Einstellungen ändern

Die Karte zeigt Sollwerte nur an. Die lokale Schnittstelle des MX400 ist laut
[Bosch-Spezifikation](https://github.com/bosch-home-comfort/api-docs) (Stand v16.00.01) nur lesend.

## Demo ohne Home Assistant

Im Projektordner starten und <http://localhost:8765/demo/> öffnen. Die Werte dort sind simuliert.

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```
