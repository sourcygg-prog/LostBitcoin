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
  'Steckst du fest? Im Notizbuch gibt es gestufte Hinweise – der letzte ist die Lösung.',
  'Draußen kühlst du langsam aus. Am Kamin wärmst du dich am schnellsten wieder auf.',
  'Elias hat überall alte Polaroids liegen lassen. Jedes erzählt eine kleine Geschichte.',
  'Auf dem iPad: Tippe kurz auf die Welt, um mit dem anvisierten Gegenstand zu interagieren.',
  'Auf dem iPad: Zum Home-Bildschirm hinzufügen – dann läuft das Spiel im Vollbild.',
];

// ---------- Gestufte Hinweise (1 = Denkanstoß, 2 = konkret, 3 = Lösung) ----------
export const OBJECTIVE_HINTS = {
  mail: [
    'Elias hat gesagt, der Briefkasten steht an der Einfahrt.',
    'Der Briefkasten steht direkt neben dem Weg, nur ein paar Schritte von deinem Auto entfernt.',
    'Geh zum Briefkasten am unteren Ende des Wegs, öffne ihn und nimm den Brief heraus.',
  ],
  enter: [
    'Mit dem Schlüssel aus dem Brief kommst du in die Hütte.',
    'Folge dem Weg mit den Laternen den Hang hinauf bis zur Veranda.',
    'Geh auf die Veranda und schließ die Haustür mit dem Hüttenschlüssel auf.',
  ],
  power: [
    'Ohne Strom geht hier nichts. Elias hat im Brief geschrieben, wo der Generator steht.',
    'Der Generator steht im Schuppen rechts hinter der Hütte.',
    'Folge dem Pfad rechts an der Hütte vorbei zum Schuppen, geh hinein und untersuche den Generator.',
  ],
  jerry: [
    'Der Tank ist leer. Hast du nicht selbst etwas dabei?',
    'In deinem Kofferraum liegt ein Reservekanister.',
    'Geh zurück zu deinem Auto an der Straße, öffne den Kofferraum hinten und nimm den Benzinkanister.',
  ],
  fuel: [
    'Du hast Benzin. Jetzt fehlt nur noch der Generator.',
    'Zurück in den Schuppen hinter der Hütte.',
    'Halte am Generator die Interaktionstaste gedrückt, um ihn zu betanken.',
  ],
  start: [
    'Elias’ Zettel an der Werkbank sagt: nicht aufgeben.',
    'Der Generator braucht mehrere kräftige Züge am Seil.',
    'Halte am Generator die Interaktionstaste gedrückt – meist springt er beim dritten Zug an.',
  ],
  login: [
    'Elias konnte sich Passwörter nie merken. Vielleicht hat er sich etwas notiert.',
    'Am Monitor klebt ein gelber Zettel: „bester Freund“. Elias’ bester Freund hatte vier Pfoten.',
    'Das Passwort ist der Name des Hundes: Byte.',
  ],
  restore: [
    'Du hast alle zwölf Wörter und die Hardware-Wallet. Jetzt zum Computer.',
    'Öffne am Computer im Arbeitszimmer das Programm wallet_restore.',
    'Klicke in wallet_restore auf „Aus Notizbuch übernehmen“ und dann auf „Wiederherstellen“.',
  ],
  porch: [
    'Elias hatte noch eine letzte Bitte.',
    '„Geh raus und schau nach oben.“',
    'Verlass die Hütte und geh ein paar Schritte vor die Veranda auf die Wiese.',
  ],
};

