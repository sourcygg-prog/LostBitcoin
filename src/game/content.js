// Alle Texte der Geschichte (Deutsch)
export const NOTES = {
  letter: {
    title: 'Brief von Elias',
    date: 'Im Briefkasten',
    body: `Hey,

wenn du das liest, hat der Notar seinen Job gemacht – und ich meinen nicht mehr.

Weißt du noch, der Winter 2010? Du hast gelacht, als ich dir erzählt habe, dass mein alter Rechner hier oben „Internetgeld“ schürft. Ich habe nie damit aufgehört.

Alles, was ich damals gefunden habe, ist noch da. Gesichert mit zwölf Wörtern. Ich habe sie nicht an einem Ort aufbewahrt – das wäre dumm gewesen. Sie liegen bei den Dingen, die mir wichtig waren: beim Vogelhaus, am Feuer, im Kühlschrank (ja, wirklich), bei meinen Büchern, bei Byte, unten am See, in der Werkstatt …

Das erste Wort schenke ich dir: WINTER.
Der Schlüssel zur Hütte liegt bei.

Strom gibt's nur über den Generator im Schuppen. Der Tank ist bestimmt leer – du kennst mich.

Mach was Gutes draus.
– Elias`,
  },
  noteGen: {
    title: 'Zettel an der Werkbank',
    date: 'Schuppen',
    body: `GENERATOR – für mich, weil ich's jedes Mal vergesse:

1. Tank füllen. Normalbenzin!
2. Choke ziehen.
3. Kräftig am Seil ziehen.

Springt fast nie beim ersten Mal an. Nicht aufgeben. Nicht fluchen. (Okay, ein bisschen fluchen.)`,
  },
  diary1: {
    title: 'Tagebuch',
    date: '14. Mai 2010',
    body: `Heute hat jemand in Florida 10.000 Bitcoin für zwei Pizzen bezahlt. Im Forum lachen alle darüber.

Ich habe heute einen ganzen Block gefunden. 50 Coins! Der alte Rechner im Arbeitszimmer läuft Tag und Nacht, der Generator frisst Benzin wie verrückt.

Byte schläft jetzt immer neben dem Lüfter, weil es da warm ist. Bester Freund, den man haben kann.`,
  },
  diary2: {
    title: 'Tagebuch',
    date: '3. Januar 2011',
    body: `Zwei Jahre Genesis-Block.

Ich mache mir langsam Sorgen. Was, wenn jemand einbricht? Die Hardware-Wallet liegt jetzt im Safe im Kleiderschrank. Den Code merke ich mir über den Tag, an dem alles begann.

Die zwölf Wörter verteile ich in der Hütte und drumherum. Paranoid? Vielleicht. Aber wer sie findet, muss mich schon sehr gut kennen.

Den Schlüssel für die Schreibtischschublade lasse ich beim Angeln. Da sucht keiner.`,
  },
  noteSafe: {
    title: 'Notiz in der Schublade',
    date: 'Schreibtisch',
    body: `SAFE:
Der Tag, an dem alles begann.
Erst der Tag, dann der Monat – vier Ziffern.

(Falls du es vergisst, du Idiot: Schau auf das Poster an der Wand.)`,
  },
  pcDiary: {
    title: 'tagebuch.txt',
    date: 'Computer',
    body: `Letzter Eintrag.

Die Ärzte sagen, es geht schneller als gedacht. Ich bin nicht traurig. Ich hatte die Berge, Byte, und einen Freund, der mich nie für verrückt erklärt hat (nur ein bisschen).

Das Wichtigste, was ich je gefunden habe, waren keine Coins. Aber die Coins sind für dich.

Wenn du alle zwölf Wörter hast, öffne wallet_restore. Und dann – bitte – gib die Hälfte jemandem, der sie braucht.`,
  },
};

export const HINTS = [
  'Im Briefkasten an der Einfahrt',
  'Elias liebte das Vogelhaus vor der Veranda',
  'Etwas am Kamin im Wohnzimmer',
  '„Im Kühlschrank (ja, wirklich)“',
  'Elias schlief schlecht – vielleicht am Bett?',
  'Bei seinen Büchern',
  'In der Werkstatt im Schuppen',
  'Bei Byte',
  'Unten am See',
  'Was ist hinter verschlossenen Schubladen?',
  'Was würde Elias wegsperren?',
  'Was man löscht, ist nicht immer weg …',
];

export const INTRO_LINES = [
  { t: 'Hinterwald-Alm.', d: 2200 },
  { t: '23. Dezember, 22:47 Uhr.', d: 2600 },
  { t: 'Elias ist seit drei Monaten tot.', d: 3200 },
  { t: 'Sein Notar sagte nur: „Er hat Ihnen die Hütte vermacht.', d: 3600 },
  { t: 'Und etwas, das man nicht vererben kann.“', d: 3800 },
];

export const TIPS = [
  'Halte Ausschau nach kleinen Lichtreflexen – sie verraten Fundstücke.',
  'Mit [F] schaltest du die Taschenlampe ein und aus.',
  'Mit [Tab] öffnest du dein Notizbuch mit Zielen und Seed-Wörtern.',
  'Ein Seed aus zwölf Wörtern ist der Generalschlüssel zu einer Bitcoin-Wallet.',
  'Das Spiel speichert automatisch nach wichtigen Ereignissen.',
  'Der Genesis-Block wurde am 3. Januar 2009 erzeugt.',
];
