# Sattelfest · Rechenfakten für Klasse 5–7

Ein Trainingsprogramm, mit dem Schülerinnen und Schüler der Klassen 5–7 ihre Lücken bei den Grundaufgaben (1+1, 1−1, 1·1, 1:1) schließen: täglich 10 Minuten, kleine Faktensätze, 1-Minuten-Sprints mit Selbstauswertung, Reparatur der Fehler und verteilte Wiederholung. Grundlage sind Facts on Fire (Brian Poncy), Engelmanns Direkte Instruktion, die Atomisierung nach Kris Boulton und Forschung zu gemischtem und verteiltem Üben.

## Inhalt

| Ordner | Was | Wie benutzen |
|---|---|---|
| [`app/`](app/) | Lehrer- und Schüler-App mit Supabase: Schülerkonten mit PIN, Zugangskarten mit QR-Code, Sprints am Handy mit eigener Zifferntastatur, Papierwerte, Faktenanalyse | Über GitHub Pages (Zugangsdaten als Secrets) oder selbst gehostet, Anleitung in [`app/README.md`](app/README.md) |
| [`material/`](material/) | Generator für das Druckmaterial: Eingangstest (Form A/B, Interview, Klassenauswertung), 14 Satzblätter mit Einführungsskripten, 56 Sprintblätter mit Lösungen, Kurvenblatt, Reparaturliste. Dazu die Aufbaumodule mit festen Aufgaben (R, T3–T6, B1–B3, Q): 15 Satzblätter und 60 Sprintblätter | `pip install -r material/requirements.txt && python material/build.py` → PDFs in `material/out/` (braucht Node für die Aufbaumodule) |
| [`legacy/`](legacy/) | Erste Version der Lehrer-App als einzelne HTML-Datei (lief als Artifact auf claude.ai, speichert nur dort oder im Browser) | Nur noch als Referenz |

## Die Sätze

| Addition/Subtraktion | Multiplikation/Division |
|---|---|
| A1 +0, +1, +2 · A2 Zehnerfreunde, +10 · A3 Verdoppeln · A4 Fast-Verdoppeln · A5 +9 · A6 Zehnerübergang mit 8 und 7 · A7 Rest | M1 ·0, ·1, ·10 · M2 ·2, ·5 · M3 ·9 · M4 Quadratzahlen · M5 ·4 · M6 ·3 · M7 6·7, 6·8, 7·8 |

Danach folgen **Aufbaumodule**, Reihenfolge wie in der Tabelle. Die Sätze mit festen Aufgaben (R, T3–T6, B1–B3, Q) gibt es auch auf Papier; die generativen Sätze nur in der App:

| Modul | Sätze |
|---|---|
| **G** Große Zahlen | G1 Zehner ± Zehner · G2 Zehner mal Einer · G3 Zehnerübergang mit Zweistelligen · G4 Ergänzen auf 100 · G5 Verdoppeln und Halbieren bis 200 · G6 Zehner mal Zehner, durch Zehner · G7 Ergänzen auf 1000 |
| **R** Division mit Rest | R1 : 2, : 5, : 10 · R2 : 9, : 3 · R3 : 4, : 6 · R4 : 7, : 8 |
| **T** Teiler und Vielfache | T1 teilbar durch 2, 4, 5, 10 (Ja/Nein) · T2 teilbar durch 3, 6, 9 (Ja/Nein) · T3 Teilerpaare über das 1×1 hinaus · T4 Primzahlen bis 100 (Ja/Nein) · T5 kgV · T6 ggT |
| **B** Bruch, Dezimal, Prozent | B1 Halbe, Viertel, Zehntel · B2 Fünftel, Achtel, Zwanzigstel · B3 Prozent · B4 Kürzen und Erweitern |
| **D** Dezimalzahlen und Größen | D1 mal und durch 10, 100, 1000 · D2 Zehntel plus und minus · D3 mal mit Kommazahlen · D4 Größen umrechnen |
| **Q** Quadratzahlen und Potenzen | Q1 11² bis 15² · Q2 16² bis 20², 25² · Q3 Kubikzahlen, Zweierpotenzen · Q4 Zehnerpotenzen |
| **N** Negative Zahlen | N1 plus und minus · N2 mal und geteilt |