export const WORD_HINTS = [
  ['Elias hat dir das erste Wort selbst geschenkt.', 'Lies den Brief aus dem Briefkasten.', 'Das erste Wort steht im Brief – du bekommst es, sobald du ihn gelesen hast.'],
  ['Elias liebte Vögel – und das, was er für sie gebaut hat.', 'Rechts vor der Hütte steht ein Vogelhaus auf einem Pfahl.', 'Öffne das Dach des Vogelhauses rechts vor der Veranda.'],
  ['„Am Feuer“, schrieb Elias.', 'Auf dem Kaminsims im Wohnzimmer steht ein Foto.', 'Nimm das Foto auf dem Kaminsims in die Hand – die Karte steckt dahinter.'],
  ['„Im Kühlschrank (ja, wirklich)“ – das war ernst gemeint.', 'Der Kühlschrank steht in der Küchenecke rechts vom Eingang.', 'Öffne den Kühlschrank – die Karte liegt im mittleren Fach.'],
  ['Elias schlief schlecht und hatte nachts immer etwas griffbereit.', 'Sieh dir den Nachttisch neben dem Bett im Schlafzimmer an.', 'Öffne die Schublade des Nachttischs im Schlafzimmer.'],
  ['Bei seinen Büchern. Eines davon war ihm besonders wichtig.', 'Im Regal im Schlafzimmer fällt ein rotes Buch auf.', 'Zieh das rote Buch im Schlafzimmerregal heraus – dahinter liegt die Karte.'],
  ['In der Werkstatt hat Elias ganze Nächte verbracht.', 'Der Schuppen steht rechts hinter der Hütte. Schau dir die Werkbank an.', 'Die Karte liegt offen auf der Werkbank im Schuppen.'],
  ['Bei Byte – Elias’ bestem Freund.', 'Links neben der Hütte steht eine kleine Hundehütte mit Bytes Namen.', 'Durchsuche die Hundehütte, indem du die Interaktionstaste gedrückt hältst.'],
  ['Unten am See. Elias war ein leidenschaftlicher Angler.', 'Am Ende des Stegs auf dem zugefrorenen See steht eine grüne Angelkiste.', 'Öffne die Angelkiste am Ende des Stegs – darin liegen die Karte und ein kleiner Schlüssel.'],
  ['Manche Dinge schließt man weg. Elias hatte einen Schreibtisch.', 'Die Schreibtischschublade im Arbeitszimmer ist abgeschlossen. Laut Tagebuch liegt der Schlüssel „beim Angeln“.', 'Hol den kleinen Messingschlüssel aus der Angelkiste am Steg und schließ damit die Schreibtischschublade auf.'],
  ['Was würde Elias wegsperren? Etwas Wertvolles – im Schlafzimmer.', 'Im Kleiderschrank steht ein Safe. Den Code verraten die Notiz in der Schreibtischschublade und das Poster im Arbeitszimmer.', 'Der Safe-Code ist 0301 – der 3. Januar, der Tag des Genesis-Blocks.'],
  ['Was man löscht, ist nicht immer weg …', 'Elias’ Computer hat einen Papierkorb.', 'Öffne am Computer den Papierkorb und darin die Datei wort_12.txt.'],
];

// ---------- Polaroids (optionale Erinnerungen) ----------
export const MEMORIES = [
  { id: 'm1', title: 'Silvester 2009', where: 'Esstisch', scene: 'sparkler',
    text: 'Wir beide auf der Veranda, Wunderkerzen in der Hand, Byte bellt das Feuerwerk unten im Tal an. Elias ruft: „Nächstes Jahr bin ich reich!“ Ich habe gelacht. Er auch.' },
  { id: 'm2', title: 'Byte, acht Wochen alt', where: 'Schlafzimmer', scene: 'puppy',
    text: 'Kaum größer als ein Schneeball. Auf der Rückseite, in Elias’ krakeliger Schrift: „Hat heute meinen Schal gefressen. Wir sind jetzt Freunde.“' },
  { id: 'm3', title: 'Block 57.043', where: 'Arbeitszimmer', scene: 'desk',
    text: 'Elias vor seinem Röhrenmonitor, Stirnlampe auf dem Kopf, Daumen hoch. Rückseite: „Meiner! 50 Coins. Niemandem erzählen.“ Er hat es allen erzählt.' },
  { id: 'm4', title: 'Der neue Generator', where: 'Schuppen', scene: 'generator',
    text: 'Gelb, laut, frisch ausgepackt. Rückseite: „Ab heute kein Kerzenlicht mehr.“ Darunter, kleiner: „Benzin nicht vergessen, du Idiot.“' },
  { id: 'm5', title: 'Eisstock, Februar 2010', where: 'Steg', scene: 'lake',
    text: 'Der See, spiegelglatt. Elias hat dreimal hintereinander verloren und schwört bis heute, das Eis sei schief gewesen.' },
  { id: 'm6', title: 'Das schiefe Vogelhaus', where: 'Veranda', scene: 'birdhouse',
    text: 'Sommer 2008. Drei blaue Daumen, ein Vogelhaus, das deutlich nach links hängt. Elias war stolz wie ein König. Die Meisen auch.' },
];

