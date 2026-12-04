// Das Tagebuch zeigt bestätigten Weltstand. Änderungen laufen über die gewöhnlichen Spielaktionen.
import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { arrowFocus, panelKeys } from './hud.js';

style('glimmer-journal', `
.glim-journal { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center;
  padding: clamp(8px, 3%, 24px); background: #101e19a8; pointer-events: auto; }
.glim-journal[hidden] { display: none; }
.glim-journal-box { display: flex; flex-direction: column; width: min(660px, 100%); max-height: 100%; min-height: 0;
  box-sizing: border-box; padding: clamp(10px, 2.5cqw, 18px); font: 500 14px/1.45 system-ui, sans-serif; }
.glim-journal-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.glim-journal-head h2, .glim-journal h3, .glim-journal h4, .glim-journal p, .glim-journal ul, .glim-journal ol { margin: 0; }
.glim-journal-head h2 { font: bold 26px/1.1 Georgia, serif; color: #ffe3af; }
.glim-journal h3 { font: bold 22px/1.15 Georgia, serif; color: #ffe3af; overflow-wrap: anywhere; }
.glim-journal h4 { font-size: 15px; color: #ffe3af; }
.glim-journal button { min-width: 44px; min-height: 44px; padding: 6px 12px; font: inherit; font-weight: 700;
  cursor: pointer; touch-action: manipulation; }
.glim-journal button:disabled { opacity: .58; cursor: default; }
.glim .glim-journal .glim-board button[aria-pressed="true"], .glim .glim-journal .glim-board button[aria-checked="true"] { box-shadow: var(--lit); }
.glim-journal nav, .glim-journal-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.glim-journal nav { margin: 9px 0; }
.glim-journal nav button { flex: 1 1 auto; }
.glim-journal-body { overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable;
  display: grid; align-content: start; gap: 10px; padding: 2px 6px 4px 2px; }
.glim-journal-card { display: grid; gap: 8px; padding: 10px 12px; }
.glim-journal-votes { list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 6px; padding: 0; }
.glim-journal-votes li { padding: 5px 8px; color: #f3ead1; background: #182b236b; border-left: 3px solid #81947c; }
.glim-journal-votes li[data-voted="true"] { border-color: #e3c180; }
.glim-journal-votes b { display: block; color: #ffe3af; }
.glim-journal-small, .glim-journal-caption { color: #ebdab8; font-size: 13px; }
.glim-journal-feedback:not(:empty) { padding: 5px 2px 0; color: #ffd298; }
.glim-journal-progress { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 4px 12px; }
.glim-journal-gifts, .glim-journal-legend { list-style: none; padding: 0; display: grid; gap: 4px; }
.glim-journal-gifts li, .glim-journal-legend li { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
.glim-journal-gifts [data-unlocked="true"] b { color: #caf0ad; }
.glim-journal-legend li { align-items: center; }
.glim-journal-legend li span { display: flex; align-items: center; gap: 8px; }
.glim-journal-legend li small { font-family: ui-monospace, monospace; color: #ebdab8; }
.glim-journal-map { position: relative; min-height: clamp(155px, 36cqw, 270px); overflow: hidden;
  border: 2px solid #1e3125; background-color: #314c3b;
  background-image: linear-gradient(90deg, #90ac751f 1px, transparent 1px), linear-gradient(#90ac751f 1px, transparent 1px);
  background-size: 18px 18px; box-shadow: inset 0 0 0 2px #76906f; }
.glim-journal-north { position: absolute; top: 5px; right: 7px; color: #fff3d8; font: bold 13px ui-monospace, monospace; }
.glim-journal-pin { display: inline-block; flex: none; width: 10px; height: 10px; box-sizing: border-box;
  background: #d7bc91; border: 1px solid #25392b; box-shadow: 0 0 0 1px #172a20; }
.glim-journal-map .glim-journal-pin { position: absolute; transform: translate(-50%, -50%); }
.glim-journal-pin[data-kind="self"] { background: #b6e4ad; border: 2px solid #f1ffe2; }
.glim-journal-pin[data-kind="other"] { background: #a4d3ff; border: 2px solid #e6f4ff; }
.glim-journal-pin[data-kind="goal"] { width: 13px; height: 13px; background: #ffd467; transform: rotate(45deg); box-shadow: 0 0 0 1px #ffe4a0, 0 0 12px #f7bd4d; }
.glim-journal-map .glim-journal-pin[data-kind="goal"] { transform: translate(-50%, -50%) rotate(45deg); }
.glim-journal-pin[data-kind="proposal"] { background: transparent; border: 2px solid #d5bdff; }
.glim-journal-memory { padding: 8px 0 4px 1.4em; display: grid; gap: 8px; }
.glim-journal details summary { min-height: 44px; padding-block: 10px; box-sizing: border-box; font-weight: 700; cursor: pointer; }
.glim-journal details summary:focus-visible { outline: 2px solid #fff4bf; }
`);

