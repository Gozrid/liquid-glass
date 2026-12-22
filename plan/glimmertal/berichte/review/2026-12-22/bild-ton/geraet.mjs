// iPad-Maße (1180×820, doppelte Pixeldichte, Touch): Pixelmenge, Wechsel der Pixeldichte ohne Größenänderung, Regenklang unter Dach, Tiere aus der Nähe, Regentropfen vor der Kamera
import { pairUp, dbg, cam, settled, snap, sleep, clock, TMP, L } from './start.mjs';
const P = await pairUp({ width: 1180, height: 820, touch: true, edit: (w) => { const a = Object.values(w.actors).sort((x, y) => x.slot - y.slot); a[0].pos = [25.5, 13, 11.5]; } });
const { A } = P; const cdp = await A.page.context().newCDPSession(A.page);
const size = () => dbg(A, (d) => ({ dpr: devicePixelRatio, css: [d.stage.canvas.clientWidth, d.stage.canvas.clientHeight], px: [d.stage.canvas.width, d.stage.canvas.height], samples: d.stage.canvas.getContext('webgl2').getParameter(0x80A9) }));
console.log('vorher', JSON.stringify(await size())); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 2, mobile: false }); await sleep(1500);
console.log('nur Pixeldichte geändert', JSON.stringify(await size())); await A.shot(`${TMP}/dpr-gewechselt.png`);
await A.page.evaluate((s) => { document.querySelector(s).style.setProperty('width', '99vw', 'important'); }, L.WIN); await sleep(800); console.log('nach einer Größenänderung', JSON.stringify(await size())); await A.shot(`${TMP}/ipad.png`);
await clock(P, 17, 12); await A.page.touchscreen.tap(500, 400); await sleep(1500);
console.log('Regentag im Stollen', JSON.stringify(await dbg(A, (d) => ({ pos: d.me().pos, himmel: d.world.skyTop(25, 11), wetter: d.date().weather, regen: d.audio().sounds.loops.rain, stimmen: d.audio().sounds.voices, musik: d.audio().music.scene, ctx: window.__gl.acs.map((c) => c.state) }))));
await clock(P, 23, 11); await dbg(A, (d) => { const X = ['animal.chicken', 'animal.goat', 'animal.cow', 'animal.sheep'].map((id, i) => ({ kind: 'animal', id, key: 'a' + i, pos: [2.5 + i * 2, 20, 3], yaw: 0.6, mood: 5, ready: i === 2 })); const o = d.stage.draw; d.stage.draw = (f) => o({ ...f, props: [...f.props, ...X] }); });
await cam(A, { eye: [5.5, 21.8, 7.2], yaw: 0, pitch: -0.2 }); await sleep(500); await settled(A); await snap(A, 'tiere');
await P.done();
