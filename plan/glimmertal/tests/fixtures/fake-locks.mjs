// fake-locks.mjs — Ersatz für navigator.locks in Node (Korrektur S4): Sperren eines Browserprofils, über mehrere Fenster hinweg.
//
// fakeLocks() → { window() → { request(name, { ifAvailable }, fn), crash() }, held() → [name…] }
//   request ruft fn wie der Browser später auf, mit { name } oder null, wenn ein anderer Halter da ist, und löst mit dem Ergebnis
//   von fn auf. Die Sperre gilt, bis dessen Versprechen fertig ist. crash() gibt alles frei, was dieses Fenster hält.
// Nur ifAvailable ist nachgebildet, mehr braucht der Weltspeicher nicht.

export function fakeLocks() {
  const held = new Map();                          // name → Marke des Halters
  return {
    held: () => [...held.keys()].sort(),
    window() {
      const mine = new Set();
      const free = (name, mark) => { if (held.get(name) === mark) held.delete(name); mine.delete(mark); };
      return {
        async request(name, { ifAvailable } = {}, fn) {
          if (!ifAvailable) throw new Error('fakeLocks kennt nur ifAvailable');
          await null;
          if (held.has(name)) return fn(null);
          const mark = { name };
          held.set(name, mark);
          mine.add(mark);
          try { return await fn({ name }); } finally { free(name, mark); }
        },
        crash() { for (const mark of [...mine]) free(mark.name, mark); },
      };
    },
  };
}
