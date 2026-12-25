# Sattelfest · Lehrer- und Schüler-App mit Supabase

Selbst gehostete Web-App für das Training der Rechenfakten (1+1, 1·1 und Aufbaumodule) in Klasse 5–7.

- **Lehrer-App** (`lehrer.html`): Klassen und Schüler anlegen, PINs erzeugen, Zugangskarten mit QR-Code drucken, Papierwerte eintragen, Fortschritt in Papier und App getrennt verfolgen, Faktenanalyse (welche Aufgaben sind in der Klasse langsam oder fehleranfällig).
- **Schüler-App** (`schueler.html`): Login nur mit einer 8-stelligen PIN (oder QR-Code scannen); 1-Minuten-Sprint, Reparatur der Fehler, Üben ohne Zeit, Tipptest. Eigene Zifferntastatur, die Bildschirmtastatur des Handys öffnet sich nie.
- **Backend:** Supabase (Postgres mit Zugriffsregeln). Keine externen Skripte, Schriften oder CDNs zur Laufzeit.

## Inhalt

| Datei | Zweck |
|---|---|
| `supabase/schema.sql` | Tabellen, Zugriffsregeln (RLS), Login- und Speicherfunktionen |
| `web/index.html` | Startseite mit zwei Knöpfen (Schüler / Lehrkraft) |
| `web/lehrer.html`, `web/schueler.html` | die beiden Apps |
| `web/shared.js` | gemeinsame Logik: Sätze A1–M7, Mischung 50/30/20, Ziele |
| `web/import.js` | Klassenliste (.xlsx/.csv) im Browser lesen, zufällige Kürzel |
| `web/demo.js` | erfundene Demodaten (zwei Klassen) zum Vorführen |
| `web/vendor/` | supabase-js und qrcode-generator (MIT), lokal mitgeliefert |
| `web/config.example.js` | Vorlage für die Zugangsdaten |
| `scripts/build-pages.mjs` | baut die Seite für GitHub Pages, erzeugt `config.js` aus Secrets |
| `docker-compose.yml`, `nginx.conf` | statischer Webserver für Portainer (Alternative zu Pages) |
| `tests/` | automatische Tests für Schema und Apps (optional) |

## Einrichtung mit GitHub Pages (empfohlen, ohne eigenen Server)

Die App ist eine rein statische Seite und läuft direkt auf GitHub Pages. Die Zugangsdaten liegen als **GitHub Secrets** im Repo, nicht im Code; beim Deployment erzeugt der Workflow daraus `config.js`.

1. **Supabase vorbereiten** wie unten in Schritt 1–3 (Projekt, Schema, Lehrkräfte anlegen).
2. **Secrets anlegen:** Im Repo *Settings → Secrets and variables → Actions → New repository secret*:
   - `SUPABASE_URL`: *Project URL*, nur `https://xyz.supabase.co` ohne `/rest/v1` (ein Pfad wird beim Build entfernt, mit Warnung im Log)
   - `SUPABASE_ANON_KEY`: der **Publishable key** (*Project Settings → API Keys*, beginnt mit `sb_publishable_…`). Der alte *anon*-Key (`eyJ…`) funktioniert auch noch, wird von Supabase aber abgeschafft. **Nie** den Secret key (`sb_secret_…`) oder `service_role`-Key; der Build bricht dann ab.
   - optional unter *Variables*: `SCHUELER_URL`, falls die QR-Codes auf eine andere Adresse zeigen sollen (z. B. eigene Domain)
3. **Pages einschalten:** *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
4. **Veröffentlichen:** Jeder Push auf `main` testet die App und veröffentlicht sie unter `https://<benutzer>.github.io/<repo>/`. Von Hand: *Actions → CI → Run workflow*.
5. **Supabase-Adresse freigeben:** In Supabase unter *Authentication → URL Configuration* die Pages-Adresse als *Site URL* eintragen.

