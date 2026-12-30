// „+ Bæta við byggingu" á prófíl rekstrarfélags (175): eitt lítið form í stað þriggja prompt-glugga og confirm í röð.
//   node --test test/rekstrarfelog-bygging-form.test.cjs
//
// Það sem má aldrei bila: (1) enginn innsláttargluggi vafrans í leiðinni, (2) kt-reiturinn kemur útfylltur með kt félagsins,
// (3) „Stofna í þjónustu" er skýrt val (ekkert fyrirtæki verður til af Enter eða sjálfkrafa), (4) stofnunarvilla skilur
// bygginguna eftir sem nótu, (5) mistakist vistun stendur innslátturinn og sama fyrirtækið er ekki stofnað tvisvar.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '175-rekstrarfelog.js'), 'utf8');

const fra = src.indexOf('/* ── ný bygging: form');
const til = src.indexOf('/* ── /ný bygging');
function hlada(deps) {
  assert.ok(fra > 0 && til > fra, 'kaflinn „ný bygging: form" finnst í 175');
  const d = Object.assign({
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    createServiceCompany: async () => ({ id: 1 }), getData: () => ({}), saveData: async () => true,
  }, deps || {});
  return new Function('esc', 'createServiceCompany', 'getData', 'saveData',
    src.slice(fra, til) + ';return {ur:rfByggingUrForm,vista:rfVistaByggingu,html:rfByggingFormHtml,drog:_nyByggDrog};')(
    d.esc, d.createServiceCompany, d.getData, d.saveData);
}
const addKafli = () => src.slice(src.indexOf('// wire add / remove building'), src.indexOf('// ✏️ Breyta byggingu'));

