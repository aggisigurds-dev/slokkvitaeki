// Minnisreiturinn er fyrir stutt úttektarminni — búnaðargreiningartexti á að vera hafnað (verk 33ca813b).
// Mynstrið er lesið úr SQL-skránni svo prófið og vörnin í grunninum geti ekki rekið sundur. Dæmin eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const rot = path.join(__dirname, '..');
const sql = fs.readFileSync(path.join(rot, 'sql', '2026-12-16_nota_greiningarvorn.sql'), 'utf8');
const monstur = new RegExp(sql.match(/monstur constant text := '([^']+)'/)[1], 'i');
const golf = Number(sql.match(/length\(banner\) >= (\d+)/)[1]);
const hafnad = (t) => t.length >= golf && monstur.test(t);

test('samantekt búnaðargreiningar er hafnað', () => {
  for (const t of [
    'Dæmigata 1: skoðuð blöð í safni (2014-05-27). Engar kröfur um slökkvitæki fundust í lesnum texta þessara blaða. Líklegar staðsetningar (áætlað): við stiga.',
    'Dæmigata 2: byggingarlýsing 2019 nefnir brunaslöngu á 2. hæð. Skráður búnaður: 2 × 6 L léttvatn. Staðsetningar skv. texta: brunaslanga á 2. hæð.',
    'Dæmigata 3: veitingastaður á 1. hæð (skráningartafla 2011). Viðurkennt brunaviðvörunarkerfi skv. ÍST EN 54 og út- og neyðarlýsing við útganga.',
  ]) assert.ok(hafnad(t), t);
});

test('minnispunktar fólks fara inn, líka langir og stuttir um sömu hluti', () => {
  for (const t of [
    'líklega eftir að fara',
    'Skoðuð blöð á staðnum, hringja á undan',
    'Eigandi sjaldan við, þurfum að finna símanúmer. Það á eftir að fara með ný tæki á staðinn og yfirfara brunaslöngurnar bakvið.',
  ]) assert.ok(!hafnad(t), t);
});

test('vörnin keyrir á undan samstillingu reitanna og skoðar báða', () => {
  const heiti = sql.match(/create trigger (\S+)/)[1];
  assert.ok(heiti < 'trg_fyrirtaeki_nota_samstilling');
  assert.match(sql, /before insert or update of banner_note, plan_note on public\.fyrirtaeki/);
});

test('leiðbeiningar greiningarinnar segja að textinn fari ekki í minnisreitinn', () => {
  const leid = fs.readFileSync(path.join(rot, '.claude', 'skills', 'arnold', 'references', 'bunadargreining.md'), 'utf8');
  assert.match(leid, /ALDREI í\s+minnisreit/);
});
