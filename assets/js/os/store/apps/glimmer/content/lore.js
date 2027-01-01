// lore.js — Glimmertal: Inschriften der Former und Beutetabelle der Schatzkisten (Paket 7W, technik.md 16.1). Reine Daten.
//
// Rein: keine Importe. Läuft im Browser, im Worker und in Node. Kennungen stehen in Spielständen (records.lore): nur anhängen.
//
//   LORE = [{ id, order, title, text }…]     Bruchstücke der Vorgeschichte in Erzählreihenfolge (order 1…n)
//   LORE_TITLE_MAX = 32 · LORE_TEXT_MAX = 160
//   loreDef(id) → Eintrag oder null
//   LORE_BY_CHAPTER = { [loreId]: { chapter, step } }   Inschriften, die der Hauptweg erzählt (Korrektur G3): gelesen, sobald der Schritt in
//                                          story[chapter].done steht, ohne Datensatz. Alle übrigen stehen auf Steinen (Korrektur W3)
//   chapterLore(id, records) → { chapter, step } oder null   kennt diese Welt die Inschrift schon aus ihrem Kapitel?
//   LOOT = [[[itemId, anzahl]…]…]          Beute einer Schatzkiste: ein Eintrag der Tabelle, nur vorhandene Gegenstände und Blöcke
//   FIND_LOOT                              Beute des wandernden Funds (sim/finds.js), reihum nach seiner Nummer. Gleiche Form
//
// Welche Inschrift an einer Stelle steht und welche Beute eine Kiste gibt, bestimmt sim/wild.js aus Startwert und Position.
// Die Texte erzählen in Bruchstücken: die Former, der Glimmer, der Leuchtbaum, die verirrte Wächterin (Spielplan Abschnitt 3).

export const LORE_TITLE_MAX = 32;
export const LORE_TEXT_MAX = 160;

export const LORE = Object.freeze([
  ['inschrift.01', 'Der erste Block', 'Am Anfang war das Tal nur Fels und Nebel. Wir setzten den ersten Block, und der Nebel wich ein Stück. So begann das Formen.'],
  ['inschrift.02', 'Vom Glimmer', 'Unter dem Fels fanden wir ein warmes Licht. Wir nannten es Glimmer. Es wärmte die Hände und ließ die Saat schneller keimen.'],
  ['inschrift.03', 'Der Leuchtbaum', 'Unter den Himmelsinseln pflanzten wir einen Samen aus Glimmer. Daraus wuchs der Leuchtbaum. Seine Wurzeln tragen das Licht in jeden Winkel.'],
  ['inschrift.04', 'Wurzeln', 'Folgt den Wurzeln, und ihr findet das Licht. Sie reichen unter Wald und See bis in die Tiefe der Berge.'],
  ['inschrift.05', 'Zu zweit', 'Kein Former formte allein. Eine hielt das Licht, die andere setzte den Stein. Was zwei Hände bauen, hält länger.'],
  ['inschrift.06', 'Die Schreine', 'An den Rändern des Tals bauten wir Schreine. Jeder bewahrt eine Gabe für die, die gemeinsam kommen.'],
  ['inschrift.07', 'Der See', 'Wir gaben dem Wasser eine Form und dem See ein Gedächtnis. Was er vergisst, sinkt auf seinen Grund und wartet.'],
  ['inschrift.08', 'Die Tiefe', 'Im Kammgebirge liegt der Glimmer am dichtesten. Grabt langsam und nehmt eine Laterne mit. Die Tiefe ist geduldig.'],
  ['inschrift.09', 'Die Wächterin', 'Eine von uns blieb, um das Licht zu hüten. Wir nannten sie die Wächterin. Sie kannte jeden Weg im Moor.'],
  ['inschrift.10', 'Nebel', 'Als der Baum müde wurde, stieg Nebel aus dem Moor. Die Wächterin ging hinein, um das Licht zu suchen, und fand nicht zurück.'],
  ['inschrift.11', 'Schatten', 'Die Schatten sind kein Feind. Es sind Lichter, die ihren Weg verloren haben. Zeigt ihnen den Faden, dann folgen sie.'],
  ['inschrift.12', 'Der Abschied', 'Wir gingen, als das Tal fertig war. Den Stein für den Rückweg ließen wir zurück. Wer ihn findet, soll ihn teilen.'],
  ['inschrift.13', 'Der geteilte Stein', 'Ein Stein in zwei Hälften leuchtet nur, wenn beide einander nahe sind. Dann spannt sich ein Faden aus Licht.'],
  ['inschrift.14', 'Die Krone', 'Über den Wolken trägt der Leuchtbaum seine Krone. Wer sie erreicht, kann das Tal wieder zum Leuchten bringen.'],
].map(([id, title, text], i) => Object.freeze({ id, order: i + 1, title, text })));

const BY_ID = new Map(LORE.map((entry) => [entry.id, entry]));
export const loreDef = (id) => BY_ID.get(id) || null;

export const LORE_BY_CHAPTER = Object.freeze(Object.fromEntries([
  ['inschrift.03', 'altwald', 'waechter'],
  ['inschrift.07', 'spiegelsee', 'waechter'],
  ['inschrift.08', 'kammgebirge', 'waechter'],
  ['inschrift.10', 'daemmermoor', 'waechterin'],
  ['inschrift.14', 'finale', 'inseln'],
].map(([id, chapter, step]) => [id, Object.freeze({ chapter, step })])));
export const chapterLore = (id, records) => {
  const from = Object.hasOwn(LORE_BY_CHAPTER, id) ? LORE_BY_CHAPTER[id] : null;
  return from && records?.story?.[from.chapter]?.done?.includes(from.step) ? from : null;
};

/** Beute je Schatzkiste: ein Eintrag, je Posten [Kennung, Anzahl]. Kennungen aus content/items.js oder der Blocktabelle. */
export const LOOT = Object.freeze([
  [['item.ingot.copper', 2], ['item.seed.strawberry', 3]],
  [['item.ingot.iron', 1], ['block.lantern', 2]],
  [['block.ore_glimmer', 2], ['item.seed.pumpkin', 2]],
  [['item.seed.tomato', 3], ['item.honey', 1]],
  [['item.cloth', 1], ['item.seed.mint', 3]],
  [['item.food.honey_milk', 1], ['item.ingot.copper', 1]],
  [['item.ingot.iron', 2]],
  [['block.lantern', 3], ['item.seed.sunflower', 4]],
  [['item.wool', 1], ['item.seed.kale', 3]],
  [['block.ore_glimmer', 1], ['item.ingot.copper', 1], ['item.seed.corn', 3]],
].map((entry) => Object.freeze(entry.map((pair) => Object.freeze(pair)))));

/** Wandernder Fund (W8): Er bringt vor allem Glimmerfunken, auch wer friedlich spielt, kommt so an welche. */
export const FIND_LOOT = Object.freeze([
  [['item.glimmer.funke', 3], ['block.lantern', 2]],
  [['item.ingot.iron', 2], ['item.glimmer.funke', 4]],
  [['item.cloth', 1]],
  [['block.ore_glimmer', 2], ['item.glimmer.funke', 2]],
  [['item.seed.sunflower', 4], ['item.seed.mint', 3], ['item.glimmer.funke', 2]],
].map((entry) => Object.freeze(entry.map((pair) => Object.freeze(pair)))));