- **Generative Sätze** (G, T1, T2, B4, D, N): Die Zahlen werden jedes Mal neu gewürfelt. Gespeichert wird pro Aufgabentyp, z. B. zählen 30 · 7 und 3 · 700 für „wie 3 · 7“.
- **Stufen nach dem Gedächtnis:** Jeder Aufgabentyp hat drei Stufen (z. B. G2: 30 · 7 → 210 : 30 → 3 · 700; T1: zwei-, drei-, vierstellige Zahlen). Welche Stufe kommt, entscheidet das FSRS-Gedächtnis des Kindes für diesen Typ:
  - neu oder unsicher (Stabilität unter 3 Tagen oder Erinnerung unter 85 %): Stufe 1
  - Stabilität 3–10 Tage: Stufe 2
  - ab 10 Tagen: Stufe 3

  Wer lange nicht geübt hat, fällt wieder zurück.
- **Fehlerarten:** Ein Faktenfehler (47 + 8 → 54, 0,4 · 0,2 → 0,06) zählt zusätzlich bei der Grundaufgabe im 1+1 bzw. 1×1. Stellen-, Komma- und Vorzeichenfehler (30 · 7 → 2100, 0,4 · 0,2 → 0,8, (−3) · 4 → 12) zählen nur beim Aufgabentyp. Die Fehlerart wird mit jeder Antwort gespeichert. Die Lehrer-App zeigt sie getrennt an: in der Faktenanalyse unter „Weitere Module“ je Aufgabentyp und als Übersicht je Modul (Anteil Fakten-, Stellen-, Vorzeichenfehler), außerdem in der Liste pro Kind.
- **Eingabe:**
  - Ja/Nein-Sätze haben zwei große Tasten.
  - B und D haben eine Komma-Taste, N eine Minus-Taste.
  - Bei Brüchen fehlt nur der Zähler (0,75 = ▢/4). Brüche werden übereinander angezeigt.
  - Kommazahlen zählen nach Wert (1,10 = 1,1).
  - Bei R tippen die Kinder zuerst das Ergebnis, die App setzt das „R“ selbst (`7` `5` = 7 R 5, ohne Rest `7` `OK`).
