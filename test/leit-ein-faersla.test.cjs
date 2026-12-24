// Próf: hver síða einu sinni í leitinni (56) og „(stilla)"-tenglarnir í síma (46). 24.12.2026
//   node --test test/leit-ein-faersla.test.cjs
// Mælt: leitin las alla .vnav-btn, líka falda, og sagði „Hliðarstika" við þá alla; Samþykkja, Tölvupóstar, Póstsvörun og
// Markmið stóðu þar tvisvar með sama heiti. Regla Agnars: engri síðu er lokað — falin síða sem virkar finnst áfram.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');

const hnappur = (texti, o = {}) => ({
  textContent: texti, dataset: Object.assign(o.view ? { view: o.view } : {}, o.dataset), style: { display: o.inline || '' },
  css: o.css || 'flex', target: o.target || '', smellir: 0, click() { this.smellir++; },
  getAttribute: (n) => (n === 'href' ? o.href || null : null)
});

function leit({ nav = [], sidur = [], hamir = [], einingar = [], vidbot = {} }) {
  const opnad = [];
  const w = Object.assign({
    setTimeout: () => 0, clearTimeout() {}, console: { log() {}, warn() {} }, location: { hash: '', href: '' }, history: {},
    getComputedStyle: (b) => ({ display: b.style.display === 'none' ? 'none' : b.css }), open: (u) => opnad.push(u),
    AppProfiles: { allPages: () => sidur, stjornandaSida: () => false },
    Bord368: { hamir: () => hamir, einingar: () => einingar },
    HlidarstikaMidar: { SEC: [['Fjármál', ['income']], ['Vettvangur', ['workshop2']]] },
    document: {
      readyState: 'complete', body: {}, head: { appendChild() {} }, addEventListener() {}, createElement: () => ({}),
      getElementById: () => null, querySelector: () => null, querySelectorAll: (s) => (s === '.vnav-btn' ? nav : [])
    }
  }, vidbot);
  w.window = w;
  vm.runInNewContext(les('56-global-search.js'), w);
  const S = w.GlobalSearch.sidur();
  return { G: w.GlobalSearch, S, opnad, heiti: S.map((r) => r.title), finna: (t) => S.filter((r) => r.title.indexOf(t) === 0) };
}

test('falin síða sem virkar finnst áfram: neðst, merkt „Ekki í valmynd", og opnast', () => {
  const maela = hnappur('Mælaborð 3', { view: 'maelabord', inline: 'none' }), taeki = hnappur('Þjónustutæki', { view: 'field', css: 'none' });
  const h = leit({ nav: [maela, taeki, hnappur('Sala', { view: 'sala' })] });
  const allt = h.G.sidurFyrir('', h.S);
  assert.deepEqual([...allt.slice(-2).map((r) => r.title + '|' + r.meta)], ['Mælaborð|Ekki í valmynd', 'Þjónustutæki|Ekki í valmynd']);
  assert.equal(allt[0].meta, 'Hliðarstika');
  const r = h.G.sidurFyrir('maelabord', h.S);
  assert.equal(r[0].title, 'Mælaborð');
  r[0].opna();
  assert.equal(maela.smellir, 1);
});

test('falin síða raðast á eftir þeim sem sjást, líka þegar heitið er nákvæmt', () => {
  const h = leit({ nav: [hnappur('Reikningar', { css: 'none' }), hnappur('Reikninga-póstur', { view: 'reikninga-postur' })] });
  assert.deepEqual([...h.G.sidurFyrir('reikningar', h.S).map((r) => r.title)], ['Reikninga-póstur', 'Reikningar']);
});

test('„Sjá meira" er samanbrot, ekki felun', () => {
  const h = leit({ nav: [hnappur('Bakendi', { view: 'bakendi', css: 'none', dataset: { sbmMeira: '' } })] });
  assert.equal(h.S[0].meta, 'Hliðarstika');
});

