// Manipulierte fableOS-Sicherung: ein Journaleintrag mit collection "__proto__" verändert beim bloßen Prüfen Object.prototype.
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
const { checkProfileBackup } = await import(mod('glimmer/save/backup.js'));
const s = JSON.parse(fs.readFileSync(new URL('../../../../tests/fixtures/saves/backup-v1.json', import.meta.url), 'utf8'));
const w = s.worlds.find((x) => x.rev > x.from); console.log('Welt', w?.name, 'from', w?.from, 'rev', w?.rev);
const e = s.events.find((x) => x.worldId === w.worldId && x.rev === w.rev);
e.delta.records = [...(e.delta.records || []), { collection: '__proto__', id: 'verseucht', value: 'ja' }];
try { await checkProfileBackup(s); console.log('Prüfung bestanden'); } catch (err) { console.log('abgelehnt:', err.code, err.field, err.reason); }
console.log('({}).verseucht =', ({}).verseucht);
