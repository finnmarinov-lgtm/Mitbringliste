# Mitbringliste

Web-App für das gemeinsame Frühstück am **ersten Mittwoch im Monat**: Jeder stimmt ab, ob er dabei ist. Ab Montag 18 Uhr teilt die App den Einkauf in etwa gleich teure Posten auf (so viele Posten, wie Leute dabei sind), und jeder sucht sich einen aus. Sagt danach noch jemand zu oder ab, rechnet sich die Liste von selbst neu.

- Adresse: https://finnmarinov-lgtm.github.io/Mitbringliste/
- Zum Ausprobieren ohne Datenbank: https://finnmarinov-lgtm.github.io/Mitbringliste/?demo (Admin-Code `demo-admin`)
- Installierbar auf dem Startbildschirm (PWA), wie Petri Heil.

## Dateien

| Datei | Wozu |
|---|---|
| `index.html`, `style.css` | Seite und Aussehen |
| `js/app.js` | Oberfläche: Abstimmen, Mitbringliste, Moderation |
| `js/aufteilen.js` | Rechnet den Bedarf aus und teilt ihn in gleich teure Posten |
| `js/termine.js` | Erster Mittwoch im Monat, Ferien und Feiertage Sachsen-Anhalt |
| `js/api.js` | Verbindung zu Supabase, dazu der Demo-Modus |
| `js/vorlage.js` | Startliste (Brötchen, Mett, Butter, Zwiebeln, Gewürze) |
| `js/regeln.js` | Günstig-Regel: nach etwas Günstigem ist man beim nächsten Mal bei den teureren Sachen dran |
| `js/rad.js` | Bestrafungsrad: Wahrscheinlichkeiten, Zeichnung, Drehwinkel |
| `js/avatar.js` | Profilbilder aus Teilen (Mettigel, Zwiebel, …), Fotos verkleinern |
| `js/bilder.js` | Kleine Bilder für die Sachen auf der Liste |
| `js/kalender.js` | Kalenderdatei mit Erinnerungen, für Geräte ohne Benachrichtigungen |
| `supabase-rad.sql` | Zweiter SQL-Block für Rad und Profilbilder (legt vorher eine Sicherungskopie an, ändert nichts Vorhandenes) |
| `supabase-frost.sql` | Dritter SQL-Block: Liste einfrieren, günstige Sachen am MMM-Tag festschreiben |
| `supabase-zusatz.sql` | Vierter SQL-Block: Zusatz-Sachen wie Besteck |
| `supabase.sql` | Tabellen und Funktionen, im SQL-Editor ausführen (darf mehrmals laufen) |
| `js/push.js`, `js/push-schluessel.js` | Gerät für Erinnerungen an- und abmelden, öffentlicher VAPID-Schlüssel |
| `erinnerung/planen.js` | Wer wann erinnert wird |
| `erinnerung/senden.js` | Verschickt die Erinnerungen (läuft als GitHub-Auftrag) |
| `.github/workflows/erinnerung.yml` | Der Auftrag: alle 30 Minuten, von Hand auch mit Testnachricht |
| `manifest.webmanifest`, `sw.js`, `icon*` | App auf dem Startbildschirm |
| `make-icons.js` | Erzeugt die PNG-Icons aus `icon.svg` (braucht Chrome oder Edge) |
| `serve.js` | Testserver: `node serve.js`, dann http://localhost:4174/?demo |
| `test/aufteilen.test.js` | Prüft die Aufteilung: `node test/aufteilen.test.js` |
| `test/erinnerung.test.js` | Prüft die Erinnerungen: `TZ=Europe/Berlin node test/erinnerung.test.js` |
| `test/rad.test.js` | Prüft Rad und Profilbilder: `node test/rad.test.js` |
| `test/regeln.test.js` | Prüft die Günstig-Regel: `node test/regeln.test.js` |

## So funktioniert es

**Termine:** Grundsätzlich jeder erste Mittwoch im Monat. Ändern kann ihn nur die Moderation (verlegen, absagen, Hinweis). Fällt er in Ferien oder auf einen Feiertag, zeigt die App eine Warnung und schlägt der Moderation den nächsten freien Mittwoch vor. Ferien und Feiertage kommen von openholidaysapi.org, für 2026 bis 2028 sind sie zur Sicherheit in `termine.js` hinterlegt.

**Aufteilen:** Jede Sache hat eine Menge pro Person (Brötchen 3, Mett 300 g), eine feste Menge (Butter 2 Blöcke), eine Schrittweite (Mett 50 g) und einen geschätzten Preis. Die App rechnet den Gesamtbedarf aus und sucht eine Aufteilung in genau so viele Posten, wie Leute dabei sind, mit möglichst gleichem Preis. Als „günstig“ markierte Sachen (Häkchen im Reiter Einkauf, nur für die Moderation; in der Startliste Zwiebeln und Gewürze) bekommen immer einen eigenen Posten, sobald mindestens so viele Leute dabei sind, wie es Sachen gibt. Bei kleineren Gruppen kommen sie zu teureren Sachen dazu, aber nie zwei günstige zusammen.

**Günstig-Regel:** Wer beim letzten MMM, bei dem er dabei war, etwas Günstiges hatte (oder nichts), kann beim nächsten Mal keinen günstigen Posten nehmen, solange noch etwas Teureres frei ist (seit 02.12.2026, vorher erst nach zweimal). Was am MMM-Tag als günstig angehakt ist, wird für diesen MMM gespeichert (Tabelle `mb_guenstig`, beim ersten Öffnen der App ab diesem Tag) und zählt so für die nächsten Male; spätere Änderungen an den Häkchen wirken nicht zurück. „Übrige Posten zufällig verteilen“ gibt diesen Leuten zuerst etwas Teureres.

