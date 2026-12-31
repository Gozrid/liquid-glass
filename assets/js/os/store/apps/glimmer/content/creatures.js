// creatures.js — Glimmertal 7K: Schatten, Wesen der Gegenden, Waffen und die Maße für Gefahr und Kampf (technik.md 16.8).
// Eigentümer: Gefahr und Kampf (7K). Rein, keine Importe, nur Daten und kleine Abfragen. Kennungen stehen in Spielständen
// (records.creature[…].kind, Inventare): Tabellen wachsen nur am Ende, keine Kennung wird umbenannt oder entfernt.
//
// COMBAT                  Maße (Ticks bei 20 Schritten je Sekunde, Längen in Blöcken), siehe Kommentare unten
// CREATURES               [CreatureDef…] in fester Reihenfolge, creatureDef(kind) → Definition oder null
//   CreatureDef = { id, name, where: 'shadow' | Orts-ID, behavior, shy, hp, speed, notice, touch: { kraft, mut } | null,
//                   max, every, time: 'night' | 'day' | 'any', size: { r, h }, lift, calmAfter?: [chapterId, stepId],
//                   loot: { [itemId]: Anzahl } | null }
//     where     'shadow': nachts im Freien und in Höhlen überall außerhalb von Licht; sonst nur in der Ortsbox dieser Gegend
//     behavior  'drift' schwebt heran, berührt, weicht zurück · 'follow' folgt neugierig mit Abstand, berührt nie
//               'charge' bleibt am Bau und rennt kurz auf Nahe zu · 'hop' hüpft in Bögen heran · 'swoop' kreist und stößt herab
//     shy       scheut Licht: betritt keinen Lichtkreis einer gehaltenen Laterne (bleibt am Rand und verliert die Lust)
//     hp        Leben. Jeder Schlag nimmt damage der Waffe, bei 0 löst es sich auf (Schatten) oder trollt sich (Wesen)
//     touch     null: freundlich, berührt nie und ist kein Ziel für Schläge
//     loot      was es zurücklässt, für die Figur, die den letzten Schlag setzt (Schatten auch beim Heimleuchten)
//     speed     Blöcke je Sekunde · notice  bemerkt Figuren in diesem Abstand · max  höchstens so viele dieser Art
//     every     Entstehungschance je Überlegung und Figur 1 / every · size  Trefferkörper (Radius, Höhe über pos)
//     lift      Schwebehöhe der Darstellung über dem Fußpunkt (0 für Läufer)
//     calmAfter  nach diesem abgeschlossenen Kapitelschritt (Wächter beruhigt) folgt das Wesen nur noch freundlich
// WEAPONS                 [WeaponDef…], HAND für leere Hände, weaponDef(id) → Definition (null → HAND) oder null (unbekannt)
//   WeaponDef = { id, name, reach, tempo, damage, shy?, kraft, push, area?, light? }
//     reach   Auge bis Wesenmitte · tempo  Ticks bis zum nächsten Schlag · damage  Treffer je Schlag (shy: gegen Lichtscheue)
//     kraft   Kraft je Schlag · push  Rückstoß in Blöcken · area  wirkt auf alle Wesen in diesem Umkreis der Figur
//     light   Lichtkreis, wenn die Waffe gehalten wird (combat.carry)
// CARRY_LIGHT             { [itemId]: Radius }   gehaltene Lichter, die Lichtscheue fernhalten
// FUNKE                   'item.glimmer.funke', bleibt von einem aufgelösten Schatten
// COMBAT_ITEMS            [ItemDef…] am Ende von GOODS (content/recipes.js): Waffen (Art 'tool') und Glimmerfunke ('material')
// KRAFT_TABLE             { hit: { [weaponId|'hand']: Kraft }, touched: { [kind]: Kraft }, wake }   die Krafttabelle als Daten

