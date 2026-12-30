// Þjónustusamningur (550): verðskráin í Sérákvæði prentast sem Viðauki 1 á sér síðu (21.12.2026, Agnar: „sundurliðunina … á sér blaðsíðu").
// lesaVerdskra er sótt ÚR patch-skránni sjálfri og keyrð á orðréttum texta Center-samninganna (9 vistuð form bera sama texta).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '550-thjonustusamningar.js'), 'utf8');
const m = /function lesaVerdskra\(txt\) \{[\s\S]*?\n  \}\n/.exec(src);
const mh = /const an_heimildar = txt => [^\n]*\n/.exec(src);   // lesararnir taka innri „(Heimild: …)" út áður en þeir lesa
const lesa = m && mh ? new Function(mh[0] + m[0] + '\nreturn lesaVerdskra;')() : null;

const CENTER = [
  'Verð — skv. samþykktum kjörum Center Hotels (Melissa M. Munguia, staðfest 03.–04.12.2026), af gildandi verðskrá Brunahólfs Slökkvitækis ehf.:',
  '',
  'Fastir liðir (enginn afsláttur):', '• Akstur — 3.500 kr', '• Skýrslugerð og vottun — 3.500 kr', '• Uppsetning — 2.350 kr', '',
  'Yfirferð (20% afsláttur):', '• CO2 2 kg — 2.616 kr', '• CO2 5 kg — 2.616 kr', '• Duft 2 kg ABC — 2.322 kr', '• Duft 6 kg ABC — 2.710 kr',
  '• Duft 9 kg ABC — 3.355 kr', '• Léttvatn 6 L — 2.520 kr', '• Reykskynjari — 1.877 kr', '',
  'Hleðsla (25% afsláttur):', '• Duft 2 kg ABC — 3.146 kr', '• Duft 6 kg ABC — 5.087 kr', '• Duft 9 kg ABC — 6.835 kr', '• Léttvatn 6 L — 5.087 kr', '• Léttvatn 9 L — 5.716 kr', '',
  'Brunaslöngur, yfirferð (35% afsláttur) — 2.825 kr', 'Eldvarnateppi 1x1m (enginn afsláttur skilgreindur) — 3.137 kr', 'Ný tæki — 20% afsláttur af listaverði', '',
  'Verð án vsk. Taka breytingum ef verðskrá breytist. Greiðslufrestur 22 dagar.',
  '(Heimild: slökkvitækjatilboð 13.11.2026 / discount_tiers id 2.)'
].join('\n');

test('lesaVerdskra finnst í patch-skránni', () => { assert.ok(lesa, 'lesaVerdskra vantar í 550'); });

test('Center-textinn: þrjár töflur, þrír stakir liðir, skilmálar — og ekkert tapast', () => {
  const r = lesa(CENTER);
  assert.ok(r, 'textinn skildist ekki');
  assert.deepStrictEqual(r.hopar.map(g => [g.heiti, g.kjor, g.linur.length]), [['Fastir liðir', 'enginn afsláttur', 3], ['Yfirferð', '20% afsláttur', 7], ['Hleðsla', '25% afsláttur', 5]]);
  assert.deepStrictEqual(r.hopar[1].linur[3], ['Duft 6 kg ABC', '2.710']);
  assert.deepStrictEqual(r.stakar, [
    { heiti: 'Brunaslöngur, yfirferð', kjor: '35% afsláttur', verd: '2.825' },
    { heiti: 'Eldvarnateppi 1x1m', kjor: 'enginn afsláttur skilgreindur', verd: '3.137' },
    { heiti: 'Ný tæki', kjor: '20% afsláttur af listaverði', verd: '' }
  ]);
  assert.deepStrictEqual(r.skilmalar, ['Verð án vsk. Taka breytingum ef verðskrá breytist. Greiðslufrestur 22 dagar.']);
  assert.match(r.inngangur, /Center Hotels.*\.$/, 'inngangur endar á punkti, ekki tvípunkti');
  assert.ok(!/\.\.$/.test(r.inngangur), 'enginn tvöfaldur punktur á eftir „ehf.“');
  // öll 15 verðin úr textinum eru í niðurstöðunni (ekkert fellur út)
  const verd = [].concat(...r.hopar.map(g => g.linur.map(l => l[1])), r.stakar.map(x => x.verd).filter(Boolean));
  assert.strictEqual(verd.length, 17);
  assert.strictEqual(new Set(CENTER.match(/[\d]\.[\d]{3} kr/g)).size, new Set(verd.map(x => x + ' kr')).size);
});

