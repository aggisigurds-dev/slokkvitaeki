// Kröfu yfirlit Brunahólfs svarar 200 þótt eigin lestur þess bregðist og nefnir þá töflurnar í `brast` (24.12.2026).
//   node --test test/krofu-yfirlit-brast.test.cjs
// AF HVERJU: talan er þá röng (mælt á raungögnum: 13,6 m í stað 5,97 m). Það sem má aldrei bila: allir fjórir lesendur hér segja
// „ómælt“ með ástæðu en sýna hvorki töluna né 0. Gögnin eru TILBÚIN.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8').replace(/\r\n/g, '\n');

const svar = (brast) => {
  const reikn = [{ tilvisun: '1', amount: 1000, customer: 'Aðili A', gjalddagi: '2026-12-01', work_month: '2026-11' }];
  const t = { total: 1000, n: 1, debtors: [{ name: 'Aðili A', invoices: reikn }] };
  return { tier1: t, tier2: t, ...(brast ? { brast } : {}) };
};
const fetchMed = (brast) => async () => ({ ok: true, status: 200, json: async () => svar(brast) });
// Fallið tekið út úr skránni: frá nafni þess að lokum þess í fremsta dálki.
const fall = (skra, nafn, umhverfi) => {
  const s = les(skra), i = s.indexOf('async function ' + nafn + '('), j = s.indexOf('\n}\n', i);
  assert.ok(i > 0 && j > i, nafn + ' finnst í ' + skra);
  return vm.runInNewContext('(' + s.slice(i, j + 2) + ')', umhverfi);
};
const HUB = { hubApiToki: async () => '' };
const KR = (x) => Math.round(Number(x) || 0);
const LESENDUR = {
  'yfirsyn (Á leiðinni inn)': async (b) => { const Y = require('../netlify/functions/yfirsyn.cjs'), f = global.fetch; global.fetch = fetchMed(b); try { return await Y.krofurBh(); } finally { global.fetch = f; } },
  'rekstur-yfirlit': (b) => fall('netlify/functions/rekstur-yfirlit.cjs', 'bhOgreitt', { fetch: fetchMed(b), HUB, BH: 'https://x.invalid', timeout: () => undefined, KR, dagur: (x) => String(x).slice(0, 10), Date, Number, Math })(new Date()),
  'tekjur-beint': (b) => { const s = les('netlify/functions/tekjur-beint.cjs'), n = /async function (\w+)\([^)]*\) \{\n(?:(?!\n\}\n)[\s\S])*?\/api\/krofu-yfirlit-bru/.exec(s)[1]; return fall('netlify/functions/tekjur-beint.cjs', n, { fetch: fetchMed(b), HUB, BH: 'https://x.invalid', T: { kr: KR }, Number })(); },
};

for (const [nafn, keyra] of Object.entries(LESENDUR)) {
  test(nafn + ': brast → ómælt með ástæðu; tómt eða vantar → talan', async () => {
    const illa = await keyra(['customer_worksite_map']);
    assert.match(String(illa.omaelt), /customer_worksite_map/); assert.deepEqual(Object.keys(illa), ['omaelt'], 'engin tala fylgir');
    for (const b of [[], undefined]) { const vel = await keyra(b); assert.equal(vel.omaelt, undefined); assert.match(JSON.stringify(vel), /1000/); }
  });
}

test('489 Vinnusamantekt: brast → sóknin kastar, svo línurnar segja „Náði ekki að mæla“', async () => {
  const s = les('js/patches/489-vinnusamantekt.js'), i = s.indexOf('      kyb: ') + '      kyb: '.length, l = s.slice(i, s.indexOf('\n', i)).replace(/,$/, '');
  const kyb = (b) => vm.runInNewContext('(' + l + ')', { bhGet: async () => svar(b), Error })();
  await assert.rejects(() => kyb(['krofur_yfirlit_meta']), /krofur_yfirlit_meta/);
  assert.equal((await kyb([])).tier1.total, 1000); assert.equal((await kyb()).tier1.total, 1000);
});
