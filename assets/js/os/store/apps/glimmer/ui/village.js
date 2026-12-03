// Dorf-Dialog. Zeigt bestätigte Daten an und übergibt Aktionen an play.js.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { arrowFocus, panelKeys, thingDef } from './hud.js';
import { itemSvg, swatchStyle } from './item-icons.js';
import { personDef } from '../content/people/index.js';
import { LOOKS } from '../content/looks.js';
import { coinsText } from './panels.js';

style('glimmer-village-panel', `
.glim-village-face { display: grid; width: 52px; height: 52px; padding: 3px; flex: none; align-items: end;
  background: #455e51; box-shadow: inset 2px 2px #8a9b79, inset -2px -2px #293e33; }
.glim-village-face[hidden] { display: none; }
.glim-village .glim-pan-box { width: min(620px, 100%); }
.glim-village .glim-pan-head { flex-wrap: wrap; }
.glim-village .glim-pan-head h2 { flex: 1 1 8rem; }
.glim-village p { margin: 0; overflow-wrap: anywhere; }
.glim-village .glim-village-card { display: grid; gap: 8px; padding: 12px; border-radius: 14px; background: rgba(0,0,0,.2); }
.glim-village .glim-village-card h3 { margin: 0; }
.glim-village .glim-village-details { color: #e6d9bb; }
.glim-village .glim-village-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.glim-village .glim-village-actions button { padding: 6px 12px; }
.glim-village .glim-village-shop { display: grid; gap: 8px; }
.glim-village .glim-village-shop .glim-pan-tabs button { flex: 1; }
.glim-village .glim-village-offer { display: grid; gap: 3px; align-content: center; overflow-wrap: anywhere; }
.glim-village .glim-village-offer small { color: #e6d9bb; }
.glim-village .glim-village-status:empty { display: none; }
.glim-village .glim-village-status { color: #ffe2a6; }
`);

const CLOSED_TEXT = Object.freeze({
  nothing_there: 'Der Laden ist zurzeit geschlossen.',
  out_of_reach: 'Geht näher heran, um zu handeln.',
});

// Das Porträt verwendet Frisur und Farben der Figur, die am Dorfweg steht.
function portrait(look) {
  const part = (d, field) => `<path d="${d}" fill="rgb(${LOOKS[field][look[field]].join(' ')})"/>`;
  const hair = {
    lang: 'M3 5h10v8h-2V7H5v6H3z', bob: 'M3 4h10v6h-2V6H5v4H3z',
    dutt: 'M7 1h4v3H7z', zopf: 'M11 5h2v8h-2z', locken: 'M3 4h10v3h-2V6H8v1H6V6H3z',
    kappe: 'M3 4h11v2H3z',
  };
  return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">`
    + part('M2 14h2v-2h8v2h2v2H2z', 'topColor')
    + part('M7 10h3v3H7zM4 4h8v6h-1v1H5v-1H4z', 'skin')
    + (look.hair === 'glatze' ? '' : part('M4 3h7v1h1v2H7V5H5v2H4z' + (hair[look.hair] || ''), 'hairColor'))
    + part('M6 7h1v1H6zM10 7h1v1h-1z', 'eyes') + '</svg>';
}