const same = (a, b) => a && b && a.every((value, i) => value === b[i]);
const hasPos = (pos) => Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite);
const coords = (pos) => hasPos(pos) ? pos.join(' / ') : '';
const label = (id) => id ? id[0].toUpperCase() + id.slice(1).replace(/[-_]/g, ' ') : '';
const SITES = {
  weidenhang: { name: 'Hof Weidenhang', anchor: 'door' },
  lindhain: { name: 'Dorf Lindhain', anchor: 'market' },
  altwald: { name: 'Altwald', anchor: 'eingang' },
  spiegelsee: { name: 'Spiegelsee', anchor: 'eingang' },
  kammgebirge: { name: 'Kammgebirge', anchor: 'eingang' },
  daemmermoor: { name: 'Dämmermoor', anchor: 'eingang' },
  stollen: { name: 'Probestollen', anchor: 'eingang' },
};

export function journalActors(actors, actorId) {
  return Object.entries(actors ?? {}).map(([id, actor]) => ({
    id,
    kind: id === actorId ? 'self' : 'other',
    name: id === actorId ? 'Du' : 'Andere Figur',
    pos: hasPos(actor.pos) ? actor.pos.map(Math.floor) : null,
  })).sort((a, b) => Number(b.id === actorId) - Number(a.id === actorId));
}

/** Der aktuell gültige Marker kommt aus dem Interpreter, auch nach einem Ruf an eine neue Stelle. */
export function journalPins({ actors, actorId, anchors, view }) {
  const sites = new Map();
  for (const { placeId, id, pos } of anchors ?? []) {
    if (!hasPos(pos)) continue;
    const site = SITES[placeId];
    if (!sites.has(placeId) || id === site?.anchor) {
      sites.set(placeId, { id: placeId, kind: 'place', name: site?.name ?? label(placeId), pos });
    }
  }
  const goal = hasPos(view?.mark) ? [{ id: 'goal', kind: 'goal', name: view.agree === 'start' ? 'Story-Stein' : view.title, pos: view.mark }] : [];
  if (hasPos(view?.partnerMark)) goal.push({ id: 'partnerMark', kind: 'goal', name: 'Zweite Station', pos: view.partnerMark });
  const figures = journalActors(actors, actorId);
  const proposal = (view?.agree === 'start' ? figures : []).flatMap(({ id, name }) => {
    const pos = view.votes?.relocate?.[id];
    return hasPos(pos) ? [{ id, kind: 'proposal', name: `${name} · Rufziel`, pos }] : [];
  });
  return [...sites.values(), ...figures.filter(({ pos }) => pos), ...goal, ...proposal];
}

export function journalHistory(chapters, records) {
  return Object.values(chapters ?? {}).flatMap((chapter) => {
    const record = records?.story?.[chapter.id];
    if (!record) return [];
    const complete = record.step === chapter.steps.at(-1)?.id;
    const steps = chapter.steps.filter(({ id, next }) => record.done?.includes(id) || (complete && next === null));
    return steps.length ? [{ id: chapter.id, name: chapter.name, complete, steps }] : [];
  });
}