Hinweis: Der Publishable key ist nach dem Deployment in `config.js` öffentlich lesbar. Das ist bei Supabase so vorgesehen; geschützt wird alles über die Zugriffsregeln (RLS) im Schema. Die Secrets sorgen dafür, dass die Daten nicht im Repo stehen und zentral geändert werden können. Die Content-Security-Policy setzt der Build als `<meta>`-Tag (Pages erlaubt keine eigenen Header).

Lokal ausprobieren:

```
SUPABASE_URL=https://xyz.supabase.co SUPABASE_ANON_KEY=... node scripts/build-pages.mjs ../_site
```

## Einrichtung mit eigenem Server (Docker/Portainer)

1. **Supabase bereitstellen.** Entweder Supabase Cloud mit Region *Frankfurt (eu-central-1)* und Auftragsverarbeitungsvertrag, oder selbst gehostet nach der offiziellen Docker-Anleitung auf deinem Server. Für den Datenschutz ist die selbst gehostete Variante am einfachsten zu begründen, braucht aber mehr Ressourcen (mehrere Container).
2. **Schema einspielen.** Im Supabase-Dashboard: *SQL Editor* → Inhalt von `supabase/schema.sql` einfügen → *Run*. **Nach jedem Update der App** das Skript erneut ausführen: Es ergänzt neue Funktionen und Spalten, vorhandene Klassen und Daten bleiben erhalten. Meldet die Lehrer-App „Datenbankschema veraltet“, fehlt genau dieser Schritt.
3. **Anmeldung absichern.** *Authentication → Sign In / Providers*: E-Mail aktiv lassen, **„Allow new users to sign up“ ausschalten**. Unter *Authentication → Users → Add user* jede Lehrkraft anlegen (Auto Confirm).
4. **Konfiguration.** `web/config.example.js` nach `web/config.js` kopieren und *Project URL* und *anon public key* eintragen (*Project Settings → API*). Der anon-Key darf öffentlich sein; geschützt wird alles über die Regeln im Schema.
5. **Content-Security-Policy.** In `nginx.conf` bei `connect-src` die Adresse deiner Supabase-Instanz eintragen.
6. **Starten.** In Portainer einen Stack aus `docker-compose.yml` anlegen (oder `docker compose up -d`). HTTPS über deinen vorhandenen Reverse Proxy. Ohne HTTPS funktioniert die App auf Handys nicht zuverlässig.
7. **Ausprobieren.** Lehrer-App öffnen → Klasse anlegen → Kürzel einfügen → „PINs für alle ohne PIN erzeugen“ → „Zugangskarten drucken“. Mit dem eigenen Handy den QR-Code scannen, PIN eintippen, Tipptest und einen Sprint machen. Der Wert erscheint in der Lehrer-App unter „Klasse“ und „Schüler“.

## Klassenliste importieren

Unter *Klasse verwalten → Aus Klassenliste importieren* eine Excel-Datei (.xlsx) oder CSV mit einer Kopfzeile „Name“ und „Vorname“ (optional „lfd. Nr.“) wählen.

- Gibt es eine Spalte „lfd. Nr.“, werden nur Zeilen mit einer Nummer übernommen. Zusatzangaben unter der Liste (Klasse:, Weiblich:, Gesamt:, Klassenlehrer: …) werden ignoriert.
- Die Datei wird **nur im Browser** gelesen. Jedes Kind bekommt ein **zufälliges Kürzel** (z. B. `KX47`); an Supabase geht nur das Kürzel, kein Name.
- Danach erzeugt die App die PINs und bietet die **Zuordnungsliste** (Nr., Name, Vorname, Kürzel) zum Drucken/als PDF und als CSV an. Diese Liste lokal bei deinen Unterlagen aufbewahren; nach dem Neuladen der Seite sind die Namen weg.
- Aus Namen abgeleitete Kürzel (z. B. „MUELAN“) sind bewusst nicht vorgesehen: Sie wären in der Klasse sofort zuzuordnen und damit personenbezogene Daten in der Cloud.

## Papier ein- oder ausschalten (pro Klasse)

