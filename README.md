# Essenplan

Wochen-Essenplan für Lydia und Michele: deutsche und italienische Küche, Mittag- und Abendessen,
eine Einkaufsliste, bei der jede Packung genau aufgebraucht wird.

- **Ansehen:** jeder mit dem Link (GitHub Pages)
- **Ändern:** mit Zugangscode – Gerichte direkt anklicken und umschreiben, Einkaufsliste abhaken,
  oder oben einen Wunsch an die KI schreiben („Mach am Donnerstag Lasagne“). Die KI plant dann
  Gerichte und Einkaufsliste um, sodass weiterhin alles aufgeht.
- **Live:** jede Änderung erscheint sofort bei euch beiden.
- **Rückgängig:** stellt die Fassung vor der letzten Änderung wieder her (nochmal drücken = wieder zurück).

```
Website (GitHub Pages) ──liest live──► Supabase-Tabelle „essenplan“
        │                                        ▲
        └──ändern──► Edge Function „essenplan“ ──┘──► Claude (Anthropic API)
                     prüft Zugangscode
```

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Die Website |
| `plan.json` | Startplan, solange in Supabase noch keiner gespeichert ist |
| `pruefung.js` | Rechnet nach, ob jede Packung genau leer wird |
| `konfig.js` | Supabase-Adresse und öffentlicher Schlüssel |
| `supabase/schema.sql` | Tabelle, Leserecht, Live-Aktualisierung |
| `supabase/functions/essenplan/index.ts` | Edge Function: Zugangscode, Speichern, KI-Umplanung |
| `test/` | `node --test test/pruefung.test.mjs` prüft die Aufbrauch-Rechnung und den Startplan |

## Einrichtung

Supabase-Projekt **Essenplan Lydia** (`ionximnxhtybquyemwng`, eu-west-1):

1. ✅ **Tabelle:** `supabase/schema.sql` im SQL Editor ausgeführt.
2. ✅ **Funktion:** `essenplan` deployt (Edge Functions → *Deploy a new function* → *Via Editor*).
   Nach Änderungen an `index.ts` dort den neuen Inhalt einfügen und erneut deployen.
3. ✅ **Website verbunden:** Projekt-URL und Publishable Key stehen in `konfig.js`.
4. **Schlüssel hinterlegen** (macht Michele selbst): Edge Functions → Secrets → zwei Einträge:
   - `ANTHROPIC_API_KEY` – Schlüssel von console.anthropic.com
   - `ESSENPLAN_CODE` – der Zugangscode für Lydia und Michele

Jeder KI-Wunsch kostet etwa 5 bis 15 Cent (Claude Opus 5.5).