export const COMBAT = Object.freeze({
  THINK: 40,          // Ticks zwischen zwei Überlegungen der Gastgeberin (2 s); nur dann kann eine Revision entstehen
  LEG: 40,            // Dauer eines gewöhnlichen Wegstücks in Ticks
  MAX: 6,             // höchstens so viele Wesen zugleich in der Welt
  NEAR: 40,           // ein Wesen, das weiter als so weit von beiden Figuren entfernt ist, löst sich auf
  SPAWN_MIN: 8,       // kleinster Abstand des Entstehungsorts zu jeder Figur
  SPAWN_MAX: 13,      // größter Abstand des Entstehungsorts zur auslösenden Figur
  LIFE: 1200,         // so lange (60 s) bleibt ein unbeschäftigtes Wesen, danach geht es
  LIGHT_SAFE: 7,      // ab diesem lokalen Licht (Laterne, Lichtsaat, Lampen) betritt kein Wesen die Zelle
  NIGHT_FROM: 1260,   // 21:00 · Nacht bis zum Ende des Spieltags (02:00), wie die Hofschatten in hof.js
  CAVE_SKY: 6,        // Himmelslicht höchstens so hoch und eine feste Decke über dem Kopf: Höhle
  TOUCH: 1.5,         // Abstand Wesenmitte bis Körpermitte einer Figur, ab dem ein Wesen sie am Ende eines Wegstücks berührt
  REST: 160,          // nach einer Berührung berührt dieses Wesen so lange nicht (8 s)
  REST_HIT: 30,       // nach einem Treffer nur so lange nicht (1,5 s). Eine längere Pause nach einer Berührung bleibt
  TOUCHES: 2,         // nach so vielen Berührungen hat ein Wesen genug gespielt und zieht sich zurück
  WARY: 3,            // so viele Wegstücke am Rand eines Lichtkreises oder vor einer Wand, dann verliert ein Wesen die Lust
  STUCK: 0.5,         // kommt ein schwebendes Wesen vor einer Wand weniger weit voran, zählt das Wegstück dazu
  MUT_MAX: 5,         // Mut einer Figur; jede Berührung kostet Mut, bei 0 fällt sie
  MUT_REGEN: 400,     // je 20 s ohne Berührung kehrt ein Mut zurück (aus Uhr und Datensatz abgeleitet, ohne Revision)
  REVIVE_WINDOW: 600, // 30 s lang kann die Partnerin mit dem Faden wiederbeleben
  REVIVE_MUT: 2,      // Mut nach dem Wiederbeleben
  WAKE_COST: 15,      // Kraft, die das Aufwachen zu Hause kostet
  LIT: 2,             // so viele Überlegungen in Folge im Licht eines Glimmerfadens, dann findet ein Schatten heim (G16)
  KNOCK: 12,          // Dauer eines Rückstoßes in Ticks
  SHADOW_CALM: 2,     // nach beruhigter Moorwächterin entstehen Schatten so viel seltener
});

const freeze = (v) => Object.freeze(v);
const creature = (def) => freeze({ calmAfter: null, lift: 0, time: 'any', ...def, size: freeze(def.size), touch: def.touch && freeze(def.touch), loot: def.loot ? freeze(def.loot) : null });

export const FUNKE = 'item.glimmer.funke';