test('sama síða á tveimur stöðum: ein færsla, og leitarorð beggja finna hana', () => {
  const h = leit({
    nav: [hnappur('Þjónustuborð', { view: 'verkbord' }), hnappur('Tekjur', { view: 'income' }), hnappur('Viðskiptavinavefir', { href: '/gatt-admin/', target: '_blank' })],
    sidur: [{ k: 'bord', label: 'Þjónustuborð', short: 'Borð' }, { k: 'income', label: 'Innkoma' }, { k: 'br-thjonustugatt', label: 'Þjónustugátt · stjórnborð', url: '/gatt-admin/' }]
  });
  for (const t of ['Þjónustuborð', 'Tekjur', 'Viðskiptavinavefir']) assert.equal(h.finna(t).length, 1, t);
  assert.equal(h.finna('Innkoma').length + h.finna('Þjónustugátt').length, 0);
  assert.equal(h.G.sidurFyrir('innkoma', h.S)[0].title, 'Tekjur');
  assert.equal(h.G.sidurFyrir('verkbord', h.S)[0].title, 'Þjónustuborð');
  const gatt = h.G.sidurFyrir('thjonustugatt', h.S)[0];
  assert.equal(gatt.title, 'Viðskiptavinavefir');
  assert.match(gatt.meta, /líka „Þjónustugátt/);
  gatt.opna();
  assert.deepEqual(h.opnad, ['/gatt-admin/']);
});

test('hlutar af Brunahólfi með sömu rót eru ekki sama síðan', () => {
  const B = 'https://brunaholf.netlify.app/?embed=1#';
  const h = leit({ sidur: [{ k: 'a', label: 'Vinnubók', url: B + 'vinnubok' }, { k: 'b', label: 'Drög-stöð', url: B + 'drogstod' }] });
  assert.equal(h.finna('Vinnubók').length + h.finna('Drög-stöð').length + h.finna('Brunahólf — stjórnborð').length, 3);
});

test('ólíkir staðir með sama heiti: kaflinn eða borðið stendur á eftir heitinu', () => {
  const h = leit({
    nav: [hnappur('Verkstæði', { view: 'workshop' }), hnappur('Verkstæði', { view: 'workshop2' })],
    hamir: [{ k: 'samthykki', l: 'Samþykkja' }, { k: 'krofur', l: 'Kröfur' }], einingar: [{ k: 'postsvorun', t: 'Póstsvörun' }, { k: 'krofur', t: 'Kröfur' }],
    sidur: [{ k: 'samthykkja', label: 'Samþykkja' }]
  });
  assert.deepEqual([...h.finna('Samþykkja').map((r) => r.title)], ['Samþykkja · Þjónustuborð, hamur', 'Samþykkja · síða í öppunum']);
  assert.deepEqual([...h.finna('Póstsvörun').map((r) => r.title)], ['Póstsvörun · Þjónustuborð, eining', 'Póstsvörun · sér síða']);
  assert.deepEqual([...h.finna('Verkstæði').map((r) => r.title)], ['Verkstæði · Valmynd', 'Verkstæði · Vettvangur']);
  assert.deepEqual([...h.finna('Kröfur').map((r) => r.title)], ['Kröfur']);   // eining með eigin ham: sami staður
  assert.equal(new Set(h.heiti).size, h.heiti.length);
  // sami kafli líka: lykill síðunnar greinir þær að
  const eins = leit({ nav: [hnappur('Annað', { view: 'x1' }), hnappur('Annað', { view: 'x2' })] });
  assert.deepEqual([...eins.finna('Annað').map((r) => r.title)], ['Annað · Valmynd (x1)', 'Annað · Valmynd (x2)']);
});

test('hnappur sem opnar ekki sína síðu kemur ekki upp: svæft borð, lokuð síða', () => {
  const svaef = leit({ nav: [hnappur('Lánstæki', { view: 'lanstaeki' }), hnappur('Sala', { view: 'sala' })], vidbot: { Djupdvali: { sofandi: (v) => v === 'lanstaeki' } } });
  assert.deepEqual([svaef.finna('Lánstæki').length, svaef.finna('Sala').length], [0, 1]);
  const lokad = leit({
    nav: [hnappur('Tekjur', { view: 'income', css: 'none' }), hnappur('Sala', { view: 'sala' }), hnappur('Fletta upp', { dataset: { adgOk: '' } }), hnappur('Verkefni')],
    sidur: [{ k: 'income', label: 'Tekjur' }], vidbot: { Adgangsstyring: { stada: () => ({ takmorkun: ['slokk:sala', 'slokk:@fletta-upp'] }) } }
  });
  assert.deepEqual(['Tekjur', 'Sala', 'Fletta upp', 'Verkefni'].map((t) => lokad.finna(t).length), [0, 1, 1, 0]);
});

