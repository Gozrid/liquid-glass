// k04-hilfen.mjs — Gegenprobe zu B2: ui/patch.js so ersetzt, dass Tafeln wie vor der Korrektur jedes Mal ganz neu entstehen.
const REPLACE = `
export const keyOf = () => '';
export function runs(el, handlers) { for (const [type, fn] of Object.entries(handlers)) el.addEventListener(type, (e) => fn?.(e)); return el; }
export const keep = (el) => el;
export const patch = (parent, kinder) => parent.replaceChildren(...[kinder].flat(Infinity).filter((n) => n != null && typeof n !== 'boolean'));
`;
/** Handler für page.route auf ui/patch.js */
export const withoutPatch = (route) => route.fulfill({ contentType: 'text/javascript', body: REPLACE });
