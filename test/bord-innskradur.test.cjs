/* „Ég er" (patch 350): án vals á vélinni ræður innskráði notandinn; valið sjálft er áfram frjálst.
 *   node --test test/bord-innskradur.test.cjs
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KODI = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '350-bord-starfsmenn.js'), 'utf8');
const bid = () => new Promise((r) => setImmediate(r));

async function vel({ innskradur, geymt, listi } = {}) {
  const geymsla = new Map(geymt ? [['vb_starfsmadur', geymt]] : []);
  const tilkynnt = [];
  const window = {
    __hubNotandiP: Promise.resolve(innskradur ? { authed: true, user: { nafn: innskradur } } : { authed: false }),
    __bordStarfsmadurAskrift: [(n) => tilkynnt.push(n)],
    AppSettings: { path: (k) => (k === 'bord_starfsmenn' ? listi || null : null) }
  };
  vm.runInNewContext(KODI, {
    window, AppSettings: window.AppSettings, console: { log() {} }, setTimeout: () => 0,
    MutationObserver: class { observe() {} },
    localStorage: { getItem: (k) => geymsla.get(k) ?? null, setItem: (k, v) => geymsla.set(k, String(v)), removeItem: (k) => geymsla.delete(k) },
    document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, addEventListener() {} }
  });
  await bid();
  return { B: window.BordStarfsmadur, geymsla, tilkynnt };
}

test('ekkert valið á vélinni: borð innskráða notandans, ekki Agnars', async () => {
  for (const [nafn, bord] of [['Bjarndís Jónsdóttir', 'Bjarndís'], ['Annþór Próf', 'Anni'], ['Afgreiðsla', 'Afgreiðsla'], ['Agnar Próf', 'Agnar']]) {
    const v = await vel({ innskradur: nafn });
    assert.strictEqual(v.B.get(), bord, nafn);
    assert.strictEqual(v.geymsla.size, 0, 'sjálfgildið er ekki vistað á vélina');
  }
});

test('áskrifendum er sagt frá þegar innskráningin breytir borðinu', async () => {
  const v = await vel({ innskradur: 'Binni Próf' });
  assert.deepStrictEqual(v.tilkynnt, ['Binni']);
});

test('starfsmaður án eigin borðs fær sameiginlegu sýnina; lota og óinnskráð vél óbreytt', async () => {
  assert.strictEqual((await vel({ innskradur: 'Lena Próf' })).B.get(), 'Allir');
  assert.strictEqual((await vel({ innskradur: 'Lota (Claude)' })).B.get(), 'Agnar');
  assert.strictEqual((await vel({})).B.get(), 'Agnar');
});

test('valið á vélinni ræður alltaf, líka þótt annar sé innskráður', async () => {
  const v = await vel({ innskradur: 'Bjarndís Próf', geymt: 'Afgreiðsla' });
  assert.strictEqual(v.B.get(), 'Afgreiðsla');
  v.B.set('Agnar');
  assert.strictEqual(v.B.get(), 'Agnar');
});

test('útskráning gleymir aðeins eigin borði þess sem skráir sig út', async () => {
  const a = await vel({ innskradur: 'Binni Próf', geymt: 'Binni' });
  a.B.gleymaVali();
  assert.strictEqual(a.geymsla.has('vb_starfsmadur'), false);
  const b = await vel({ innskradur: 'Binni Próf', geymt: 'Afgreiðsla' });
  b.B.gleymaVali();
  assert.strictEqual(b.geymsla.get('vb_starfsmadur'), 'Afgreiðsla');
});

test('„hver gerði þetta“: eigið nafn þess innskráða, aldrei nafn annars; lota og óinnskráð vél skila tómu', async () => {
  for (const [nafn, vaent] of [['Bjarndís Jónsdóttir', 'Bjarndís'], ['Annþór Próf', 'Anni'], ['Lena Próf', 'Lena'], ['Lota (Claude)', ''], ['Claude', ''], [undefined, '']]) {
    assert.strictEqual((await vel({ innskradur: nafn })).B.innskradur(), vaent, String(nafn));
  }
  // Borðvalið á vélinni breytir því ekki hver er innskráður.
  assert.strictEqual((await vel({ innskradur: 'Bjarndís Próf', geymt: 'Afgreiðsla' })).B.innskradur(), 'Bjarndís');
});

test('bílstjórasíðan skráir ekki staðsetningu á nafn sem enginn valdi', () => {
  const k = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '219-bilstjori.js'), 'utf8');
  const get = /function getEmp\(\)[^\n]*/.exec(k)[0];
  assert.ok(!/innskradur/.test(get), 'getEmp ræður logAct (staðsetning) og má aðeins lesa valið nafn');
});
