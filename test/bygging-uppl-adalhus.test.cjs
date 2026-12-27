// 27.12.2026 — „Greining fasteignar": smáhýsi (spennistöð, gasgeymir, skúr) og mislesnar töflur mega aldrei gefa stærð hússins.
const test = require('node:test');
const assert = require('node:assert');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const modul = import(pathToFileURL(path.join(__dirname, '..', 'netlify', 'functions', 'bygging-uppl.js')).href);
const t = (dags, matshluti, m2, heimilisfang, haedir) => ({ r: { infoUrl: dags + matshluti, dags }, l: { matshluti, bruttoflotur_m2: m2, heimilisfang, haedir: (haedir || [m2]).map((x) => ({ brutto_m2: x })) } });
const velja = async (o) => (await modul).veljaTofla(o);

test('nýrri tafla gasgeymis víkur fyrir töflu hússins', async () => {
  const v = await velja({ husLabel: 'Skeifan 9', fjoldiTaflna: 2, lesnar: [t('2021-08-24', '02', 16.5, 'Skeifan9,Reykjavik'), t('2018-05-08', '01', 2273.6, 'Skeifan 9Reykjavik')] });
  assert.equal(v.valin.l.bruttoflotur_m2, 2273.6);
});
test('aðeins smáhýsi lesið → engin tala', async () => {
  const v = await velja({ husLabel: 'Klapparstígur 38', fjoldiTaflna: 1, lesnar: [t('2020-08-25', '02', 18, 'Klapparstigur38')] });
  assert.equal(v.valin, null); assert.equal(v.hafnad, 1);
});
test('mislesin heildartala (hæð stærri en húsið) víkur, skrásetjari í heimilisfangi truflar ekki', async () => {
  const v = await velja({ husLabel: 'Hverfisgata 105', fjoldiTaflna: 3, lesnar: [t('2020-02-04', '05', 3.818, 'iHverfisgata 105', [833.6, 6.4]), t('2008-10-14', '05', 3818.3, 'Hverfisgata 105 Skrasetari: Stefan', [900]), t('2005-11-21', '05', 3792.6, 'Hverfisgata 105', [900])] });
  assert.equal(v.valin.l.bruttoflotur_m2, 3818.3);
});
test('ólesin tafla á lóð og ekkert heimilisfang á blaðinu → engin tala (Þverholt 24)', async () => {
  const v = await velja({ husLabel: 'Þverholt 24', fjoldiTaflna: 11, lesnar: [t('2010-01-01', '01', 900, 'Thverholt 20')] });
  assert.equal(v.valin, null);
});
test('val notanda (mhl) ræður alltaf, líka smáhýsi', async () => {
  const v = await velja({ mhl: '02', husLabel: 'Skeifan 9', fjoldiTaflna: 1, lesnar: [t('2021-08-24', '02', 16.5, 'Skeifan 9')] });
  assert.equal(v.valin.l.bruttoflotur_m2, 16.5);
});
