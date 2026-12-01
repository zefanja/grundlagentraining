# Satzplan Erweiterung: Module G, R, T (und B, D, Q, N)

> **Stand:** Alle Module sind in der App umgesetzt: G, R, T sowie B (Bruch, Dezimal, Prozent), D (Dezimalzahlen und Größen), Q (Quadratzahlen und Potenzen) und N (negative Zahlen). Die Übersicht steht in der README. Dieses Dokument enthält die Planung und Begründungen; Abweichungen sind jeweils markiert.
>
> **Stufen nach dem Gedächtnis (alle generativen Sätze):** Jede Aufgabe hat eine Stufe 1–3 innerhalb ihres Schlüssels. Die App nimmt je Schlüssel nur die Aufgaben der Stufe, die zum FSRS-Gedächtnis passt (`levelOf`/`adapt` in `shared.js`):
> - nie geübt, Stabilität unter 3 Tagen oder Erinnerung unter 85 %: Stufe 1
> - Stabilität 3–10 Tage: Stufe 2
> - ab 10 Tagen: Stufe 3
>
> Das gilt im Sprint und beim Üben ohne Zeit. Endliche Sätze (R, T3–T6, B1–B3, Q) haben keine Stufen; dort regelt FSRS wie im 1×1 die Reihenfolge.

Entwurf für die drei Module nach den A- und M-Sätzen. Aufbau wie bisher: kleine Sätze mit ganzen Aufgabenfamilien, Sprints mit 50 % aktuellem Satz, 30 % den zwei Sätzen davor und 20 % älteren Sätzen, Reparatur und verteilte Wiederholung.

| Modul | Inhalt | Setzt voraus | Wofür es gebraucht wird |
|---|---|---|---|
| **G** Große Zahlen | Stellenwert-Transfer der Grundaufgaben | A, M | Überschlag, schriftliche Verfahren, Größen, Dezimalzahlen |
| **R** Division mit Rest | 47 : 6 = 7 R 5 | M | schriftliche Division, gemischte Zahlen, Teilbarkeit |
| **T** Teiler und Vielfache | Teilbarkeit, Teilerpaare, Primzahlen, kgV, ggT | M, R | Kürzen, Erweitern, Hauptnenner (Bruchrechnung Kl. 6) |

Die Reihenfolge G → R → T ist der Standard; so ist es auch in der App umgesetzt (M7 → G1 … G7 → R1 … R4). R kann man vor G ziehen, wenn die Bruchrechnung bald ansteht: Die Lehrkraft weist dann R1 direkt zu.

---

## Was neu ist gegenüber A und M

### 1. Satz-Einstufung statt Start bei Satz 1

Leistungsstarke Kinder sollen bekannte Sätze nicht durchlaufen müssen. Zu Beginn jedes Moduls gibt es pro Satz einen **30-Sekunden-Einstufungssprint**. Erreicht ein Kind mindestens das Ziel bei mindestens 95 % Richtigen, wird der Satz übersprungen und kommt nur in die Wiederholung. Damit kann ein starkes Kind ein Modul in wenigen Tagen abschließen.

### 2. Gedächtnis pro Basisfakt und Aufgabentyp (Modul G)

In Modul G würfelt die App die Zahlen jedes Mal neu (47 + 8, 27 + 8, 87 + 8 …). FSRS pro Aufgabentext wäre hier zu kleinteilig. Gespeichert wird deshalb unter einem **Schlüssel aus Satz und Basisfakt**:

```
G3|7+8   ←  47 + 8, 27 + 8, 55 − 8, 15 − 7 …
G2|3·7   ←  30 · 7, 7 · 30, 210 : 7
```

So bleiben es pro Satz 30 bis 45 Schlüssel, und die Kinder üben trotzdem den Transfer statt einzelner Aufgaben.

**Fehlerdiagnose:** Die Basisaufgabe ist bekannt, also lässt sich jeder Fehler einordnen.
- Die Ziffern des Basisfakts stimmen, die Stelle nicht (30 · 7 → 21 oder 2100): **Stellenwertfehler**. Er zählt beim G-Schlüssel.
- Der Basisfakt ist falsch (30 · 7 → 240): **Faktenfehler**. Er zählt zusätzlich gegen den M-Fakt 3 · 7, der dann in der Wiederholung wieder öfter kommt.

Die Faktenanalyse der Lehrkraft zeigt beide Fehlerarten getrennt an.

### 3. Antwortformat pro Satz

