// Exportiert den abgeschlossenen 3M-Prüfstand aus seinem bestehenden Store-Testprofil.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { BASE, assertServer, catalogEntry, desktop, openProfile, storeInstall } from '../../lib.mjs';

await assertServer();
const entry = await catalogEntry();
assert.equal(entry.version, '0.7');
const profile = '3m-b';
const p = await openProfile(profile, { fresh: false });
try {
  await desktop(p.page);
  assert.equal(await storeInstall(p.page), false, 'Fassung 0.7 wurde in diesem Prüfprofil bereits geladen');
  const row = p.page.locator('.win[data-app="glimmer"] .glim-world').filter({ hasText: 'Testwelt aus dem Baumeister' });
  await row.waitFor({ timeout: 15000 });
  assert.equal(await row.count(), 1);
  assert.match(await row.textContent(), /auf beiden Geräten gesichert|gemeinsam gesichert, danach hier weitergespielt/);
  const [file] = await Promise.all([
    p.page.waitForEvent('download'),
    row.locator('[data-act="export-world"]').click(),
  ]);
  assert.equal(await file.failure(), null);
  const url = new URL('./lindhain-0.7.glimmertal.world', import.meta.url);
  await file.saveAs(fileURLToPath(url));
  console.log(`Store ${entry.version} · ${BASE} · Profil ${profile} · Welt ${await row.getAttribute('data-world')} · ${file.suggestedFilename()}`);
} finally {
  await p.close();
}