test('sameina: stillingalína fellur út, sýnilegur hnappur vinnur falinn, ekkert annað hverfur', () => {
  const { G } = leit({});
  const f = (title, stadur, o) => Object.assign({ type: 'sida', title, stadur, key: G._norm(title), meta: 'Hliðarstika', iStiku: true, kafli: 'Valmynd' }, o);
  const r = G._sameina([f('Google Sheet (stilla)', 'h:1'), f('Tekjur gamla', 'v:t', { falin: true }), f('Tekjur', 'v:t'), f('Sala', 'v:s'), f('Kerfi', 'v:k', { falin: true })]);
  assert.deepEqual([...r.map((x) => x.title + '|' + x.meta)], ['Tekjur|Hliðarstika', 'Sala|Hliðarstika', 'Kerfi|Ekki í valmynd']);
});

// ── 46: Tenglar. AppSettings (85) hleðst á eftir 46, svo heitið verður að leiðréttast þegar stillingarnar koma.
function tenglar() {
  const takki = (k) => { const m = { textContent: '' }, a = new Set(); return { k, m, a, querySelector: () => m, toggleAttribute: (n, á) => (á ? a.add(n) : a.delete(n)), addEventListener() {} }; };
  const T = { google_sheet: takki('google_sheet'), google_drive: takki('google_drive') }, storage = { addEventListener() {} };
  let kafli = null; const bid = [], stillar = [], stilar = [];
  const ur = (s) => { const m = String(s).match(/data-(?:qkey|qlbl)="(\w+)"/); return m ? (/qlbl/.test(s) ? T[m[1]].m : kafli && T[m[1]]) : null; };
  const nav = { querySelector: () => kafli, appendChild: (n) => { kafli = n; } };
  const w = {
    console: { log() {} }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, setTimeout: (f) => bid.push(f),
    MutationObserver: class { observe() {} },
    document: {
      body: {}, getElementById: () => null, head: { appendChild: (n) => stilar.push(n.textContent) },
      createElement: () => ({ querySelector: (s) => (s === '#qlink-storage' ? storage : ur(s)) }), querySelector: (s) => (s === 'nav.view-nav' ? nav : ur(s))
    }
  };
  w.window = w;
  vm.runInNewContext(les('46-quick-links.js'), w);
  return { T, stilar, bid, stillingarKoma(slodir) {
    w.AppSettings = { path: (p) => (p === 'tenglar' ? slodir : slodir[p.split('.')[1]]), isLoaded: () => true, onChange: (f) => stillar.push(f), save: async () => {} };
    bid.splice(0).forEach((f) => f());
  }, breyta: () => stillar.forEach((f) => f()) };
}

test('skráður tengill missir „(stilla)" þegar stillingarnar koma; óskráður er merktur og falinn í síma', () => {
  const t = tenglar(), slodir = { google_drive_url: 'https://drive.google.com/x' };
  assert.equal(t.T.google_drive.m.textContent, 'Google Drive (stilla)');
  t.stillingarKoma(slodir);
  assert.equal(t.T.google_drive.m.textContent, 'Google Drive');
  assert.deepEqual([t.T.google_drive.a.has('data-vantar-slod'), t.T.google_sheet.a.has('data-vantar-slod')], [false, true]);
  assert.match(t.stilar.join('\n'), /@media \(max-width:900\.98px\) \{ nav\.view-nav \.qlinks-btn\[data-vantar-slod\] \{ display:none; \} \}/);
  slodir.google_sheet_url = 'https://docs.google.com/y';
  t.breyta();
  assert.equal(t.T.google_sheet.m.textContent, 'Google Sheet');
  assert.equal(t.T.google_sheet.a.has('data-vantar-slod'), false);
});
