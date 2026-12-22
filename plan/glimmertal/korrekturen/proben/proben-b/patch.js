// Probe zu BED-02: gleicht vorhandene Kinder an neue an, statt sie zu ersetzen.
export const keyOf = (n) => n.nodeType !== 1 ? `#${n.nodeType}` : [n.tagName, n.dataset.key ?? '', n.dataset.act ?? '', n.dataset.item ?? '', n.dataset.area ?? '', n.dataset.recipe ?? '', n.dataset.slot ?? '', n.dataset.id ?? ''].join('|');
export function patch(parent, next) {
  const list = next.flat(3).filter((n) => n != null && n !== false).map((n) => n instanceof Node ? n : document.createTextNode(String(n)));
  const pool = new Map();
  for (const n of parent.childNodes) { const k = keyOf(n); (pool.get(k) ?? pool.set(k, []).get(k)).push(n); }
  const out = list.map((n) => {
    const old = pool.get(keyOf(n))?.shift();
    if (!old) return n;
    morph(old, n);
    return old;
  });
  for (const rest of pool.values()) for (const n of rest) n.remove();
  let at = parent.firstChild;
  for (const n of out) { if (n === at) at = at.nextSibling; else parent.insertBefore(n, at); }
}
function morph(old, n) {
  if (n._run) old._run = n._run;
  if (old.isEqualNode(n) && !n.querySelector?.('*') && !n._run) return;
  if (old.nodeType !== 1) { if (old.nodeValue !== n.nodeValue) old.nodeValue = n.nodeValue; return; }
  for (const { name } of [...old.attributes]) if (!n.hasAttribute(name)) old.removeAttribute(name);
  for (const { name, value } of n.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  if (old.tagName === 'INPUT') { if (document.activeElement !== old && old.value !== n.value) old.value = n.value; old.disabled = n.disabled; return; }
  if (old.disabled !== undefined) old.disabled = n.disabled;
  patch(old, [...n.childNodes]);
}
