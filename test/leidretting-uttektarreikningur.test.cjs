// „Breyta úttektarreikningi" (verkefni 2aa4ef23, Agnar 16.12.2026, leið A „ég sendi"). Keyrsla:
//   node --test test/leidretting-uttektarreikningur.test.cjs
//
// Það sem má ALDREI gerast: nýi (leiðrétti) reikningurinn fer til kúnnans á meðan sá gamli stendur ókreditfærður — þá
// fær hann tvo. payday-push er keyrt á HERMDU neti (ekkert raunkall, ekkert sent). Öll gögn eru tilbúin.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
const R = require(path.join(ROT, 'netlify/functions/_reikningur-solu.cjs'));

const API = 'https://payday.gervi', SB = 'https://gervi.supabase.co';
const KT = '691299-0079';   // gervi-kennitala (ekki raunfélag)
const IAR = new Date().getFullYear(), FYRRA = IAR - 1;

const gamla = (o) => Object.assign({ id: 700, num: 'R-000901', customer_id: 9, customer_kt: KT, samtals: 24800, status: 'final', is_credit: false,
  created_at: FYRRA + '-12-18T10:00:00Z' }, o || {});
const nyja = (o) => Object.assign({ id: 701, num: 'R-000955', customer_id: 9, customer_kt: KT, customer_nafn: 'Gervifélag ehf', customer_base_id: 5,
  samtals: 12400, status: 'final', source: 'uttekt', greitt_med: 'reikningur', created_at: new Date().toISOString(),
  krafa_note: 'Leiðrétting á R-000901 — sami reikningur endurgerður, ekki ný úttekt', linur: [{ desc: 'Yfirferð · Duft', qty: 1, unit_price_ex_vat: 10000 }] }, o || {});
const kredit = (kr) => ({ num: 'K-000001', credit_of: 700, kredit_a: 'R-000901', status: 'final', is_credit: true, samtals: -kr });
const skyrsla = (ar, ms) => ({ kind: 'skyrsla', year: String(ar), uploaded_at: new Date(ms).toISOString(),
  name: 'Gervifélag - Gervigata 1 - ' + KT + ' - ' + ar + ' - desember - úttektarskýrsla - #9.pdf', path: 'company_attachments/9/' + ms + '_skyrsla.pdf' });

function svar(status, body, bytes) {
  const t = typeof body === 'string' ? body : JSON.stringify(body);
  return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(t), text: async () => t,
    arrayBuffer: async () => (bytes || Buffer.from('%PDF-gervi')).buffer };
}
async function keyra(st, body) {
  const log = [];
  const f = async (url, opt) => {
    url = String(url); const m = ((opt || {}).method || 'GET').toUpperCase(); log.push({ url, m });
    if (url.startsWith(API)) {
      if (url.includes('/customers?ssn=')) return svar(200, []);
      if (url.endsWith('/customers') && m === 'POST') return svar(200, { id: 'pd-kunni-1' });
      if (url.includes('/invoices') && m === 'POST') return svar(200, { id: 'pd-inv-1', number: 777 });
      return svar(200, {});
    }
    if (url.includes('/rest/v1/app_kv')) return svar(200, m === 'GET' ? [{ value: { access_token: 'gervi', exp_ts: Date.now() + 1e8 } }] : {});
    if (url.includes('/rest/v1/krofu_verkferli')) return svar(200, st.verkferli || []);
    if (url.includes('/rest/v1/payday_invoices_slokk')) return svar(200, st.spegill || []);
    if (url.includes('/rest/v1/solur') && m === 'PATCH') return svar(200, [{ id: st.sala.id }]);
    if (url.includes('/rest/v1/solur?is_credit=eq.true')) return svar(200, st.kredit || []);
    if (url.includes('/rest/v1/solur?num=eq.')) return svar(200, st.gamlar || [gamla()]);
    if (url.includes('/rest/v1/solur?id=eq.' + st.sala.id + '&')) return svar(200, [st.sala]);
    if (url.includes('/rest/v1/solur?id=eq.')) return svar(200, st.gamlar || [gamla()]);
    if (url.includes('/rest/v1/solur')) return svar(200, []);
    if (url.includes('/rest/v1/app_settings')) return svar(200, [{ settings: { company_attachments: { 9: st.vidhengi || [skyrsla(FYRRA, Date.now() - 3600e3)] } } }]);
    if (url.includes('/storage/v1/object/samningar/')) return svar(200, '', Buffer.from('%PDF-gervi'));
    if (url.includes('/rest/v1/customers_base')) return svar(200, [{ id: 5, nafn: 'Gervifélag ehf', kennitala: KT, netfang: null }]);
    if (url.includes('/rest/v1/fyrirtaeki')) return svar(200, [{ id: 9, nafn: 'Gervifélag ehf', kennitala: KT, netfang: null, heimilisfang: 'Gervigata 1' }]);
    return svar(200, []);
  };
  const upp = globalThis.fetch; globalThis.fetch = f;
  try {
    Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'gervi', PAYDAY_CLIENT_ID: 'gervi', PAYDAY_CLIENT_SECRET: 'gervi', PAYDAY_API_BASE: API });
    delete process.env.EDGE_SHARED_KEY;
    const HUB = require(path.join(ROT, 'netlify/functions/hub-adgangar.cjs'));
    HUB.handler = async () => ({ statusCode: 200, body: JSON.stringify({ authed: true, user: { nafn: 'Prufa', rola: 'Starfsmaður' } }) });
    const p = path.join(ROT, 'netlify/functions/payday-push.cjs'); delete require.cache[require.resolve(p)];
    const res = await require(p).handler({ httpMethod: 'POST', headers: { cookie: 'hub_user=prufa' }, body: JSON.stringify(Object.assign({ sale_id: st.sala.id }, body || {})) });
    let j = {}; try { j = JSON.parse(res.body); } catch (_) {}
    return { res, j, payday: log.filter((x) => x.url.startsWith(API) && x.m !== 'GET'), skrif: log.filter((x) => x.url.startsWith(SB) && x.m !== 'GET'),
      nidurhal: log.filter((x) => x.url.includes('/storage/v1/object/samningar/')).map((x) => decodeURIComponent(x.url)) };
  } finally { globalThis.fetch = upp; }
}

