// texte.mjs — alle Texte der Szenen in der Reihenfolge der Geschichte, zum Lesen am Stück. Ohne Browser.
//
//   node plan/glimmertal/tests/szenen/texte.mjs [ausgabedatei]
//
// Namen im Text sind Ada (am eigenen Gerät) und Bo. SZENENFOLGE nennt zu jeder Kennung ihre Nummer aus plan/glimmertal/cutscenes.md.
import fs from 'node:fs';
import { mod } from '../lib.mjs';

/** Reihenfolge der Geschichte: [Nummer, Kennung] */
export const SZENENFOLGE = Object.freeze([
  ['S04', 'prolog.absturz'], ['S05', 'prolog.empfang'], ['S06', 'prolog.glimmstein'], ['S07', 'prolog.lindhain'], ['S03', 'umarmung'],
  ['S02', 'altwald.ankunft'], ['S08', 'altwald.stille'], ['S09', 'altwald.bruecke'], ['S10', 'altwald.erwachen'], ['S11', 'altwald.vogelrufe'], ['S01', 'altwald.gabe'],
  ['S02', 'spiegelsee.ankunft'], ['S12', 'spiegelsee.nachricht'], ['S13', 'spiegelsee.schleuse'], ['S14', 'spiegelsee.waechter'], ['S01', 'spiegelsee.gabe'],
  ['S02', 'kammgebirge.ankunft'], ['S15', 'kammgebirge.tiefmine'], ['S16', 'kammgebirge.gatter'], ['S17', 'kammgebirge.herz'], ['S01', 'kammgebirge.gabe'],
  ['S02', 'daemmermoor.ankunft'], ['S18', 'daemmermoor.rufe'], ['S60', 'daemmermoor.irrlicht'], ['S19', 'daemmermoor.heimweg'], ['S01', 'daemmermoor.gabe'],
  ['S20', 'finale.ballonfahrt'], ['S02', 'himmelsinseln.ankunft'], ['S21', 'finale.windharfen'], ['S22', 'finale.sturmwaechter'], ['S23', 'finale.versoehnung'], ['S24', 'finale.stein'],
  ['S01', 'finale.gabe'], ['S25', 'finale.tal'],
  ['S26', 'fest.fruehling'], ['S27', 'fest.sommer'], ['S28', 'fest.herbst'], ['S29', 'fest.winter'],
  ['S30', 'neben.hedda'], ['S31', 'neben.brannik'], ['S32', 'neben.lotte'], ['S33', 'neben.ole'], ['S34', 'neben.mira'], ['S35', 'neben.pim'], ['S36', 'neben.rosweth'],
  ['S37', 'neben.anselm'], ['S38', 'neben.gerda'], ['S39', 'neben.jorin'], ['S40', 'neben.selma'], ['S41', 'neben.fabius'],
]);

if (process.argv[1] && import.meta.filename === fs.realpathSync(process.argv[1])) {
  const [{ allScenes }, { PEOPLE }, { GUARDIANS }, { sayText }] = await Promise.all([
    import(mod('glimmer/scene/list.js')), import(mod('glimmer/content/people/index.js')), import(mod('glimmer/content/creatures.js')), import(mod('glimmer/scene/format.js')).then(async (f) => ({ sayText: f.addressText ?? (await import(mod('glimmer/content/people/index.js'))).addressText }))]);
  const all = new Map(allScenes().map((s) => [s.id, s])), out = [];
  const missing = [...all.keys()].filter((id) => !SZENENFOLGE.some(([, x]) => x === id)), gone = SZENENFOLGE.filter(([, id]) => !all.has(id));
  if (missing.length || gone.length) { console.error(`SZENENFOLGE passt nicht: fehlt ${missing.join(', ') || '–'}, zu viel ${gone.map((x) => x[1]).join(', ') || '–'}`); process.exit(1); }
  const who = (id) => PEOPLE.find((p) => p.id === id)?.name ?? GUARDIANS[id]?.name ?? id;
  const text = (v) => sayText(v, { me: 'Ada', other: 'Bo' });
  for (const [nr, id] of SZENENFOLGE) {
    const s = all.get(id);
    out.push('', `${nr} · ${s.name}   (${id})`);
    let told = false;
    for (const b of s.beats) {
      const when = b.when?.peaceful === true ? '[friedlich] ' : b.when?.peaceful === false ? '[mit Gefahren] ' : b.when ? '[je nach Stand] ' : '';
      if (b.title) { const t = typeof b.title === 'string' ? { text: b.title } : b.title; out.push(`   ${when}Einblendung: ${t.text}${t.sub ? ` · ${t.sub}` : ''}`); told = true; }
      if (b.text) { out.push(`   ${when}${b.say ? `${b.as ?? who(b.say)}: ` : 'Erzählung: '}${text(b.text)}`); told = true; }
      if (b.choice) { out.push(`      Antworten: ${Object.values(b.choice.options).join(' / ')}`); for (const w of typeof b.choice.wrong === 'string' ? [b.choice.wrong] : Object.values(b.choice.wrong ?? {})) out.push(`      Bei falscher Antwort: ${w}`); }
    }
    if (!told) out.push('   (ohne Text)');
  }
  const body = `Glimmertal · alle Texte der Cutscenes in der Reihenfolge der Geschichte\nNamen im Beispiel: Ada und Bo.\n${out.join('\n')}\n`;
  if (process.argv[2]) fs.writeFileSync(process.argv[2], body); else process.stdout.write(body);
}
