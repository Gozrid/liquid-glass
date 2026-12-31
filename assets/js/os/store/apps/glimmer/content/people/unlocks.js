// unlocks.js — Glimmertal: was die Freundschaft mit den zwölf Bewohnern freischaltet (technik.md 16.9). Reine Daten, keine
// Importe, in Node ladbar. Eigentümer: Karte und Geschichte (7M). Regeln und Ansichten: sim/village.js (Freundschaft).
//
// RECIPE_GIFTS            [Gift…]   Rezepte, die ihr euch bei den Leuten und in der Geschichte verdient (Korrekturen H5)
// Gift = { recipes: [recipeId…], hint, storyOnly?, und genau eine Bedingung }
//   quest: personId       Auftrag der Person erledigt (villageQuest)
//   side: personId        ihre Nebengeschichte ist zu Ende (sideStory)
//   chapter: { id, step } Schritt steht in story[id].done
//   hint                  Satz am gesperrten Rezept
//   storyOnly             true: gilt nur in Welten mit dem Kammgebirge (story.kammgebirge), sonst ist das Rezept offen
//   Jedes Rezept steht höchstens einmal in RECIPE_GIFTS und FRIEND_UNLOCKS zusammen. Neue Gerichte und die fünf Glimmerrezepte,
//   nichts sonst: Bekannte Rezepte werden nie nachträglich gesperrt.
//
// FRIEND_UNLOCKS          [Unlock × 36] in der Reihenfolge von PEOPLE, je Person Stufe 1 bis 3. Stufe 3 beginnt bei STAGE3 Ruf (G23). Kennungen bleiben stabil.
// Unlock = { id: '<personId>.<stage>', personId, stage: 1 | 2 | 3, reputation, kind: 'recipe' | 'ware' | 'help', title, text, … }
//   reputation   gemeinsamer Ruf bei dieser Person, ab dem die Freischaltung wirkt. Ruf sinkt nie, darum bleibt sie.
//                Ein Herz im Dorftagebuch ist ein Punkt Ruf.
//   title        kurzer Name für den Ausblick („noch zwei Herzen bis …“), text: ein Satz der Person dazu
//   recipe       recipes: [recipeId…]   Rezept aus content/recipes.js, vorher gesperrt (friendRecipeLock)
//   ware         offers: [itemId…]      Angebot aus SHOPS[personId].buy (content/recipes.js)
//   help         help: 'gift' | 'water' | 'feed' | 'lore' | 'reveal' | 'contours' | 'marks' | 'find' | 'wishes', dazu je Art:
//                gift      items: { itemId: n } oder seeds: n (Saat der Jahreszeit), every: Tage, oder visit: true
//                          (am Morgen nach Fabius' erstem Besuchstag der Jahreszeit) oder 'all' (nach jedem). Liegt am Morgen in der Versandkiste.
//                water     beds: n   gießt am Morgen bis zu n bepflanzte, trockene Beete (nicht bei Regen)
//                feed      feed: n, every: Tage   legt am Morgen in jeden nicht vollen Trog bis zu n Futter
//                lore      ungelesene Inschriften zeigen im Tagebuch ihren Titel
//                reveal    die Karte zeigt die Umgebung aller Orte
//                contours  die Karte zeigt Höhenlinien
//                marks     limit: n   so viele eigene Markierungen auf der Karte
//                find      die Karte zeigt den wandernden Fund (W8) genau statt als Kreis
//                wishes    limit: n   so viele Wünsche hängen zugleich aus (G25 liest friendHelps(records, 'wishes'))
//   existing     true: die Sperre steht schon am Basis-Commit an anderer Stelle (SHOPS.requiredReputation oder
//                chestPlanUnlocked). Die Daten nennen sie für den Ausblick, die Prüfung gleicht beide ab.
//   Eine höhere Stufe derselben Hilfeart ersetzt die niedrigere (Lotte, Ole, Mira, Pim, Rosweth, Jorin, Fabius). Pims dritte bringt
//   deshalb seine Sonnenblumensaat weiter mit.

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