// ── Þjónninn: payday-push ──────────────────────────────────────────────────────
// Dagbókarmerkið (18.12.2026, _dagbok.cjs) segir HVER er að verki, bundið einni röð í 3 mínútur. Það er leyft; allt annað er skrif á söluna eða gögnin.
const erDagbokarmerki = (x) => x.m === 'POST' && new URL(x.url).pathname === '/rest/v1/rpc/dagbok_hver_setja';
const gagnaskrif = (r) => r.skrif.filter((x) => !erDagbokarmerki(x)).map((x) => x.m + ' ' + x.url);

test('ókreditfærður gamli reikningur → nýi fer HVORKI í Payday sem sending NÉ drög, ekkert skrifað', async () => {
  for (const body of [{}, { mode: 'draft' }, { force_duplicate: true, force_skyrsla: true, force_no_base: true }]) {
    const r = await keyra({ sala: nyja() }, body);
    assert.equal(r.res.statusCode, 409, JSON.stringify(r.j));
    assert.equal(r.j.gate, 'leidretting_kredit');
    assert.match(r.j.error, /R-000901.*EKKI kreditfærður/);
    assert.equal(r.payday.length, 0, 'ekkert má fara til Payday');
    assert.deepEqual(gagnaskrif(r), [], 'hvorki frátekt né merking á sölunni');
    assert.ok(r.skrif.length <= 1, 'mest eitt dagbókarmerki á kall');
  }
});

test('hlutakredit dugar ekki; fullt kredit hleypir nýja reikningnum í gegn', async () => {
  const hluti = await keyra({ sala: nyja(), kredit: [kredit(4000)] }, {});
  assert.equal(hluti.res.statusCode, 409);
  const fullt = await keyra({ sala: nyja(), kredit: [kredit(24800)] }, {});
  assert.equal(fullt.res.statusCode, 200, JSON.stringify(fullt.j));
  assert.equal(fullt.payday.filter((x) => x.url.includes('/invoices')).length, 1);
  assert.ok(!fullt.skrif.some((x) => x.m === 'POST' && x.url.includes('/rest/v1/solur')), 'kerfið býr aldrei til kreditreikning (ekkert insert í solur)');
});

test('nótunni breytt: tengingin í „Breyta úttektarreikningi" (krofu_verkferli) stöðvar samt', async () => {
  const st = { sala: nyja({ krafa_note: 'bíður' }), verkferli: [{ solur_id: 700, gogn: { undirtegund: 'breyta_uttekt', ny_sala_id: 701, upphaflegt: { num: 'R-000901' } } }] };
  const r = await keyra(st, {});
  assert.equal(r.res.statusCode, 409, JSON.stringify(r.j));
  assert.equal(r.j.gate, 'leidretting_kredit');
});

