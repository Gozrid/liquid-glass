// patch.js — Glimmertal: gleicht ein neu gezeichnetes Bild an die vorhandenen Elemente an, statt sie zu ersetzen.
// Eigentümer: Bedienung (U). Vertrag: technik.md 9.10.
//
// Wozu: Ersetzt eine Tafel beim Neuzeichnen einen Knopf zwischen Drücken und Loslassen, verliert der Browser den Klick. patch lässt
// ihn stehen und ändert nur, was anders ist. Fokus, Cursor, Eingabe und Rollstand bleiben dabei von selbst erhalten.
//
//   patch(parent, kinder)     statt parent.replaceChildren(...kinder). kinder: Elemente, Text, Zahlen, auch verschachtelte Listen.
//                             null, undefined, true und false fallen weg.
//   runs(el, { click, … })    Handler, die beim Angleichen mitgehen: Danach läuft immer der jüngste. → el
//   keep(el)                  Platzhalter für ein festes Element (Zeichenfläche): es behält Inhalt und Attribute und wird nur
//                             umgehängt, wenn es woanders hingehört.
//
// Regeln für Zeichenfunktionen:
//   · Zeichnen wie bisher, jedes Mal alles neu mit h(). patch wirft das Neue weg, wo es Vorhandenes angleichen kann.
//   · Wiedererkannt wird ein Kind an Tag und KEYS (data-key, data-act, …) unter seinen Geschwistern, bei gleichem Schlüssel der Reihe
//     nach. Was wegfallen, dazukommen oder die Reihenfolge wechseln kann, braucht darum einen eigenen Schlüssel, am einfachsten data-id.
//     Das gilt auch für Abschnitte, in denen Knöpfe stehen.
//   · Handler auf neu gezeichneten Elementen nur über runs() oder als ein Lauscher auf der festen Fläche. Ein mit addEventListener oder
//     h(…, { onclick }) angehängter Handler geht beim Angleichen nicht mit.
//   · Ein Handler darf sich keine anderen gezeichneten Elemente merken, denn im Bild steht womöglich ein älteres. Er nimmt
//     e.currentTarget oder sucht über den Schlüssel.
//   · Ein Eingabefeld mit Fokus behält seinen Text. Soll es leer werden, setzt der Handler value selbst.
//   · Was sonst jemand an gezeichneten Elementen ändert (Klassen, Stil), gilt nur bis zum nächsten Zeichnen.

const KEYS = ['key', 'act', 'item', 'area', 'recipe', 'slot', 'id', 'tab', 'group'];
/** Schlüssel eines Knotens unter seinen Geschwistern. */
export const keyOf = (n) => (n.nodeType === 1 ? [n.tagName, ...KEYS.map((k) => n.dataset?.[k] ?? '')].join('|') : `#${n.nodeType}`);

const dispatch = (e) => e.currentTarget._run?.[e.type]?.(e);
export function runs(el, handlers) {
  el._run = handlers;
  for (const type of Object.keys(handlers)) el.addEventListener(type, dispatch);      // derselbe Lauscher zählt nur einmal
  return el;
}

export function keep(el) {
  const mark = document.createComment('');
  mark._keep = el;
  return mark;
}
/** Setzt feste Elemente an die Stelle ihrer Platzhalter in einem Zweig, der neu ins Bild kommt. */
function settle(n) {
  if (n._keep) return n._keep;
  for (const c of [...n.childNodes]) { const real = settle(c); if (real !== c) c.replaceWith(real); }
  return n;
}

export function patch(parent, kinder) {
  const next = [kinder].flat(Infinity).filter((n) => n != null && typeof n !== 'boolean')
    .map((n) => (n instanceof Node ? n : document.createTextNode(String(n))));
  const fixed = new Set(next.map((n) => n._keep ?? (n.parentNode === parent ? n : null)).filter(Boolean));   // steht schon da, bleibt wie es ist
  const pool = new Map();
  for (const n of parent.childNodes) {
    if (fixed.has(n)) continue;
    const k = keyOf(n);
    if (pool.has(k)) pool.get(k).push(n); else pool.set(k, [n]);
  }
  const out = next.map((n) => {
    const old = n._keep || fixed.has(n) ? null : pool.get(keyOf(n))?.shift();
    if (!old) return settle(n);
    morph(old, n);
    return old;
  });
  for (const n of [...pool.values()].flat()) if (n.parentNode === parent) n.remove();
  if (out.every((n, i) => n === parent.childNodes[i])) return;
  // Umhängen kostet Klick und Fokus. Das gedrückte Kind, sonst das mit dem Fokus, bleibt deshalb stehen, die anderen rücken darum herum.
  const at = [':active', ':focus-within'].map((s) => out.findIndex((n) => n.parentNode === parent && n.nodeType === 1 && n.matches(s))).find((i) => i >= 0) ?? -1;
  const place = (list, spot) => { for (const n of list) if (n === spot) spot = spot.nextSibling; else parent.insertBefore(n, spot); };
  if (at > 0) place(out.slice(0, at), parent.firstChild);
  place(out.slice(at + 1), at < 0 ? parent.firstChild : out[at].nextSibling);
}

/** Überträgt n auf old: Handler, Attribute, Text, Kinder und den Zustand von Eingabefeldern. */
function morph(old, n) {
  if (old.nodeType !== 1) { if (old.nodeValue !== n.nodeValue) old.nodeValue = n.nodeValue; return; }
  if (n._run) runs(old, n._run); else old._run = null;
  for (const name of old.getAttributeNames()) if (!n.hasAttribute(name)) old.removeAttribute(name);
  for (const { name, value } of n.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  patch(old, [...n.childNodes]);
  if (!/^(INPUT|TEXTAREA|SELECT)$/.test(old.tagName)) return;
  if (old.checked !== n.checked) old.checked = n.checked;
  if (old !== document.activeElement && old.value !== n.value) old.value = n.value;
}
