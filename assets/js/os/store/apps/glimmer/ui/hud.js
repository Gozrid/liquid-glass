// hud.js — Glimmertal: Fadenkreuz, Schnellleiste, Meldungen, wartende Aktion, Zielanzeige, Uhr, Vorschlagsart, Sicherungsstand
// Schrittanzeige, Energie, Münzen, Datum, Hinweis, Morgen, Ruhe, Freies Formen und das Inventar. Eigentümer: Bedienung (U). Vertrag: technik.md 8.6, 9.10, 10.5, 11.8, 15.5.
//
// mountHud(root, { blocks, onSlot?, onWake?, onJournal?, onFreeform?, items? }) → { setSlots(slots, active), setTarget(ziel | null), setStatus(text), setPending(boolean),
//                                          setClock(uhr | null), setMode({ suggest }), setSave(state), setStep(view | null),
//                                          setEnergy(e | null), setCoins(n | null), setDate(d | null), setHint(hint | null),
//                                          showSummary(morgen | null) → close, summaryOpen() → boolean, closeSummary(), setRest(ruhe | null), dispose }
//   blocks  = Blocktabelle { list, index } (8.2); Farbfelder aus blocks.list[n].color
//   slots   = [{ blockId, count } | null …] höchstens 9, active = Platz 0…8; count: null = unbegrenzt (Baumeister), ohne Zahl.
//             Die Leiste zeigt so viele Plätze, wie übergeben werden: die Partie gibt alle neun, auch leere (null) und Menge 0
//             (blass und ohne Zahl, B27).
//             blockId darf auch eine Kennung aus ITEMS sein (content/items.js, 10.5): Name und Farbe aus itemDef, Symbol nach Art
//             statt Würfelfeld, Platz mit data-kind="item" (Blöcke: data-kind="block").
//             fill 0…1 (wahlfrei, H21): blauer Balken unten im Platz, bei 0 gestrichelter Rand (data-fill). fillText ersetzt in der
//             Vorlesefassung die Anzahl: „1: Glimmerkanne, 35 von 80“.
//   ziel    = { hit, adjacent, mode: 'break' | 'place', blockId? } – zeigt, welche Zelle die nächste Aktion trifft; null = neutral
//             ziel.verb (wahlfrei, seit 1K): eigenes Verb der Zielanzeige statt „Abbauen“/„Setzen“, z. B. 'Benutzen' bei einem
//             Block, der sich nicht abbauen, aber benutzen lässt; '' zeigt nur den Namen. Am Element steht es als data-verb.
//   setStatus(text) zeigt eine kurze Meldung (Ablehnungskennungen aus 8.4 werden übersetzt, '' blendet aus)
//   setPending(true) zeigt eine gesendete, noch nicht bestätigte Aktion
//   setTeach({ id, text, done } | null)   ein Hinweis zur Bedienung oben in der Mitte (ui/controls.js, B4), **fett** wird fett. Sperrt nichts. Je Bild
//                   rufbar. Knopf „Hinweise aus“ meldet onTeachOff() · [data-glim-teach] data-id, data-done; Knopf [data-glim-ui] data-act="teach-off"
//   onSlot(n)  optional: Tippen/Klicken auf einen Platz der Leiste (gleiche Bedeutung wie onAction('slot', n) aus input.js)
//   uhr     = { label: 'HH:MM', day: ab 1, night: boolean } (timeOf aus sim/clock.js, 9.4) – zeigt Uhrzeit und Tag, null blendet aus
//   setCompass(yaw) kleiner Kompass neben der Uhr: Die Nadel zeigt nach Norden, daneben steht die Blickrichtung kurz (N, NO, O …). Ändert das DOM
//                   nur, wenn der auf 5 Grad gerundete Winkel wechselt, null blendet aus · [data-glim-compass] data-turn, data-look
//   setMode({ suggest })   zeigt die Vorschlagsart deutlich an: Hinweis oben links, Fadenkreuz und Zielanzeige in Hellblau
//   setSave(state, text?)  text ersetzt den Satz des Stands. 'saving' wird gesichert · 'local' auf diesem Gerät gesichert · 'both' auf beiden Geräten gesichert · 'error'
//                   · 'none' dieses Gerät kann nichts speichern · 'idle' (oder Unbekanntes) blendet aus
//   setStep(view)   Schritt eines Kapitels (View aus chapterView, 10.4) oben links unter Uhr und Sicherungsstand: Zähler, Titel,
//                   Text und daneben die passende Bedienung (stepControl), am Computer mit Taste, bei Touch mit Flächenname.
//                   Kennung [data-glim-step] mit data-step = view.id, data-role = view.role oder '', data-control, data-final.
//                   Gleiche view noch einmal (auch als neues Objekt) ändert nichts am DOM, darf also je Bild gerufen werden.
//                   Ein neuer Schritt hebt sich kurz hervor (data-fresh), ein Rollenwechsel tauscht nur den Text.
//                   final: zeigt den Abschluss und blendet nach STEP_FADE ms aus (data-gone, hidden). null entfernt die Anzeige.
//                   view.ready 'none' | 'me' | 'other' mit view.verb und view.partner (Name der anderen): eigene Zeile unter dem Text, wer schon
//                   bereit ist (readyText), [data-glim-ready] data-ready (Korrekturen G1). „none“ schweigt, solange setWay eine Richtung zeigt.
//                   view.stuck: Satz statt dieser Zeile, wenn beim Flicken jemand im Weg steht (stuckText, G24) oder eine eigene Quelle überläuft (spillText, G5), data-ready="stuck"
//                   view.tip: Bedienung der neuen Gabe an derselben Stelle, wenn der Schritt sie verlangt (G5), data-ready="tip"
//   setJournalDot(on)   Punkt am Knopf „Tagebuch“: Die andere wartet auf dich · data-dot
//   setWay(text)    Richtung und Entfernung zum Ziel unter dem Schritttext (wayTo aus ui/compass.js), '' blendet aus. Steht außerhalb der
//                   vorgelesenen Fläche (.glim-hud-step-live) · [data-glim-way]
//   Phase 2 (11.8). Jede Anzeige trägt eine eigene Kennung mit den Werten als data-Attributen; gleiche Werte noch einmal ändern
//   nichts am DOM (alles darf je Bild gerufen werden). null blendet die Anzeige aus.
//   setEnergy({ value, max })   Balken mit Zahl bei der Uhr, unter LOW_ENERGY deutlich rot · [data-glim-energy] data-value, data-max, data-low
//   setCoins(n)                 gemeinsames Geld bei der Uhr · [data-glim-coins] data-value
//   setDate({ season, dayOfSeason, year, weather })   „3. Frühling, Jahr 1“ und Wetter mit Zeichen und Namen neben der Uhr
//                               · [data-glim-date] data-season, data-day, data-year, data-weather. Die Uhr zeigt dann kein „Tag n“.
//   setHint({ text, control: 'use' | 'break' | 'place', note? })   kurzer Satz am Fadenkreuz: was die Taste jetzt tut, am Computer mit
//                               Taste („Q Gießen“), bei Touch mit dem Namen der Fläche („Benutzen · Gießen“). Ersetzt die Zielanzeige,
//                               solange er gesetzt ist · [data-glim-hint] data-control, data-text
//   showSummary({ day, date, weather, earned, sold: [{ itemId, n }…], energy, note?, notes? })   Morgenkarte: Tag und Datum, Wetter, was
//                               verkauft wurde und der Erlös, Energie (Zahl oder { value, max }) mit Hinweis. note: Kennung aus
//                               SUMMARY_NOTES ('late' · 'awake' · 'exhausted') oder eigener Satz. Schließt sich nach SUMMARY_TIME ms
//                               selbst oder auf Klick, Tipp oder neu gedrückte Taste (die Taste wird verbraucht, eine gehaltene zählt nicht). In den ersten
//                               SUMMARY_GUARD ms schließt nur der Knopf. Danach liegt der Fokus auf der Spielfläche · [data-glim-ui][data-view="summary"]
//                               notes: Sätze unter der Abrechnung (sim/farm.js · dayNotes), je Zeichen bleibt die Karte NOTE_TIME ms länger.
//                               [data-glim-summary] data-day, data-earned, data-energy, data-weather, data-note. → close()
//   showChapter(karte, { onWear(pieceId) })   Karte am Ende eines Kapitels (G7), karte aus chapterCard (ui/chapter-card.js). Im Stil der Morgenkarte, schließt
//                               aber nie von selbst: Klick, Tipp oder eine neu gedrückte Taste. „Anziehen“ schließt sie und meldet das Andenken.
//                               chapterOpen() → Kennung des Kapitels | null · closeChapter() · [data-glim-ui][data-view="chapter"] data-chapter
//   setRest({ self, other, name, told })    told: „möchte bis morgen ausruhen“ steht gerade da (B25), die Zeile bei der Uhr wartet so lange. self: abgedunkelte Fläche „Gute Nacht“, zeigt, ob die andere schon liegt, mit „Aufstehen“ (onWake()).
//                               Fängt keine Tasten und lässt Berührungen durch: Bewegung geht weiter an die Sitzung, die die Ruhe
//                               beendet. Nur other: kleiner Hinweis bei der Uhr, dass die andere schon liegt.
//                               · [data-glim-rest] data-self, data-other; Knopf [data-glim-ui] data-act="wake"
//   setGift(view | null)        Gabe in der Hand (15.5, Korrekturen B24): Zeile unter „Tagebuch“ mit Namen, beiden Tasten und „Ablegen“
//                               (≥ 48 × 48, ohne Fokus). view = { gift, title, keys } aus giftView() (ui/controls.js), beim Freien Formen
//                               dazu die Felder aus freeformView(). Kopieren: Kopieren (ab einer Ecke), Vorlagen, Ablegen; Setzen: Drehen,
//                               Spiegeln, Vorlagen, Kopieren, Ablegen. Knopf meldet onFreeform({ type: 'turn' | 'mirror' | 'journal'
//                               | 'copy' | 'drop' }) · [data-glim-gift] = Gabe, data-mode, data-id, data-turn, data-mirror, data-corners,
//                               data-ready, data-problem; Knöpfe data-act turn · mirror · list · copy · drop. null blendet aus.
//   setStatus(text, kind?, ms?) mit kind (z. B. 'blueprint.place') gelten zuerst die Sätze aus ACTION_REASONS. ms: feste Dauer statt der nach Länge
//   statusNow() → String        die Meldung, die gerade dasteht, sonst ''
//   setInvite({ id, text, act } | null)   Was die andere gerade anstößt (ui/invite.js, B25), unter dem Schritt. {Bedienung} im Text wird zur Taste oder
//                               Fläche von act. Lässt Zeiger durch · [data-glim-invite] data-id
//   setGuide(turn | null)       Pfeil um das Fadenkreuz zu etwas außerhalb des Bilds, Grad im Uhrzeigersinn ab oben · [data-glim-guide] data-turn
//   onFreeform(event) optional: Bedienimpuls der Zeile der Gabe, Bedeutung wie bei freeformNext. 'drop' legt jede Gabe ab
//   onJournal() optional: Tagebuch öffnen
//   onWake()   optional: „Aufstehen“ gedrückt (die Sitzung sendet rest.stop)
//   7K · Gefahr und Kampf (technik.md 16.8):
//   setCourage({ mut, max, hit } | null)   Mut als max Punkte neben der Energie · [data-glim-courage] data-value, data-max. Ändert
//                               sich hit (Uhr der letzten Berührung), leuchten Mut und Energie kurz auf (data-hit am Mut, Klasse is-hit).
//   setFight(text)              Wächterkampf (W2): was diese Figur jetzt tun soll, oben in der Bildmitte. '' blendet aus · [data-glim-fight]
//   setDown({ self, left, canWake, name } | null)   name: Name der anderen, leer „Die andere“. self: Karte „Gefallen“ mit Restzeit left (Sekunden) und, wenn canWake, Knopf
//                               „Zu Hause aufwachen“ (onHome()) · [data-glim-down] data-self, data-left, data-wake; Knopf data-act="home".
//                               self false: kleiner Hinweis bei der Uhr, dass die andere gefallen ist und der Faden sie holt
//                               · [data-glim-partner] data-left.
//   7G · Küche: setBuff({ kind, name, left } | null)   laufende Stärke eines Gerichts mit Restzeit left (Sekunden) unter Mut und
//                               Energie, null blendet aus · [data-glim-buff] data-kind, data-left. Text aus buffText.
//   onHome()   optional: „Zu Hause aufwachen“ gedrückt (die Sitzung sendet combat.wake)
//   items      optional: (id) → ItemDef, Vorgabe itemDef aus content/items.js (Prüfungen reichen hier Ersatz für fehlende Nachbarn)
//   dispose()  entfernt alle Elemente und Zeitgeber, mehrfach aufrufbar
// targetMarks(ziel, mode = ziel.mode) → [{ pos, kind: 'hit' | 'adjacent' }]   rein: marks für renderer.draw (8.5)
// Reine Hilfen (11.8): SEASON_NAME · WEATHER_NAME · dateText(d) → '3. Frühling, Jahr 1' · stampText(ms) → '22.12.2026, 20:14' · energyView(e) → { value, max, ratio, low }
//   · LOW_ENERGY = 20 · HINT_NAME · hintKey(control) → 'Q' | 'Linksklick' | 'Rechtsklick' · SUMMARY_NOTES · noteText(note)
//   · SUMMARY_TIME · thingDef(blocks, id, items?) → { id, name, color, kind, type, sell?, buy?, energy? } | null
//   · ITEM_GROUPS · groupIds(ids, defOf) → [{ type, name, ids }] · arrowFocus(box, key) · trapTab(box, e) (auch für die anderen Tafeln)
// buffText({ name, left }) → 'Flinke Füße · 2:05' (7G), ohne Stärke ''
// reasonText(code, kind?) → deutscher Satz zu einer Ablehnungskennung, sonst code selbst · REASONS · ACTION_REASONS · SAVE_TEXT
// storyReason(code, { kind, payload, step, view, peaceful, partner, thread, have, season, fabius }) → Satz | null   rein: Ablehnungen der
//   Geschichte mit dem wahren Grund (Korrekturen B1, H2). null: reasonText gilt.
// Freies Formen (15.3, 15.5), rein. Hand = { mode: 'copy', corners: [Zelle…] } | { mode: 'place', id, turn 0–3, mirror null|'x'|'z' }
//   freeformHand(hand) → Hand · freeformNext(hand, event) → Hand (Ereignisse im Kommentar der Funktion)
//   copyCheck({ hand, blueprints, getBlock?, skips? }) → { ok, reason, from, to, size, blocks } · COPY_PROBLEMS[reason] → Satz
//   copyPayload(hand, name) → { from, to, name } | null · placePayload(hand, origin) → { id, origin, turn, mirror } | null
//   freeformMarks({ hand, blueprints, aim, blueprintCells, limit? }) → marks für renderer.draw · freeformView({ hand, blueprints,
//   inventory, aim?, helpers }) → Anzeige für setGift · blueprintRows(blueprints, inventory, blueprintNeed?) · needRows
//   · blueprintShape · selectionBox · cleanName · blueprintName · sizeText · turnText · FREEFORM_LIMITS · PREVIEW_MAX
//   blueprintCells und blueprintNeed kommen aus sim/building.js (6S) und werden als Parameter hereingereicht.
// stepControl(view) → 'thread' | 'use' | 'both' | null   rein: Bedienung neben dem Schritt (view.control, sonst nach role)
// touchOn(el) → boolean   Zeigt die Spielfläche von el Touch-Flächen? · controlText(act, touch) → 'Taste T' | 'Fläche „Faden“'
//   Jeder Text, der eine Bedienung nennt, nimmt diese beiden (Korrekturen B17).
// slotDef(blocks, id) → { id, name, color, kind: 'block' | 'item' } | null   rein: Block (außer Luft) oder Gegenstand aus ITEMS
//
// mountInventory(root, { blocks, onBar(bar), onClose, onUse?(itemId), items?, info? }) → { open(inventory), update(inventory), close(), isOpen(), dispose }
//   inventory = { items: { [itemId]: anzahl }, bar?: [itemId | null × 9] } (9.7). Fehlt bar oder ist sie ungültig, gilt fullBar().
//   Zeigt alle Gegenstände mit Menge, nach Art gruppiert (ITEM_GROUPS, Überschriften ab zwei Gruppen), und die neun Plätze.
//   Ist Kleidung (item.wear.…, Gruppe „Kleidung“) gewählt, steht unten „Anziehen“ (data-act="wear"): meldet onWear(itemId) (G7).
//   Ist ein Gericht ('food') gewählt, steht unten „Essen“ (data-act="use", data-item): meldet onUse(itemId) (11.8).
//   info(itemId) → Satz zum gewählten Gegenstand (ui/item-info.js), er steht über den Knöpfen in p.glim-inv-info.
//   Ab FIND_MIN Gegenständen steht über der Liste das Feld „Suchen“ (searchField, auch für ui/panels.js). say(text) zeigt dort, wo
//   sonst die Angabe steht, eine Meldung bis zur nächsten Betätigung.
//   Ordnen: Gegenstand wählen, dann Platz (oder umgekehrt); zwei Plätze
//   nacheinander tauschen; „Platz leeren“ nimmt den gewählten Platz frei. Am Computer legen die Ziffern 1–9 den gewählten oder
//   fokussierten Gegenstand auf den Platz. Jede Änderung meldet onBar(bar) mit allen neun Plätzen (jede Kennung höchstens
//   einmal) und zeigt sie sofort; update(inventory) übernimmt den bestätigten Stand. Esc, E, „Fertig“ oder ein Tipp neben die
//   Fläche schließen und melden onClose(); close() schließt ohne Meldung.
// fullBar(inventory, order?) → [itemId | null × 9]   rein: gültige bar übernehmen, sonst die Gegenstände in Tabellenfolge
// placeOnBar(bar, itemId, slot) · swapBar(bar, a, b) · clearBar(bar, slot) → neue bar   rein, eine Kennung höchstens einmal
// panelKeys(el, onKey, { top }?) → release   Tastenführung offener Flächen (auch für ui/avatar.js): solange el die oberste Fläche ist, gehen
//   alle Tasten ohne Strg/Cmd/Alt an onKey(e) und nicht an input.js; onKey liefert true, wenn es die Taste verbraucht hat.
//   top: bleibt oben, auch wenn danach weitere Flächen aufgehen („Das Bild ist weg“).
//
// Die Ebene lässt Zeigereingaben durch (pointer-events: none); nur die Plätze der Leiste sind mit onSlot bedienbar und tragen
// [data-glim-ui], damit input.js dort nichts auslöst. Lesbar über heller wie dunkler Szene: helle Zeichen mit dunkler Kontur.
// Das Inventar trägt [data-glim-ui][data-view="inventory"], Bedienelemente data-act (item · slot · clear · close · done) mit
// data-item bzw. data-slot; Zustand für Prüfungen am Wurzelelement: data-open, data-sel ('item:<id>' · 'slot:<n>' · '').

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { controlPath } from './pixels.js';
import { itemSvg, swatchStyle } from './item-icons.js';
import { itemDef } from '../content/items.js';
import { PETS_AT_NIGHT } from '../content/farm.js';
import { SEASON_NAME, searchHit } from './item-info.js';
import { BLOCKS, groupIds as blockGroups, groupOf as blockGroupOf, BLOCK_GROUPS } from '../content/blocks.js';
import { KEYS, faceName } from './input.js';
import { patch, runs } from './patch.js';
import { lookOf } from './compass.js';

/** Aus Ziel und Modus die Rahmen für den Renderer: Abbauen markiert den Treffer, Setzen die leere Nachbarzelle. */
export function targetMarks(ziel, mode = ziel?.mode) {
  if (!ziel) return [];
  const pos = mode === 'break' ? ziel.hit : mode === 'place' ? ziel.adjacent : null;
  if (!Array.isArray(pos) || pos.length !== 3) return [];
  return [{ pos: [pos[0], pos[1], pos[2]], kind: mode === 'break' ? 'hit' : 'adjacent' }];
}