/** Gemeinsamer Ruf für die dritte Stufe. */
export const STAGE3 = 20;
export const FRIEND_UNLOCKS = freeze([
  row('hedda', 1, 3, 'Bauplan Gemeinschaftstruhe', 'Eine Truhe für euch beide, damit nichts mehr in den Taschen verschwindet.',
    recipe(['recipe.chest'], { existing: true })),
  row('hedda', 2, 8, 'Saat vom Dorf', 'Wer Lindhain hilft, bekommt etwas zurück. Alle paar Tage liegt Saat der Jahreszeit in eurer Kiste.',
    help('gift', { seeds: 3, every: 4 })),
  row('hedda', 3, STAGE3, 'Ein dritter Wunsch zugleich', 'Ihr schafft auch drei Zettel. Ich habe nachgezählt.',
    help('wishes', { limit: 3 })),

  row('brannik', 1, 6, 'Eisenhacke und Eisenkanne im Laden', 'Euch verkaufe ich auch das gute Eisen. Ihr bringt es ja zurück, wenn es klemmt.',
    ware(['item.tool.hoe.iron', 'item.tool.can.iron'], { existing: true })),
  row('brannik', 2, 9, 'Eisenwerkzeug selbst schmieden', 'Ihr habt genug Funken gesehen. An eurer Schmiede härtet ihr Eisen jetzt selbst.',
    recipe(['recipe.tool.hoe.iron', 'recipe.tool.can.iron'])),
  row('brannik', 3, STAGE3, 'Ein Eisenbarren alle vier Tage', 'Bleibt beim Schmieden übrig. Sagt man so.',
    help('gift', { items: { 'item.ingot.iron': 1 }, every: 4 })),

  row('lotte', 1, 4, 'Lauchkuchen in der Backstube', 'Der Lauchkuchen ist sonst für Stammgäste. Ihr gehört jetzt dazu.',
    ware(['item.food.leek_pie'], { existing: true })),
  row('lotte', 2, 8, 'Brot am Morgen', 'Wenn ich zu viel gebacken habe, stelle ich euch ein Maisbrot in die Kiste.',
    help('gift', { items: { 'item.food.corn_bread': 1 }, every: 4 })),
  row('lotte', 3, STAGE3, 'Erdbeerkuchen statt Brot', 'Das Brot kennt ihr ja. Jetzt kommt der Kuchen.',
    help('gift', { items: { 'item.food.strawberry_cake': 1 }, every: 4 })),

  row('ole', 1, 3, 'Futter für die Tröge', 'Ich komme sowieso am Hof vorbei. Jeden zweiten Morgen lege ich etwas Futter in eure Tröge.',
    help('feed', { feed: 2, every: 2 })),
  row('ole', 2, 7, 'Futter jeden Morgen', 'Eure Tiere kennen meinen Schritt schon. Ab jetzt schaue ich jeden Morgen nach den Trögen.',
    help('feed', { feed: 2, every: 1 })),
  row('ole', 3, STAGE3, 'Doppelt Futter jeden Morgen', 'Eure Tiere warten schon am Zaun auf mich.',
    help('feed', { feed: 4, every: 1 })),

  row('mira', 1, 4, 'Titel der Inschriften', 'Ich kenne die Überschriften vieler Former-Steine. Ich schreibe sie euch ins Tagebuch, den Rest findet ihr selbst.',
    help('lore')),
  row('mira', 2, 8, 'Tee aus dem Archiv', 'Beim Lesen trinke ich zu viel Tee. Ein paar Beutel lege ich euch hin.',
    help('gift', { items: { 'item.food.herb_tea': 2 }, every: 5 })),
  row('mira', 3, STAGE3, 'Mondtee aus dem Archiv', 'Für lange Abende. Ich habe auch schon einen getrunken.',
    help('gift', { items: { 'item.food.moon_tea': 1 }, every: 5 })),

  row('pim', 1, 3, 'Pims Fundstücke', 'Ich finde dauernd Samen hinter Felsen. Die leg ich euch in die Kiste!',
    help('gift', { items: { 'item.seed.sunflower': 2 }, every: 4 })),
  row('pim', 2, 7, 'Pims Schatzkarte', 'Ich war schon überall! Auf eurer Karte siehst du jetzt, wie es um jeden Ort aussieht.',
    help('reveal')),
  row('pim', 3, STAGE3, 'Pims Glimmerfunken', 'Die habe ich nachts gefunden! Sagt es nicht Hedda.',
    help('gift', { items: { 'item.seed.sunflower': 2, 'item.glimmer.funke': 2 }, every: 4 })),

  row('rosweth', 1, 4, 'Kräuter in der Küche', 'Salbei gehört in die Pfanne, nicht nur ins Beet. Ich zeige euch, wie.',
    recipe(['recipe.food.sage_potatoes', 'recipe.food.spinach_pie'])),
  row('rosweth', 2, 8, 'Gießen am Morgen', 'Auf dem Weg zum Markt gieße ich ein paar eurer Beete. Bei Regen bleibe ich lieber im Trockenen.',
    help('water', { beds: 4 })),
  row('rosweth', 3, STAGE3, 'Acht Beete am Morgen', 'Wo ich schon einmal da bin, nehme ich die zweite Reihe mit.',
    help('water', { beds: 8 })),

  row('anselm', 1, 3, 'Honigmilch im Laden', 'Honigmilch gibt es bei mir nur für Leute, die den Bienen zuhören.',
    ware(['item.food.honey_milk'], { existing: true })),
  row('anselm', 2, 7, 'Rezept Honigmilch', 'Ein Löffel Honig, warme Milch und nicht rühren, bevor es dampft. Jetzt wisst ihr es.',
    recipe(['recipe.food.honey_milk'])),
  row('anselm', 3, STAGE3, 'Honig von Anselm', 'Die Bienen meinen, das steht euch zu.',
    help('gift', { items: { 'item.honey': 1 }, every: 4 })),

  row('gerda', 1, 4, 'Rübeneintopf im Kupferkessel', 'Den Eintopf koche ich nur für die, die auch zum Abwasch bleiben würden.',
    ware(['item.food.beet_stew'], { existing: true })),
  row('gerda', 2, 8, 'Rezept Rübeneintopf', 'Das Geheimnis ist der Lauch, und dass man ihn nicht anbrennen lässt. Kocht ihn ruhig zu Hause.',
    recipe(['recipe.food.beet_stew'])),
  row('gerda', 3, STAGE3, 'Rübeneintopf vor der Tür', 'Ich koche immer zu viel. Jetzt weiß ich, für wen.',
    help('gift', { items: { 'item.food.beet_stew': 1 }, every: 4 })),

  row('jorin', 1, 4, 'Holz vor der Tür', 'Beim Auslichten fallen Stämme an. Alle paar Tage lege ich euch zwei hin.',
    help('gift', { items: { 'block.log': 2 }, every: 4 })),
  row('jorin', 2, 8, 'Mehr Holz vor der Tür', 'Ihr baut schneller, als ich schlagen kann. Ab jetzt sind es vier Stämme.',
    help('gift', { items: { 'block.log': 4 }, every: 3 })),
  row('jorin', 3, STAGE3, 'Sechs Stämme vor der Tür', 'Der Sturm war fleißig. Ich auch.',
    help('gift', { items: { 'block.log': 6 }, every: 3 })),

  row('selma', 1, 4, 'Höhenlinien auf der Karte', 'Ich zeichne euch die Höhen ein. Dann seht ihr, wo es bergauf geht, bevor die Beine es merken.',
    help('contours')),
  row('selma', 2, 8, 'Platz für mehr Markierungen', 'Eine gute Karte hat Platz für alles, was man wiederfinden will. Eure jetzt auch.',
    help('marks', { limit: 32 })),
  row('selma', 3, STAGE3, 'Der Fund genau auf der Karte', 'Ich habe das Glitzern eingemessen. Dreimal.',
    help('find')),

  row('fabius', 1, 5, 'Eisen bei Fabius', 'Für euch hole ich das Eisen aus der hinteren Lade.',
    ware(['item.ingot.iron', 'block.ore_iron'], { existing: true })),
  row('fabius', 2, 8, 'Ein Ballen Stoff', 'Wenn ich zum ersten Mal in einer Jahreszeit komme, lasse ich euch einen Ballen Stoff da.',
    help('gift', { items: { 'item.cloth': 1 }, visit: true })),
  row('fabius', 3, STAGE3, 'Stoff bei jedem Besuch', 'Stammkundschaft bekommt den Ballen ohne Verhandlung.',
    help('gift', { items: { 'item.cloth': 1 }, visit: 'all' })),
]);

