// Dorf-Dialog. Zeigt bestätigte Daten an und übergibt Aktionen an play.js.
//
// mountVillagePanel(root, { blocks, onAct(kind, payload), onClose }) → { open(data), update(data), close, isOpen, dispose }
// Laden: Tippen auf eine Ware (data-key 'shop.<buy|sell>:<Ware>') wählt sie, der Kasten darunter hat Mengenwahl und Knopf (data-act
// 'trade'). Erst der Knopf meldet shop.buy oder shop.sell { personId, itemId, count }, einmal je Tipp. Kaufen geht bis 20 Stück auf
// einmal, Kleidung nur einzeln, Verkaufen bis zum Bestand. Die Ware bleibt danach gewählt. Wurzel data-sel und data-count.
// data = { conversation?, blueprint?, festival?, shop?, items, coins, notice? }
//   conversation.side   SideView aus villageConversation (sim/village.js): Karte der Nebengeschichte, sobald sie an der Reihe ist.
//                       Schritt choose: je Antwort ein Knopf (data-choice), die eigene Wahl ist gedrückt. data.names = { self, other }.
//                       Aktion village.side { personId, stepId }.
//   conversation.talkOpen   false: Der Knopf „Reden“ ruht und heißt „Heute schon geredet“ (G8).
//   conversation.giftOpen   false: Diese Woche gab es schon ein Geschenk, die Knöpfe ruhen und ein Satz sagt es (G23).
//   festival.after      Fassung des Folgejahrs aus villageFestival(tick, records): Name, Gabe und Vermerk.
//   festival.share      festShare aus sim/village.js: eigener Beitrag, was noch fehlt, Auswahl oder Leihgabe (G21) · festival.here  am Platz, sonst ohne Knöpfe
//   data.wishes         { open, fund?, line? } (G25): Wünsche zum Erfüllen, bei Hedda alle, sonst der eigene. fund und line nur bei Hedda (villageWishes, fundLine)
//   conversation        Texte kommen mit Anrede gefüllt aus villageConversation (7N). Ein Text, der doch noch Anredestellen
//                       trägt (etwa ein Festtext), wird hier ohne Namen gefüllt, damit nie Platzhalter zu sehen sind.
//   Kleidung (7N)       Angebote item.wear.<id> (Kleiderschrank in content/looks.js) tragen den Hinweis, dass man sie im
//                       Figuren-Editor anzieht; ein Stück, das die Welt schon geöffnet hat, sagt das ([data-wear]).
//   data.shared         { [Sache]: Zahl } aus beiden Taschen, für „Benötigt …“ (H2). Fehlt es, gilt die eigene Tasche.
//   data.records        wahlfrei: Datensätze der Welt, damit der Laden geöffnete Kleidung erkennt.
//   data.stalls         freie Plätze an den Trögen: Tiere sagen vor dem Kauf, wo sie wohnen und ob dort Platz ist.
//   data.day            Spieltag: Saat und Gerichte tragen den Satz aus ui/item-info.js. Passt eine Saat nicht, steht er immer da.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { arrowFocus, panelKeys, thingDef } from './hud.js';
import { patch, runs } from './patch.js';
import { itemSvg, swatchStyle } from './item-icons.js';
import { addressText, personDef } from '../content/people/index.js';
import { LOOKS, openKeys, pieceOfItem } from '../content/looks.js';
import { COUNT_MAX, coinsText, stepTo, stepper } from './panels.js';
import { itemInfo } from './item-info.js';
import { MAX_COUNT } from '../sim/trade.js';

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
.glim-village small.miss { color: #ffb3a6; }
.glim-village .glim-village-pick { box-sizing: border-box; min-height: 112px; }
.glim-village .glim-village-pick[hidden] { display: none; }
/* Wenig Höhe: Erst mit einer gewählten Ware bleibt der Kasten unten stehen, sonst verdeckte er Knöpfe der rollenden Tafel. */
@container (max-height: 480px) { .glim-village .glim-village-pick { min-height: 0; }
  .glim-village:not([data-sel=""]) .glim-village-pick { position: sticky; bottom: 0; }
  .glim-village:not([data-sel=""]) .glim-pan-box { scroll-padding-bottom: 120px; } }
.glim-village .glim-village-wish { display: grid; gap: 6px; }
.glim-village .glim-village-wish + .glim-village-wish { padding-top: 10px; border-top: 2px solid rgba(0,0,0,.25); }
.glim-village .glim-village-fund { width: 100%; height: 12px; accent-color: #ffd678; }
.glim-village .glim-village-status:empty { display: none; }
.glim-village .glim-village-status { color: #ffe2a6; }
.glim-village .glim-village-side, .glim .glim-village .glim-village-side { border-color: #8f7445;
  box-shadow: inset 0 0 0 2px #6d5734, inset 3px 3px #202921, inset -3px -3px #617061; }
.glim .glim-village .glim-village-side[data-stage="locked"] { border-color: #29352e; box-shadow: var(--well); }
.glim-village .glim-village-side h3 small { display: block; font-size: .8em; font-weight: normal; color: #ffd678; }
.glim-village .glim-village-steps { display: flex; gap: 4px; margin: 0; padding: 0; list-style: none; }
.glim-village .glim-village-steps li { width: 18px; height: 6px; background: #293e33; box-shadow: inset 1px 1px #1c2a23; }
.glim-village .glim-village-steps li[data-done="true"] { background: #ffd678; box-shadow: inset -1px -1px #c99a3a; }
.glim-village .glim-village-steps li[data-current="true"] { background: #8a9b79; }
`);

const CLOSED_TEXT = Object.freeze({
  nothing_there: 'Der Laden ist zurzeit geschlossen.',
  out_of_reach: 'Geht näher heran, um zu handeln.',
});

// Das Porträt verwendet Frisur und Farben der Figur, die am Dorfweg steht.
export function portrait(look) {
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
  const pick = h('div.glim-pan-sel.glim-village-pick', { hidden: true });
  const notice = h('p.glim-village-status', { role: 'status' });
  const box = h('div.glim-pan-box', { role: 'dialog', 'aria-modal': 'true' },
    h('header.glim-pan-head', {}, face, title, purse, closeButton), body, pick, notice);
  const el = h('div.glim-pan.glim-village', { hidden: true, dataset: { glimUi: '', view: 'village', open: 'false', sel: '', count: '' } }, box);
  root.append(el);

  let data;
  let view = 'buy';
  let sel = null;                 // gewählte Ware des Bereichs view
  let count = 1;
  let release;
  let disposed = false;
  let signature = '';
  let previousFocus;
  const defOf = (id) => thingDef(blocks, id);
  const itemName = (id) => defOf(id)?.name || id;
  const itemCount = (id) => data.items?.[id] || 0;
  const teamCount = (id) => (data.shared ?? data.items)?.[id] || 0;
  const needText = ({ itemId, count }) => `Benötigt ${itemName(itemId)} ×${count} · ihr habt zusammen ${teamCount(itemId)}`;
  const amountText = ({ itemId, count }) => `${count} × ${itemName(itemId)}`;
  const button = (label, kind, payload, disabled = false, main = false) => runs(h('button', {
    type: 'button', disabled, class: main ? 'main' : '',
    dataset: { key: [kind, payload.itemId || ''].join(':') },
  }, label), { click: () => onAct(kind, payload) });

  function conversationCard(conversation) {
    const { id: personId, role, text, gift, alsoLikes, reputation, talkOpen, giftOpen, name } = conversation, given = giftOpen === false;
    return h('section.glim-village-card', { dataset: { id: 'talk' } },
      h('p.glim-village-details', {}, [role, `Gemeinsamer Ruf ${reputation}`].filter(Boolean).join(' · ')),
      h('p', { dataset: { talk: personId } }, addressText(text)),
      h('div.glim-village-actions', {},
        talkOpen === false ? button('Heute schon geredet', 'village.talk', { personId }, true) : button('Reden', 'village.talk', { personId }, false, true),
        [gift, alsoLikes].filter((like) => like?.itemId).map(({ itemId }) => button(`${itemName(itemId)} schenken`, 'village.gift',
          { personId, itemId }, given || itemCount(itemId) < 1))),
      given ? h('p.glim-village-details', { dataset: { gift: 'given' } }, `Diese Woche habt ihr ${name} schon beschenkt.`) : null);
  }

  function questCard(personId, quest, blueprint) {
    const { request, reward, stage } = quest;
    const complete = stage === 'completed';
    return h('section.glim-village-card', { dataset: { id: 'quest' } },
      h('h3', {}, complete ? `${quest.title} · erledigt` : quest.title),
      complete ? null : h('p', {}, quest.text),
      blueprint ? h('p.glim-village-details', {}, blueprint) : null,
      complete ? null : [
        request ? h('p.glim-village-details', {}, needText(request)) : null,
        reward ? h('p.glim-village-details', {}, `Belohnung ${amountText(reward)}`) : null,
        h('div.glim-village-actions', {},
          stage === 'accepted'
            ? button('Auftrag abschließen', 'village.quest.complete', { personId }, !request || teamCount(request.itemId) < request.count)
            : button('Auftrag annehmen', 'village.quest.accept', { personId })),
      ]);
  }

  const STEP_LABEL = { talk: 'Zuhören', bring: 'Übergeben', together: 'Gemeinsam dabei sein' };

  const labelOf = (step, choice) => step.choices.find((c) => c.id === choice)?.label;
  /** Wahl zu zweit (G22): Beide wählen für sich, erst dieselbe Antwort zählt. */
  function choiceRow(personId, step) {
    const { mine, theirs, choices } = step, other = data.names?.other || 'Die andere';
    const line = mine && theirs ? `Du: „${labelOf(step, mine)}“ · ${other}: „${labelOf(step, theirs)}“. Einigt euch.`
      : mine ? `Du hast gewählt. ${other} muss dasselbe wählen.` : theirs ? `${other} hat gewählt: „${labelOf(step, theirs)}“.` : 'Wählt beide dasselbe, dann gilt es.';
    return [h('p.glim-village-details', { dataset: { id: 'votes' } }, line),
      h('div.glim-village-actions', {}, choices.map(({ id, label }) => runs(h('button', {
        type: 'button', class: mine === id ? 'is-sel' : 'main', 'aria-pressed': String(mine === id), dataset: { key: `village.side:${id}`, choice: id },
      }, label), { click: () => onAct('village.side', { personId, stepId: step.id, choice: id }) })))];
  }

  // Nebengeschichte: gesperrt (Ruf), aktueller Schritt oder Abschluss.
  function sideCard(personId, name, side) {
    const { stage, step, reward, count, index } = side;
    const steps = h('ol.glim-village-steps', { 'aria-hidden': 'true' },
      Array.from({ length: count }, (_, i) => h('li', {
        dataset: { done: String(stage === 'completed' || i < index - 1), current: String(stage === 'active' && i === index - 1) },
      })));
    const head = h('h3', {}, h('small', {}, 'Nebengeschichte'), side.title);
    if (stage === 'locked') {
      return h('section.glim-village-card.glim-village-side', { dataset: { id: 'side', stage } }, head,
        h('p', {}, `${name} hat noch etwas auf dem Herzen.`),
        h('p.glim-village-details', {}, `Ab gemeinsamem Ruf ${side.requiredReputation}`));
    }
    if (stage === 'completed') {
      return h('section.glim-village-card.glim-village-side', { dataset: { id: 'side', stage } }, head, steps, h('p', {}, side.text),
        h('p.glim-village-details', {}, `Abgeschlossen · Belohnung ${amountText(reward)} erhalten`));
    }
    const request = step.kind === 'bring' ? step.request : null;
    const missing = request && teamCount(request.itemId) < request.count;
    return h('section.glim-village-card.glim-village-side', { dataset: { id: 'side', stage, step: step.id } }, head, steps,
      h('p', {}, step.text),
      h('p.glim-village-details', {}, `Schritt ${index} von ${count}`),
      request ? h('p.glim-village-details', {}, needText(request)) : null,
      step.kind === 'together' ? h('p.glim-village-details', {}, `Kommt dafür beide nah zu ${name}.`) : null,
      index === count ? h('p.glim-village-details', {}, `Belohnung ${amountText(reward)}`) : null,
      step.kind === 'choose' ? choiceRow(personId, step) : h('div.glim-village-actions', {},
        button(step.label || STEP_LABEL[step.kind] || 'Weiter', 'village.side', { personId, stepId: step.id }, !!missing, true)));
  }

  function shopOffer(offer) {
    const { itemId, price, requiredReputation, locked, rare } = offer;
    const buying = view === 'buy';
    const affordable = (data.coins ?? 0) >= price;
    const wear = buying ? pieceOfItem(itemId) : null;
    const worn = wear && wear.unlocks.every((key) => openKeys(data.records).has(key));
    const info = buying ? itemInfo(itemId, data) : { text: '', state: null };
    const warns = info.state === 'late' || info.state === 'off', animal = defOf(itemId)?.type === 'animal';
    const short = locked ? `Ab Ruf ${requiredReputation}`
      : buying && !affordable ? 'Zu wenig Münzen'
        : wear ? (worn ? 'Schon im Kleiderschrank' : 'Kleidung: im Figuren-Editor anziehen')
          : buying ? '' : `${itemCount(itemId)} im Inventar`;
    const told = !short || warns || animal ? info.text : '';
    const def = defOf(itemId);
    const icon = def ? h('span.glim-pan-sw', { 'aria-hidden': 'true', html: itemSvg(def), style: swatchStyle(def) }) : null;
    const on = sel === itemId;
    return runs(h('button', {
      type: 'button', disabled: !!locked || (!buying && !on && itemCount(itemId) < 1), 'aria-pressed': String(on),
      class: [on ? 'is-sel' : '', (buying ? !affordable : itemCount(itemId) < 1) || warns ? 'is-locked' : ''].filter(Boolean).join(' '),
      dataset: { key: `shop.${view}:${itemId}`, ...(wear ? { wear: worn ? 'open' : 'new' } : {}) },
    },
      icon,
      h('span.glim-village-offer', {}, h('b', {}, itemName(itemId)), h('span', {}, coinsText(price)),
        rare ? h('small', { dataset: { rare: '' } }, '„Davon gibt es genau eins. Also bis heute Abend.“') : null, short ? h('small', {}, short) : null, told ? h('small', { class: info.state === 'full' ? 'miss' : '' }, told) : null),
    ), { click: () => { sel = on ? null : itemId; count = 1; render(); if (sel) at(`shop.${view}:${sel}`)?.scrollIntoView({ block: 'nearest' }); } });
  }

  /** Gewählte Ware mit ihrer Höchstmenge (0: geht gerade nicht) oder null. */
  function picked() {
    const offer = sel && !data.shop?.closed && data.shop?.[view]?.find((x) => x.itemId === sel && !x.locked);
    if (!offer) return null;
    const max = view === 'sell' ? Math.min(MAX_COUNT, itemCount(sel)) : Math.min(pieceOfItem(sel) || offer.rare ? 1 : COUNT_MAX, Math.floor((data.coins ?? 0) / offer.price));
    return { ...offer, max };
  }
  function pickBox(offer) {
    if (!offer) return h('p', {}, view === 'buy' ? 'Wähle, was ihr kaufen wollt.' : 'Wähle, was ihr verkaufen wollt.');
    const { itemId, price, max } = offer;
    const def = defOf(itemId);
    const info = view === 'buy' ? itemInfo(itemId, data) : null;
    return [
      h('div.glim-pan-what', {}, def ? h('span.glim-pan-sw', { 'aria-hidden': 'true', html: itemSvg(def), style: swatchStyle(def) }) : null,
        h('div', {}, h('b', {}, itemName(itemId)), h('small', {}, `je ${coinsText(price)} · ${itemCount(itemId)} im Inventar`), info?.text ? h('small', { class: info.state === 'full' ? 'miss' : '' }, info.text) : null)),
      view === 'buy' && max < 1 ? h('p.miss', {}, 'Dafür reicht euer Geld nicht.') : null,
      h('div.glim-pan-do', {}, stepper(count, Math.max(1, max)),
        h('button.main', { type: 'button', dataset: { act: 'trade', item: itemId }, disabled: max < 1 },
          view === 'buy' ? 'Kaufen ' : 'Verkaufen ', h('small', {}, `· ${coinsText(price * count)}`))),
    ];
  }
  const at = (key) => [...body.querySelectorAll('button')].find((b) => b.dataset.key === key);
  function press(b) {
    const offer = data && picked();
    if (!b || b.disabled || !offer) return;
    if (b.dataset.act !== 'trade') { count = stepTo(b.dataset.act, count, Math.max(1, offer.max)); render(); return; }
    if (offer.max > 0) onAct(`shop.${view}`, { personId: data.shop.personId, itemId: offer.itemId, count: Math.min(count, offer.max) });
  }
  pick.addEventListener('click', (e) => press(e.target.closest('button')));

  function shopCard(shop) {
    const tabs = h('div.glim-pan-tabs', { role: 'group', 'aria-label': 'Handelsrichtung' });
    for (const [kind, label] of [['buy', 'Kaufen'], ['sell', 'Verkaufen']]) {
      tabs.append(runs(h('button', {
        type: 'button', 'aria-pressed': String(view === kind), class: view === kind ? 'main' : '',
        dataset: { key: kind },
      }, label), { click: () => { if (view !== kind) { view = kind; sel = null; count = 1; } render(); } }));
    }
    const offers = shop[view] || [];
    return h('section.glim-village-card.glim-village-shop', { dataset: { id: 'shop' } },
      h('h3', {}, shop.name),
      h('p', {}, shop.closed ? CLOSED_TEXT[shop.closed] || 'Handel ist hier zurzeit nicht möglich.' : shop.greeting),
      shop.closed ? null : [tabs, offers.length
        ? h('div.glim-pan-list', { 'aria-label': view === 'buy' ? 'Waren kaufen' : 'Waren verkaufen' }, offers.map(shopOffer))
        : h('p.glim-village-details', {}, 'Hier gibt es gerade keine Angebote.')]);
  }

  /** G25: offene Wünsche, bei Hedda dazu die Dorfkasse mit dem laufenden Vorhaben. */
  function wishCard({ open, fund }) {
    if (!open.length && !fund) return null;
    return h('section.glim-village-card', { dataset: { id: 'wishes' } }, h('h3', {}, fund ? 'Wünsche im Dorf' : 'Ein Wunsch'),
      open.length ? open.map((wish) => h('div.glim-village-wish', { dataset: { wish: wish.id } },
        h('p', {}, `${wish.text} Lohn: ${coinsText(wish.reward)}`),
        h('p.glim-village-details', {}, [needText(wish), wish.until].filter(Boolean).join(' · ')),
        h('div.glim-village-actions', {}, runs(h('button', { type: 'button', disabled: wish.have < wish.count, dataset: { key: `village.wish:${wish.n}` } }, 'Wunsch erfüllen'),
          { click: () => onAct('village.wish', { n: wish.n }) }))))
        : h('p', {}, 'Heute sind alle Wünsche erfüllt. Morgen hängen neue aus.'));
  }
  function fundCard({ fund, line }) {
    const coins = data.coins ?? 0, all = Math.min(fund.rest ?? 0, coins);
    const steps = [...[10, 100, 500].filter((n) => n < all), ...(all ? [all] : [])];
    return h('section.glim-village-card', { dataset: { id: 'fund', fund: fund.id ?? '' } },
      h('h3', {}, fund.id ? `Dorfkasse · ${fund.name}` : 'Dorfkasse'),
      h('p', {}, fund.id ? fund.text : 'Alles gebaut, was wir uns gewünscht haben. Die Kasse darf jetzt einfach leer sein.'),
      line ? h('p.glim-village-details', { dataset: { fund: 'line' } }, line) : null,
      fund.price ? h('progress.glim-village-fund', { max: fund.price, value: fund.coins, 'aria-label': line }) : null,
      fund.rest ? h('div.glim-village-actions', {}, steps.length ? steps.map((amount) => runs(h('button', { type: 'button', dataset: { key: `village.fund:${amount === all ? 'all' : amount}`, amount: String(amount) } },
        `${coinsText(amount)} ${amount === all ? (all === fund.rest ? '· der ganze Rest' : '· alles') : 'einzahlen'}`), { click: () => onAct('village.fund', { amount }) }))
        : h('p.glim-village-details', {}, 'Eure Kasse ist gerade leer.')) : null);
  }

  /** G21: Was fehlt, was man beitragen kann (nur am Platz) und was es gab. */
  function festivalCard(festival) {
    const { after, share, here } = festival;
    const open = share && !share.mine && !share.old && !share.shared;
    const picks = !open || !here ? [] : share.options.length
      ? share.options.map((itemId) => button(`${share.act}: ${itemName(itemId)}`, 'village.festival', { itemId }))
      : [button(share.lend.act, 'village.festival', {})];
    return h('section.glim-village-card', { dataset: { id: 'festival', festival: festival.id, after: String(!!after) } },
      data.conversation ? h('h3', {}, festival.name) : null, h('p', {}, addressText(festival.description)),
      after ? h('p.glim-village-details', {}, after.visited ? `Gemeinsame Gabe erhalten: je ${amountText(after.gift)}`
        : `Gemeinsame Gabe: je ${amountText(after.gift)} für euch beide`) : null,
      share?.missing ? h('p', { dataset: { fest: 'missing' } }, share.missing) : null,
      share?.shared || share?.old ? h('p.glim-village-details', { dataset: { fest: 'done' } }, share.shared ? 'Ihr habt zusammen gefeiert.' : 'Ihr habt bereits mitgefeiert.') : null,
      open && !here ? h('p.glim-village-details', {}, 'Bringt es zum Brunnen auf dem Marktplatz.') : null,
      picks.length ? h('div.glim-village-actions', {}, picks) : null);
  }

  function render() {
    const { conversation, shop, festival } = data;
    const offer = picked();
    if (!offer) sel = null;
    count = Math.max(1, Math.min(Math.max(1, offer?.max ?? 1), count));
    const next = JSON.stringify([view, sel, count, conversation, shop, festival, data.wishes, data.blueprint, data.names, data.items, data.coins, data.day, data.stalls]);
    if (notice.textContent !== (data.notice || '')) notice.textContent = data.notice || '';
    if (next === signature) return;
    signature = next;
    const focus = document.activeElement;
    const focusKey = body.contains(focus) ? focus.dataset.key : pick.contains(focus) ? focus.dataset.act : null;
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
    purse.hidden = !shop && !data.wishes?.fund;
    patch(body, [
      conversation && conversationCard(conversation),
      data.wishes && wishCard(data.wishes),
      data.wishes?.fund && fundCard(data.wishes),
      conversation?.side && sideCard(conversation.id, conversation.name, conversation.side),
      conversation?.quest && questCard(conversation.id, conversation.quest, data.blueprint),
      festival && festivalCard(festival),
      shop && shopCard(shop),
    ]);
    pick.hidden = !shop || !!shop.closed;
    patch(pick, pick.hidden ? [] : pickBox(offer));
    Object.assign(el.dataset, { sel: sel || '', count: sel ? String(count) : '' });
    if (body.scrollTop !== scrollTop) body.scrollTop = scrollTop;
    if (focusKey && (document.activeElement !== focus || focus.disabled)) {      // der Knopf ist weggefallen oder gesperrt
      const match = [...box.querySelectorAll('button:not(:disabled)')].find((item) => (item.dataset.key ?? item.dataset.act) === focusKey);
      (match || pick.querySelector('[data-act="trade"]:not(:disabled)') || body.querySelector('button:not(:disabled)') || closeButton).focus({ preventScroll: true });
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
    pick.replaceChildren();
    Object.assign(el.dataset, { sel: '', count: '' });
    notice.textContent = '';
    if (previousFocus?.isConnected && !el.contains(previousFocus)) previousFocus.focus({ preventScroll: true });
    previousFocus = undefined;
    if (user) onClose();
  }

  function onKey(e) {
    if (e.key === 'Escape') { hide(true); return true; }
    if (e.key === '+' || e.code === 'NumpadAdd') { press(pick.querySelector('[data-act="more"]')); return true; }
    if (e.key === '-' || e.key === '−' || e.code === 'NumpadSubtract') { press(pick.querySelector('[data-act="less"]')); return true; }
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
      sel = null;
      count = 1;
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
