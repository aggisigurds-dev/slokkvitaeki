// Sendiglugginn segir ÁÐUR en ýtt er að kúnninn fái aðeins kröfu, og netfang af öðrum stað er óhökuð tillaga (166, 24.12.2026).
// Keyrsla: node --test test/krofusending-adeins-krafa-fyrirfram.test.cjs
//
// Áður stóðu tveir aðskildir reitir (rafrænt sleppt / ekkert netfang) í staka glugganum og fjöldasendingin sagði ekkert fyrirfram.
// Gervigögn, allt net hermt. Eina kallið sem má fara er forskoðun (dry: true).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '166-krofu-yfirlit.js'), 'utf8').replace(/\r\n/g, '\n');
const fall = (nafn) => (new RegExp('  (?:async )?function ' + nafn + '\\([^)]*\\) \\{\\n[\\s\\S]*?\\n  \\}\\n').exec(SRC) || [''])[0];
const KT = '6912990079';
const HAFNAD = { hafnad_fyrst: '2026-10-02T09:00:00Z', fjoldi: 2 };
const dry = (o) => Object.assign({ ok: true, dry: true, has_email: false, rafraent_sleppt: null, netfang_tillaga: null, payload: { customer: { ssn: KT } } }, o || {});

function hlada({ svor, stadir, netVilla }) {
  const koll = [], fyrirspurn = [];
  const q = { select: () => q, or: (x) => { fyrirspurn.push(x); return q; }, is: () => q, not: () => q, order: () => q, limit: async () => ({ data: stadir || [], error: null }) };
  const ctx = {
    esc: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    getSB: () => ({ from: (t) => { assert.equal(t, 'fyrirtaeki'); return q; } }), setTimeout, Promise,
    fetch: async (url, o) => {
      const b = JSON.parse(o.body); koll.push({ url, b });
      if (netVilla) throw new Error('net niðri');
      const s = svor[b.sale_id]; return { ok: s.ok !== false, json: async () => s };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(['synaAfhendingu', 'netfongAnnarraStada', 'adeinsKrafaTexti'].map(fall).join('\n') +
    '\nthis.F = { synaAfhendingu, listi: typeof adeinsKrafaTexti === "function" ? adeinsKrafaTexti : null };', ctx);
  return { F: ctx.F, koll, fyrirspurn };
}
const kassi = () => ({ isConnected: true, innerHTML: '', querySelectorAll: () => [] });
const SALA = { id: 7, num: 'R-009100', customer_kt: KT, customer_id: 1, customer_nafn: 'Gervifélag ehf' };
const STADIR = [
  { id: 1, nafn: 'Gervifélag, þessi staður', netfang: 'sami@example.is' },
  { id: 2, nafn: 'Gervifélag, Gata 2', heimilisfang: 'Gata 2', netfang: 'bokhald@example.is; annar@example.is' },
  { id: 3, nafn: 'Gervifélag, Gata 3', netfang: 'BOKHALD@example.is, eldklar@eldklar.is, ekki-netfang' },
];

test('ekkert netfang og rafrænu hafnað: orðalagið stendur í einum reit áður en ýtt er', async () => {
  const { F, koll } = hlada({ svor: { 7: dry({ rafraent_sleppt: HAFNAD }) } });
  const k = kassi(), a = await F.synaAfhendingu(k, SALA);
  assert.match(k.innerHTML, /Ekkert netfang og rafrænum reikningi hafnað: kúnninn fær aðeins kröfu\./);
  assert.equal((k.innerHTML.match(/_ky-afh-/g) || []).length, 2, 'einn reitur (tveir klasar), ekki tveir reitir');
  assert.equal(a.adeinsKrafa, true);
  assert.ok(koll.every((x) => x.b.dry === true), 'aðeins forskoðun');
});

test('viðvörunin kemur ekki þegar hún á ekki við', async () => {
  const { F } = hlada({ svor: { 1: dry({ rafraent_sleppt: HAFNAD, has_email: true }), 2: dry(), 3: dry({ has_email: true }), 4: { ok: false, error: 'x' } } });
  for (const id of [1, 2, 3, 4]) {
    const k = kassi(), a = await F.synaAfhendingu(k, Object.assign({}, SALA, { id }));
    assert.doesNotMatch(k.innerHTML, /kúnninn fær aðeins kröfu/, 'sala ' + id);
    assert.ok(!a || !a.adeinsKrafa);
  }
});

test('netfang af öðrum stað sömu kennitölu er TILLAGA: óhökuð, án eigin staðar, tvítaka og okkar netfanga', async () => {
  const { F, fyrirspurn } = hlada({ svor: { 7: dry({ rafraent_sleppt: HAFNAD }) }, stadir: STADIR });
  const k = kassi(); await F.synaAfhendingu(k, SALA);
  const gildi = [...k.innerHTML.matchAll(/class="_ky-nf-val" value="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(gildi, ['bokhald@example.is', 'annar@example.is']);
  assert.doesNotMatch(k.innerHTML, /\schecked/, 'ekkert er hakað sjálfkrafa');
  assert.match(k.innerHTML, /Gata 2/);
  assert.equal(fyrirspurn[0], 'kennitala.eq.6912990079,kennitala.eq.691299-0079');
});

test('göngukúnna-kennitalan fær aldrei tillögu; netfang til → engin uppfletting', async () => {
  const g = hlada({ svor: { 7: dry({ payload: { customer: { ssn: '9999999999' } } }) }, stadir: STADIR });
  const k = kassi(); await g.F.synaAfhendingu(k, SALA);
  assert.equal(g.fyrirspurn.length, 0); assert.doesNotMatch(k.innerHTML, /_ky-nf-val/);
  const n = hlada({ svor: { 7: dry({ has_email: true }) }, stadir: STADIR });
  await n.F.synaAfhendingu(kassi(), SALA); assert.equal(n.fyrirspurn.length, 0);
});

test('0 kr sala: skýringin frá payday-push stendur í glugganum', async () => {
  const { F } = hlada({ svor: { 7: { ok: false, gate: 'ekkert_ad_rukka', error: 'Ekkert að rukka: salan er 0 kr.' } } });
  const k = kassi(), a = await F.synaAfhendingu(k, SALA);
  assert.match(k.innerHTML, /Ekkert að rukka/); assert.equal(a.ekkertAdRukka, true);
});

test('fjöldasending: kröfurnar sem skila aðeins kröfu eru taldar upp; bilun er sögð, ekki þögguð', async () => {
  const sel = [1, 2, 3].map((id) => ({ id, num: 'R-00910' + id, customer_nafn: 'Félag ' + id }));
  const { F, koll } = hlada({ svor: { 1: dry({ rafraent_sleppt: HAFNAD }), 2: dry({ has_email: true }), 3: { ok: false } } });
  assert.ok(F.listi, 'vantar adeinsKrafaTexti');
  const t = await F.listi(sel);
  assert.match(t, /kúnninn fær aðeins kröfu \(1\):\n• R-009101 Félag 1/);
  assert.doesNotMatch(t, /R-009102/);
  assert.match(t, /Ekki tókst að athuga afhendingu á 1 af 3/);
  assert.ok(koll.every((x) => x.b.dry === true));
  assert.equal(await hlada({ svor: { 2: dry({ has_email: true }) } }).F.listi([sel[1]]), '');
});

test('sendingin ber aðeins netfang sem notandinn hakaði við', () => {
  const g = fall('openKrafaSendDialog');
  assert.match(g, /const annar = wrap\.querySelector\('\._ky-nf-val:checked'\)/);
  assert.match(g, /email_override: gilt \? tNf : null/);
  assert.match(SRC, /adeins = await adeinsKrafaTexti\(sel\)[\s\S]{0,400}if \(!confirm\(/, 'fjöldasendingin athugar á undan staðfestingunni');
});