export function mountVillagePanel(root, { blocks, onAct = () => {}, onClose = () => {} } = {}) {
  const title = h('h2');
  const face = h('span.glim-village-face', { hidden: true, 'aria-hidden': 'true' });
  const purse = h('span.glim-pan-purse');
  const closeButton = h('button', { type: 'button', 'aria-label': 'Dorf-Dialog schließen', dataset: { act: 'close' } }, '×');
  const body = h('div.glim-pan-body');
  const notice = h('p.glim-village-status', { role: 'status' });
  const box = h('div.glim-pan-box', { role: 'dialog', 'aria-modal': 'true' },
    h('header.glim-pan-head', {}, face, title, purse, closeButton), body, notice);
  const el = h('div.glim-pan.glim-village', { hidden: true, dataset: { glimUi: '', view: 'village', open: 'false' } }, box);
  root.append(el);

  let data;
  let view = 'buy';
  let release;
  let disposed = false;
  let signature = '';
  let previousFocus;
  const defOf = (id) => thingDef(blocks, id);
  const itemName = (id) => defOf(id)?.name || id;
  const itemCount = (id) => data.items?.[id] || 0;
  const amountText = ({ itemId, count }) => `${count} × ${itemName(itemId)}`;
  const button = (label, kind, payload, disabled = false, main = false) => h('button', {
    type: 'button', disabled, class: main ? 'main' : '',
    dataset: { key: [kind, payload.itemId || ''].join(':') },
    onclick: () => onAct(kind, payload),
  }, label);

  function conversationCard(conversation) {
    const { id: personId, role, text, gift, reputation } = conversation;
    return h('section.glim-village-card', {},
      h('p.glim-village-details', {}, [role, `Gemeinsamer Ruf ${reputation}`].filter(Boolean).join(' · ')),
      h('p', {}, text),
      h('div.glim-village-actions', {},
        button('Reden', 'village.talk', { personId }, false, true),
        gift?.itemId ? button(`${itemName(gift.itemId)} schenken`, 'village.gift',
          { personId, itemId: gift.itemId }, itemCount(gift.itemId) < 1) : null));
  }

  function questCard(personId, quest, blueprint) {
    const { request, reward, stage } = quest;
    const complete = stage === 'completed';
    return h('section.glim-village-card', {},
      h('h3', {}, quest.title),
      h('p', {}, complete ? (quest.done || 'Auftrag abgeschlossen.') : quest.text),
      blueprint ? h('p.glim-village-details', {}, blueprint) : null,
      complete ? null : [
        request ? h('p.glim-village-details', {}, `Benötigt ${amountText(request)}`) : null,
        reward ? h('p.glim-village-details', {}, `Belohnung ${amountText(reward)}`) : null,
        h('div.glim-village-actions', {},
          stage === 'accepted'
            ? button('Auftrag abschließen', 'village.quest.complete', { personId }, !request || itemCount(request.itemId) < request.count)
            : button('Auftrag annehmen', 'village.quest.accept', { personId })),
      ]);
  }

  function shopOffer(offer) {
    const { itemId, price, requiredReputation, locked } = offer;
    const buying = view === 'buy';
    const affordable = (data.coins ?? 0) >= price;
    const detail = locked ? `Ab Ruf ${requiredReputation}`
      : buying && !affordable ? 'Zu wenig Münzen'
        : buying ? '' : `${itemCount(itemId)} im Inventar`;
    const def = defOf(itemId);
    const icon = def ? h('span.glim-pan-sw', { 'aria-hidden': 'true', html: itemSvg(def), style: swatchStyle(def) }) : null;
    return button([
      icon,
      h('span.glim-village-offer', {}, h('b', {}, itemName(itemId)), h('span', {}, coinsText(price)),
        detail ? h('small', {}, detail) : null),
    ], `shop.${view}`, { personId: data.shop.personId, itemId, count: 1 },
    locked || (buying ? !affordable : itemCount(itemId) < 1));
  }

  function shopCard(shop) {
    const tabs = h('div.glim-pan-tabs', { role: 'group', 'aria-label': 'Handelsrichtung' });
    for (const [kind, label] of [['buy', 'Kaufen'], ['sell', 'Verkaufen']]) {
      tabs.append(h('button', {
        type: 'button', 'aria-pressed': String(view === kind), class: view === kind ? 'main' : '',
        dataset: { key: kind },
        onclick: () => { view = kind; render(); },
      }, label));
    }
    const offers = shop[view] || [];
    return h('section.glim-village-card.glim-village-shop', {},
      h('h3', {}, shop.name),
      h('p', {}, shop.closed ? CLOSED_TEXT[shop.closed] || 'Handel ist hier zurzeit nicht möglich.' : shop.greeting),
      shop.closed ? null : [tabs, offers.length
        ? h('div.glim-pan-list', { 'aria-label': view === 'buy' ? 'Waren kaufen' : 'Waren verkaufen' }, offers.map(shopOffer))
        : h('p.glim-village-details', {}, 'Hier gibt es gerade keine Angebote.')]);
  }

  function festivalCard(festival) {
    return h('section.glim-village-card', {}, data.conversation ? h('h3', {}, festival.name) : null, h('p', {}, festival.description),
      data.festivalParticipated ? h('p.glim-village-details', {}, 'Ihr habt bereits mitgefeiert.')
        : h('div.glim-village-actions', {}, button('Mitfeiern', 'village.festival', {})));
  }

  function render() {
    const { conversation, shop, festival } = data;
    const next = JSON.stringify([view, conversation, shop, festival, data.blueprint, data.festivalParticipated, data.items, data.coins]);
    if (notice.textContent !== (data.notice || '')) notice.textContent = data.notice || '';
    if (next === signature) return;
    signature = next;
    const focus = document.activeElement;
    const focusKey = body.contains(focus) ? focus.dataset.key : null;
    const scrollTop = body.scrollTop;

    const label = conversation?.name || festival?.name || 'Lindhain';
    if (face.dataset.person !== (conversation?.id || '')) {
      const look = personDef(conversation?.id)?.look;
      face.dataset.person = conversation?.id || '';
      face.hidden = !look;
      face.innerHTML = look ? portrait(look) : '';
    }
    title.textContent = label;
    box.setAttribute('aria-label', label);
    purse.textContent = coinsText(data.coins ?? 0);
    purse.hidden = !shop;
    body.replaceChildren(
      ...[
        conversation && conversationCard(conversation),
        conversation?.quest && questCard(conversation.id, conversation.quest, data.blueprint),
        festival && festivalCard(festival),
        shop && shopCard(shop),
      ].filter(Boolean),
    );
    body.scrollTop = scrollTop;
    if (focusKey) {
      const match = [...body.querySelectorAll('button:not(:disabled)')].find((item) => item.dataset.key === focusKey);
      (match || body.querySelector('button:not(:disabled)') || closeButton).focus({ preventScroll: true });
    }
  }

  function hide(user) {
    if (!data) return;
    data = undefined;
    signature = '';
    release?.();
    release = undefined;
    el.hidden = true;
    el.dataset.open = 'false';
    body.replaceChildren();
    notice.textContent = '';
    if (previousFocus?.isConnected && !el.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = undefined;
    if (user) onClose();
  }

  function onKey(e) {
    if (e.key === 'Escape') { hide(true); return true; }
    if (e.key !== 'Tab') return arrowFocus(box, e.key);
    const focusable = [...box.querySelectorAll('button:not(:disabled)')];
    const current = focusable.indexOf(document.activeElement);
    const next = current === -1 && e.shiftKey ? focusable.length - 1
      : (current + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
    focusable[next]?.focus();
    return true;
  }

  closeButton.addEventListener('click', () => hide(true));
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === el) hide(true);
  });
  for (const type of ['pointerdown', 'pointerup', 'wheel']) el.addEventListener(type, (e) => e.stopPropagation());
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    open(next) {
      if (disposed || !next) return;
      if (!data) previousFocus = document.activeElement;
      data = next;
      view = 'buy';
      body.scrollTop = 0;
      el.hidden = false;
      el.dataset.open = 'true';
      release ??= panelKeys(el, onKey);
      render();
      (body.querySelector('button:not(:disabled)') || closeButton).focus({ preventScroll: true });
    },
    update(next) {
      if (!data || !next) return;
      data = { ...data, ...next };
      render();
    },
    close: () => hide(false),
    isOpen: () => !!data,
    dispose() {
      hide(false);
      disposed = true;
      el.remove();
    },
  };
}
