// Félag sem einhver TÓK úr þjónustu er úti á öllum síðum (24.12.2026). Reglan (153) var afrituð í átta skrár og afskráningin gleymdist í
// þeim öllum: tækjatalan á árskortinu hélt félaginu inni á Leiðsögn, hjá Bílstjóra og í hnitavinnunni.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const D = path.join(__dirname, '..', 'js', 'patches'), les = (f) => fs.readFileSync(path.join(D, f), 'utf8').replace(/\r\n/g, '\n');
const win = { SUPABASE_URL: '', SUPABASE_KEY: '' };
vm.runInNewContext(les('177-inservice-clients.js'), { window: win, console: { log() {}, warn() {} }, fetch: async () => ({ ok: false }), setTimeout, localStorage: { getItem: () => null, setItem() {} }, document: { addEventListener() {} } });
const afskrad = win.InServiceClients.afskrad;
const TAEKI = { equipment: { co2: 5 }, inspect_month: 5 };

test('reglan: skýr afskráning vinnur, en röðin í fyrirtaeki ræður sé hún í þjónustu', () => {
  assert.equal(afskrad({ id: 1, er_i_thjonustu: false }, { ...TAEKI, removed_from_service_at: '2026-10-01' }), true);
  assert.equal(afskrad({ id: 1 }, { ...TAEKI, subscribed: false }), true);
  assert.equal(afskrad({ id: 1, er_i_thjonustu: true }, { ...TAEKI, removed_from_service_at: '2026-10-01', subscribed: false }), false);
  assert.equal(afskrad({ id: 1, er_i_thjonustu: false }, TAEKI), false, 'enginn hefur flokkað félagið');
  assert.equal(afskrad({ id: 1 }, null), false); assert.equal(afskrad(null, { subscribed: false }), true);
});

const fall = (skra, haus, lok) => { const k = les(skra), a = k.indexOf(haus), b = k.indexOf(lok, a); assert.ok(a >= 0 && b > a, skra + ': ' + haus); return k.slice(a, b + lok.length); };
const F = { af: { id: 1, nafn: 'Afskráð', er_i_thjonustu: false }, inni: { id: 2, nafn: 'Inni', er_i_thjonustu: true }, brk: { id: 3, nafn: 'Brunakerfi', er_i_thjonustu: false }, aftur: { id: 4, nafn: 'Aftur inn', er_i_thjonustu: true } };
const ARS = { 1: { ...TAEKI, removed_from_service_at: '2026-10-01', subscribed: false }, 2: TAEKI, 3: { ...TAEKI, subscribed: false }, 4: { ...TAEKI, removed_from_service_at: '2026-01-01' } }, BRU = { 3: { x: 1 } };
const heimur = () => { const w = { InServiceClients: { ...win.InServiceClients, hasCo: () => true, has: () => true, loaded: () => true }, Companies: { list: Object.values(F) }, AppSettings: { path: (k) => (k === 'arsskodun_customers' ? ARS : BRU) } };
  return { window: w, InServiceClients: w.InServiceClients, Companies: w.Companies, AppSettings: w.AppSettings, path: w.AppSettings.path, Object, String, Boolean, console }; };
const nofn = (l) => Array.from(l, (c) => (c.co || c).id).join();

test('Bílstjóri (219): afskráð félag er úti, brunakerfissamningur heldur sínu', () => {
  const f = vm.runInNewContext('(' + fall('219-bilstjori.js', 'function inService(c, ars, bru) {', '\n  }') + ')', heimur());
  assert.equal(nofn(Object.values(F).filter((c) => f(c, ARS[c.id], BRU[c.id]))), '2,3,4');
});
test('Leiðsögn (161): kortið, listinn, teljararnir og mánuðirnir nota allir regluna', () => {
  const k = les('161-leidsogn.js');
  const s = heimur(); Object.assign(s, { readGc: () => ({}), lookupCoord: () => [64, -21], statusFor: () => ({}) });
  vm.runInNewContext(fall('161-leidsogn.js', 'function afskrad(c, ars) {', '}\n') + fall('161-leidsogn.js', 'function getCustomers() {', '\n  }') + fall('161-leidsogn.js', 'function buildAllWithStatus() {', '\n  }') + ';this.a=getCustomers();this.b=buildAllWithStatus();', s);
  assert.equal(nofn(s.a), '2,3,4'); assert.equal(nofn(s.b), '2,3,4');
  assert.equal((k.match(/const hasContract = !!bru \|\| \(!afskrad\(c, ars\) &&/g) || []).length, 3);
  assert.match(k, /if \(afskrad\(c, ars\)\) return false;\n      if \(ars && \(ars\.subscribed === true/);
});
test('Spjaldtölvan (396), yfirlitið (185) og hnitavinnan (156, 159, 178) spyrja sömu reglu á undan tækjatölunni', () => {
  for (const f of ['396-bilstjori-spjaldtolva.js', '185-inservice-yfirlit.js', '156-geocode-prewarm.js', '159-data-quality-banner.js', '178-manual-geocode.js']) {
    const k = les(f), i = k.search(/\.afskrad\(c, ?(ars|a)\)/); assert.ok(i > 0, f);
    assert.match(k.slice(i, i + 400), /equipment/, f + ': tækjatalan á að koma á eftir');
  }
  const s = heimur(); const f178 = vm.runInNewContext('(' + fall('178-manual-geocode.js', 'function inServiceCompanies() {', '\n  }') + ')', s);
  assert.equal(nofn(f178()), '2,3,4');
});

test('Leiðsögn (161): akstursleiðin (Akstur 1–3) sleppir afskráðu félagi en heldur brunakerfissamningi', () => {
  const f = vm.runInNewContext('const readGc=()=>({}),lookupCoord=()=>({lat:1,lng:2}),statusFor=()=>({key:""}),tspNearestNeighbor=(x)=>x,aksturAf=()=>3;' +
    'const afskrad=(c,a)=>InServiceClients.afskrad(c,a);(' + fall('161-leidsogn.js', 'function aksturStops(n, sleppaSkodudum) {', '\n  }') + ')', heimur());
  assert.equal(nofn(f(3, false).stops), '2,3,4');
});