/** Wesen in fester Reihenfolge. Nur anhängen. */
export const CREATURES = freeze([
  creature({ id: 'schatten', name: 'Schatten', where: 'shadow', behavior: 'drift', shy: true, hp: 4, speed: 3, notice: 12,
    touch: { kraft: 3, mut: 1 }, max: 3, every: 7, time: 'night', size: { r: 0.45, h: 1.2 }, lift: 0.9, loot: { [FUNKE]: 1 } }),
  creature({ id: 'moosling', name: 'Moosling', where: 'altwald', behavior: 'follow', shy: false, hp: 2, speed: 2.4, notice: 8,
    touch: null, max: 2, every: 4, time: 'day', size: { r: 0.35, h: 0.6 } }),
  creature({ id: 'dornigel', name: 'Dornigel', where: 'altwald', behavior: 'charge', shy: false, hp: 5, speed: 5, notice: 5,
    touch: { kraft: 4, mut: 1 }, max: 1, every: 5, size: { r: 0.4, h: 0.55 }, calmAfter: freeze(['altwald', 'waechter']), loot: { 'item.crop.thyme': 2 } }),
  creature({ id: 'nebelkroete', name: 'Nebelkröte', where: 'spiegelsee', behavior: 'hop', shy: false, hp: 4, speed: 3, notice: 6,
    touch: { kraft: 2, mut: 1 }, max: 2, every: 4, size: { r: 0.4, h: 0.5 }, calmAfter: freeze(['spiegelsee', 'waechter']), loot: { 'item.crop.mint': 1 } }),
  creature({ id: 'steinkaefer', name: 'Steinkäfer', where: 'kammgebirge', behavior: 'charge', shy: false, hp: 7, speed: 4, notice: 5,
    touch: { kraft: 5, mut: 1 }, max: 2, every: 5, size: { r: 0.5, h: 0.6 }, calmAfter: freeze(['kammgebirge', 'waechter']), loot: { 'block.ore_copper': 1 } }),
  creature({ id: 'nebelfalter', name: 'Nebelfalter', where: 'daemmermoor', behavior: 'swoop', shy: false, hp: 3, speed: 4, notice: 7,
    touch: { kraft: 3, mut: 1 }, max: 2, every: 4, size: { r: 0.45, h: 0.5 }, lift: 2.2, calmAfter: freeze(['daemmermoor', 'waechterin']), loot: { [FUNKE]: 1 } }),
  creature({ id: 'boeenspatz', name: 'Böenspatz', where: 'himmelsinseln', behavior: 'swoop', shy: false, hp: 3, speed: 5, notice: 7,
    touch: { kraft: 2, mut: 1 }, max: 2, every: 4, size: { r: 0.35, h: 0.4 }, lift: 2.6, calmAfter: freeze(['finale', 'krone']), loot: { 'item.seed.sunflower': 1 } }),
]);

const BY_KIND = new Map(CREATURES.map((c) => [c.id, c]));
export const creatureDef = (kind) => (typeof kind === 'string' && BY_KIND.get(kind)) || null;

const weapon = (def) => freeze({ shy: def.damage, push: 1, ...def });
/** Leere Hände: kurz, schwach, scheucht nur. */
export const HAND = weapon({ id: null, name: 'Hand', reach: 2, tempo: 16, damage: 1, kraft: 1, push: 1.5 });
/** Waffen in fester Reihenfolge. Nur anhängen. */
export const WEAPONS = freeze([
  weapon({ id: 'item.weapon.staff', name: 'Wanderstab', reach: 3.2, tempo: 14, damage: 2, kraft: 1, push: 3 }),
  weapon({ id: 'item.weapon.sword.copper', name: 'Kupferschwert', reach: 2.8, tempo: 8, damage: 3, kraft: 2, push: 1.2 }),
  weapon({ id: 'item.weapon.sling', name: 'Schleuder', reach: 14, tempo: 24, damage: 2, kraft: 2, push: 0.8 }),
  weapon({ id: 'item.weapon.lantern', name: 'Glimmerlaterne', reach: 4.5, tempo: 30, damage: 0, shy: 4, kraft: 3, push: 2.5, area: 4.5, light: 4.5 }),
]);
const WEAPON_BY_ID = new Map(WEAPONS.map((w) => [w.id, w]));
/** null → HAND, bekannte Kennung → Waffe, sonst null. */
export const weaponDef = (id) => (id === null ? HAND : (typeof id === 'string' && WEAPON_BY_ID.get(id)) || null);

