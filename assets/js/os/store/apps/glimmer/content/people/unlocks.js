// unlocks.js — Glimmertal: was die Freundschaft mit den zwölf Bewohnern freischaltet (technik.md 16.9). Reine Daten, keine
// Importe, in Node ladbar. Eigentümer: Karte und Geschichte (7M). Regeln und Ansichten: sim/village.js (Freundschaft).
//
// FRIEND_UNLOCKS          [Unlock × 24] in der Reihenfolge von PEOPLE, je Person Stufe 1 und 2. Kennungen bleiben stabil.
// Unlock = { id: '<personId>.<stage>', personId, stage: 1 | 2, reputation, kind: 'recipe' | 'ware' | 'help', title, text, … }
//   reputation   gemeinsamer Ruf bei dieser Person, ab dem die Freischaltung wirkt. Ruf sinkt nie, darum bleibt sie.
//                Ein Herz im Dorftagebuch ist ein Punkt Ruf.
//   title        kurzer Name für den Ausblick („noch zwei Herzen bis …“), text: ein Satz der Person dazu
//   recipe       recipes: [recipeId…]   Rezept aus content/recipes.js, vorher gesperrt (friendRecipeLock)
//   ware         offers: [itemId…]      Angebot aus SHOPS[personId].buy (content/recipes.js)
//   help         help: 'gift' | 'water' | 'feed' | 'lore' | 'reveal' | 'contours' | 'marks', dazu je Art:
//                gift      items: { itemId: n } oder seeds: n (Saat der Jahreszeit), every: Tage, oder visit: true
//                          (am Morgen nach Fabius' erstem Besuchstag der Jahreszeit). Liegt am Morgen in der Versandkiste.
//                water     beds: n   gießt am Morgen bis zu n bepflanzte, trockene Beete (nicht bei Regen)
//                feed      feed: n, every: Tage   legt am Morgen in jeden nicht vollen Trog bis zu n Futter
//                lore      ungelesene Inschriften zeigen im Tagebuch ihren Titel
//                reveal    die Karte zeigt die Umgebung aller Orte
//                contours  die Karte zeigt Höhenlinien
//                marks     limit: n   so viele eigene Markierungen auf der Karte
//   existing     true: die Sperre steht schon am Basis-Commit an anderer Stelle (SHOPS.requiredReputation oder
//                chestPlanUnlocked). Die Daten nennen sie für den Ausblick, die Prüfung gleicht beide ab.
//   Eine zweite Stufe derselben Hilfeart ersetzt die erste (Lotte, Ole, Jorin).

const freeze = (value) => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};

const recipe = (recipes, more = {}) => ({ kind: 'recipe', recipes, ...more });
const ware = (offers, more = {}) => ({ kind: 'ware', offers, ...more });
const help = (kind, more = {}) => ({ kind: 'help', help: kind, ...more });
const row = (personId, stage, reputation, title, text, what) => ({ id: `${personId}.${stage}`, personId, stage, reputation, title, text, ...what });

