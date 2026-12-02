// fadenprobe.js — Glimmertal: das Kapitel der Hofprobe (1K) als reine Daten. Eigentümer: Geschichte (G), technik.md 10.4.
//
// Reine Daten: keine Importe, bei jedem Laden identisch, tief eingefroren. Prüfung und Ablauf: sim/story.js.
// Standard-Export: das Kapitel. Dazu HOFPROBE_ORIGIN, der Ursprung des Orts 'hofprobe' in der Welt.
//
//   Chapter = { id, format: 1, name, world, steps: [Step…] }
//   world   = { name, seed, places: [{ origin, place: PlaceV1 }], startItems, abilities }
//   Step    = { id, title, text: { both, light?, fetch? }, when: Cond oder null, next: stepId oder null, mark?: { placeId, anchorId } }
//
// Ort 'hofprobe' (Größe 23 × 8 × 12, Ursprung [-10,13,1]): legt sich über Weidenhang und den Probestollen und setzt nur
// eine Zelle, das Saatgutbündel an der Westwand der Nische. Alles andere lässt er stehen. Seine Anker zeigen die Ziele:
//
//   Welt          lokal         Anker / Zelle
//   [4,13,12]     [14,0,11]     Saatgutbündel (block.seeds), westlichste Zelle der Nische, steht auf dem Felsboden y 12
//   [5,13,12]     [15,0,11]     saatgut   Standplatz direkt östlich des Bündels
//   [12,13,11]    [22,0,10]     licht     Standplatz im Westgang, von hier reicht die Sichtlinie zur Ostseite des Bündels
//   [-10,20,1]    [0,7,0]       beet      über der Mitte des Beets von Weidenhang (Grasfelder x −12…−8, y 19, z −1…4)
//
// Texte: je höchstens 120 Zeichen, ohne Tastennamen. both gilt, wenn kein Faden aktiv ist, light für die Halterin,
// fetch für die andere (technik.md 10.4).

/** Ursprung des Orts 'hofprobe' in der Welt. */
export const HOFPROBE_ORIGIN = Object.freeze([-10, 13, 1]);

const freeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
  return v;
};

const [OX, OY, OZ] = HOFPROBE_ORIGIN;
const local = ([x, y, z]) => [x - OX, y - OY, z - OZ];

const SEEDS = [4, 13, 12];                                   // Saatgutbündel in Weltkoordinaten

const place = {
  format: 1,
  id: 'hofprobe',
  size: [23, 8, 12],
  palette: ['block.air', 'block.seeds'],
  cells: [[...local(SEEDS), 1]],
  anchors: [                                                 // nach ID sortiert, wie validatePlace sie liefert
    { id: 'beet', kind: 'path', pos: local([-10, 20, 1]) },
    { id: 'licht', kind: 'path', pos: local([12, 13, 11]) },
    { id: 'saatgut', kind: 'path', pos: local([5, 13, 12]) },
  ],
};

export default freeze({
  id: 'fadenprobe',
  format: 1,
  name: 'Hofprobe',
  world: {
    name: 'Hofprobe',
    seed: 20261203,
    places: [{ origin: [...HOFPROBE_ORIGIN], place }],
    startItems: { 'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4 },
    abilities: ['thread', 'farm'],
  },
  steps: [
    {
      id: 'faden',
      title: 'Fadenlicht halten',
      text: {
        both: 'Hinten im Stollen liegt Saatgut in einer dunklen Nische. Eine von euch spannt den Glimmerfaden und bringt Licht hinein.',
        light: 'Dein Faden leuchtet. Richte ihn auf das Bündel an der Westwand der Nische, damit die andere es sehen kann.',
        fetch: 'Die andere hält schon Licht. Zeigt einander die Nische: Das Bündel liegt ganz hinten an der Westwand.',
      },
      when: { op: 'threadOn', blockId: 'block.seeds' },
      next: 'holen',
      mark: { placeId: 'hofprobe', anchorId: 'saatgut' },
    },
    {
      id: 'holen',
      title: 'Saatgut holen',
      text: {
        both: 'Das Licht ist erloschen. Haltet den Faden wieder auf das Bündel, dann kann die andere es greifen.',
        light: 'Bleib, wo du bist, und lass das Licht auf dem Bündel. Greifen kann es jetzt nur die andere.',
        fetch: 'Die Nische leuchtet. Geh hin und nimm das Saatgut, es reicht für euch beide.',
      },
      when: { op: 'hasItem', itemId: 'item.seed.carrot', min: 1, who: 'both' },
      next: 'beet',
      mark: { placeId: 'hofprobe', anchorId: 'saatgut' },
    },
    {
      id: 'beet',
      title: 'Beet vorbereiten',
      text: {
        both: 'Zurück zum Hof! Lockert im Beet gemeinsam sechs Grasfelder zu frischem Ackerboden.',
      },
      when: { op: 'count', collection: 'field', min: 6 },
      next: 'saeen',
      mark: { placeId: 'hofprobe', anchorId: 'beet' },
    },
    {
      id: 'saeen',
      title: 'Säen',
      text: {
        both: 'Jede von euch hat drei Samen. Sät sie in die lockeren Felder, bis alle sechs bestellt sind.',
      },
      when: { op: 'count', collection: 'field', has: 'crop', min: 6 },
      next: 'frei',
      mark: { placeId: 'hofprobe', anchorId: 'beet' },
    },
    {
      id: 'frei',
      title: 'Freies Bauen',
      text: {
        both: 'Geschafft, euer erstes Beet ist bestellt! Jetzt gehört der Hof euch beiden. Baut, was euch Freude macht.',
      },
      when: null,
      next: null,
    },
  ],
});
