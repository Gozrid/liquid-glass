// sfx.js — Klangschmiede: Soundeffekte entwerfen, anhören, vergleichen und ausgeben (Gerüst folgt in Schritt G-5)

import { h } from '../../../core/util.js';

export default {
  singleton: true,
  width: 1180, height: 740, minW: 760, minH: 520,

  mount(win) {
    const root = h('div.kit-app.sfx', h('div.kit-empty', h('b', 'Klangschmiede'), h('span', 'Das Gerüst entsteht gerade.')));
    win.body.append(root);
    root._sfx = { app: null };
    return {};
  },
};
