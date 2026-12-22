// treiber.mjs — hält zwei Browserprofile offen und führt einzelne Spielbefehle aus, die über einen lokalen Port kommen.
// Start: GLIMMER_URL=http://127.0.0.1:8061 node treiber.mjs · Befehl: curl --data-binary @- http://127.0.0.1:8961/ <<< 'return ...'
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const HERE = import.meta.dirname;
const T = path.resolve(HERE, '../../../../../tests');
const lib = await import(pathToFileURL(path.join(T, 'lib.mjs')).href);
const h1 = await import(pathToFileURL(path.join(T, 'browser/1i-licht-mess.mjs')).href);
const h2 = await import(pathToFileURL(path.join(T, 'browser/2i-hof-hilfen.mjs')).href);
const h6 = await import(pathToFileURL(path.join(T, 'browser/6i-hilfen.mjs')).href);
const h7 = await import(pathToFileURL(path.join(T, 'browser/7q-hilfen.mjs')).href);
const SHOTS = process.env.SHOTS || '/tmp';
const LOG = path.join(HERE, '../konsole.log');
const fresh = process.env.FRESH === '1';
const g = { lib, h1, h2, h6, h7, SHOTS, sleep: lib.sleep, fs, path, HERE, store: {} };
g.start = async (which, fr = false) => {
  const p = await lib.openProfile(`sp1-${which}`, { fresh: fr, tag: `${which}: ` });
  const push = p.logs.push.bind(p.logs);
  p.logs.push = (...l) => { for (const x of l) fs.appendFileSync(LOG, `${new Date().toISOString()} ${x}\n`); return push(...l); };
  p.name = which; g[which] = p; return p;
};
await g.start('A', fresh); await g.start('B', fresh);
const AF = Object.getPrototypeOf(async () => {}).constructor;
http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  let out;
  try {
    const sp = await import(pathToFileURL(path.join(HERE, 'spiel.mjs')).href + `?v=${fs.statSync(path.join(HERE, 'spiel.mjs')).mtimeMs}`);
    const env = { ...g, ...sp.make(g) };
    const names = Object.keys(env);
    out = await new AF(...names, body)(...names.map((n) => env[n]));
  } catch (e) { out = `FEHLER ${e.message}\n${(e.stack || '').split('\n').slice(1, 5).join('\n')}`; }
  res.end((typeof out === 'string' ? out : JSON.stringify(out, null, 1) ?? 'ok') + '\n');
}).listen(8961, '127.0.0.1', () => console.log('bereit'));