test('dry-run sendir ekkert, ber dóminn og velur skýrslu SKOÐUNARÁRSINS (leiðrétting yfir áramót)', async () => {
  const r = await keyra({ sala: nyja(), kredit: [], vidhengi: [skyrsla(FYRRA, Date.now() - 3600e3)] }, { dry: true });
  assert.equal(r.res.statusCode, 200, JSON.stringify(r.j));
  assert.equal(r.j.leidretting.stodvar, true);
  assert.equal(r.j.leidretting.ar, String(FYRRA));
  assert.equal(r.payday.length, 0);
  assert.ok(!(r.j.skyrsla.misraemi || []).some((x) => x.svid === 'ar'), 'skýrsla skoðunarársins telst ekki annars árs: ' + JSON.stringify(r.j.skyrsla));
  assert.ok(r.nidurhal.length >= 1 && r.j.would_attach, 'skýrsla ' + FYRRA + ' fylgir');
});

test('sala sem er ekki leiðrétting fer eins og áður', async () => {
  const r = await keyra({ sala: nyja({ krafa_note: null, created_at: new Date().toISOString() }), vidhengi: [skyrsla(IAR, Date.now() - 60e3)] }, {});
  assert.equal(r.res.statusCode, 200, JSON.stringify(r.j));
});

// ── Dómurinn (517) — eins í vafra og á þjóni ──────────────────────────────────
test('517: merkið, upprunalega salan og dómurinn', () => {
  assert.equal(R.leidrettirNum(nyja()), 'R-000901');
  assert.equal(R.leidrettirNum({ krafa_note: 'Viðbótarúttekt við R-000901' }), '');
  assert.equal(R.leidrettirNum(nyja({ is_credit: true })), '', 'kreditnótan sjálf er ekki leiðrétting');
  const onnur = gamla({ id: 650, customer_id: 1, customer_kt: '000000-0000' });
  assert.equal(R.upprunaleg(nyja(), 'R-000901', [onnur, gamla(), nyja()]).id, 700, 'sami staður ræður þegar númerið er á fleiri sölum');
  assert.equal(R.leidrettingDomur('R-000901', null, []).stodvar, true, 'finnist gamli ekki er ekkert sent');
  assert.equal(R.leidrettingDomur('R-000901', gamla(), [kredit(24800)]).stodvar, false);
  assert.equal(R.leidrettingDomur('R-000901', gamla(), [Object.assign(kredit(24800), { status: 'void' })]).stodvar, true, 'ógild kreditnóta telst ekki');
});

test('517 í vafra: lestrarvilla → stöðvar (óvíst = ekkert sent)', async () => {
  const bilad = { from: () => ({ select: () => ({ eq: async () => ({ data: null, error: { message: 'net' } }) }) }) };
  const d = await R.saekjaLeidrettingu(bilad, nyja());
  assert.equal(d.stodvar, true);
  assert.equal(await R.saekjaLeidrettingu(bilad, nyja({ krafa_note: '' })), null);
});

// ── Yfirlestur (1): kredit hjá okkur fellir ekki kröfuna í Payday ─────────────
const MED_KROFU = () => gamla({ dk_invoice_id: 'PD-GAMLA', paid_at: null });
test('fullt kredit en gamla Payday-krafan stendur → ekkert sent, og ástæðan sögð', async () => {
  for (const [spegill, ord] of [[[{ status: 'SENT' }], /Payday segir SENT/], [[], /spegillinn staðfestir ekki niðurfellingu/], [[{ status: 'PAID' }], /GREIDDA/]]) {
    const r = await keyra({ sala: nyja(), gamlar: [MED_KROFU()], kredit: [kredit(24800)], spegill }, {});
    assert.equal(r.res.statusCode, 409, JSON.stringify(r.j));
    assert.equal(r.j.gate, 'leidretting_kredit');
    assert.match(r.j.error, /kreditfærður en Payday-krafan hans er ekki felld niður/);
    assert.match(r.j.error, ord);
    assert.equal(r.payday.length, 0);
  }
  const tvo = await keyra({ sala: nyja(), gamlar: [MED_KROFU()], kredit: [kredit(12400), Object.assign(kredit(12400), { num: 'K-000002' })], spegill: [{ status: 'SENT' }] }, {});
  assert.equal(tvo.res.statusCode, 409, 'tvö hlutakredit afturkalla ekkert í Payday: ' + JSON.stringify(tvo.j));
});