Standardmäßig arbeitet eine Klasse **nur mit der App**. Alles, was zum Papier gehört (Reiter „Papier erfassen“, Papierwerte und -ziele, Schreibtempo, Eingangs-/Halbjahrestest, Papier in der Auswertung), ist ausgeblendet. Unter *Klasse verwalten → Einstellungen dieser Klasse* lässt es sich mit dem Häkchen **Papier-Sprints** für eine Klasse einschalten. Die Auswertung rechnet ohne Papier mit den App-Unterrichtssprints.

## Auswertung und Demo

- **Zuletzt aktiv** (Reiter „Klasse“): wie viele Kinder heute, in den letzten 6 Tagen, seit 7 Tagen und länger oder noch nie aktiv waren, darunter aufklappbar alle Kinder (am längsten nicht aktiv zuerst) mit Datum, Uhrzeit und Art des letzten Eintrags. Es zählt jeder App-Eintrag (Sprint, Üben ohne Zeit, Tipptest, Einstufung) und jeder Papierwert. Dieselbe Angabe steht als Spalte in der Klassentabelle und oben in der Ansicht „Schüler“.
- **Auswertung** (eigener Reiter): Kennzahlen der Klasse, Entwicklung von Papier und App im Verhältnis zum persönlichen Ziel (Median pro Woche, mit Tabellenansicht), abgeschlossene Sätze pro Woche, Eingangstest und letzter Test je Rechenart sowie alle Klassen im Vergleich.
- **Demodaten** (unter *Einstellungen → Demo zum Vorführen*): lädt zwei erfundene Klassen mit 8 Wochen Verlauf: Demo 5a (Plus/Minus, nur App) und Demo 6b (Einmaleins, App und Papier), gut zum Zeigen in der Fachschaft. Demo-Klassen sind in der Auswahl mit „(Demo)“ markiert und werden mit „Demodaten entfernen“ samt allen Werten gelöscht; echte Klassen bleiben unberührt.

## Ablauf mit den Kindern

1. Zugangskarten austeilen. Jedes Kind hat eine eigene **8-stellige PIN**, die im ganzen Projekt nur einmal vorkommt; mehr muss es nicht eintippen. Der QR-Code enthält die PIN: Scannen meldet das Kind sofort an (mit der Handykamera oder über „Zugangskarte scannen“ in der App). Auf eigenen Geräten bleibt die Anmeldung 180 Tage gespeichert. Die Karte deshalb wie einen Schlüssel behandeln.
2. Erster Start: **Tipptest** (30 Sekunden). Daraus berechnet die App das persönliche App-Ziel.
3. Im Unterricht: **Unterrichtssprint freigeben** (siehe unten), die Kinder starten den Sprint (1 Minute) → Ergebnis → **Reparieren** (jede falsche Aufgabe dreimal: anschauen, abdecken, eintippen). Optional **Üben**: jede Aufgabe des Satzes zweimal richtig und schnell.
4. Papier läuft weiter wie bisher: Kontrollsprint am Freitag auf Papier, Wert in der Lehrer-App unter „Papier erfassen“ eintragen.
5. Stufen- und Satzwechsel macht die App **automatisch** (siehe unten). Die Schüler-App zeigt den Wechsel direkt nach dem Sprint an.

## Stufen, Kriterien und Kontrollen (automatisch)

Nach jedem zählenden Sprint (Papierwert, App-Sprint im Unterrichtsfenster oder Wertungssprint) prüft der Server:

| Stufe | Kriterium (2 Sprints in Folge, im selben Medium) | dann |
|---|---|---|
| 1 Akquisition | beide 0 Fehler, oder beide mindestens Ziel und höchstens 1 Fehler | Stufe 2 Flüssigkeit |
| 2 Flüssigkeit | mindestens Ziel, höchstens 2 Fehler | Satz fertig, nächster Satz (Stufe 1) |