/** Ablehnungsgründe aus technik.md 8.4 als kurze Meldung. */
export const REASONS = {
  unknown_actor: 'Diese Figur gehört nicht zur Welt.',
  unknown_kind: 'Das geht hier nicht.',
  stale_action: 'Schon erledigt.',
  out_of_bounds: 'Hier endet das Tal.',
  out_of_reach: 'Zu weit weg.',
  occupied: 'Da ist schon etwas.',
  blocked_by_actor: 'Da steht jemand.',
  no_material: 'Kein Material mehr.',
  nothing_there: 'Da ist nichts.',                  // seit Phase 2 auch Bett, Kiste, Trog, Tier, Lieferung (11.3, 11.5)
  not_breakable: 'Das lässt sich nicht abbauen.',
  invalid: 'Das passt so nicht.',
  too_many: 'Schon sehr viele Vorschläge – nimm erst welche an.',
  no_ghost: 'Hier ist kein Vorschlag.',
  locked: 'Das geht hier noch nicht.',
  no_sight: 'Etwas steht im Weg – such dir freie Sicht aufs Ziel.',
  not_lit: 'Zu dunkel – erst muss jemand mit dem Faden hinleuchten.',
  own_thread: 'Du leuchtest selbst – die andere greift zu, während du hältst.',
  not_tillable: 'Hier geht kein Beet – such freies Gras ohne etwas darauf.',
  not_soil: 'Säen geht nur auf Ackerboden – grab erst Gras um.',
  // Phase 2 (11.2), in der Reihenfolge der Simulation
  too_early: 'Ausruhen geht ab 12 Uhr.',
  no_energy: 'Dafür fehlt dir die Kraft – iss etwas oder schlaf dich aus.',
  no_tool: 'Dafür brauchst du erst das passende Werkzeug.',
  no_water: 'Kein Wasser da – füll die Kanne am Bach.',
  not_needed: 'Nicht nötig – das ist heute schon erledigt.',
  not_ripe: 'Noch nicht reif – gieß weiter und hab Geduld.',
  wrong_season: 'Das wächst in dieser Jahreszeit nicht.',
  not_ready: 'Noch nicht so weit.',
  no_room: 'Hier ist kein Platz mehr frei.',
  no_station: 'Dafür brauchst du die passende Werkstatt.',
  unknown_recipe: 'Dieses Rezept kennt ihr noch nicht.',
  no_coins: 'Dafür reicht euer Geld nicht.',
  not_for_sale: 'Das lässt sich hier nicht handeln.',
  full: 'Schon voll – mehr passt gerade nicht.',
  recipe_locked: 'Dieses Rezept hat euch noch niemand gezeigt.',
  chest_not_empty: 'Leert zuerst die Gemeinschaftstruhe.',
  chest_full: 'Dort passen keine weiteren Stück dieser Ware hinein.',
  cache_open: 'Diese Schatzkiste ist schon offen.',   // 16.1 · Wildnis (sim/wild.js)
  not_now: PETS_AT_NIGHT,   // 7A · 7F (pet.adopt)
  partner_away: 'Die andere ist noch zu weit weg.',    // Korrekturen B1 (sim/story.js)
};
/** Eigene Sätze je Aktion (15.3): gleiche Kennung, andere Bedeutung als bei Bauvorschlägen oder der Hofprobe. */
const BLUEPRINT_COMMON = {
  too_many: 'Zu viele Blöcke für eine Blaupause – höchstens 2048.',
  full: 'Schon zwölf Blaupausen – löscht erst eine im Tagebuch.',
  locked: 'Freies Formen erhaltet ihr erst an der Krone des Leuchtbaums.',
  nothing_there: 'Diese Blaupause gibt es nicht mehr.',
  occupied: 'Im Bauplatz steht schon etwas – das Bauwerk braucht freie Luft.',
  blocked_by_actor: 'Jemand steht im Bauplatz – tretet kurz zur Seite.',
  no_material: 'Dir fehlt Material für das ganze Bauwerk – sieh im Tagebuch nach, was fehlt.',
  out_of_reach: 'Zu weit weg – geh näher an den Bauplatz heran.',
  out_of_bounds: 'Das Bauwerk ragt über den Rand des Tals.',
  invalid: 'Diese Blaupause passt so nicht.',
};
const TOMORROW = Object.freeze({ not_ready: 'Noch nicht so weit – schau morgen wieder.' });
export const ACTION_REASONS = Object.freeze({
  'blueprint.copy': Object.freeze({ ...BLUEPRINT_COMMON,
    nothing_there: 'Zwischen den Ecken steht nichts, was sich kopieren lässt.',
    out_of_reach: 'Geh näher an das Bauwerk heran, das du kopieren willst.',
    out_of_bounds: 'Eine Ecke liegt außerhalb des Tals.',
    invalid: 'Höchstens 16 Blöcke je Kante und ein Name mit 1 bis 24 Zeichen.' }),
  'blueprint.place': Object.freeze({ ...BLUEPRINT_COMMON }),
  'blueprint.remove': Object.freeze({ ...BLUEPRINT_COMMON }),
  // 7A · 7F Pflanzen und Glimmerwesen (technik.md 16.4)
  'farm.sow': Object.freeze({ locked: 'Glimmerpflanzen wachsen erst nach dem Finale.' }),
  'pet.adopt': Object.freeze({
    locked: 'Glimmerwesen zeigen sich erst nach dem Finale.',
    nothing_there: 'Hier wartet kein Glimmerwesen – es braucht eine reife Glimmerpflanze.',
    not_needed: 'Du hast schon ein Glimmerwesen.',
    no_material: 'Dafür brauchst du eine Glimmerbeere in der Hand.',
  }),
  'pet.pet': Object.freeze({ not_needed: 'Heute schon gestreichelt.', out_of_reach: 'Geh näher an das Glimmerwesen heran.' }),
  'pet.collect': Object.freeze({ not_ready: 'Heute hat es noch nichts mitgebracht.' }),
  'farm.fertilize': Object.freeze({ not_needed: 'Hier hilft kein Dünger mehr.', no_material: 'Du hast keinen Dünger dabei.' }),
  // 7A · 7K Gefahr und Kampf (technik.md 16.8)
  'combat.hit': Object.freeze({
    locked: 'Im friedlichen Spiel gibt es nichts zu schlagen.',
    not_ready: 'Hol kurz Luft – gleich kannst du wieder schlagen.',
    nothing_there: 'Das Wesen ist schon fort.',
    not_needed: 'Es tut dir nichts.',
    out_of_reach: 'Zu weit weg für einen Schlag – geh näher heran.',
    no_tool: 'Diese Waffe hast du nicht mehr dabei.',
  }),
  // Korrekturen B1: Diese Gründe haben je Aktion eine andere Ursache. Sätze zur Geschichte wählt storyReason.
  'craft.collect': TOMORROW,
  'animal.collect': TOMORROW,
  // H9: not_ready sagt, dass Blumen fehlen. Hat der Stock genug, sammeln die Bienen noch: Dann wählt die Partie wait
  'hive.collect': Object.freeze({ not_ready: 'Die Bienen brauchen mehr blühende Blumen im Umkreis.', wait: TOMORROW.not_ready }),
  'village.talk': Object.freeze({ not_needed: 'Ihr habt heute schon geredet.' }),
  'village.gift': Object.freeze({ not_needed: 'Diese Woche gab es hier schon ein Geschenk.' }),
  'village.quest.complete': Object.freeze({ not_ready: 'Nehmt den Auftrag zuerst an.' }),
  'village.wish': Object.freeze({ not_needed: 'Dieser Wunsch ist schon erfüllt.', no_material: 'Dafür habt ihr zusammen noch zu wenig.' }),
  'village.fund': Object.freeze({ locked: 'Hedda sammelt erst, wenn am Rathaus Wünsche hängen.', not_needed: 'Dafür ist das Geld schon beisammen.' }),
  'village.festival': Object.freeze({ not_ready: 'Gerade ist kein Fest.', not_needed: 'Du hast schon etwas beigetragen.', invalid: 'Das passt nicht zu diesem Fest.', no_material: 'Davon hast du zu wenig dabei.' }),
  'gift.stone': Object.freeze({
    not_tillable: 'Der Steinruf wirkt nur auf Gras, Erde, Stein, Sand und Kies.',
    occupied: 'Über dem Block muss es frei sein.',
  }),
  'gift.light': Object.freeze({
    not_tillable: 'Lichtsaat wächst nur auf Gras oder Erde.',
    nothing_there: 'Hier wächst keine Lichtsaat.',
  }),
  'gift.water': Object.freeze({ no_water: 'Hier ist kein Wasser, das du auflösen kannst.' }),
  'form.place': Object.freeze({
    occupied: 'In der Fläche steht schon etwas.',
    out_of_reach: 'Ein Ende liegt zu weit weg. Geh näher heran.',
    no_material: 'Dein Material reicht nicht für die ganze Fläche.',
    invalid: 'Der Formstab setzt nur Linien und flache Flächen.',
  }),
  'thread.revive': Object.freeze({
    locked: 'Zu spät für den Faden – sie wacht gleich zu Hause auf.',
    out_of_reach: 'Zu weit weg – der Faden reicht 16 Blöcke weit.',
    not_needed: 'Sie steht schon wieder.',
  }),
  'combat.wake': Object.freeze({
    not_ready: 'Warte noch – die andere kann dich mit dem Faden holen.',
    not_needed: 'Du stehst ja schon.',
    no_room: 'Zu Hause ist gerade kein Platz frei.',
  }),
  // Korrektur W9: „Zum Hof zurück“
  'travel.home': Object.freeze({
    locked: 'Das geht gerade nicht.',
    not_ready: 'Nicht mitten im Kampf.',
    no_room: 'Am Hof ist gerade kein Platz frei.',
  }),
  // 7A · 7N Namen und Kleidung: gesperrtes Stück im Figuren-Editor
  'look.set': Object.freeze({ locked: 'Dieses Stück habt ihr noch nicht.' }),
});
/** Deutscher Satz zu einer Ablehnung; mit kind gelten zuerst die Sätze dieser Aktion (ACTION_REASONS). */
/** 7G: laufende Stärke mit Restzeit in Minuten und Sekunden. */
export const buffText = (b) => {
  if (!b || typeof b.name !== 'string' || !b.name) return '';
  const left = Math.max(0, Math.ceil(Number(b.left) || 0));
  return `${b.name} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};
export const reasonText = (code, kind = null) => (kind && ACTION_REASONS[kind]?.[code]) || REASONS[code] || String(code ?? '');

const thingName = (id) => (itemDef(id) ?? BLOCKS.find((b) => b.id === id))?.name ?? id;
const NUMBER = ['', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs'];
/** Wann es bei Fabius Stoff gibt. fabius: sein nächster Besuchstag { season, dayOfSeason }, null: Er ist heute da. */
const fabiusText = (season, fabius) => (!fabius ? 'Fabius hat welchen, er ist heute in Lindhain.'
  : `Fabius ist wieder am ${fabius.dayOfSeason}. ${fabius.season === season ? '' : 'der nächsten Jahreszeit '}da.`);
/** Warum ein laufender Schritt gesperrt ist: der Satz zu seiner Bedingung. */
function lockedText(when, chapterId, thread, { have, season, fabius }) {
  switch (when?.op) {
    case 'bothAtMark': return 'Steigt beide in den Korb, dann geht es los.';
    case 'evening': return 'Noch ist es hell. Ab 18 Uhr geht es hier weiter.';
    case 'questDone': return 'Erfüllt zuerst Heddas Auftrag in Lindhain.';
    case 'hasItem': if (when.who === 'team') {
      const missing = `Euch fehlt noch ${Math.max(1, when.min - have)} ${thingName(when.itemId)}.`;
      return when.itemId === 'item.cloth' ? `${missing} ${fabiusText(season, fabius)}` : missing;
    }
      return when.who === 'both' ? `Jede von euch braucht ${when.min ?? 1} × ${thingName(when.itemId)}.`
      : `Eine von euch muss ${when.min ?? 1} × ${thingName(when.itemId)} dabeihaben.`;
    case 'threadAtMark': return `Eine von euch muss den Glimmerfaden auf ${chapterId === 'finale' ? 'das Herz der Krone' : 'den Boden am Tor'
    } halten (${thread}), bis ihr beide zugestimmt habt.`;
    default: return 'Das geht bei diesem Schritt noch nicht.';
  }
}
/** Wo beim Flicken jemand im Weg steht (Korrekturen G24): im Korb des Ballons oder in der Lücke der alten Brücke. */
const gapOf = (chapterId) => (chapterId === 'finale' ? { from: 'aus dem Korb', at: 'im Korb' } : { from: 'von der Lücke weg', at: 'in der Lücke' });
/** Satz für die Schrittanzeige, die eigene Figur zuerst. blockers aus bridgeBlockers, ohne Hindernis ''. */
export function stuckText(blockers, actorId, chapterId, partner = '') {
  if (!blockers.length) return '';
  if (blockers.includes(actorId)) return `Tritt einen Schritt ${gapOf(chapterId).from}, sonst passt kein Brett hinein.`;
  return `${partner || 'Die andere'} steht noch ${gapOf(chapterId).at}.`;
}
/**
 * Satz zu einer abgelehnten Aktion der Geschichte (Korrekturen B1) oder null, dann gilt reasonText.
 * step: laufender Schritt aus STORY_CHAPTERS · view: storyView · partner: Name der anderen, sonst 'Die andere' ·
 * thread: controlText('thread', …), also 'Taste T' oder 'Fläche „Faden“' · have: was beide zusammen vom Verlangten haben (who: 'team') ·
 * season: heutige Jahreszeit · fabius: fabiusReturn(heute)
 */
export function storyReason(reason, { kind, payload = {}, step = null, view = null, peaceful = false, partner = '', thread = '', have = 0, season = null, fabius = null } = {}) {
  const P = partner || 'Die andere';
  const { purpose } = payload ?? {};
  const strike = kind === 'story.strike';
  if (kind === 'story.travel') return reason === 'partner_away' ? `${P} steht noch nicht am Korb. Kommt beide zum Ballon.` : null;
  if (!strike && kind !== 'story.agree') return null;
  switch (reason) {
    case 'locked':
      if (payload?.stepId !== view?.id || payload.chapterId !== view.chapterId) return 'Diesen Schritt habt ihr schon geschafft.';
      if (strike && peaceful) return 'Im friedlichen Spiel löst ihr den Wächter im Tagebuch.';
      return lockedText(step?.when, view.chapterId, thread, { have, season, fabius });
    case 'no_material': {
      const bridge = step?.then?.find((e) => e.op === 'bridge');
      return bridge ? `Jede von euch braucht ${NUMBER[bridge.costPerActor] ?? bridge.costPerActor} Planken.` : null;
    }
    case 'not_ready':
      if (strike) return 'Noch nicht. Weicht aus, bis das Licht frei liegt. Dann trifft die von euch, die nicht angesehen wird.';
      return purpose === 'relocate' ? 'Dort fehlt fester Boden. Wähle eine freie Stelle auf dem Boden.' : null;
    case 'partner_away':
      if (purpose === 'stations') return `${P} hat bestätigt, steht aber nicht mehr am Platz. Es geht weiter, wenn ihr beide an eurer Station seid.`;
      if (purpose === 'relocate') return `${P} erreicht diese Stelle nicht. Stellt euch beide in die Nähe.`;
      return `${P} ist noch zu weit weg. Kommt beide zum Leuchtpunkt.`;
    case 'not_needed': return strike ? null : 'Eure Antwort steht. Jetzt zeigt es gemeinsam.';
    case 'blocked_by_actor':
      return step?.then?.some((e) => e.op === 'bridge') ? `Tretet beide einen Schritt ${gapOf(view?.chapterId).from}.` : null;
    case 'out_of_reach':
      return strike ? 'Geh näher an den Wächter.' : 'Geh näher an den Leuchtpunkt.';
    default: return null;
  }
}

// ---------- Hof: Kalender, Energie, Hinweis, Morgen (rein, 11.8) ----------
export { SEASON_NAME };
export const WEATHER_NAME = Object.freeze({ sun: 'Sonnig', rain: 'Regen', storm: 'Gewitter', snow: 'Schnee', fog: 'Nebel' });
const posInt = (n) => Number.isSafeInteger(n) && n >= 1;
/** Datum als kurzer Text: '3. Frühling, Jahr 1'; ohne gültige Angaben ''. */
export function dateText(d) {
  if (!d || !Object.hasOwn(SEASON_NAME, d.season) || !posInt(d.dayOfSeason)) return '';
  return `${d.dayOfSeason}. ${SEASON_NAME[d.season]}${posInt(d.year) ? `, Jahr ${d.year}` : ''}`;
}
const stamp = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
/** Zeitpunkt in Millisekunden → '22.12.2026, 20:14', sonst ''. */
export const stampText = (ms) => (Number.isFinite(ms) && Math.abs(ms) <= 8.64e15 ? stamp.format(new Date(ms)) : '');
/** Unter diesem Wert ist die Energie deutlich markiert. */
export const LOW_ENERGY = 20;
/** Energie für die Anzeige: { value, max } oder eine Zahl (max 100) → { value, max, ratio 0…1, low } oder null. */
export function energyView(e) {
  const raw = typeof e === 'number' ? { value: e, max: 100 } : e;
  if (!raw || !Number.isFinite(raw.value)) return null;
  const max = Number.isFinite(raw.max) && raw.max > 0 ? Math.round(raw.max) : 100;
  const value = Math.max(0, Math.min(max, Math.round(raw.value)));
  return { value, max, ratio: value / max, low: value < LOW_ENERGY };
}
/** Bedienung des Hinweises am Fadenkreuz: Name der Touch-Fläche. */
export const HINT_NAME = Object.freeze({ use: 'Benutzen', break: 'Abbauen', place: 'Setzen' });
/** Taste bzw. Maustaste am Computer: use → 'Q' (KEYS.use), break → 'Linksklick', place → 'Rechtsklick', sonst ''. */
export const hintKey = (control) => (control === 'use' ? keyName('use') : control === 'break' ? 'Linksklick' : control === 'place' ? 'Rechtsklick' : '');
/** Hinweise auf der Morgenkarte, wenn die Energie niedriger ist (daySystem, 11.2). */
export const SUMMARY_NOTES = Object.freeze({
  late: 'Spät ins Bett gegangen – heute etwas weniger Kraft.',
  awake: 'Die Nacht durchgemacht – heute geht es müde los.',
  exhausted: 'Gestern ganz erschöpft – gönn dir heute etwas Ruhe.',
});
export const noteText = (note) => (typeof note !== 'string' ? '' : SUMMARY_NOTES[note] || note);
/** So lange bleibt die Morgenkarte ohne Eingabe stehen (ms). */
export const SUMMARY_TIME = 12000;
/** So lange schließt nur der Knopf die Morgenkarte (ms): Ein gerade gedrücktes W wischt sie nicht weg. */
export const SUMMARY_GUARD = 600;
/** Je Zeichen der Sätze unter der Abrechnung bleibt sie länger stehen (ms). */
const NOTE_TIME = 60;

// ---------- Dinge im Inventar (rein) ----------
/** Block der Tabelle (außer Luft) oder Gegenstand → { id, name, color, kind: 'block' | 'item', type, sell?, buy?, energy? } oder null.
 *  type: 'block' oder die Art des Gegenstands (ITEM_KINDS). items: Nachschlagen der Gegenstände, Vorgabe itemDef. */
export function thingDef(blocks, id, items = itemDef) {
  if (typeof id !== 'string' || !id) return null;
  const n = blocks?.index?.[id];
  const b = Number.isInteger(n) && n > 0 ? blocks.list?.[n] : null;
  if (b) return { id, name: b.name, color: b.color, kind: 'block', type: 'block' };
  const item = typeof items === 'function' ? items(id) : null;
  if (!item) return null;
  const out = { id, name: item.name || id, color: item.color, kind: 'item', type: id.startsWith('item.wear.') ? 'wear' : item.kind || 'item' };
  for (const k of ['sell', 'buy', 'energy']) if (Number.isFinite(item[k])) out[k] = item[k];
  return out;
}
/** Gruppen des Inventars in dieser Reihenfolge (Blöcke, dann die Arten aus ITEM_KINDS). */
export const ITEM_GROUPS = Object.freeze([['block', 'Blöcke'], ['seed', 'Saat'], ['crop', 'Ernte'], ['product', 'Tierprodukte'], ['feed', 'Futter'],
  ['animal', 'Tiere'], ['tool', 'Werkzeuge'], ['material', 'Material'], ['food', 'Gerichte'], ['wear', 'Kleidung']].map(([type, name]) => Object.freeze({ type, name })));
/** Kennungen nach Art gruppieren, Reihenfolge innerhalb einer Gruppe bleibt. Unbekanntes landet unter „Sonstiges“. */
export function groupIds(ids, defOf) {
  const out = ITEM_GROUPS.map((g) => ({ type: g.type, name: g.name, ids: [] }));
  const rest = { type: 'other', name: 'Sonstiges', ids: [] };
  for (const id of ids) (out.find((g) => g.type === defOf(id)?.type) || rest).ids.push(id);
  return [...out, rest].filter((g) => g.ids.length);
}

/** 7A · 7B: Blockgruppen (Natur, Baustoff, Farbe, Möbel, Licht) für Inventar und Tafeln; ui/panels.js liest sie über hud.js. */
export { BLOCK_GROUPS, blockGroupOf, blockGroups };

/** Sicherungsstand (setSave) als kurze Zeile. */
export const SAVE_TEXT = {
  saving: 'Wird gesichert …',
  local: 'Auf diesem Gerät gesichert',
  both: 'Auf beiden Geräten gesichert',
  error: 'Sichern fehlgeschlagen',
  none: 'Wird hier nicht gesichert',
};

/** Was in einem Platz liegt: Block der Tabelle (außer Luft) oder Gegenstand aus ITEMS → { id, name, color, kind } oder null. */
export function slotDef(blocks, id) {
  if (typeof id !== 'string' || !id) return null;
  const n = blocks?.index?.[id];
  const b = Number.isInteger(n) && n > 0 ? blocks.list?.[n] : null;
  if (b) return { id, name: b.name, color: b.color, kind: 'block' };
  const item = itemDef(id);
  return item ? { id, name: item.name, color: item.color, kind: 'item' } : null;
}

// ---------- Schrittanzeige (rein) ----------
/** Nach dieser Zeit blendet der Abschluss eines Kapitels aus (ms). */
export const STEP_FADE = 12000;
const CONTROLS = ['thread', 'use', 'both'];
/**
 * Bedienung neben dem Schritt: view.control, wenn die Schrittfolge sie nennt ('thread' · 'use' · 'both' · null), sonst nach
 * Rolle: Halterin ('light') Faden, die andere ('fetch') Benutzen, ohne aktiven Faden beides. Abschluss: keine.
 */
export function stepControl(view) {
  if (!view || view.final) return null;
  if (Object.hasOwn(view, 'control')) return CONTROLS.includes(view.control) ? view.control : null;
  return view.role === 'light' ? 'thread' : view.role === 'fetch' ? 'use' : 'both';
}
const STEP_FIELDS = ['chapterId', 'chapterName', 'id', 'index', 'count', 'title', 'text', 'role', 'final', 'control', 'ready', 'verb', 'partner', 'stuck', 'tip'];
const sameStep = (a, b) => !!a && !!b && STEP_FIELDS.every((f) => (a[f] ?? null) === (b[f] ?? null));
const keyName = (act) => String(KEYS[act] || '').replace(/^Key/, '');
/** Zeigt die Spielfläche, zu der el gehört, gerade Touch-Flächen? Texte nennen dann Flächen statt Tasten. */
export const touchOn = (el) => !!el?.closest?.('.glim-input')?.querySelector(':scope > .glim-touch');
const KEY_TEXT = { Space: 'Leertaste', Escape: 'Taste Esc' };
/** Wie eine Bedienung heißt: 'Taste T' am Computer, 'Fläche „Faden“' bei Touch. '' ohne eigene Taste oder Fläche. */
export function controlText(act, touch) {
  if (touch) return faceName(act) && `Fläche „${faceName(act)}“`;
  const mouse = { break: 'Linksklick', place: 'Rechtsklick' }[act];
  return mouse || KEY_TEXT[KEYS[act]] || (/^Key[A-Z]$/.test(KEYS[act]) ? `Taste ${keyName(act)}` : '');
}
/** Wer beim Schritt schon bereit ist (Korrekturen G1): [vor der Taste, nach der Taste]. Eine Taste nennt nur „none“. */
export function readyText(ready, { verb = '', partner = '' } = {}) {
  switch (ready) {
    case 'none': return ['Geht beide hin:', verb];
    case 'me': return [`Du bist bereit. Jetzt fehlt noch ${partner || 'die andere'}.`, ''];
    case 'other': return [`${partner || 'Die andere'} ist bereit und wartet auf dich.`, ''];
    default: return null;
  }
}
const CONTROL_NAME = { thread: 'Faden', use: 'Benutzen' };

// ---------- Leiste ordnen (rein) ----------
const BAR = 9;
const validBar = (bar) => Array.isArray(bar) && bar.length === BAR && bar.every((x) => x === null || (typeof x === 'string' && x))
  && new Set(bar.filter(Boolean)).size === bar.filter(Boolean).length;
/** Neun Plätze: eine gültige bar des Inventars, sonst die Gegenstände in Reihenfolge der Tabelle (order: { [id]: n }). */
export function fullBar(inv, order = {}) {
  if (validBar(inv?.bar)) return inv.bar.slice();
  const rank = (id) => (id in order ? order[id] : 1e9);
  const ids = Object.keys(inv?.items || {}).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
  return Array.from({ length: BAR }, (_, i) => ids[i] ?? null);
}
/** Legt itemId auf Platz slot. Lag es schon auf einem anderen Platz, wandert der bisherige Inhalt von slot dorthin. */
export function placeOnBar(bar, itemId, slot) {
  const out = bar.slice(0, BAR);
  const from = out.indexOf(itemId);
  if (from === slot) return out;
  if (from >= 0) out[from] = out[slot] ?? null;
  out[slot] = itemId;
  return out;
}
export function swapBar(bar, a, b) {
  const out = bar.slice(0, BAR);
  [out[a], out[b]] = [out[b] ?? null, out[a] ?? null];
  return out;
}
export function clearBar(bar, slot) {
  const out = bar.slice(0, BAR);
  out[slot] = null;
  return out;
}

// ---------- Freies Formen (rein, technik.md 15.3 und 15.5) ----------
/** Grenzen aus sim/building.js (BLUEPRINT_LIMIT, BLUEPRINT_EDGE, BLUEPRINT_NAME, BLUEPRINT_CELLS), hier gespiegelt für Vorabprüfungen. */
export const FREEFORM_LIMITS = Object.freeze({ blueprints: 12, edge: 16, name: 24, cells: 2048 });
/** So viele Zellen zeigt die Vorschau höchstens als Geisterblöcke (sichtbare Hülle, gleichmäßig ausgedünnt). */
export const PREVIEW_MAX = 384;
export const MIRROR_NAME = Object.freeze({ x: 'an X gespiegelt', z: 'an Z gespiegelt' });
const MIRRORS = [null, 'x', 'z'];
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const cellOf = (p) => (Array.isArray(p) && p.length === 3 && p.every(Number.isSafeInteger) ? [p[0], p[1], p[2]] : null);

/** Hand der Gabe normalisieren: { mode: 'copy', corners: [Zelle…] (0–2) } oder { mode: 'place', id, turn 0–3, mirror null|'x'|'z' }. */
export function freeformHand(hand) {
  if (hand?.mode === 'place' && typeof hand.id === 'string' && hand.id) {
    return { mode: 'place', id: hand.id, turn: [0, 1, 2, 3].includes(hand.turn) ? hand.turn : 0, mirror: MIRRORS.includes(hand.mirror) ? hand.mirror : null };
  }
  const corners = Array.isArray(hand?.corners) ? hand.corners.map(cellOf).filter(Boolean).slice(0, 2) : [];
  return { mode: 'copy', corners };
}

/**
 * Nächster Stand der Hand nach einem Bedienimpuls (rein, die Partie hält den Stand):
 *   { type: 'copy' }                  Kopieren beginnen, Ecken leer
 *   { type: 'corner', pos }           Ecke markieren (Kopieren); eine dritte beginnt neu mit dieser Zelle
 *   { type: 'pick', id }              Vorlage wählen (Setzen); dieselbe Vorlage behält Drehung und Spiegelung
 *   { type: 'turn', by = 1 }          Vierteldrehung weiter (Setzen)
 *   { type: 'mirror', axis? }         axis 'x' | 'z' | null setzt (gleiche Achse noch einmal: aus), ohne axis reihum aus → x → z → aus
 *   { type: 'result', kind, payload, accepted }   bestätigte Kopie leert die Ecken, gelöschte gewählte Vorlage → Kopieren
 *   { type: 'sync', blueprints }      gewählte Vorlage gibt es nicht mehr → Kopieren
 *   alles andere ('hold', 'journal', 'drop' …) → unverändert
 */
export function freeformNext(hand, event = {}) {
  const now = freeformHand(hand);
  switch (event?.type) {
    case 'copy': return { mode: 'copy', corners: [] };
    case 'corner': {
      const pos = cellOf(event.pos);
      if (!pos) return now;
      const corners = now.mode === 'copy' && now.corners.length < 2 ? [...now.corners, pos] : [pos];
      return { mode: 'copy', corners };
    }
    case 'pick':
      if (typeof event.id !== 'string' || !event.id) return now;
      return now.mode === 'place' && now.id === event.id ? now : { mode: 'place', id: event.id, turn: 0, mirror: null };
    case 'turn':
      if (now.mode !== 'place') return now;
      return { ...now, turn: (((now.turn + (Number.isSafeInteger(event.by) ? event.by : 1)) % 4) + 4) % 4 };
    case 'mirror': {
      if (now.mode !== 'place') return now;
      if (Object.hasOwn(event, 'axis')) {
        const axis = MIRRORS.includes(event.axis) ? event.axis : null;
        return { ...now, mirror: axis === now.mirror ? null : axis };
      }
      return { ...now, mirror: MIRRORS[(MIRRORS.indexOf(now.mirror) + 1) % MIRRORS.length] };
    }
    case 'result':
      if (!event.accepted) return now;
      if (event.kind === 'blueprint.copy' && now.mode === 'copy') return { mode: 'copy', corners: [] };
      if (event.kind === 'blueprint.remove' && now.mode === 'place' && event.payload?.id === now.id) return { mode: 'copy', corners: [] };
      return now;
    case 'sync':
      return now.mode === 'place' && !event.blueprints?.[now.id] ? { mode: 'copy', corners: [] } : now;
    default: return now;
  }
}

/** Achsenparalleler Quader zwischen zwei Zellen → { min, max, size: [w, h, d] } oder null. */
export function selectionBox(a, b) {
  const p = cellOf(a);
  const q = cellOf(b);
  if (!p || !q) return null;
  const min = p.map((v, i) => Math.min(v, q[i]));
  const max = p.map((v, i) => Math.max(v, q[i]));
  return { min, max, size: max.map((v, i) => v - min[i] + 1) };
}

/** Name einer Blaupause wie sim/building.js: Rand entfernt, 1 bis 24 Zeichen, keine Steuerzeichen → Name oder null. */
export function cleanName(name) {
  if (typeof name !== 'string' || CONTROL_CHARS.test(name)) return null;
  const out = name.trim();
  return out.length >= 1 && [...out].length <= FREEFORM_LIMITS.name ? out : null;
}

/** Vorschlag für den Namen der nächsten Blaupause: „Bauwerk n“ mit der kleinsten freien Zahl. */
export function blueprintName(blueprints) {
  const used = new Set(Object.values(blueprints ?? {}).map((b) => b?.name));
  let n = Object.keys(blueprints ?? {}).length + 1;
  while (used.has(`Bauwerk ${n}`)) n++;
  return `Bauwerk ${n}`;
}

/**
 * Vorabprüfung einer Kopie, bevor sie gesendet wird: { ok, reason, from, to, size, blocks }.
 * reason: 'corners' (noch keine zwei Ecken) · 'full' (schon 12) · 'edge' (Kante über 16) · 'empty' (nichts zu kopieren)
 * · 'too_many' (über 2048 Blöcke) · null. getBlock(x, y, z) → blockId und skips (Set oder Funktion, blueprintSkips aus
 * sim/building.js) sind wahlfrei; ohne getBlock bleibt blocks null und 'empty'/'too_many' entscheidet erst die Regel.
 */
export function copyCheck({ hand, blueprints, getBlock = null, skips = null } = {}) {
  const now = freeformHand(hand);
  const box = now.corners.length === 2 ? selectionBox(now.corners[0], now.corners[1]) : null;
  const base = { from: box ? now.corners[0] : null, to: box ? now.corners[1] : null, size: box?.size ?? null, blocks: null };
  if (!box) return { ...base, ok: false, reason: 'corners' };
  if (Object.keys(blueprints ?? {}).length >= FREEFORM_LIMITS.blueprints) return { ...base, ok: false, reason: 'full' };
  if (box.size.some((n) => n > FREEFORM_LIMITS.edge)) return { ...base, ok: false, reason: 'edge' };
  if (typeof getBlock === 'function') {
    const skip = typeof skips === 'function' ? skips : (id) => id === 'block.air' || !!skips?.has?.(id);
    let blocks = 0;
    for (let y = box.min[1]; y <= box.max[1]; y++) {
      for (let z = box.min[2]; z <= box.max[2]; z++) {
        for (let x = box.min[0]; x <= box.max[0]; x++) if (!skip(getBlock(x, y, z))) blocks++;
      }
    }
    base.blocks = blocks;
    if (!blocks) return { ...base, ok: false, reason: 'empty' };
    if (blocks > FREEFORM_LIMITS.cells) return { ...base, ok: false, reason: 'too_many' };
  }
  return { ...base, ok: true, reason: null };
}
/** Sätze zu den Gründen aus copyCheck. */
export const COPY_PROBLEMS = Object.freeze({
  corners: 'Markiere zuerst zwei Ecken.',
  full: 'Ihr habt schon zwölf Blaupausen. Löscht erst eine.',
  edge: 'Höchstens 16 Blöcke je Kante. Wählt eine kleinere Ecke.',
  empty: 'Zwischen den Ecken steht nichts, was sich kopieren lässt.',
  too_many: 'Das sind mehr als 2048 Blöcke. Wählt einen kleineren Ausschnitt.',
});

/** Nutzdaten für blueprint.copy oder null (zwei Ecken, gültiger Name). */
export function copyPayload(hand, name) {
  const now = freeformHand(hand);
  const clean = cleanName(name);
  if (now.corners.length !== 2 || !clean) return null;
  return { from: [...now.corners[0]], to: [...now.corners[1]], name: clean };
}
/** Nutzdaten für blueprint.place oder null. origin: kleinste Ecke nach der Umformung, die Partie nimmt die anvisierte freie Zelle. */
export function placePayload(hand, origin) {
  const now = freeformHand(hand);
  const at = cellOf(origin);
  if (now.mode !== 'place' || !at) return null;
  return { id: now.id, origin: at, turn: now.turn, mirror: now.mirror };
}

const shapes = new WeakMap();      // blueprintCells → WeakMap(Blaupause → Map('turn|mirror' → { size, cells, shell }))
/** Umgeformte Zellen mit sichtbarer Hülle, je Blaupause und Umformung einmal berechnet. Fehlerhafte Daten → null. */
export function blueprintShape(blueprint, hand, blueprintCells) {
  if (typeof blueprintCells !== 'function' || !blueprint || typeof blueprint !== 'object') return null;
  const now = freeformHand(hand);
  const turn = now.mode === 'place' ? now.turn : 0;
  const mirror = now.mode === 'place' ? now.mirror : null;
  if (!shapes.has(blueprintCells)) shapes.set(blueprintCells, new WeakMap());
  const byPrint = shapes.get(blueprintCells);
  if (!byPrint.has(blueprint)) byPrint.set(blueprint, new Map());
  const cache = byPrint.get(blueprint);
  const key = `${turn}|${mirror}`;
  if (!cache.has(key)) {
    let out = null;
    try {
      const { size, cells } = blueprintCells(blueprint, { turn, mirror });
      const filled = new Set(cells.map(([x, y, z]) => `${x},${y},${z}`));
      const open = ([x, y, z]) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
        .some(([a, b, c]) => !filled.has(`${x + a},${y + b},${z + c}`));
      out = { size: [...size], cells, shell: cells.filter(open) };
    } catch { out = null; }
    cache.set(key, out);
  }
  return cache.get(key);
}

/**
 * Marken für renderer.draw: Kopieren zeigt die markierten Ecken ('hit') und die acht Ecken des Quaders zur anvisierten Zelle
 * ('adjacent'); Setzen zeigt die umgeformten Zielzellen ab aim.adjacent als eigene Geisterblöcke
 * { pos, kind: 'ghost', blockId, mine: true, preview: true }. Über limit Zellen nur die gleichmäßig ausgedünnte Hülle und dazu
 * die acht Ecken des Bauplatzes. aim = { hit, adjacent } wie das Ziel der Partie.
 */
export function freeformMarks({ hand, blueprints, aim = null, blueprintCells = null, limit = PREVIEW_MAX } = {}) {
  const now = freeformHand(hand);
  const corners = (box) => box ? [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) =>
    [i ? box.max[0] : box.min[0], j ? box.max[1] : box.min[1], k ? box.max[2] : box.min[2]]))) : [];
  if (now.mode === 'copy') {
    const marks = now.corners.map((pos) => ({ pos: [...pos], kind: 'hit' }));
    const end = now.corners.length === 2 ? now.corners[1] : now.corners.length === 1 ? cellOf(aim?.hit) : null;
    const box = end ? selectionBox(now.corners[0], end) : null;
    if (box && box.size.some((n) => n > 1)) {
      const seen = new Set(marks.map(({ pos }) => pos.join(',')));
      for (const pos of corners(box)) if (!seen.has(pos.join(','))) { seen.add(pos.join(',')); marks.push({ pos, kind: 'adjacent' }); }
    }
    return marks;
  }
  const origin = cellOf(aim?.adjacent);
  const shape = origin ? blueprintShape(blueprints?.[now.id], now, blueprintCells) : null;
  if (!shape) return [];
  const all = shape.cells.length <= limit;
  const pick = all ? shape.cells : shape.shell.length <= limit ? shape.shell
    : Array.from({ length: limit }, (_, i) => shape.shell[Math.floor(i * shape.shell.length / limit)]);
  const marks = pick.map(([x, y, z, blockId]) => ({ pos: [origin[0] + x, origin[1] + y, origin[2] + z], kind: 'ghost', blockId, mine: true, preview: true }));
  if (!all) {
    const box = { min: origin, max: origin.map((v, i) => v + shape.size[i] - 1) };
    for (const pos of corners(box)) marks.push({ pos, kind: 'adjacent' });
  }
  return marks;
}

/** Bedarf gegen Bestand: [{ id, need, have, missing }] in der Reihenfolge von blueprintNeed. inventory = { items }. */
export function needRows(blueprint, inventory, blueprintNeed = null) {
  let need = {};
  try {
    need = typeof blueprintNeed === 'function' ? blueprintNeed(blueprint) ?? {}
      : (blueprint?.cells ?? []).reduce((o, c) => ((o[c[3]] = (o[c[3]] ?? 0) + 1), o), {});
  } catch { need = {}; }
  const items = inventory?.items ?? {};
  return Object.entries(need).map(([id, n]) => {
    const have = Number.isFinite(items[id]) ? items[id] : 0;
    return { id, need: n, have, missing: Math.max(0, n - have) };
  });
}

/** Liste der Blaupausen für Tagebuch und HUD, älteste zuerst: [{ id, name, size, blocks, need, ready, by, tick }]. */
export function blueprintRows(blueprints, inventory, blueprintNeed = null) {
  return Object.values(blueprints ?? {}).filter((b) => b && typeof b.id === 'string')
    .sort((a, b) => (a.tick ?? 0) - (b.tick ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((b) => {
      const need = needRows(b, inventory, blueprintNeed);
      return { id: b.id, name: String(b.name ?? b.id), size: Array.isArray(b.size) ? [...b.size] : null, blocks: Array.isArray(b.cells) ? b.cells.length : 0,
        need, ready: need.every((r) => r.missing === 0), by: b.by ?? null, tick: b.tick ?? null };
    });
}

/** Größe als Text: „5 × 4 × 6“ (Breite × Höhe × Tiefe). */
export const sizeText = (size) => (Array.isArray(size) && size.length === 3 ? size.join(' × ') : '');
/** Umformung als Text: „90° gedreht · an X gespiegelt“, ohne Umformung ''. */
export function turnText(turn = 0, mirror = null) {
  return [turn ? `${turn * 90}° gedreht` : '', MIRROR_NAME[mirror] ?? ''].filter(Boolean).join(' · ');
}

/**
 * Anzeige der Gabe Freies Formen am HUD (hud.setGift): rein aus Hand, Blaupausen und Bestand.
 *   Kopieren → { mode: 'copy', corners: 0–2, size (Quader zur zweiten oder anvisierten Ecke) | null, problem: Grund aus copyCheck | null, text }
 *   Setzen   → { mode: 'place', id, name, size (nach Umformung), turn, mirror, blocks, missing: [{ id, n }], ready, text }
 * helpers = { blueprintCells, blueprintNeed } aus sim/building.js (Parameter, damit Prüfungen Ersatz hereinreichen).
 */
export function freeformView({ hand, blueprints, inventory, aim = null, helpers = {} } = {}) {
  const now = freeformHand(hand);
  if (now.mode === 'place' && blueprints?.[now.id]) {
    const bp = blueprints[now.id];
    const shape = blueprintShape(bp, now, helpers.blueprintCells);
    const size = shape?.size ?? (Array.isArray(bp.size) ? (now.turn % 2 ? [bp.size[2], bp.size[1], bp.size[0]] : [...bp.size]) : null);
    const need = needRows(bp, inventory, helpers.blueprintNeed);
    const missing = need.filter((r) => r.missing > 0).map(({ id, missing: n }) => ({ id, n }));
    const name = String(bp.name ?? bp.id);
    return { mode: 'place', id: now.id, name, size, turn: now.turn, mirror: now.mirror, blocks: Array.isArray(bp.cells) ? bp.cells.length : 0,
      missing, ready: !missing.length, text: [name, sizeText(size), turnText(now.turn, now.mirror)].filter(Boolean).join(' · ') };
  }
  const corners = now.mode === 'copy' ? now.corners : [];
  const end = corners.length === 2 ? corners[1] : corners.length === 1 ? cellOf(aim?.hit) : null;
  const size = end ? selectionBox(corners[0], end).size : null;
  const check = corners.length === 2 ? copyCheck({ hand: now, blueprints }) : null;
  const problem = check && !check.ok ? check.reason : size && size.some((n) => n > FREEFORM_LIMITS.edge) ? 'edge'
    : Object.keys(blueprints ?? {}).length >= FREEFORM_LIMITS.blueprints ? 'full' : null;
  const text = corners.length === 0 ? 'Kopieren · erste Ecke setzen'
    : corners.length === 1 ? `Kopieren · zweite Ecke setzen${size ? ` · ${sizeText(size)}` : ''}`
      : `Kopieren · ${sizeText(size)} · Namen im Tagebuch vergeben`;
  return { mode: 'copy', corners: corners.length, size, problem, text };
}

// ---------- Tastenführung offener Flächen ----------
/** Ist das Fenster von el das vordere? Sonst schreibt gerade jemand in einer anderen App, und der Fokus bleibt dort. */
export const inFront = (el) => { const win = el.closest('.win'); return !win || win.classList.contains('is-focused'); };
const panels = [];
const editable = (t) => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
function panelKey(e) {
  const top = panels.at(-1);
  if (!top || e.metaKey || e.ctrlKey || e.altKey || !top.el.isConnected) return;
  const win = top.el.closest('.win');
  if (win && !win.classList.contains('is-focused')) return;
  if (editable(e.target) && !top.el.contains(e.target)) return;
  if (top.onKey(e)) e.preventDefault();
  e.stopPropagation();          // die Taste gehört der Fläche: input.js bewegt die Figur nicht und meldet kein 'menu'
}
export function panelKeys(el, onKey, { top = false } = {}) {
  const entry = { el, onKey, top };
  if (!panels.length) window.addEventListener('keydown', panelKey, true);
  const over = top ? -1 : panels.findIndex((p) => p.top);
  panels.splice(over < 0 ? panels.length : over, 0, entry);
  return function release() {
    const i = panels.indexOf(entry);
    if (i < 0) return;
    panels.splice(i, 1);
    if (!panels.length) window.removeEventListener('keydown', panelKey, true);
  };
}
/** Gehören die Tasten gerade dieser Fläche? Falsch, solange eine andere darüber offen ist. */
export const keysAt = (el) => panels.at(-1)?.el === el;
/** Pfeiltasten: Fokus zum nächsten Bedienelement in dieser Richtung (nach Lage auf dem Bildschirm). */
export function arrowFocus(box, key) {
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!dir) return false;
  const all = [...box.querySelectorAll('button:not(:disabled)')];
  const cur = document.activeElement && box.contains(document.activeElement) ? document.activeElement : null;
  if (!cur) { all[0]?.focus(); return true; }
  const c = cur.getBoundingClientRect();
  const [cx, cy] = [c.left + c.width / 2, c.top + c.height / 2];
  let best = null;
  let bestScore = Infinity;
  for (const b of all) {
    if (b === cur) continue;
    const r = b.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 2) continue;
    const score = along + 2.5 * Math.abs(dx * dir[1] + dy * dir[0]);
    if (score < bestScore) { bestScore = score; best = b; }
  }
  best?.focus();
  return true;
}
/** Tab und Umschalt+Tab wandern im Kreis durch die bedienbaren Elemente der Fläche, der Fokus verlässt sie nicht. → true */
export function trapTab(box, e) {
  const all = [...box.querySelectorAll('button, input, select, summary')].filter((n) => !n.disabled && n.tabIndex >= 0 && n.getClientRects().length);
  const i = all.indexOf(document.activeElement);
  all[i < 0 ? (e.shiftKey ? all.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  return true;
}

/** Feld „Suchen“ über einer langen Liste (Inventar, Herstellen). onFind(text) bei jedem Buchstaben. Nie von selbst fokussieren. */
export const searchField = (value, onFind) => runs(h('input.glim-find', { type: 'search', value, placeholder: 'Suchen', 'aria-label': 'Suchen', autocomplete: 'off',
  spellcheck: false, enterkeyhint: 'search', dataset: { key: 'search', field: 'search' } }), { input: (e) => onFind(e.currentTarget.value.trim()) });

const OUT = '0 0 0 1px rgba(0, 0, 0, .55)';
style('glimmer-hud', `
.glim-hud { position: absolute; inset: 0; z-index: 5; pointer-events: none; container-type: size; color: #fff;
  font: 500 13px/1.25 system-ui, -apple-system, sans-serif; --slot: clamp(34px, min(7.2cqw, 9.5cqh), 52px); }
.glim-hud-cross { position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; opacity: .78; }
.glim-hud-cross::before, .glim-hud-cross::after { content: ''; position: absolute; left: 50%; top: 50%; background: #fff; box-shadow: ${OUT}, 0 0 4px rgba(0, 0, 0, .5); border-radius: 1px; }
.glim-hud-cross::before { width: 18px; height: 2px; margin: -1px 0 0 -9px; }
.glim-hud-cross::after { width: 2px; height: 18px; margin: -9px 0 0 -1px; }
.glim-hud-cross i { position: absolute; inset: -8px; border-radius: 6px; opacity: 0; transition: opacity .12s; }
.glim-hud-cross i::before { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 2px solid var(--glim-aim, #fff);
  box-shadow: ${OUT}, inset ${OUT}; -webkit-mask: conic-gradient(#000 0 0) top left / 9px 9px no-repeat, conic-gradient(#000 0 0) top right / 9px 9px no-repeat,
    conic-gradient(#000 0 0) bottom left / 9px 9px no-repeat, conic-gradient(#000 0 0) bottom right / 9px 9px no-repeat;
  mask: conic-gradient(#000 0 0) top left / 9px 9px no-repeat, conic-gradient(#000 0 0) top right / 9px 9px no-repeat,
    conic-gradient(#000 0 0) bottom left / 9px 9px no-repeat, conic-gradient(#000 0 0) bottom right / 9px 9px no-repeat; }
.glim-hud-cross[data-mode="break"] { opacity: 1; --glim-aim: #ffb48a; }
.glim-hud-cross[data-mode="place"] { opacity: 1; --glim-aim: #a6ec9a; }
.glim-hud-cross[data-mode="break"] i, .glim-hud-cross[data-mode="place"] i { opacity: 1; }
.glim-hud-cross b { position: absolute; inset: -15px; border-radius: 50%; border: 2.5px solid transparent; border-top-color: #ffe2a6; border-right-color: #ffe2a6;
  box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35); opacity: 0; transition: opacity .15s; }
.glim-hud.is-pending .glim-hud-cross b { opacity: 1; animation: glim-hud-spin .8s linear infinite; }
@keyframes glim-hud-spin { to { transform: rotate(360deg); } }
.glim-hud-aim { position: absolute; left: 50%; top: calc(50% + 26px); transform: translateX(-50%); white-space: nowrap; padding: 2px 9px; border-radius: 9px;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-size: 12px; opacity: 0; transition: opacity .15s; }
.glim-hud-aim.is-on { opacity: 1; }
.glim-hud-aim em { font-style: normal; color: #ffe2a6; }
.glim-hud-teach { position: absolute; left: 50%; top: 14px; width: max-content; max-width: min(420px, calc(100cqw - 2 * 412px)); box-sizing: border-box;
  transform: translateX(-50%); display: flex; align-items: center; gap: 12px; padding: 6px 6px 6px 14px; border-radius: 12px; border: 2px solid #f3c76b;
  background: rgba(10, 16, 26, .86); box-shadow: 0 4px 18px rgba(0, 0, 0, .4); }
.glim-hud-teach[hidden] { display: none; }
.glim-hud-teach p { flex: 1; min-width: 0; margin: 0; font-size: 14px; line-height: 1.35; }
.glim-hud-teach b { color: #ffe2a6; font-weight: 700; }
.glim .glim-hud-teach[data-done="true"] { box-shadow: inset 0 0 0 2px #a6ec9a; }
.glim-hud-teach button { flex: none; pointer-events: auto; min-height: 44px; padding: 0 10px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .12); color: inherit;
  font: 600 12.5px/1.2 system-ui, -apple-system, sans-serif; cursor: pointer; touch-action: manipulation; }
.glim-hud-teach button:hover { background: rgba(255, 255, 255, .22); }
.glim-hud-status { position: absolute; left: 50%; top: calc(14px + var(--teach, 0px)); max-width: min(92%, 440px); transform: translate(-50%, -6px); padding: 7px 14px; border-radius: 12px;
  background: rgba(10, 16, 26, .72); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 18px rgba(0, 0, 0, .35); text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .7); opacity: 0; transition: opacity .2s, transform .2s; -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-hud-status.is-on { opacity: 1; transform: translate(-50%, 0); }
.glim-hud-bar { position: absolute; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 4px; padding: 5px; border-radius: 14px;
  background: rgba(10, 16, 26, .5); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .2), 0 4px 16px rgba(0, 0, 0, .3); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-hud-slot { position: relative; width: var(--slot); height: var(--slot); padding: 0; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .07);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .16); color: inherit; font: inherit; pointer-events: none; touch-action: manipulation; transition: transform .12s, box-shadow .12s; }
.glim-hud.can-pick .glim-hud-slot { pointer-events: auto; cursor: pointer; }
.glim-hud-slot.is-active { transform: translateY(-3px); background: rgba(255, 255, 255, .2); box-shadow: inset 0 0 0 2px #fff, 0 0 0 1.5px rgba(0, 0, 0, .6), 0 0 14px rgba(255, 226, 166, .55); }
.glim-hud-swatch { position: absolute; inset: 22%; border-radius: 4px; background: var(--c); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: linear-gradient(160deg, rgba(255, 255, 255, .32), transparent 46%, rgba(0, 0, 0, .28)); }
.glim-hud-swatch.is-item, .glim-inv-sw.is-item, .glim-sum-sw:not(.is-block) { background: none; box-shadow: none; }
.glim-hud-swatch.is-item { inset: 14%; }
.glim-hud-slot.is-empty .glim-hud-swatch { opacity: .32; }
.glim-hud-count { position: absolute; right: 3px; bottom: 1px; font-size: 11px; font-weight: 700; text-shadow: 0 0 2px #000, 0 1px 2px #000; }
.glim-hud-fill { position: absolute; left: 4px; right: 4px; bottom: 4px; height: 5px; overflow: hidden; background: rgba(6, 14, 24, .75); box-shadow: 0 0 0 1px rgba(0, 0, 0, .55); }
.glim-hud-fill i { display: block; height: 100%; background: #6cc3ff; transition: width .2s; }
.glim-hud-slot.is-dry::after { content: ''; position: absolute; inset: 1px; border: 2px dashed #a8d8f5; pointer-events: none; }
.glim-hud-slot.is-dry.is-active::after { inset: 5px; }
.glim-hud-key { position: absolute; left: 4px; top: 2px; font-size: 11px; line-height: 1; opacity: .7; text-shadow: 0 0 2px #000; }
.glim-hud-name { position: absolute; left: 50%; bottom: calc(var(--slot) + 26px); transform: translateX(-50%); padding: 2px 10px; border-radius: 9px; white-space: nowrap;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-weight: 600; opacity: 0; transition: opacity .3s; }
.glim-hud-name.is-on { opacity: 1; transition: opacity .1s; }
@media (hover: none), (pointer: coarse) { .glim-hud-key { display: none; } }
@media (prefers-reduced-motion: reduce) { .glim-hud.is-pending .glim-hud-cross b, .glim-hud-save[data-state="saving"] i { animation: none; } }
.glim-hud.is-suggest .glim-hud-cross[data-mode="break"], .glim-hud.is-suggest .glim-hud-cross[data-mode="place"] { --glim-aim: #9fd4ff; }
.glim-hud.is-suggest .glim-hud-aim { box-shadow: inset 0 0 0 1.5px #9fd4ff; }
.glim-hud.is-suggest .glim-hud-aim em { color: #cfe9ff; }
.glim-hud-info { position: absolute; left: calc(12px + env(safe-area-inset-left, 0px)); top: calc(12px + env(safe-area-inset-top, 0px));
  display: flex; flex-direction: column; align-items: flex-start; gap: 6px; max-width: calc(50% - 40px); }
.glim .glim-hud-journal { pointer-events: auto; min-height: 44px; padding: 5px 13px; border: 2px solid #262c25;
  border-radius: 0; color: var(--cream, #fff3d8); background: #49564a; box-shadow: inset 2px 2px #74816d, inset -2px -2px #324035;
  font: 700 13px/1.1 system-ui, sans-serif; cursor: pointer; touch-action: manipulation; }
.glim-hud-journal[data-dot="true"]::after { content: ''; display: inline-block; width: 10px; height: 10px; margin-left: 8px; border-radius: 50%; vertical-align: 1px;
  background: #ffcf5a; box-shadow: 0 0 0 2px #262c25, 0 0 8px #ffcf5a; }
.glim-hud-journal kbd { margin-left: 7px; color: #ffe3af; }
@media (hover: none), (pointer: coarse) { .glim-hud-journal kbd { display: none; } }
.glim-input:has(> .glim-touch) .glim-hud-journal kbd { display: none; }
.glim-hud-pill { display: flex; align-items: center; gap: 8px; padding: 5px 12px 5px 10px; border-radius: 13px; background: rgba(10, 16, 26, .66);
  box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 14px rgba(0, 0, 0, .3); text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); white-space: nowrap; }
.glim-hud-pill[hidden] { display: none; }
.glim-hud-pill i { flex: none; position: relative; width: 12px; height: 12px; border-radius: 50%; }
.glim-hud-clock b { font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
.glim-hud-clock span { font-size: 12px; color: rgba(255, 255, 255, .78); }
.glim-hud-clock i { background: #ffd36b; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35), 0 0 9px rgba(255, 211, 107, .85); }
.glim-hud-clock[data-late="true"] { background: rgba(112, 26, 18, .86); box-shadow: 0 0 0 1.5px #ff8a7a; }
.glim-hud-clock[data-late="true"] b { color: #ffd6cf; }
.glim-hud-clock[data-night="true"] i { background: transparent; box-shadow: inset -4px -1px 0 0 #e2e8ff; transform: rotate(-20deg); }
.glim-hud-compass { gap: 5px; padding: 5px 10px 5px 8px; }
.glim-hud-compass b { min-width: 2ch; font-size: 13px; font-weight: 700; }
.glim-hud-compass svg { flex: none; width: 13px; height: 17px; overflow: visible; }
.glim-hud-mode { flex-direction: column; align-items: flex-start; gap: 1px; padding: 6px 13px; border: 2px dashed #9fd4ff; background: rgba(16, 38, 66, .78); }
.glim-hud-mode b { font-size: 13.5px; color: #dff0ff; }
.glim-hud-mode span { font-size: 11.5px; color: rgba(223, 240, 255, .82); }
.glim-hud-save { font-size: 12px; }
.glim-hud-save[data-state="saving"] i { border: 2px solid rgba(255, 226, 166, .35); border-top-color: #ffe2a6; animation: glim-hud-spin .8s linear infinite; box-sizing: border-box; }
.glim-hud-save[data-state="local"] i, .glim-hud-save[data-state="both"] i { background: #a6ec9a; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-save[data-state="both"] i::after { content: ''; position: absolute; left: 7px; top: 0; width: 12px; height: 12px; border-radius: 50%; background: #a6ec9a;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-save[data-state="both"] i { margin-right: 7px; }
.glim-hud-save[data-state="error"], .glim-hud-save[data-state="none"] { background: rgba(120, 30, 20, .78); }
.glim-hud-save[data-state="error"] i, .glim-hud-save[data-state="none"] i { background: #ff8a7a; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-step { box-sizing: border-box; width: min(320px, calc(50cqw - 40px)); display: flex; flex-direction: column; gap: 3px; padding: 8px 12px 10px;
  border-radius: 14px; border-left: 3px solid #f3c76b; background: rgba(10, 16, 26, .74); white-space: normal; overflow-wrap: break-word;
  box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 16px rgba(0, 0, 0, .35); text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); transition: opacity .6s, transform .6s; }
.glim-hud-step[hidden] { display: none; }
.glim-hud-step header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 10px; }
.glim-hud-step-count { font-size: 11.5px; font-weight: 650; letter-spacing: .03em; color: #ffe2a6; }
.glim-hud-step-title { font-size: 15px; font-weight: 700; line-height: 1.25; }
.glim-hud-step-text { margin: 0; font-size: 13px; line-height: 1.32; color: rgba(255, 255, 255, .9); }
/* Handy quer im Fenster: Der Satz steht auch im Tagebuch, hier zählt, wohin es geht und wer fehlt */
@container (min-width: 600px) and (max-height: 300px) { .glim-hud-step-text { display: none; } }
.glim-hud-step-live { display: flex; flex-direction: column; gap: 3px; }
.glim-hud-step-way { margin: 2px 0 0; font-size: 12.5px; font-weight: 650; line-height: 1.32; color: #ffe2a6; font-variant-numeric: tabular-nums; }
.glim-hud-step-way[hidden] { display: none; }
.glim-hud-step-ready { margin: 2px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; font-size: 12.5px; font-weight: 650; line-height: 1.32; color: #c8f5bf; }
.glim-hud-step-ready[hidden], .glim-hud-step:has(.glim-hud-step-way:not([hidden])) .glim-hud-step-ready[data-ready="none"] { display: none; }
.glim-hud-step-ready[data-ready="other"], .glim-hud-step-ready[data-ready="stuck"] { color: #ffd298; }
.glim-hud-info > .glim-hud-step { order: 1; }
.glim-hud-invite { order: 2; box-sizing: border-box; width: fit-content; max-width: min(320px, calc(50cqw - 40px)); margin: 0; padding: 8px 12px; border: 2px solid #f3a9c0;
  background: rgba(34, 52, 45, .93); font-size: 13.5px; font-weight: 600; line-height: 1.35; text-shadow: 0 1px 2px rgba(0, 0, 0, .7); overflow-wrap: break-word; }
.glim-hud-invite[hidden], .glim-hud-guide[hidden] { display: none; }
.glim-hud-invite b { color: #ffe2a6; font-weight: 700; }
/* Mit der Zeile einer Gabe darüber macht der Schritt der Meldung Platz, sonst läge sie auf „Geste“ */
.glim-hud-info:has(> .glim-hud-form:not([hidden])):has(> .glim-hud-invite:not([hidden])) .glim-hud-step-text { display: none; }
.glim-hud-guide { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform: rotate(var(--turn, 0deg)); }
.glim-hud-guide i { position: absolute; left: -13px; top: calc(-1 * min(30cqw, 30cqh)); width: 26px; height: 22px; background: #ff9fbd; clip-path: polygon(50% 0, 100% 100%, 50% 74%, 0 100%); }
.glim-hud-guide::before { content: ''; position: absolute; left: -17px; top: calc(-1 * min(30cqw, 30cqh) - 5px); width: 34px; height: 30px; background: rgba(12, 18, 16, .8);
  clip-path: polygon(50% 0, 100% 100%, 50% 78%, 0 100%); }
.glim-hud-step-do { display: flex; flex-wrap: wrap; gap: 4px; }
.glim-hud-step-ctl { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px 2px 3px; border-radius: 9px; font-size: 12px; font-weight: 650;
  background: rgba(255, 255, 255, .1); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .24); white-space: nowrap; }
.glim-hud-step-ctl kbd { min-width: 18px; padding: 0 4px; border-radius: 5px; box-sizing: border-box; text-align: center; font: 700 11.5px/18px system-ui, sans-serif;
  color: #1b2a36; background: #f6f1e4; box-shadow: 0 1.5px 0 rgba(0, 0, 0, .55); text-shadow: none; }
.glim-hud-step-ctl i { display: none; width: 14px; height: 14px; margin: 2px 0 2px 2px; border-radius: 50%; border: 2px solid var(--ring, #fff);
  background: rgba(14, 22, 34, .5); box-sizing: border-box; }
.glim-hud-step-ctl[data-act="thread"] { --ring: #ffcf5a; }
.glim-hud-step-ctl[data-act="use"] { --ring: #e6c2ff; }
@media (hover: none), (pointer: coarse) { .glim-hud-step-ctl kbd { display: none; } .glim-hud-step-ctl i { display: block; } }
.glim-input:has(> .glim-touch) .glim-hud-step-ctl kbd { display: none; }
.glim-input:has(> .glim-touch) .glim-hud-step-ctl i { display: block; }
.glim-hud-step[data-fresh] { animation: glim-hud-fresh 2.2s ease-out; }
@keyframes glim-hud-fresh { 0% { transform: translateX(-10px); box-shadow: 0 0 0 2px #ffe2a6, 0 0 26px rgba(255, 214, 110, .9); background: rgba(70, 52, 18, .9); }
  60% { transform: none; box-shadow: 0 0 0 2px rgba(255, 226, 166, .8), 0 0 20px rgba(255, 214, 110, .6); } }
.glim-hud-step[data-final="true"] { border-left-color: #a6ec9a; }
.glim-hud-step[data-final="true"] .glim-hud-step-count { color: #c8f5bf; }
.glim-hud-step[data-gone] { opacity: 0; transform: translateY(-6px); }
@media (prefers-reduced-motion: reduce) { .glim-hud-step[data-fresh] { animation: none; box-shadow: 0 0 0 2px #ffe2a6; } .glim-hud-step { transition: none; } }

/* ---------- Hof (11.8): Datum, Energie, Münzen, Hinweis, Ruhe, Morgen ---------- */
.glim-hud-row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 6px; max-width: 100%; }
.glim-hud-row:not(:has(> :not([hidden]))) { display: none; }
.glim-hud-ico { flex: none; width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
  filter: drop-shadow(0 1px 1px rgba(0, 0, 0, .65)); }
.glim-hud.has-date .glim-hud-clock span { display: none; }
.glim-hud-date { gap: 7px; border-left: 3px solid var(--season, #fff); padding-left: 9px; }
.glim-hud-date b { font-size: 13px; font-weight: 650; }
.glim-hud-date span { font-size: 12px; color: rgba(255, 255, 255, .8); }
.glim-hud-date .glim-hud-ico { color: var(--wx, #fff); }
.glim-hud-date[data-season="spring"] { --season: #a6ec9a; } .glim-hud-date[data-season="summer"] { --season: #ffd36b; }
.glim-hud-date[data-season="autumn"] { --season: #ffb27a; } .glim-hud-date[data-season="winter"] { --season: #bfe3ff; }
.glim-hud-date[data-weather="sun"] { --wx: #ffd36b; } .glim-hud-date[data-weather="rain"] { --wx: #9fd4ff; } .glim-hud-date[data-weather="storm"] { --wx: #d9c6ff; }
.glim-hud-date[data-weather="snow"] { --wx: #eef6ff; } .glim-hud-date[data-weather="fog"] { --wx: #cfd8dc; }
.glim-hud-energy { gap: 7px; }
.glim-hud-energy .glim-hud-ico { color: #ffe08a; fill: currentColor; stroke: none; }
.glim-hud-meter { position: relative; flex: none; width: 64px; height: 8px; border-radius: 4px; overflow: hidden; background: rgba(255, 255, 255, .16);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-meter > span { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--e, 1) * 100%); border-radius: inherit;
  background: linear-gradient(90deg, #7fd06e, #c8f08a); transition: width .4s; }
.glim-hud-energy b, .glim-hud-coins b { font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
.glim-hud-energy[data-low="true"] { background: rgba(112, 26, 18, .86); box-shadow: 0 0 0 1.5px #ff8a7a, 0 0 14px rgba(255, 110, 90, .6); animation: glim-hud-low 1.6s ease-in-out infinite; }
.glim-hud-energy[data-low="true"] .glim-hud-meter > span, .glim-sum-energy[data-low="true"] .glim-hud-meter > span { background: #ff7a66; }
.glim-hud-energy[data-low="true"] b { color: #ffd6cf; }
@keyframes glim-hud-low { 50% { box-shadow: 0 0 0 1.5px #ff8a7a, 0 0 3px rgba(255, 110, 90, .25); } }
.glim-hud-coin { flex: none; width: 15px; height: 15px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, .5), inset 0 0 0 1.5px rgba(150, 100, 20, .7);
  background: radial-gradient(circle at 36% 30%, #fff4c8 0 16%, #f6cf72 17% 58%, #c8923a 59%); }
.glim-hud-wait .glim-hud-ico { color: #f4ecc8; }
/* --hint-side, --hint-down, --hint-room: Am Tablet weicht er den Touch-Flächen aus (dodgeFaces) */
.glim-hud-fight { position: absolute; left: 50%; top: 24%; margin: 0; transform: translateX(-50%); width: max-content; max-width: min(340px, calc(100cqw - 32px)); box-sizing: border-box; padding: 7px 14px;
  background: rgba(14, 22, 34, .82); border: 2px solid #f3a9c0; color: #fff; font-size: 16px; font-weight: 700; line-height: 1.25; text-align: center; }
.glim-hud-fight[hidden] { display: none; }
/* Schmale Fläche: links steht der Schritt, die Zeile daneben. Am Handy über dem Fadenkreuz, quer zwischen Münzen und „Kamera“. Meldungen rücken unter sie, Lernhinweise warten */
@container (max-width: 1099px) {
  .glim-hud-fight { left: auto; right: calc(12px + env(safe-area-inset-right, 0px)); top: calc(12px + env(safe-area-inset-top, 0px)); max-width: calc(50cqw - 20px); transform: none; }
  .glim-input:has(> .glim-touch) .glim-hud-fight { top: calc(66px + env(safe-area-inset-top, 0px)); }
  .glim-hud:has(> .glim-hud-fight:not([hidden])) > .glim-hud-status { margin-top: 48px; }
  .glim-hud:has(> .glim-hud-fight:not([hidden])) > .glim-hud-teach { visibility: hidden; }
}
@container (min-width: 600px) and (max-width: 1099px) and (max-height: 480px) {
  .glim-input:has(> .glim-touch) .glim-hud-fight { top: calc(40px + env(safe-area-inset-top, 0px)); left: calc(346px + env(safe-area-inset-left, 0px)); right: auto; max-width: calc(100cqw - 580px); padding: 4px 8px; font-size: 13.5px; }
}
@container (max-width: 599px) {
  .glim-hud-fight, .glim-input:has(> .glim-touch) .glim-hud-fight { top: calc(164px + env(safe-area-inset-top, 0px)); max-width: calc(50cqw - 26px); padding: 6px 10px; font-size: 15px; }
  .glim-hud:has(> .glim-hud-fight:not([hidden])) > .glim-hud-status { margin-top: 0; }
}
.glim-hud-hint { position: absolute; left: 50%; top: calc(50% + 26px + var(--hint-down, 0px)); transform: translateX(calc(-50% - var(--hint-side, 0px))); display: flex; align-items: center; gap: 7px;
  max-width: min(86cqw, 380px, var(--hint-room, 380px)); box-sizing: border-box; padding: 3px 12px 3px 4px; border-radius: 12px; background: rgba(10, 16, 26, .7);
  box-shadow: 0 0 0 .5px rgba(255, 255, 255, .24), 0 3px 12px rgba(0, 0, 0, .3); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-size: 13px; }
.glim-hud-hint[hidden] { display: none; }
.glim-hud-hint b { font-weight: 650; overflow-wrap: anywhere; }
.glim-hud-hint small { display: block; font-size: 12px; color: #ffe2a6; }
.glim-hud-hint small[hidden] { display: none; }
.glim-hud-hint kbd { flex: none; min-width: 22px; padding: 0 6px; border-radius: 6px; box-sizing: border-box; text-align: center; font: 700 12px/21px system-ui, sans-serif;
  color: #1b2a36; background: #f6f1e4; box-shadow: 0 1.5px 0 rgba(0, 0, 0, .55); text-shadow: none; white-space: nowrap; }
.glim-hud-hint-ctl { flex: none; display: none; align-items: center; gap: 5px; padding: 2px 8px 2px 3px; border-radius: 9px; font-size: 12px; font-weight: 650;
  background: rgba(255, 255, 255, .1); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .24); white-space: nowrap; }
.glim-hud-hint-ctl i { width: 15px; height: 15px; border-radius: 50%; border: 2px solid var(--ring, #fff); background: rgba(14, 22, 34, .5); box-sizing: border-box; }
.glim-hud-hint[data-control="use"] { --ring: #e6c2ff; } .glim-hud-hint[data-control="break"] { --ring: #ffb48a; } .glim-hud-hint[data-control="place"] { --ring: #a6ec9a; }
@media (hover: none), (pointer: coarse) { .glim-hud-hint kbd { display: none; } .glim-hud-hint-ctl { display: inline-flex; } }
.glim-input:has(> .glim-touch) .glim-hud-hint kbd { display: none; }
.glim-input:has(> .glim-touch) .glim-hud-hint-ctl { display: inline-flex; }
.glim-hud-hint .glim-hud-hint-ctl[hidden], .glim-hud-hint kbd[hidden] { display: none; }
/* Schmale Fläche: die Meldung weicht Uhr, Datum und Energie aus. Bis 1199 px rechts oben (sonst läge ein langer Satz auf dem Datum, B26) (bei Touch unter dem Menü), bis 599 px
   in der rechten Hälfte über dem Fadenkreuz, wo zwischen Anzeigen oben und Touch-Flächen unten Platz ist. */
@container (max-width: 1099px) {
  .glim-hud-teach { left: auto; right: calc(12px + env(safe-area-inset-right, 0px)); max-width: min(420px, calc(50cqw - 20px)); transform: none; }
  .glim-input:has(> .glim-touch) .glim-hud-teach { top: calc(66px + env(safe-area-inset-top, 0px)); }
}
@container (max-width: 1199px) {
  .glim-hud-status { left: auto; right: calc(12px + env(safe-area-inset-right, 0px)); max-width: calc(50cqw - 20px); transform: translateY(-6px); text-align: right; }
  .glim-hud-status.is-on { transform: none; }
  .glim-input:has(> .glim-touch) .glim-hud-status { top: calc(66px + var(--teach, 0px) + env(safe-area-inset-top, 0px)); }
}
/* Handy quer: Der Hinweis passt zwischen Datum und Menü und lässt die Touch-Flächen darunter frei */
@container (min-width: 600px) and (max-width: 1099px) and (max-height: 480px) {
  .glim-input:has(> .glim-touch) .glim-hud-teach { top: calc(8px + env(safe-area-inset-top, 0px)); right: calc(66px + env(safe-area-inset-right, 0px)); max-width: min(420px, calc(100cqw - 404px)); padding: 3px 5px 3px 10px; }
  .glim-hud-teach p { font-size: 13px; line-height: 1.25; }
}
@container (max-width: 599px) {
  .glim-hud-status, .glim-input:has(> .glim-touch) .glim-hud-status { top: auto; bottom: calc(50% + 34px + var(--hint, 0px) + var(--teach, 0px)); max-width: calc(50cqw - 26px); }
  .glim-hud-teach, .glim-input:has(> .glim-touch) .glim-hud-teach { top: auto; bottom: calc(50% + 34px + var(--hint, 0px)); max-width: calc(50cqw - 26px); flex-direction: column; align-items: stretch; gap: 6px; padding: 8px 10px; }
  .glim .glim-hud-teach button { width: 100%; }
  .glim-hud-info { max-width: calc(100cqw - 82px); }
  .glim-hud-info:has(> .glim-hud-invite:not([hidden])) > .glim-hud-step { display: none; }        /* die Meldung steht so lange an seiner Stelle */
  /* links endet der Kasten mit dem Schritt, unter dem Fadenkreuz beginnen „Faden“ und „Vorschlag“: Der Hinweis steht darüber, Meldungen über ihm.
     Passt der Satz nicht neben die Taste, steht er darunter, statt mitten im Wort zu brechen */
  .glim-hud-hint { left: calc(50% - 18px); top: auto; bottom: calc(50% + 18px); transform: none; max-width: calc(50cqw + 4px); flex-wrap: wrap; row-gap: 2px; }
  .glim-hud:has(> .glim-hud-hint:not([hidden])) { --hint: var(--hint-height, 34px); }
  .glim-hud.is-resting .glim-hud-status { visibility: hidden; }        /* dort steht die Karte „Gute Nacht“ */
}
.glim-hud.is-resting .glim-hud-cross, .glim-hud.is-resting .glim-hud-aim, .glim-hud.is-resting .glim-hud-hint, .glim-hud.is-resting .glim-hud-step,
  .glim-hud.is-resting .glim-hud-name { visibility: hidden; }
.glim-rest { position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(120% 90% at 50% 42%, rgba(10, 16, 40, .5), rgba(3, 6, 18, .86)); animation: glim-hud-fade .7s ease-out; }
.glim-rest[hidden] { display: none; }
@keyframes glim-hud-fade { from { opacity: 0; } }
/* Karte bei 40 % der Höhe: zwischen den Anzeigen oben links und den Touch-Flächen unten */
.glim-rest-card { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; gap: 10px;
  width: min(340px, calc(100% - 32px)); box-sizing: border-box; padding: 16px 20px 18px;
  border-radius: 22px; text-align: center; background: linear-gradient(180deg, rgba(26, 32, 66, .92), rgba(20, 42, 58, .92));
  box-shadow: 0 0 0 .5px rgba(200, 210, 255, .3), 0 18px 50px rgba(0, 0, 0, .5); }
.glim-rest-card .glim-hud-ico { width: 40px; height: 40px; color: #f4ecc8; fill: rgba(244, 236, 200, .18); filter: drop-shadow(0 0 10px rgba(244, 236, 200, .55)); }
.glim-rest-card h2 { margin: 0; font-size: 24px; font-weight: 700; color: #f6f1e4; }
.glim-rest-card p { margin: 0; font-size: 13.5px; line-height: 1.4; color: rgba(246, 241, 228, .86); }
.glim-rest-who { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.glim-rest-who span { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px 5px 9px; border-radius: 12px; font-size: 13px; font-weight: 600;
  background: rgba(255, 255, 255, .08); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .16); }
.glim-rest-who i { width: 10px; height: 10px; border-radius: 50%; background: #6f7c94; box-shadow: 0 0 0 1px rgba(0, 0, 0, .4); }
.glim-rest-who [data-in="true"] i { background: #a6ec9a; box-shadow: 0 0 0 1px rgba(0, 0, 0, .4), 0 0 8px rgba(166, 236, 154, .8); }
@container (max-height: 560px) { .glim-rest-card { top: 50%; gap: 6px; padding: 10px 16px 12px; } .glim-rest-card .glim-hud-ico { display: none; } .glim-rest-card h2 { font-size: 20px; } }
.glim-rest-card button { pointer-events: auto; min-width: 44px; min-height: 44px; padding: 0 22px; border: 0; border-radius: 14px; background: #f3c76b; color: #1b2a36;
  font: 700 15px/1 system-ui, -apple-system, sans-serif; cursor: pointer; touch-action: manipulation; box-shadow: 0 3px 12px rgba(0, 0, 0, .3); }
.glim-rest-card button:hover { background: #ffd98a; }
.glim-rest-card button:focus-visible { outline: 2.5px solid #ffe2a6; outline-offset: 2px; }
/* 7K · Mut, Fallen, gefallene Partnerin */
.glim-hud-courage { gap: 4px; }
.glim-hud-courage small { margin-right: 3px; font-size: 12px; font-weight: 650; color: rgba(255, 255, 255, .85); }
.glim-hud-courage i { width: 9px; height: 9px; border-radius: 50%; background: rgba(255, 255, 255, .18); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-courage i[data-on="true"] { background: radial-gradient(circle at 35% 30%, #fff6d8 0 25%, #c9b6ff 26%); box-shadow: 0 0 6px rgba(201, 182, 255, .8); }
.glim-hud-courage[data-low="true"] i[data-on="true"] { background: #ffb08a; box-shadow: 0 0 6px rgba(255, 176, 138, .85); }
.glim-hud-courage[data-hit], .glim-hud-energy.is-hit { animation: glim-hud-hit 1.1s ease-out; }
@keyframes glim-hud-hit { 0% { box-shadow: 0 0 0 2px #ffd6a6, 0 0 22px rgba(255, 190, 120, .95); background: rgba(90, 50, 30, .9); } }
.glim-hud-partner .glim-hud-ico { color: #ffcf5a; fill: currentColor; stroke: none; }
.glim-hud-partner span { font-size: 12.5px; font-weight: 600; }
.glim-hud-buff { gap: 7px; }
.glim-hud-buff i { width: 10px; height: 10px; border-radius: 50%; background: #ffd36b; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35), 0 0 8px rgba(255, 211, 107, .8); }
.glim-hud-buff[data-kind="speed"] i { background: #8fe3a8; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35), 0 0 8px rgba(143, 227, 168, .8); }
.glim-hud-buff[data-kind="stamina"] i { background: #ffb08a; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35), 0 0 8px rgba(255, 176, 138, .8); }
.glim-hud-buff span { font-size: 12.5px; font-weight: 600; font-variant-numeric: tabular-nums; }
.glim-down { background: radial-gradient(120% 90% at 50% 42%, rgba(40, 24, 60, .35), rgba(14, 8, 30, .78)); }
.glim-down .glim-rest-card { background: linear-gradient(180deg, rgba(52, 36, 82, .92), rgba(30, 40, 70, .92)); }
.glim-hud.is-down .glim-hud-cross, .glim-hud.is-down .glim-hud-aim, .glim-hud.is-down .glim-hud-hint { visibility: hidden; }
.glim-sum { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; box-sizing: border-box; pointer-events: auto; cursor: pointer;
  background: rgba(6, 10, 18, .38); -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); color: #f6f1e4; animation: glim-hud-fade .5s ease-out;
  touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.glim-sum[hidden] { display: none; }
.glim-sum-card { display: flex; flex-direction: column; gap: 12px; width: min(400px, 100%); max-height: 100%; overflow: auto; box-sizing: border-box; padding: 18px 20px 16px;
  border-radius: 22px; border: .5px solid rgba(255, 232, 180, .3); box-shadow: 0 18px 60px rgba(0, 0, 0, .5); text-shadow: none; cursor: default;
  background: radial-gradient(80% 45% at 50% 0%, rgba(255, 214, 130, .3), transparent 70%), linear-gradient(180deg, rgba(30, 46, 72, .97), rgba(29, 63, 58, .97)); }
.glim-sum-head { display: flex; align-items: center; gap: 12px; }
.glim-sum-head .glim-hud-ico { width: 38px; height: 38px; color: #ffd36b; filter: drop-shadow(0 0 10px rgba(255, 211, 107, .6)); }
.glim-sum-head h2 { margin: 0; font-size: 22px; font-weight: 700; }
.glim-sum-head p { margin: 2px 0 0; font-size: 13.5px; color: rgba(246, 241, 228, .8); }
.glim-sum section { display: flex; flex-direction: column; gap: 7px; padding: 10px 12px; border-radius: 14px; background: rgba(0, 0, 0, .18); }
.glim-sum h3 { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: rgba(246, 241, 228, .68); }
.glim-sum p { margin: 0; font-size: 13.5px; line-height: 1.4; }
.glim-sum-wx { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }
.glim-sum-wx .glim-hud-ico { width: 22px; height: 22px; color: var(--wx, #fff); }
.glim-sum-wx[data-weather="sun"] { --wx: #ffd36b; } .glim-sum-wx[data-weather="rain"] { --wx: #9fd4ff; } .glim-sum-wx[data-weather="storm"] { --wx: #d9c6ff; }
.glim-sum-wx[data-weather="snow"] { --wx: #eef6ff; } .glim-sum-wx[data-weather="fog"] { --wx: #cfd8dc; }
.glim-sum-sold { display: flex; flex-wrap: wrap; gap: 6px; }
.glim-sum-sold > span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 5px; border-radius: 11px; font-size: 13px; background: rgba(255, 255, 255, .08); }
.glim-sum-sw { flex: none; width: 18px; height: 18px; border-radius: 50%; background: var(--c, transparent); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: radial-gradient(circle at 34% 30%, rgba(255, 255, 255, .5) 0 14%, transparent 15%); }
.glim-sum-sw.is-block { border-radius: 4px; }
.glim-sum-earned { display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 700; color: #ffe2a6; }
.glim-sum-energy { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 650; }
.glim-sum-energy .glim-hud-ico { color: #ffe08a; fill: currentColor; stroke: none; }
.glim-sum-energy .glim-hud-meter { width: auto; flex: 1; height: 10px; border-radius: 5px; }
.glim-sum-note { color: #ffe2a6; }
.glim-sum-piece { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.glim-sum .glim-sum-piece button { background: rgba(255, 226, 166, .18); color: #ffe2a6; }
.glim-sum .glim-sum-piece button:hover { background: rgba(255, 226, 166, .3); }
.glim-sum button { align-self: flex-end; min-width: 44px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 14px; background: #f3c76b; color: #1b2a36;
  font: 700 15px/1 system-ui, -apple-system, sans-serif; cursor: pointer; touch-action: manipulation; }
.glim-sum button:hover { background: #ffd98a; }
.glim-sum button:focus-visible { outline: 2.5px solid #ffe2a6; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .glim-hud-energy[data-low="true"] { animation: none; } .glim-rest, .glim-sum { animation: none; } .glim-hud-meter > span, .glim-hud-fill i { transition: none; } }

.glim-inv { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; padding: 16px; box-sizing: border-box;
  background: rgba(6, 10, 18, .5); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); color: #f6f1e4;
  font: 500 14px/1.35 system-ui, -apple-system, sans-serif; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.glim-inv[hidden] { display: none; }
.glim-inv-box { display: flex; flex-direction: column; gap: 12px; width: min(580px, 100%); max-height: 100%; box-sizing: border-box; overflow: auto; padding: 18px;
  border-radius: 22px; border: .5px solid rgba(255, 232, 180, .3); box-shadow: 0 18px 60px rgba(0, 0, 0, .5);
  background: radial-gradient(70% 40% at 50% 0%, rgba(255, 214, 130, .2), transparent 70%), linear-gradient(180deg, rgba(20, 35, 58, .97), rgba(29, 63, 58, .97)); }
.glim-inv-head { display: flex; align-items: center; gap: 10px; }
.glim-inv-head h2 { flex: 1; margin: 0; font-size: 22px; font-weight: 700; }
.glim-inv h3 { margin: 4px 0 0; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: rgba(246, 241, 228, .7); }
.glim-inv p { margin: 0; font-size: 13.5px; color: rgba(246, 241, 228, .78); }
.glim-inv button { min-width: 44px; min-height: 44px; border: .5px solid rgba(255, 232, 180, .32); border-radius: 14px; background: rgba(255, 244, 214, .12);
  color: inherit; font: inherit; font-weight: 600; touch-action: manipulation; transition: background .15s, transform .12s, box-shadow .15s; }
.glim-inv button:not(:disabled):hover { background: rgba(255, 244, 214, .22); }
.glim-inv button:not(:disabled):active { transform: scale(.97); }
.glim-inv button:disabled { opacity: .45; }
.glim-inv button:focus-visible { outline: 2.5px solid #ffe2a6; outline-offset: 2px; }
.glim-inv button.main { padding: 0 20px; background: #f3c76b; color: #1b2a36; border-color: #f3c76b; }
.glim-inv button.main:not(:disabled):hover { background: #ffd98a; }
.glim-inv-head button[data-act="craft"] { padding: 0 12px; font-size: 13.5px; }
.glim-inv button[data-act="close"] { width: 44px; padding: 0; font-size: 22px; line-height: 1; }
.glim-inv-items { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.glim-inv-items button { display: flex; align-items: center; gap: 10px; min-height: 58px; padding: 8px 12px 8px 9px; text-align: left; }
.glim-inv-items button small { display: block; font-size: 12px; font-weight: 500; color: rgba(246, 241, 228, .72); }
.glim-inv-items .glim-inv-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.glim-inv-empty { padding: 14px; border-radius: 14px; background: rgba(0, 0, 0, .2); text-align: center; }
.glim-inv-sw { flex: none; width: 34px; height: 34px; border-radius: 8px; background: var(--c, transparent); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: linear-gradient(160deg, rgba(255, 255, 255, .32), transparent 46%, rgba(0, 0, 0, .28)); }
.glim-inv-items .glim-inv-sw.is-item { width: 30px; height: 30px; margin: 2px; }
.glim-inv-bar button .glim-inv-sw.is-item { width: 50%; height: 50%; }
.glim-inv-bar { display: grid; grid-template-columns: repeat(9, minmax(44px, 1fr)); gap: 6px; }
.glim-inv-bar button { position: relative; aspect-ratio: 1; padding: 0; border-radius: 12px; display: grid; place-items: center; }
.glim-inv-bar button .glim-inv-sw { width: 58%; height: 58%; }
.glim-inv-bar button.is-zero .glim-inv-sw { opacity: .35; }
.glim-inv-bar button i { position: absolute; left: 5px; top: 3px; font-size: 10.5px; font-style: normal; opacity: .75; }
.glim-inv-bar button b { position: absolute; right: 5px; bottom: 2px; font-size: 11.5px; text-shadow: 0 0 2px #000, 0 1px 2px #000; }
.glim-inv button.is-sel { background: rgba(255, 226, 166, .3); box-shadow: inset 0 0 0 2.5px #ffe2a6, 0 0 14px rgba(255, 226, 166, .45); }
.glim-inv-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.glim-inv-foot button { padding: 0 16px; }
.glim-inv-box:has(> .glim-inv-scroll) { overflow: hidden; }
.glim-inv-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 12px; padding: 3px; margin: -3px; overscroll-behavior: contain; }
.glim-inv-foot { flex: none; }
.glim-inv { container-type: size; }
.glim-inv-items .glim-inv-name { overflow: visible; overflow-wrap: anywhere; }
/* schmal (Handy hoch): engere Fläche, Leiste in zwei Reihen, damit jeder Platz ≥ 44 px bleibt und nichts abgeschnitten wird */
@container (max-width: 520px) {
  .glim-inv-box { padding: 14px; }
  .glim-inv-items { gap: 6px; }
  .glim-inv-items button { gap: 8px; padding: 7px 8px 7px 7px; }
  .glim-inv-items .glim-inv-sw { width: 28px; height: 28px; }
  .glim-inv-items .glim-inv-sw.is-item { width: 24px; height: 24px; }
  .glim-inv-bar { grid-template-columns: repeat(5, minmax(44px, 1fr)); }
}
.glim-find { flex: none; width: 100%; min-height: 44px; box-sizing: border-box; margin: 0; padding: 0 14px; border: .5px solid rgba(255, 232, 180, .4); border-radius: 14px;
  background: rgba(0, 0, 0, .28); color: inherit; font: 500 16px/1.3 system-ui, -apple-system, sans-serif; -webkit-appearance: none; appearance: none;
  -webkit-user-select: text; user-select: text; touch-action: manipulation; }
.glim-find::placeholder { color: rgba(246, 241, 228, .6); }
.glim-find:focus-visible { outline: 2.5px solid #ffe2a6; outline-offset: 1px; }
.glim-inv-sub { grid-column: 1 / -1; margin: 2px 0 -3px; font-size: 12px; font-weight: 600; color: rgba(255, 226, 166, .78); }
.glim-inv-group { grid-column: 1 / -1; margin: 6px 0 -2px; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: rgba(246, 241, 228, .62); }
.glim-inv-group:first-child { margin-top: 0; }
.glim-inv .glim-inv-info.miss { color: #ffb3a6; }
.glim-inv .glim-inv-info { flex: 1 1 100%; min-height: 2.7em; align-content: center; overflow-wrap: anywhere; }
.glim-inv button.eat { margin-right: auto; background: rgba(166, 236, 154, .2); border-color: rgba(166, 236, 154, .62); }
.glim-inv button.eat:not(:disabled):hover { background: rgba(166, 236, 154, .32); }
.glim-inv button.eat small { font-size: 12.5px; font-weight: 500; color: rgba(246, 241, 228, .8); }
.glim-inv button[hidden] { display: none; }
`);


const FORM_EVENTS = { turn: () => ({ type: 'turn' }), mirror: () => ({ type: 'mirror' }), list: () => ({ type: 'journal' }),
  copy: () => ({ type: 'copy' }), drop: () => ({ type: 'drop' }) };
const FORM_ICONS = { turn: 'redo', mirror: 'mode', list: 'menu', copy: 'select', drop: 'clear' };
const FORM_LABELS = { turn: ['Drehen', 'Vorlage eine Vierteldrehung drehen'], mirror: ['Spiegeln', 'Vorlage spiegeln: aus, an X, an Z'],
  list: ['Vorlagen', 'Blaupausen im Tagebuch öffnen'], copy: ['Kopieren', 'Zwei neue Ecken zum Kopieren markieren'], drop: ['Ablegen', 'Gabe ablegen'] };

// Handy: Platz einer Meldung unter Uhr und Kompass, links neben der Menüfläche
const UP_TOP = `left: calc(12px + env(safe-area-inset-left, 0px)); right: auto; top: calc(var(--up-top, 47px) + env(safe-area-inset-top, 0px)); bottom: auto; box-sizing: border-box; width: max-content;
    max-width: calc(100cqw - 78px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)); flex-direction: row; align-items: center; gap: 8px; padding: 5px 6px 5px 10px; text-align: left; font-size: 12.5px; line-height: 1.3;`;

style('glimmer-hud-freeform', `
.glim-hud-form { flex-direction: column; align-items: stretch; gap: 4px; padding: 6px 8px; white-space: normal; max-width: 100%; box-sizing: border-box;
  border-left: 3px solid #b7e3ff; }
.glim-hud-form[hidden] { display: none; }
.glim-hud-form-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
.glim-hud-form-head b { font-size: 13px; color: #d9f0ff; }
.glim-hud-form-text { font-size: 12px; color: rgba(255, 255, 255, .88); overflow-wrap: anywhere; }
.glim-hud-form-note { font-size: 12px; color: #ffc9a8; }
:is(.glim-hud-form-note, .glim-hud-form-text, .glim-hud-form)[hidden] { display: none; }
/* Eine Gabe mit nur einem Knopf: „Ablegen“ steht rechts neben dem Text, damit die Zeile niedrig bleibt */
.glim-hud-form[data-mode=""]:not([hidden]) { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 8px; }
.glim-hud-form[data-mode=""] .glim-hud-form-btns { grid-area: 1 / 2 / span 2; align-self: center; }
.glim-hud-form-btns { display: flex; flex-wrap: wrap; gap: 4px; }
/* Die Zeile lässt Berührungen zu den Flächen darunter durch, nur ihre Knöpfe nehmen sie an */
.glim .glim-hud-form-btns button { pointer-events: auto; display: grid; place-items: center; align-content: center; gap: 1px; min-width: 48px; min-height: 48px; padding: 3px 4px;
  border: 2px solid #262c25; border-radius: 0; color: var(--cream, #fff3d8); background: #49564a; box-shadow: inset 2px 2px #74816d, inset -2px -2px #324035;
  font: 650 9.5px/1.05 system-ui, sans-serif; cursor: pointer; touch-action: manipulation; }
.glim .glim-hud-form-btns button[aria-pressed="true"] { box-shadow: var(--lit); }
.glim-hud-form-btns svg { width: 18px; height: 18px; }
.glim-hud-form-btns small { font-size: inherit; }
/* Reichte der Schritt bis auf eine Touch-Fläche, kürzt fitStep: 1 ohne Kopfzeile, dazu weniger Zeilen Text (data-lines), 2 ohne Richtung, 3 ohne Schritt */
.glim-hud-step-live.is-tight header, .glim-hud-step[data-lines="0"] .glim-hud-step-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.glim-hud-step[data-lines]:not([data-lines=""], [data-lines="0"]) .glim-hud-step-text { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--lines); overflow: hidden; }
.glim-hud-step[data-tight="2"] .glim-hud-step-way, .glim-hud-step[data-tight="3"] { display: none; }
/* Handy hochkant mit einer Gabe: Über dem Fadenkreuz läge eine Meldung auf „Ablegen“. Sie steht neben „Tagebuch“, die Zeile der Gabe rückt
   um das tiefer, was dort nicht hinpasst (placeStatus) */
@container (max-width: 599px) {
  .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])) > .glim-hud-status { left: var(--say-left, 12px); right: auto; top: var(--say-top, 12px); bottom: auto;
    box-sizing: border-box; width: max-content; max-width: calc(100cqw - var(--say-left, 12px) - 12px - env(safe-area-inset-right, 0px)); padding: 5px 10px; text-align: left; }
  .glim-hud:has(> .glim-hud-status.is-on) .glim-hud-form:not([hidden]) { margin-top: var(--say-room, 0px); }
  /* Freies Formen hat die Knöpfe unter dem Text und reichte so bis auf den Hinweis am Fadenkreuz: Was zwischen Namen und Knöpfen steht,
     kommt nach der Meldung wieder */
  .glim-hud:has(> .glim-hud-status.is-on) .glim-hud-form:not([data-mode=""]) > :is(.glim-hud-form-head + .glim-hud-form-text, .glim-hud-form-note) { display: none; }
  /* Die Zeile der Gabe bleibt niedrig: Sie liegt unter der Menüfläche und darf bis zum Rand reichen, alle fünf Knöpfe eines Bauwerks stehen
     nebeneinander, und was am Bauwerk fehlt, steht an Stelle der Tasten */
  .glim-hud-form { width: max-content; max-width: calc(100cqw - 24px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)); }
  .glim-hud-form:not([data-mode=""]) { gap: 1px; padding-block: 3px; }
  .glim .glim-hud-form:not([data-mode=""]) .glim-hud-form-btns button { padding: 3px 0; font-size: 9px; }
  .glim-hud-form:not([data-mode=""]):has(> .glim-hud-form-note:not([hidden])) > .glim-hud-form-head + .glim-hud-form-text { display: none; }
  /* Unter der Zeile der Gabe reichte der Schritt bis auf „Geste“ und „Benutzen“. Sein Text macht Platz und steht weiter im Tagebuch.
     Name, „bereit“ und Richtung bleiben. Reicht das nicht, kürzt fitStep.
     Text und Kopfzeile bleiben für Vorlesehilfen da, sonst läsen sie den Schritt nach jedem Ablegen noch einmal vor */
  .glim-input:has(> .glim-touch) .glim-hud-form:not([hidden]) ~ .glim-hud-step .glim-hud-step-text { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  /* Der Hinweis am Fadenkreuz wächst nach oben, auf die Zeile der Gabe zu. Reicht der Platz nicht, macht fitHint welchen: 1 nur der Ring statt
     der Taste, 2 ohne den Text des Freien Formens, 3 ohne zweite Zeile und höchstens zwei Zeilen hoch. Vorgelesen wird immer alles */
  .glim-hud[data-hint-tight~="1"] .glim-hud-hint { flex-wrap: nowrap; padding: 3px 8px 3px 4px; font-size: 12px; line-height: 1.25; }
  .glim-hud[data-hint-tight~="1"] .glim-hud-hint-ctl { padding: 2px; }
  .glim-hud[data-hint-tight~="1"] .glim-hud-hint-ctl span { display: none; }
  .glim-hud[data-hint-tight~="2"] .glim-hud-form:not([data-mode=""]) > :is(.glim-hud-form-head + .glim-hud-form-text, .glim-hud-form-note) { display: none; }
  .glim-hud[data-hint-tight~="3"] .glim-hud-hint small { display: none; }
  .glim-hud[data-hint-tight~="3"] .glim-hud-hint b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
  /* Mit einer Gabe in der Hand läge der Hinweis des ersten Spielens auf „Ablegen“. Er steht so lange an Stelle von Datum, Energie und Münzen */
  .glim-input:has(> .glim-touch) .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])) > .glim-hud-teach { ${UP_TOP} }
  .glim-input:has(> .glim-touch) .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])):has(> .glim-hud-teach:not([hidden])) :is(.glim-hud-date, .glim-hud-row + .glim-hud-row) { visibility: hidden; }
  .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])) > .glim-hud-teach button { width: auto; }
  .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])) > .glim-hud-teach p { font-size: 12.5px; line-height: 1.3; }
}
/* Niedriges Handyfenster (etwa 390 × 664 mit den Leisten des Browsers): „Faden“ und „Vorschlag“ beginnen schon über dem Fadenkreuz. „Tagebuch“ steht
   neben dem Kompass, die Zeile der Gabe ist eine Reihe hoch, Meldung und Hinweis des ersten Spielens stehen an Stelle von Datum, Energie und Münzen
   (die Meldung zuerst), und der Hinweis am Fadenkreuz steht über den Flächen (placeHint): ohne Gabe rechts, mit Gabe links */
@container (min-width: 340px) and (max-width: 599px) and (max-height: 640px) {
  .glim-input:has(> .glim-touch) .glim-hud-info { width: calc(100cqw - 82px); }
  .glim-input:has(> .glim-touch) .glim-hud-info > .glim-hud-row:first-child { box-sizing: border-box; padding-right: 98px; }
  .glim-input:has(> .glim-touch) .glim-hud-journal { position: absolute; right: 0; top: -6px; min-height: 44px; }
  .glim-input:has(> .glim-touch) .glim-hud-date > span:last-child { display: none; }        /* das Wetter steht als Zeichen davor, sonst läge das Datum unter „Tagebuch“ */
  .glim-input:has(> .glim-touch) .glim-hud > :is(.glim-hud-status, .glim-hud-teach):is(.glim-hud-status, .glim-hud-teach) { ${UP_TOP} }
  .glim-hud > :is(.glim-hud-status, .glim-hud-teach) { --up-top: 50px; }
  .glim-input:has(> .glim-touch) .glim-hud > .glim-hud-status.glim-hud-status { padding: 5px 10px; }
  .glim-input:has(> .glim-touch) .glim-hud:is(:has(> .glim-hud-status.is-on), :has(> .glim-hud-teach:not([hidden]))) :is(.glim-hud-date, .glim-hud-row + .glim-hud-row),
    .glim-input:has(> .glim-touch) .glim-hud:has(> .glim-hud-status.is-on) > .glim-hud-teach { visibility: hidden; }
  .glim .glim-hud-teach.glim-hud-teach button { width: auto; }
  .glim-hud-teach.glim-hud-teach p { font-size: 12.5px; line-height: 1.3; }
  .glim-input:has(> .glim-touch) .glim-hud .glim-hud-form:not([hidden]) { margin-top: 0; }
  .glim-hud-form:not([data-mode=""]):not([hidden]) { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 6px; }
  .glim-hud-form:not([data-mode=""]) .glim-hud-form-btns { grid-area: 1 / 2 / span 2; flex-wrap: nowrap; gap: 1px; }
  .glim .glim-hud-form:not([data-mode=""]) .glim-hud-form-btns button { min-width: 44px; }
  .glim-hud-form:not([data-mode=""]) .glim-hud-form-head { display: block; }
  .glim-hud-form:not([data-mode=""]) .glim-hud-form-head b { display: block; font-size: 12px; line-height: 1.15; }
  .glim-hud-form:not([data-mode=""]) :is(.glim-hud-form-head .glim-hud-form-text, .glim-hud-form-note):not([hidden]) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 11px; line-height: 1.15; }
  .glim-hud-form[data-mode="place"] .glim-hud-form-head + .glim-hud-form-text, .glim-hud-form:has(> .glim-hud-form-note:not([hidden])) .glim-hud-form-head .glim-hud-form-text.glim-hud-form-text { display: none; }
  .glim-hud-hint { bottom: max(calc(50% + 18px), var(--over-right, 0px)); }
  .glim-input:has(> .glim-touch) .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])) > .glim-hud-hint { left: calc(12px + env(safe-area-inset-left, 0px)); bottom: var(--over-left, 50%); max-width: var(--left-room, 50cqw); }
}
/* Sehr kleines Handyfenster (320 × 568): Hier zählt, dass jede Fläche zu tippen ist. Die Zeile der Gabe steht an Stelle von Datum, Energie und Münzen
   und nennt nur ihren Namen, der Hinweis des ersten Spielens steht darüber, mit einer Gabe ohne seinen Knopf */
@container (max-width: 339px) and (max-height: 640px) {
  .glim-input:has(> .glim-touch) .glim-hud-info:has(> .glim-hud-form:not([hidden])) { max-width: calc(100cqw - 70px); }
  .glim-input:has(> .glim-touch) .glim-hud-info:has(> .glim-hud-form:not([hidden])) :is(.glim-hud-date, .glim-hud-row + .glim-hud-row),
    .glim-input:has(> .glim-touch) .glim-hud-form :is(.glim-hud-form-text, .glim-hud-form-note),
    .glim .glim-hud:has(> .glim-hud-info > .glim-hud-form:not([hidden])) > .glim-hud-teach button { display: none; }
  .glim-input:has(> .glim-touch) .glim-hud > .glim-hud-teach.glim-hud-teach { ${UP_TOP} }
  .glim-hud:has(> .glim-hud-teach:not([hidden])) :is(.glim-hud-date, .glim-hud-row + .glim-hud-row) { visibility: hidden; }
  .glim .glim-hud-teach.glim-hud-teach button { width: auto; }
  .glim-hud-teach.glim-hud-teach p { font-size: 12.5px; line-height: 1.3; }
  .glim-input:has(> .glim-touch) .glim-hud .glim-hud-form:not([hidden]) { margin-top: 0; max-width: 100%; padding-block: 2px; }
  .glim-hud-form:not([data-mode=""]) .glim-hud-form-head { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .glim .glim-hud-form:not([data-mode=""]) .glim-hud-form-btns button { min-width: 42px; }
  .glim-hud-form:not([data-mode=""]) .glim-hud-form-btns { flex-wrap: nowrap; gap: 0; }
  .glim-hud-info > .glim-hud-form:not([hidden]) ~ * { order: 2; }
  .glim-hud-info:has(> .glim-hud-form:not([hidden])) > .glim-hud-journal { order: 1; }
}
`);

export const ICONS = Object.freeze(Object.fromEntries(
  ['sun', 'rain', 'storm', 'snow', 'fog', 'energy', 'moon'].map((name) => [name, controlPath(name)])
));
const icon = (name, label = '') => h('span', { style: { display: 'contents' },
  html: `<svg class="glim-hud-ico" viewBox="-1 -1 10 10" shape-rendering="crispEdges" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${ICONS[name] || ''}</svg>` });
const de = (n) => Math.round(n).toLocaleString('de-DE');

export function mountHud(root, { blocks, onSlot = null, onWake = null, onJournal = null, onFreeform = null, onHome = null, onTeachOff = null, items = itemDef } = {}) {
  const def = (id) => thingDef(blocks, id, items);
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let gone = false;
  let slots = [];
  let active = 0;
  let target = null;
  let chapterCard = null;                          // offene Karte am Kapitelende: { el, id, release }
  let statusTimer = 0;
  let nameTimer = 0;

  const ring = h('b');
  const cross = h('div.glim-hud-cross', { dataset: { mode: 'none' } }, h('i'), ring);
  const aim = h('div.glim-hud-aim', { 'aria-hidden': 'true' });
  const status = h('div.glim-hud-status', { role: 'status', 'aria-live': 'polite' });
  const formHold = (e) => e.preventDefault();                               // kein Fokus: Tasten bleiben beim Spiel
  const teachText = h('p');
  const teachOff = h('button', { type: 'button', tabIndex: -1, dataset: { glimUi: '', act: 'teach-off' } }, 'Hinweise aus');
  const teachPick = (e) => { e.preventDefault(); if (!gone && typeof onTeachOff === 'function') onTeachOff(); };
  teachOff.addEventListener('mousedown', formHold);        // kein Fokus: Tasten bleiben beim Spiel
  teachOff.addEventListener('click', teachPick);
  const teach = h('div.glim-hud-teach', { hidden: true, role: 'status', dataset: { glimTeach: '', id: '', done: 'false' } }, teachText, teachOff);
  let teachKey = '';
  const bar = h('div.glim-hud-bar', { dataset: { glimUi: '' }, role: 'toolbar', 'aria-label': 'Schnellleiste' });
  const name = h('div.glim-hud-name', { 'aria-hidden': 'true' });
  const clockTime = h('b');
  const clockDay = h('span');
  const clock = h('div.glim-hud-pill.glim-hud-clock', { hidden: true, dataset: { night: 'false' } }, h('i'), clockTime, clockDay);
  // B13: Nadel nach Norden (rote Spitze), daneben die Blickrichtung
  const compassText = h('b');
  const compassPill = h('div.glim-hud-pill.glim-hud-compass', { hidden: true, role: 'img', dataset: { glimCompass: '', turn: '', look: '' } });
  compassPill.innerHTML = '<svg viewBox="0 0 12 18" aria-hidden="true"><path d="M6 0 12 9H0z" fill="#ff8a6e"/><path d="M6 18 0 9h12z" fill="#eef2f5"/></svg>';
  const needle = compassPill.firstChild;
  compassPill.append(compassText);
  const mode = h('div.glim-hud-pill.glim-hud-mode', { hidden: true, role: 'status' }, h('b', 'Vorschlagsart an'), h('span', 'Setzen schlägt vor, Annehmen baut'));
  const saveText = h('span');
  const save = h('div.glim-hud-pill.glim-hud-save', { hidden: true, role: 'status', 'aria-live': 'polite', dataset: { state: 'idle' } }, h('i'), saveText);
  // Hof (11.8): Datum und Wetter neben der Uhr, darunter Energie und Münzen
  const dateIcon = h('span', { style: { display: 'contents' } });
  const dateMain = h('b');
  const dateWx = h('span');
  const date = h('div.glim-hud-pill.glim-hud-date', { hidden: true, dataset: { glimDate: '', season: '', day: '', year: '', weather: '' } }, dateIcon, dateMain, dateWx);
  const meter = h('span');
  const energyNum = h('b');
  const energy = h('div.glim-hud-pill.glim-hud-energy', { hidden: true, role: 'meter', 'aria-valuemin': '0', dataset: { glimEnergy: '', value: '', max: '', low: 'false' } },
    icon('energy'), h('span.glim-hud-meter', meter), energyNum);
  const coinsNum = h('b');
  const coins = h('div.glim-hud-pill.glim-hud-coins', { hidden: true, dataset: { glimCoins: '', value: '' } }, h('span.glim-hud-coin', { 'aria-hidden': 'true' }), coinsNum);
  const wait = h('div.glim-hud-pill.glim-hud-wait', { hidden: true, role: 'status' }, icon('moon'), h('span', 'Die andere liegt schon im Bett'));
  const journal = typeof onJournal === 'function' ? h('button.glim-hud-journal', {
    type: 'button', dataset: { glimUi: '', act: 'journal' }, 'aria-keyshortcuts': 'J',
    onclick: () => { if (!gone) onJournal(); },
  }, 'Tagebuch', h('kbd', { 'aria-hidden': 'true' }, 'J')) : null;
  // Gabe in der Hand (15.5, B24): Zeile mit Zustand und Bedienknöpfen, nur mit Zeiger oder Touch; Tastatur über Esc, Leiste und Tagebuch
  const formTitle = h('b');
  const formText = h('span.glim-hud-form-text');
  const formKeys = h('span.glim-hud-form-text');
  const formNote = h('span.glim-hud-form-note');
  const formBtns = h('div.glim-hud-form-btns', { role: 'toolbar', 'aria-label': 'Gabe in der Hand' });
  const form = h('section.glim-hud-pill.glim-hud-form', { hidden: true, dataset: { glimUi: '', glimGift: '', mode: '' }, 'aria-label': 'Gabe in der Hand' },
    h('div.glim-hud-form-head', formTitle, formText), formKeys, formNote, formBtns);
  const formPick = (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || gone || typeof onFreeform !== 'function') return;
    e.preventDefault();
    onFreeform(FORM_EVENTS[b.dataset.act]());
  };
  formBtns.addEventListener('mousedown', formHold);
  formBtns.addEventListener('click', formPick);
  // 7K: Mut neben der Energie, Hinweis auf die gefallene Partnerin
  const courage = h('div.glim-hud-pill.glim-hud-courage', { hidden: true, role: 'meter', 'aria-valuemin': '0', dataset: { glimCourage: '', value: '', max: '' } });
  const partnerText = h('span');
  const partner = h('div.glim-hud-pill.glim-hud-partner', { hidden: true, role: 'status', dataset: { glimPartner: '', left: '' } },
    icon('energy'), partnerText);
  // 7G: laufende Stärke eines Gerichts mit Restzeit
  const buffLabel = h('span');
  const buff = h('div.glim-hud-pill.glim-hud-buff', { hidden: true, role: 'status', dataset: { glimBuff: '', kind: '', left: '' } }, h('i', { 'aria-hidden': 'true' }), buffLabel);
  let buffKey = null;
  const info = h('div.glim-hud-info', h('div.glim-hud-row', clock, compassPill, date), h('div.glim-hud-row', energy, courage, coins), journal, form, partner, buff, wait, mode, save);
  const hintKbd = h('kbd');
  const hintCtl = h('span.glim-hud-hint-ctl', h('i', { 'aria-hidden': 'true' }), h('span'));
  const hintText = h('b');
  const hintNote = h('small');
  const hint = h('div.glim-hud-hint', { hidden: true, role: 'status', dataset: { glimHint: '', control: '', text: '' } }, hintKbd, hintCtl, h('span', hintText, hintNote));
  const rest = h('div.glim-rest', { hidden: true, dataset: { glimRest: '', self: 'false', other: 'false' } });
  const fallen = h('div.glim-rest.glim-down', { hidden: true, dataset: { glimDown: '', self: 'true', left: '', wake: 'false' } });   // 7K
  let step = null;             // { el, live, view, timer, fresh }
  const way = h('p.glim-hud-step-way', { hidden: true, dataset: { glimWay: '' } });
  const ready = h('p.glim-hud-step-ready', { hidden: true, role: 'status', dataset: { glimReady: '', ready: '' } });
  let formKey = null;
  const invite = h('p.glim-hud-invite', { hidden: true, role: 'status', 'aria-live': 'polite', dataset: { glimInvite: '', id: '' } });
  const guide = h('div.glim-hud-guide', { hidden: true, 'aria-hidden': 'true', dataset: { glimGuide: '', turn: '' } }, h('i'));
  info.append(invite);
  let inviteKey = null;
  let guideTurn = null;
  let suggest = false;
  let hintNow = null;          // { text, control }
  let shown = { energy: null, coins: null, date: null, rest: null, turn: null };   // zuletzt gezeichnete Werte (je Bild gerufen: nichts doppelt)
  let summary = null;          // { el, release, timer }
  const fight = h('p.glim-hud-fight', { hidden: true, role: 'status', 'aria-live': 'assertive', dataset: { glimFight: '' } });     // W2
  const el = h('div.glim-hud', { class: typeof onSlot === 'function' ? 'can-pick' : '' }, rest, fallen, cross, guide, aim, fight, hint, info, teach, status, name, bar);
  let courageKey = null;       // 7K: zuletzt gezeichneter Mut und Fallen
  let courageHit = null;
  let downKey = null;
  root.append(el);
  // Die Meldung steht unter dem Hinweis, wie hoch er auch gerade ist
  const teachSize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    el.style.setProperty('--teach', teach.offsetHeight ? `${teach.offsetHeight + 8}px` : '0px');
    if (hint.offsetHeight) el.style.setProperty('--hint-height', `${hint.offsetHeight}px`);     // am Handy steht sie auch über dem Hinweis am Fadenkreuz
  }) : null;
  teachSize?.observe(teach);
  teachSize?.observe(hint);
  const pick = (e) => {
    const b = e.target.closest('.glim-hud-slot');
    if (!b || gone || typeof onSlot !== 'function') return;
    e.preventDefault();
    onSlot(Number(b.dataset.slot));
  };
  bar.addEventListener('click', pick);
  /**
   * Ab 600 px Breite: Läge der Hinweis unter dem Fadenkreuz auf einer Touch-Fläche (Tablet hochkant), rückt er nach links, bis er davor
   * endet. Träfe er dort die Anzeigen, steht er unter ihnen, und auf Höhe der linken Flächen zwischen beiden Gruppen.
   */
  function dodgeFaces() {
    const put = (side, down, room) => { for (const [k, px] of [['--hint-side', side], ['--hint-down', down], ['--hint-room', room]]) if (px) hint.style.setProperty(k, `${px}px`); else hint.style.removeProperty(k); };
    put(0, 0, 0);
    if (hint.hidden || el.clientWidth < 600) return;
    const GAP = 6, faces = [...el.closest('.glim-input')?.querySelectorAll(':scope > .glim-touch .glim-touch-btn') ?? []].map((b) => b.getBoundingClientRect()).filter((b) => b.width);
    const meets = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top - 2;
    const at = hint.getBoundingClientRect(), hit = faces.filter((b) => meets(at, b));
    if (!hit.length) return;
    const end = Math.min(...hit.map((b) => b.left)) - GAP, side = Math.ceil(at.right - end);
    put(side, 0, 0);
    const above = info.getBoundingClientRect(), moved = hint.getBoundingClientRect();
    const down = meets(moved, above) ? Math.ceil(above.bottom + GAP - moved.top) : 0;
    if (down) put(side, down, 0);
    const now = hint.getBoundingClientRect(), left = faces.filter((b) => b.right < end && meets(now, b));
    if (!left.length) return;
    const room = Math.floor(end - Math.max(...left.map((b) => b.right)) - GAP);
    put(0, down, room);
    put(Math.ceil(hint.getBoundingClientRect().right - end), down, room);
  }
  /** Platz der Meldung neben „Tagebuch“, wenn am Handy eine Gabe in der Hand ist (Regeln bei .glim-hud-form). */
  const said = {};
  function placeStatus() {
    if (gone || !journal || form.hidden || !status.classList.contains('is-on')) return;
    const put = (key, px) => { if (said[key] !== px) { said[key] = px; el.style.setProperty(key, `${px}px`); } };
    const top = info.offsetTop + journal.offsetTop;
    put('--say-left', info.offsetLeft + journal.offsetLeft + journal.offsetWidth + 6);
    put('--say-top', top);
    put('--say-room', Math.max(0, status.offsetHeight - journal.offsetHeight));
  }
  const faces = () => [...el.closest('.glim-input')?.querySelectorAll(':scope > .glim-touch .glim-touch-btn') ?? []];
  const narrow = () => el.clientWidth < 600;
  /** Niedriges Handyfenster: wo über den Touch-Flächen Platz für den Hinweis am Fadenkreuz ist, rechts und links (Regeln bei .glim-hud-form). */
  function placeHint() {
    if (gone || hint.hidden || !narrow()) return;
    const all = faces();
    if (!all.length) return;
    const area = el.getBoundingClientRect();
    const near = (...acts) => all.filter((b) => acts.includes(b.dataset.act)).map((b) => b.getBoundingClientRect()).filter((r) => r.width);
    const over = (rects) => (rects.length ? Math.round(area.bottom - Math.min(...rects.map((r) => r.top)) + 5) : 0);
    const right = near('thread', 'suggest');
    el.style.setProperty('--over-right', `${over(right)}px`);
    el.style.setProperty('--over-left', `${over(near('gesture', 'use'))}px`);
    el.style.setProperty('--left-room', right.length ? `${Math.round(Math.min(...right.map((r) => r.left)) - area.left - 18)}px` : '50cqw');
  }
  /** Am Handy hochkant und am Tablet den Schritt so weit kürzen, dass er über den Touch-Flächen endet (Regeln bei .glim-hud-form). */
  function fitStep() {
    const box = step?.el;
    if (gone || !box) return;
    const tight = (n) => { box.dataset.tight = n || ''; step.live.classList.toggle('is-tight', n > 0); };
    if (box.dataset.tight) tight(0);
    if (box.dataset.lines) box.dataset.lines = '';
    const all = faces();
    if (!all.length || !narrow() && el.clientHeight <= 480) return;      // quer am Handy steht er neben den Flächen
    const { left, right } = box.getBoundingClientRect();
    if (right <= left) return;                                // eine Einladung steht an seiner Stelle
    const end = Math.min(...[...all, ...(narrow() ? [hint] : [])].map((b) => b.getBoundingClientRect()).filter((b) => b.width && b.left < right && b.right > left).map((b) => b.top)) - 4;
    const over = () => box.getBoundingClientRect().bottom - end;
    if (over() <= 0) return;
    tight(1);
    const text = box.querySelector('.glim-hud-step-text');
    if (over() > 0 && text?.offsetHeight > 4) {
      const line = parseFloat(getComputedStyle(text).lineHeight), keep = Math.round(text.offsetHeight / line) - Math.ceil(over() / line);
      box.style.setProperty('--lines', String(keep));
      box.dataset.lines = keep > 0 ? String(keep) : '0';
    }
    for (let n = 2; n <= 3 && over() > 0; n++) tight(n);
  }
  /** Am Handy mit einer Gabe in der Hand: Hinweis und Zeile der Gabe teilen sich den Platz über dem Fadenkreuz (Regeln bei .glim-hud-form). */
  function fitHint() {
    if (gone) return;
    dodgeFaces();
    if (el.dataset.hintTight) el.dataset.hintTight = '';
    if (form.hidden || hint.hidden || el.clientWidth >= 600) return;
    const meets = () => { const a = hint.getBoundingClientRect(), b = form.getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom + 2; };
    for (const n of ['1', '1 2', '1 2 3']) { if (!meets()) return; el.dataset.hintTight = n; }
  }
  function layoutInfo() { placeStatus(); placeHint(); fitHint(); fitStep(); }
  const saySize = typeof ResizeObserver === 'function' ? new ResizeObserver(layoutInfo) : null;
  saySize?.observe(el);
  saySize?.observe(info);

  function drawTarget() {
    const marks = targetMarks(target);
    const mode = marks.length ? target.mode : 'none';
    cross.dataset.mode = mode;
    cross.dataset.cell = marks.length ? marks[0].pos.join(',') : '';
    if (!marks.length) { aim.classList.remove('is-on'); return; }
    let what;
    if (mode === 'break') what = def(target.blockId)?.name || '';
    else if (suggest) what = def(slots[active]?.blockId)?.name || '';
    else { const s = slots[active]; what = s && (s.count === null || s.count > 0) ? def(s.blockId)?.name || '' : 'kein Material'; }
    // Ein Gegenstand ohne Block (Saat) wird nicht gesetzt, sondern benutzt (10.7)
    const item = mode === 'place' && !suggest && def(slots[active]?.blockId)?.kind === 'item';
    const own = !suggest && typeof target.verb === 'string';                 // die Sitzung nennt das Verb selbst (ziel.verb)
    const verb = own ? target.verb : suggest ? (mode === 'break' ? 'Vorschlag entfernen' : 'Vorschlagen') : mode === 'break' ? 'Abbauen' : item ? 'Benutzen' : 'Setzen';
    aim.replaceChildren(verb, verb && what ? ' · ' : '', what ? h('em', what) : '');
    aim.dataset.verb = verb;
    aim.classList.toggle('is-on', !hintNow);                 // ein gesetzter Hinweis ersetzt die Zielanzeige (11.8)
  }
  function drawRest(r) {
    const self = !!r?.self;
    const other = !!r?.other;
    rest.dataset.self = String(self);
    rest.dataset.other = String(other);
    el.classList.toggle('is-resting', self);
    wait.hidden = self || !other || !!r.told;
    if (!self) { rest.hidden = true; rest.replaceChildren(); return; }
    const wake = h('button', { type: 'button', dataset: { glimUi: '', act: 'wake' }, tabIndex: -1 }, 'Aufstehen');
    wake.addEventListener('mousedown', (e) => e.preventDefault());        // kein Fokus: Tasten bleiben beim Spiel
    wake.addEventListener('click', (e) => { e.preventDefault(); if (!gone && typeof onWake === 'function') onWake(); });
    const who = (label, on) => h('span', { dataset: { in: String(on) } }, h('i', { 'aria-hidden': 'true' }), `${label}: ${on ? 'liegt' : 'noch wach'}`);
    rest.replaceChildren(h('div.glim-rest-card', { role: 'status', 'aria-live': 'polite' },
      icon('moon'), h('h2', 'Gute Nacht'),
      h('div.glim-rest-who', who('Du', true), who('Die andere', other)),
      h('p', other ? 'Ihr liegt beide – gleich wird es Morgen.' : `Es geht weiter, sobald ${r.name || 'die andere'} auch liegt. Bewegen steht wieder auf.`),
      wake));
    rest.hidden = false;
  }
  function closeSummary() {
    if (!summary) return;
    const s = summary;
    summary = null;
    s.release?.();
    clearTimeout(s.timer);
    timers.delete(s.timer);
    const held = s.el.contains(document.activeElement);
    s.el.remove();
    if (held) root.querySelector('canvas')?.focus?.({ preventScroll: true });
  }
  function openSummary(m) {
    closeSummary();
    const d = (id) => thingDef(blocks, id, items);
    const cal = m.date && typeof m.date === 'object' ? m.date : null;
    const when = [Number.isFinite(m.day) ? `Tag ${m.day}` : '', dateText(cal)].filter(Boolean).join(' · ');
    const wx = Object.hasOwn(WEATHER_NAME, m.weather) ? m.weather : (Object.hasOwn(WEATHER_NAME, cal?.weather) ? cal.weather : '');
    const sold = (Array.isArray(m.sold) ? m.sold : []).filter((s) => s && typeof s.itemId === 'string' && Number(s.n) > 0);
    const earned = Number.isFinite(m.earned) ? Math.max(0, Math.round(m.earned)) : 0;
    const en = energyView(m.energy);
    const note = noteText(m.note);
    const notes = (Array.isArray(m.notes) ? m.notes : []).filter((n) => typeof n === 'string' && n);
    const done = h('button', { type: 'button', dataset: { act: 'close' } }, 'Los geht’s');
    const card = h('div.glim-sum-card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Guten Morgen' },
      h('div.glim-sum-head', icon('sun'), h('div', h('h2', 'Guten Morgen!'), when ? h('p', when) : null)),
      wx ? h('div.glim-sum-wx', { dataset: { weather: wx } }, icon(wx), `Heute: ${WEATHER_NAME[wx]}`) : null,
      h('section.glim-sum-trade', h('h3', 'Versandkiste'),
        sold.length ? h('div.glim-sum-sold', ...sold.map((s) => {
          const x = d(s.itemId);
          return h('span', { dataset: { item: s.itemId, n: String(s.n) } }, h('span.glim-sum-sw', { class: x?.kind === 'block' ? 'is-block' : '', html: itemSvg(x), style: swatchStyle(x) }),
            `${de(s.n)} × ${x?.name || s.itemId}`);
        })) : h('p', 'Gestern lag nichts in der Kiste.'),
        sold.length || earned ? h('div.glim-sum-earned', h('span.glim-hud-coin', { 'aria-hidden': 'true' }), `${de(earned)} Münzen verdient`) : null),
      en ? h('section', h('h3', 'Energie'),
        h('div.glim-sum-energy', { dataset: { low: String(en.low) } }, icon('energy'), h('span.glim-hud-meter', h('span', { style: { '--e': String(en.ratio) } })), `${en.value} von ${en.max}`),
        note ? h('p.glim-sum-note', note) : null) : (note ? h('p.glim-sum-note', note) : null),
      notes.length ? h('section', { dataset: { part: 'notes' } }, h('h3', 'Gut zu wissen'), ...notes.map((n) => h('p', n))) : null,
      done);
    const box = h('div.glim-sum', { dataset: { glimUi: '', view: 'summary', glimSummary: '', open: 'true', day: Number.isFinite(m.day) ? String(m.day) : '',
      earned: String(earned), energy: en ? String(en.value) : '', weather: wx, note: typeof m.note === 'string' ? m.note : '' } }, card);
    const openedAt = performance.now();
    const early = () => performance.now() - openedAt < SUMMARY_GUARD;
    box.addEventListener('click', (e) => { e.preventDefault(); if (!early() || done.contains(e.target)) closeSummary(); });      // Klick oder Tipp irgendwo schließt
    el.append(box);
    const s = { el: box, release: null, timer: 0 };
    summary = s;
    s.release = panelKeys(box, (e) => { if (!e.repeat && !early()) closeSummary(); return true; });   // jede Taste wird verbraucht, eine neu gedrückte schließt
    s.timer = later(() => { if (summary === s) closeSummary(); }, SUMMARY_TIME + notes.join('').length * NOTE_TIME);
    return closeSummary;
  }
  function closeChapter() {
    if (!chapterCard) return;
    const s = chapterCard;
    chapterCard = null;
    s.release();
    const held = s.el.contains(document.activeElement);
    s.el.remove();
    if (held) root.querySelector('canvas')?.focus?.({ preventScroll: true });
  }
  function openChapter(c, { onWear = null } = {}) {
    closeChapter();
    const done = h('button', { type: 'button', dataset: { act: 'close' } }, 'Weiter');
    const wear = (piece) => h('button', { type: 'button', dataset: { act: 'wear', item: piece.id }, onclick: () => { closeChapter(); onWear(piece.id); } }, 'Anziehen');
    const card = h('div.glim-sum-card', { role: 'dialog', 'aria-modal': 'true', 'aria-label': c.title },
      h('div.glim-sum-head', icon('sun'), h('div', h('h2', c.title))),
      h('p', c.text),
      c.gift ? h('section', { dataset: { part: 'gift' } }, h('h3', 'Eure Gabe'), h('p', c.gift.text), c.halves ? h('p', c.halves) : null) : null,
      c.pieces.length ? h('section', { dataset: { part: 'piece' } }, h('h3', 'Andenken'),
        ...c.pieces.map((p) => h('div.glim-sum-piece', h('p', `Neu im Kleiderschrank: ${p.name}.`), typeof onWear === 'function' ? wear(p) : null))) : null,
      c.way ? h('p.glim-sum-note', c.way) : null,
      done);
    const box = h('div.glim-sum', { dataset: { glimUi: '', view: 'chapter', open: 'true', chapter: c.chapterId } }, card);
    const openedAt = performance.now();
    const early = () => performance.now() - openedAt < SUMMARY_GUARD;
    box.addEventListener('click', (e) => { if (!e.target.closest('[data-act="wear"]') && (!early() || done.contains(e.target))) closeChapter(); });
    el.append(box);
    const release = panelKeys(box, (e) => {
      if (e.key === 'Tab') return trapTab(card, e);
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.dataset.act === 'wear') return false;      // der Knopf im Fokus
      if (!e.repeat && !early()) closeChapter();
      return true;
    });
    chapterCard = { el: box, id: c.chapterId, release };
  }
  function dropStep() {
    if (!step) return;
    for (const t of [step.timer, step.fresh]) { clearTimeout(t); timers.delete(t); }
    step.el?.remove();
    step = null;
  }
  /** Schrittanzeige zeichnen; fresh: neuer Schritt (hervorheben, beim Abschluss Ausblenden planen). */
  function drawStep(fresh) {
    const v = step.view;
    const ctl = stepControl(v);
    const chip = (act, name = CONTROL_NAME[act]) => h('span.glim-hud-step-ctl', { dataset: { act } },
      h('kbd', { dataset: { dev: 'key' }, title: `Taste ${keyName(act)}` }, keyName(act)), h('i', { dataset: { dev: 'touch' }, 'aria-hidden': 'true' }),
      h('span', name));
    const count = v.final ? `${v.chapterName || 'Kapitel'} geschafft` : `Schritt ${v.index} von ${v.count}`;
    const doEl = ctl ? h('span.glim-hud-step-do', { 'aria-label': `Bedienung: ${ctl === 'both' ? 'Faden oder Benutzen' : CONTROL_NAME[ctl]}` },
      ...(ctl === 'both' ? ['thread', 'use'] : [ctl]).map((act) => chip(act))) : null;
    let el = step.el;
    if (!el) {
      step.live = h('div.glim-hud-step-live', { role: 'status', 'aria-live': 'polite' });
      el = step.el = h('section.glim-hud-step', {}, step.live, ready, way);        // die Richtung wechselt beim Gehen und wird nicht vorgelesen
      info.append(el);
    }
    el.setAttribute('aria-label', `${v.chapterName || 'Kapitel'}: ${count}`);
    Object.assign(el.dataset, { glimStep: '', step: String(v.id ?? ''), role: v.role || '', control: ctl || '', final: String(!!v.final), chapter: String(v.chapterId ?? '') });
    step.live.replaceChildren(h('header', h('span.glim-hud-step-count', count), doEl), h('b.glim-hud-step-title', String(v.title ?? '')),
      v.text ? h('p.glim-hud-step-text', String(v.text)) : '');
    const said = v.stuck || v.tip ? [v.stuck || v.tip, ''] : readyText(v.ready, { verb: v.verb, partner: v.partner });
    ready.hidden = !said;
    ready.dataset.ready = said ? (v.stuck ? 'stuck' : v.tip ? 'tip' : v.ready) : '';
    ready.replaceChildren(...(said ? [said[0], said[1] ? chip('use', said[1]) : ''] : []));
    if (!fresh) return;                                       // Rollenwechsel: nur der Inhalt, keine neue Hervorhebung
    delete el.dataset.gone;
    el.hidden = false;
    delete el.dataset.fresh;
    void el.offsetWidth;                                      // Hervorhebung neu starten
    el.dataset.fresh = '';
    const s = step;
    s.fresh = later(() => { delete el.dataset.fresh; }, 2400);
    if (v.final) {
      s.timer = later(() => {
        s.faded = true;
        el.dataset.gone = '';
        s.timer = later(() => { if (s.faded) el.hidden = true; }, 700);
      }, STEP_FADE);
    }
  }
  function showName() {
    const s = slots[active];
    const d = s ? def(s.blockId) : null;
    clearTimeout(nameTimer);
    timers.delete(nameTimer);
    if (!d) { name.classList.remove('is-on'); return; }
    name.textContent = d.name;
    name.classList.add('is-on');
    nameTimer = later(() => name.classList.remove('is-on'), 1600);
  }

  return {
    setSlots(list = [], act = active) {
      if (gone) return;
      const before = slots[active]?.blockId;
      const moved = act !== active;
      slots = (list || []).slice(0, 9);
      active = Math.max(0, Math.min(8, act | 0));
      patch(bar, Array.from({ length: Math.max(slots.length, 1) }, (_, i) => {
        const s = slots[i] || null;
        const d = s ? def(s.blockId) : null;
        const free = !!s && s.count === null;          // unbegrenzt: keine Zahl, nie leer
        const count = s ? s.count | 0 : 0;
        const fill = d && Number.isFinite(s.fill) ? Math.max(0, Math.min(1, s.fill)) : null;
        return h('button.glim-hud-slot', {
          type: 'button', tabIndex: -1, dataset: { slot: i, block: s?.blockId || '', kind: d?.kind || '', ...(fill === null ? {} : { fill: fill.toFixed(3) }) },
          class: [i === active ? 'is-active' : '', !s || (!free && count <= 0) ? 'is-empty' : '', fill === 0 ? 'is-dry' : ''].filter(Boolean).join(' '),
          'aria-label': `${i + 1}: ${d ? (free ? d.name : `${d.name}, ${s.fillText || count || 'aufgebraucht'}`) : 'leer'}`, 'aria-pressed': String(i === active),
        },
        h('span.glim-hud-key', String(i + 1)),
        d ? h('span.glim-hud-swatch', { class: d.kind === 'item' ? 'is-item' : '', html: itemSvg(d), style: swatchStyle(d) }) : null,
        d && !free && count > 0 && fill === null ? h('span.glim-hud-count', String(count)) : null,
        fill === null ? null : h('span.glim-hud-fill', h('i', { style: { width: `${fill * 100}%` } })));
      }));
      if (moved || before !== slots[active]?.blockId) showName();
      drawTarget();
    },
    setTarget(ziel) {
      if (gone) return;
      target = ziel && (ziel.mode === 'break' || ziel.mode === 'place') ? { ...ziel } : null;
      drawTarget();
    },
    setStatus(text, kind = null, ms = 0) {
      if (gone) return;
      const msg = reasonText(text, kind);
      clearTimeout(statusTimer);
      timers.delete(statusTimer);
      if (!msg) { status.classList.remove('is-on'); return; }
      status.textContent = msg;
      status.classList.add('is-on');
      layoutInfo();
      // Lange Meldungen (etwa eine gelesene Inschrift) bleiben stehen, bis man sie lesen konnte.
      statusTimer = later(() => status.classList.remove('is-on'), ms || Math.max(3200, msg.length * 60));
    },
    statusNow: () => (status.classList.contains('is-on') ? status.textContent : ''),
    setPending(on) {
      if (gone) return;
      el.classList.toggle('is-pending', !!on);
      el.setAttribute('aria-busy', on ? 'true' : 'false');
    },
    setJournalDot(on) { if (!gone && journal) journal.dataset.dot = String(!!on); },
    setWay(text = '') {
      if (gone || way.textContent === text) return;
      way.textContent = text;
      way.hidden = !text;
      fitStep();
    },
    setClock(uhr) {
      if (gone) return;
      clock.hidden = !uhr;
      if (!uhr) return;
      clockTime.textContent = String(uhr.label ?? '');
      clockDay.textContent = Number.isFinite(uhr.day) ? `Tag ${uhr.day}` : '';
      clock.dataset.night = String(!!uhr.night);
      clock.dataset.late = String(!!uhr.late);
      clock.setAttribute('aria-label', `${uhr.night ? 'Nacht' : 'Tag'}, ${clockTime.textContent} Uhr${clockDay.textContent ? `, ${clockDay.textContent}` : ''}`);
    },
    setCompass(yaw) {
      if (gone) return;
      const look = Number.isFinite(yaw) ? lookOf(yaw) : null;
      if ((look?.turn ?? null) === shown.turn) return;
      shown.turn = look?.turn ?? null;
      compassPill.hidden = !look;
      if (!look) return;
      Object.assign(compassPill.dataset, { turn: String(look.turn), look: look.short });
      needle.style.transform = `rotate(${-look.turn}deg)`;
      if (compassText.textContent === look.short) return;
      compassText.textContent = look.short;
      compassPill.setAttribute('aria-label', `Blick nach ${look.name}`);
    },
    setMode({ suggest: on = false } = {}) {
      if (gone) return;
      suggest = !!on;
      mode.hidden = !suggest;
      el.classList.toggle('is-suggest', suggest);
      drawTarget();
    },
    setSave(state, words = '') {
      if (gone) return;
      const text = Object.hasOwn(SAVE_TEXT, state) ? words || SAVE_TEXT[state] : '';
      save.hidden = !text;
      save.dataset.state = text ? state : 'idle';
      saveText.textContent = text || '';
    },
    setTeach(t) {
      if (gone) return;
      const key = t ? `${t.id}|${t.done ? 1 : 0}|${t.text}` : '';
      if (key === teachKey) return;
      teachKey = key;
      teach.hidden = !t;
      if (!t) return;
      Object.assign(teach.dataset, { id: t.id, done: String(!!t.done) });
      teachText.replaceChildren(...String(t.text).split('**').map((part, i) => (i % 2 ? h('b', part) : part)));
    },
    setStep(view) {
      if (gone) return;
      if (!view || typeof view !== 'object') { dropStep(); return; }
      if (step && sameStep(step.view, view)) return;          // je Bild gerufen: gleiche Sicht ändert nichts
      const fresh = !step || step.view.chapterId !== view.chapterId || step.view.id !== view.id;
      if (!step) { step = { el: null, view: null, timer: 0, fresh: 0, faded: false }; }
      if (fresh) {
        for (const t of [step.timer, step.fresh]) { clearTimeout(t); timers.delete(t); }
        step.faded = false;
      }
      // Kopie der Felder; control nur, wenn die view es nennt (sonst gilt die Rolle, stepControl)
      step.view = STEP_FIELDS.reduce((o, f) => (f !== 'control' || Object.hasOwn(view, f) ? ((o[f] = view[f] ?? null), o) : o), {});
      drawStep(fresh);
      fitStep();
    },
    setEnergy(e) {
      if (gone) return;
      const v = energyView(e);
      const key = v ? `${v.value}/${v.max}` : null;
      if (key === shown.energy) return;
      shown.energy = key;
      energy.hidden = !v;
      if (!v) { Object.assign(energy.dataset, { value: '', max: '', low: 'false' }); return; }
      Object.assign(energy.dataset, { value: String(v.value), max: String(v.max), low: String(v.low) });
      meter.style.setProperty('--e', String(v.ratio));
      energyNum.textContent = String(v.value);
      energy.setAttribute('aria-valuemax', String(v.max));
      energy.setAttribute('aria-valuenow', String(v.value));
      energy.setAttribute('aria-label', `Energie ${v.value} von ${v.max}${v.low ? ', fast leer' : ''}`);
    },
    setCoins(n) {
      if (gone) return;
      const v = Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
      if (v === shown.coins) return;
      shown.coins = v;
      coins.hidden = v === null;
      coins.dataset.value = v === null ? '' : String(v);
      if (v === null) return;
      coinsNum.textContent = de(v);
      coins.setAttribute('aria-label', `${de(v)} Münzen`);
    },
    setDate(d) {
      if (gone) return;
      const text = dateText(d);
      const wx = Object.hasOwn(WEATHER_NAME, d?.weather) ? d.weather : '';
      const key = text ? `${text}|${wx}` : null;
      if (key === shown.date) return;
      shown.date = key;
      date.hidden = !text;
      el.classList.toggle('has-date', !!text);
      if (!text) { Object.assign(date.dataset, { season: '', day: '', year: '', weather: '' }); return; }
      Object.assign(date.dataset, { season: d.season, day: String(d.dayOfSeason), year: posInt(d.year) ? String(d.year) : '', weather: wx });
      dateIcon.replaceChildren(...(wx ? [icon(wx, WEATHER_NAME[wx])] : []));
      dateMain.textContent = text;
      dateWx.textContent = wx ? WEATHER_NAME[wx] : '';
      date.setAttribute('aria-label', `${text}${wx ? `, ${WEATHER_NAME[wx]}` : ''}`);
    },
    setHint(x) {
      if (gone) return;
      const text = typeof x?.text === 'string' ? x.text.trim() : '';
      const control = Object.hasOwn(HINT_NAME, x?.control) ? x.control : '';
      const note = text && typeof x.note === 'string' ? x.note : '';
      const next = text ? { text, control, note } : null;
      if ((next?.text ?? null) === (hintNow?.text ?? null) && (next?.note ?? null) === (hintNow?.note ?? null) && (next?.control ?? null) === (hintNow?.control ?? null)) return;
      hintNow = next;
      hint.hidden = !next;
      Object.assign(hint.dataset, { control: next?.control || '', text: next?.text || '', note });
      if (next) {
        hintKbd.textContent = hintKey(control);
        hintKbd.hidden = !control;
        hintCtl.hidden = !control;
        hintCtl.lastChild.textContent = control ? HINT_NAME[control] : '';
        hintText.textContent = text;
        hintNote.textContent = note;
        hintNote.hidden = !note;
        const all = note ? `${text}, ${note}` : text;
        hint.setAttribute('aria-label', control ? `${HINT_NAME[control]} (${hintKey(control)}): ${all}` : all);
      }
      drawTarget();
      layoutInfo();
    },
    setGift(view) {
      if (gone) return;
      const v = view?.gift ? view : null;
      const key = v ? JSON.stringify(v) : null;
      if (key === formKey) return;
      formKey = key;
      form.hidden = !v;
      form.dataset.mode = v?.mode || '';
      form.dataset.glimGift = v?.gift || '';
      if (!v) { formBtns.replaceChildren(); layoutInfo(); return; }
      Object.assign(form.dataset, { id: v.id || '', turn: String(v.turn ?? ''), mirror: v.mirror || '', corners: String(v.corners ?? ''),
        ready: String(v.mode === 'place' ? !!v.ready : true), problem: v.problem || '' });
      formTitle.textContent = v.title;
      formText.textContent = v.text || '';
      formText.hidden = !v.text;
      formKeys.textContent = v.keys || '';
      const missing = v.mode === 'place' && v.missing?.length
        ? `Es fehlen ${v.missing.map(({ id, n }) => `${n} × ${def(id)?.name || id}`).join(', ')}` : '';
      formNote.textContent = missing || (v.problem ? COPY_PROBLEMS[v.problem] || '' : '');
      formNote.hidden = !formNote.textContent;
      const acts = !v.mode ? ['drop'] : v.mode === 'place' ? ['turn', 'mirror', 'list', 'copy', 'drop'] : [...(v.corners ? ['copy'] : []), 'list', 'drop'];
      formBtns.replaceChildren(...acts.map((act) => h('button', {
        type: 'button', tabIndex: -1, dataset: { act }, 'aria-label': FORM_LABELS[act][1],
        'aria-pressed': act === 'mirror' ? String(!!v.mirror) : null,
      }, h('span', { style: { display: 'contents' }, html: `<svg viewBox="-1 -1 10 10" shape-rendering="crispEdges" aria-hidden="true">${controlPath(FORM_ICONS[act])}</svg>` }),
      h('small', FORM_LABELS[act][0]))));
      layoutInfo();
    },
    setInvite(x) {
      if (gone) return;
      const control = x?.act ? controlText(x.act, touchOn(root)) : '';
      const key = x ? `${x.id}|${x.text}|${control}` : null;
      if (key === inviteKey) return;
      inviteKey = key;
      invite.hidden = !x;
      invite.dataset.id = x?.id || '';
      invite.replaceChildren(...(x ? String(x.text).split('{Bedienung}').flatMap((part, i) => (i ? [h('b', control), part] : [part])) : []));
    },
    setGuide(turn) {
      if (gone) return;
      const deg = Number.isFinite(turn) ? Math.round(turn) : null;
      if (deg === guideTurn) return;
      guideTurn = deg;
      guide.hidden = deg === null;
      guide.dataset.turn = deg === null ? '' : String(deg);
      if (deg !== null) guide.style.setProperty('--turn', `${deg}deg`);
    },
    showSummary(m) {
      if (gone) return () => {};
      if (!m || typeof m !== 'object') { closeSummary(); return () => {}; }
      return openSummary(m);
    },
    summaryOpen: () => !!summary,
    closeSummary,
    showChapter(card, options) { if (!gone && card) openChapter(card, options); },
    chapterOpen: () => chapterCard?.id ?? null,
    closeChapter,
    // 7K · Mut und Fallen
    setCourage(c) {
      if (gone) return;
      const max = Number.isSafeInteger(c?.max) && c.max > 0 ? c.max : 0;
      const value = max ? Math.max(0, Math.min(max, Math.round(Number(c.mut) || 0))) : 0;
      const hit = Number.isFinite(c?.hit) ? c.hit : null;
      if (max && hit !== null && courageHit !== null && hit !== courageHit) {
        courage.dataset.hit = '';
        energy.classList.add('is-hit');
        later(() => { delete courage.dataset.hit; energy.classList.remove('is-hit'); }, 1200);
      }
      courageHit = max ? hit : null;
      const key = max ? `${value}/${max}` : null;
      if (key === courageKey) return;
      courageKey = key;
      courage.hidden = !max;
      if (!max) { Object.assign(courage.dataset, { value: '', max: '' }); courage.replaceChildren(); return; }
      Object.assign(courage.dataset, { value: String(value), max: String(max), low: String(value <= 1) });
      courage.replaceChildren(h('small', 'Mut'), ...Array.from({ length: max }, (_, i) => h('i', { dataset: { on: String(i < value) } })));
      courage.setAttribute('aria-valuemax', String(max));
      courage.setAttribute('aria-valuenow', String(value));
      courage.setAttribute('aria-label', `Mut ${value} von ${max}`);
    },
    setBuff(b) {
      if (gone) return;
      const text = buffText(b);
      const key = text ? `${b.kind}|${text}` : null;
      if (key === buffKey) return;
      buffKey = key;
      buff.hidden = !text;
      buff.dataset.kind = text ? String(b.kind ?? '') : '';
      buff.dataset.left = text ? String(Math.max(0, Math.ceil(Number(b.left) || 0))) : '';
      buffLabel.textContent = text;
    },
    setFight(text) {
      if (gone || fight.textContent === text) return;
      fight.textContent = text;
      fight.hidden = !text;
    },
    setDown(d) {
      if (gone) return;
      const self = !!d?.self;
      const left = Number.isFinite(d?.left) ? Math.max(0, Math.round(d.left)) : 0;
      const who = d?.name || 'Die andere';
      const reach = d && !self ? controlText('thread', touchOn(root)) : '';
      const key = d ? `${self}/${left}/${!!d.canWake}/${who}/${reach}` : null;
      if (key === downKey) return;
      downKey = key;
      el.classList.toggle('is-down', !!d && self);
      partner.hidden = !d || self;
      if (d && !self) {
        partner.dataset.left = String(left);
        partnerText.textContent = `${who} ist gefallen. Hilf mit dem Glimmerfaden auf (${reach}) · ${left} s`;
      }
      if (!d || !self) { fallen.hidden = true; fallen.replaceChildren(); return; }
      Object.assign(fallen.dataset, { self: 'true', left: String(left), wake: String(!!d.canWake) });
      const home = d.canWake ? h('button', { type: 'button', dataset: { glimUi: '', act: 'home' }, tabIndex: -1 }, 'Zu Hause aufwachen') : null;
      home?.addEventListener('mousedown', (e) => e.preventDefault());
      home?.addEventListener('click', (e) => { e.preventDefault(); if (!gone && typeof onHome === 'function') onHome(); });
      fallen.replaceChildren(h('div.glim-rest-card', { role: 'status', 'aria-live': 'polite' },
        icon('moon'), h('h2', 'Hingefallen'),
        h('p', d.canWake ? 'Gleich wachst du zu Hause wieder auf – deine Sachen bleiben bei dir.'
          : `${who} kann dir mit dem Glimmerfaden aufhelfen · noch ${left} s`),
        home));
      fallen.hidden = false;
    },
    setRest(r) {
      if (gone) return;
      const key = r && (r.self || r.other) ? `${!!r.self}/${!!r.other}/${!!r.told}` : null;
      if (key === shown.rest) return;
      shown.rest = key;
      drawRest(key ? r : null);
    },
    dispose() {
      if (gone) return;
      closeChapter();
      closeSummary();
      gone = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      teachSize?.disconnect();
      saySize?.disconnect();
      teachOff.removeEventListener('mousedown', formHold);
      teachOff.removeEventListener('click', teachPick);
      bar.removeEventListener('click', pick);
      formBtns.removeEventListener('mousedown', formHold);
      formBtns.removeEventListener('click', formPick);
      el.remove();
    },
  };
}

const FIND_MIN = 12;
export function mountInventory(root, { blocks, onBar = () => {}, onClose = () => {}, onUse = null, onWear = null, onCraft = null, items: lookup = itemDef, info = null } = {}) {
  const order = blocks?.index || {};
  const def = (id) => thingDef(blocks, id, lookup);
  const nameOf = (id) => def(id)?.name || id;
  let gone = false;
  let shown = false;
  let items = {};
  let bar = Array(BAR).fill(null);
  let sel = null;                 // { kind: 'item', id } | { kind: 'slot', index }
  let find = '';                  // Text im Suchfeld (ab FIND_MIN Gegenständen)
  let said = '';                  // Meldung statt der Angabe, bis zur nächsten Betätigung
  let release = null;
  const call = (fn, ...args) => { try { fn(...args); } catch (err) { console.error('[glimmer/inventar]', err); } };

  const list = h('div.glim-inv-items', { role: 'group', 'aria-label': 'Gegenstände' });
  const seek = h('div.glim-inv-find', { hidden: true });
  const slots = h('div.glim-inv-bar', { role: 'group', 'aria-label': 'Leiste' });
  const clear = h('button', { type: 'button', dataset: { act: 'clear' }, disabled: true }, 'Platz leeren');
  const what = h('p.glim-inv-info', { 'aria-live': 'polite' });
  const eat = h('button.eat', { type: 'button', hidden: true, dataset: { act: 'use', item: '' } });
  const wear = h('button.eat', { type: 'button', hidden: true, dataset: { act: 'wear', item: '' } }, 'Anziehen');
  const box = h('div.glim-inv-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Inventar' },
    h('div.glim-inv-head', h('h2', 'Inventar'),
      typeof onCraft === 'function' ? h('button', { type: 'button', dataset: { act: 'craft' }, 'aria-keyshortcuts': 'C' }, 'Von Hand herstellen') : null, h('button', { type: 'button', dataset: { act: 'close' }, 'aria-label': 'Schließen' }, '×')),
    h('div.glim-inv-scroll',                                 // rollt bei vielen Gegenständen, Kopf und Fuß bleiben stehen
      h('p', 'Wähle einen Gegenstand und dann einen Platz der Leiste. Zwei Plätze nacheinander tauschen. Am Computer gehen auch die Ziffern 1–9.'),
      seek,
      list,
      h('h3', 'Leiste'),
      slots),
    h('div.glim-inv-foot', what, eat, wear, clear, h('button.main', { type: 'button', dataset: { act: 'done' } }, 'Fertig')));
  const el = h('div.glim-inv', { hidden: true, dataset: { glimUi: '', view: 'inventory', open: 'false', sel: '' } }, box);
  root.append(el);

  const swatch = (id) => { const d = def(id); return h('span.glim-inv-sw', { class: d?.kind === 'item' ? 'is-item' : '', dataset: { kind: d?.kind || '' }, html: itemSvg(d), style: swatchStyle(d) }); };
  const keyOf = (b) => (b?.dataset.act === 'item' ? `item:${b.dataset.item}` : b?.dataset.act === 'slot' ? `slot:${b.dataset.slot}` : b?.dataset.act || '');
  function render() {
    const focused = el.contains(document.activeElement) ? keyOf(document.activeElement) : '';
    const ids = [...new Set([...Object.keys(items), ...bar.filter(Boolean)])]
      .sort((a, b) => (order[a] ?? 1e9) - (order[b] ?? 1e9) || (a < b ? -1 : a > b ? 1 : 0));
    const button = (id) => {
      const n = items[id] | 0;
      const at = bar.indexOf(id);
      const on = sel?.kind === 'item' && sel.id === id;
      return h('button', {
        type: 'button', dataset: { act: 'item', item: id }, class: on ? 'is-sel' : '', 'aria-pressed': String(on),
        'aria-label': `${nameOf(id)}, ${n} Stück${at >= 0 ? `, auf Platz ${at + 1}` : ''}`,
      }, swatch(id), h('span.glim-inv-name', nameOf(id), h('small', `${n} Stück${at >= 0 ? ` · Platz ${at + 1}` : ''}`)));
    };
    seek.hidden = !(ids.length >= FIND_MIN || find || seek.contains(document.activeElement));
    patch(seek, seek.hidden ? [] : [searchField(find, (text) => { find = text; render(); })]);
    const found = find ? ids.filter((id) => searchHit(find, [nameOf(id)])) : ids;
    const groups = groupIds(found, def);
    // 7A · 7B: Blöcke zusätzlich nach Blockgruppe (Natur, Baustoff, Farbe, Möbel, Licht), Zwischenüberschrift ab zwei Gruppen
    const blockPart = (g) => {
      if (g.type !== 'block') return g.ids.map(button);
      const parts = blockGroups(g.ids, blocks);
      return parts.length < 2 ? g.ids.map(button) : parts.flatMap((p) => [h('h5.glim-inv-sub', { dataset: { blockGroup: p.id } }, p.name), ...p.ids.map(button)]);
    };
    patch(list, !ids.length ? [h('div.glim-inv-empty', 'Noch nichts gesammelt.')]
      : !found.length ? [h('div.glim-inv-empty', 'Nichts gefunden.')]
      : groups.length < 2 ? blockPart(groups[0])              // eine Art: ohne Überschrift wie bisher
        : groups.flatMap((g) => [h('h4.glim-inv-group', { dataset: { group: g.type } }, g.name), ...blockPart(g)]));
    const food = sel?.kind === 'item' ? def(sel.id) : null;
    const canEat = typeof onUse === 'function' && food?.type === 'food';
    eat.hidden = !canEat;
    eat.dataset.item = canEat ? sel.id : '';
    eat.disabled = canEat && !((items[sel.id] | 0) > 0);
    const canWear = typeof onWear === 'function' && food?.type === 'wear' && (items[sel.id] | 0) > 0;
    wear.hidden = !canWear;
    wear.dataset.item = canWear ? sel.id : '';
    patch(eat, canEat ? ['Essen', food.energy ? h('small', ` +${food.energy} Energie`) : null] : []);
    const picked = sel?.kind === 'item' ? sel.id : sel ? bar[sel.index] : null;
    const says = said || (picked && typeof info === 'function' && info(picked)) || '';
    if (what.textContent !== says) what.textContent = says;
    what.classList.toggle('miss', !!said);
    patch(slots, bar.map((id, i) => {
      const on = sel?.kind === 'slot' && sel.index === i;
      const n = id ? items[id] | 0 : 0;
      return h('button', {
        type: 'button', dataset: { act: 'slot', slot: i }, class: [on ? 'is-sel' : '', id && !n ? 'is-zero' : ''].filter(Boolean).join(' '),
        'aria-pressed': String(on), 'aria-label': `Platz ${i + 1}: ${id ? `${nameOf(id)}, ${n ? `${n} Stück` : 'aufgebraucht'}` : 'frei'}`,
      }, h('i', String(i + 1)), id ? swatch(id) : null, id && n ? h('b', String(n)) : null);
    }));
    clear.disabled = !(sel?.kind === 'slot' && bar[sel.index]);
    el.dataset.sel = sel ? (sel.kind === 'item' ? `item:${sel.id}` : `slot:${sel.index}`) : '';
    if (focused) [...el.querySelectorAll('button')].find((b) => keyOf(b) === focused)?.focus({ preventScroll: true });
  }
  function commit(next) {
    sel = null;
    const same = next.every((x, i) => x === bar[i]);
    bar = next;
    render();
    if (!same) call(onBar, bar.slice());
  }
  function choose(b) {
    if (!b || gone || !shown) return;
    said = '';
    const act = b.dataset.act;
    if (act === 'close' || act === 'done') { hide(true); return; }
    if (act === 'craft') { call(onCraft); return; }
    if (act === 'clear') { if (sel?.kind === 'slot') commit(clearBar(bar, sel.index)); return; }
    if (act === 'use') { if (!b.disabled && b.dataset.item && typeof onUse === 'function') call(onUse, b.dataset.item); return; }
    if (act === 'wear') { call(onWear, b.dataset.item); return; }
    if (act === 'item') {
      const id = b.dataset.item;
      if (sel?.kind === 'slot') { commit(placeOnBar(bar, id, sel.index)); return; }
      sel = sel?.kind === 'item' && sel.id === id ? null : { kind: 'item', id };
    } else if (act === 'slot') {
      const i = Number(b.dataset.slot);
      if (sel?.kind === 'item') { commit(placeOnBar(bar, sel.id, i)); return; }
      if (sel?.kind === 'slot' && sel.index !== i) { commit(swapBar(bar, sel.index, i)); return; }
      sel = sel?.kind === 'slot' ? null : { kind: 'slot', index: i };
    }
    render();
  }
  /** Ziffer n: gewählten oder fokussierten Gegenstand auf Platz n legen, gewählten oder fokussierten Platz mit n tauschen. */
  function digit(i) {
    const f = el.contains(document.activeElement) ? document.activeElement : null;
    const pick = sel || (f?.dataset.act === 'item' ? { kind: 'item', id: f.dataset.item } : f?.dataset.act === 'slot' ? { kind: 'slot', index: Number(f.dataset.slot) } : null);
    if (pick?.kind === 'item') commit(placeOnBar(bar, pick.id, i));
    else if (pick?.kind === 'slot' && pick.index !== i) commit(swapBar(bar, pick.index, i));
    else { sel = { kind: 'slot', index: i }; render(); }
    el.querySelector(`[data-act="slot"][data-slot="${i}"]`)?.focus({ preventScroll: true });
  }
  el.addEventListener('click', (e) => {
    if (e.target === el) { hide(true); return; }      // Tipp neben die Fläche
    choose(e.target.closest('button'));
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  function onKey(e) {
    if (e.key === 'Escape') { hide(true); return true; }
    if (e.key !== 'Tab' && document.activeElement?.tagName === 'INPUT') return false;      // im Suchfeld ist alles andere Text
    if (e.code === 'KeyE') { hide(true); return true; }
    if (e.code === KEYS.craft && typeof onCraft === 'function') { if (!e.repeat) call(onCraft); return true; }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) { if (!e.repeat) digit(Number(m[1]) - 1); return true; }
    if (e.key === 'Tab') return trapTab(box, e);
    return arrowFocus(box, e.key);
  }
  function take(inv) {
    items = { ...(inv?.items || {}) };
    bar = fullBar(inv, order);
  }
  function hide(user) {
    if (!shown) return;
    shown = false;
    sel = null;
    release?.();
    release = null;
    el.hidden = true;
    el.dataset.open = 'false';
    el.dataset.sel = '';
    if (el.contains(document.activeElement)) document.activeElement.blur();
    if (user) call(onClose);
  }
  return {
    open(inv) {
      if (gone) return;
      take(inv);
      sel = null;
      find = '';
      said = '';
      if (!shown) { shown = true; release = panelKeys(el, onKey); }
      el.hidden = false;
      el.dataset.open = 'true';
      render();
      (list.querySelector('button') || slots.querySelector('button'))?.focus({ preventScroll: true });
    },
    update(inv) {
      if (gone) return;
      take(inv);
      if (sel?.kind === 'item' && !(sel.id in items) && !bar.includes(sel.id)) sel = null;
      render();
    },
    /** Meldung unten im offenen Inventar, bis zur nächsten Betätigung. */
    say(text) { if (!shown || said === text) return; said = text; render(); },
    close() { hide(false); },
    isOpen: () => shown,
    dispose() {
      if (gone) return;
      hide(false);
      gone = true;
      el.remove();
    },
  };
}