function mapCard(pins) {
  const min = [Math.min(...pins.map(({ pos }) => pos[0])) - 4, Math.min(...pins.map(({ pos }) => pos[2])) - 4];
  const max = [Math.max(...pins.map(({ pos }) => pos[0])) + 4, Math.max(...pins.map(({ pos }) => pos[2])) + 4];
  const percent = (coordinate, i) => `${8 + 84 * (coordinate - min[i]) / Math.max(1, max[i] - min[i])}%`;
  const pin = (kind, props = {}) => h('i.glim-journal-pin', { 'aria-hidden': 'true', dataset: { kind }, ...props });
  return h('section.glim-inset.glim-journal-card', {},
    h('h3', 'Karte des Tals'),
    pins.length ? [
      h('div.glim-journal-map', { 'aria-hidden': 'true' }, h('span.glim-journal-north', '↑ N'),
        pins.map(({ kind, pos }) => pin(kind, { dataset: { kind, pos: pos.join(',') }, style: { left: percent(pos[0], 0), top: percent(pos[2], 1) } }))),
      h('ul.glim-journal-legend', { 'aria-label': 'Orte und Positionen · X / Höhe / Z' }, pins.map(({ kind, name, pos }) =>
        h('li', { dataset: { kind } }, h('span', {}, pin(kind), name), h('small', coords(pos))))),
    ] : h('p', 'Keine Orte eingetragen.'));
}

function historyCard(history, opened, onToggle, recap) {
  return h('section.glim-inset.glim-journal-card', {},
    h('h3', recap ? 'Erlebnisse wiederholen' : 'Wo waren wir?'),
    history.length ? history.map(({ id, name, complete, steps }) => {
      const details = h('details', { open: opened.has(id) }, h('summary', { dataset: { key: `history-${id}` } }, name, complete ? ' · abgeschlossen' : ''),
        h('ol.glim-journal-memory', {}, steps.map(({ title, text }) => h('li', {}, h('h4', title), h('p', text.both)))));
      details.querySelector('summary').addEventListener('click', () => onToggle(id, !details.open));
      return details;
    }) : h('p', 'Eure abgeschlossenen Stationen erscheinen hier.'));
}

