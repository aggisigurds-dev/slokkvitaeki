/* tools/lesa-skyrslur-drive.cjs: kaflarnir „Annað:" og „Athugasemdir:" og sannprófunin fyrir vistun.
 *   node --test test/lesa-skyrslur-kaflar.test.cjs
 */
const test = require('node:test');
const assert = require('node:assert');
const { lesaSkyrslu, kaflar, tillaga } = require('../tools/lesa-skyrslur-drive.cjs');

const skyrsla = (annad, aths) => [
  'Skýrsla vegna úttektar hjá',
  'fyrirtækinu Prófhúsið. Kt 111111-1110',
  'Tæki voru yfirfarin af Slökkvitæki ehf í mars 2026',
  'Slökkvitæki léttvatn 6-9 ltr. Fjöldi: 3 Í lagi: já',
  'Annað:', annad, 'Athugasemdir:', aths, 'Fyrir hönd Slökkvitæki ehf', 'Prófari'
].join('\n');

test('margar línur fylgja, og tómur reitur gleypir ekki undirskriftina', () => {
  assert.deepStrictEqual(kaflar(skyrsla('Öll tæki í lagi. Skipt um\nrafhlöður', 'Einu tæki bætt við\ní stigagang')),
    { annad: 'Öll tæki í lagi. Skipt um rafhlöður', athugasemdir: 'Einu tæki bætt við í stigagang' });
  assert.deepStrictEqual(kaflar(skyrsla('—', '')), { annad: null, athugasemdir: null });
  assert.deepStrictEqual(kaflar(skyrsla('x', 'Engar athugasemdir')), { annad: null, athugasemdir: null });
});

test('án lokamerkis er kaflinn ómældur', () => {
  assert.deepStrictEqual(kaflar('Athugasemdir:\nhalf skýrsla án undirskriftar'), { annad: null, athugasemdir: null });
});

test('aðeins vistað þegar kennitala OG ár stemma', () => {
  const les = lesaSkyrslu(skyrsla('—', 'Vantar skilti'));
  assert.strictEqual(les.athugasemdir, 'Vantar skilti');
  assert.deepStrictEqual(tillaga(les, { report_year: 2026 }, '1111111110'),
    { gildi: { athugasemdir: 'Vantar skilti', annad: null, aths_ar: 2026 } });
  assert.ok(tillaga(les, { report_year: 2025 }, '111111-1110').sleppt);
  assert.ok(tillaga(les, { report_year: 2026 }, '222222-2220').sleppt);
  assert.ok(tillaga(les, { report_year: 2026 }, null).sleppt);
});