// ---------- Anrufbeantworter ----------
export const ANSWERING_MACHINE = [
  { t: '„Sie haben eine neue Nachricht. Empfangen am zweiten September.“', d: 3.6, sys: true },
  { t: 'Elias: „Hey … ich bin’s. Wenn du das hörst, läuft der Generator wieder. Gut gemacht.“', d: 5.2 },
  { t: 'Elias: „Ich wollte dich anrufen. Hab’s nicht geschafft. Du weißt ja, wie ich bin.“', d: 4.8 },
  { t: 'Elias: „Die Winter hier oben mit dir … das waren die besten. Ich hab’s dir nie gesagt.“', d: 5.2 },
  { t: 'Elias: „Die Wörter findest du. Du kennst mich besser als jeder andere.“', d: 4.6 },
  { t: 'Elias: „Und wenn du fertig bist – geh raus vor die Hütte und schau nach oben. Versprochen?“', d: 5.6 },
  { t: '„Ende der Nachricht.“', d: 2.4, sys: true },
];

// ---------- Erfolge ----------
export const ACHIEVEMENTS = [
  { id: 'fire', icon: '🔥', title: 'Ein Zuhause', desc: 'Zünde den Kamin an.' },
  { id: 'power', icon: '⚡', title: 'Es werde Licht', desc: 'Bring den Generator zum Laufen.' },
  { id: 'message', icon: '☎', title: 'Letzte Worte', desc: 'Hör dir die Nachricht auf dem Anrufbeantworter an.' },
  { id: 'safe1', icon: '🔐', title: 'Gedächtniskünstler', desc: 'Öffne den Safe beim ersten Versuch.' },
  { id: 'pass1', icon: '🐾', title: 'Bester Freund', desc: 'Melde dich beim ersten Versuch am Computer an.' },
  { id: 'notes', icon: '📜', title: 'Bücherwurm', desc: 'Lies alle Briefe, Notizen und Tagebuchseiten.' },
  { id: 'memories', icon: '📷', title: 'Fotoalbum', desc: 'Finde alle sechs Polaroids.' },
  { id: 'lake', icon: '❄', title: 'Dünnes Eis', desc: 'Geh bis in die Mitte des zugefrorenen Sees.' },
  { id: 'frozen', icon: '🥶', title: 'Frostbeule', desc: 'Lass dich draußen richtig durchfrieren.' },
  { id: 'finish', icon: '₿', title: 'Zwölf Wörter', desc: 'Stelle die Wallet wieder her.' },
  { id: 'aurora', icon: '✦', title: 'Himmelsfeuer', desc: 'Sieh das Nordlicht über der Alm.', secret: true },
  { id: 'nohints', icon: '🧭', title: 'Ohne Netz', desc: 'Beende das Spiel, ohne einen Hinweis zu benutzen.' },
  { id: 'speed', icon: '⏱', title: 'Eilig', desc: 'Beende das Spiel in unter 25 Minuten.' },
];