- Es zählen nur Sprints **nach** dem letzten Wechsel; Papier und App werden getrennt betrachtet, eines reicht.
- **Kontrollen** 7, 14 und 28 Tage nach Satzende: Eine fällige Kontrolle gilt als bestanden, sobald ein zählender Sprint in der Schule das Ziel erreicht (höchstens 2 Fehler), egal in welchem Satz. Wertungssprints zählen dafür nur, wenn es für die Klasse eingeschaltet ist (siehe unten). Eine offene Kontrolle blockiert den nächsten Satz nicht. Höchstens eine pro Satz und Tag. Ist eine Kontrolle seit mehr als 7 Tagen fällig, zeigt die Lehrer-App „überfällig“.
- Nach der 28-Tage-Kontrolle gilt der Satz als gefestigt. Er bleibt über die Mischung der Sprints im Training, gesteuert durch FSRS (siehe unten).

## Einstufung in der App

Starke Kinder müssen bekannte Sätze nicht durchlaufen. Zu Beginn jedes Moduls (erster Satz, Stufe Akquisition) zeigt die Schüler-App statt der Sprint-Knöpfe die **Einstufung**:

- Pro Satz ein **30-Sekunden-Sprint** nur mit Aufgaben dieses Satzes.
- **Bestanden** (mindestens das halbe App-Ziel und mindestens 95 % richtig): Der Satz wird übersprungen, es geht direkt mit der Einstufung des nächsten Satzes weiter, auch ins nächste Modul.
- **Nicht bestanden:** Hier beginnt das Kind. War es genau genug und nur zu langsam, startet es gleich in Stufe Flüssigkeit, sonst in Akquisition. Die Einstufung für dieses Modul ist damit beendet.
- **Ein Versuch pro Satz:** Der Start wird auf dem Server gespeichert. Wer abbricht und neu startet, beginnt in diesem Satz. Das Ergebnis muss innerhalb von 5 Minuten ankommen.
- Übersprungene Sätze bekommen **keine Kontrollen**; sie bleiben über die Mischung der Sprints (30 % die zwei Sätze davor, 20 % ältere) in der Wiederholung. Einstufungssprints zählen nicht für Stufe und Satz.
- Der erste zählende Sprint im Modul (Unterricht, Wertungssprint oder Papier) beendet die Einstufung für dieses Modul. Bestehende Kinder gelten in den Modulen, in denen sie schon gezählte Sprints haben, als eingestuft.
- Lehrer-App: Hinweis „Einstufung offen“, unter *Schüler → Einstufung* die übersprungenen Sätze und der Knopf „Einstufung für Modul … neu freigeben“ (setzt das Kind auf den ersten Satz des Moduls zurück). Wer den Papier-Eingangstest nutzt, trägt den Startsatz wie bisher ein; mit Stufe Flüssigkeit oder einem Satz mitten im Modul entfällt die Einstufung.

## Wiederholung pro Aufgabe (FSRS)

Die App führt für jedes Kind und jede Aufgabe ein Gedächtnis nach **FSRS-4.5** (Free Spaced Repetition Scheduler, Standardparameter):

- Nach jedem App-Sprint und jeder Übung bekommt jede beantwortete Aufgabe eine Bewertung: falsch (1), richtig aber langsamer als 1,2 × Zielzeit (2), richtig (3), richtig und schneller als 0,6 × Zielzeit (4). Zielzeit = 60 s ÷ App-Ziel. Pro Aufgabe zählt eine Wiederholung pro Tag.
- Daraus berechnet FSRS, wie lange die Aufgabe hält (Stabilität) und wann sie wieder dran ist (bei 90 % Erinnerung, höchstens 365 Tage).
- **Auswahl im Sprint:** 50 % aktueller Satz bleiben zufällig. Bei den Wiederholungsaufgaben (30 % die zwei Sätze davor, 20 % ältere) kommen zuerst die fälligen Aufgaben dran, die am stärksten vergessenen vorn; dann nie geübte, zuletzt sichere.
- Unter *Schüler → Wiederholung (FSRS)* siehst du, wie viele Aufgaben im Gedächtnis sind, wie viele fällig sind und welche wackeln.
- Grenzen: Die Standardparameter stammen aus Karteikarten-Daten von Erwachsenen; für Rechenfakten von Kindern sind sie ein Startwert. Papier-Sprints liefern keine Einzelantworten und fließen nicht ins Gedächtnis ein; die Papierblätter bleiben fest gemischt.
- Von Hand eingreifen geht weiterhin unter „Schüler“ (Stufe/Satz wechseln, Kontrolle bestanden/nicht bestanden).