- **Einstufung:** Zu Beginn jedes Moduls macht das Kind in der App pro Satz einen 30-Sekunden-Sprint. Mindestens halbes Ziel und 95 % richtig: Satz übersprungen. Ein Versuch pro Satz, keine Kontrollen für übersprungene Sätze. Details in [`app/README.md`](app/README.md#einstufung-in-der-app).
- Den Plan und die Begründungen beschreibt [`docs/satzplan-module-1-3.md`](docs/satzplan-module-1-3.md).

Jeder Satz enthält die ganze Faktenfamilie (Tausch- und Umkehraufgaben). Ein Sprintblatt besteht ab dem dritten Satz aus 50 % aktuellem Satz, 30 % den zwei Sätzen davor und 20 % älteren Sätzen; M-Blätter enthalten zusätzlich 4 Plus-/Minusaufgaben, damit die Kinder die Operation unterscheiden lernen.

## Zählweise und Ziele

Gezählt werden **richtige Aufgaben pro Minute**: letzte bearbeitete Zeile × 4, minus Fehler und Lücken.

- Ziel auf Papier: Schreibtempo (Ziffern/min) ÷ 2,5
- Ziel in der App: Tipptempo (Ziffern/min) ÷ 2,5 im 1+1 und 1×1. In den Aufbaumodulen gilt ein Faktor pro Satz: aus den Tipps pro Aufgabe berechnet, bei Denkaufgaben (Ja/Nein, Teilerpaare, kgV, ggT, Prozent, Kürzen) als Startwert geschätzt.
- Ja/Nein-Sätze: Jede falsche Antwort wird abgezogen, denn beim Raten liegt man zur Hälfte richtig.
- **Tägliche Erinnerung:** Die installierte App erinnert einmal am Tag (Standard 16:30 an Schultagen), wenn das Kind noch nicht geübt hat. Verschickt wird per Web-Push über GitHub Actions, die Einrichtung steht in [`app/README.md`](app/README.md#tägliche-erinnerung-web-push).
- **Tipptest:** Er ist bei der ersten Anmeldung Pflicht. Nachgetestet wird automatisch:
  - nach der ersten Woche
  - beim Wechsel in ein neues Modul
  - alle 4 Wochen
  - nach drei Unterrichtssprints hintereinander mindestens 25 % über dem Ziel

  Fürs Ziel zählt der Median der letzten drei Tests, und das Tipptempo sinkt pro Test höchstens um 10 %. Jeder gezählte Sprint speichert das Ziel, das beim Speichern galt. Steigt das Ziel, zählen frühere Sprints mit ihrem damaligen Ziel weiter. Hat die Lehrkraft das App-Ziel oder das Tipptempo von Hand gesetzt, gibt es keine automatischen Nachtests.

**Automatisches OK in der App:** Sobald eine Antwort so viele Zeichen hat wie die Lösung, wird sie gewertet, auch eine falsche. Ja/Nein wird sofort gewertet. Ausnahmen:
- **R ohne Rest:** OK tippen. Sonst würde die App verraten, dass es keinen Rest gibt.
- **Sätze, in denen Nullen, Kommastellen oder das Vorzeichen die Frage sind** (G1, G2, G6, G7, B1–B3, D, Q4, N): Die App wartet nach der letzten Ziffer 0,35 s, ob noch eine Ziffer kommt; sonst zählte 7 statt 70 als richtig. Eine zu kurze Antwort wird nach 1,5 s ohne Taste gewertet; sonst ließe sich die richtige Länge durch Ausprobieren finden.

OK geht immer sofort. Ein OK direkt nach dem automatischen Weiter (innerhalb von 0,6 s) wird ignoriert und zählt nicht als Lücke.

Papier- und App-Werte werden getrennt geführt und nicht direkt verglichen.

Für das Kriterium zählen nur Papierwerte und App-Sprints im **Unterrichtsfenster**: Die Lehrkraft gibt per Klick frei, oder feste Zeiten pro Klasse öffnen das Fenster automatisch. Üben zu Hause wird gespeichert, zählt aber nicht. Ausnahme im Pilot: Für einzelne Kinder lassen sich 1–2 **Wertungssprints** pro Tag einschalten (mindestens 3 Stunden Abstand, verbraucht beim Start). Sie zählen für Stufe und Satz, aber nicht als Kontrolle; Details in [`app/README.md`](app/README.md#wertungssprints-ohne-unterricht-pilot).

## Automatisierung (GitHub Actions)

Bei jedem Push und Pull Request:

- **App-Tests:** Datenbankschema und Zugriffsregeln in einer eingebetteten Postgres-Datenbank (PGlite), Schüler- und Lehrer-App in einem simulierten Browser.
- **GitHub Pages:** Bei Push auf `main` wird die App nach erfolgreichen Tests veröffentlicht; `config.js` entsteht aus den Secrets `SUPABASE_URL` und `SUPABASE_ANON_KEY`.
- **Druckmaterial:** Die PDFs werden neu gebaut und als Artefakt `druckmaterial` angehängt (90 Tage abrufbar unter *Actions* → Lauf → *Artifacts*).

Bei einem Tag `v…` (z. B. `git tag v1.0 && git push --tags`) entsteht zusätzlich ein **Release** mit den drei PDFs und der App als ZIP.

## Datenschutz

In die App gehören nur Kürzel, keine Namen. Klarnamen aus einer importierten Klassenliste bleiben nur im geöffneten Browser-Tab. Sie erscheinen auf der Zuordnungsliste und auf den Zugangskarten, die direkt nach dem Import gedruckt werden, und gehen nie an Supabase. Spätere Karten zeigen nur Kürzel und PIN. `app/web/config.js` (Zugangsdaten zur eigenen Supabase-Instanz) wird nicht eingecheckt; der Workflow bricht ab, falls sie doch im Repo landet.