/** Gehaltene Lichter und ihr Lichtkreis (Laterne aus der Blocktabelle, Glimmerlaterne). */
export const CARRY_LIGHT = freeze({ 'block.lantern': 3.5, 'item.weapon.lantern': 4.5 });

/** Gegenstände für content/items.js (technik.md 10.1). Waffen tragen die Art 'tool' und erscheinen bei den Werkzeugen.
 *  Wie jedes Werkzeug sind sie unverkäuflich (Korrekturen H1), nur der Glimmerfunke hat einen Preis. */
export const COMBAT_ITEMS = freeze([
  freeze({ id: 'item.weapon.staff', name: 'Wanderstab', color: freeze([168, 120, 72]), kind: 'tool' }),
  freeze({ id: 'item.weapon.sword.copper', name: 'Kupferschwert', color: freeze([206, 128, 82]), kind: 'tool' }),
  freeze({ id: 'item.weapon.sling', name: 'Schleuder', color: freeze([186, 150, 96]), kind: 'tool' }),
  freeze({ id: 'item.weapon.lantern', name: 'Glimmerlaterne', color: freeze([255, 214, 120]), kind: 'tool' }),
  freeze({ id: FUNKE, name: 'Glimmerfunke', color: freeze([186, 168, 255]), kind: 'material', sell: 12 }),
]);

/** Die Krafttabelle aus Waffen, Wesen und Aufwachen, für Bericht, Tagebuch und HUD. */
export const KRAFT_TABLE = freeze({
  hit: freeze(Object.fromEntries([['hand', HAND.kraft], ...WEAPONS.map((w) => [w.id, w.kraft])])),
  touched: freeze(Object.fromEntries(CREATURES.filter((c) => c.touch).map((c) => [c.id, c.touch.kraft]))),
  wake: COMBAT.WAKE_COST,
});

/**
 * Wächter nach Begegnungskennung: Aussehen (render/actors.js), Kampf (W2) und Rätsel (G10). Unbekannte Kennungen: neutraler Steinwächter.
 *   er, dem      „Er“ oder „Sie“ · der Name im Dativ für die Frage „Wie helft ihr …?“
 *   fight = { schale, zone, warn, offen, kurz, kraft, laterne, beide? }   sim/encounters.js · createGuardianSystem
 *     schale  Schaden, der eine Runde gewinnt · warn Ticks der Warnung · offen Ticks, in denen sein Licht freiliegt, kurz: wenn der Schlag die
 *     Zielfigur traf · kraft Kraft je Treffer · laterne Schaden der Glimmerlaterne · beide: In der letzten Runde müssen beide treffen
 *     zone    { kind: 'kreis', r } um die Zielfigur · 'ring' um ihn selbst · 'bahn' (halbe Breite b, Länge l) durch die Zielfigur · 'kreise' um beide
 *   riddle = { answers: { [antwort]: Beschriftung }, wrong: { [antwort]: sein Satz }, calm: { kind, text } }   Szenen und Tagebuch lesen dieselben Texte
 *     calm.kind  was die beiden nach der richtigen Antwort tun (sim/encounters.js · calmHolds)
 */
const guardian = ({ fight, riddle, body, accent, glow, ...def }) => freeze({ ...def, body: freeze(body), accent: freeze(accent), glow: freeze(glow),
  fight: freeze({ laterne: 2, beide: false, ...fight, zone: freeze(fight.zone) }),
  riddle: freeze({ answers: freeze(riddle.answers), wrong: freeze(riddle.wrong), calm: freeze(riddle.calm) }) });