test('„+ Bæta við byggingu" opnar hvorki prompt né confirm', () => {
  assert.doesNotMatch(addKafli(), /\b(prompt|confirm)\s*\(/);
});

test('innsláttur: nafn skylda, allt snyrt, tóm kt fær kt félagsins aðeins við stofnun', () => {
  const R = hlada();
  assert.ok(R.ur({ nafn: '   ', kt: '', heimilisfang: '' }, '1111111111').villa);
  assert.deepEqual(R.ur({ nafn: ' Hús A ', kt: ' ', heimilisfang: ' Gata 1 ' }, '1111111111'),
    { bld: { nafn: 'Hús A', kt: '', heimilisfang: 'Gata 1' }, ktForCo: '1111111111' });
  assert.equal(R.ur({ nafn: 'B', kt: '222222-2222' }, '1111111111').ktForCo, '222222-2222');
  assert.equal(R.ur({ nafn: 'B', kt: '' }, '').ktForCo, '');
});

test('formið: þrír reitir, kt útfyllt, falið þar til opnað, gildi escape-uð', () => {
  const R = hlada();
  const tomt = R.html(null, '111111-1111');
  for (const k of ['_rf_nb_nafn', '_rf_nb_kt', '_rf_nb_heim', '_rf_nb_nota', '_rf_nb_stofna', '_rf_nb_haetta']) assert.ok(tomt.includes(k), k);
  assert.match(tomt, /class="_rf_nybygg ssp" style="display:none"/);
  assert.match(tomt, /_rf_nb_kt[^>]*value="111111-1111"/);
  assert.doesNotMatch(tomt, /type="submit"/);
  const opid = R.html({ nafn: '"><img>', kt: '', heimilisfang: 'x' }, '111111-1111');
  assert.doesNotMatch(opid, /<img>/);
  assert.doesNotMatch(opid, /class="_rf_nybygg ssp" style="display:none"/);
  assert.match(opid, /_rf_nb_kt[^>]*value=""/);   // hreinsaður reitur helst hreinsaður
});

test('vistun: nóta stofnar ekkert; stofnun ber co_id; villa í stofnun skilur eftir nótu', async () => {
  const stofnad = []; const vistad = [];
  const deps = {
    createServiceCompany: async (n, kt, h) => { stofnad.push([n, kt, h]); return { id: 77 }; },
    getData: () => ({ F: { buildings: [{ nafn: 'gömul' }] } }),
    saveData: async (d, k) => { vistad.push([k, d[k].buildings]); return true; },
  };
  const R = hlada(deps);
  const gogn = R.ur({ nafn: 'Hús', kt: '', heimilisfang: 'Gata 2' }, '1111111111');

  const info = { buildings: [] };
  const a = await R.vista('F', info, gogn, false);
  assert.equal(a.ok, true);
  assert.equal(stofnad.length, 0);
  assert.equal(info.buildings.length, 2);
  assert.equal(info.buildings[1].co_id, undefined);

  const b = await R.vista('F', { buildings: [] }, gogn, true);
  assert.deepEqual(stofnad, [['Hús', '1111111111', 'Gata 2']]);
  assert.equal(b.bld.co_id, 77);
  assert.equal(vistad[1][1][1].co_id, 77);

  const R2 = hlada(Object.assign({}, deps, { createServiceCompany: async () => { throw new Error('nei'); } }));
  const c = await R2.vista('F', { buildings: [] }, gogn, true);
  assert.equal(c.ok, true);
  assert.equal(c.villa.message, 'nei');
  assert.equal(c.bld.co_id, undefined);
});

test('mistakist vistun helst sýnin óbreytt og endurtekning stofnar ekki fyrirtækið aftur', async () => {
  let n = 0; let ok = false;
  const R = hlada({
    createServiceCompany: async () => ({ id: 90 + (n++) }),
    getData: () => ({ F: { buildings: [] } }),
    saveData: async () => ok,
  });
  const gogn = R.ur({ nafn: 'Hús', kt: '', heimilisfang: '' }, '1111111111');
  const info = { buildings: [] };
  const a = await R.vista('F', info, gogn, true);
  assert.equal(a.ok, false);
  assert.equal(info.buildings.length, 0);
  ok = true;
  const b = await R.vista('F', info, gogn, true);
  assert.equal(b.ok, true);
  assert.equal(n, 1, 'aðeins ein stofnun');
  assert.equal(info.buildings[0].co_id, 90);
});

// Með ALVÖRU saveData: félag sem er aðeins til úr grunninum (_live, ekkert handskráð) — saveData sleppir því, svo
// handskráða byggingin hvarf þegjandi við næstu hleðslu þótt vistun væri sögð takast.
function alvoruSaveData(sent) {
  const a = src.indexOf('  async function saveData(');
  const b = src.indexOf('  function companyByKt(', a);
  assert.ok(a > 0 && b > a);
  const win = { AppSettings: { save: async (p) => { sent.push(JSON.parse(JSON.stringify(p))); return true; } } };
  return new Function('window', 'localStorage', 'AppSettings', src.slice(a, b) + ';return saveData;')(
    win, { setItem() {} }, win.AppSettings);
}

test('félag aðeins úr grunninum: handskráða byggingin fer á þjóninn, lifandi staðirnir ekki', async () => {
  const sent = [];
  const lifandi = { domain: '', emails: [], drive: '', _live: true, buildings: [{ nafn: 'Lifandi', co_id: 5 }] };
  const getData = () => ({ F: Object.assign({}, lifandi, { buildings: lifandi.buildings.slice() }) });
  const R = hlada({ getData, saveData: alvoruSaveData(sent) });
  const info = getData().F;
  const r = await R.vista('F', info, R.ur({ nafn: 'Ný', kt: '', heimilisfang: '' }, ''), false);
  assert.equal(r.ok, true);
  assert.deepEqual(sent[0].rekstrarfelog.F.buildings, [{ nafn: 'Ný', kt: '', heimilisfang: '', handskrad: true }]);
  assert.equal(sent[0].rekstrarfelog.F._live, undefined);
  assert.equal(info.buildings.length, 2);
  assert.equal(info.buildings[0]._live, true);
});

// Sameiningin í getData fellir handskráða færslu án co_id sem ber sömu kt og lifandi staður (gamlar leifar). Sjálfgefna
// kt í forminu ER kt félagsins, svo „Vista sem nótu" vistaði byggingu sem sást aldrei. Merkið handskrad heldur henni inni.
function alvoruGetData(raw, lifandi) {
  const hjalp = (nafn) => { const i = src.indexOf('  function ' + nafn + '('); assert.ok(i > 0, nafn); return src.slice(i, src.indexOf('\n  }', i) + 4) + '\n'; };
  const a = src.indexOf('  function getData(){');
  const b = src.indexOf('  // `onlyKey`', a);
  const einlina = (re) => src.match(re)[0] + '\n';
  const kodi = einlina(/function digits\(s\)\{[^\n]*\}/) + einlina(/function foldNm\(s\)\{[^\n]*\}/) + hjalp('foldSiteNm') + hjalp('foldAddr') + src.slice(a, b);
  return new Function('getRawData', '_liveRF', kodi + ';return getData;')(() => JSON.parse(JSON.stringify(raw)), lifandi);
}

test('ný nóta með kt félagsins sést í listanum; gamlar ómerktar leifar falla áfram út', async () => {
  const lifandi = { F: [{ nafn: 'Lifandi', kt: '1111111111', heimilisfang: 'Gata 1', co_id: 5 }] };
  const sent = [];
  const getData = alvoruGetData({ F: { buildings: [] } }, lifandi);
  const R = hlada({ getData, saveData: alvoruSaveData(sent) });
  await R.vista('F', {}, R.ur({ nafn: 'Ný nóta', kt: '1111111111', heimilisfang: '' }, ''), false);
  const vistad = sent[0].rekstrarfelog.F.buildings;
  const synt = alvoruGetData({ F: { buildings: vistad.concat([{ nafn: 'Gömul leif', kt: '1111111111', heimilisfang: '' }]) } }, lifandi)().F.buildings;
  assert.deepEqual(synt.map((b) => b.nafn), ['Lifandi', 'Ný nóta']);
});
