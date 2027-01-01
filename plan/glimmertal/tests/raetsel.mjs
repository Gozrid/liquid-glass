// raetsel.mjs — löst für Prüfungen ein Rätsel zu zweit (G2, sim/puzzles.js) mit echten Aktionen. Rein, läuft in Node und Browser.
//
// solvePuzzle(run, until?) → Ergebnisse aller Aktionen in Reihenfolge; das letzte schließt den Schritt ab
//   run.step                     Kapitelschritt mit agree 'dials' | 'hold' | 'guide' | 'together'
//   run.ids [a, b]               a geht an mark, b an partnerMark
//   run.mark, run.partnerMark    Zellen der Stationen
//   run.rec()                    story[kapitel] im bestätigten Stand
//   run.at(zelleA, zelleB)       stellt die beiden auf
//   run.agree(id, station)       sendet story.agree mit der Art des Rätsels
//   run.hold(id, punkt)          sendet thread.hold (nur guide)
//   run.clear(auge, punkt)       freie Sicht (nur guide) · run.stand(zelle)  kann dort jemand stehen (nur guide)
//   until(rec)                   hört auf, sobald das gilt (Zwischenstand)
// lookout(run, zelle) → Standzelle mit Sicht auf die Zelle, höchstens 14 Blöcke entfernt
const plus = (a, b) => a.map((v, i) => v + b[i]);
const mid = (c) => c.map((v) => v + 0.5);

export function lookout({ mark, clear, stand }, cell) {
  let best = null;
  for (let y = mark[1] - 2; y <= mark[1] + 2; y++) for (let z = cell[2] - 13; z <= cell[2] + 13; z++) for (let x = cell[0] - 13; x <= cell[0] + 13; x++) {
    const d = Math.hypot(x - cell[0], y + 1 - cell[1], z - cell[2]);
    if (d > 14 || d < 2.5 || (best && d >= best.d) || !stand([x, y, z]) || !clear([x + 0.5, y + 1.6, z + 0.5], mid(cell))) continue;
    best = { d, at: [x, y, z] };
  }
  if (!best) throw new Error(`kein Standplatz mit Sicht auf ${cell}`);
  return best.at;
}

export function solvePuzzle(run, until = () => false) {
  const { step, ids: [a, b], mark, partnerMark, rec } = run, from = rec().step, out = [];
  const open = () => rec().step === from && !until(rec());
  const turn = (id, station) => { if (open()) out.push(run.agree(id, station)); };
  if (step.agree === 'guide') {
    while (open()) {
      const cell = plus(mark, step.puzzle.stations[rec().puzzle?.n ?? 0]), n = out.length, spot = lookout(run, cell);
      run.at(spot, spot);
      for (const id of [a, b]) if (open()) out.push(run.hold(id, mid(cell)));
      if (out.length > n + 1 && open() && plus(mark, step.puzzle.stations[rec().puzzle?.n ?? 0]).join() === cell.join()) throw new Error(`Irrlicht bei ${cell} bleibt stehen`);
    }
    return out;
  }
  run.at(mark, partnerMark);
  if (step.agree === 'hold') { turn(a, 'mark'); turn(b, 'partnerMark'); }
  if (step.agree === 'dials') {
    const { goals, gauges } = step.puzzle, at = (key) => rec().puzzle?.dial?.[key] ?? 0;
    for (const [id, key] of [[a, 'mark'], [b, 'partnerMark']]) for (let n = gauges[key].length; n && open() && at(key) !== goals[key]; n--) turn(id, key);
  }
  if (step.agree === 'together') for (let n = 0; n < 12 && open(); n++) { turn(a, 'mark'); turn(b, 'partnerMark'); }
  return out;
}
