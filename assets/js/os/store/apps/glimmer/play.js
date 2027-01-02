// play.js — Glimmertal: die laufende Partie auf einem Gerät. Eigentümer: Integration (I).
// Baut aus einem Zwischenstand Welt, Simulation, Spielfläche, Eingabe und HUD zusammen, übersetzt Eingaben in Aktionen und
// verarbeitet die Nachrichten der Gegenstelle. Die Gastgeberin (role 'host') rechnet die Simulation im festen Schritt und
// verschickt Stände. Das Gastgerät sendet Eingaben und spielt Bestätigtes ein.
//
// createPlay({ root, role, actorId, checkpoint, send, onGap, onMenu, onDelta, onContext, blocked, covered, onScene, solo }) → {
//   receive(channel, message) → boolean     Nachrichten action, delta, result, move, pose
//   setRunning(boolean, { keep? })          Uhr und Eingabe anhalten bzw. fortsetzen (Pause). keep: nur zum Sichern, Tafeln, Eingabe und Musik bleiben
//   snapshot({ broadcast }) → Checkpoint    Gastgeberin: Uhr und Figuren in eine Revision überführen, dann den Stand lesen
//   lift(delta)                             Gastgeberin: Umstellung einer älteren Welt als erste Revision, vor jeder Nachricht und jedem Schritt
//                                           (rehearseLift, technik.md 18). Wirft Error { code: 'lift_failed' }, dann ist nichts geändert
//   resync()                                nach einem erneuten Abgleich: offene Bauwünsche verwerfen
//   setSave(kind, text?)                    Sicherungsanzeige im HUD: 'idle' | 'saving' | 'local' | 'both' | 'error' | 'none'
//   notify(text)                            kurze Meldung im HUD
//   calm()                                  Bewegung beenden, Zeiger freigeben, bevor eine Fläche der Sitzung aufgeht
//   openAvatar()                            Figuren-Editor über der Partie (Spielmenü der Sitzung)
//   goHome()                                „Zum Hof zurück“ aus dem Spielmenü (Korrektur W9): sendet travel.home
//   photo() → Promise                       Foto des nächsten Bilds ohne HUD und Menü (Spielmenü der Sitzung, Taste P)
//   audio({ sound?, music?, voice? }) → { sound, music, voice }   Lautstärke lesen oder stellen (0 bis 1), je Gerät gemerkt
//   view(n?) → 4 | 5 | 6                    Sichtweite in Teilstücken lesen oder stellen, je Gerät gemerkt
//   closeViews() → boolean                  schließt Rad, Inventar und Figuren-Editor; true, wenn etwas offen war
//   debug                                   Prüfhaken, siehe unten
//   dispose()
// }
// send(channel, message) → boolean verschickt an die Gegenstelle (fehlt die Verbindung: false). solo: true lässt die
// Gastgeberin ohne Gegenstelle laufen. onDelta(delta) meldet jede Revision dieses Geräts in ihrer Reihenfolge: die Sitzung
// schreibt damit das Journal (technik.md 9.2). onContext(zustand) reicht Verlust und Rückkehr der Grafik weiter (stage.js).
// Die Fläche `.glim-play` (stage.js) trägt Zeichenfläche, Touch-Ebene (input.js) und HUD. Eingaben hängen nur an ihr.
//
// Phase 1 (technik.md 9.4 bis 9.10): Die Datensätze inventory, look, gesture und ghost spiegelt die Partie aus den Deltas.
// Uhrzeit und Himmel folgen dem Schritt der Simulation. Was eine Figur in der Hand hält, reist mit `move` und `pose`.
//
// Hofprobe 1K (technik.md 10.7): Die Regeln sind `withChapter({ ...baseRules, ...farmRules }, Kapitel)`. Die Datensätze thread,
// field, story und ability spiegelt die Partie wie die der Phase 1. Auslöser `thread` hält den Glimmerfaden auf den Blickpunkt
// oder löst ihn, `use` wirkt nach dem Zielblock (Saatgut nehmen, Gras hacken, säen), `craft` öffnet das Herstellen
// von Hand. „Benutzen“ ohne Ziel bleibt still. Je Bild gehen aktive Fäden, ihr Punktlicht, beleuchtetes Saatgut und das Ziel
// des Schritts an die Darstellung, der Schritt ans HUD.
//
// Hof, Phase 2 (technik.md 11.11): Regeln `{ ...baseRules, ...farmRules, ...craftRules, ...tradeRules }` mit den Kapiteln. Nur die
// Gastgeberin fragt die Systeme day, farm und trade (ältere Welten hebt vorher lift); jede Revision
// aus `step().deltas` geht an die Gegenstelle und ins Journal wie die einer Aktion. Jedes Gerät rechnet das Wasser selbst
// (sim/water.js) und meldet ihm jede Blockänderung. `use` wirkt nach dem Ziel (hof.js), das HUD nennt vorab, was die Taste
// tut. Kiste und Stationen öffnen Tafeln (ui/panels.js), jede bestätigte Revision spielt ihren Klang (audio/).

import { coarse, store as prefs } from '../../../../core/util.js';
import { blockTable, WORLD, startBar, CHAPTERS, STORY_CHAPTERS, chapterOf } from './content/catalog.js';
import { CHEST_BLOCK } from './content/blocks.js';
import { CHEST_PLAN_HINT, chestPlanUnlocked, recipeLock, recipesAt, TOOLS } from './content/recipes.js';
import { gestureDef, gestureActive } from './content/gestures.js';
import { itemDef } from './content/items.js';
import { THREAD_RANGE, THREAD_LIGHT, threadActive, litCells } from './content/thread.js';
import { SEED_SOURCES, cropOfSeed, weatherOf } from './content/farm.js';
import { createWorld } from './world/chunks.js';
import { moveBody, BODY, raycast, solidAt } from './world/collision.js';
import { createSimulation, baseRules, formRules, giftRules } from './sim/actions.js';
import { blueprintRules, blueprintCells, blueprintNeed, blueprintSkips } from './sim/building.js';
import { farmRules, farmSystem, hiveSites, hivesFed, troughSites, troughsOf } from './sim/farm.js';
import { SHARED_BONUS, craftRules, sharedMeal } from './sim/crafting.js';
import { MAX_COUNT as STORAGE_MAX, tradeRules, tradeSystem, chestRules, shopRules, shopView, orderCatalog } from './sim/trade.js';
import { festDecor } from './content/people/festschmuck.js';
import { creditsWait, fairSky, feastDay, rideOf } from './finale.js';
import { FEST_SHARE, festGifts, festLight, festShow, momentText, MOMENT_TIME, sortsOf, withoutWell } from './content/people/festbeitrag.js';
import { WELL_FROM_MARKET } from './content/places/lindhain.js';
import { boardAt, boardText, landmarks } from './content/people/builds.js';
import { FUNDS } from './content/people/wishes.js';
import { createVillage, fabiusReturn, darkEarly, festivalAhead, festShare, festSystem, festivalToday, sharedCount, villageRules, villageConversation, villageFestival, villageWishes, fundLine } from './sim/village.js';
import { createWater, sourcesOf } from './sim/water.js';
import { withStory, chapterView, storyMarks, storyView, storyTargetAt, storyReady, bridgeBlockers, handsTo, travelEnd, travelJoin, travelUse } from './sim/story.js';
import { PITCH_LIMIT, inWater, tempoOf, wetOf } from './sim/movement.js';
import { createForecast } from './sim/forecast.js';
import { barOf } from './sim/inventory.js';
import { daySystem, calendarOf, LATE_FROM, MORNING } from './sim/clock.js';
import { animalAt, waterAt, spillOf, handUse, goalFirst, clearOf, askTwice, CONFIRM_MS, hintOf, canLevel, packedText, propsOf, troughProps, animalProps, wreckProps, shadowsAtNight, shadowPropsOf, dateOf } from './hof.js';
import { lanternMinute, skyAt } from './render/sky.js';
import { aimFrom, EYE } from './render/camera.js';
import { mountFigure } from './render/figure.js';
import { HEART_TIME } from './render/actors.js';
import { createStage } from './stage.js';
import { createRoomView, frameTime, jumped, lerp, mix, tooClose } from './poses.js';
import { attachInput } from './ui/input.js';
import { mountHud, targetMarks, mountInventory, reasonText, storyReason, readyText, stuckText, freeformNext, freeformHand, freeformMarks, freeformView, placePayload,
  copyCheck, COPY_PROBLEMS, touchOn, controlText } from './ui/hud.js';
import { mountCredits, creditsData } from './ui/credits.js';
import { createRide } from './ui/ride.js';
import { GIFTS, HELP_KEY, createTeacher, giftText, giftUse, giftView, spillText } from './ui/controls.js';
import { createInvites, edgeTurn, nearestGhost } from './ui/invite.js';
import { chapterCard, chapterEnds } from './ui/chapter-card.js';
import { mountPanels } from './ui/panels.js';
import { mountVillagePanel } from './ui/village.js';
import { infoLine, oreText, recipeNewsText } from './ui/item-info.js';
import { animalOfItem, FEED, freeStalls } from './content/farm.js';
import { isCreditsStep, mountJournal } from './ui/journal.js';
import { turnOf, wayTo } from './ui/compass.js';
import { bindAudioGate, createAudioGate } from './audio/context.js';
import { createSounds, soundOfDelta } from './audio/sounds.js';
import { createTones } from './audio/tones.js';
import { createWeatherSound } from './audio/weather.js';
import { createMusic, sceneOf, placeAt } from './audio/music.js';
import { wildRules, wildUse, cacheLoot, lootText } from './sim/wild.js';
import { generatedWater } from './world/terrain.js';
import { mountAvatar, mountGestureWheel } from './ui/avatar.js';
import { savePhoto } from './ui/photo.js';
// 7K · Gefahr und Kampf (technik.md 16.8)
import { combatRules, createCreatureSystem, creatureConfig, creatureProps, creatureAt, creatureCenter, hitGap, fightOf, isDown, mutOf, combatActive } from './sim/creatures.js';
import { reviveRules } from './sim/thread.js';
import { createPuzzleSystem } from './sim/puzzles.js';
import { canStrike, createGuardianSystem, guardianAt, guardianFocus, guardianLine, guardianProps, inReach, inView, strikeOf } from './sim/encounters.js';
import { COMBAT, CARRY_LIGHT, GUARDIANS, creatureDef, weaponDef } from './content/creatures.js';
// 7F · Pflanzen und Glimmerwesen (technik.md 16.4)
import { farmExtraRules, petProps, wildPetProps, petAt, dayNotes, berryNote, eveningNote, SHADOW_NOTE } from './sim/farm.js';
import { sowSeasons, finaleDone } from './content/farm.js';
// 7N · Namen, Kleidung, Tageslänge
import { clockFor, dayLengthOf } from './sim/clock.js';
import { defaultLook, nameOf, pieceOfItem, sameLook } from './content/looks.js';
import { mountNameTag, screenOf } from './ui/avatar.js';
import { playerNames } from './sim/village.js';
import { addressText } from './content/people/index.js';
// 7B · Baustoffe und Möbel
import { clockReading } from './content/blocks.js';
// 7G · Küche, Werkzeug, Vorkommen
import { buffLight, buffOf } from './sim/crafting.js';
import { BUFF_NAME } from './content/recipes.js';
// 7M · Karte und Geschichte
import { mapRules, createMapSystem, stoneGlow, storyPlace, GLOW_NEAR } from './sim/map.js';
import { createBuildSystem, friendshipSystem, paceSystem, wishSystem, friendHelps, friendNews, friendRecipeLock, friendText, recipeNews } from './sim/village.js';
import { createFindSystem, findCircle } from './sim/finds.js';   // W8
import { createValleyMap } from './ui/journal.js';
import { LORE } from './content/lore.js';
// Szenen (technik.md 17)
import { allScenes } from './scene/list.js';
import { settingOf, sceneEnv, figureOf } from './scene/setting.js';
import { compileScene } from './scene/timeline.js';
import { createPlayer } from './scene/player.js';
import { picture } from './scene/picture.js';
import { createSceneRules } from './sim/scenes.js';
import { mountScene } from './ui/scene.js';
import { createVoice } from './audio/voice.js';
import { voiceOf } from './content/voices.js';
import { personDef } from './content/people/index.js';

const POSE_DELAY = 100;         // ms, die das Gastgerät hinter den empfangenen Ständen zeichnet
const STALE_INPUT = 500;        // ms ohne Bewegungsmeldung, nach denen die andere Figur stehen bleibt
// Schwaches Licht an der eigenen Figur (technik.md 9.4). Mit 4,5/0,3 lag es schon ab zwei Blöcken unter minLight des Renderers
// (0,16): Boden und Wand in Griffweite waren in der Tiefe nicht heller als die Biegung zehn Blöcke voraus (Lichtprobe 1I).
const OWN_GLOW = { radius: 6, strength: 0.45 };
const HAND = 1.15;              // Höhe eines gehaltenen Lichts über dem Fußpunkt
const SELF_HIDE = 1.2;           // rückt die Schulterkamera näher an den Kopf (Wand im Rücken), entfällt die eigene Figur im Bild
const LOOK_RANGE = 48;          // so weit reicht der Blick für „Schau hier!“ (die Regel erlaubt 64)
const EARNING = ['villageReputation', 'villageQuest', 'sideStory', 'story'];   // daraus leiten sich Freischaltungen und verdiente Rezepte ab
const VILLAGE_RECORDS = ['villageReputation', 'villageDaily', 'villageTalk', 'villageQuest', 'villageFestival', 'villageHeard', 'sideStory', 'villageBuild', 'villagePace', 'villageWish', 'villageFund', 'rareSold'];
const COMBAT_RECORDS = ['creature', 'fight'];   // 7K: Wesen und Kampfstand der Figuren
const PET_STEP = 0.05;           // 7F: Blöcke Weg, ab denen ein Glimmerwesen die Richtung seiner Figur übernimmt
const MIRRORED = [...VILLAGE_RECORDS, 'inventory', 'look', 'gesture', 'ghost', 'thread', 'field', 'story', 'storySettings', 'ability',
  'blueprint', 'cache', 'lore', 'energy', 'purse', 'calendar', 'rest', 'can', 'animal', 'trough', 'hive', 'station', 'chest', 'shipping', 'order', 'delivery', 'ledger', 'meal',
  'world',                            // 7N: world.info trägt die Tageslänge (Uhr der Welt auf beiden Geräten)
  'buff',                             // 7G: laufende Stärke eines Gerichts je Figur (Licht, Anzeige)
  'find',                             // W8: der wandernde Fund (Karte, Morgenkarte, Beute)
  'mapSeen', 'mapMark',               // 7M: besuchte Flächen und Markierungen der Karte
  'scene', 'sceneSeen',               // laufende Szene, gesehene Szenen
  'travelAsk',                        // W7: Frage nach der gemeinsamen Ballonfahrt
  'farmday',                          // H18: Ist der Hof heute schon abgerechnet? Erst dann nennt die Morgenkarte hungrige Tiere
  ...COMBAT_RECORDS, 'pet'];          // 7F: Glimmerwesen der Figuren
const WATER_BUDGET = 256;       // Wasserzellen je Bild (sim/water.js step)
const AUDIO_KEY = 'glimmer.audio';     // Lautstärke für Klang und Musik, je Gerät gemerkt
const AUDIO_DEFAULT = Object.freeze({ sound: 0.8, music: 0.5, voice: 0.8 });
const VIEW_KEY = 'glimmer.view';        // Sichtweite, je Gerät gemerkt
const VIEWS = Object.freeze([4, 5, 6]);
/** Vorgabe ohne eigene Wahl: Handys (grober Zeiger, kurze Bildschirmseite) vier Teilstücke, alles andere sechs. */
const viewOf = (saved) => (VIEWS.includes(saved) ? saved : coarse.matches && Math.min(screen.width, screen.height) < 600 ? 4 : 6);
const SCENE_VIEW = 6;                   // Szenen mit weitem Blick (wide: true) zeigen für ihre Dauer mindestens so weit
const SCENES_KEY = 'glimmer.scenes';    // 'aus' bei der Gastgeberin: Szenen beginnen nicht von selbst (Prüfungen des übrigen Spiels)
const FIGURE_KEY = 'glimmer.figur.';    // + worldId: Dieses Gerät hat die Frage nach der eigenen Figur beantwortet (B10)
const HALVES_KEY = 'glimmer.anhaenger';  // je Gerät: der Hinweis auf die leuchtenden Steinhälften kam schon
const EVENING_KEY = 'glimmer.abend.';   // + worldId: „Tag:Meldung“ der letzten Meldung am Abend, damit sie nach dem Neuladen nicht noch einmal kommt (H19)
const BERRY_KEY = 'glimmer.beeren.';    // + worldId: Dieses Gerät weiß, dass reife Glimmerpflanzen Besuch anlocken (H16)
const SHADOW_KEY = 'glimmer.schatten.';  // + worldId, je Gerät (G16): 'gesehen' (die Morgenkarte erzählt vom Faden) · 'gesagt' · 'heim' (ein Schatten fand heim)
const SCENE_WAIT = 3;                   // Sekunden, die der Figuren-Editor auf die erste Auskunft über Szenen wartet
const SCENE_EVERY = 10;                 // Bilder zwischen zwei Fragen nach einer fälligen Szene
const STEP_EVERY = 0.42;        // Sekunden zwischen zwei Schrittklängen der eigenen Figur
const FEST_LOUD = 13;          // Blöcke um die Platzmitte, in denen die Festmusik voll klingt (G21)
const PANEL_TOUCH = [...VILLAGE_RECORDS, 'story', 'inventory', 'chest', 'shipping', 'order', 'delivery', 'purse', 'station', 'calendar', 'animal', 'trough'];
const FRIEND_TIME = 8;           // Sekunden, die der Satz zu einer neuen Freundschaftsstufe steht (B26)
const FREEFORM = Object.freeze({ blueprintCells, blueprintNeed });   // Hilfen aus 6S für Tagebuch und HUD (technik.md 15.5)
const GOAL_LIFT = [0.5, 1.2, 0.5];   // der Leuchtpunkt eines Schrittziels schwebt über seinem Anker (technik.md 10.7)
/** Regeln der Partie: Phase 1, Hof und jedes mitgelieferte Kapitel. Ohne Datensatz in story reicht ein Kapitel alles unverändert durch. */
const RULES = { ...baseRules, ...formRules, ...giftRules, ...blueprintRules, ...wildRules, ...farmRules, ...craftRules, ...tradeRules, ...chestRules, ...shopRules, ...villageRules,
  ...combatRules, ...reviveRules, ...farmExtraRules, ...mapRules };
// 7K: so lange nach dem Fallen steht die Figur von selbst zu Hause auf, wenn die Partnerin nicht helfen kann (Ticks)
const WAKE_ALONE = 100;
const DOWN_LIFT = 1.3;          // Höhe des Leuchtpunkts über einer Gefallenen
const unit = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
/** Leiste einer Figur ohne eigene Ordnung: die Reihenfolge des Katalogs. */
const BAR_FALLBACK = Object.freeze(startBar());

const plain = (v) => JSON.parse(JSON.stringify(v));
const cellKey = (c) => `${c[0]},${c[1]},${c[2]}`;

/** Erster Körper im Blickstrahl, höchstens bis zur Vorderseite des ersten getroffenen Blocks. */
function personInSight(people, eye, dir, limit) {
  let first = null;
  for (const person of people) {
    let near = 0, far = limit;
    for (let i = 0; i < 3; i++) {
      const lo = person.pos[i] - (i === 1 ? 0 : BODY.radius);
      const hi = person.pos[i] + (i === 1 ? BODY.height : BODY.radius);
      if (Math.abs(dir[i]) < 1e-8) {
        if (eye[i] < lo || eye[i] > hi) { far = -1; break; }
      } else {
        const a = (lo - eye[i]) / dir[i], b = (hi - eye[i]) / dir[i];
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
      }
    }
    if (near <= far && near < limit) { first = person; limit = near; }
  }
  return first;
}