## Was zählt: Unterrichtssprint statt Üben zu Hause

Für das Kriterium zählen nur Papierwerte und **App-Sprints im Unterrichtsfenster**. Üben zu Hause ist erlaubt und erwünscht, wird gespeichert und angezeigt („geübt“), zählt aber nicht. Das Fenster öffnet sich auf zwei Wegen, eine Codeeingabe gibt es nicht:

- **Freigeben:** In der Lehrer-App „Unterrichtssprint freigeben“ (12 Minuten, verlängerbar). Die Schüler-App zeigt dann „Unterrichtssprint starten“ und prüft alle 30 Sekunden, ob freigegeben ist.
- **Automatisch:** Unter „Klasse verwalten“ feste Zeiten pro Klasse eintragen (z. B. Montag 07:50, 15 min). In diesen Zeiten zählen Sprints ohne Klick.

Nach dem Ende gibt es 3 Minuten Nachlauf, damit ein laufender Sprint noch zählt. Die Prüfung passiert auf dem Server nach deutscher Zeit; die Uhr des Handys spielt keine Rolle.

### Wertungssprints ohne Unterricht (Pilot)

Für einzelne Kinder, die die App schon nutzen, ohne dass es eine gemeinsame Übungszeit gibt. Einstellen unter *Klasse verwalten → Kinder → Wertungssprints* (oder für alle Kinder in der Zeile „Für alle“): aus (Standard), 1 oder 2 pro Tag.

- Das Kind sieht in der Schüler-App die Karte **Wertungssprint** mit „Heute noch 2 von 2“ und startet ihn bewusst. Üben vorher ist erlaubt und verbraucht nichts.
- **Verbraucht wird der Versuch beim Start**, nicht beim Speichern: Wer abbricht oder die App schließt, hat ihn verbraucht. So zählt nicht der beste von vielen Versuchen. Der Start braucht Internet; das Ergebnis muss innerhalb von 5 Minuten ankommen, sonst zählt es als Übung.
- **Mindestens 3 Stunden Abstand** zwischen zwei Wertungssprints und auch nach einem Unterrichtssprint. Die App zeigt, ab wann der nächste geht. Der Tag wechselt um Mitternacht deutscher Zeit.
- Wertungssprints zählen für **Stufe und Satz** wie ein Unterrichtssprint, aber standardmäßig **nicht als Kontrolle** (7, 14, 28 Tage). Für Klassen, die nur zu Hause üben: *Klasse verwalten → Kontrollen → „Wertungssprints zählen als Kontrolle“* (gilt ab dem nächsten Sprint).
- Ist das Unterrichtsfenster offen, gilt der normale Unterrichtssprint; das Kontingent bleibt unberührt.
- In der Lehrer-App sind Wertungssprints gekennzeichnet: „App · Wertungssprint (selbst)“ in den Einträgen, ◇ in der Kurve und in der Klassenübersicht, Spalte „Zählt“ im CSV-Export. So lässt sich vergleichen, ob die Werte von zu Hause zu denen im Unterricht passen.

## Gemeinsame Geräte (Klassensatz)

