// spiele.js — Store-Katalog, Rubrik „spiele“. Einträge: siehe README, Abschnitt „Eine App schreiben“.

const svg = (body) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

export default [
  {
    id: 'chess',
    name: 'Schach',
    tagline: 'Gegen den Computer oder zu zweit',
    category: 'Spiele',
    version: '1.0',
    colors: ['#8d93b8', '#3a3f66'],
    glyph: svg('<circle cx="12" cy="6.5" r="3"/><path d="M9.5 9.5h5c.2 3.4 2.4 5 2.9 8.500H6.600c.5-3.500 2.700-5.100 2.900-8.500z"/><path d="M5.500 21h13"/>'),
    keywords: 'schach chess brettspiel strategie figuren matt',
    description: 'Schach mit vollständigem Regelwerk: Rochade, en passant, Umwandlung, Patt und alle Remis-Regeln. Spiele gegen den Computer in drei Stärken oder zu zweit an einem Gerät. Die laufende Partie bleibt gespeichert.',
    features: ['Computergegner: Leicht, Mittel, Schwer', 'Ziehen per Klick, Drag & Drop oder Tastatur', 'Zugliste in deutscher Notation, Zug zurück', 'Erlaubte Felder, letzter Zug und Schach markiert', 'Brett drehen, Farbe frei wählbar'],
    privacy: [],
  },
  {
    id: 'sudoku',
    name: 'Sudoku',
    tagline: 'Zahlenrätsel in vier Stufen',
    category: 'Spiele',
    version: '1.0',
    colors: ['#5fd6c4', '#1a8f9c'],
    glyph: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="3.200"/><path d="M9.200 3.500v17M14.800 3.500v17M3.500 9.200h17M3.500 14.800h17"/><rect x="10.400" y="10.400" width="3.200" height="3.200" rx=".8" fill="currentColor" stroke="none"/>'),
    keywords: 'sudoku zahlen rätsel logik knobeln puzzle',
    description: 'Immer neue Sudokus mit garantiert eindeutiger Lösung – von Leicht bis Experte. Mit Notizen, Hinweisen, Rückgängig und optionaler Fehlerprüfung. Zeit, Bestzeiten und das laufende Rätsel werden gespeichert.',
    features: ['Vier Stufen, jedes Rätsel eindeutig lösbar', 'Notizen mit automatischer Bereinigung', 'Rückgängig, Wiederholen und Hinweise', 'Timer mit Pause und Bestzeiten je Stufe'],
    privacy: [],
  },
  {
    id: 'mines',
    name: 'Minenfeld',
    tagline: 'Aufdecken, ohne eine Mine zu treffen',
    category: 'Spiele',
    version: '1.0',
    colors: ['#ff8f6b', '#c8324e'],
    glyph: svg('<circle cx="12" cy="12.500" r="5.200"/><path d="M12 3.500v3.200M12 18.300v3.200M3 12.500h3.200M17.800 12.500H21M5.600 6.100l2.300 2.300M16.100 16.600l2.300 2.300M18.400 6.100l-2.300 2.300M7.900 16.600l-2.300 2.300"/><circle cx="10.300" cy="10.800" r="1.200" fill="currentColor" stroke="none"/>'),
    keywords: 'minen minenfeld logik fahne aufdecken knobeln',
    description: 'Der Logik-Klassiker in drei Größen. Der erste Klick ist immer sicher und öffnet eine Fläche; Zahlen verraten, wie viele Minen nebenan liegen. Mit Fahnen, Bestzeiten und Tastatursteuerung.',
    features: ['Drei Feldgrößen von 9 × 9 bis 30 × 16', 'Erster Klick ist immer sicher', 'Rechtsklick oder langes Drücken setzt Fahnen', 'Bestzeiten je Größe'],
    privacy: [],
  },
  {
    id: 'trail',
    name: 'Lichtspur',
    tagline: 'Sammle Funken, werde länger',
    category: 'Spiele',
    version: '1.0',
    colors: ['#7df0c8', '#2a6df4'],
    glyph: svg('<path d="M3.500 18.500h5.500a3 3 0 0 0 3-3v-4a3 3 0 0 1 3-3h1.500"/><circle cx="19.300" cy="8.500" r="1.900" fill="currentColor" stroke="none"/><path d="M19.300 3.500v1.200M19.300 12.300v1.200"/>'),
    keywords: 'lichtspur schlange snake arcade geschick funken',
    description: 'Ein leuchtendes Arcade-Spiel: Lenke die Lichtspur über das Raster und sammle Funken. Schnelle Folgen bauen einen Multiplikator auf, Sonderfunken bringen Zeitlupe, einen Geist-Durchgang oder kürzen die Spur.',
    features: ['Kombos für schnelle Funken-Serien', 'Sonderfunken: Zeitlupe, Geist, Schrumpfen', 'Zwei Arenen: feste Wände oder offener Rand', 'Drei Tempo-Stufen, Bestwert je Modus', 'Pfeiltasten, WASD oder Wischen'],
    privacy: [],
  },
  {
    id: 'solitaire',
    name: 'Patience',
    tagline: 'Klondike mit eigenem Kartenblatt',
    category: 'Spiele',
    version: '1.0',
    colors: ['#58c98b', '#157a5c'],
    glyph: svg('<rect x="3.800" y="6.500" width="9.500" height="13.500" rx="2.200" transform="rotate(-9 8.500 13.200)"/><rect x="10.700" y="4" width="9.500" height="13.500" rx="2.200" transform="rotate(7 15.500 10.800)"/><path d="M15.500 8.300l2 2.600-2 2.600-2-2.600z" fill="currentColor" stroke="none"/>'),
    keywords: 'patience solitaire solitär karten klondike kartenspiel',
    description: 'Die klassische Patience (Klondike): Lege alle Karten nach Farben geordnet auf die vier Grundstapel. Mit einer oder drei Karten vom Talon, Hinweisen, unbegrenztem Rückgängig und automatischem Fertigstellen.',
    features: ['Ziehen per Drag & Drop, Doppelklick legt ab', 'Eine oder drei Karten vom Talon', 'Hinweise und unbegrenztes Rückgängig', 'Punkte, Zeit und Statistik', 'Karten passen sich der Fenstergröße an'],
    privacy: [],
  },
  {
    id: 'shooter',
    name: 'Sperrzone',
    tagline: 'Taktischer 3D-Shooter mit Bots und Mehrspieler',
    category: 'Spiele',
    version: '1.0',
    colors: ['#9aa66a', '#2c3524'],
    glyph: svg('<circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/><circle cx="12" cy="12" r="1.300" fill="currentColor" stroke="none"/>'),
    keywords: 'sperrzone shooter ego 3d ballern schiessen schießen fps taktik bots mehrspieler multiplayer online deathmatch herrschaft',
    description: 'Ein Shooter aus der Ich-Perspektive, der komplett im Browser entsteht: zwei Karten, sieben Waffen, drei Spielmodi und Gegner, die Wege suchen, Deckung nutzen und Granaten werfen. Spiele allein mit und gegen Bots oder lade Freunde ein – die Partie läuft direkt von Gerät zu Gerät, ohne Server. Abschüsse bringen Erfahrung, neue Ränge schalten Waffen frei. Braucht Maus und Tastatur.',
    features: ['Team-Deathmatch, Frei für alle und Herrschaft', 'Karten „Frachthof“ und „Oase“ mit Innenräumen, Treppen und Dächern', 'Sieben Waffen mit Rückstoß, Kimme und Korn, Zielfernrohr', 'Bots in drei Schwierigkeitsstufen', 'Mehrspieler über Einladungscodes für bis zu acht Spieler', 'Radar, Abschussserien, Punktetafel, Laufbahn mit Rängen', 'Alles im Code erzeugt: Grafik, Karten und Klang'],
    privacy: ['Mehrspieler: Verbindung direkt zwischen den Geräten (WebRTC)', 'Beim Eröffnen oder Beitreten hilft stun.l.google.com, die Geräte zu finden'],
  },
  {
    id: 'glimmer',
    name: 'Glimmertal',
    tagline: 'Zu zweit ein Tal wieder zum Leuchten bringen',
    category: 'Spiele',
    version: '1.2',            // gleich VERSIONS.app in store/apps/glimmer/versions.js
    colors: ['#ffd27a', '#2f7d6b'],
    // geteilter Glimmstein
    glyph: svg('<path d="M11.300 3.200 6.500 8.800l4.800 11.600zM12.700 3.200l4.800 5.600-4.800 11.600z"/><path d="M6.500 8.800h4.800M12.700 8.800h4.800"/><path d="M3.200 5.200l1.400 1M20.800 5.200l-1.400 1"/>'),
    keywords: 'glimmertal glimmer koop zu zweit blockwelt bauen hof farm dorf abenteuer geschichte mehrspieler',
    description: 'Ein Koop-Spiel für genau zwei: Nach einer Bruchlandung übernehmt ihr einen verwilderten Hof in einem Tal, dessen Licht erlischt – und baut euch eine Welt aus Blöcken. Die Geschichte führt in sieben Kapiteln vom Altwald über Spiegelsee, Tiefmine und Dämmermoor zu den Himmelsinseln, wo ihr das Herz des Tals wieder entzündet. Den Wächtern begegnet ihr friedlich oder im Kampf, und fünf Gaben der Former begleiten euch nach Hause: Linien und Flächen bauen, Quellen setzen, Gelände formen, Lichtsaat pflanzen, Bauwerke kopieren und spiegeln. Am Hof Weidenhang wachsen vierzig Pflanzen durch vier Jahreszeiten, in der Küche entstehen Gerichte mit eigenen Stärken, und aus über hundert Blockarten mit Möbeln, Lampen und Farben wird euer Zuhause. Der Kiesweg führt nach Lindhain zu zwölf Bewohnern mit eigenen Tagesabläufen, Aufträgen, Läden und einem Fest in jeder Jahreszeit. Nachts ziehen Schatten auf, die ihr mit Licht fernhaltet oder gemeinsam vertreibt. Wer mag, schaltet die Gefahr im Tagebuch mit „Friedlich“ ab. Nach dem Abspann geht das Jahr weiter, mit Nebengeschichten, Glimmerwesen und einer Wildnis voller Seen, Ruinen und Schatzkisten. Im Baumeister könnt ihr Hof und Dorf bearbeiten und eure Entwürfe zu zweit besuchen.',
    features: ['Welten anlegen, dauerhaft speichern und als Datei weitergeben', 'Zu zweit über Einladungscodes, direkt von Gerät zu Gerät', 'Geschichte in sieben Kapiteln mit fünf Former-Gaben, friedlich oder im Kampf', 'Hofleben: 40 Pflanzen, Jahreszeiten, Wetter, Tiere, Bienen und Wasser', 'Herstellen, Kochen mit Stärken und Verkaufen über die Versandkiste', 'Über 100 Blockarten mit Möbeln, Lampen und Farben', 'Lindhain mit Gesprächen, Aufträgen, Dorfläden und vier Festen', 'Freies Formen: Bauwerke kopieren, drehen und spiegeln', 'Karte mit eigenen Markierungen, Tagebuch und Inschriften der Wildnis', 'Figuren mit Namen und Kleidung, Gesten, Bauvorschläge und Fotos', 'Tag und Nacht in wählbarer Länge, Laternen, Schulterkamera und Ich-Sicht', 'Gefahr bei Nacht, abschaltbar über „Friedlich“', 'Glimmerwesen als Begleiter nach dem Finale', 'Klänge und Musik aus Code, je Ort eine eigene Musik', 'Eigene Stimmen für Bewohner und Wächter', 'Szenen der Geschichte gemeinsam ansehen, im Tagebuch noch einmal', 'Maus und Tastatur oder Touch', 'Baumeister: Hof und Lindhain umbauen, Entwurf sichern, exportieren und als Testwelt öffnen', 'Hofprobe: Fadenlicht, Saatgut und das erste Beet zu zweit'],
    privacy: ['Zu zweit: Verbindung direkt zwischen den Geräten (WebRTC)', 'Beim Eröffnen oder Beitreten hilft stun.l.google.com, die Geräte zu finden'],
    // Ersetzt beim Entfernen den Standardsatz „… Daten werden gelöscht“: Welten und Entwürfe liegen in einer eigenen Datenbank und bleiben.
    keeps: 'Die App wird entfernt, eure Welten und Baumeister-Entwürfe bleiben auf diesem Gerät. Lädst du Glimmertal wieder, sind sie noch da. Willst du sie loswerden, lösche sie vorher im Startmenü des Spiels.',
    // Jede ausgelieferte Datei unter store/apps/glimmer/ steht hier (auch Worker und später geladene Inhalte).
    parts: ['glimmer/versions.js', 'glimmer/session.js', 'glimmer/state.js', 'glimmer/stage.js', 'glimmer/play.js', 'glimmer/poses.js', 'glimmer/hof.js', 'glimmer/ui/start.js', 'glimmer/ui/fullscreen.js', 'glimmer/ui/input.js', 'glimmer/ui/hud.js', 'glimmer/ui/item-icons.js', 'glimmer/ui/item-info.js', 'glimmer/ui/pixels.js', 'glimmer/ui/theme.js', 'glimmer/ui/valley.js', 'glimmer/ui/lobby.js', 'glimmer/ui/avatar.js', 'glimmer/ui/photo.js', 'glimmer/ui/patch.js', 'glimmer/ui/compass.js', 'glimmer/ui/invite.js', 'glimmer/ui/panels.js', 'glimmer/ui/village.js', 'glimmer/ui/journal.js', 'glimmer/ui/credits.js', 'glimmer/ui/controls.js', 'glimmer/ui/chapter-card.js',
      'glimmer/net/protocol.js', 'glimmer/net/invite.js', 'glimmer/net/peer.js', 'glimmer/net/sync.js',
      'glimmer/save/db.js', 'glimmer/save/drafts.js', 'glimmer/save/codec.js', 'glimmer/save/migrations.js', 'glimmer/save/lift.js', 'glimmer/save/content-6/index.js', 'glimmer/save/content-6/p2.js', 'glimmer/save/content-6/g15.js', 'glimmer/save/content-6/g6.js', 'glimmer/save/content-6/w1.js', 'glimmer/save/content-6/w3.js', 'glimmer/save/content-6/g2.js', 'glimmer/save/world-store.js', 'glimmer/save/backup.js',
      'glimmer/place-format.js', 'glimmer/builder/draft.js', 'glimmer/builder/editor.js', 'glimmer/content/places/weidenhang.js', 'glimmer/content/places/stollen.js', 'glimmer/content/places/lindhain.js', 'glimmer/content/people/index.js', 'glimmer/content/people/folgejahr.js', 'glimmer/content/people/lines.js',
      'glimmer/content/blocks.js', 'glimmer/content/catalog.js', 'glimmer/content/looks.js', 'glimmer/content/gestures.js', 'glimmer/content/items.js', 'glimmer/content/thread.js', 'glimmer/content/farm.js', 'glimmer/content/recipes.js', 'glimmer/content/chapters/fadenprobe.js',
      'glimmer/content/chapters/besuch.js', 'glimmer/content/chapters/prolog.js', 'glimmer/content/chapters/altwald.js', 'glimmer/content/places/altwald.js', 'glimmer/sim/encounters.js', 'glimmer/sim/puzzles.js',
      'glimmer/content/chapters/spiegelsee.js', 'glimmer/content/places/spiegelsee.js',
      'glimmer/content/chapters/kammgebirge.js', 'glimmer/content/places/kammgebirge.js',
      'glimmer/content/chapters/daemmermoor.js', 'glimmer/content/chapters/folgejahr.js', 'glimmer/content/places/daemmermoor.js',
      'glimmer/content/chapters/finale.js', 'glimmer/content/places/himmelsinseln.js', 'glimmer/sim/wild.js', 'glimmer/content/lore.js', 'glimmer/content/creatures.js', 'glimmer/sim/creatures.js', 'glimmer/sim/map.js', 'glimmer/content/people/unlocks.js', 'glimmer/sim/finds.js', 'glimmer/content/people/festschmuck.js', 'glimmer/content/people/festbeitrag.js', 'glimmer/content/people/builds.js', 'glimmer/content/people/wishes.js',
      'glimmer/world/coords.js', 'glimmer/world/terrain.js', 'glimmer/world/features.js', 'glimmer/world/chunks.js', 'glimmer/world/light.js', 'glimmer/world/collision.js',
      'glimmer/sim/actions.js', 'glimmer/sim/movement.js', 'glimmer/sim/forecast.js', 'glimmer/sim/inventory.js', 'glimmer/sim/clock.js', 'glimmer/sim/building.js', 'glimmer/sim/thread.js', 'glimmer/sim/farm.js', 'glimmer/sim/story.js',
      'glimmer/sim/water.js', 'glimmer/sim/crafting.js', 'glimmer/sim/trade.js', 'glimmer/sim/village.js',
      'glimmer/audio/context.js', 'glimmer/audio/tones.js', 'glimmer/audio/tone-worker.js', 'glimmer/audio/tone-render.js', 'glimmer/audio/weather.js', 'glimmer/audio/sounds.js', 'glimmer/audio/music.js', 'glimmer/audio/speech.js', 'glimmer/audio/voice.js', 'glimmer/content/voices.js', 'glimmer/vendor/klatt-syn.js',
      'glimmer/scene/format.js', 'glimmer/scene/cast.js', 'glimmer/scene/shots.js', 'glimmer/scene/timeline.js', 'glimmer/scene/setting.js', 'glimmer/scene/list.js', 'glimmer/scene/picture.js', 'glimmer/scene/player.js',
      'glimmer/sim/scenes.js', 'glimmer/ui/scene.js', 'glimmer/finale.js', 'glimmer/ui/ride.js', 'glimmer/render/props/scene.js', 'glimmer/render/props/fest.js', 'glimmer/content/scenes/index.js',
      // Szenen B · Vorlagen und Prolog
      'glimmer/content/scenes/gabe.js', 'glimmer/content/scenes/gebiet.js', 'glimmer/content/scenes/umarmung.js',
      'glimmer/content/scenes/absturz.js', 'glimmer/content/scenes/empfang.js', 'glimmer/content/scenes/glimmstein.js', 'glimmer/content/scenes/lindhain.js',

      // Szenen C · Altwald
      'glimmer/content/scenes/altwald-stille.js', 'glimmer/content/scenes/altwald-bruecke.js', 'glimmer/content/scenes/altwald-erwachen.js', 'glimmer/content/scenes/altwald-vogelrufe.js', 'glimmer/content/scenes/altwald-heimkehr.js',

      // Szenen D · Spiegelsee
      'glimmer/content/scenes/spiegelsee-nachricht.js', 'glimmer/content/scenes/spiegelsee-schleuse.js', 'glimmer/content/scenes/spiegelsee-waechter.js', 'glimmer/content/scenes/spiegelsee-glocke.js', 'glimmer/content/scenes/spiegelsee-heimkehr.js',

      // Szenen E · Kammgebirge
      'glimmer/content/scenes/kammgebirge-tiefmine.js', 'glimmer/content/scenes/kammgebirge-gatter.js', 'glimmer/content/scenes/kammgebirge-herz.js', 'glimmer/content/scenes/kammgebirge-heimkehr.js',

      // Szenen F · Dämmermoor
      'glimmer/content/scenes/daemmermoor-rufe.js', 'glimmer/content/scenes/daemmermoor-irrlicht.js', 'glimmer/content/scenes/daemmermoor-heimweg.js', 'glimmer/content/scenes/daemmermoor-heimkehr.js',

      // Szenen G · Finale
      'glimmer/content/scenes/finale-ballonfahrt.js',
      'glimmer/content/scenes/finale-windharfen.js',
      'glimmer/content/scenes/finale-sturmwaechter.js',
      'glimmer/content/scenes/finale-versoehnung.js',
      'glimmer/content/scenes/finale-stein.js',
      'glimmer/content/scenes/finale-tal.js',

      // Szenen H · Feste im Jahr danach
      'glimmer/content/scenes/fest-fruehling.js', 'glimmer/content/scenes/fest-sommer.js', 'glimmer/content/scenes/fest-herbst.js', 'glimmer/content/scenes/fest-winter.js',

      // Szenen I · Nebengeschichten der Bewohner
      'glimmer/content/scenes/neben-hedda.js', 'glimmer/content/scenes/neben-ole.js', 'glimmer/content/scenes/neben-pim.js',
      'glimmer/content/scenes/neben-rosweth.js', 'glimmer/content/scenes/neben-mira.js', 'glimmer/content/scenes/neben-fabius.js',
      'glimmer/content/scenes/neben-jorin.js', 'glimmer/content/scenes/neben-jorin-hof.js', 'glimmer/content/scenes/neben-brannik.js', 'glimmer/content/scenes/neben-lotte.js',
      'glimmer/content/scenes/neben-anselm.js', 'glimmer/content/scenes/neben-gerda.js', 'glimmer/content/scenes/neben-selma.js', 'glimmer/content/scenes/dorf-bild.js',

      'glimmer/render/mesh.js', 'glimmer/render/mesh-worker.js', 'glimmer/render/atlas.js', 'glimmer/render/actors.js',
      'glimmer/render/camera.js', 'glimmer/render/renderer.js', 'glimmer/render/sky.js', 'glimmer/render/figure.js'],
  },
];