test('innri „Heimild: discount_tiers" prentast aldrei á skjal til viðskiptavinar', () => {
  const r = lesa(CENTER);
  assert.ok(!JSON.stringify(r).includes('discount_tiers'));
  assert.ok(!JSON.stringify(r).includes('Heimild'));
});

test('annar texti → null (Sérákvæði prentast eins og áður)', () => {
  assert.strictEqual(lesa('Þjónusta skal veitt á virkum dögum.'), null);
  assert.strictEqual(lesa(''), null);
  assert.strictEqual(lesa(null), null);
  assert.strictEqual(lesa('Verð — gildir í eitt ár.\n• Akstur — 3.500 kr'), null, 'of fáar línur til að heita verðskrá');
});

test('samningurinn er tengdur: samantekt á síðu 1, Viðauki 1 á sér síðu, valkostur við gamla textann', () => {
  assert.match(src, /const vs = lesaVerdskra\(o\.serakvaedi\)/);
  assert.match(src, /break-before:page;page-break-before:always/, 'viðaukinn byrjar á nýrri síðu');
  assert.match(src, /Viðauki 1 · Verðskrá/);
  assert.match(src, /er í <b>Viðauka 1<\/b> á síðu 2/);
  assert.match(src, /gr\(o\.an_2gr \? 3 : 4, 'Sérákvæði'\) \+ '<p style="' \+ P \+ ';white-space:pre-wrap">'/, 'gamla leiðin stendur fyrir texta sem skilst ekki');
  assert.match(src, /\+\s*\n\s*vidauki;/, 'viðaukinn er á eftir undirskriftarblokkinni');
});

// ── þétta sniðið (aðeins prósentur) og innri „Heimild"-línan ──
const mk = /function lesaKjor\(txt\) \{[\s\S]*?\n  \}\n/.exec(src);
const lesaKjor = mk && mh ? new Function(mh[0] + mk[0] + '\nreturn lesaKjor;')() : null;
const anHeimildar = mh ? new Function(mh[0] + '\nreturn an_heimildar;')() : null;
const THETT = [
  'Verð — skv. samþykktum kjörum Center Hotels (Melissa M. Munguia, staðfest 03.–04.12.2026), af gildandi verðskrá Brunahólfs Slökkvitækis ehf.:',
  'Yfirferð: 20% afsláttur', 'Hleðsla: 25% afsláttur', 'Brunaslöngur, yfirferð: 35% afsláttur', 'Reykskynjari, yfirferð: 20% afsláttur',
  'Ný tæki: 20% afsláttur af listaverði', 'Fastir liðir (akstur, skýrslugerð og vottun, uppsetning): enginn afsláttur',
  'Verð án vsk. Greiðslufrestur 22 dagar.', '(Heimild: discount_tiers id 2, samþykkt 03.–04.12.2026.)'
].join('\n');