export function createPlay({ root, role, actorId, checkpoint, send = () => false, onGap = () => {}, onMenu = () => {}, onDelta = () => {}, onContext = () => {}, blocked = () => false, covered = () => false, onScene = () => {}, solo = false }) {
  const host = role === 'host';
  const blocks = blockTable();
  const defOf = (blockId) => blocks.list[blocks.index[blockId]] || null;
  const meta = { seed: checkpoint.seed, generator: checkpoint.generator, bounds: checkpoint.bounds };
  const setting = settingOf(checkpoint);
  const { places, placement, regions } = setting;
  const farmPlace = places.find(({ place }) => place.id === 'weidenhang');   // Ortsbox des Hofs für die Schatten (hof.js)
  const moor = regions.find(({ place }) => place.id === 'daemmermoor');
  const world = createWorld({ meta, places, blocks, edits: checkpoint.blockEdits });
  const { list: anchors, anchor } = setting.anchorsOf(world);
  const scenes = allScenes(globalThis.glimmerProbe?.scenes ?? []);         // Prüfungen reichen ihre Probeszene so herein
  const sceneRules = createSceneRules({ scenes, anchor, places });
  const stalls = troughSites(places);                       // Tröge der Ortsvorlagen (H15)
  const hasStory = !!(placement || checkpoint.records.story?.prolog);
  const village = places.some(({ place }) => place.id === 'lindhain') ? createVillage({ world, places, records: () => rec }) : null;
  const config = { ...WORLD.config, village, hives: hiveSites(places), troughs: stalls, creatures: creatureConfig({ places, anchors }) };
  // Wasser ist abgeleitet: Jedes Gerät rechnet es aus den Quellen der Welt und hält es mit jeder Blockänderung aktuell.
  // Quellen: Bach, Becken und Gebietsgewässer der Orte, dazu die erzeugten Seen der Wildnis (Generator 2 und 3), soweit dort noch Wasser steht
  const water = createWater({ world, blocks, sources: [
    ...sourcesOf({ world, places, edits: checkpoint.blockEdits }),
    ...generatedWater(meta).filter((pos) => world.getBlock(...pos) === 'block.water'),
  ] });
  water.settle();
  const wet = wetOf(water);
  const sim = createSimulation({
    world, state: checkpoint, rules: withStory({ ...RULES, ...sceneRules.rules }, { ...CHAPTERS, ...STORY_CHAPTERS }, { anchor }), config, physics: { moveBody, BODY, raycast }, blocks,
    systems: host ? [daySystem, createGuardianSystem({ chapters: STORY_CHAPTERS, anchor }), createPuzzleSystem({ chapters: STORY_CHAPTERS, anchor }), createCreatureSystem({ marks: (records) => storyMarks(STORY_CHAPTERS, records, anchor) }), farmSystem, createFindSystem({ places }), paceSystem, festSystem, wishSystem, tradeSystem, createMapSystem({ places }), friendshipSystem, createBuildSystem({ anchor })] : [], water,
  });
  const TICK = 1 / config.tickRate;
  const otherId = Object.keys(checkpoint.actors).find((id) => id !== actorId);

  // ---------- Fläche ----------
  let sightRange = viewOf(prefs.get(VIEW_KEY, null));
  const stage = createStage({ root, blocks, world, view: sightRange, converge: true, dataset: { view: 'play', role }, onContext });
  const { el, camera } = stage;
  /** Sichtweite des Geräts, in einer Szene mit weitem Blick deren. Je Bild aus dem Stand der Szene: Wie sie auch endet, danach gilt wieder das Gerät. */
  const applyView = () => {
    const k = player.wide(), far = Math.max(sightRange, SCENE_VIEW);
    if (k === null) stage.setView(sightRange); else stage.setView(far, lerp(sightRange, far, k));
  };
  const hud = mountHud(el, { blocks, onSlot: (n) => pickSlot(n), onWake: () => wakeUp(), onJournal: hasStory ? () => openJournal() : null,
    onFreeform: (e) => onFreeform(e), onHome: () => wakeHome(), onTeachOff: () => teacher.stop() });
  // Hinweise zur Bedienung (ui/controls.js): did() meldet, was die Spielerin schon getan hat, frame() zeigt den nächsten
  const teacher = createTeacher({ saved: prefs.get(HELP_KEY, null), save: (stand) => prefs.set(HELP_KEY, stand), show: (t) => hud.setTeach(t), without: hasStory ? [] : ['tagebuch'] });

  // ---------- Zustand ----------
  let disposed = false;
  let running = true;
  let saving = false;             // die Uhr hält nur zum gemeinsamen Sichern: Tafeln bleiben offen, eigene Wünsche warten
  let raf = 0;
  let last = 0;
  let acc = 0;
  let offInput = null;
  const look = { yaw: checkpoint.actors[actorId].yaw, pitch: checkpoint.actors[actorId].pitch };
  const axes = { right: 0, forward: 0, jump: false };
  const remote = { right: 0, forward: 0, jump: false, hop: false, yaw: checkpoint.actors[otherId].yaw, pitch: checkpoint.actors[otherId].pitch, held: null, seq: -1, at: 0 };
  let moveSeq = 0;
  // Das Gastgerät rechnet die eigene Figur voraus, maßgeblich bleibt die Gastgeberin (N7, sim/forecast.js)
  const forecast = host ? null : createForecast({ world, physics: { moveBody, BODY, solidAt }, dt: TICK, wet });
  let slot = 0;
  let target = null;              // Zielblock
  let ghostTarget = null;         // Bauvorschlag im Blick (Zelle)
  let gaze = null;                // letzter Zielstrahl { eye, dir }
  let aimMode = 'break';          // welche Zelle die Zielanzeige rahmt: die zuletzt benutzte Art
  let suggest = false;            // Vorschlagsart (technik.md 9.10)
  let formActive = false;
  let formStart = null;
  let gift = null;
  let freeform = null;            // Hand der Gabe Freies Formen (ui/hud.js · freeformNext)
  let freeMarks = { key: '', marks: [] };
  let sent = null;                // zuletzt abgeschickte eigene Aktion, für Meldungen und die Hand der Gabe
  let journalFeedback = '';
  let offerRecap = checkpoint.rev > 0 && Object.values(checkpoint.records.story ?? {}).some((s) => s.done?.length);
  let frames = 0;
  let shooting = false;
  /** Darf die Spielerin zielen, Tafeln öffnen und wünschen? Auch während des Sicherns, nicht in einer Pause. */
  const active = () => running || saving;
  let shown = null;               // Kamera, Himmel und Punktlichter des letzten Bilds (Prüfhaken view, scene)
  let litKey = '';                // für welche Fäden die Marken des beleuchteten Saatguts gelten ('' = neu bilden)
  let litMarks = [];
  let readyTold = '';             // Schritt, zu dem die Meldung „ist bereit und wartet auf dich“ schon kam
  let stepView = null;            // Schritt der Hofprobe, wie ihn das HUD zuletzt erhielt
  let stepKey = '';
  let spill = null, spillDue = true;             // selbst gesetzte Quelle, die überläuft (G5), und ob nach dem Fließen neu zu suchen ist
  const oldSprings = new Set(sourcesOf({ world, edits: checkpoint.blockEdits }).map(String));   // standen schon beim Laden da: kein Hinweis, außer über einem Beet
  let wayAt = -Infinity;         // letzte Prüfung der Richtungszeile, höchstens zweimal je Sekunde
  let holding = false;            // die eigene Figur hält einen aktiven Faden
  let use = null;                 // was „Benutzen“ jetzt täte (hof.js useOf), je Bild neu
  let sight = { animal: null, waterCell: null };   // Tier und Wasser im Blick
  let people = [];
  let fixedProps = null;          // Felder, Pflanzen und Aufträge für die Darstellung (null = neu bilden)
  let propsDay = -1;
  let festEvent = null;                      // G21: heutiges Fest, solange der Schmuck steht
  let feast = null, feastKey = null;         // G9: Laternen und Wimpel nach dem Abspann
  let decorKey = null;                       // G15: Festschmuck, gilt für diesen Tag und Stand
  let decor = null;
  let shadowProps = null;
  let wreck = null;               // G6: Ballonwrack neben dem Landeplatz (null = neu prüfen)
  let feedProps = null;           // Futter in den Trögen für die Darstellung (null = neu bilden)
  let troughs = null;             // stehende Tröge der Welt (null = neu suchen)
  let hudKey = { energy: '', coins: '', date: '', hint: '', rest: '', scene: '' };
  let stopAsked = false;          // rest.stop ist unterwegs
  const friendDue = [];           // Sätze zu neuen Freundschaftsstufen (B26) und Rezepten (H5), die noch warten
  let friendNow = null;           // { text, left } der Satz, der gerade steht
  let festSaid = '';              // letzter Satz zum Fest (G21), er wiederholt sich nicht
  let digAsked = null;            // Rückfrage vor dem Ausgraben, die noch gilt (H8, hof.js · askTwice)
  const invites = createInvites({ actorId, otherId });      // was die andere anstößt (B25)
  const cardsDue = [];            // Kapitel, deren Abschlusskarte noch aussteht (G7)
  let giftDue = null;             // neue Gabe, deren Meldung noch aussteht
  let cardShown = null, cardAfter = null;   // zuletzt gezeigte Morgenkarte · Karte, die wartet, bis nichts mehr offen ist
  let morningEnergy = null;       // Kraft der eigenen Figur direkt nach dem Wecken (für die Morgenkarte)
  let stepClock = 0;
  let waterSound = 0;             // zuletzt gestellter Dauerklang: 1 am Wasser, 0 nicht, -1 neu stellen
  let musicPlace = 'hof';         // Szene des Musikstücks am Ort der eigenen Figur (audio/music.js · sceneOf)
  const roomView = createRoomView();              // enge Räume: Ich-Sicht von selbst (D5)
  const veiled = new Set();       // Figuren, die gerade zu dicht vor dem Auge stehen und deshalb nicht gezeichnet werden
  let lastLook = null;            // Blickrichtung im letzten freien Bild (Hinweise)
  let lastOwn = null;             // Ort der eigenen Figur im letzten Bild (Schrittklang)

  // Stände der Figuren: prev/cur für die Gastgeberin (Zwischenbild im Schritt), Puffer mit Empfangszeit für das Gastgerät
  const poseOf = (a, held = null) => ({ pos: [...a.pos], yaw: a.yaw, pitch: a.pitch, held });
  let cur = Object.fromEntries(Object.entries(checkpoint.actors).map(([id, a]) => [id, poseOf(a)]));
  let prev = cur;
  const buffer = [];              // { at, tick, actors }
  let poseTick = -1;
  let lastTick = checkpoint.clock?.tick || 0;
  const slots = Object.fromEntries(Object.entries(checkpoint.actors).map(([id, a]) => [id, a.slot]));

  // ---------- Datensätze der Phase 1: Spiegel des bestätigten Stands ----------
  const rec = Object.fromEntries(MIRRORED.map((name) => [name, {}]));
  let ghostCount = 0;
  function loadRecords(state) {
    for (const name of MIRRORED) rec[name] = plain(state.records?.[name] || {});
    ghostCount = Object.keys(rec.ghost).length;
  }
  /** Übernimmt die Datensätze eines Deltas und meldet, welche Sammlungen sich geändert haben. */
  function absorb(delta) {
    const touched = new Set();
    // 7M und H5: Stand davor, sobald sich Ruf, Auftrag, Nebengeschichte oder Kapitel ändern
    const earnedBefore = (delta.records || []).some((r) => EARNING.includes(r.collection)) ? Object.fromEntries(EARNING.map((name) => [name, { ...rec[name] }])) : null;
    const had = { story: { ...rec.story }, ability: { ...rec.ability }, festival: { ...rec.villageFestival }, built: Object.keys(rec.villageFund?.main?.done ?? {}) };
    for (const r of delta.records || []) {
      if (!MIRRORED.includes(r.collection)) continue;
      if (r.value === null) delete rec[r.collection][r.id]; else rec[r.collection][r.id] = plain(r.value);
      if (r.collection !== 'inventory' || r.id === actorId) touched.add(r.collection);      // was die andere trägt, zeigt hier keine Fläche
    }
    if (touched.has('ghost')) {
      ghostCount = Object.keys(rec.ghost).length;
      if (othersGhosts()) teacher.news('ghost', nameOf(rec.look[otherId]));
    }
    const help = teacher.state();
    invites.absorb(delta, { records: rec, tick: lastTick, explained: !help.off && !help.seen.includes('ghost') });
    if (touched.has('creature')) shadowNews(delta);
    if (touched.has('rest') && rec.rest[actorId]) dropGift();             // B24: am nächsten Morgen ist die Hand frei
    if (touched.has('inventory') || touched.has('can')) paintSlots();
    if (delta.blocks?.length || touched.has('thread')) litKey = '';
    if (delta.blocks?.length) { water.changed(delta.blocks); village?.changed(delta.blocks); decorKey = feastKey = null; }
    if (touched.has('field') || touched.has('station')) fixedProps = null;
    if (touched.has('field') || delta.blocks?.length) shadowProps = null;
    if (touched.has('story') || delta.blocks?.length) wreck = null;
    if (touched.has('trough') || delta.blocks?.length) troughs = feedProps = null;
    if (!rec.rest[actorId]) stopAsked = false;
    if (PANEL_TOUCH.some((name) => touched.has(name))) refreshPanel();
    if (touched.has('blueprint')) { freeform = freeformNext(freeform, { type: 'sync', blueprints: rec.blueprint }); freeMarks.key = ''; }
    if (journal.isOpen() && ['story', 'ability', 'storySettings', 'inventory', 'villageQuest', 'villageWish', 'villageFund', 'blueprint'].some((name) => touched.has(name))) refreshJournal();
    if (touched.has('ledger')) morning();
    mapAbsorb(delta, touched, earnedBefore);                 // 7M: Karte, Tagebuch, Neuigkeiten der Freundschaft
    const ready = touched.has('villageFund') ? FUNDS.filter(({ id }) => rec.villageFund.main?.done?.[id] !== undefined && !had.built.includes(id)) : [];
    if (ready.length) hud.setStatus(`Hedda: „${ready.map((f) => f.ready).join(' ')}“`);      // G25: Beide erfahren es, egal wer den letzten Schritt tat
    if (touched.has('villageFestival')) festNews(had.festival, delta);
    if (hasStory && touched.has('story')) cardsDue.push(...chapterEnds(had.story, rec.story, STORY_CHAPTERS));      // Korrekturen G7
    if (hasStory && touched.has('ability')) giftDue = Object.keys(rec.ability).find((id) => GIFTS[id] && !had.ability[id]) ?? giftDue;
    return touched;
  }
  loadRecords(checkpoint);

  // ---------- Material, Leiste und HUD ----------
  const inventory = () => rec.inventory[actorId] || { items: {} };
  const CANS = new Set(TOOLS.filter((x) => x.kind === 'can').map((x) => x.id));
  /** Neun Plätze: die eigene Ordnung der Figur, sonst die Reihenfolge des Katalogs. */
  const hotbar = () => {
    const inv = inventory();
    const can = canLevel(inv, rec, actorId);
    const level = can && { fill: can.water / can.power, fillText: `${can.water} von ${can.power}` };
    return barOf(inv, BAR_FALLBACK).map((blockId) => {
      const count = inv.items?.[blockId] || 0;
      return blockId ? { blockId, count, ...(count > 0 && CANS.has(blockId) ? level : null) } : null;
    });
  };
  function paintSlots() {
    hud.setSlots(hotbar(), slot);
    if (views?.inventory.isOpen()) views.inventory.update(plain(inventory()));
  }
  /** Gabe und Formstab ablegen (Korrekturen B24). → true, wenn etwas in der Hand war */
  function dropGift() {
    if (!gift && !formActive) return false;
    gift = null;
    formActive = false;
    formStart = null;
    return true;
  }
  /** Die Wahl eines Platzes legt die Gabe ab. Der Formstab bleibt: Die Leiste wählt sein Material. */
  function pickSlot(n) {
    gift = null;
    slot = ((Number(n) || 0) % 9 + 9) % 9;
    offInput?.setSlot(slot);
    paintSlots();
  }
  /** Ein Platz der Leiste trägt einen Block oder einen Gegenstand aus content/items.js (das Feld heißt in beiden Fällen blockId). */
  const isItem = (id) => !defOf(id) && !!itemDef(id);
  /** Was die eigene Figur gerade in der Hand hält: der gewählte Platz, solange davon etwas da ist. */
  const heldOwn = () => { const s = hotbar()[slot]; return s && s.count > 0 ? s.blockId : null; };

  // ---------- Flächen über der Partie: Gestenrad, Inventar, Figuren-Editor ----------
  let views = null;
  let avatar = null;
  const calm = () => { offInput?.reset(); axes.right = 0; axes.forward = 0; axes.jump = false; offInput?.release(); };
  function closeAvatar() {
    if (!avatar) return false;
    const a = avatar;
    avatar = null;
    try { a.dispose(); } catch (err) { console.error('[glimmer] Figuren-Editor', err); }
    return true;
  }
  /** Schließt die oberste offene Fläche. → true, wenn eine offen war */
  function closeTop() {
    if (hud.summaryOpen()) { hud.closeSummary(); return true; }
    if (hud.chapterOpen()) { hud.closeChapter(); return true; }
    if (journal.isOpen()) { journal.close(); return true; }
    if (closeAvatar()) return true;
    if (villagePanel.isOpen()) { villagePanel.close(); panel = null; voice.stop(); return true; }
    if (panels.isOpen()) { panels.close(); return true; }
    if (views.wheel.isOpen()) { views.wheel.close(); return true; }
    if (views.inventory.isOpen()) { views.inventory.close(); return true; }
    return false;
  }
  function closeViews() {
    let any = false;
    while (closeTop()) any = true;
    return any;
  }
  const viewOpen = () => blocked() || !!avatar || hud.summaryOpen() || !!hud.chapterOpen() || credits.isOpen() || player.busy() || ride.busy() || journal.isOpen() || panels.isOpen() || villagePanel.isOpen() || views.wheel.isOpen() || views.inventory.isOpen();
  function openInventory() {
    if (!active() || views.inventory.isOpen()) { views.inventory.close(); return; }
    closeViews();
    calm();
    teacher.did('inventar');
    views.inventory.open(plain(inventory()));
  }
  function openWheel() {
    if (!active() || views.wheel.isOpen()) { views.wheel.close(); return; }
    closeViews();
    calm();
    views.wheel.open();
  }
  // Beim ersten Betreten einer Geschichtswelt gestaltet jede ihre Figur (B10). Vorgemerkt beim ersten setRunning(true), geöffnet im Bild,
  // sobald nichts anderes offen ist und keine Szene läuft oder ansteht. Schließt eine Pause oder Szene den Editor, fragt er danach noch einmal.
  let figureDue = null;           // null: noch nicht geprüft
  let sceneWait = 0;
  const figureKey = FIGURE_KEY + checkpoint.worldId;
  function askFigure() {
    const mine = rec.look[actorId];
    figureDue = hasStory && (!mine || sameLook(mine, defaultLook(slots[actorId]))) && !prefs.get(figureKey, null) && !prefs.get(HELP_KEY, null)?.off;
  }
  function figureDone() { figureDue = false; prefs.set(figureKey, true); }
  function openAvatar({ first = false, piece = null } = {}) {
    if (disposed || avatar) return;
    closeViews();
    calm();
    const mine = rec.look[actorId] || null;
    avatar = mountAvatar(el, {
      look: mine ? plain(mine) : undefined, slot: slots[actorId], figure: mountFigure,
      records: plain(rec), inventory: plain(inventory()),          // 7N: freigeschaltete Kleidung
      first, piece,
      onSave: (next) => { closeAvatar(); figureDone(); request('look.set', { look: next }); },
      onCancel: () => { closeAvatar(); if (first) figureDone(); },
    });
  }
  function showGesture(kind) {
    const def = gestureDef(kind);
    if (!def) return;
    if (views.wheel.isOpen()) views.wheel.close();
    const payload = { kind };
    if (def.target) {
      const point = gazePoint();
      if (!point) { hud.setStatus('Dafür brauchst du ein Ziel im Blick.'); return; }
      payload.target = point;
    }
    request('gesture.show', payload);
  }
  views = {
    inventory: mountInventory(el, {
      blocks, onBar: (bar) => request('inventory.bar', { bar }), onClose: () => {},
      onUse: (itemId) => { if (itemDef(itemId)?.kind === 'food') request('food.eat', { itemId }); },
      onWear: (itemId) => openAvatar({ piece: pieceOfItem(itemId)?.id }),
      info: (itemId) => infoLine(itemId, { day: today(), records: rec, actorId, stalls: freeStalls(rec, allTroughs()) }),
      onCraft: () => openPanel({ kind: 'craft', station: null, pos: null }),
    }),
    wheel: mountGestureWheel(el, { onPick: (kind) => showGesture(kind), onClose: () => {} }),
  };
  paintSlots();

  // ---------- Tafeln: Versandkiste und Herstellen (technik.md 11.8) ----------
  let panel = null;               // offene Tafel: { kind: 'crate', pos } oder { kind: 'craft', station, pos }
  const panels = mountPanels(el, {
    blocks,
    onAct: (kind, payload) => { request(kind, payload); },
    onClose: () => { panel = null; },
  });
  const villagePanel = mountVillagePanel(el, {
    blocks, onAct: (kind, payload) => request(kind, payload), onClose: () => { panel = null; voice.stop(); },
  });
  /** Bedienimpulse der Gabe Freies Formen aus Tagebuch und HUD (ui/hud.js · freeformNext). 'drop' legt jede Gabe ab. */
  function onFreeform(e) {
    if (e.type === 'drop') { dropGift(); return; }
    if (!rec.ability.freiform) return;
    if (e.type === 'journal') { openJournal('blueprints'); return; }
    freeform = freeformNext(freeform, e);
    if (e.type === 'hold' || e.hold) { gift = 'freiform'; formActive = false; formStart = null; setSuggest(false); journal.close(); }
    else refreshJournal();
  }
  const credits = mountCredits(el, { covered, onAct: (kind, payload) => request(kind, payload), onOpen: () => { calm(); onScene(); } });
  const creditsFor = () => creditsData({
    view: storyView(STORY_CHAPTERS, { records: rec, actors: cur }, actorId, { anchor }), chapters: STORY_CHAPTERS, records: rec, actorId, actors: cur,
    names: Object.fromEntries(Object.keys(rec.look).map((id) => [id, nameOf(rec.look[id])])),   // 7N: Namen aus dem bestätigten Datensatz
  });
  const ride = createRide(el, { stage });                     // G9: Blende der Ballonfahrt
  const valleyBasket = anchor('himmelsinseln', 'korb-tal');
  const valley = createValleyMap({ world, blocks, places });   // 7M: Geländebild der besuchten Flächen für die Karte
  valley.update(rec);
  const journal = mountJournal(el, {
    blocks, helpers: FREEFORM, onFreeform,
    onScene(id) { journal.close(); if (!player.view(id)) hud.setStatus('Gerade lässt sich keine Szene ansehen.'); },
    map: valley,
    onCredits() { journal.close(); credits.play(creditsFor()); },
    onAct(kind, payload) { journalFeedback = ''; request(kind, payload); },
    onClose() { journal.close(); },
    onForm() {
      if (!rec.ability.formstab) return;
      gift = null;
      formActive = !formActive;
      formStart = null;
      if (formActive) setSuggest(false);
      journal.close();
    },
    onGift(id) {
      if (!rec.ability[id]) return;
      gift = gift === id ? null : id;
      formActive = false;
      formStart = null;
      setSuggest(false);
      journal.close();
    },
  });
  let journalTarget = null;
  function journalData() {
    const view = storyView(STORY_CHAPTERS, { records: rec, actors: cur }, actorId, { anchor, partner: nameOf(rec.look[otherId]) });
    return {
      view, names: playerNames({ records: rec }, actorId),
      chapters: STORY_CHAPTERS, records: rec, actorId, actors: cur, yaw: turnOf(look.yaw, 15), day: today(), target: journalTarget, anchors,
      feedback: journalFeedback, formActive, gift, peaceful: !!rec.storySettings.main?.peaceful, freeform,
      balloon: valleyBasket ? [{ pos: valleyBasket, placeId: 'himmelsinseln' }] : null,
      scenes: scenes.filter((s) => rec.sceneSeen[s.id] && rec.sceneSeen[s.id].how !== 'fehler').map((s) => ({ id: s.id, name: s.name })),
      find: findCircle(rec, checkpoint.seed, friendHelps(rec, 'find').length > 0),
      lore: LORE,                                             // auch ohne Wildnis: Die Kapitel erzählen fünf davon (Korrektur G3)
    };
  }
  function refreshJournal() { journal.update(journalData()); }
  function openJournal(page = null) {
    if (!active() || !hasStory || journal.isOpen()) return;
    closeViews();
    calm();
    teacher.did('tagebuch');
    journalTarget = target?.adjacent ? [...target.adjacent] : null;
    journalFeedback = '';
    journal.open({ ...journalData(), recap: page ? false : offerRecap, page });
    offerRecap = false;
  }
  const allTroughs = () => (troughs ??= troughsOf({ world, sites: stalls, records: rec }));
  /** Mit einem Tier in der Hand: der nächste Trog mit freiem Platz (Wegweiser, H15) oder null. */
  function stallFor(pos) {
    const far = (c) => Math.hypot(c[0] - pos[0], c[1] - pos[1], c[2] - pos[2]);
    return allTroughs().filter((c) => freeStalls(rec, [c]) > 0).sort((a, b) => far(a) - far(b))[0] ?? null;
  }
  let dialogNotice = '';
  let dialogTick = 0;
  const bagOf = (name) => plain(rec[name].main?.items || {});
  // 7N: Uhr der Welt aus ihrer Tageslänge (10, 14 oder 20 Minuten), nicht die feste Länge der Hofprobe
  const worldClock = () => clockFor(dayLengthOf(rec));
  const today = () => worldClock().timeOf(lastTick).day;
  /** Was beide zusammen in den Taschen haben: Aufträge nehmen aus beiden (Korrekturen H2). */
  const sharedBag = () => Object.fromEntries(Object.values(rec.inventory).flatMap((inv) => Object.keys(inv?.items ?? {})).map((id) => [id, sharedCount(rec, id)]));
  /** G25: bei Hedda alle Wünsche und die Dorfkasse, bei den anderen der eigene Wunsch. */
  function wishesAt(personId, state) {
    const all = villageWishes(state);
    if (!all) return null;
    return personId === 'hedda' ? { ...all, line: fundLine(all.fund) } : { open: all.open.filter((w) => w.personId === personId) };
  }
  function panelData() {
    if (!panel) return null;
    if (panel.kind === 'village') {
      const state = { records: rec, clock: { tick: lastTick } };
      const event = villageFestival(lastTick, rec), here = atFestival(), well = hasWell();   // G21: Was fehlt, steht auch in der Tafel einer Person
      const fest = event && !well ? { ...event, description: withoutWell(event.description) } : event;
      const festival = fest && { ...fest, here, share: shareNow(), description: addressText(fest.description, playerNames(state, actorId)) };   // 7N: Anrede
      const conversation = villageConversation(state, panel.personId, actorId, { well });
      const blueprint = panel.personId === 'hedda' && conversation
        ? (chestPlanUnlocked(rec) ? 'Bauplan für die Gemeinschaftstruhe freigeschaltet. Ihr baut sie an der Werkbank.' : CHEST_PLAN_HINT)
        : '';
      return {
        conversation, blueprint, festival, wishes: wishesAt(panel.personId, state), names: playerNames(state, actorId),
        shop: shopView({ state, world, actor: cur[actorId], config }, panel.personId),
        items: inventory().items, shared: sharedBag(), coins: rec.purse.main?.coins ?? 0, notice: dialogNotice, day: today(), records: rec, actorId, stalls: freeStalls(rec, allTroughs()),
      };
    }
    if (panel.kind === 'chest') {
      return { pos: [...panel.pos], inventory: plain(inventory()), chest: plain(rec.chest[cellKey(panel.pos)]?.items ?? {}), transferMax: STORAGE_MAX };
    }
    if (panel.kind === 'crate') {
      return {
        pos: [...panel.pos], inventory: plain(inventory()), shipping: bagOf('shipping'), delivery: bagOf('delivery'), order: bagOf('order'),
        catalog: orderCatalog(village), coins: rec.purse.main?.coins ?? 0, day: today() + 1, records: rec, actorId, stalls: freeStalls(rec, allTroughs()),   // die Ware kommt morgen
      };
    }
    const station = panel.station ? { id: panel.station.id, name: panel.station.name, pos: [...panel.pos] } : null;
    const recipes = recipesAt(station ? station.id : null).map((recipe) => {
      const locked = recipeLock(recipe.id, rec) || friendRecipeLock(recipe.id, rec);   // 7M: manche Rezepte öffnet die Freundschaft
      return locked ? { ...recipe, locked } : recipe;
    });
    const data = { station, recipes, inventory: plain(inventory()), day: today(), records: rec };
    const job = station ? rec.station[cellKey(panel.pos)] : null;
    if (job) data.job = { recipeId: job.recipeId, ready: job.ready, today: today() };
    return data;
  }
  function openPanel(next) {
    if (!active()) return;
    closeViews();
    calm();
    panel = next;
    if (next.kind === 'village') {
      dialogNotice = '';
      const data = panelData();
      villagePanel.open(data);
      speak(data);
    } else if (next.kind === 'chest') panels.openChest(panelData());
    else if (next.kind === 'crate') panels.openCrate(panelData());
    else panels.openCraft(panelData());
  }
  /** Der Gesprächstext der offenen Tafel mit der Stimme der Person, jeder Text einmal je Öffnen. */
  function speak(data) {
    const c = data?.conversation;
    if (c?.text) voice.say(addressText(c.text), voiceOf(c.id), { key: `${c.id}|${c.text}` });
  }
  function refreshPanel() {
    if (panel && villagePanel.isOpen()) { const data = panelData(); villagePanel.update(data); speak(data); }
    if (panel?.kind === 'chest' && world.getBlock(...panel.pos) !== CHEST_BLOCK) {
      panels.close();
      panel = null;
    }
    if (panel && panels.isOpen()) panels.update(panelData());
  }

  // ---------- Klang und Musik (technik.md 11.6 und 11.11) ----------
  const volume = { ...AUDIO_DEFAULT, ...(prefs.get(AUDIO_KEY, null) || {}) };
  volume.sound = unit(volume.sound);
  volume.music = unit(volume.music);
  volume.voice = unit(volume.voice);
  // Ein Audiokontext für Klang, Musik und Stimmen. Er entsteht mit der ersten Eingabe und kommt nach jeder Unterbrechung zurück.
  const gate = createAudioGate({ start() { sounds.resume(); music.resume(); voice.resume(); } });
  const tones = createTones();                              // ein Worker rechnet für alle drei, er entsteht mit der ersten Eingabe
  const sounds = createSounds({ context: gate.context, tones });
  const music = createMusic({ context: gate.context, tones });
  const voice = createVoice({ context: gate.context, tones });    // Stimmen in Gesprächen und Szenen (technik.md 17.7)
  const weatherSound = createWeatherSound({ play: sounds.play });
  let quiet = false;              // Pause: Dauerklänge und Donner schweigen (still)
  sounds.setVolume(volume.sound);
  music.setVolume(volume.music);
  voice.setVolume(volume.voice);
  const offGate = bindAudioGate(gate, el);
  /** Eingabe der Spielerin, die nicht über el kommt (Menü, Szene, Tastatur). */
  const wake = () => gate.wake({ input: true });
  /** Pause: Musik und Dauerklänge schweigen, Klänge der Bedienung bleiben. Danach stellt das nächste Bild die Dauerklänge neu. */
  function still(on) {
    quiet = on;
    music.hush(on);
    if (on) { weatherSound.step({ quiet }); sounds.play('water', { gain: 0 }); } else waterSound = -1;
  }
  /**
   * Klang einer bestätigten Revision, genau einer je Gerät: am Ort der Figur, die gehandelt hat, sonst bei der Hörerin.
   * Die Gastgeberin übermittelt die Aktionsart mit der Live-Nachricht. Ältere Nachrichten liefern den Klang aus dem Delta.
   * Abgelehntes bleibt hier still (die eigene Ablehnung klingt in settle). Der Erlös klingt mit der Morgenkarte.
   */
  function chime(delta, kind = null) {
    if (delta.cause === 'sys.trade') return;
    const acted = delta.cause && typeof delta.cause === 'object';
    if (acted && (delta.records || []).some((r) => r.collection === 'lastActions' && r.value?.accepted === false)) return;
    const name = soundOfDelta(delta, acted ? kind : null);
    if (!name) return;
    const by = acted ? delta.cause.actorId : null;
    if (kind === 'village.talk' && by === actorId && volume.voice > 0) return;                   // hier spricht die Person selbst (speak)
    sounds.play(name, by && cur[by] ? { pos: [...cur[by].pos] } : {});
  }
  const berryKey = BERRY_KEY + checkpoint.worldId;
  const shadowKey = SHADOW_KEY + checkpoint.worldId;
  let shadowTold = prefs.get(shadowKey, null);
  const tellShadow = (value) => { shadowTold = value; prefs.set(shadowKey, value); };
  /** Schatten dieser Welt auf diesem Gerät (G16): die erste Nacht mit ihnen merken, das erste Heimleuchten melden. */
  function shadowNews(delta) {
    if (shadowTold === 'heim') return;
    if (delta.cause === 'sys.creatures' && delta.records.some((r) => r.collection === 'inventory')) {
      tellShadow('heim');
      hud.setStatus('Der Schatten hat sein Licht wiedergefunden.');
    } else if (!shadowTold && Object.values(rec.creature).some((c) => c.kind === 'schatten' && !c.cave)) tellShadow('gesehen');
  }
  /** Morgen: die Abrechnung der Nacht im HUD, sobald der Verkauf gebucht ist (technik.md 11.8 showSummary). */
  function morning() {
    const l = rec.ledger.main;
    if (!l || !Number.isInteger(l.day)) return;
    const date = dateOf({ day: l.day, seed: checkpoint.seed });
    const energy = rec.energy[actorId] || null;
    const woke = morningEnergy ?? energy?.value ?? null;
    const note = woke === null ? null : woke <= MORNING.empty ? 'exhausted' : woke <= MORNING.awake ? 'awake' : woke <= MORNING.late ? 'late' : null;
    morningEnergy = null;
    const berries = !prefs.get(berryKey, null), berry = berries && berryNote(rec, actorId);
    const notes = dayNotes(l.day, rec, { actorId, berries, village: !!village, shadows: shadowTold === 'gesehen' && !!rec.ability.thread });
    showMorning({
      day: l.day, date, weather: date.weather, earned: l.earned || 0,
      sold: Object.keys(l.sold || {}).sort().map((itemId) => ({ itemId, n: l.sold[itemId] })),
      energy: energy ? { value: energy.value, max: energy.max } : null,
      ...(note ? { note } : {}),
      notes, berries: !!berry && notes.includes(berry), shadows: notes.includes(SHADOW_NOTE),
    });
  }
  /**
   * Die Karte nimmt jede Taste an sich und gibt die Maus frei. Unter einer Szene, dem Menü oder einer Tafel stört sie oder bleibt
   * ungesehen: Dann wartet sie, das Bild zeigt sie danach (frame).
   */
  function showMorning(card) {
    if (!hud.summaryOpen() && viewOpen()) { cardAfter = card; return; }
    const again = card === cardShown;
    cardAfter = null;
    cardShown = card;
    calm();
    hud.showSummary(card);
    if (card.berries) prefs.set(berryKey, true);
    if (card.shadows && shadowTold === 'gesehen') tellShadow('gesagt');
    if (card.earned > 0 && !again) sounds.play('coins');
  }
  /** Vor einer Pause oder Szene: Eine offene Karte kommt danach wieder. */
  function stashMorning() {
    if (hud.summaryOpen()) { cardAfter = cardShown; hud.closeSummary(); }
    if (hud.chapterOpen()) { cardsDue.unshift(hud.chapterOpen()); hud.closeChapter(); }
  }
  /**
   * Gabe und Kapitelende (Korrekturen G7), je Bild. Beides wartet, bis nichts mehr offen ist und keine Szene läuft oder ansteht. Zeigt S01 die
   * Gabe oder kommt gleich die Karte, entfällt die Meldung. Der Glimmerfaden beendet den Prolog (G6), ihn erklärt also die Karte.
   */
  function storyNews() {
    if (!giftDue && !cardsDue.length) return;
    const scene = player.busy() || !!(rec.scene.meta && sceneAhead());
    if (giftDue && (cardsDue.length || scene)) giftDue = null;
    if (scene || !running || viewOpen() || rec.rest[actorId] || isDown(rec, actorId)) return;
    if (giftDue) { hud.setStatus(giftText(giftDue, touchOn(el))); giftDue = null; }
    if (!cardsDue.length) return;
    calm();
    hud.showChapter(chapterCard(cardsDue.shift(), { chapters: STORY_CHAPTERS, touch: touchOn(el), anchor }), { onWear: (piece) => openAvatar({ piece }) });
  }
  /** Nach dem Prolog einmal je Gerät: Stehen beide im Dunkeln nah beieinander, zeigt eine Meldung auf die leuchtenden Hälften. */
  let halvesSeen = !!prefs.get(HALVES_KEY, null);
  function halvesHint(poses) {
    if (halvesSeen || !hasStory || rec.story.prolog?.step !== 'frei' || prefs.get(HELP_KEY, null)?.off) return;
    const { hour } = worldClock().timeOf(lastTick);
    const [a, b] = Object.values(poses);
    if ((hour < 21 && hour >= 6) || !b || !running || viewOpen() || Math.hypot(...a.pos.map((v, i) => v - b.pos[i])) > GLOW_NEAR) return;
    halvesSeen = true;
    prefs.set(HALVES_KEY, true);
    hud.setStatus('Schau auf eure Anhänger.');
  }
  /** Abend vor der neuen Jahreszeit, Mitternacht, halb zwei (H19): jede Meldung einmal je Tag, sobald die Figur frei steht. */
  const eveningKey = EVENING_KEY + checkpoint.worldId;
  let eveningTold = prefs.get(eveningKey, null);
  function eveningHint() {
    if (!hasStory && !rec.calendar.main) return;
    const time = worldClock().timeOf(lastTick), due = eveningNote(time, rec), id = due && `${time.day}:${due.id}`;
    if (!due || id === eveningTold) return;
    eveningTold = id;
    prefs.set(eveningKey, id);
    hud.setStatus(due.text);
  }
  /** „Aufstehen“ im HUD und jede Bewegung im Liegen: die Ruhe beenden, einmal fragen genügt. */
  function wakeUp() {
    if (!rec.rest[actorId] || stopAsked || !running) return;
    stopAsked = true;
    if (!request('rest.stop', {})) stopAsked = false;
  }

  // ---------- Aktionen ----------
  let sceneCheck = 0;             // Bild, ab dem die Gastgeberin wieder nach einer fälligen Szene fragt
  let counter = checkpoint.lastActions?.[actorId]?.actionId || 0;
  let pending = null;             // gesendete, noch nicht bestätigte Aktion
  let lastResult = null;          // Ergebnis der letzten eigenen Aktion
  const waiting = [];             // Wünsche, die auf die Bestätigung der vorigen oder das Ende des Sicherns warten
  const WAIT_MAX = 8;             // so viele dürfen warten, auch solange die Uhr zum Sichern steht
  const later = [];               // Gastgeberin: Wünsche der anderen, solange die Uhr steht
  /** → true: angenommen (gesendet oder wartend) · false: verfallen, die Spielerin liest warum (busy) */
  function request(kind, payload) {
    if (!running && !saving) return false;
    if (!running || pending) {
      if (waiting.length >= WAIT_MAX) { busy(kind); return false; }
      waiting.push({ kind, payload });
      return true;
    }
    dispatch({ actorId, actionId: ++counter, kind, payload });
    return true;
  }
  /** Die Schlange ist voll: sagen, dass dieser Wunsch nicht zählt. Was niemand gedrückt hat (Buchführung der Szene, Licht), bleibt still. */
  function busy(kind) {
    if (kind.startsWith('scene.') || kind === 'combat.carry') return;
    const text = 'Einen Moment, die Verbindung kommt nicht nach.';
    hud.setStatus(text);
    sounds.play('reject');
    if (villagePanel.isOpen()) { dialogNotice = text; refreshPanel(); }
    if (journal.isOpen()) { journalFeedback = text; refreshJournal(); }
    panels.say(text);
    views.inventory.say(text);
    if (kind === 'inventory.bar') paintSlots();              // das Inventar zeigt die Ordnung schon, sie gilt aber nicht
  }
  /** Den nächsten wartenden Wunsch absenden. In einer Pause bleibt er liegen, setRunning(true) holt ihn nach. */
  function nextWish() {
    if (!running || pending) return;
    const next = waiting.shift();
    if (next) request(next.kind, next.payload);
  }
  function dispatch(action) {
    sent = action;
    if (host) { settle(apply(action)); return; }
    pending = action;
    hud.setPending(true);
    send('reliable', { type: 'action', ...action });
  }
  let mealAt = -Infinity;         // Uhr des letzten gemeinsamen Essens: so lange steigen die Herzen auf (H22)
  /** Eine Revision dieses Geräts: Spiegel nachführen, Journal benachrichtigen. */
  function record(delta, kind = null) {
    const idle = !rec.scene.main;
    const fed = kind === 'animal.feed' && delta.cause?.actorId === actorId ? delta.records?.find((r) => r.collection === 'trough') : null;
    const had = fed ? rec.trough[fed.id]?.feed ?? 0 : 0;
    // H7: Was beim Abbauen aus Trog, Stock oder Fass mitkommt
    const mine = kind === 'block.remove' && delta.cause?.actorId === actorId ? delta.records?.find((r) => r.collection === 'inventory' && r.id === actorId) : null;
    const packed = mine ? packedText({ before: inventory().items, after: mine.value.items, pos: delta.blocks[0].pos, animals: rec.animal }) : '';
    // G9: Fährt die eigene Figur mit dem Ballon, ist die Sicht frei. Hinter der Blende steht sie schon am anderen Ende
    const trip = rideOf(STORY_CHAPTERS, delta, kind, cur, { actorId, anchor }), stepBefore = rec.story.finale?.step;
    if (trip) { stashMorning(); closeViews(); calm(); }
    absorb(delta);
    if (trip) ride.start({ ...trip, scene: !!rec.scene.meta && sceneAhead() });
    if (rec.story.finale?.step === 'abspann' && stepBefore !== 'abspann') closeViews();
    if (packed) hud.setStatus(packed);
    if (fed) hud.setStatus(`${fed.value.feed - had} Futter eingefüllt, ${inventory().items?.[FEED] || 'keins'} übrig.`);
    // Beginnt eine Szene gleich nach einem Ortswechsel (Ballonfahrt), kennt kein Schritt mehr den neuen Platz: alle Figuren aus dem Stand
    if (rec.scene.main) placeActors(idle ? actorsOf(sim.readState()) : delta);
    sceneCheck = 0;
    if (delta.cause === 'sys.day') morningEnergy = rec.energy[actorId]?.value ?? null;
    chime(delta, kind);
    if (sharedMeal(delta)) {
      mealAt = lastTick;
      teacher.learn('tisch');
      hud.setStatus(`Zusammen schmeckt es besser: +${SHARED_BONUS} Energie für euch beide.`);
      sounds.play('story.agree');
    }
    try { onDelta(delta); } catch (err) { console.error('[glimmer] Journal', err); }
  }
  /** Gastgeberin: Aktion prüfen und anwenden, Delta und Ergebnis an die Gegenstelle. → Ergebnis */
  function apply(action) {
    let out;
    try { out = sim.submitAction(action); } catch (err) {
      // falsch geformte Aktion: nichts hat sich geändert, die Absenderin erhält eine Ablehnung ohne Revision
      console.warn('[glimmer] Aktion verworfen', err);
      out = { result: { actorId: action.actorId, actionId: action.actionId, accepted: false, reason: 'unknown_kind', rev: null }, delta: null, chunks: [] };
    }
    const { result, delta, chunks } = out;
    if (delta) {
      // Eine reine Inventaränderung kann Herstellen oder eine neue Leistenbelegung sein.
      send('reliable', { type: 'delta', ...delta, kind: action.kind });
      stage.dirty(chunks);
      record(delta, action.kind);
    }
    if (action.actorId !== actorId) send('reliable', { type: 'result', ...result });
    return result;
  }
  /** Der eine Satz zu einer abgelehnten eigenen Aktion, im Tagebuch, im Dorfgespräch und im Spielbild derselbe (Korrekturen B1). */
  function refusal(reason, { kind, payload } = {}) {
    if (villagePanel.isOpen() && reason === 'locked') return 'Dafür braucht ihr mehr Ruf.';
    const ore = kind === 'block.remove' && reason === 'no_tool' ? oreText(world.getBlock(...payload.pos)) : '';
    if (ore) return ore;
    const view = kind?.startsWith('story.') ? storyView(STORY_CHAPTERS, { records: rec, actors: cur }, actorId, { anchor }) : null;
    // H9: Fehlen dem leeren Stock Blumen, oder sammeln seine Bienen noch?
    if (kind === 'hive.collect' && reason === 'not_ready' && hivesFed({ world, sites: config.hives, records: rec }).get(payload.pos.join(','))?.fed) reason = 'wait';
    const step = view && STORY_CHAPTERS[view.chapterId].steps.find((s) => s.id === view.id);
    return storyReason(reason, {
      kind, payload, view, step, peaceful: !!view?.peaceful,
      partner: playerNames({ records: rec }, actorId).other, thread: controlText('thread', touchOn(root)),
      have: sharedCount(rec, step?.when?.itemId), season: calendarOf(today()).season, fabius: fabiusReturn(today()),
    }) ?? reasonText(reason || 'unknown_kind', kind);
  }
  /** Ergebnis der eigenen Aktion: Meldung bei Ablehnung, nächsten wartenden Wunsch absenden. */
  function settle(result) {
    lastResult = { actionId: result.actionId, accepted: !!result.accepted, reason: result.reason ?? null, rev: result.rev ?? null };
    const own = sent && sent.actionId === result.actionId ? sent : null;
    pending = null;
    hud.setPending(false);
    if (!waiting.length) { panels.say(''); views.inventory.say(''); }
    if (own?.kind.startsWith('scene.')) { nextWish(); return; }   // Buchführung der Szene, ohne Meldung
    const why = result.accepted ? '' : refusal(result.reason, own ?? {});
    if (why && own?.kind === 'story.agree' && player.busy()) player.refused(why);
    if (result.accepted && (own?.kind === 'block.set' || own?.kind === 'block.remove')) teacher.did('bauen');
    if (result.accepted && own?.kind === 'village.festival' && !own.payload.itemId) {        // G21: Die Leihgabe kommt mit einem Satz
      const lend = FEST_SHARE[festivalToday(lastTick, rec)?.season]?.lend;
      if (lend) hud.setStatus(`${personDef(lend.personId).name}: „${lend.text}“`);
    }
    if (result.accepted && own?.kind === 'cache.open') {
      hud.setStatus('Gefunden: ' + lootText(cacheLoot(checkpoint.seed, own.payload.pos, rec), (id) => defOf(id)?.name || itemDef(id)?.name || id));
    }
    if (result.accepted && own?.kind === 'lore.read') {
      const lore = wildUse({ state: { seed: checkpoint.seed, generator: checkpoint.generator, records: rec }, blockId: 'block.inscription', pos: own.payload.pos })?.lore;
      if (lore) hud.setStatus(`${lore.title}: „${lore.text}“`);
    }
    // W7: zu Hause, und die andere ist noch oben
    if (result.accepted && ['combat.wake', 'travel.home'].includes(own?.kind) && travelEnd(STORY_CHAPTERS, cur[otherId]?.pos, { records: rec, anchor }) === 'himmelsinseln') {
      hud.setStatus(`${nameOf(rec.look[otherId]) || 'Die andere'} ist noch auf den Himmelsinseln. Der Ballon hinter dem Hof bringt dich hin.`);
    }
    if (own?.kind.startsWith('blueprint.')) {
      freeform = freeformNext(freeform, { type: 'result', kind: own.kind, payload: own.payload, accepted: !!result.accepted });
      freeMarks.key = '';
    }
    if (villagePanel.isOpen()) {
      dialogNotice = result.accepted ? (waiting.length ? dialogNotice : '') : why;
      if (result.accepted && own?.kind === 'shop.buy' && animalOfItem(own.payload.itemId)) dialogNotice = 'Nehmt es in die Hand und bringt es an den Trog. Den Rest macht es selbst.';
      refreshPanel();
    }
    if (journal.isOpen()) {
      journalFeedback = why;
      refreshJournal();
    }
    if (!result.accepted) { hud.setStatus(why); sounds.play('reject'); }
    nextWish();
  }
  /** Schmuck des Marktplatzes am Festtag (content/people/festschmuck.js) oder null. Seine Zellen stehen nur im Bild. */
  function decorNow(inScene) {
    const event = village && !inScene ? festivalToday(lastTick, rec) : null, key = event ? `${event.id}:${event.finale}` : '';
    if (key === decorKey) return decor;
    decorKey = key;
    festEvent = event;
    decor = event && festDecor({ season: event.season, after: event.finale, market: village.marketAt(), getBlock: world.getBlock, isSolid: (id) => blocks.list[blocks.index[id]]?.solid === true, ways: village.festivalWays() });
    stage.overlay(decor?.cells ?? null, 'fest');
    return decor;
  }
  /** G9: Am Tag des Abspanns und zwei Tage danach feiert Lindhain. Ein Fest am selben Tag schmückt zusätzlich. */
  function feastNow(inScene) {
    const key = village && !inScene && feastDay(rec, today()) ? 'an' : '';
    if (key === feastKey) return feast;
    feastKey = key;
    feast = key ? festDecor({ season: 'finale', name: 'feier', market: village.marketAt(), getBlock: world.getBlock, isSolid: (id) => blocks.list[blocks.index[id]]?.solid === true }) : null;
    return feast;
  }
  const othersGhosts = () => Object.values(rec.ghost).filter((g) => g.by !== actorId).length;
  /** Eigener Faden, solange die Figur noch an seinem Fußpunkt steht. */
  const ownThread = () => { const t = rec.thread[actorId]; return t && threadActive(t, cur[actorId]?.pos) ? t : null; };
  /** Die große Laterne am Lichterabend (G21) steht nur im Bild, der Blickstrahl ginge hindurch. Punkt auf dem Strahl nahe bei ihr oder null. */
  function lampInSight() {
    const market = gaze && festNote(village ? villageFestival(lastTick, rec) : null) && villageFestival(lastTick, rec).season === 'winter' ? village.marketAt() : null;
    if (!market) return null;
    const light = festLight({ market, well: wellAt(market) }), along = light.reduce((n, v, i) => n + (v - gaze.eye[i]) * gaze.dir[i], 0);
    const point = gaze.eye.map((v, i) => v + gaze.dir[i] * along);
    if (along <= 0 || along > THREAD_RANGE || Math.hypot(...point.map((v, i) => v - light[i])) > 0.8) return null;
    return (stage.raycast(gaze.eye, gaze.dir, along)?.distance ?? Infinity) < along ? null : point;
  }
  /** Auslöser „Faden“: einen aktiven eigenen Faden lösen, sonst auf den Punkt im Blick halten (technik.md 10.7). */
  function threadAct() {
    if (!rec.ability.thread) { hud.setStatus(hasStory ? 'Den Glimmerfaden erhaltet ihr im Prolog auf Weidenhang.' : 'locked'); return; }
    if (reviveAct()) return;                       // 7K: zuerst die gefallene Partnerin holen
    if (ownThread()) { request('thread.release', {}); return; }
    const point = lampInSight() ?? gazePoint(THREAD_RANGE);
    if (!point) { hud.setStatus('Der Faden braucht ein Ziel in Sicht, höchstens 16 Blöcke entfernt.'); return; }
    request('thread.hold', { target: point });
  }
  /**
   * Die Saat für das nächste Feld: der gewählte Platz, wenn er Saat trägt. Sonst die erste Saat im Bestand, bevorzugt eine,
   * die in die Jahreszeit passt.
   */
  function seedInHand() {
    const items = inventory().items || {};
    const picked = hotbar()[slot];
    if (picked && picked.count > 0 && cropOfSeed(picked.blockId)) return picked.blockId;
    // 7F: Setzlinge nach ihrer Pflanzzeit (sowSeasons), Glimmersaat erst nach dem Finale
    const open = finaleDone(rec);
    const seeds = Object.keys(items).sort().filter((id) => items[id] > 0 && cropOfSeed(id) && (open || !cropOfSeed(id).glimmer));
    const season = calendarOf(today()).season;
    return seeds.find((id) => sowSeasons(cropOfSeed(id)).includes(season)) || seeds[0] || null;
  }
  /** Was ein Nachmittag im Bett verpassen ließe, für den Hinweis am Bett (H17): das Fest von heute, sonst der Schritt, der auf den Abend wartet (G6). */
  function aheadToday() {
    const fest = village ? festivalAhead(lastTick, rec) : null;
    if (fest) return `heute ist noch ${fest}`;
    const step = STORY_CHAPTERS.prolog?.steps.find((s) => s.id === rec.story.prolog?.step);
    return step?.when?.op === 'evening' ? 'ab 18 Uhr geht eure Geschichte weiter' : '';
  }
  /** Was „Benutzen“ am Ziel im Blick täte (hof.js, technik.md 11.11). Je Bild für Hinweis und Zielanzeige, beim Auslösen für die Aktion. */
  function useNow() {
    if (sight.person) {
      const { chapterId, stepId } = sight.goal?.payload ?? {};
      const step = STORY_CHAPTERS[chapterId]?.steps.find((s) => s.id === stepId);
      if (handsTo(step, sight.person.id, sight.goal, { records: rec, actors: cur })) return sight.goal;   // Branniks Erz (G4)
      return { panel: 'village', personId: sight.person.id, verb: 'Ansprechen', what: sight.person.name };
    }
    // Geschichte: am Leuchtpunkt zustimmen oder bedienen (Korrekturen G1). Wer schon bereit ist, löst hier nichts Fremdes aus (das Fass am See, den Boden darunter)
    // Neben der Marke geht vor, was direkt im Blick liegt: ein Ding mit eigener Bedienung (die Versandkiste am Landeplatz) oder mit Hacke, Saat und Kanne das Feld
    const day = today(), time = worldClock().timeOf(lastTick);
    const hand = {
      target, pet: sight.pet ?? null, animal: sight.animal, waterCell: sight.waterCell, held: heldOwn(), seed: seedInHand(), tick: lastTick,
      inventory: inventory(), records: rec, actorId, today: day, weather: weatherOf(checkpoint.seed, day), minute: time.minute, ahead: aheadToday(), tip: !teacher.knows('tisch'),
      homeless: !!sight.animal && Array.isArray(sight.animal.home) && world.getBlock(...sight.animal.home) !== 'block.trough',
      stalls: animalOfItem(heldOwn()) ? freeStalls(rec, allTroughs()) : null,
    };
    if (goalFirst({ goal: sight.goal, ...hand })) return sight.goal;
    if (target && atFestival()) {
      const own = festUse();
      if (own) return own;
    }
    // Ballonkorb: Fahrt zu den Himmelsinseln oder zurück, im Schritt aufstieg die gemeinsame Zustimmung (technik.md 15.1)
    const ride = target ? travelUse(STORY_CHAPTERS, target.hit, { records: rec, anchor, actorId, actors: cur, tick: lastTick, partner: nameOf(rec.look[otherId]) || undefined }) : null;
    if (ride) return ride;
    // Wildnis: Schatzkiste öffnen, Inschrift lesen (sim/wild.js, technik.md 16.1)
    const wild = target ? wildUse({ state: { seed: checkpoint.seed, generator: checkpoint.generator, records: rec }, blockId: target.blockId, pos: target.hit }) : null;
    if (wild) return wild;
    // Hof, davor 7F: Glimmerwesen (Mitbringsel, Streicheln, Anbieten) und Düngen
    return handUse(hand);
  }
  const joinRide = () => travelJoin(STORY_CHAPTERS, { records: rec, tick: lastTick, actorId, pos: cur[actorId].pos, anchor, eye: BODY.eye, reach: config.reach });
  function atFestival() {
    if (!village || !villageFestival(lastTick, rec)) return false;
    const market = village.marketAt(), pos = cur[actorId].pos;
    const near = (c) => Math.hypot(c[0] + 0.5 - pos[0], c[1] + 0.5 - pos[1] - BODY.eye, c[2] + 0.5 - pos[2]) <= config.reach;
    return !!market && (near(market) || (wellAt(market) && near(market.map((v, i) => v + WELL_FROM_MARKET[i]))));
  }
  function hasWell() {
    const market = village?.marketAt();
    return !market || wellAt(market);
  }
  function shareNow() {
    return festShare({ records: rec, clock: { tick: lastTick }, actors: cur }, actorId, { well: hasWell() });
  }
  const wellAt = (market) => world.getBlock(...market.map((v, i) => v + WELL_FROM_MARKET[i])) === 'block.water';
  /** G21: am Brunnen oder auf der Platzmitte etwas zum Fest beitragen. Was eindeutig ist, geht ohne Tafel: der passende Gegenstand
   *  in der Hand, der einzige in der Tasche oder die Leihgabe. Mit der Kanne am Brunnen bleibt es beim Wasser. */
  function festUse() {
    const market = village.marketAt(), [x, , z] = target.hit, held = heldOwn(), dx = x - market[0] - WELL_FROM_MARKET[0], dz = z - market[2];
    const well = wellAt(market) && Math.abs(dx) <= 1 && Math.abs(dz) <= 1;
    if (!(x === market[0] && z === market[2]) && (!well || CANS.has(held))) return null;
    const { name } = villageFestival(lastTick, rec), share = shareNow();
    const panel = { panel: 'village', personId: null, what: name };
    if (share.mine || share.old) return { ...panel, verb: 'Ansehen' };
    const itemId = share.options.includes(held) ? held : share.options.length === 1 ? share.options[0] : null;
    if (itemId) return { kind: 'village.festival', payload: { itemId }, verb: share.act, what: itemDef(itemId)?.name ?? defOf(itemId)?.name ?? '' };
    if (!share.options.length) return { kind: 'village.festival', payload: {}, verb: share.lend.act };
    return { ...panel, verb: share.act };
  }
  /** Spieltag des letzten Beitrags ist heute: Vermerk des heutigen Fests, sonst null. */
  const festNote = (event) => { const v = event && rec.villageFestival[event.id]; return v?.by && v.day === today() ? v : null; };
  const festAge = (note) => (Number.isSafeInteger(note?.shared) ? Math.max(0, lastTick + part - note.shared) * TICK : null);
  /** G21: Was nach einem Beitrag zu sagen ist, auf beiden Geräten: der gemeinsame Moment oder was noch fehlt. */
  function festNews(before, delta) {
    for (const [id, note] of Object.entries(rec.villageFestival)) {
      const old = before[id], event = village && festivalToday(lastTick, rec);
      if (!note.by || event?.id !== id || note.day !== today()) continue;
      const names = playerNames({ records: rec, actors: cur }, actorId), other = Object.keys(note.by).find((a) => a !== actorId);
      if (Number.isSafeInteger(note.shared) && old?.shared !== note.shared) {
        if (villagePanel.isOpen() && panel?.kind === 'village' && !panel.personId) { villagePanel.close(); panel = null; voice.stop(); }
        festSay(momentText(event.season, { sorts: sortsOf(note), dish: itemDef(note.by[other])?.name, other: names.other }));
        sounds.play('village.festival');
      } else if (!Number.isSafeInteger(note.shared) && Object.keys(note.by).length > Object.keys(old?.by ?? {}).length) {
        const share = shareNow();
        if (share?.missing && (share.mine && share.theirs || delta.cause?.actorId === actorId)) festSay(share.missing);
      }
    }
  }
  /** Auslöser „Benutzen“: wirkt nach dem Ziel. Ohne Ziel bleibt er still. */
  function useAct() {
    // W7: Solange die andere zur Fahrt ruft, stimmt „Benutzen“ am Korb zu, wohin man auch schaut
    const join = invites.now() === 'travel' && invites.ready() && !viewOpen() ? joinRide() : null;
    if (join) { request('story.travel', join); return; }
    const u = useNow();
    if (!u || u.none) return;
    teacher.did('benutzen');
    if (u.panel === 'village') { openPanel({ kind: 'village', personId: u.personId }); return; }
    if (u.panel === 'chest') { openPanel({ kind: 'chest', pos: u.pos }); return; }
    if (u.panel === 'crate') { openPanel({ kind: 'crate', pos: u.pos }); return; }
    if (u.panel === 'craft') { openPanel({ kind: 'craft', station: u.station, pos: u.pos }); return; }
    if (u.panel === 'clock') { readClock(); return; }        // 7B
    if (u.panel === 'chapter') { openJournal('chapter'); return; }
    if (u.kind === 'story.agree' && [pending, ...waiting].some((w) => w?.kind === u.kind)) return;    // zweimal gedrückt, die erste Antwort steht noch aus
    if (u.kind === 'story.agree' && isCreditsStep({ chapterId: u.payload.chapterId, id: u.payload.stepId })) { openCredits(); return; }    // G9: Zusehen
    request(u.kind, u.payload);
  }
  /** G9: „Zusehen“ am Herz der Krone. Steht S25 noch aus, kommt zuerst sie. */
  function openCredits() {
    if (rec.scene.meta && sceneAhead()) return;
    if (!credits.offer(stepView, actorId, creditsFor)) credits.play(creditsFor());
  }
  // ---------- 7K · Gefahr und Kampf (technik.md 16.8) ----------
  // Wesen und Wächter im Blick, Schlagen mit „Abbauen“, gehaltenes Licht, Fallen, Wiederbeleben mit dem Faden, Aufwachen zu
  // Hause. Entscheiden tun die Regeln (sim/creatures.js, sim/thread.js · reviveRules) und das System der Gastgeberin; hier steht
  // nur, welche Aktion eine Taste auslöst und was das HUD zeigt. Die Hofschatten aus hof.js bleiben daneben (Bericht 7A).
  let guardians = [];             // Wächterfiguren der laufenden Kapitel (guardianProps), je Bild neu
  let carrySent = 'off';          // zuletzt gemeldetes gehaltenes Licht: Kennung, '' (keins) oder 'off' (keine Gefahr)
  let wakeAt = -Infinity;         // Uhr, zu der combat.wake zuletzt gesendet wurde
  const fightQueued = () => pending?.kind === 'combat.hit' || waiting.some((w) => w.kind === 'combat.hit');
  /** Waffe in der eigenen Hand: Kennung aus WEAPONS, sonst null (leere Hand). */
  const weaponHeld = () => { const held = heldOwn(); return typeof held === 'string' && weaponDef(held) ? held : null; };
  /** Wesen und Wächter im Blickstrahl vor dem ersten Block, Reichweite nach der Waffe (Wächter 5). */
  function combatSight(eye, dir) {
    const reach = weaponDef(weaponHeld()).reach;
    if (!guardians.length && !Object.keys(rec.creature).length) return { creature: null, guardian: null };
    const wall = stage.raycast(eye, dir, Math.max(reach, 5))?.distance ?? Infinity;
    const guardian = guardianAt({ eye, dir, limit: Math.min(Math.max(reach, 5), wall), guardians });
    const creature = creatureAt({ eye, dir, limit: Math.min(reach, wall), records: rec, tick: lastTick });
    // gap: was den Schlag noch hindert, mit denselben Maßen wie die Regeln ('' = er zählt)
    const gap = creature ? hitGap(eye, creatureCenter(rec.creature[creature.id], lastTick, creature.id), reach, stage.raycast)
      : guardian ? (!inReach(guardian, eye, weaponHeld()) ? 'out_of_reach' : inView(guardian, eye, stage.raycast) ? '' : 'no_sight') : '';
    return { creature, guardian, gap };
  }
  // Was der Wächter auf diesem Gerät gerade tut: wohin er schaut (yaw, gleitet), seit wann er den Kopf schüttelt (no), welcher Augenblick schon geklungen hat
  const stance = {};
  /** Wächter dieses Bilds: Er wendet sich im Kampf der Figur zu, die er ansieht, sonst beiden. */
  function guardiansNow(dt, poses) {
    const now = lastTick + part;
    return guardianProps(STORY_CHAPTERS, rec, anchor, now).map((g) => {
      const goal = guardianFocus(g, poses), want = goal ? Math.atan2(g.pos[0] - goal[0], g.pos[2] - goal[1]) : null;
      const s = stance[g.id] ??= { yaw: want ?? 0, wrong: g.wrong, no: Infinity, rang: null };
      if (want !== null && !['warn', 'offen'].includes(g.phase)) s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * (1 - Math.exp(-dt * 7));
      if (g.wrong > s.wrong) s.no = 0; else s.no += dt;
      s.wrong = g.wrong;
      if (g.phase === 'offen' && s.rang !== g.start && g.age > 0.3) { s.rang = g.start; if (g.age < 1) sounds.play('guardian.open', { pos: g.pos }); }
      return { ...g, yaw: s.yaw, no: s.no < 1 ? s.no : null };
    });
  }
  /** „Abbauen“ auf ein Wesen oder einen Wächter: schlagen. → true, wenn die Taste damit verbraucht ist. */
  function strike() {
    if (sight.creature) {
      const weapon = weaponHeld();
      const f = fightOf(rec, actorId);
      // im Takt der Waffe: ein zu früher Schlag bleibt still, statt als Ablehnung zu klingen. Ebenso einer, der nicht hinkommt
      const early = !!sight.gap || Number.isFinite(f?.swing) && lastTick < f.swing + weaponDef(weapon).tempo;
      if (!early && !fightQueued()) request('combat.hit', { creatureId: sight.creature.id, weapon });
      return true;
    }
    if (sight.guardian) {
      const weapon = weaponHeld(), s = strikeOf(sight.guardian, weapon), swing = fightOf(rec, actorId)?.swing;
      // W2: vor dem Takt der Waffe, außer Reichweite und solange das Licht nicht für mich frei liegt, bleibt der Schlag still
      const early = !!sight.gap || !canStrike(sight.guardian, actorId) || (Number.isFinite(swing) && lastTick < swing + weaponDef(weapon).tempo);
      if (s) { if (!early && pending?.kind !== s.kind && !waiting.some((w) => w.kind === s.kind)) request(s.kind, s.payload); } else hud.setStatus('Im friedlichen Spiel löst ihr den Wächter im Tagebuch.');
      return true;
    }
    return false;
  }
  /** Faden auf die gefallene Partnerin, solange die Frist läuft. → true, wenn gesendet. */
  function reviveAct() {
    const down = fightOf(rec, otherId)?.down;
    if (!down || isDown(rec, actorId) || lastTick > down.tick + COMBAT.REVIVE_WINDOW) return false;
    request('thread.revive', { actorId: otherId });
    return true;
  }
  /** „Zu Hause aufwachen“ (Knopf im HUD oder von selbst), höchstens alle fünf Sekunden. */
  function wakeHome() {
    if (!isDown(rec, actorId) || !running || lastTick - wakeAt < 100) return;
    wakeAt = lastTick;
    request('combat.wake', {});
  }
  /** „Zum Hof zurück“ (W9). */
  const goHome = () => { if (running) request('travel.home', {}); };
  /** Je Bild: gehaltenes Licht melden, nach der Frist aufwachen, Mut und Fallen im HUD. */
  function combatFrame() {
    const self = fightOf(rec, actorId);
    const down = self?.down ?? null;
    const held = heldOwn();
    const light = held && Object.hasOwn(CARRY_LIGHT, held) ? held : null;
    // Licht nur melden, solange es Gefahr gibt; geht „Friedlich“ aus, gilt es neu
    const key = combatActive(rec) && !down ? light ?? '' : 'off';
    if (running && key !== carrySent) {
      // Unterwegs ist schon ein anderes Licht: Dann zählt der bestätigte Stand nicht. Ist kein Platz, versucht es das nächste Bild.
      const queued = pending?.kind === 'combat.carry' || waiting.some((w) => w.kind === 'combat.carry');
      if (key === 'off' || (!queued && (self?.carry ?? null) === light) || request('combat.carry', { itemId: light })) carrySent = key;
    }
    const rate = config.tickRate;
    const partnerCan = !!rec.ability.thread && !isDown(rec, otherId);
    const left = down ? Math.max(0, down.tick + COMBAT.REVIVE_WINDOW - lastTick) : 0;
    const canWake = !!down && (!partnerCan || left === 0);
    if (down && (left === 0 || (!partnerCan && lastTick - down.tick >= WAKE_ALONE))) wakeHome();
    const other = fightOf(rec, otherId)?.down;
    const otherLeft = other ? Math.max(0, other.tick + COMBAT.REVIVE_WINDOW - lastTick) : 0;
    hud.setCourage(combatActive(rec) || down ? { mut: mutOf(self, lastTick), max: COMBAT.MUT_MAX, hit: self?.hit ?? null } : null);
    const name = nameOf(rec.look[otherId]);
    hud.setFight(running && guardians.length && !player.busy() ? guardians.map((g) => guardianLine(g, { actorId, partner: name, figures: poses, down: { [actorId]: !!down, [otherId]: isDown(rec, otherId) } })).find(Boolean) ?? '' : '');
    hud.setDown(down ? { self: true, left: Math.ceil(left / rate), canWake, name }
      : other && otherLeft > 0 && !!rec.ability.thread ? { self: false, left: Math.ceil(otherLeft / rate), name } : null);
  }

  // ---------- 7F · Pflanzen und Glimmerwesen (technik.md 16.4) ----------
  // Glimmerwesen folgen ihrer Figur als Darstellung (sim/farm.js · petProps), wilde stehen nachts nach dem Finale über reifen
  // Glimmerpflanzen. „Benutzen“ fragt farmUseOf vor hof.js · useOf (useNow), Regeln farmExtraRules.
  let pets = [];                  // Glimmerwesen im Bild, je Bild neu
  // Ein Wesen steht rechts hinter seiner Figur (petPose). Drehte es mit jedem Blick mit, bliebe es immer im Rücken, und die
  // eigene Figur könnte es nie ansehen (Mitbringsel nehmen, streicheln). Seine Richtung folgt deshalb nur dem Weg der Figur:
  // Steht sie, bleibt das Wesen, wo es ist, und sie kann sich zu ihm umdrehen.
  const petHeading = new Map();   // Figur → { pos, yaw } beim letzten Schritt
  function petYaw(id, pos, yaw) {
    const last = petHeading.get(id);
    if (!last || Math.hypot(pos[0] - last.pos[0], pos[2] - last.pos[2]) > PET_STEP) { petHeading.set(id, { pos: [...pos], yaw }); return yaw; }
    return last.yaw;
  }
  function petsAt(poses) {
    const figures = Object.entries(poses).map(([id, p]) => ({ id, pos: p.pos, yaw: petYaw(id, p.pos, id === actorId ? look.yaw : p.yaw),
      ...(rec.rest[id] ? { rest: { bed: rec.rest[id].bed } } : {}) }));
    return [...petProps({ records: rec, actors: figures, tick: lastTick }), ...wildPetProps({ records: rec, tick: lastTick })];
  }

  // ---------- 7N · Namen, Kleidung, Tageslänge ----------
  // Uhr: worldClock (bei today) liest die Tageslänge aus records.world.info. Kleidung: Figuren-Editor mit Datensätzen und Gepäck
  // (openAvatar). Namen: Schild über der Partnerin (je Bild), Abspann (creditsFor) und Anrede am Fest (panelData).
  const nameTag = mountNameTag(el);
  const TAG_HEIGHT = 2.2;         // Blöcke über dem Fußpunkt
  function nameTagFrame(view, poses) {
    const p = poses[otherId];
    const name = nameOf(rec.look[otherId]);
    if (!p || !name || !view || viewOpen()) { nameTag.set('', null); return; }
    const head = [p.pos[0], p.pos[1] + TAG_HEIGHT, p.pos[2]];
    const d = head.map((v, i) => v - view.eye[i]);
    const far = Math.hypot(...d);
    // Hinter einer Wand bleibt das Schild verborgen
    const hit = far > 0.01 ? stage.raycast(view.eye, d.map((v) => v / far), far) : null;
    const xy = hit && hit.distance < far - 0.6 ? null : screenOf(view, head, el.clientWidth, el.clientHeight);
    nameTag.set(name, xy);
  }

  // ---------- 7B · Baustoffe und Möbel ----------
  // Die Uhr als Block: „Benutzen“ (hof.js · useOf, panel 'clock') zeigt Zeit, Tag und Jahreszeit nach der Uhr der Welt.
  function readClock() {
    const t = worldClock().timeOf(lastTick);
    hud.setStatus(clockReading({ ...t, ...calendarOf(t.day) }).text);
  }

  // ---------- 7G · Küche, Werkzeug, Vorkommen ----------
  // Ein Gericht mit Stärke schreibt records.buff (gespiegelt). Tempo wirkt in der Simulation der Gastgeberin (sim/actions.js),
  // Ausdauer in den Regeln (Graben, Hacken, Gießen), Licht als Punktlicht an der Figur (frame), die Anzeige mit Restzeit im HUD.
  // Essen am Tisch: hof.js nennt den Tisch im Blick (food.eat mit pos). Ohne Kraft lehnt block.remove mit no_energy ab (HUD).
  let lastLights = [];             // Punktlichter des letzten Bilds (Prüfhaken lights)
  function buffFrame() {
    const b = buffOf(rec, actorId, lastTick);
    hud.setBuff(b ? { kind: b.kind, name: BUFF_NAME[b.kind] ?? '', left: (b.until - lastTick) / 20 } : null);
  }

  // ---------- 7M · Karte und Geschichte ----------
  // Systeme map (besuchte Flächen) und friendship (Morgenhilfen) nur bei der Gastgeberin, Regeln mapRules, Sammlungen mapSeen
  // und mapMark gespiegelt. Das Tagebuch zeigt die Karte mit dem Maler valley, dazu die Inschriften. Die
  // Steinhälften an beiden Figuren leuchten nach ihrem Abstand (stoneGlow), stärker an Orten der Geschichte. Neue Freischaltungen
  // durch den Ruf im Dorf meldet das HUD.
  function mapAbsorb(delta, touched, earnedBefore) {
    if (delta.blocks?.length) valley.changed(delta.blocks);
    if (touched.has('mapSeen') || touched.has('villageReputation')) valley.update(rec);
    if (journal.isOpen() && (touched.has('mapMark') || touched.has('mapSeen'))) refreshJournal();
    if (earnedBefore) {
      friendDue.push(...friendNews(earnedBefore, rec).map(friendText));
      const recipes = recipeNewsText(recipeNews(earnedBefore, rec));
      if (recipes) friendDue.push(recipes);
    }
  }
  /**
   * Neue Freundschaftsstufen (Korrekturen B26), je Bild: ein Satz nach dem anderen, erst wenn nichts offen ist und keine andere Meldung steht.
   * Verdrängt ihn etwas, bevor er halb gelesen ist, kommt er danach noch einmal.
   */
  function friendFrame(dt) {
    if (friendNow) {
      friendNow.left -= dt;
      const seen = !viewOpen() && hud.statusNow() === friendNow.text;
      if (!seen && friendNow.left > FRIEND_TIME / 2) friendDue.unshift(friendNow.text);
      if (!seen) friendNow = null;
    }
    if (friendNow || !friendDue.length || !running || viewOpen() || hud.statusNow()) return;
    friendNow = { text: friendDue.shift(), left: FRIEND_TIME };
    hud.setStatus(friendNow.text, null, FRIEND_TIME * 1000);
  }
  function stoneOf(poses) {
    const ids = Object.keys(poses);
    if (ids.length !== 2) return {};
    const [a, b] = ids.map((id) => poses[id].pos);
    const distance = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const story = storyPlace(placeAt(places, (poses[actorId] ?? poses[ids[0]]).pos));
    return { stone: stoneGlow({ distance, story }) };
  }
  let lastStone = {};             // Leuchten der Steinhälften im letzten Bild (Prüfhaken stone)

  function act(name) {
    if (viewOpen() || rec.rest[actorId]) return;            // wer im Bett liegt, steht erst auf
    if (isDown(rec, actorId)) return;                       // 7K: wer gefallen ist, wartet auf den Faden oder wacht zu Hause auf
    if (name === 'break' && !suggest && strike()) return;   // 7K: Abbauen auf ein Wesen oder einen Wächter schlägt
    if (name === 'thread') { threadAct(); return; }
    if (name === 'use') { useAct(); return; }
    if (name === 'craft') { openPanel({ kind: 'craft', station: null, pos: null }); return; }
    if (gift === 'freiform' && (name === 'place' || name === 'break')) {
      // Freies Formen (technik.md 15.3): im Kopiermodus zwei Ecken wählen, sonst die gewählte Vorlage an die freie Zelle setzen
      if (name === 'break') { freeform = freeformNext(freeform, { type: 'copy' }); return; }
      if (freeformHand(freeform).mode === 'copy') {
        if (!target) { hud.setStatus('Ziele auf einen Block des Bauwerks.'); return; }
        freeform = freeformNext(freeform, { type: 'corner', pos: [...target.hit] });
        if (freeformHand(freeform).corners.length === 2) {
          const check = copyCheck({ hand: freeform, blueprints: rec.blueprint, getBlock: world.getBlock, skips: blueprintSkips(blocks) });
          if (check.ok) openJournal('blueprints'); else hud.setStatus(COPY_PROBLEMS[check.reason]);
        }
        return;
      }
      const payload = placePayload(freeform, target?.canPlace ? target.adjacent : null);
      if (payload) request('blueprint.place', payload); else hud.setStatus('Ziele auf eine freie Zelle für die markierte Ecke.');
      return;
    }
    if (gift && (name === 'place' || name === 'break')) {
      if (!target) { hud.setStatus('Ziele auf die Stelle, an der die Gabe wirken soll.'); return; }
      const add = name === 'place';
      const [kind, mode] = gift === 'steinruf' ? ['gift.stone', add ? 'raise' : 'lower']
        : gift === 'wasserform' ? ['gift.water', add ? 'source' : 'stop'] : ['gift.light', add ? 'plant' : 'lift'];
      const pos = add && gift !== 'steinruf' ? target.adjacent : target.hit;
      if (pos) request(kind, { pos, mode });
      return;
    }
    // Ein Gegenstand ohne Block lässt sich nicht setzen: „Setzen“ benutzt ihn stattdessen.
    if (name === 'place' && isItem(hotbar()[slot]?.blockId)) { useAct(); return; }
    if (name === 'accept') {
      if (ghostTarget) request('ghost.accept', { pos: [...ghostTarget] });
      else if (othersGhosts()) request('ghost.accept', { all: true });
      else hud.setStatus('no_ghost');
      return;
    }
    if (name !== 'break' && name !== 'place') return;
    aimMode = name;
    if (formActive && formStart && name === 'break') { formStart = null; return; }      // B27: erste Ecke verwerfen
    if (formActive && name === 'place') {
      const blockId = heldOwn();
      if (!target?.canPlace || !blockId || !defOf(blockId)) { hud.setStatus('Wähle Baumaterial und ziele auf eine freie Zelle.'); return; }
      if (!formStart) { formStart = [...target.adjacent]; return; }
      request('form.place', { from: formStart, to: [...target.adjacent], blockId });
      formStart = null;
      return;
    }
    if (suggest) {
      if (name === 'break') {
        if (ghostTarget) request('ghost.remove', { pos: [...ghostTarget] }); else hud.setStatus('no_ghost');
        return;
      }
      const s = hotbar()[slot];
      if (!s || !target?.canPlace) return;
      request('ghost.set', { pos: [...target.adjacent], blockId: s.blockId });
      return;
    }
    if (!target) return;
    if (name === 'break') {
      const clear = clearOf(target, rec);          // Beet: einebnen, abräumen oder nach einer Rückfrage ausgraben (H8)
      if (clear?.none) { hud.setStatus(clear.hint); return; }
      if (clear) {
        const step = askTwice(digAsked, clear, performance.now());
        digAsked = step.asked;
        if (!step.send) { hud.setStatus(clear.confirm, null, CONFIRM_MS); return; }
        if (clear.confirm) hud.setStatus('');
        request(clear.kind, clear.payload);
      } else request('block.remove', { pos: [...target.hit] });
      return;
    }
    const s = hotbar()[slot];
    if (!s || !target.canPlace) return;
    if (s.count <= 0) { hud.setStatus('no_material'); return; }
    request('block.set', { pos: [...target.adjacent], blockId: s.blockId });
  }
  function setSuggest(on) {
    suggest = !!on;
    if (suggest) { gift = null; formActive = false; formStart = null; }
    hud.setMode({ suggest });
    offInput?.setSuggest?.(suggest);
  }
  /** Nächstes Bild ohne HUD als PNG nach Bilder/Glimmertal/ (technik.md 9.10). */
  async function photo() {
    if (shooting || disposed) return null;
    shooting = true;
    try {
      const blob = await stage.capture();
      const saved = await savePhoto(blob);
      if (!disposed) hud.setStatus('Foto gesichert. Du findest es in der App Fotos unter „Glimmertal“.');
      return saved;
    } catch (err) {
      console.warn('[glimmer] Foto', err);
      if (!disposed) hud.setStatus('Das Foto ließ sich nicht sichern.');
      return null;
    } finally { shooting = false; }
  }

  // ---------- Szenen (technik.md 17.8) ----------
  // Die Gastgeberin fragt nach fälligen Szenen und startet sie als gewöhnliche Aktion. Solange der Datensatz scene.main besteht oder
  // dieses Gerät noch zeigt, steht ihre Uhr. scene/player.js spielt ab, scene/picture.js übersetzt für die Darstellung.
  let poses = cur;                // Stand der Figuren im laufenden Bild
  let resumeDue = !!rec.scene.main;   // eine Szene läuft schon: neu geladen, zurückgekehrt oder Gastgeberin gewechselt
  const player = createPlayer({
    scenes, stage, sounds, voice, music,
    ui: mountScene(el, {
      onNext() { wake(); player.next(); }, onSkip() { wake(); player.skip(); }, onChoose(id) { wake(); player.choose(id); }, onMenu() { wake(); onMenu(); },
    }),
    links: {
      actorId,
      main: () => rec.scene.main ?? null,
      how: (id) => rec.sceneSeen[id]?.how ?? null,
      records: () => rec,
      other: () => nameOf(rec.look[otherId]) || '',
      send: (kind, payload) => active() && !pending && !waiting.length && request(kind, payload),
      // Ein Druck der Spielerin kommt immer an: Ist gerade eine Meldung unterwegs, wartet er dahinter
      ask(kind, payload) {
        const same = (w) => w?.kind === kind && JSON.stringify(w.payload) === JSON.stringify(payload);
        return same(pending) || waiting.some(same) || request(kind, payload);
      },
      compile: (scene) => compileScene(scene, sceneEnv({ world, anchor, raycast: stage.raycast, records: rec, actors: figuresNow(), actorId,
        people: village?.peopleAt(lastTick) ?? [],               // ganzer Schritt: beide Geräte bilden dieselbe Szene
        minute: skyMinute(worldClock().minuteAt(lastTick, 0) % 1440), reduced: !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches })),
      real(id) {
        const mine = figureOf(id, { actors: figuresNow(), actorId });
        return mine ? poses[mine] : people.find((p) => p.id === id) ?? guardians.find((g) => g.id === id) ?? null;
      },
      face(id) {
        const mine = figureOf(id, { actors: figuresNow(), actorId });
        return GUARDIANS[id] ? { guardian: GUARDIANS[id] } : { look: mine ? rec.look[mine] : personDef(id)?.look };
      },
      onBegin() { onScene(); stashMorning(); closeViews(); calm(); offInput?.release(); if (ownThread()) request('thread.release', {}); },
      onEnd() { hudKey.scene = ''; stepClock = 0; lastOwn = null; sceneCheck = 0; },
      notify: (text) => hud.setStatus(text),
    },
  });
  function figuresNow() { return Object.fromEntries(Object.entries(poses).map(([id, p]) => [id, { pos: p.pos, yaw: id === actorId ? look.yaw : p.yaw, slot: slots[id] }])); }
  /** Gastgeberin: unbekannte Szenen aufnehmen, die nächste fällige beginnen, eine unterbrochene ab ihrem Abschnitt fortsetzen. */
  function hostScenes() {
    if (!host || !running) return;
    const who = solo ? [actorId] : [actorId, otherId];
    if (rec.scene.main) { if (resumeDue) { resumeDue = false; request('scene.resume', { who }); } return; }
    resumeDue = false;
    if (frames < sceneCheck || player.halted() || credits.isOpen() || avatar) return;
    sceneCheck = frames + SCENE_EVERY;
    const off = prefs.get(SCENES_KEY, null) === 'aus', known = rec.scene.meta?.known;
    if (off && !known) return;
    if (!known || scenes.some((s) => !known.includes(s.id))) request('scene.sync', {});
    const id = sceneRules.due({ records: rec, actors: cur, clock: { tick: lastTick }, bounds: meta.bounds }, village);
    if (!id) return;
    if (off) request('scene.sync', { off: true }); else request('scene.start', { sceneId: id, who });
    if (lastResult && !lastResult.accepted) sceneCheck = frames + 60;
  }
  /** Läuft eine Szene, oder ist eine fällig? */
  const sceneAhead = () => sceneRules.ahead({ records: rec, actors: cur, clock: { tick: lastTick }, bounds: meta.bounds }, village);
  const actorsOf = (state) => ({ records: Object.entries(state.actors).map(([id, value]) => ({ collection: 'actors', id, value })) });
  /** Ortswechsel bei stehender Uhr: Ohne Schritt und ohne pose kommt der neue Platz nur mit der Revision. */
  function placeActors(delta) {
    const moved = (delta.records || []).filter((r) => r.collection === 'actors' && r.value && cur[r.id]);
    if (!moved.length) return;
    cur = { ...cur, ...Object.fromEntries(moved.map((r) => [r.id, { ...cur[r.id], pos: [...r.value.pos] }])) };
    prev = cur;
    buffer.length = 0;
    forecast?.place();
  }

  // ---------- Eingabe ----------
  offInput = attachInput(el, {
    onMove(m) { if (player.busy() || ride.busy() || blocked()) return; axes.right = m.right; axes.forward = m.forward; axes.jump = !!m.jump; if (m.jump && !viewOpen()) teacher.did('springen'); },
    onLook(d) { if (active() && !viewOpen()) { look.yaw += d.dyaw; look.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, look.pitch + d.dpitch)); } },
    onAction(name, detail, face) {
      wake();
      // Esc schließt erst, was offen ist, legt dann die Gabe ab und öffnet zuletzt das Menü. Die Fläche „Menü“ und ein Fensterwechsel öffnen es gleich (B24)
      if (name === 'menu') { if (blocked() || !(closeTop() || (!face && !player.busy() && dropGift()))) onMenu(); return; }
      if (player.busy() || ride.busy() || blocked()) return;
      if (name === 'journal') { if (journal.isOpen()) journal.close(); else openJournal(); return; }
      if (name === 'slot') pickSlot(detail);
      else if (name === 'camera') { camera.setMode(camera.mode === 'shoulder' ? 'first' : 'shoulder'); roomView.choose(); }
      else if (name === 'gesture') { if (invites.now() !== 'gesture' || viewOpen()) openWheel(); else if (invites.ready()) showGesture('hug'); }      // B25: ein Druck genügt. Aus der Ferne sagt die Meldung, was fehlt
      else if (name === 'inventory') openInventory();
      else if (name === 'photo') photo();
      else if (name === 'suggest') { if (running) setSuggest(!suggest); }
      else act(name);
    },
  }, { slots: 9, journal: hasStory, off: hasStory || rec.ability.thread ? [] : ['thread'] });

  // ---------- Nachrichten ----------
  function receive(channel, m) {
    if (disposed || !m) return false;
    switch (m.type) {
      case 'action':
        if (!host) return true;
        if (m.actorId === otherId) {
          const action = { actorId: m.actorId, actionId: m.actionId, kind: m.kind, payload: m.payload };
          if (running) apply(action); else later.push(action);      // die Uhr steht: Der Stand bleibt, wie er ist, der Wunsch wartet
        }
        return true;
      case 'delta': {
        if (host) return true;
        const { type, kind, ...delta } = m;
        let r;
        try { r = sim.applyDelta(delta); } catch (err) { console.warn('[glimmer] Delta verworfen', err); onGap(); return true; }
        if (r.gap) { onGap(); return true; }
        if (r.applied) {
          stage.dirty(r.chunks);
          const own = pending && delta.cause?.actorId === actorId && delta.cause.actionId === pending.actionId;
          record(delta, kind ?? (own ? pending.kind : null));
        }
        return true;
      }
      case 'result':
        if (!host && pending && m.actorId === actorId && m.actionId === pending.actionId) settle(m);
        return true;
      case 'move':
        if (host && m.seq > remote.seq) {
          Object.assign(remote, { right: m.axes?.right || 0, forward: m.axes?.forward || 0, jump: !!m.axes?.jump, yaw: m.yaw, pitch: m.pitch,
            held: typeof m.held === 'string' && (defOf(m.held) || itemDef(m.held)) ? m.held : null, seq: m.seq, at: performance.now(),
            hop: remote.hop || !!m.axes?.jump });      // ein kurzer Sprung zählt, auch wenn vor dem nächsten Schritt schon die folgende Meldung da ist
        }
        return true;
      case 'pose':
        if (!host && !rec.scene.main && m.tick > poseTick) {
          poseTick = m.tick;
          lastTick = m.tick;
          foresee(m);
          buffer.push({ at: performance.now(), tick: m.tick, actors: m.actors });
          if (buffer.length > 12) buffer.shift();
        }
        return true;
      default:
        return false;
    }
  }

  // ---------- Schritt und Bild ----------
  function stepHost(now) {
    const fresh = solo ? false : now - remote.at < STALE_INPUT;
    // Wer ruht, bleibt stehen (technik.md 11.11): Bewegung löst erst rest.stop aus, die Figur geht mit der Bestätigung los.
    const still = (id, yaw, pitch) => ({ right: 0, forward: 0, jump: false, yaw, pitch });
    // 7K: eine gefallene Figur steht still, bis der Faden sie holt oder sie zu Hause aufwacht
    const inputs = {
      [actorId]: rec.rest[actorId] || isDown(rec, actorId) ? still(actorId, look.yaw, look.pitch) : { right: axes.right, forward: axes.forward, jump: axes.jump, yaw: look.yaw, pitch: look.pitch },
      [otherId]: fresh && !rec.rest[otherId] && !isDown(rec, otherId) ? { right: remote.right, forward: remote.forward, jump: remote.jump || remote.hop, yaw: remote.yaw, pitch: remote.pitch }
        : still(otherId, remote.yaw, remote.pitch),
    };
    remote.hop = false;
    const out = sim.step(TICK, inputs);
    // Revisionen der Systeme (Morgen, Hof, Handel): senden und sichern wie die einer Aktion
    for (const { delta, chunks } of out.deltas || []) {
      send('reliable', { type: 'delta', ...delta });
      stage.dirty(chunks);
      record(delta);
    }
    lastTick = out.tick;
    prev = cur;
    const mine = heldOwn();
    cur = Object.fromEntries(Object.entries(out.actors).map(([id, a]) => [id, poseOf(a, id === actorId ? mine : remote.held)]));
    if (!solo) send('fast', { type: 'pose', tick: out.tick, actors: cur, ...(remote.seq >= 0 ? { ack: remote.seq } : {}) });
  }
  // ---------- N7 · Der Gast rechnet die eigene Figur voraus ----------
  /** Nicht im Liegen, nicht gefallen, nicht bei stehender Uhr. In einer Szene gehört die Figur der Szene. */
  const ahead = () => running && !player.halted() && !rec.rest[actorId] && !isDown(rec, actorId);
  /** Bestätigter Stand: angleichen oder neu beginnen. Aufgerufen, bevor er in den Puffer kommt. */
  function foresee(m) {
    if (!ahead()) { forecast.stop(); return; }
    const own = m.actors[actorId], before = buffer[buffer.length - 1], was = before?.actors[actorId];
    const ticks = m.tick - (before?.tick ?? 0);
    forecast.confirm({ ack: m.ack, pos: own.pos, rise: was && ticks <= 3 && !jumped(was, own) ? (own.pos[1] - was.pos[1]) / (ticks * TICK) : 0 });
  }
  function stepGuest() {
    const input = { right: axes.right, forward: axes.forward, jump: axes.jump, yaw: look.yaw, pitch: look.pitch };
    moveSeq += 1;
    forecast.step(moveSeq, input, tempoOf(rec, actorId, lastTick));
    send('fast', { type: 'move', seq: moveSeq, axes: { right: axes.right, forward: axes.forward, jump: axes.jump }, yaw: look.yaw, pitch: look.pitch, held: heldOwn() });
  }
  function posesAt(now, dt) {
    if (host) {
      const t = Math.min(1, acc / TICK);
      return Object.fromEntries(Object.keys(cur).map((id) => [id, mix(prev[id] || cur[id], cur[id], t)]));
    }
    if (!buffer.length) return cur;
    const at = now - POSE_DELAY;
    let a = buffer[0];
    let b = buffer[buffer.length - 1];
    for (let i = buffer.length - 1; i > 0; i--) {
      if (buffer[i - 1].at <= at) { a = buffer[i - 1]; b = buffer[i]; break; }
    }
    const t = b.at > a.at ? Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))) : 1;
    cur = Object.fromEntries(Object.keys(b.actors).map((id) => [id, mix(a.actors[id] || b.actors[id], b.actors[id], t)]));
    if (player.halted()) forecast.place();                     // Szene: Figur und Kamera kommen von ihr
    else if (cur[actorId]) cur[actorId].pos = forecast.show(forecast.running() ? forecast.at(Math.min(1, acc / TICK)) : cur[actorId].pos, dt);
    return cur;
  }
  /**
   * Zielblock im Blick: Strahl vom Auge der Figur, Reichweite bis zur Zellmitte (technik.md 8.1). Die Schulterkamera blickt
   * auf denselben Punkt (converge in stage.js), unter dem Fadenkreuz liegt also in beiden Arten derselbe Block.
   * Setzt ghostTarget und gaze, liefert den Zielblock oder null.
   */
  function aim(me) {
    const ray = aimFrom({ pos: me.pos, yaw: look.yaw, pitch: look.pitch }, stage.raycast, config.reach);
    const { origin: eye, direction: dir, hit } = ray;
    gaze = { eye, dir };
    const near = (c) => Math.hypot(c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]) <= config.reach;
    // Bauvorschlag im Blick: die erste Zelle mit Vorschlag auf dem Weg bis zum Zielblock
    ghostTarget = null;
    if (ghostCount) {
      const free = hit ? hit.distance : config.reach + 1;
      for (let d = 0; d <= free; d += 0.08) {
        const c = [Math.floor(eye[0] + dir[0] * d), Math.floor(eye[1] + dir[1] * d), Math.floor(eye[2] + dir[2] * d)];
        if (rec.ghost[cellKey(c)]) { if (near(c)) ghostTarget = c; break; }
      }
    }
    const limit = hit ? Math.min(hit.distance, config.reach) : config.reach;
    sight = {
      person: personInSight(people, eye, dir, limit),
      // Leuchtpunkt der Geschichte: bis 5 Blöcke, höchstens einen Block hinter der ersten Wand
      goal: hasStory ? storyTargetAt({ eye, dir, limit: hit ? Math.min(5, hit.distance + 1) : 5, view: stepView, actorId }) : null,
      animal: animalAt({ eye, dir, limit, animals: rec.animal, tick: lastTick, reach: config.reach }),
      waterCell: waterAt({ eye, dir, limit, world, water }),
      ...combatSight(eye, dir),                                // 7K: Wesen und Wächter
      pet: petAt({ eye, dir, limit, pets }),                   // 7F: Glimmerwesen im Blick
    };
    if (!hit) return null;
    // adjacent fehlt, wenn der Strahl schon im Block beginnt: dann lässt sich dort nichts setzen
    const canPlace = !!hit.adjacent && near(hit.adjacent) && world.inBounds(...hit.adjacent);
    return { hit: hit.hit, adjacent: hit.adjacent, blockId: hit.blockId, canPlace };
  }
  /** Punkt, auf den die Figur schaut: der Treffpunkt auf dem ersten Block im Blick bis `range`, sonst null. */
  function gazePoint(range = LOOK_RANGE) {
    if (!gaze) return null;
    const far = stage.raycast(gaze.eye, gaze.dir, range);
    if (!far) return null;
    return [gaze.eye[0] + gaze.dir[0] * far.distance, gaze.eye[1] + gaze.dir[1] * far.distance, gaze.eye[2] + gaze.dir[2] * far.distance];
  }

  // ---------- Hofprobe: Faden, beleuchtetes Saatgut, Schritt (technik.md 10.7) ----------
  const chapter = chapterOf(checkpoint);
  /** Ziel je Schritt: der Anker seines Orts in Weltkoordinaten, als Punkt über der Zelle. */
  const goals = {};
  for (const step of chapter?.steps || []) {
    if (!step.mark) continue;
    const placed = checkpoint.places.find((p) => p.place.id === step.mark.placeId);
    const anchor = placed?.place.anchors?.find((a) => a.id === step.mark.anchorId);
    if (anchor) goals[step.id] = anchor.pos.map((v, i) => v + placed.origin[i] + GOAL_LIFT[i]);
  }
  const stepsById = Object.fromEntries((chapter?.steps || []).map((step) => [step.id, step]));
  /**
   * Welche Bedienung das HUD neben dem Schritt nennt (view.control, technik.md 10.5): nach der Bedingung des Schritts. Ein Schritt,
   * der auf einen Faden wartet, nennt den Faden, einer, der Felder zählt, das Benutzen. Wo es um einen Gegenstand geht, entscheidet
   * die Rolle: Die Halterin hält, die andere greift zu, ohne Faden braucht es beides.
   */
  function controlOf(view) {
    const op = stepsById[view.id]?.when?.op;
    if (!op) return null;
    if (op === 'threadOn') return 'thread';
    if (op === 'count') return 'use';
    return view.role === 'light' ? 'thread' : view.role === 'fetch' ? 'use' : 'both';
  }
  /** Kapitel der Geschichte: Wartet der Schritt auf einen Faden, den noch niemand hält, nennt das HUD ihn. Sonst steht alles im Text. */
  function storyControl(story) {
    const op = STORY_CHAPTERS[story.chapterId]?.steps.find((s) => s.id === story.id)?.when?.op;
    if (story.encounter?.calm && ['faden', 'faeden'].includes(GUARDIANS[story.encounter.id]?.riddle.calm.kind)) return 'thread';
    if (story.agree === 'guide') return story.role === 'light' ? null : 'thread';           // G2: Das Irrlicht braucht beide Fäden
    return (op === 'threadAtMark' || op === 'threadOn') && story.role === null ? 'thread' : null;
  }
  /** Verlangt der Schritt die neue Gabe (probe, Korrekturen G5), sagt die Anzeige, wo sie liegt. Die Karte dazu kommt erst am Kapitelende. */
  function tipOf(story) {
    const { steps } = STORY_CHAPTERS[story.chapterId];
    if (!/^(form|gift)\./.test(steps.find((s) => s.id === story.id)?.when?.kind ?? '')) return '';
    return giftUse(steps.flatMap((s) => s.then ?? []).find((e) => e.op === 'grant')?.abilityId, touchOn(el));
  }
  /** Womit „Benutzen“ am Leuchtpunkt beschriftet ist. Heißen die beiden Stationen verschieden, stehen beide Wörter da. */
  const verbOf = ({ agree, use: { verb, partner } }) => (agree === 'encounter' ? 'Entscheiden' : partner ? `${verb} oder ${partner.verb}` : verb);
  /** Steht beim Flicken jemand dort, wo ein Brett hin soll, sagt es die Schrittanzeige, bevor jemand zustimmt (Korrekturen G24). */
  function stuckOf(view, poses, partner) {
    const step = STORY_CHAPTERS[view.chapterId]?.steps.find((s) => s.id === view.id);
    if (!step?.then?.some((e) => e.op === 'bridge')) return '';
    const solid = (pos) => !world.inBounds(...pos) || !!world.blocks.list[world.getIndex(...pos)]?.solid;
    return stuckText(bridgeBlockers(step, view.mark, poses, { BODY, solid }), actorId, view.chapterId, partner);
  }
  const viewFor = (poses) => {
    const view = chapter ? chapterView(chapter, { records: rec, actors: poses }, actorId) : null;
    return view ? { ...view, control: controlOf(view) } : null;
  };
  /** Ein beim Öffnen schon abgeschlossenes Kapitel zeigt das HUD nicht mehr. */
  const storyDone = !!viewFor(cur)?.final;
  /** Aktive Fäden [{ id, target }], nach Figur sortiert. Bildet nebenbei die Marken für beleuchtetes Saatgut neu, wenn sich Fäden oder Blöcke geändert haben. */
  function threadsAt(poses) {
    const active = [];
    for (const id of Object.keys(rec.thread).sort()) {
      const t = rec.thread[id];
      if (poses[id] && threadActive(t, poses[id].pos)) active.push({ id, target: t.target });
    }
    const key = active.map((a) => `${a.id}:${a.target.join(',')}`).join('|') || '-';
    if (key !== litKey) {
      litKey = key;
      litMarks = [];
      for (const a of active) {
        for (const c of litCells(a.target)) if (SEED_SOURCES[world.getBlock(c[0], c[1], c[2])]) litMarks.push({ pos: c, kind: 'lit', slot: slots[a.id] });
      }
    }
    return active;
  }

  // ---------- Uhr und Himmel ----------
  let clockLabel = '';
  /** Uhrzeit in Spielminuten seit Mitternacht (Bruchteile für einen gleitenden Himmel) und Anzeige im HUD. */
  function clockNow() {
    const part = host && running ? Math.min(1, acc / TICK) : 0;
    const clock = worldClock();                                // 7N: Tageslänge der Welt
    const minute = clock.minuteAt(lastTick, part);
    const t = clock.timeOf(lastTick);
    if (t.label !== clockLabel) {
      clockLabel = t.label;
      const seen = skyMinute(minute % 1440);                   // am Lichterabend steht neben der Uhr schon früh der Mond
      hud.setClock({ label: t.label, day: t.day, night: seen >= 21 * 60 || seen < 6 * 60, late: t.minute >= LATE_FROM });
    }
    return minute % 1440;
  }
  let crownRest = 0;              // G9: Sekunden Ruhe im Schritt finale/abspann
  /** Uhrzeit, deren Himmel zu sehen ist: am Lichterabend dunkelt es früher (G21), sonst die der Uhr. Nur für Bild und Musik. */
  const skyMinute = (minute) => (village && darkEarly(worldClock().timeOf(lastTick).day) ? lanternMinute(minute) : minute);
  let part = 0;                   // Bruchteil des laufenden Schritts im Bild: Bewohner, Gesten, Tiere und Wesen gleiten damit (D6)
  /** Geste einer Figur für die Darstellung, solange sie gilt (technik.md 9.6). */
  function gestureOf(id, pos) {
    const g = rec.gesture[id];
    if (!g || !gestureActive(g, lastTick, pos)) return null;
    const out = { kind: g.kind, age: Math.max(0, (lastTick + part - g.tick) * TICK) };
    if (g.target) out.target = g.target;
    if (g.with) out.with = g.with;
    return out;
  }

  /** Festsätze veralten: Der neue geht vor, der vorige kommt nicht noch einmal. Ein halb gelesener Satz zu einer Freundschaft wartet dahinter. */
  function festSay(text) {
    if (friendDue.includes(festSaid)) friendDue.splice(friendDue.indexOf(festSaid), 1);
    if (friendNow) {
      if (friendNow.text !== festSaid && friendNow.left > FRIEND_TIME / 2) friendDue.unshift(friendNow.text);
      if (hud.statusNow() === friendNow.text) hud.setStatus('');
      friendNow = null;
    }
    friendDue.unshift(festSaid = text);
  }
  function cheerNow() {
    const event = village ? villageFestival(lastTick, rec) : null, age = festAge(festNote(event));
    return age !== null && age < MOMENT_TIME ? { kind: event.season === 'autumn' ? 'dance' : 'clap', age } : null;
  }

  /** Lichtkreis eines Gegenstands in einer Hand: leuchtendes Material oder die Glimmerlaterne (7K, CARRY_LIGHT). */
  const glowOf = (held) => defOf(held)?.light || (held && !defOf(held) ? CARRY_LIGHT[held] ?? 0 : 0);
  /** Uhrzeit zwischen Spiel und Szene auf dem kürzeren Weg, solange die Kamera hinein- oder hinausgleitet. */
  const turnMinute = (from, to, k) => from + ((((to - from) % 1440) + 2160) % 1440 - 720) * k;

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    let dt = (now - (last || now)) / 1000;
    last = now;
    dt = frameTime(dt);                          // eine Pause verfällt, bei sehr niedriger Bildrate läuft das Spiel langsamer weiter (W12)
    hostScenes();
    if (!host && !ahead()) forecast.stop();
    if (running) {
      if (host && player.halted()) acc = 0;                    // Szene: Die Uhr steht für beide
      else {
        acc += dt;
        let n = 0;
        while (acc >= TICK && n < 5) { if (host) stepHost(now); else stepGuest(); acc -= TICK; n += 1; }
        if (n === 5) acc = 0;
      }
    }
    poses = posesAt(now, dt);
    const lastPose = buffer[buffer.length - 1];
    part = host ? Math.min(1, acc / TICK) : lastPose ? Math.max(0, Math.min(1, (now - lastPose.at) / (TICK * 1000))) : 0;
    const me = poses[actorId];
    if (!me) return;
    const pose = { pos: me.pos, yaw: look.yaw, pitch: look.pitch };
    const film = player.frame(dt, { running: active() });             // Szene: Bild der Zeitleiste statt des Spiels
    const scene = film?.state ?? null;
    if (ride.frame(dt, player.debug)) return;                // G9: Das letzte Bild vor der Abfahrt wird schwarz
    applyView();
    const view = stage.look(pose, dt, film?.camera ?? null);
    // Eigene Figur nicht zeichnen: in der Ich-Sicht und wenn die Schulterkamera vor einer Wand dicht an den Kopf rückt – sonst
    // füllt der Kopf ein Drittel des Bilds (Lichtprobe 1I, Standplatz vor der Haustür)
    const hideSelf = camera.mode === 'first' || (!!view && Math.hypot(view.eye[0] - me.pos[0], view.eye[1] - me.pos[1] - EYE, view.eye[2] - me.pos[2]) < SELF_HIDE);
    people = village?.peopleAt(lastTick, rec, part) ?? [];
    if (panel?.kind === 'village') {
      const speaker = people.find((person) => person.id === panel.personId);
      if (panel.personId ? !speaker || Math.hypot(...speaker.pos.map((v, i) => v - me.pos[i])) > config.reach : !atFestival()) {
        villagePanel.close();
        panel = null;
        voice.stop();
      }
      else if (lastTick !== dialogTick) {
        const [day, before] = [lastTick, dialogTick].map((tick) => worldClock().timeOf(tick).day);   // ein neuer Tag, ein neuer Gruß (G8)
        if (day !== before || villageFestival(lastTick, rec)?.id !== villageFestival(dialogTick, rec)?.id) refreshPanel();
        dialogTick = lastTick;
      }
    }
    guardians = guardiansNow(dt, poses);                      // 7K: Wächter als Figur, vor dem Zielen
    pets = petsAt(poses);                                      // 7F: Glimmerwesen, vor dem Zielen
    if (active()) target = aim(me); else { target = null; ghostTarget = null; sight = { animal: null, waterCell: null }; }
    use = active() && !viewOpen() && !rec.rest[actorId] ? useNow() : null;
    let ziel = null;
    if (suggest && aimMode === 'break') ziel = ghostTarget ? { hit: ghostTarget, adjacent: null, mode: 'break' } : null;
    else if (target) {
      ziel = { hit: target.hit, adjacent: target.adjacent, blockId: target.blockId, mode: aimMode === 'place' && target.canPlace ? 'place' : 'break' };
      // Was sich nicht abbauen lässt, zeigt nicht „Abbauen“: „Benutzen“, wenn Q hier etwas tut, sonst nur den Namen
      // Mit einer Gabe baut „Abbauen“ nichts ab: Dann steht nur der Name da, die Zeile der Gabe nennt beide Tasten (B24)
      if (gift || (formStart && ziel.mode === 'break')) Object.assign(ziel, { mode: 'break', verb: '' });
      else if (ziel.mode === 'break' && world.blocks.list[world.blocks.index[target.blockId]]?.breakable === false) ziel.verb = clearOf(target, rec)?.verb ?? (use && !use.none ? 'Benutzen' : '');
    }
    hud.setTarget(ziel);
    // Hinweis am Fadenkreuz: was „Benutzen“ jetzt tut. Hacken nennt er nur, wenn Saat oder Werkzeug in der Hand liegt:
    // sonst stünde er über jedem Stück Wiese.
    const heldKind = itemDef(heldOwn())?.kind;
    // 7K: ein Wesen oder Wächter im Blick geht vor (Abbauen schlägt)
    const foe = sight.creature ? creatureDef(rec.creature[sight.creature.id]?.kind)?.name
      : canStrike(sight.guardian, actorId) ? GUARDIANS[sight.guardian.id]?.name ?? 'Wächter' : '';
    const far = foe ? { out_of_reach: 'Näher heran', no_sight: 'Etwas steht im Weg' }[sight.gap] : '';      // angewählt, aber der Schlag zählt noch nicht
    const fightHint = foe && !isDown(rec, actorId) && !suggest ? `${far || 'Schlagen'} · ${foe}` : '';
    const useHint = use?.hint ? use.hint : use && !use.none && !(use.kind === 'farm.till' && heldKind !== 'seed' && heldKind !== 'tool') ? hintOf(use) : '';
    // Die Gabe erklärt ihre eigene Zeile (B24). Nur Freies Formen sagt hier noch, was „Setzen“ tut, solange „Benutzen“ kein Ziel hat
    const formHint = gift !== 'freiform' ? '' : freeformHand(freeform).mode === 'copy' ? 'Freies Formen · Ecke wählen / verwerfen' : 'Freies Formen · Bauwerk setzen';
    // G14: Heddas Tafel liest, wer sie ansieht
    const boardHint = target && boardAt(rec, target.hit) ? boardText(Object.keys(slots).sort((a, b) => slots[a] - slots[b]).map((id) => nameOf(rec.look[id]))) : '';
    const hint = fightHint || useHint || formHint || boardHint;
    const note = hint && hint === useHint ? use.note ?? '' : '', hintKey = note ? `${hint}\n${note}` : hint;
    if (hintKey !== hudKey.hint) { hudKey.hint = hintKey; hud.setHint(hint ? { text: hint, note, control: fightHint ? (far ? null : 'break') : !useHint ? (formHint ? 'place' : null) : use.hint ? null : 'use' } : null); }

    // Hof im HUD: Kraft, Münzen, Datum und Wetter, sobald die Welt den Hof kennt (Inhaltsstand 2)
    const hof = !!rec.calendar.main;
    const day = today();
    const date = hof ? dateOf({ day, seed: checkpoint.seed }) : null;
    const energy = rec.energy[actorId] || { value: 100, max: 100 };
    const energyKey = hof ? `${energy.value}/${energy.max}` : '';
    if (energyKey !== hudKey.energy) { hudKey.energy = energyKey; hud.setEnergy(hof ? { value: energy.value, max: energy.max } : null); }
    const coins = hof ? rec.purse.main?.coins ?? 0 : null;
    if (String(coins) !== hudKey.coins) { hudKey.coins = String(coins); hud.setCoins(coins); }
    const dateKey = date ? `${day}:${date.weather}` : '';
    if (dateKey !== hudKey.date) { hudKey.date = dateKey; hud.setDate(date ? { season: date.season, dayOfSeason: date.dayOfSeason, year: date.year, weather: date.weather } : null); }
    // Ruhe: Wer liegt, bleibt liegen, bis eine Bewegung rest.stop auslöst
    const resting = !!rec.rest[actorId];
    if (resting && !pending && (axes.right || axes.forward || axes.jump)) wakeUp();
    // Vor 18 Uhr sagt zuerst die Meldung, dass die andere ausruhen möchte (B25), danach die Zeile bei der Uhr, dass sie liegt. Nie beide zugleich
    const told = invites.now() === 'rest', restKey = `${resting ? 1 : 0}${rec.rest[otherId] ? 1 : 0}${told ? 1 : 0}`;
    if (restKey !== hudKey.rest) { hudKey.rest = restKey; hud.setRest(!resting && !rec.rest[otherId] ? null : { self: resting, other: !!rec.rest[otherId], name: nameOf(rec.look[otherId]), told }); }

    // Die andere Figur und Bewohner entfallen im Bild, solange sie dicht vor dem Auge stehen. In einer Szene zeigt die Zeitleiste ihre Figuren
    const veil = (id, pos) => {
      if (view && !scene && !rec.rest[id] && !isDown(rec, id) && tooClose(view.eye, pos, veiled.has(id), camera.mode === 'first')) veiled.add(id); else veiled.delete(id);
      return veiled.has(id);
    };
    if (view && !scene) {
      const next = roomView.step({ mode: camera.mode, room: camera.room(pose, stage.raycast), dt,
        eyeDistance: Math.hypot(view.eye[0] - me.pos[0], view.eye[1] - me.pos[1] - EYE, view.eye[2] - me.pos[2]) });
      if (next) camera.setMode(next);
    }

    const mineHeld = heldOwn();
    const heldOf = (id, p) => (isDown(rec, id) ? null : id === actorId ? mineHeld : p.held ?? null);
    // Die ausgeblendete eigene Figur bleibt in der Liste, aber verborgen: So findet die Umarmung der anderen ihre Partnerin.
    const stone = stoneOf(poses);
    lastStone = stone;
    const mealAge = Math.max(0, lastTick + part - mealAt) * TICK;
    const actors = Object.entries(poses).map(([id, p]) => ({
      id, slot: slots[id], pos: p.pos, yaw: id === actorId ? look.yaw : p.yaw, pitch: id === actorId ? look.pitch : p.pitch,
      look: rec.look[id] || undefined, held: heldOf(id, p), gesture: isDown(rec, id) ? null : gestureOf(id, p.pos),
      hidden: id === actorId ? hideSelf : veil(id, p.pos),
      ...(rec.rest[id] ? { rest: { bed: rec.rest[id].bed } } : {}),
      ...(mealAge < HEART_TIME ? { heart: mealAge } : {}),
      ...(isDown(rec, id) ? { fallen: true } : {}),            // W11: liegt am Boden
      ...stone,                                                // 7M: Steinhälfte nach dem Abstand der beiden
    }));
    // G21: Nach dem gemeinsamen Moment klatschen die Gäste, am Erntefest tanzen alle, auch die beiden, solange sie am Platz stehen
    const cheer = scene ? null : cheerNow();
    if (cheer?.kind === 'dance') for (const a of actors) {
      const at = village.marketAt();
      if (!a.gesture && !a.fallen && !a.rest && Math.hypot(a.pos[0] - at[0] - 0.5, a.pos[2] - at[2] - 0.5) <= 9) a.gesture = cheer;
    }
    for (const person of people) {
      if (Math.hypot(person.pos[0] - me.pos[0], person.pos[2] - me.pos[2]) <= 40) {
        actors.push({ id: 'npc.' + person.id, pos: person.pos, yaw: person.yaw ?? 0, look: person.look, hidden: veil('npc.' + person.id, person.pos), ...(person.activity === 'festival' && cheer ? { gesture: cheer } : {}) });
      }
    }
    // Aktive Fäden: Band an der Figur (auch an der verborgenen eigenen), Punktlicht am Ziel, Schimmer um beleuchtetes Saatgut
    const threads = threadsAt(poses);
    for (const t of threads) { const a = actors.find((x) => x.id === t.id); if (a) a.thread = { target: t.target }; }
    // Punktlichter: ein schwaches an der eigenen Figur, dazu jedes leuchtende Material in einer Hand
    const lights = [{ pos: [me.pos[0], me.pos[1] + HAND, me.pos[2]], ...OWN_GLOW }];
    for (const [id, p] of Object.entries(poses)) {
      const held = heldOf(id, p);
      const glow = glowOf(held);
      if (glow > 0) lights.push({ pos: [p.pos[0], p.pos[1] + HAND, p.pos[2]], radius: glow, strength: 1 });
    }
    // 7G: Stärke „Eigenes Licht“ an jeder Figur, die sie trägt (stärker als das schwache eigene Licht)
    for (const [id, p] of Object.entries(poses)) {
      const glow = buffLight(rec, id, lastTick);
      if (glow) lights.push({ pos: [p.pos[0], p.pos[1] + HAND, p.pos[2]], ...glow });
    }
    for (const t of threads) lights.push({ pos: t.target, ...THREAD_LIGHT });
    lastLights = lights;
    const marks = targetMarks(ziel);
    for (const g of Object.values(rec.ghost)) marks.push({ pos: g.pos, kind: 'ghost', blockId: g.blockId, mine: g.by === actorId });
    // Den Leuchtpunkt einer gezeichneten Figur setzt die Darstellung selbst. Ist die eigene Figur ausgeblendet, setzt ihn die Partie.
    const own = hideSelf ? gestureOf(actorId, me.pos) : null;
    if (own?.kind === 'look' && own.target) marks.push({ pos: own.target, kind: 'beacon', slot: slots[actorId] });
    marks.push(...litMarks);
    // W11: Leuchtpunkt über einer Gefallenen, solange der Faden sie noch holen kann
    for (const a of actors) {
      if (a.fallen && !a.hidden && lastTick <= fightOf(rec, a.id).down.tick + COMBAT.REVIVE_WINDOW) marks.push({ pos: [a.pos[0], a.pos[1] + DOWN_LIFT, a.pos[2]], kind: 'beacon', slot: a.slot });
    }
    // Schritt der Hofprobe: Text ans HUD, Leuchtpunkt über dem Ziel, Zustand des eigenen Fadens an die Touch-Fläche
    const story = hasStory ? storyView(STORY_CHAPTERS, { records: rec, actors: poses }, actorId, { anchor, partner: nameOf(rec.look[otherId]) }) : storyDone ? null : viewFor(poses);
    const wisp = story?.puzzle?.kind === 'guide' && story.mark;                                // G2: Das Irrlicht sieht nur diese Figur, es schwebt in seiner Zelle
    const stall = animalOfItem(mineHeld) ? stallFor(me.pos) : null;                          // H15: Das Tier in der Hand geht der Geschichte vor
    if (stall) marks.push({ pos: stall.map((v, i) => v + GOAL_LIFT[i]), kind: 'goal' });
    else if (story?.mark) marks.push({ pos: story.mark.map((v, i) => v + (wisp ? 0.5 : GOAL_LIFT[i])), kind: 'goal' });
    else if (story && !story.final && goals[story.id]) marks.push({ pos: goals[story.id], kind: 'goal' });
    if (story?.partnerMark && !stall) marks.push({ pos: story.partnerMark.map((v, i) => v + GOAL_LIFT[i]), kind: 'goal' });
    if (spill) marks.push({ pos: spill, kind: 'adjacent' });
    if (formActive && formStart) marks.push({ pos: formStart, kind: 'adjacent' });
    // Freies Formen: Zeile am HUD und Vorschau der Ecken oder des Bauwerks. Die Vorschau rechnet nur neu, wenn Hand oder Ziel wechseln.
    const strip = gift === 'freiform' ? freeformView({ hand: freeform, blueprints: rec.blueprint, inventory: inventory(), aim: target, helpers: FREEFORM }) : null;
    hud.setGift(giftView({ gift, form: formActive, corner: !!formStart, freeform: strip, touch: touchOn(el) }));
    if (gift === 'freiform') {
      const freeKey = JSON.stringify([freeform, target?.hit ?? null, target?.adjacent ?? null]);
      if (freeKey !== freeMarks.key) freeMarks = { key: freeKey, marks: freeformMarks({ hand: freeform, blueprints: rec.blueprint, aim: target, blueprintCells }) };
      marks.push(...freeMarks.marks);
    }
    // Abspann: öffnet sich einmal je Partie, sobald der Schritt finale/abspann die eigene Zustimmung erwartet (ui/credits.js),
    // nach einer Szene schon unter ihrer Blende. Ein offenes Spielmenü schließt er dann, unter einer Tafel über allem wartet er.
    // Lief S25 nicht, steht die Figur erst still unter der Krone (G9) oder drückt am Herz „Zusehen“.
    if (hasStory && isCreditsStep(story)) {
      const open = (!viewOpen() || (player.closing() && !covered())) && !(rec.scene.meta && sceneAhead());
      crownRest = open && running && !axes.right && !axes.forward && !axes.jump ? crownRest + dt : 0;
      if (open && crownRest >= creditsWait(rec)) credits.offer(story, actorId, creditsFor);
    }
    // G2: Wer weggeht, ist nicht mehr bereit. Den Abspann hat gesehen, wer ihn gesehen hat, egal wo die Figur danach steht
    const voted = !hasStory ? null : isCreditsStep(story) ? storyReady(story, actorId) : storyReady(story, actorId, { actors: poses, eye: BODY.eye, reach: config.reach });
    const ready = voted === 'none' && isCreditsStep(story) ? null : voted;      // G9: Beim Abspann zählt die Zeile erst, wenn eine fertig ist
    const partner = ready ? playerNames({ records: rec }, actorId).other : '';
    const waits = ready === 'me' || ready === 'other';       // wer schon zugestimmt hat, geht der Quelle vor
    const stuck = (ready ? stuckOf(story, poses, partner) : '') || (spill && !waits ? spillText(touchOn(el)) : '');
    const key = story ? JSON.stringify([story, ready, partner, stuck]) : '';
    if (key !== stepKey) {
      stepKey = key;
      stepView = hasStory && story ? { ...story, control: storyControl(story), ready, partner, stuck, tip: tipOf(story), verb: verbOf(story) } : story;
      hud.setStep?.(stepView);
      hud.setJournalDot(ready === 'other');
    }
    // Die andere ist bereit: einmal je Schritt als Meldung, sobald keine Szene mehr davor liegt. Geht sie weg und kommt wieder, bleibt es dabei
    if (ready === 'other' && running && !player.busy() && readyTold !== `${story.chapterId}/${story.id}`) {
      readyTold = `${story.chapterId}/${story.id}`;
      hud.setStatus(readyText('other', { partner })[0]);
    }
    // G9: Über den Wolken und am Tag des Finales zeigt das Bild Sonne. Regeln, Felder und die Anzeige oben bleiben beim echten Wetter
    const sunny = !!date && fairSky({ records: rec, day, placeId: placeAt(places, me.pos), pos: me.pos }), shownWeather = sunny ? 'sun' : date?.weather;
    hud.setCompass(look.yaw);
    if (now - wayAt >= 500) { wayAt = now; hud.setWay(hasStory ? wayTo(story, me.pos) : ''); }
    if (journal.isOpen() && frames % 10 === 0) refreshJournal();
    if (hof || hasStory) combatFrame();                       // 7K: Licht, Aufwachen, Mut und Fallen im HUD
    if (cardAfter && running && !viewOpen()) showMorning(cardAfter);
    storyNews();
    friendFrame(dt);
    if (frames % 10 === 0) halvesHint(poses);
    if (figureDue && running && !viewOpen() && !rec.rest[actorId] && !isDown(rec, actorId)) {
      sceneWait += dt;
      if (rec.scene.meta ? !sceneAhead() : sceneWait > SCENE_WAIT) openAvatar({ first: true });
    }
    // Hinweise zur Bedienung: Ihre Zeit läuft nur, solange nichts den Kasten verdeckt und die Figur sich bewegen kann
    const free = running && !viewOpen() && !rec.rest[actorId] && !isDown(rec, actorId);
    if (free && frames % 10 === 0) eveningHint();
    if (free && inWater(me.pos, wet).chest) teacher.news('tauchen');       // W1
    if (free) {
      if (dt > 0 && (axes.right || axes.forward || lastLook !== look.yaw)) teacher.me(me.pos, look.yaw);
      lastLook = look.yaw;
    }
    teacher.frame(dt, { visible: free && !figureDue, touch: touchOn(el) });
    // Was die andere gerade anstößt (B25): eine Meldung, bei einem Bauvorschlag dazu der Pfeil, solange er nicht im Bild ist
    const call = invites.frame(dt, { visible: free, name: nameOf(rec.look[otherId]), records: rec, tick: lastTick, hour: worldClock().timeOf(lastTick).hour,
      me: me.pos, other: poses[otherId]?.pos, festival: village ? villageFestival(lastTick, rec)?.id ?? null : null, atMarket: atFestival(), atBasket: !!rec.travelAsk.main && !!joinRide(),
      hasFood: Object.keys(inventory().items ?? {}).some((id) => itemDef(id)?.kind === 'food') });
    hud.setInvite(call);
    if (call?.fresh) sounds.play('story.agree');
    const near = call?.id === 'ghost' ? nearestGhost(rec, otherId, me.pos)?.map((v) => v + 0.5) : null;
    hud.setGuide(near && view && !screenOf(view, near, el.clientWidth, el.clientHeight) ? edgeTurn(view, near) : null);
    const mine = threads.some((t) => t.id === actorId);
    if (mine !== holding) { holding = mine; offInput?.setThread?.(holding); }
    const minute = clockNow(), shownMinute = skyMinute(minute);
    const sky = skyAt(scene?.sky ? turnMinute(shownMinute, scene.sky.minute, film.k) : shownMinute);
    // Wasser: ein Stück weiterrechnen, geänderte Teilstücke an die Darstellung
    const flow = water.step(WATER_BUDGET);
    for (const c of flow.chunks) stage.setWater(c, water.cells(c));
    if (flow.chunks.length) spillDue = true;
    if (spillDue && flow.done) {
      const before = spill;
      spillDue = false;
      for (const k of oldSprings) if (world.getBlock(...k.split(',').map(Number)) !== 'block.water') oldSprings.delete(k);   // fortgenommen: Hier zählt die nächste wieder
      spill = spillOf({ world, water, old: oldSprings });
      if (spill && !before) hud.setStatus(spillText(touchOn(el)));       // auch ohne Schrittanzeige und am Handy quer, wo sie unten abgeschnitten ist
    }
    // Hof im Bild: Felder, Pflanzen und Aufträge (nur bei Änderung neu), Tiere an ihrem Ort zur laufenden Uhr
    if (!fixedProps || propsDay !== day) { fixedProps = propsOf({ records: rec, today: day, weather: date?.weather }); propsDay = day; }
    feedProps ??= troughProps({ records: rec, troughs: allTroughs() });
    const props = [...fixedProps, ...feedProps, ...animalProps({ records: rec, tick: lastTick + part })];
    props.push(...creatureProps({ records: rec, tick: lastTick + part }), ...guardians);   // 7K: Wesen und Wächter
    props.push(...pets);                                                                    // 7F: Glimmerwesen
    if (wisp && !scene) props.push({ kind: 'teilchen', mode: 'funken', pos: story.mark.map((v) => v + 0.5), age: (lastTick + part) * TICK, radius: 0.5, count: 18, size: 1.4, color: [170, 255, 196] });
    wreck ??= wreckProps({ records: rec, anchor, world });                                  // G6: In Szenen mit eigenem Ballon fehlt es
    if (!scene?.props?.some((p) => p.kind === 'ballon')) props.push(...wreck);
    const festive = decorNow(!!scene);                                                      // G15: Festschmuck, in Szenen ruht er
    const cheerful = feastNow(!!scene);                                                     // G9: Das Dorf feiert
    const festSaved = festive ? festNote(festEvent) : null, festOld = festAge(festSaved);
    // G21: Am Lichterabend glimmen alle Laternen nur, bis die große brennt. Dann gehen sie nacheinander an, auch die vom Abspann (G9)
    const show = festShow({ festive, cheerful, event: festEvent, saved: rec.villageFestival[festEvent?.id], day, age: festOld });
    props.push(...show.props);
    lights.push(...show.lights);
    if (festive) {
      const order = Object.keys(slots).sort((a, b) => slots[a] - slots[b]), market = village.marketAt();
      const own = festGifts({ season: festEvent.season, saved: festSaved, order, market, well: wellAt(market), age: festOld });
      props.push(...own.props);
      lights.push(...own.lights);
    }
    if (village) props.push(...landmarks({ records: rec, anchor, getBlock: world.getBlock, minute: shownMinute, weather: shownWeather ?? 'sun' }));   // G14: Glocke, Tafel, Pims Drache
    if (shadowsAtNight(rec, minute)) {
      shadowProps ??= shadowPropsOf({ records: rec, world, hof: farmPlace });
      props.push(...shadowProps);
    }
    const moorFog = moor && !rec.story.daemmermoor?.done?.includes('moorlichter')
      && me.pos.every((n, i) => n >= moor.origin[i] && n < moor.origin[i] + moor.place.size[i]);
    const weather = moorFog ? { kind: 'fog', strength: 1 } : date ? { kind: shownWeather, strength: shownWeather === 'sun' ? 0 : 1 } : null;
    const image = { actors, marks, sky, lights, time: now / 1000, props, weather, season: date ? date.season : null };
    if (scene) {
      const p = picture({ state: scene, k: film.k, scene: film.scene, actorId, actors: figuresNow(), records: rec, people, guardians, glowOf });
      image.actors = p.actors.map((a) => (a.slot ? { ...a, ...stone } : a));
      image.marks = p.marks;
      image.props = [...props.filter((x) => !p.hides(x.kind, x.id)), ...p.props];
      image.lights = [...p.lights, ...lights.slice(0, 1)];
      if (film.scene.season) image.season = film.scene.season;
      if (scene.weather) image.weather = { ...scene.weather, strength: scene.weather.strength * film.k };
    }
    stage.draw(image);
    shown = { ...image, view, actors: image.actors.filter((a) => !a.hidden).map((a) => a.id), threads, marks: image.marks.map((m) => ({ kind: m.kind, pos: m.pos })) };
    nameTagFrame(view, poses);                               // 7N: Name über der Partnerin
    buffFrame();                                             // 7G: laufende Stärke im HUD
    // Klang: Hörposition, Schritte der eigenen Figur, Regen und Wasser als Dauerklang, Musik nach Ort und Zeit
    if (scene) sounds.setListener(view.eye, view.yaw); else sounds.setListener(me.pos, look.yaw);
    const moved = lastOwn ? Math.hypot(me.pos[0] - lastOwn[0], me.pos[2] - lastOwn[2]) : 0;
    lastOwn = [me.pos[0], me.pos[1], me.pos[2]];
    if (dt > 0 && moved / dt > 1.2 && !player.busy()) { stepClock += dt; if (stepClock >= STEP_EVERY) { stepClock = 0; sounds.play('step', { pos: lastOwn, gain: 0.5 }); } } else stepClock = STEP_EVERY * 0.6;
    if (running && frames % 20 === 0) {
      const near = water.near(me.pos.map(Math.floor), 4) ? 1 : 0;
      if (near !== waterSound) { waterSound = near; sounds.play('water', { gain: near ? 0.35 : 0 }); }
    }
    // Regen und Donner: dasselbe Wetter und dieselbe Zeit wie im Bild, gedämpft nach dem Himmelslicht am Kopf
    const ear = frames % 20 ? null : scene ? view.eye : [me.pos[0], me.pos[1] + EYE, me.pos[2]];
    weatherSound.step({ weather: image.weather, time: image.time, quiet, sky: ear && world.lightAt(...ear.map(Math.floor)).sky });
    if (frames % 20 === 0) {
      // Höhle: in der Wildnis außerhalb aller Orte, mit fester Decke deutlich über dem Kopf. Stollen und Mine nennt sceneOf selbst.
      const placeId = placeAt(places, me.pos);
      const top = placeId === null ? world.skyTop(Math.floor(me.pos[0]), Math.floor(me.pos[2])) : null;
      musicPlace = sceneOf({
        placeId, festival: !!(village && villageFestival(lastTick, rec)), cave: top !== null && top > me.pos[1] + 5, credits: credits.isOpen(),
      });
    }
    // Szene: eigenes Stück, Stille oder die Musik ihres Orts, dazu ihr Wetter
    const song = !scene ? musicPlace : scene.music === 'ort' ? sceneOf({ placeId: film.scene.place, festival: false, cave: false, credits: false }) : scene.music;
    // Nachts klingt alles leiser, wie der Himmel es zeigt. Nur die Festmusik richtet sich nach der Uhr, am Lichterabend bleibt sie voll
    const heard = song === 'fest' ? minute : shownMinute, night = heard >= 1260 || heard < 360;
    const sound = scene?.weather?.kind ?? shownWeather ?? 'sun';
    const season = (scene && film.scene.season) || (date ? date.season : 'spring');
    const sceneKey = date || scene ? `${song}:${season}:${sound}:${night ? 1 : 0}` : song;
    if (frames % 20 === 0) music.setNear(musicPlace === 'fest' && village.marketAt() && Math.hypot(...[0, 2].map((i) => me.pos[i] - village.marketAt()[i])) > FEST_LOUD ? 0.55 : 1);
    if (sceneKey !== hudKey.scene) {
      hudKey.scene = sceneKey;
      music.setScene(song === 'still' ? null : { place: song, season, weather: sound, night });
    }
    frames += 1;
  }
  raf = requestAnimationFrame(frame);
  hud.setMode({ suggest });

  return {
    receive,
    /**
     * Die zur Probe gerechnete Umstellung einspielen, über denselben Weg wie das Gastgerät. Sie muss die erste Revision der Partie sein:
     * Sie rechnet mit dem Stand, aus dem die Partie entstand. Was die andere schon geschickt hat, kommt danach (session.js · startPlay).
     */
    lift(delta) {
      let r;
      try {
        if (!host) throw new Error('nur die Gastgeberin stellt um');
        r = sim.applyDelta(delta);
        if (!r.applied) throw new Error(`Umstellung ${delta.prevRev} → ${delta.rev} passt nicht auf Revision ${sim.readState().rev}`);
      } catch (cause) { throw Object.assign(new Error(`Die Welt ließ sich nicht umstellen (${cause?.message ?? cause})`, { cause }), { code: 'lift_failed' }); }
      send('reliable', { type: 'delta', ...delta });
      stage.dirty(r.chunks);
      record(delta);
    },
    /**
     * Uhr anhalten oder weiterlaufen lassen. keep: true hält nur zum Sichern an. Tafeln und Eingabe bleiben, wie sie sind, eigene
     * Wünsche warten. Beim Weiterlaufen gelten zuerst die zurückgestellten Wünsche der anderen, dann die eigenen.
     */
    setRunning(on, { keep = false } = {}) {
      running = !!on;
      saving = !running && keep;
      still(!running && !keep);                                // beim gemeinsamen Sichern spielt die Musik weiter (D1)
      last = 0;
      if (running) {
        if (figureDue === null) askFigure();
        while (running && later.length) apply(later.shift());
        nextWish();
      } else if (!saving) { axes.right = 0; axes.forward = 0; axes.jump = false; acc = 0; stashMorning(); closeViews(); offInput?.release(); }
    },
    /** Name der anderen Figur, leer ohne Namen. */
    partnerName: () => nameOf(rec.look[otherId]) || '',
    /** Ist diese Gabe freigeschaltet? */
    has: (ability) => !!rec.ability[ability],
    /**
     * Gastgeberin: Uhr und Figurenstände in eine Revision überführen, dann den Stand lesen. broadcast: false behält das Delta
     * für sich – vor einem neuen Abgleich, der die Gegenstelle ohnehin auf diesen Stand bringt. Das Journal erfährt es immer.
     */
    snapshot({ broadcast = true } = {}) {
      if (host) {
        const delta = sim.flush();
        if (delta) {
          if (broadcast) send('reliable', { type: 'delta', ...delta });
          record(delta);
        }
      }
      return sim.readState();
    },
    /** Nach einem erneuten Abgleich: offene Wünsche verwerfen, Zähler und Datensätze aus dem bestätigten Stand übernehmen. */
    resync() {
      const state = sim.readState();
      counter = Math.max(counter, state.lastActions?.[actorId]?.actionId || 0);
      pending = null;
      waiting.length = 0;
      later.length = 0;
      hud.setPending(false);
      loadRecords(state);
      if (host) resumeDue = !!rec.scene.main;                  // die Gegenstelle ist zurück: beide beginnen den Abschnitt gemeinsam
      if (rec.scene.main) placeActors(actorsOf(state));
      valley.update(rec);                                    // 7M
      litKey = '';
      paintSlots();
      // Die Gegenstelle kann nach dem Abgleich eine neue Partie sein (nur ein Gerät hat neu geladen): Ihre Zähler für
      // Bewegung und Stände beginnen dann vorn. Ohne das bliebe ihre Figur stehen, bis der neue Zähler den alten überholt.
      remote.seq = -1;
      remote.at = 0;
      remote.hop = false;
      forecast?.reset();
      poseTick = -1;
      buffer.length = 0;
      fixedProps = null;
      shadowProps = null;
      wreck = null;
      troughs = feedProps = null;
      stopAsked = false;
      carrySent = 'off';                                       // 7K: gehaltenes Licht nach dem Abgleich neu melden
      wakeAt = -Infinity;
      hudKey = { energy: '', coins: '', date: '', hint: '', rest: '', scene: '' };
      water.changed(null);
      village?.changed();
      decorKey = feastKey = null;
      refreshPanel();
    },
    setSave(kind, text) { if (!disposed) hud.setSave(kind, text); },
    /** Lautstärke für Klang, Musik und Stimmen (0 bis 1), je Gerät gemerkt. Ohne Angabe: nur lesen. → { sound, music, voice } */
    audio(next) {
      if (next && !disposed) {
        if (next.sound !== undefined) { volume.sound = unit(next.sound); sounds.setVolume(volume.sound); }
        if (next.music !== undefined) { volume.music = unit(next.music); music.setVolume(volume.music); }
        if (next.voice !== undefined) { volume.voice = unit(next.voice); voice.setVolume(volume.voice); }
        prefs.set(AUDIO_KEY, { ...volume });
        wake();
      }
      return { ...volume };
    },
    /** Sichtweite in Teilstücken (4, 5, 6), je Gerät gemerkt. Ändert nur das Bild. Ohne Angabe: nur lesen. */
    view(next) {
      if (VIEWS.includes(next) && !disposed) {
        sightRange = next;
        applyView();
        prefs.set(VIEW_KEY, next);
      }
      return sightRange;
    },
    /** Glimmertal kommt wieder nach vorn: Ein offener Abspann bekommt den Fokus. */
    focusCredits() { if (!disposed) credits.focus(); },
    notify(text) { if (!disposed) hud.setStatus(text); },
    openAvatar: () => openAvatar(),
    photo,
    goHome,
    closeViews,
    calm,
    /** Prüfhaken für die Browserprüfungen. Die Spielerin erreicht dasselbe über Eingabe und HUD. */
    debug: {
      world, sim, stage, blocks, el, hud, role, actorId, otherId,
      look(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; },
      move(right, forward, jump = false) { axes.right = right; axes.forward = forward; axes.jump = jump; },
      act,
      request,
      slot: pickSlot,
      mode: () => aimMode,
      suggest: (on) => { if (on !== undefined) setSuggest(on); return suggest; },
      gesture: showGesture,
      photo,
      openInventory, openWheel, openAvatar, closeViews,
      views: () => ({ inventory: views.inventory.isOpen(), gestures: views.wheel.isOpen(), avatar: !!avatar }),
      target: () => (target ? { ...target } : null),
      ghostTarget: () => (ghostTarget ? [...ghostTarget] : null),
      me: () => ({ ...(cur[actorId] || {}), yaw: look.yaw, pitch: look.pitch }),
      other: () => cur[otherId] || null,
      /** N7: Vorausrechnen des Gastgeräts { running, off, snaps, waiting }, bei der Gastgeberin null. */
      forecast: () => forecast?.stats() ?? null,
      /** D5: Ansicht der Kamera und ob die Ich-Sicht von selbst kam (enger Raum). */
      camera: () => ({ mode: camera.mode, auto: roomView.auto() }),
      items: () => ({ ...(inventory().items || {}) }),
      bar: () => hotbar().map((s) => (s ? s.blockId : null)),
      held: () => ({ [actorId]: heldOwn(), [otherId]: (host ? remote.held : cur[otherId]?.held) ?? null }),
      records: () => plain(rec),
      people: () => plain(people),
      /** Hofprobe: Schritt im HUD (View oder null), eigener aktiver Faden, Ziele der Schritte. */
      step: () => (stepView ? plain(stepView) : null),
      /** Gabe in der Hand und erste Ecke des Formstabs (B24, B27), Meldung über die andere (B25). */
      gift: () => ({ gift, form: formActive, corner: formStart ? [...formStart] : null }),
      invite: () => invites.now(),
      /** Kapitel, deren Abschlusskarte noch kommt (G7). */
      cardsDue: () => [...cardsDue],
      teach: () => teacher.state(),
      /** Hof: was „Benutzen“ jetzt täte, Tier und Wasser im Blick, Wasserstand, Tag, Kraft, Münzen, Klang, offene Tafel. */
      use: () => (use ? plain(use) : null),
      sight: () => ({ animal: sight.animal?.id ?? null, waterCell: sight.waterCell ? [...sight.waterCell] : null,
        creature: sight.creature?.id ?? null, guardian: sight.guardian?.id ?? null, pet: sight.pet?.key ?? null }),
      /** 7F: Glimmerwesen im Bild { key, id, owner, pos, wild, gift, sleep }. */
      pets: () => pets.map((p) => ({ key: p.key, id: p.id, owner: p.owner ?? null, pos: [...p.pos], wild: !!p.wild, gift: !!p.gift, sleep: !!p.sleep })),
      /** 7K: Kampfstand der eigenen Figur, Mut zur Uhr, Wächterfiguren und Wesen im Bild. */
      fight: () => ({ ...plain(fightOf(rec, actorId) ?? {}), mut: mutOf(fightOf(rec, actorId), lastTick), fallen: isDown(rec, actorId),
        guardians: plain(guardians), creatures: Object.keys(rec.creature).sort() }),
      water: () => ({ hash: water.hash(), ...water.stats() }),
      waterAt: (x, y, z) => water.levelAt(x, y, z),
      settleWater: () => water.settle(),
      day: () => today(),
      date: () => dateOf({ day: today(), seed: checkpoint.seed }),
      energy: () => plain(rec.energy[actorId] || { value: 100, max: 100 }),
      coins: () => rec.purse.main?.coins ?? null,
      audio: () => ({ volume: { ...volume }, ...gate.stats(), sounds: sounds.stats(), music: music.stats(), voice: voice.stats(), tones: tones.stats(), weather: weatherSound.stats() }),
      /** Szenen: laufende Szene dieses Geräts, Datensätze, Liste; view und start für Prüfungen (start ohne Auslöser, nur Gastgeberin). */
      film: () => ({ live: player.debug(), main: plain(rec.scene.main ?? null), seen: plain(rec.sceneSeen), known: rec.scene.meta?.known?.length ?? null }),
      ride: () => ride.state(),                                // G9
      scenes: () => scenes.map((s) => s.id),
      viewScene: (id) => player.view(id),
      startScene: (id) => host && request('scene.start', { sceneId: id, who: solo ? [actorId] : [actorId, otherId], probe: true }),
      player,
      panel: () => (panel ? plain(panel) : null),
      panels,
      thread: () => { const t = ownThread(); return t ? plain(t) : null; },
      goals: () => plain(goals),
      chapter: () => chapter?.id ?? null,
      block: (x, y, z) => world.getBlock(x, y, z),
      light: (x, y, z) => world.lightAt(x, y, z),
      lights: () => lastLights.map((l) => ({ pos: [...l.pos], radius: l.radius, strength: l.strength })),   // 7G
      stone: () => lastStone.stone ?? null,                    // 7M
      rev: () => sim.readState().rev,
      tick: () => lastTick,
      time: () => worldClock().timeOf(lastTick),
      dayLength: () => dayLengthOf(rec),                       // 7N
      /** Gastgeberin: Uhr vorstellen (nie zurück), wirkt mit dem nächsten Schritt. */
      setClock: (tick) => { if (host) sim.setClock(tick); },
      pending: () => !!pending,
      lastResult: () => (lastResult ? { ...lastResult } : null),
      running: () => running,
      frames: () => frames,
      /** Kamera des letzten Bilds { eye, yaw, pitch, fovY }: damit projiziert eine Prüfung Weltpunkte ins Bild. */
      view: () => (shown?.view ? plain(shown.view) : null),
      /** Was das letzte Bild gezeichnet hat: Himmel (skyAt), Punktlichter und die Kennungen der gezeichneten Figuren. */
      scene: () => (shown ? plain(shown) : null),
      stats: () => stage.stats(),
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      saving = false;
      later.length = 0;
      cancelAnimationFrame(raf);
      closeAvatar();
      player.dispose();
      for (const v of Object.values(views)) { try { v.dispose(); } catch (err) { console.error('[glimmer] Fläche', err); } }
      try { offInput?.(); } catch (err) { console.error('[glimmer] Eingabe', err); }
      offInput = null;
      offGate();
      try { panels.dispose(); villagePanel.dispose(); journal.dispose(); valley.dispose(); credits.dispose(); ride.dispose(); nameTag.dispose(); } catch (err) { console.error('[glimmer] Tafeln', err); }
      try { sounds.dispose(); music.dispose(); voice.dispose(); tones.dispose(); gate.dispose(); } catch (err) { console.error('[glimmer] Klang', err); }
      try { hud.dispose(); } catch (err) { console.error('[glimmer] HUD', err); }
      stage.dispose();
    },
  };
}