export const GUARDIANS = freeze({
  wurzelwaechter: guardian({ name: 'Wurzelwächter', er: 'Er', dem: 'dem Wurzelwächter', body: [110, 92, 66], accent: [96, 158, 78], glow: [196, 240, 150], height: 2.8,
    fight: { schale: 3, zone: { kind: 'kreis', r: 2.2 }, warn: 44, offen: 100, kurz: 60, kraft: 3 },
    riddle: { answers: { trennen: 'Trennen', verbinden: 'Verbinden', begiessen: 'Begießen' },
      wrong: { trennen: 'Noch ein Schnitt? Ich bestehe nur noch aus Schnitten.', begiessen: 'Wasser habe ich genug. Es ist das Licht, das den Riss nicht überquert.' },
      calm: { kind: 'faden', text: 'Spannt den Faden über den Riss vor ihm und haltet ihn.' } } }),
  schleusenwaechter: guardian({ name: 'Schleusenwächter', er: 'Er', dem: 'dem Schleusenwächter', body: [92, 120, 150], accent: [120, 186, 214], glow: [170, 230, 255], height: 2.7,
    fight: { schale: 4, zone: { kind: 'ring', r: 4 }, warn: 44, offen: 100, kurz: 60, kraft: 3 },
    riddle: { answers: { 'wasser-stauen': 'Das Tor schließen', 'mauer-erhoehen': 'Die Mauer erhöhen', 'wasser-ableiten': 'Das Wasser ableiten' },
      wrong: { 'wasser-stauen': 'Wer das Wasser einsperrt, macht es zornig.', 'mauer-erhoehen': 'Die Mauer war schon hoch. Sie steht jetzt auf dem Grund.' },
      calm: { kind: 'seiten', text: 'Macht dem Wasser Platz: eine links, eine rechts von ihm.' } } }),
  steinwaechter: guardian({ name: 'Steinwächter', er: 'Er', dem: 'dem Steinwächter', body: [128, 128, 136], accent: [116, 178, 169], glow: [170, 255, 236], height: 3,
    fight: { schale: 4, zone: { kind: 'bahn', b: 1.2, l: 9 }, warn: 40, offen: 90, kurz: 55, kraft: 4 },
    riddle: { answers: { belasten: 'Belasten', entlasten: 'Entlasten', festhalten: 'Festhalten' },
      wrong: { belasten: 'Schwerer? Ich trage seit hundert Wintern.', festhalten: 'Ihr haltet mich, und der Fels bleibt liegen.' },
      calm: { kind: 'nah', text: 'Tretet beide dicht heran und nehmt ihm den Stein ab.' } } }),
  moorwaechterin: guardian({ name: 'Moorwächterin', er: 'Sie', dem: 'der Moorwächterin', body: [88, 78, 118], accent: [150, 138, 196], glow: [255, 220, 150], height: 2.6,
    fight: { schale: 4, zone: { kind: 'kreise', r: 2 }, warn: 40, offen: 90, kurz: 55, kraft: 3, laterne: 4 },
    riddle: { answers: { verbergen: 'Verbergen', rufen: 'Rufen', heimleuchten: 'Heimleuchten' },
      wrong: { verbergen: 'Dunkler noch? Dann finde ich nie hinaus.', rufen: 'Ich höre euch von überall. Der Nebel wirft jede Stimme zurück.' },
      calm: { kind: 'faeden', text: 'Leuchtet ihr mit beiden Fäden den Weg.' } } }),
  sturmwaechter: guardian({ name: 'Sturmwächter', er: 'Er', dem: 'dem Sturmwächter', body: [150, 160, 190], accent: [226, 232, 246], glow: [200, 220, 255], height: 3.2,
    fight: { schale: 4, zone: { kind: 'kreise', r: 1.8 }, warn: 38, offen: 80, kurz: 50, kraft: 4, beide: true },
    riddle: { answers: { zusammenstehen: 'Zusammenstehen', vorauseilen: 'Vorauseilen', warten: 'Warten' },
      wrong: { vorauseilen: 'Eine kam an. Eine wehte davon. So war es immer.', warten: 'Der Sturm wartet auch.' },
      calm: { kind: 'zusammen', text: 'Stellt euch dicht zusammen und bleibt stehen.' } } }),
});