**Zusatz-Sachen:** Sachen mit dem Haken „Zusätzliche Sache“ (Reiter Einkauf) gehören zu keinem Posten und ändern die Aufteilung nicht. Jede bringt genau eine Person zusätzlich zu ihrem Posten mit („Bring ich mit“ unter „Zusätzlich“ in der Liste); die Erinnerung am Vortag nennt sie mit.

**Einfrieren:** In der Moderation unter „Termin“. Danach kann sich für diesen MMM niemand mehr ein- oder austragen oder etwas anderes aussuchen (die Datenbank lehnt es ab, auch für die Moderation), und Änderungen am Einkauf wirken nicht mehr auf diese Liste. Mit „Wieder freigeben“ geht alles weiter.

**Wer bekommt was:** Gespeichert wird nur die Sorte, die jemand gewählt hat (z. B. `mett`), nicht die Menge. Wer zuerst gewählt hat, bekommt den ersten Posten seiner Sorte. Ändert sich die Zahl der Leute, passen sich die Mengen an, und wer betroffen ist, sieht „Geändert, vorher …“. Fällt eine Sorte ganz weg, muss sich der Letzte neu entscheiden.

**Rollen:**
- **Klassencode:** steckt im geteilten Link (`#k=...`), damit kann jeder abstimmen und sich etwas aussuchen.
- **Moderator:** eine Person aus der Liste mit eigener PIN. Darf Termine, Einkaufsliste und Namen ändern.
- **Admin (Finn):** Admin-Code. Darf zusätzlich Moderatoren ernennen und die Codes ändern. Ein zweiter Admin bekommt einfach den Admin-Code; wer man in der Liste ist („Wer bist du?“), merkt sich jedes Gerät getrennt davon.

Der Klassencode steht im Klartext in der Datenbank (er ist ja für alle gedacht). Admin-Code und PINs liegen dort nur als SHA-256-Prüfsumme.

**Oberfläche:** Unten gibt es drei Bereiche: *Tisch* (wer zugesagt hat, sitzt mit Profilbild am Tisch, dazu Abstimmung und Liste), *Rad* und *Ich* (Profilbild bauen oder Foto nehmen, Benachrichtigungen, eigene Strafen).

**Bestrafungsrad:** Die Moderation trägt unter „Rad“ ein, wer etwas vergessen hat; diese Person muss dann drehen. Die Strafen und ihre Wahrscheinlichkeit in Prozent trägt auch die Moderation ein, alle anderen können Strafen vorschlagen. Ergeben die Prozente zusammen nicht 100, werden sie umgerechnet. Ausgelost wird in der Datenbank und genau einmal pro Eintrag, neu laden hilft also nicht. „Probe drehen“ zählt nicht. Solange `supabase-rad.sql` nicht ausgeführt ist, blendet die App Rad und Profilbild-Baukasten aus.

**Erinnerungen:** Sind für alle an. Der Browser verlangt auf jedem Gerät einmal ein „Zulassen“, danach meldet sich das Gerät von selbst an. Es geht im Browser und in der installierten App; nur auf dem iPhone muss die App auf dem Home-Bildschirm liegen, sonst gibt es dort die Termine mit Erinnerung für den Kalender. Fest um 10 Uhr kommen eine Woche vorher „In einer Woche ist MMM!“ (nicht, solange ein Ferientermin ungeklärt ist) und am Tag vorher „Morgen ist MMM!“ mit dem, was man mitbringt. Außerdem einen Tag vorher um 18 Uhr (einstellbar unter „Mehr“) eine Nachricht an alle, die noch nicht abgestimmt oder nichts ausgesucht haben. Wer abgesagt hat, bekommt nichts. Jede Erinnerung geht pro Termin nur einmal raus; sind mehrere auf einmal fällig, kommt nur eine. GitHub startet den Auftrag oft viele Stunden zu spät, deshalb wartet ein Lauf selbst, wenn in den nächsten 13 Stunden etwas fällig wird, und gibt nach 5 Stunden an einen neuen weiter. Verschickt wird von einem GitHub-Auftrag (`.github/workflows/erinnerung.yml`, alle 30 Minuten) mit Web Push. Er braucht zwei Repository-Secrets: `VAPID_PRIVATE` (privater Teil zu `js/push-schluessel.js`) und `MB_GEHEIM` (Versand-Schlüssel, in der Datenbank nur als Prüfsumme in `mb_system`). Testnachricht: unter Actions → Erinnerungen → „Run workflow“ mit Haken bei „Testnachricht“. Die Protokolle des Auftrags sind öffentlich, deshalb stehen dort nur Zahlen.

## Einrichten (einmalig)

1. In Supabase (Projekt `Petri_heil`) den SQL-Editor öffnen, erst den Inhalt von `supabase.sql`, dann den von `supabase-rad.sql`, `supabase-frost.sql` und `supabase-zusatz.sql` einfügen und ausführen.
2. Die Adresse öffnen, auf „Neue Liste einrichten“ tippen, Namen der Runde, Klassencode und Admin-Code festlegen.
3. In der Moderation unter „Leute“ die Namen eintragen, unter „Mehr“ den Link kopieren und in den Klassenchat schicken.

## Veröffentlichen

Repository `finnmarinov-lgtm/Mitbringliste`, GitHub Pages aus `main` (Ordner `/`). Jeder Push ist nach etwa einer Minute online. Die App lädt online immer die neueste Fassung, der Service Worker ist nur für den Fall ohne Netz da.