test('krafan CANCELLED, eða gamli greiddur, með fullu kredit → nýi má fara', async () => {
  const fallin = await keyra({ sala: nyja(), gamlar: [MED_KROFU()], kredit: [kredit(24800)], spegill: [{ status: 'CANCELLED' }] }, {});
  assert.equal(fallin.res.statusCode, 200, JSON.stringify(fallin.j));
  const greidd = await keyra({ sala: nyja(), gamlar: [gamla({ dk_invoice_id: 'PD-GAMLA', paid_at: FYRRA + '-12-28' })], kredit: [kredit(24800)], spegill: [{ status: 'PAID' }] }, {});
  assert.equal(greidd.res.statusCode, 200, JSON.stringify(greidd.j));
});

test('517 í vafra: sama regla (spegillinn lesinn), lestrarvilla á speglinum stöðvar', async () => {
  const sb = (spegill) => ({ from: (tafla) => {
    const sia = {};
    const q = { select: () => q, eq: (k, v) => { sia[k] = v; return q; }, limit: () => q, then: (ok, nei) => Promise.resolve(
      tafla === 'payday_invoices_slokk' ? spegill : sia.num ? { data: [MED_KROFU()] } : { data: sia.credit_of ? [kredit(24800)] : [] }).then(ok, nei) };
    return q;
  } });
  const opin = await R.saekjaLeidrettingu(sb({ data: [{ status: 'SENT' }] }), nyja());
  assert.deepEqual([opin.kreditfaert, opin.paydayOpin, opin.stodvar], [true, true, true]);
  assert.match(opin.texti, /Payday segir SENT/);
  assert.equal((await R.saekjaLeidrettingu(sb({ data: [{ status: 'CANCELLED' }] }), nyja())).stodvar, false);
  assert.equal((await R.saekjaLeidrettingu(sb({ data: null, error: { message: 'net' } }), nyja())).stodvar, true);
  assert.equal(R.leidrettingDomur('R-000901', gamla({ paid_at: '2026-01-02' }), [kredit(24800)]).greiddur, true, 'greiddur gamli sést (166 varar við)');
});

// ── Yfirlestur (2): eldri leiðin „✏️ Kredit + breyta" (26) ────────────────────
test('26: nýi reikningurinn úr „Kredit + breyta" ber merkið, svo hann fer ekki út ef kreditið á eftir brestur', async () => {
  const s = les('js/patches/26-credit-invoice.js');
  const m = /async function createCorrectedSale\(origSale, lines, payMethod\) \{[\s\S]*?\n  \}\n/.exec(s);
  assert.ok(m, 'createCorrectedSale fannst ekki');
  let rod = null;
  const ctx = { getSB: () => ({ from: () => ({ select: () => ({ like: async () => ({ data: [], error: null }) }), insert: (r) => { rod = r; return { select: () => ({ single: async () => ({ data: Object.assign({ id: 702 }, r) }) }) }; } }) }) };
  vm.runInNewContext(m[0] + 'this.f = createCorrectedSale;', ctx);
  await ctx.f({ id: 700, num: 'R-000901', customer_id: 9, customer: 'Gervifélag ehf', customer_kt: KT }, [{ desc: 'Akstur', qty: 1, unit_price_ex_vat: 1000 }], 'reikningur');
  assert.equal(R.leidrettirNum(rod), 'R-000901');
  assert.equal(rod.status, 'final');
  assert.equal(rod.athugasemdir, 'Leiðréttur reikningur (kredit á R-000901)', 'textinn á reikningnum óbreyttur');
});