export function mountJournal(root, { onAct = () => {}, onClose = () => {}, onForm = () => {}, onGift = () => {} } = {}) {
  const button = (text, key, props) => h('button', { type: 'button', dataset: { key }, ...props }, text);
  const body = h('div.glim-journal-body');
  const feedback = h('p.glim-journal-feedback', { role: 'status' });
  const closeButton = button('×', 'close', { 'aria-label': 'Tagebuch schließen', onclick: () => close(true) });
  const tabs = new Map([['chapter', 'Kapitel'], ['map', 'Karte'], ['history', 'Verlauf']].map(([key, name]) => [
    key, button(name, `tab-${key}`, { onclick: () => select(key) }),
  ]));
  const dialog = h('div.glim-board.glim-journal-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tagebuch' },
    h('header.glim-journal-head', {}, h('h2', 'Tagebuch'), closeButton),
    h('nav', { 'aria-label': 'Tagebuchseiten' }, [...tabs.values()]), body, feedback);
  const el = h('div.glim-journal', { hidden: true, dataset: { glimUi: '', view: 'journal', open: 'false' } }, dialog);
  root.append(el);

  let page = 'chapter';
  let data = {};
  let release;
  let previousFocus;
  let signature;
  let disposed = false;
  let recap = false;
  const opened = new Set();
  const isOpen = () => !el.hidden;

  const voteText = (value) => value === true ? 'Zugestimmt' : typeof value === 'string' ? label(value) : hasPos(value) ? coords(value) : 'Offen';
  const votes = (figures, values = {}, name = 'Zustimmungen') => h('ul.glim-journal-votes', { 'aria-label': name },
    figures.map(({ id, kind, name }) => h('li', { dataset: { who: kind, voted: String(Object.hasOwn(values, id)) } },
      h('b', name), voteText(values[id]))));
  const act = (text, key, kind, payload, props) => button(text, key, { onclick: () => onAct(kind, payload), ...props });

  function stoneCard(view, figures, target, payload) {
    const values = view.votes?.relocate;
    const own = values?.[data.actorId];
    const other = values?.[figures.find(({ kind }) => kind === 'other')?.id];
    const agree = (text, key, pos, props) => act(text, key, 'story.agree', { ...payload, purpose: 'relocate', target: pos }, props);
    return h('section.glim-inset.glim-journal-card', {}, h('h4', 'Story-Stein hierher rufen'),
      h('p.glim-journal-small', 'Visiere vor dem Öffnen eine freie Zelle auf festem Boden in eurer gemeinsamen Reichweite an.'),
      votes(figures, values, 'Vorschläge für den neuen Story-Stein'),
      h('div.glim-journal-actions', {}, agree('Anvisierten Platz vorschlagen', 'relocate', target,
        { disabled: !hasPos(target), 'aria-pressed': String(Boolean(same(own, target))) }),
      hasPos(other) ? agree('Platz der anderen übernehmen', 'relocate-other', other, { class: 'main' }) : null),
      hasPos(target) ? h('p.glim-journal-small', `Anvisierter Platz ${coords(target)}`) : null);
  }

  function progression(view, figures, target) {
    const payload = { chapterId: view.chapterId, stepId: view.id };
    const purpose = view.agree;
    const common = h('section.glim-inset.glim-journal-card', {},
      h('h3', view.title), h('p.glim-journal-caption', view.chapterName), h('p', view.text));
    if (purpose === 'start' || purpose === 'step') {
      const values = view.votes?.[purpose];
      common.append(votes(figures, values), h('div.glim-journal-actions', {}, act(
        purpose === 'start' ? 'Kapitel beginnen' : 'Zustimmen', 'agree', 'story.agree', { ...payload, purpose },
        { class: 'main', 'aria-pressed': String(values?.[data.actorId] === true) })));
    }
    if (purpose === 'stations') {
      const current = view.votes?.stations ?? {};
      const titles = { mark: 'Erste Station', partnerMark: 'Zweite Station' };
      common.append(votes(figures, Object.fromEntries(Object.entries(current).map(([id, station]) => [id, titles[station]]))),
        h('div.glim-journal-actions', {}, Object.entries(titles).map(([station, name]) =>
          act(`${name} bedienen · ${coords(view[station])}`, station, 'story.agree', { ...payload, purpose, station },
            { 'aria-pressed': String(current[data.actorId] === station) }))));
    }
    if (purpose === 'encounter' && view.encounter) {
      const fight = view.encounter;
      if (view.peaceful) {
        const values = view.votes?.riddle;
        common.append(h('h4', view.chapterId === 'altwald' ? 'Wie helft ihr den Wurzeln?' : 'Welche Antwort wählt ihr?'), votes(figures, values, 'Eure Antworten'),
          h('div.glim-journal-actions', {}, fight.choices.map((choice) => act(label(choice), `riddle-${choice}`, 'story.agree',
            { ...payload, purpose: 'riddle', choice }, { 'aria-pressed': String(values?.[data.actorId] === choice) }))));
      } else {
        const ownTurn = fight.last !== data.actorId;
        common.append(h('p', {}, `Treffer ${fight.hits} von ${fight.requiredHits}. `, ownTurn ? 'Du bist dran.' : 'Die andere Figur ist dran.'),
          h('div.glim-journal-actions', {}, act('Wächter treffen', 'strike', 'story.strike', payload, { disabled: !ownTurn, class: 'main' })));
      }
    }
    return purpose === 'start' ? [common, stoneCard(view, figures, target, payload)] : common;
  }

  function settings(abilities, peaceful, formActive) {
    const gifts = { wasserform: 'Wasserform', steinruf: 'Steinruf', lichtsaat: 'Lichtsaat' };
    return h('section.glim-inset.glim-journal-card', {},
      h('div.glim-journal-progress', {}, h('h4', 'Spielweise'),
        act('Friedlich', 'peaceful', 'story.peaceful', { enabled: !peaceful },
          { role: 'switch', 'aria-checked': String(peaceful) })),
      h('h4', 'Gaben'), h('ul.glim-journal-gifts', {}, [['thread', 'Glimmerfaden'], ['formstab', 'Formstab'], ...Object.entries(gifts)].map(([id, name]) =>
        h('li', { dataset: { ability: id, unlocked: String(Boolean(abilities?.[id])) } }, name,
          h('b', abilities?.[id] ? 'Freigeschaltet' : 'Noch verborgen')))),
      abilities?.formstab ? h('div.glim-journal-actions', {}, button(formActive ? 'Formstab ablegen' : 'Formstab benutzen',
        'formstab', { 'aria-pressed': String(Boolean(formActive)), onclick: () => onForm() })) : null,
      h('div.glim-journal-actions', {}, Object.entries(gifts).filter(([id]) => abilities?.[id]).map(([id, name]) =>
        button(name + (data.gift === id ? ' ablegen' : ' benutzen'), id,
          { 'aria-pressed': String(data.gift === id), onclick: () => onGift(id) }))));
  }

  function render() {
    const { view, actors, actorId, records, chapters, anchors, target } = data;
    const peaceful = view?.peaceful ?? data.peaceful ?? false;
    const message = data.feedback || '';
    if (feedback.textContent !== message) feedback.textContent = message;
    for (const [key, tab] of tabs) tab.setAttribute('aria-pressed', String(page === key));
    const pins = page === 'map' ? journalPins({ view, actors, actorId, anchors }) : null;
    const history = page === 'history' ? journalHistory(chapters, records) : null;
    const figures = page === 'chapter' ? journalActors(actors, actorId).map(({ id, kind, name }) => ({ id, kind, name })) : null;
    const next = JSON.stringify([page, pins, history, figures, page === 'chapter' && [view, target, peaceful, data.formActive, data.gift, records?.ability]]);
    if (signature === next) return;
    signature = next;
    const focus = body.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const scroll = body.scrollTop;
    const content = page === 'map' ? mapCard(pins)
      : page === 'history' ? historyCard(history, opened, (id, on) => on ? opened.add(id) : opened.delete(id), recap)
      : [view ? progression(view, figures, target) : h('section.glim-inset.glim-journal-card', {}, h('h3', 'Kein offenes Kapitel')),
        settings(records?.ability, peaceful, data.formActive)];
    body.replaceChildren(...[content].flat(2));
    if (focus) {
      const match = [...body.querySelectorAll('[data-key]')].find((item) => item.dataset.key === focus && !item.disabled);
      (match ?? tabs.get(page)).focus({ preventScroll: true });
    }
    body.scrollTop = scroll;
  }

  function select(key) {
    page = key;
    body.scrollTop = 0;
    render();
  }

  function close(user = false) {
    if (!isOpen()) return;
    el.hidden = true;
    el.dataset.open = 'false';
    release?.();
    release = null;
    previousFocus?.focus?.({ preventScroll: true });
    previousFocus = null;
    if (user) onClose();
  }

  function open(nextData) {
    if (disposed) return;
    data = nextData ?? {};
    if (isOpen()) { render(); return; }
    previousFocus = document.activeElement;
    recap = Boolean(data.recap);
    page = recap ? 'history' : 'chapter';
    if (recap) journalHistory(data.chapters, data.records).forEach(({ id }) => opened.add(id));
    el.hidden = false;
    el.dataset.open = 'true';
    signature = null;
    render();
    body.scrollTop = 0;
    tabs.get(page).focus();
    release = panelKeys(el, (event) => {
      if (event.key === 'Escape') { close(true); return true; }
      if (event.key !== 'Tab') return arrowFocus(dialog, event.key);
      const focusable = [...dialog.querySelectorAll('button:not(:disabled), summary')];
      const first = focusable[0];
      const last = focusable.at(-1);
      const current = document.activeElement;
      if (!dialog.contains(current) || (event.shiftKey ? current === first : current === last)) {
        (event.shiftKey ? last : first)?.focus();
        return true;
      }
      return false;
    });
  }

  return {
    open,
    update(nextData) { if (isOpen()) { data = nextData ?? {}; render(); } },
    close: () => close(),
    isOpen,
    dispose() { close(); disposed = true; el.remove(); },
  };
}