- **Feste Zuordnung** (Gerät 7 gehört Kind 7): nichts einstellen, die Anmeldung bleibt gespeichert. Im Kiosk-Modus darf der Browser-Speicher (localStorage) für die App-Adresse dann nicht gelöscht werden.
- **Wechselnde Kinder:** Einmal pro Gerät `schueler.html#geraet=gemeinsam` öffnen. Dann wird nichts gespeichert, das Kind meldet sich per Karte an und ist nach „Fertig“ (oder 3 Minuten ohne Aktivität) wieder abgemeldet. Zurück mit `#geraet=persoenlich`.
- Die Kamera-Anmeldung braucht HTTPS und einen Browser mit Kamerazugriff.

## Tägliche Erinnerung (Web-Push)

Kinder bekommen einmal am Tag eine Erinnerung, wenn sie an dem Tag noch nichts geübt haben (der Tipptest zählt nicht als Üben). Standard sind **16:30 Uhr an Schultagen**. Die Lehrkraft stellt das unter **Einstellungen → Tägliche Erinnerung** für alle Klassen auf einmal oder unter **Klasse verwalten** für eine einzelne Klasse ein: an/aus, Uhrzeit (06:00–21:00), auch am Wochenende. Dort steht auch, wie viele Kinder ein Gerät angemeldet haben.

- **Erlaubnis:** Die Erinnerung ist automatisch eingeschaltet. Die installierte App (Home-Bildschirm) fragt beim Öffnen einmal nach der Erlaubnis. Auf iPad und iPhone geht Web-Push nur in der installierten App (ab iOS/iPadOS 16.4); im normalen Browser-Tab zeigt die App einen Hinweis. Das Kind kann die Erinnerung auf der Startseite aus- und wieder einschalten.
- **Geteilte Geräte:** Auf geteilten Geräten (`#geraet=gemeinsam`) gibt es keine Erinnerungen.
- **Absender:** Der Ablauf `.github/workflows/reminders.yml` läuft alle 30 Minuten zwischen etwa 5 und 22 Uhr. Die Datenbank (`reminder_targets`) entscheidet, wer fällig ist: Uhrzeit der Klasse erreicht, bis 3 Stunden danach, höchstens einmal pro Tag. GitHub startet geplante Läufe oft einige Minuten später. In öffentlichen Repositories pausiert GitHub geplante Läufe nach 60 Tagen ohne Änderungen am Repository; dann unter **Actions → Erinnerungen** wieder einschalten.
- **Nachricht:** Sie enthält nur einen neutralen Text („Zeit für deinen Sprint! Eine Minute reicht.“), keine Namen oder Ergebnisse. Sie läuft über den Push-Dienst des Geräts (Apple, Google, Mozilla).

**Einrichtung (einmalig):**
1. Lehrer-App → **Einstellungen → Tägliche Erinnerung → Einrichtung**: „Schlüsselpaar erzeugen“ und „Geheimwort anzeigen“. Die Schlüssel entstehen nur im Browser.
2. Auf GitHub unter **Settings → Secrets and variables → Actions** drei Secrets anlegen: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `REMINDER_SECRET`. Optional die Variable `VAPID_SUBJECT` (`mailto:…` oder `https://…` als Kontakt für die Push-Dienste).
3. Die Seite neu veröffentlichen (**Actions → CI → Run workflow** auf `main`), damit der öffentliche Schlüssel in `config.js` steht.
4. `supabase/schema.sql` einmal neu ausführen, falls noch nicht geschehen.

Eigener Server: `vapidPublicKey` in `config.js` eintragen und `app/scripts/send-reminders.mjs` regelmäßig mit denselben Umgebungsvariablen starten (z. B. per cron alle 30 Minuten, vorher `npm ci` in `app/scripts`).

## Papier und App vergleichen

Die beiden Werte werden **nicht direkt verglichen**. Jedes Kind hat zwei Ziele:

- **Papier:** Schreibtempo ÷ 2,5 (richtige Aufgaben pro Minute)
- **App:** Tipptempo ÷ 2,5 im 1+1 und 1×1. OK geht von selbst, sobald die Antwort so viele Ziffern hat wie die Lösung. Zeit pro Aufgabe = Tipps (etwa 1,35 Ziffern) + Denkzeit (1,15 Tipps). Kalibriert an Klassendaten: Mit ÷ 3 lag das Ziel bei 25, die Kinder schafften 40–50 Aufgaben; ÷ 2,5 ist ein erster Schritt. In G und R gilt ein Faktor pro Satz (`SET_FACTOR` in `web/shared.js`, `_set_factor` in `schema.sql`), z. B. R × 0,79, G7 × 0,51. Ein von Hand gesetztes App-Ziel gilt für 1+1 und 1×1 und wird in G und R genauso umgerechnet.

Das Kriterium „zweimal in Folge über dem Ziel, höchstens 2 Fehler“ gilt als erfüllt, wenn es in **einem** der beiden Medien erreicht ist. Der Teiler 2,5 für die App ist an einer Klasse kalibriert (vorher 3: Ziel 25, geschafft 40–50), keine geprüfte Norm. **Kalibrieren nach 2–3 Wochen:** Vergleiche für Kinder mit Werten in beiden Medien das Verhältnis App/Papier. Weicht es deutlich ab, passe in `web/shared.js` die Funktion `goalApp` an oder setze einzelne Ziele in „Verwalten“ von Hand.

## Datenschutz und Sicherheit

- Nur **Kürzel** speichern, keine Namen. Die Zuordnung bleibt im Notenbuch.
- Schüler haben keine Konten mit E-Mail. Die PIN (8 Ziffern, vom Server zufällig erzeugt und eindeutig) wird nur als HMAC-SHA256 mit einem geheimen Schlüssel gespeichert, der nur für die Login-Funktionen lesbar ist. Lehrkräfte sehen die PIN nur direkt nach dem Erzeugen (für die Karte) und können sie danach nur neu setzen.
- **Bremse gegen Raten:** Weil die PIN allein das Kind findet, zählt der Server Fehlversuche pro Netzwerk-Anschluss: höchstens 30 in 10 Minuten und 200 am Tag, dazu insgesamt 2000 am Tag (danach sind PIN-Anmeldungen gesperrt, bis die Zahl sinkt; das wäre ein Zeichen für einen Angriff). Bei 500 Kindern liegt die Trefferchance pro geratener PIN bei 1 zu 200.000. Achtung: Alle Geräte im Schul-WLAN teilen sich meist einen Anschluss. Vertippen sich viele Kinder gleichzeitig, kann das 10-Minuten-Limit greifen; die Grenzen stehen in `student_login_pin` und lassen sich anpassen.
- Eine neue PIN meldet das Kind auf allen Geräten ab. Nach dem Update auf die 8-stelligen PINs gelten alte 4-stellige PINs nicht mehr: einmal „PINs für alle ohne PIN erzeugen“ und neue Karten drucken.
- Schüler erreichen die Datenbank nur über vier Funktionen (`student_login_pin`, `student_state`, `student_save`, `student_logout`). Lehrkräfte sehen nur ihre eigenen Klassen (Row Level Security).
- Eine gelöschte Klasse löscht alle zugehörigen Kinder, Sprints und Antworten.
- Vor dem Einsatz mit Schulleitung und Datenschutzbeauftragter/m klären: Rechtsgrundlage für pseudonyme Leistungsdaten, Nutzung privater Handys, Elterninformation. Bei Supabase Cloud: AVV abschließen.

## Tests

```
cd tests && npm install && npm test
```

`test_schema.mjs` prüft Schema, Zugriffsregeln und Login in einer eingebetteten Postgres-Datenbank (PGlite). `test_student.mjs` und `test_teacher.mjs` spielen die Apps in einem simulierten Browser durch. `test_keys.mjs` prüft, dass beide Apps mit neuen (`sb_publishable_…`) und alten Schlüsseln die richtigen Header senden und der Pages-Build geheime Schlüssel ablehnt. Nicht automatisch getestet: echte Supabase-Instanz, echte Handys (Tastatur, Tempo, Darstellung). Vor dem Einsatz mit der Klasse also selbst auf einem iPhone und einem Android-Gerät ausprobieren.