// ── Vinnuglugginn (369) ───────────────────────────────────────────────────────
const S369 = les('js/patches/369-krofu-vinnugluggi.js');
function hlada369() {
  const grab = (re, nafn) => { const m = re.exec(S369); assert.ok(m, nafn + ' fannst ekki í 369'); return m[0]; };
  const hlutir = [
    grab(/const tolur = [^\n]+\n/, 'tolur'), grab(/const ktBirt = [^\n]+\n/, 'ktBirt'), grab(/const kr = [^\n]+\n/, 'kr'),
    grab(/const tvo = [^\n]+\n/, 'tvo'), grab(/const dagsHlutur = [^\n]+\n/, 'dagsHlutur'), grab(/const dags = [^\n]+\n/, 'dags'),
    grab(/function ktGild\(s\) \{[\s\S]*?\n  \}\n/, 'ktGild'), grab(/const merktSend = [^\n]+\n/, 'merktSend'), grab(/const hefurLinur = [^\n]+\n/, 'hefurLinur'),
    grab(/const BREYTA = [^\n]+\n/, 'BREYTA'), grab(/const tegVf = [^\n]+\n/, 'tegVf'), grab(/const UTTEKT_SOURCE = [^\n]+\n/, 'UTTEKT_SOURCE'), grab(/const maBreyta = [^\n]+\n/, 'maBreyta'),
    grab(/function threp\(m, x, vf\) \{[\s\S]*?\n    return L;\n  \}\n/, 'threp'),
  ].join('\n');
  const ctx = {};
  vm.runInNewContext(hlutir + '\nthis.threp = threp; this.maBreyta = maBreyta; this.tegVf = tegVf;', ctx);
  return ctx;
}
const SENDUR = gamla({ created_at: IAR + '-10-01T10:00:00Z', dk_invoice_id: 'PD-1', invoiced_at: IAR + '-10-01', krafa_sent_at: IAR + '-10-01', paid_at: null, source: 'uttekt', linur: [{}, {}] });
const M = { tegund: 'breyta_uttekt', gognNy: { texti: 'tvær slöngur ofrukkaðar' } };
const x0 = (o) => Object.assign({ idag: IAR + '-12-16', s: SENDUR, p: { status: 'SENT', number: '9' }, kreditfaert: false, ar: String(IAR),
  nyS: null, nySkyrsla: null, nyttPdf: null, leidr: { kreditfaert: false, num: 'R-000901' } }, o || {});
const thr = (L, id) => { const t = L.find((z) => z.id === id); assert.ok(t, 'þrep vantar: ' + id); return t; };

test('369: þrepin eru drög → breytingar → skýrsla → skjöl → kredit (Agnars) → sending (Agnars)', () => {
  const { threp } = hlada369();
  const L = threp(M, x0(), null);
  assert.deepEqual(Array.from(L, (z) => z.id), ['forathugun', 'drog', 'breytingar', 'skyrsla', 'skjol', 'kredit', 'senda']);
  assert.equal(thr(L, 'forathugun').ath, true);
  assert.equal(thr(L, 'kredit').hver, 'agnar');
  assert.equal(thr(L, 'senda').hver, 'agnar');
  assert.equal(thr(L, 'kredit').ath, false);
  assert.deepEqual(Array.from(thr(L, 'drog').adgerd || []), ['drog-bua', '✏️ Búa til drög']);
  assert.deepEqual(Array.from(thr(L, 'kredit').adgerd || []), ['kredit', '↩ Kreditfæra R-000901']);
  assert.match(thr(L, 'senda').texti, /Stöðvað þar til R-000901 er kreditfærður/);
  assert.ok(!L.some((z) => z.handvirkt), 'ekkert „Gert"-hak: þrepin eru lesin úr gögnunum');
});

test('369: þrepin kvikna aðeins þegar gögnin sýna þau', () => {
  const { threp } = hlada369();
  const nyS = nyja({ status: 'drog', krafa_sent_at: null });
  let L = threp(M, x0({ nyS }), null);
  assert.equal(thr(L, 'drog').ath, true);
  assert.equal(thr(L, 'breytingar').ath, false);
  assert.equal(thr(L, 'skyrsla').ath, false);
  L = threp(M, x0({ nyS: nyja(), nySkyrsla: { uploaded_at: new Date().toISOString() }, nyttPdf: { id: 1 }, leidr: { kreditfaert: true, num: 'R-000901' } }), null);
  ['breytingar', 'skyrsla', 'skjol', 'kredit'].forEach((id) => assert.equal(thr(L, id).ath, true, id));
  assert.equal(thr(L, 'kredit').adgerd, null, 'enginn kredit-takki þegar búið er');
  assert.equal(thr(L, 'senda').ath, false, 'sending er enn hans');
  L = threp(M, x0({ nyS: undefined, leidr: undefined }), null);
  assert.equal(thr(L, 'drog').ath, null, 'ólesið = óvíst, ekki búið');
  assert.equal(thr(L, 'kredit').ath, null);
});