Jeder Satz legt sein Eingabeformat fest, siehe den Abschnitt [Eingabe und Buttons](#eingabe-und-buttons).

| Format | Eingabe | Beispiel | Tipps pro Aufgabe (mit OK) |
|---|---|---|---|
| `zahl` | Zifferntastatur wie bisher | 30 · 7 = 210 | Ziffern + 1 |
| `rest` | Ziffer, die App setzt das **R** selbst, Ziffer | 47 : 6 = 7 R 5 | ≈ 3 |
| `janein` | zwei große Buttons | Ist 91 durch 7 teilbar? | 1 |

### 4. Ziel aus den Tipps pro Aufgabe

Bisher gilt: Tipptempo ÷ 4, bei rund 2,7 Tipps pro Aufgabe. Allgemein:

```
Ziel = Tipptempo ÷ (1,5 × durchschnittliche Tipps pro Aufgabe im Satz)
```

Für die A- und M-Sätze ergibt das wieder ÷ 4. R-Sätze bleiben bei ÷ 4, weil die App das R selbst setzt.

> **Umgesetzt mit automatischem OK in allen Modulen.** Zeit pro Aufgabe = Tipps + Denkzeit. Die Denkzeit (1,65 Tipps) stammt aus der früheren Regel „÷ 4“ bei 1,35 Ziffern + OK. Damit gilt:
> - 1+1 und 1×1: Tipptempo ÷ 3. Das ist 33 % mehr als vorher, weil das OK wegfällt.
> - Andere Sätze: Faktor 3 / (Tipps + 1,65), also G1 × 0,64 · G2 × 0,61 · G3 × 0,82 · G4 × 0,82 · G5 × 0,75 · G6 × 0,61 · G7 × 0,56 · R × 0,82.
> - Tipps sind die Ziffern. Bei R ohne Rest kommt 1 für das OK dazu, bei G1/G2/G6/G7 kommen 0,7 für das Nachwarten dazu.
>
> Die Tabelle steht in `shared.js` (`SET_FACTOR`) und `schema.sql` (`_set_factor`). Ein Test prüft, dass beide gleich sind und zu den Aufgaben passen. Für Ja/Nein-Sätze passt die Formel nicht, die bekommen eine eigene Zählweise (siehe unten).

---

## Modul G: Große Zahlen

Die Grundidee für die Kinder: *„Du kennst die Aufgabe schon, nur die Stelle ist anders.“* Als Basis dienen nur Paare von 2 bis 9, also keine Aufgaben mit 0, 1 und 10.

> **Umgesetzt** in `app/web/shared.js` (`gFacts`). Abweichungen von der Tabelle: G1 hat 36 Schlüssel (Paare 2–9), G4 hat 16 (Einer 1–9, Zehnerzahlen 20–80), G7 hat 10 (Zehnerziffer 1–9, Hunderterzahlen). Die Zahl der Aufgaben pro Satz liegt zwischen 108 (G2, G3) und 267 (G5).

**Automatisches OK (G3, G4, G5 wie im 1+1 und 1×1):** Sobald so viele Ziffern eingetippt sind, wie die Lösung hat, wertet die App die Antwort, auch eine falsche. In G3 und G4 hat die Lösung immer zwei Ziffern, die Länge verrät also nichts. Ein OK, das direkt danach (innerhalb von 0,6 s) aus Gewohnheit kommt, wird ignoriert und zählt nicht als Lücke.

**Mit Nachwarten (G1, G2, G6, G7):** Hier ist die Zahl der Nullen die eigentliche Frage. Ein einfaches automatisches OK hätte zwei Fehler:
- *Falsch als richtig gewertet:* Lösung 7 (280 : 40), das Kind will 70 tippen. Nach der 7 ginge es weiter, gezählt als richtig.
- *Lösung verraten:* Lösung 210, das Kind tippt 21. Es geht nicht weiter, also fehlt eine Ziffer.

So ist es umgesetzt:
- **Länge erreicht:** Die App wartet 0,35 s, ob noch eine Ziffer kommt, und zwar bei richtigen und falschen Antworten gleich.
- **Länger als die Lösung:** Die App wertet sofort.
- **Zu kurz:** Die App wertet nach 1,5 s ohne Taste.
- **OK** wertet jederzeit sofort.

| Satz | Name | Merksatz | Familie (Beispiel) | Basis | Schlüssel | Format |
|---|---|---|---|---|---|---|
| **G1** | Zehner plus und minus Zehner | Rechne mit Zehnern wie mit Einern. | 30 + 50, 50 + 30, 80 − 30, 80 − 50 · 70 + 80, 150 − 70 | A-Paare a, b ≥ 2 | `G1|a+b` (≈ 45) | zahl |
| **G2** | Zehner mal Einer | Rechne 3 · 7, dann hänge die 0 an. | 30 · 7, 7 · 30, 210 : 7 = 30 | M-Paare 2–9; welcher Faktor ×10 ist, wird gewürfelt | `G2|a·b` (36) | zahl |
| **G3** | Zehnerübergang mit Zweistelligen | Die Einer rechnen wie bei 7 + 8, der Zehner wächst um 1. | 47 + 8, 8 + 47, 55 − 8, 55 − 7 | A6/A7-Paare mit Übergang; Zehner 1–8 gewürfelt | `G3|a+b` (≈ 20) | zahl |
| **G4** | Ergänzen auf 100 | Erst bis zum nächsten Zehner, dann bis 100. | 37 + ▢ = 100, 100 − 37, 100 − 63 | Zahlen 11–89 ohne Zehnerzahlen; Zehnerzahlen als Einstieg | `G4|Einer` + `G4|Zehner` (≈ 18) | zahl |
| **G5** | Verdoppeln und Halbieren bis 200 | Zehner und Einer einzeln verdoppeln oder halbieren. | 2 · 37, 37 · 2, 74 : 2, 150 : 2 | 11–99 | `G5|Zehner,Einer` mit Übergang ja/nein (≈ 20) | zahl |
| **G6** | Zehner mal Zehner, durch Zehner | Rechne 3 · 4, dann hänge beide Nullen an. | 30 · 40, 3 · 400, 1200 : 40, 1200 : 30, 210 : 30 | M-Paare 2–9 | `G6|a·b` (36) | zahl |
| **G7** | Ergänzen auf 1000 | Wie auf 100, eine Stelle weiter. | 450 + ▢ = 1000, 1000 − 450, 1000 − 380 | Zehnerzahlen 110–890 | `G7|Zehner` (≈ 15) | zahl |

**Hinweise**
- **G2 vor G6**, weil die Division durch einen Zehner (210 : 30) am meisten Fehler bringt. Sie kommt erst, wenn 30 · 7 sicher sitzt.
- **G3** ist der Satz, an dem schwache Kinder am längsten hängen. Wer in A6 oder A7 noch fällige Fakten hat, bekommt in G3 genau diese Basisfakten.
- **Keine Störaufgaben:** G mischt Plus, Minus, Mal und Geteilt ohnehin über die Sätze (G1 Plus/Minus, G2 Mal/Geteilt …). Die Grundaufgaben bleiben über die Faktenfehler im Gedächtnis: Ein Faktenfehler in G (47 + 8 → 54) zählt als zusätzlicher Fehler bei der Grundaufgabe (7 + 8), ein Stellenwertfehler (30 · 7 → 2100) nur beim G-Schlüssel.
- **Ausblick:** Ein späteres Modul D (Dezimalzahlen: 0,3 + 0,8 und 0,4 · 0,2) ist dieselbe Idee in die andere Richtung und nutzt dieselben Schlüssel.

**Modellsätze für die Einführung** (Format wie in `material/build.py`)

| Satz | Modell | Prüffragen |
|---|---|---|
| G1 | 70 plus 80: 7 plus 8 ist 15, also 150. | 60 + 70? 140 − 80? 90 + 50? |
| G2 | 30 mal 7: 3 mal 7 ist 21, Null anhängen, 210. | 7 · 40? 240 : 8? 60 · 9? |
| G3 | 47 plus 8: 7 plus 8 ist 15, aus 40 wird 50, also 55. | 36 + 7? 64 − 8? 28 + 6? |
| G4 | 37 bis 100: bis 40 sind es 3, bis 100 noch 60, zusammen 63. | 100 − 58? 24 + ▢ = 100? |
| G5 | Hälfte von 74: Hälfte von 70 ist 35, Hälfte von 4 ist 2, also 37. | 2 · 46? 96 : 2? 130 : 2? |
| G6 | 1200 durch 40: 12 durch 4 ist 3, also 30. | 50 · 60? 2800 : 70? 240 : 30? |
| G7 | 450 bis 1000: bis 500 sind es 50, bis 1000 noch 500, zusammen 550. | 1000 − 270? 630 + ▢ = 1000? |

---

## Modul R: Division mit Rest

Die Grundidee für die Kinder: *„Welche Zahl in der Reihe liegt direkt darunter? Der Abstand ist der Rest.“*

> **Umgesetzt** in `app/web/shared.js` (Sätze R1–R4). Die App geht nach M7 automatisch zu R1 weiter.

Dividend = Divisor · q + r mit q von 1 bis 9 und r von 0 bis Divisor − 1. Bei : 10 gibt es nur die Reste 2, 5 und 8, sonst wären zwei Drittel von R1 die leichten Zehneraufgaben. Insgesamt sind es 432 Aufgaben. Im Sprint gehen 20 % der Aufgaben des aktuellen Satzes ohne Rest auf, damit die Kinder nicht automatisch einen Rest erwarten. Dazu kommen 6 von 60 Malaufgaben aus dem 1×1 (Faktoren 2–9), bei denen fällige Fakten zuerst drankommen. Gespeichert wird **pro Aufgabe**.

| Satz | Name | Merksatz | Beispiele | Umfang mit Rest |
|---|---|---|---|---|
| **R1** | durch 2, 5, 10 | Welche Zahl der Reihe liegt direkt darunter? Der Abstand ist der Rest. | 17 : 2 = 8 R 1 · 38 : 5 = 7 R 3 · 62 : 10 = 6 R 2 | 9 + 36 + 27 |
| **R2** | durch 9 und 3 | Zur 9er-Reihe: 10er-Reihe minus 1. | 50 : 9 = 5 R 5 · 26 : 3 = 8 R 2 | 72 + 18 |
| **R3** | durch 4 und 6 | Zur 4er-Reihe: Doppeltes der 2er-Reihe. | 35 : 4 = 8 R 3 · 45 : 6 = 7 R 3 | 27 + 45 |
| **R4** | durch 7 und 8 | Vom Quadrat aus: 7 · 7 = 49, 8 · 8 = 64. | 60 : 7 = 8 R 4 · 70 : 8 = 8 R 6 | 54 + 63 |

**Eingabe:** Die Tastatur bleibt unverändert. Nach der ersten Ziffer setzt die App selbst „R“ und wartet auf den Rest: `7` `5` `OK` ergibt 7 R 5. Geht die Aufgabe ohne Rest auf, tippt das Kind `7` `OK` (oder `7` `0` `OK`). Das reicht, denn der Quotient ist immer einstellig und der Rest auch. Gespeichert wird die Antwort als eine Zahl q · 10 + Rest (7 R 5 → 75).

**Vorübung statt Satz R0:** „Welches Vielfache liegt darunter?“ wird nicht als eigener Satz geübt. Es kommt in die Einführung, und die Reparatur zeigt den Rechenweg zu jeder Aufgabe („6 · 7 = 42, bis 47 fehlen 5.“).

**Fehlerarten für die Analyse**
- Rest zu groß: Das Kind hat das falsche Vielfache genommen. Die Reparatur zeigt den Rechenweg über das richtige Vielfache.
- Quotient falsch, aber konsistent (Divisor · q + r stimmt nicht): Faktenfehler. Er zählt gegen den M-Fakt.

**Ausblick:** Gemischte Zahlen (17/5 = 3 2/5) sind dieselbe Rechnung in Bruchschreibweise. Das gehört in das spätere Bruch-Modul.

| Satz | Modell | Prüffragen |
|---|---|---|
| R1 | 38 durch 5: 35 ist 5 mal 7, 40 ist schon zu groß. Bis 38 sind es 3. 7 Rest 3. | 23 : 2? 49 : 5? 70 : 10? |
| R2 | 50 durch 9: 45 ist 9 mal 5, bis 50 sind es 5. 5 Rest 5. | 30 : 9? 20 : 3? 81 : 9? |
| R3 | 45 durch 6: 42 ist 6 mal 7, bis 45 sind es 3. 7 Rest 3. | 27 : 4? 50 : 6? 36 : 4? |
| R4 | 60 durch 7: 56 ist 7 mal 8, bis 60 sind es 4. 8 Rest 4. | 50 : 8? 45 : 7? 64 : 8? |

**Faktenanalyse der Lehrkraft:** eigener Reiter „Division mit Rest“. Jede Zeile ist ein Teiler, jede Spalte ein Ergebnis ohne Rest. Jede Zelle fasst die Aufgaben 42 : 6 bis 47 : 6 zusammen.

**Papier:** Satz- und Sprintblätter für R1–R4 stehen in `Satzblaetter_Aufbaumodule.pdf` und `Sprintblaetter_Aufbaumodule.pdf` (`material/build.py`, Aufgaben aus `shared.js`). Sprintblätter: 20 % ohne Rest, 6 Malaufgaben, 3 Spalten.

---

## Modul T: Teiler und Vielfache

Die Grundidee für die Kinder: *„Geht die Division ohne Rest auf?“* Das Modul verbindet R mit der Bruchrechnung.

| Satz | Name | Merksatz | Aufgabe | Umfang | Format |
|---|---|---|---|---|---|
| **T1** | Teilbar durch 2, 4, 5, 10 | Schau auf die Endziffer, bei 4 auf die letzten zwei Ziffern. | Ist 374 durch 4 teilbar? | Zahlen bis 999, gewürfelt; Schlüssel `T1|Teiler|ja/nein` | janein |
| **T2** | Teilbar durch 3, 6, 9 | Quersumme; bei 6: gerade und durch 3. | Ist 231 durch 3 teilbar? | Zahlen bis 999, gewürfelt | janein |
| **T3** | Teilerpaare über das 1×1 hinaus | Halbiere einen Faktor und verdopple den anderen; teile in Zehner und Einer. | 84 = 7 · ▢ · 84 : 7 · 72 = 4 · ▢ | Faktor 3–9 mal Partner 11–33, Produkt ≤ 100 (≈ 60); ·2 steckt schon in G5 | zahl |
| **T4** | Primzahlen bis 100 | Prüfe 2, 3, 5, 7. Sonst ist es eine Primzahl. | Ist 91 eine Primzahl? | 2–100 ohne gerade Zahlen > 2 und ohne Endziffer 5 (≈ 40) | janein |
| **T5** | kgV (Hauptnenner) | Gehe die Reihe der größeren Zahl durch, bis die kleinere hineinpasst. | kgV(6, 8) | Paare aus 2–12 mit kgV ≤ 60 (≈ 40) | zahl |
| **T6** | ggT (Kürzen) | Der größte Teiler, der in beiden steckt. | ggT(12, 18) | Paare ≤ 60 mit ggT ≥ 2 (≈ 40) | zahl |

**Hinweise**
- **T3** fängt die Teilerpaare ab, die im 1×1 fehlen (72 = 4 · 18, 96 = 6 · 16, 91 = 7 · 13). Paare im 1×1 sind schon über M abgedeckt.
- **T4:** Gerade Zahlen und Zahlen mit Endziffer 5 sind bereits über T1 erledigt. Sonst würden die Kinder sie über die Endziffer schnell aussortieren, und der Satz hätte zu viele leichte Aufgaben. Typische Fallen kommen bewusst oft vor: 51, 57, 87, 91.
- **Ja/Nein-Sätze** bekommen 50 % Ja- und 50 % Nein-Aufgaben. Falsche Antworten werden abgezogen (siehe unten). Nach einem Fehler zeigt die App bei der Reparatur den Grund (91 = 7 · 13, Quersumme von 231 ist 6).
- **T5 und T6** sind die direkte Brücke zum Kürzen (12/18 → 2/3) und zum Hauptnenner. Das spätere Bruch-Modul baut darauf auf.

| Satz | Modell | Prüffragen |
|---|---|---|
| T1 | 374 durch 4? Die letzten zwei Ziffern sind 74, 74 geht nicht durch 4. Nein. | 516 durch 4? 735 durch 5? 128 durch 2? |
| T2 | 231 durch 3? Quersumme 2 + 3 + 1 = 6, 6 geht durch 3. Ja. | 452 durch 3? 621 durch 9? 114 durch 6? |
| T3 | 84 durch 7: 70 durch 7 ist 10, 14 durch 7 ist 2, also 12. | 96 = 8 · ▢? 72 : 3? 75 : 5? |
| T4 | 91: durch 7? 7 mal 13 ist 91. Keine Primzahl. | 51? 53? 87? |
| T5 | kgV von 6 und 8: 8, 16, 24. 24 geht durch 6. Also 24. | kgV(4, 6)? kgV(9, 12)? |
| T6 | ggT von 12 und 18: 6 steckt in beiden, größer geht nicht. Also 6. | ggT(16, 24)? ggT(15, 25)? |

---

## Eingabe und Buttons

**Ja, Buttons sind sinnvoll, aber für die *Struktur* der Antwort, nicht für den *Inhalt*.**

Lernwirksam ist das Abrufen aus dem Gedächtnis. Bei Mehrfachauswahl erkennt das Kind die richtige Zahl nur wieder. Das ist leichter, trainiert aber weniger und lässt Ausschlussstrategien zu: Bei 30 · 7 mit den Optionen 210, 240, 270 und 180 reicht schon „3 · 7 endet auf 1“. Deshalb diese Regel:

| Fall | Lösung | Begründung |
|---|---|---|
| Die Antwort ist eine Zahl | **Zifferntastatur**, auch bei 3–4 Ziffern; das Ziel wird über die Tipps pro Aufgabe angepasst | Abruf statt Wiedererkennen |
| Die Antwort ist von Natur aus binär oder kategorial (teilbar ja/nein, prim ja/nein, <, =, >) | **Große Buttons** | Es gibt keinen anderen sinnvollen Abruf; Tippen von „ja“ wäre reiner Ballast |
| Die Antwort hat Struktur (Rest, Bruch, gemischte Zahl, Vorzeichen, Komma) | **Strukturtasten auf der Zifferntastatur**: **R**, **/** (Bruchstrich), **,**, **−** | Der Aufwand bei Brüchen liegt nicht in den Ziffern, sondern im Layout |

### Brüche ohne Mehrfachauswahl

Beim Bruch ist nicht die Zahl der Ziffern das Problem: 3/4 sind nur 3 Tipps plus OK. Ungünstig ist die Bedienung, also zwei Felder antippen und Zähler und Nenner hin und her wechseln. Lösung:

- **Taste „/“ auf der Tastatur.** Das Display baut den Bruch beim Tippen *gestapelt* auf: Zähler oben, nach „/“ springt der Cursor in den Nenner.
- **Gemischte Zahlen:** Leertaste oder „ganz“-Taste, z. B. `3 ␣ 2 / 5`.
- **Äquivalente Eingaben bewusst behandeln:** Bei „Kürze vollständig“ ist 4/6 falsch. Bei „Erweitere auf Zwölftel“ ist der Nenner schon vorgegeben, das Kind tippt nur den Zähler (Format `zahl` mit dem Bruch im Aufgabentext: 3/4 = ▢/12). Viele Bruchaufgaben lassen sich so formulieren, dass nur eine Zahl fehlt. Das ist meist die beste Lösung.

### Zählweise für Ja/Nein-Sätze

- Bei zwei Optionen liegt man beim Raten zur Hälfte richtig. Gezählt wird deshalb **richtig − falsch pro Minute**. Wer rät, kommt so im Mittel auf 0.
- **Eigenes Ziel:** Ein Tipp pro Aufgabe macht die Tipptempo-Formel sinnlos. Stattdessen gibt es einen festen Richtwert (Vorschlag: 30 pro Minute in T1 und T2, 20 in T4, nach dem ersten Durchgang an den Klassendaten nachjustieren), und es gilt zusätzlich **mindestens 95 % richtig**.
- **Papier:** J oder N einkreisen, gezählt wird genauso.

### Wo Mehrfachauswahl doch passt

Nur bei *Einführung und Diagnose*, nicht im Sprint: In der Reparatur nach einem Fehler kann die App 2–3 Optionen anbieten, deren Ablenker typische Fehler zeigen (21 / 210 / 2100). Das macht den Stellenwertfehler sichtbar. Danach muss das Kind die Aufgabe noch einmal frei eintippen.

---

## Umsetzung in `shared.js` (Skizze)

- `SETS` bekommt pro Satz zusätzlich `modul`, `format` (`zahl` | `rest` | `janein`) und `key` (Funktion Aufgabe → Gedächtnisschlüssel; Standard ist der Aufgabentext).
- `candidates`/`family` werden pro Modul zu **Generatoren**: `gen(sid, rnd) → {t, r, s, key}`. A, M, R und T4 bleiben endliche Listen; G, T1 und T2 würfeln.
- `sprintItems` mischt wie bisher pro Modul (50/30/20 innerhalb des Moduls). Statt der 4 Plus/Minus-Aufgaben kommen **Erhaltungsaufgaben aus den abgeschlossenen Modulen** nach FSRS dazu.
- `parseFact` wird für die neuen Formate erweitert (Rest, „teilbar?“, kgV/ggT).
- `goalApp` rechnet mit den Tipps pro Aufgabe des Satzes; Ja/Nein-Sätze bekommen ihren festen Richtwert.
- `material/build.py` erzeugt Satz- und Sprintblätter für G, R und T nach demselben Muster wie für A und M.