export const FRIEND_UNLOCKS = freeze([
  row('hedda', 1, 3, 'Bauplan Gemeinschaftstruhe', 'Eine Truhe für euch beide, damit nichts mehr in den Taschen verschwindet.',
    recipe(['recipe.chest'], { existing: true })),
  row('hedda', 2, 8, 'Saat vom Dorf', 'Wer Lindhain hilft, bekommt etwas zurück. Alle paar Tage liegt Saat der Jahreszeit in eurer Kiste.',
    help('gift', { seeds: 3, every: 4 })),

  row('brannik', 1, 6, 'Eisenhacke und Eisenkanne im Laden', 'Euch verkaufe ich auch das gute Eisen. Ihr bringt es ja zurück, wenn es klemmt.',
    ware(['item.tool.hoe.iron', 'item.tool.can.iron'], { existing: true })),
  row('brannik', 2, 9, 'Eisenwerkzeug selbst schmieden', 'Ihr habt genug Funken gesehen. An eurer Schmiede härtet ihr Eisen jetzt selbst.',
    recipe(['recipe.tool.hoe.iron', 'recipe.tool.can.iron'])),

  row('lotte', 1, 4, 'Lauchkuchen in der Backstube', 'Der Lauchkuchen ist sonst für Stammgäste. Ihr gehört jetzt dazu.',
    ware(['item.food.leek_pie'], { existing: true })),
  row('lotte', 2, 8, 'Brot am Morgen', 'Wenn ich zu viel gebacken habe, stelle ich euch ein Maisbrot in die Kiste.',
    help('gift', { items: { 'item.food.corn_bread': 1 }, every: 4 })),

  row('ole', 1, 3, 'Futter für die Tröge', 'Ich komme sowieso am Hof vorbei. Jeden zweiten Morgen lege ich etwas Futter in eure Tröge.',
    help('feed', { feed: 2, every: 2 })),
  row('ole', 2, 7, 'Futter jeden Morgen', 'Eure Tiere kennen meinen Schritt schon. Ab jetzt schaue ich jeden Morgen nach den Trögen.',
    help('feed', { feed: 2, every: 1 })),

  row('mira', 1, 4, 'Titel der Inschriften', 'Ich kenne die Überschriften vieler Former-Steine. Ich schreibe sie euch ins Tagebuch, den Rest findet ihr selbst.',
    help('lore')),
  row('mira', 2, 8, 'Tee aus dem Archiv', 'Beim Lesen trinke ich zu viel Tee. Ein paar Beutel lege ich euch hin.',
    help('gift', { items: { 'item.food.herb_tea': 2 }, every: 5 })),

  row('pim', 1, 3, 'Pims Fundstücke', 'Ich finde dauernd Samen hinter Felsen. Die leg ich euch in die Kiste!',
    help('gift', { items: { 'item.seed.sunflower': 2 }, every: 4 })),
  row('pim', 2, 7, 'Pims Schatzkarte', 'Ich war schon überall! Auf eurer Karte siehst du jetzt, wie es um jeden Ort aussieht.',
    help('reveal')),

  row('rosweth', 1, 4, 'Minzsaat in der Gärtnerei', 'Minze wuchert, wenn man sie lässt. Euch traue ich zu, sie im Zaum zu halten.',
    ware(['item.seed.mint'], { existing: true })),
  row('rosweth', 2, 8, 'Gießen am Morgen', 'Auf dem Weg zum Markt gieße ich ein paar eurer Beete. Bei Regen bleibe ich lieber im Trockenen.',
    help('water', { beds: 4 })),

  row('anselm', 1, 3, 'Honigmilch im Laden', 'Honigmilch gibt es bei mir nur für Leute, die den Bienen zuhören.',
    ware(['item.food.honey_milk'], { existing: true })),
  row('anselm', 2, 7, 'Rezept Honigmilch', 'Ein Löffel Honig, warme Milch und nicht rühren, bevor es dampft. Jetzt wisst ihr es.',
    recipe(['recipe.food.honey_milk'])),

  row('gerda', 1, 4, 'Rübeneintopf im Kupferkessel', 'Den Eintopf koche ich nur für die, die auch zum Abwasch bleiben würden.',
    ware(['item.food.beet_stew'], { existing: true })),
  row('gerda', 2, 8, 'Rezept Rübeneintopf', 'Das Geheimnis ist der Lauch, und dass man ihn nicht anbrennen lässt. Kocht ihn ruhig zu Hause.',
    recipe(['recipe.food.beet_stew'])),

  row('jorin', 1, 4, 'Holz vor der Tür', 'Beim Auslichten fallen Stämme an. Alle paar Tage lege ich euch zwei hin.',
    help('gift', { items: { 'block.log': 2 }, every: 4 })),
  row('jorin', 2, 8, 'Mehr Holz vor der Tür', 'Ihr baut schneller, als ich schlagen kann. Ab jetzt sind es vier Stämme.',
    help('gift', { items: { 'block.log': 4 }, every: 3 })),

  row('selma', 1, 4, 'Höhenlinien auf der Karte', 'Ich zeichne euch die Höhen ein. Dann seht ihr, wo es bergauf geht, bevor die Beine es merken.',
    help('contours')),
  row('selma', 2, 8, 'Platz für mehr Markierungen', 'Eine gute Karte hat Platz für alles, was man wiederfinden will. Eure jetzt auch.',
    help('marks', { limit: 32 })),

  row('fabius', 1, 5, 'Eisen bei Fabius', 'Für euch hole ich das Eisen aus der hinteren Lade.',
    ware(['item.ingot.iron', 'block.ore_iron'], { existing: true })),
  row('fabius', 2, 8, 'Ein Ballen Stoff', 'Wenn ich zum ersten Mal in einer Jahreszeit komme, lasse ich euch einen Ballen Stoff da.',
    help('gift', { items: { 'item.cloth': 1 }, visit: true })),
]);

const BY_ID = new Map(FRIEND_UNLOCKS.map((u) => [u.id, u]));
/** Eine Freischaltung nach Kennung oder null. */
export const friendUnlockDef = (id) => BY_ID.get(id) ?? null;
/** Grundzahl der eigenen Markierungen auf der Karte ohne Selmas zweite Stufe. */
export const MARK_LIMIT = 16;
