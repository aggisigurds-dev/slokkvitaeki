// Sendiskilaboðin segja satt þegar Payday hafnar rafræna reikningnum og ekkert netfang er til (166, 16.12.2026).
// Keyrsla: node --test test/krofusending-ekkert-netfang.test.cjs
//
// Áður stóð „rafrænt hafnað, sent í pósti" þótt ekkert færi, og í stakri sendingu kom ekkert þegar payday-push sleppti
// borðmálinu (bord_sleppt). Gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '166-krofu-yfirlit.js'), 'utf8').replace(/\r\n/g, '\n');
const fall = (nafn) => (new RegExp('(?:async )?function ' + nafn + '\\([^)]*\\) \\{(?:[^\\n]*\\}\\n|[\\s\\S]*?\\n  \\}\\n)').exec(SRC) || [''])[0];
const SALA = { id: 7, num: 'R-009100' };
// Svarið sem payday-push skilar: XML hafnað, reikningur stofnaður án XML, ekkert netfang, ekkert borðmál.
const EKKERT = { ok: true, mode: 'send', fellBackToNonElectronic: true, bord_sleppt: true, email_used: null, delivery: 'none' };
const POSTUR = Object.assign({}, EKKERT, { email_used: 'a@b.is', delivery: 'email' });

function hlada(res) {
  const ut = { alert: [], toast: [], xml: [] };
  const ctx = {
    esc: (s) => String(s == null ? '' : s), ut,
    alert: (t) => ut.alert.push(t), Toast: { show: (t) => ut.toast.push(t) },
    synaXmlHofnun: (s, j) => ut.xml.push(j), sendaStrax: async () => res, opnaOsenda: () => {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(['ekkertAfhent', 'oafhentTexti', 'tilkynnaSendingu', 'deliveryNote', 'sendaIReit'].map(fall).join('\n') +
    '\nthis.F = { deliveryNote, sendaIReit, tilkynnaSendingu: typeof tilkynnaSendingu === "function" ? tilkynnaSendingu : null, ekkert: typeof ekkertAfhent === "function" ? ekkertAfhent : null };', ctx);
  return { F: ctx.F, ut };
}

test('ekkert netfang: aldrei „sent í pósti" — aðeins krafa, reikningurinn fór ekki, beðið um netfang', () => {
  const { F } = hlada();
  for (const j of [EKKERT, { ok: true, rafraent_sleppt: { fjoldi: 2 }, email_used: null, delivery: 'none' }]) {
    const t = F.deliveryNote(j);
    assert.doesNotMatch(t, /sent í pósti/);
    assert.match(t, /aðeins krafa stofnuð/);
    assert.match(t, /fór EKKI/);
    assert.match(t, /netfang/);
  }
});

test('XML-glugginn segir það sama þegar ekkert netfang er til', () => {
  const lina = /const hvad = j\.retriedWithoutElectronic[\s\S]*?;\n(?=    const rad)/.exec(SRC)[0];
  const texti = (j) => vm.runInNewContext(lina + ' hvad', { j, nr: 999 });
  assert.match(texti(Object.assign({}, EKKERT, { bord_sleppt: false })), /Aðeins krafan fór í netbanka[\s\S]*fór EKKI til viðskiptavinarins[\s\S]*netfang/);
  assert.match(texti(POSTUR), /sendur í pósti á a@b\.is/);
  assert.match(texti(Object.assign({}, EKKERT, { mode: 'draft' })), /sem drög/);
});

test('þegar póstur fór stendur netfangið; drög eru ekki sögð send', () => {
  const { F } = hlada();
  assert.match(F.deliveryNote(POSTUR), /sent í pósti á a@b\.is/);
  assert.doesNotMatch(F.deliveryNote(Object.assign({}, EKKERT, { mode: 'draft' })), /sent í pósti/);
});

test('stök sending með bord_sleppt: gluggi segir frá þótt XML-glugginn komi ekki', () => {
  const { F, ut } = hlada();
  assert.ok(F.tilkynnaSendingu, 'vantar tilkynnaSendingu');
  F.tilkynnaSendingu(SALA, EKKERT);
  assert.equal(ut.alert.length, 1);
  assert.match(ut.alert[0], /aðeins krafan var stofnuð[\s\S]*fór EKKI[\s\S]*netfang/);
  assert.equal(ut.toast.length, 0);
  F.tilkynnaSendingu(SALA, POSTUR);
  assert.match(ut.toast[0], /sent í pósti á a@b\.is/);
});

test('sölusending (söluglugginn): reiturinn er ekki grænt „send" þegar ekkert barst', async () => {
  const fake = () => ({ style: {}, innerHTML: '', querySelector: () => null });
  const { F, ut } = hlada({ ok: true, num: 'R-009100', id: 7, afhent: ' — x', oafhent: true });
  const reitur = fake();
  await F.sendaIReit(reitur, 'R-009100', 7);
  assert.match(reitur.innerHTML, /aðeins krafan var stofnuð[\s\S]*fór EKKI[\s\S]*netfang/);
  assert.doesNotMatch(reitur.innerHTML, /✓/);
  assert.equal(ut.toast.length, 0);
  assert.match(SRC, /oafhent: ekkertAfhent\(j\)/);
});
