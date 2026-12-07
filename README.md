# ZWÖLF WÖRTER

Ein eigenständiges First-Person-Krypto-Mystery für den Browser (three.js + Web Audio).
Alle Grafiken, Texturen, Sounds und die Musik werden prozedural zur Laufzeit erzeugt – es gibt keine externen Assets.

Eine verschneite Nacht auf der Hinterwald-Alm. Dein verstorbener Freund Elias hat dir seine Hütte hinterlassen
und irgendwo darin eine Bitcoin-Wallet. Finde die zwölf Seed-Wörter, bring den Strom zurück und stell die Wallet wieder her.

## Starten

```bash
npm install
npm run dev      # Entwicklungsserver
npm run build    # Produktions-Build nach dist/
npm run preview  # Build lokal ansehen
```

## Steuerung

| Taste | Aktion |
|---|---|
| W A S D | Bewegen |
| Maus | Umsehen |
| Shift | Sprinten |
| Strg / C | Ducken |
| Leertaste | Springen |
| E | Interagieren (bei manchen Objekten halten) |
| F | Taschenlampe |
| Tab / J | Notizbuch |
| Esc | Pause |

Der Spielstand wird automatisch im Browser (localStorage) gespeichert.