test('369: leiðin er aðeins fyrir sendan úttektarreikning; vistuð sem annad + undirtegund', () => {
  const { maBreyta, tegVf } = hlada369();
  assert.equal(maBreyta(SENDUR), true);
  assert.equal(maBreyta(Object.assign({}, SENDUR, { source: 'pos' })), false);
  assert.equal(maBreyta(Object.assign({}, SENDUR, { dk_invoice_id: null, invoiced_at: null, krafa_sent_at: null })), false, 'ósendum breytt beint í ritlinum');
  assert.equal(maBreyta(Object.assign({}, SENDUR, { dk_invoice_id: null, invoiced_at: null, krafa_sent_at: null }), true), true, 'þegar kreditfærður má');
  assert.equal(maBreyta(Object.assign({}, SENDUR, { status: 'void' })), false);
  assert.equal(tegVf({ tegund: 'annad', gogn: { undirtegund: 'breyta_uttekt' } }), 'breyta_uttekt');
  assert.equal(tegVf({ tegund: 'annad', gogn: {} }), 'annad');
  assert.match(S369, /tegund: m\.tegund === BREYTA \? 'annad' : m\.tegund/);
  assert.match(S369, /b\(BREYTA, '✎ Breyta úttektarreikningi'\)/);
});

test('369 býr aldrei til kreditreikning og sendir ekkert — takkarnir opna það sem til er', () => {
  assert.doesNotMatch(S369, /is_credit:\s*true|kreditreikning\w*\(\s*\{|\.insert\([^)]*credit_of/);
  assert.match(S369, /window\.kreditFaera\(s\.num\)/);
  assert.match(S369, /SaleEditor\.leidrettaById\(gl\.x\.s\.id\)/);
});

// ── Aðrar leiðir út: póstur (254), sendiglugginn og nótan (166), árið (233/168/516) ─────────────
test('254: hvorki „Senda reikning" né viðhengi fyrir leiðréttingu fyrr en sá gamli er kreditfærður', () => {
  const s = les('js/patches/254-receipt-sender.js');
  assert.match(s, /const sale = r\.data;\n    if \(await leidrettingStodvar\(sb, sale\)\) return false;/);
  assert.match(s, /const sale = r\.data;\n    if \(await leidrettingStodvar\(sb, sale\)\) return null;/);
});

test('166: sendiglugginn læsir takkanum, og „Leiðrétting á R-…" helst þótt nótunni sé breytt', () => {
  const s = les('js/patches/166-krofu-yfirlit.js');
  assert.match(s, /synaLeidrettingu\(wrap\.querySelector\('#_ky-send-leidr'\), wrap\.querySelector\('#_ky-send-go'\), sale\)/);
  const m = /function medLeidrettingu\(fyrri, ny\) \{[\s\S]*?\n  \}\n/.exec(s);
  assert.ok(m, 'medLeidrettingu fannst ekki');
  const ctx = { window: { ReikningurSolu: R } };
  vm.runInNewContext(m[0] + 'this.f = medLeidrettingu;', ctx);
  assert.equal(ctx.f('Leiðrétting á R-000901 — x', 'bíður svars'), 'Leiðrétting á R-000901 · bíður svars');
  assert.equal(ctx.f('Leiðrétting á R-000901 — x', ''), 'Leiðrétting á R-000901');
  assert.equal(ctx.f('gömul nóta', 'ný nóta'), 'ný nóta');
  assert.equal((s.match(/medLeidrettingu\(/g) || []).length, 3, 'bæði vistunarleiðir nótunnar');
});

test('skoðunarárið fylgir: 233 (PDF), 516 → 168 (ný skýrsla)', () => {
  assert.match(les('js/patches/233-uttekt-pdf-autosave.js'), /saekjaLeidrettingu\(SB, sale\); if \(ld && ld\.ar\) ar = ld\.ar;/);
  assert.match(les('js/patches/516-skyrsla-solu.js'), /year: \(opts && opts\.year\) \|\| null, month: \(opts && opts\.month\) \|\| null/);
  const s168 = les('js/patches/168-company-inspection-report.js');
  assert.match(s168, /const arYear  = _vb0 \? _vb0\.year : \(\(_nyAr && _nyAr\.year\) \|\|/);
});

test('útgáfumerki hækkuð á breyttu skránum', () => {
  const h = les('index.html');
  for (const f of ['142-sale-editor', '166-krofu-yfirlit', '168-company-inspection-report', '233-uttekt-pdf-autosave', '254-receipt-sender', '369-krofu-vinnugluggi', '516-skyrsla-solu', '517-reikningur-solu']) {
    // 17.12.2026: 142, 166 og 516 fengu nýtt merki með „Breyta reikningi" (580) — hér dugar að merkið sé frá 16.12. eða síðar (ekki eldra).
    const m = new RegExp('js/patches/' + f + '\\.js\\?v=(\\d{8})\\w*').exec(h);
    assert.ok(m && m[1] >= '20261216', f + ' ber gamalt útgáfumerki');
  }
});
