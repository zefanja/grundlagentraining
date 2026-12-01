# Grundlagentraining Arithmetik · Klasse 5–7

Ein Trainingsprogramm, mit dem Schülerinnen und Schüler der Klassen 5–7 ihre Lücken bei den Grundaufgaben (1+1, 1−1, 1·1, 1:1) schließen: täglich 10 Minuten, kleine Faktensätze, 1-Minuten-Sprints mit Selbstauswertung, Reparatur der Fehler und verteilte Wiederholung. Grundlage sind Facts on Fire (Brian Poncy), Engelmanns Direkte Instruktion, die Atomisierung nach Kris Boulton und Forschung zu gemischtem und verteiltem Üben.

## Inhalt

| Ordner | Was | Wie benutzen |
|---|---|---|
| [`app/`](app/) | Lehrer- und Schüler-App mit Supabase: Schülerkonten mit PIN, Zugangskarten mit QR-Code, Sprints am Handy mit eigener Zifferntastatur, Papierwerte, Faktenanalyse | Über GitHub Pages (Zugangsdaten als Secrets) oder selbst gehostet, Anleitung in [`app/README.md`](app/README.md) |
| [`material/`](material/) | Generator für das Druckmaterial: Eingangstest (Form A/B, Interview, Klassenauswertung), 14 Satzblätter mit Einführungsskripten, 56 Sprintblätter mit Lösungen, Kurvenblatt, Reparaturliste | `pip install -r material/requirements.txt && python material/build.py` → PDFs in `material/out/` |
| [`legacy/`](legacy/) | Erste Version der Lehrer-App als einzelne HTML-Datei (lief als Artifact auf claude.ai, speichert nur dort oder im Browser) | Nur noch als Referenz |

## Die Sätze

| Addition/Subtraktion | Multiplikation/Division |
|---|---|
| A1 +0, +1, +2 · A2 Zehnerfreunde, +10 · A3 Verdoppeln · A4 Fast-Verdoppeln · A5 +9 · A6 Zehnerübergang mit 8 und 7 · A7 Rest | M1 ·0, ·1, ·10 · M2 ·2, ·5 · M3 ·9 · M4 Quadratzahlen · M5 ·4 · M6 ·3 · M7 6·7, 6·8, 7·8 |

Danach folgt **Modul G, Große Zahlen** (nur in der App): G1 Zehner ± Zehner · G2 Zehner mal Einer · G3 Zehnerübergang mit Zweistelligen · G4 Ergänzen auf 100 · G5 Verdoppeln und Halbieren bis 200 · G6 Zehner mal Zehner, durch Zehner · G7 Ergänzen auf 1000. Die Zahlen werden jedes Mal neu gewürfelt, gespeichert wird pro Grundaufgabe (30 · 7 und 3 · 700 zählen für „wie 3 · 7“). Ein Faktenfehler zählt zusätzlich bei der Grundaufgabe. In G1, G2, G6 und G7 wartet die App nach der letzten Ziffer kurz auf eine weitere 0 (siehe unten).

Dann **Modul R, Division mit Rest** (nur in der App): R1 : 2, : 5, : 10 · R2 : 9, : 3 · R3 : 4, : 6 · R4 : 7, : 8. Die Kinder tippen zuerst das Ergebnis, die App setzt das „R“ selbst und wartet auf den Rest (`7` `5` = 7 R 5, ohne Rest `7` `OK`). Im Sprint gehen 20 % der Aufgaben ohne Rest auf, dazu kommen 6 von 60 Malaufgaben zur Wiederholung. Den Plan für weitere Module (G Große Zahlen, T Teiler und Vielfache) beschreibt [`docs/satzplan-module-1-3.md`](docs/satzplan-module-1-3.md).

Jeder Satz enthält die ganze Faktenfamilie (Tausch- und Umkehraufgaben). Ein Sprintblatt besteht ab dem dritten Satz aus 50 % aktuellem Satz, 30 % den zwei Sätzen davor und 20 % älteren Sätzen; M-Blätter enthalten zusätzlich 4 Plus-/Minusaufgaben, damit die Kinder die Operation unterscheiden lernen.

## Zählweise und Ziele

Gezählt werden **richtige Aufgaben pro Minute**: letzte bearbeitete Zeile × 4, minus Fehler und Lücken.

- Ziel auf Papier: Schreibtempo (Ziffern/min) ÷ 2,5
- Ziel in der App: Tipptempo (Ziffern/min) ÷ 3 im 1+1 und 1×1, in G und R mit einem Faktor pro Satz (längere Antworten)

**Automatisches OK in der App:** Sobald eine Antwort so viele Ziffern hat wie die Lösung, wird sie gewertet, auch eine falsche. Ausnahmen:
- **R ohne Rest:** OK tippen. Sonst würde die App verraten, dass es keinen Rest gibt.
- **G1, G2, G6, G7:** Hier ist die Zahl der Nullen die Frage. Die App wartet nach der letzten Ziffer 0,35 s, ob noch eine 0 kommt; sonst zählte 7 statt 70 als richtig. Eine zu kurze Antwort wird nach 1,5 s ohne Taste gewertet; sonst ließe sich die richtige Länge durch Ausprobieren finden.

OK geht immer sofort. Ein OK direkt nach dem automatischen Weiter (innerhalb von 0,6 s) wird ignoriert und zählt nicht als Lücke.

Papier- und App-Werte werden getrennt geführt und nicht direkt verglichen.

Für das Kriterium zählen nur Papierwerte und App-Sprints im **Unterrichtsfenster**: Die Lehrkraft gibt per Klick frei, oder feste Zeiten pro Klasse öffnen das Fenster automatisch. Üben zu Hause wird gespeichert, zählt aber nicht.

## Automatisierung (GitHub Actions)

Bei jedem Push und Pull Request:

- **App-Tests:** Datenbankschema und Zugriffsregeln in einer eingebetteten Postgres-Datenbank (PGlite), Schüler- und Lehrer-App in einem simulierten Browser.
- **GitHub Pages:** Bei Push auf `main` wird die App nach erfolgreichen Tests veröffentlicht; `config.js` entsteht aus den Secrets `SUPABASE_URL` und `SUPABASE_ANON_KEY`.
- **Druckmaterial:** Die PDFs werden neu gebaut und als Artefakt `druckmaterial` angehängt (90 Tage abrufbar unter *Actions* → Lauf → *Artifacts*).

Bei einem Tag `v…` (z. B. `git tag v1.0 && git push --tags`) entsteht zusätzlich ein **Release** mit den drei PDFs und der App als ZIP.

## Datenschutz

In die App gehören nur Kürzel, keine Namen. `app/web/config.js` (Zugangsdaten zur eigenen Supabase-Instanz) wird nicht eingecheckt; der Workflow bricht ab, falls sie doch im Repo landet.