test('þétta sniðið: kjarabox með sex línum, skilmálar, engin heimild og enginn tvöfaldur punktur', () => {
  assert.ok(lesaKjor && anHeimildar, 'föllin vantar');
  assert.strictEqual(lesa(THETT), null, 'ekki full verðskrá (engin tæki)');
  const r = lesaKjor(THETT);
  assert.ok(r);
  // 21.12.2026: kassarnir bera prósentuna sér (kort), svo rúmist fleiri flokkar og aðrar gerðir af kjörum
  assert.strictEqual(r.kort.length, 6);
  assert.deepStrictEqual(r.kort[0], { tegund: 'pct', heiti: 'Yfirferð', pct: '20', extra: '' });
  assert.deepStrictEqual(r.kort.slice(1, 5).map(k => [k.heiti, k.pct, k.extra]), [['Hleðsla', '25', ''], ['Brunaslöngur, yfirferð', '35', ''], ['Reykskynjari, yfirferð', '20', ''], ['Ný tæki', '20', 'af listaverði']]);
  assert.deepStrictEqual(r.kort[5], { tegund: 'pct0', heiti: 'Fastir liðir (akstur, skýrslugerð og vottun, uppsetning)', txt: 'enginn afsláttur' });
  assert.strictEqual(r.fastir, null); assert.deepStrictEqual(r.rodir, []);
  assert.deepStrictEqual(r.skilmalar, ['Verð án vsk. Greiðslufrestur 22 dagar.']);
  assert.ok(!/\.\.$/.test(r.inngangur));
  assert.ok(!JSON.stringify(r).includes('discount_tiers'));
});

test('þétta sniðið: fastir liðir með verði, tímavinna og verðlínur — hvert verð stendur óbreytt, óþekkt lína fer í skilmála', () => {
  const r = lesaKjor(['Verð — skv. samþykktum kjörum Prófunarhótela:', 'Yfirferð: 20% afsláttur', 'Fastir liðir (enginn afsláttur): Akstur 3.500 kr, Uppsetning 2.350 kr',
    'Brunakerfi: tímavinna utan afsláttar — dagvinna 14.900 kr, yfirvinna 22.350 kr, akstur 5.900 kr', 'Ársskoðun stigleiðslu | fast verð | 45.000 kr', 'Greiðslufrestur 22 dagar.'].join('\n'));
  assert.deepStrictEqual(r.fastir, { kjor: 'enginn afsláttur', linur: [['Akstur', '3.500'], ['Uppsetning', '2.350']] });
  assert.deepStrictEqual(r.kort[1], { tegund: 'timi', heiti: 'Brunakerfi', dagvinna: '14.900', yfirvinna: '22.350', akstur: '5.900' });
  assert.deepStrictEqual(r.rodir, [{ heiti: 'Ársskoðun stigleiðslu', kjor: 'fast verð', verd: '45.000' }]);
  assert.deepStrictEqual(r.skilmalar, ['Greiðslufrestur 22 dagar.']);
});

test('„(Heimild: …)" er tekin út úr texta sem prentast sem Sérákvæði', () => {
  assert.strictEqual(anHeimildar('Línan.\n(Heimild: discount_tiers id 2.)\nÖnnur'), 'Línan.\nÖnnur');
  assert.strictEqual(lesaKjor('Verð — eitt.\nYfirferð: 20% afsláttur'), null, 'aðeins ein kjaralína er ekki kjarabox');
  assert.match(src, /esc\(an_heimildar\(o\.serakvaedi\)\)/, 'gamla leiðin síar Heimild-línuna');
});

test('innri heimild aftan við texta í sömu línu fer líka út, annað stendur óbreytt', () => {
  assert.strictEqual(anHeimildar('Afsláttur 20% (Heimild: innri (tilvísun) hér)\n  (Heimild: annað)\nSkoðun í maí (fyrri hluta).'), 'Afsláttur 20%\nSkoðun í maí (fyrri hluta).');
  const k = lesaKjor('Verð — eitt:\nYfirferð: 20% afsláttur (Heimild: innri)\nHleðsla: 15% afsláttur');
  assert.deepStrictEqual(k.kort.map(x => [x.heiti, x.pct, x.extra]), [['Yfirferð', '20', ''], ['Hleðsla', '15', '']]);
});