const after = (condition, recipes, hint, more = {}) => ({ ...condition, recipes: recipes.map((id) => `recipe.${id}`), hint, ...more });
const GLIMMER = { storyOnly: true };
export const RECIPE_GIFTS = freeze([
  after({ quest: 'lotte' }, ['food.apple_pie', 'food.cherry_cake'], 'Lotte zeigt es euch nach ihrem Auftrag „Die erste Fuhre“.'),
  after({ quest: 'gerda' }, ['food.stuffed_peppers'], 'Gerda zeigt es euch nach ihrem Auftrag „Suppe für den langen Abend“.'),
  after({ quest: 'anselm' }, ['food.lavender_honey'], 'Anselm zeigt es euch nach seinem Auftrag „Farbe am Bienenstand“.'),
  after({ quest: 'jorin' }, ['food.pear_compote'], 'Jorin zeigt es euch nach seinem Auftrag „Marken am Waldrand“.'),
  after({ chapter: { id: 'kammgebirge', step: 'gabe' } }, ['ingot.glimmer', 'tool.pick.glimmer', 'tool.axe.glimmer'], 'Brannik zeigt es euch, wenn der Steinwächter befreit ist.', GLIMMER),
  after({ side: 'brannik' }, ['tool.hoe.glimmer'], 'Brannik zeigt es euch am Ende seiner Geschichte „Eine Klinge, die leuchtet“.', GLIMMER),
  after({ side: 'rosweth' }, ['tool.can.glimmer'], 'Rosweth zeigt es euch am Ende ihrer Geschichte „Mutige Ringelblumen“.', GLIMMER),
  after({ side: 'mira' }, ['food.moon_tea'], 'Mira zeigt es euch am Ende ihrer Geschichte „Schrift im Licht“.'),
  after({ side: 'selma' }, ['food.star_lemonade'], 'Selma zeigt es euch am Ende ihrer Geschichte „Das Tal hat ein Oben“.'),
  after({ side: 'pim' }, ['food.glimmer_jam'], 'Pim zeigt es euch am Ende seiner Geschichte „Glimmer Zwei“.'),
]);

const BY_ID = new Map(FRIEND_UNLOCKS.map((u) => [u.id, u]));
/** Eine Freischaltung nach Kennung oder null. */
export const friendUnlockDef = (id) => BY_ID.get(id) ?? null;
/** Grundzahl der eigenen Markierungen auf der Karte ohne Selmas zweite Stufe. */
export const MARK_LIMIT = 16;
