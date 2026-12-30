// Skýrslan sem fylgir kröfu ræðst af SÖLUNNI á sendistund — ein heimild (17.11.2026).
// Keyrsla: node --test test/skyrsla-ein-heimild-sala.test.cjs
//
// Agnar 17.11.2026: „Mátt reyna laga þetta svo það sé ekki alltaf vesen.“ Prófin hér:
//   1. kjarninn (_skyrsla-solu.cjs): val og dómur — kt, nafn, staður, tæki, ár; rekstrarfélag sem greiðir fyrir stað;
//   2. payday-push á HERMDU neti: slóð úr vafranum er hunsuð (gamla tengingin), athugunarhamur kallar aldrei á Payday,
//      lögmætur greiðandi ≠ staður er ekki stöðvaður, nafn EÐA kt eitt og sér stöðvar ekki, „senda samt" virkar;
//   3. 516 SkyrslaSolu í hermdum vafra: breyting á sölu → spurt → „Búa til skýrslu" → CIR_NY + 168 opnað;
//   4. gagnavörðurinn (tools/audit-skyrsla-solu.cjs --profa).
// Gervikennitölur (ekki raunfélög). Ekkert raunkall, ekkert sent.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROT = path.join(__dirname, '..');
const SS = require(path.join(ROT, 'netlify/functions/_skyrsla-solu.cjs'));
const API = 'https://payday.gervi', SB = 'https://gervi.supabase.co';
const KT_A = '681299-0099', KT_B = '691299-0079', KT_C = '671299-0059';
const ar = String(new Date().getFullYear());

const sk = (kt, nafn, ms, stadur) => ({ id: 'a' + ms, kind: 'skyrsla', year: ar, uploaded_at: new Date(ms).toISOString(),
  name: nafn + ' - Gervigata 1 - ' + kt + ' - ' + ar + ' - október - úttektarskýrsla - #' + (stadur || 9) + '.pdf',
  path: 'company_attachments/' + (stadur || 9) + '/' + ms + '_Gervi_-_' + kt + '_-_' + ar + '_-_uttektarskyrsla.pdf' });
const sala = (o) => Object.assign({ id: 92001, num: 'R-GERVI-2', customer_kt: KT_B, customer_nafn: 'Nýja félagið ehf', customer_base_id: 5, customer_id: 9,
  samtals: 12400, status: 'final', source: 'uttekt', created_at: new Date().toISOString(),
  linur: [{ qty: 2, desc: 'Yfirferð · Léttvatnstæki 6L. yfirferð' }, { qty: 1, desc: 'Skýrslugerð' }] }, o || {});

// ── 1. Kjarninn ───────────────────────────────────────────────────────────────────────────────────
test('kjarni: velur skýrslu á kt sölunnar, nýjasta, aldrei leysta af hólmi; dæmir gamla kt + nafn sem STÖÐVUN', () => {
  const gamla = sk(KT_A, 'Gamla félagið', Date.now() - 40 * 864e5), ny = sk(KT_B, 'Nýja félagið ehf', Date.now() - 864e5);
  assert.strictEqual(SS.velja(sala(), [gamla, ny], null), ny);
  assert.strictEqual(SS.velja(sala(), [Object.assign({}, ny, { leyst_af: 'x' }), gamla], null), gamla);
  const r = SS.bera(sala(), gamla, { site: { nafn: 'Nýja félagið ehf', kennitala: KT_B } });
  assert.strictEqual(r.stemmir, false); assert.strictEqual(r.stodvar, true);
  assert.deepStrictEqual(r.misraemi.map((m) => m.svid), ['kt', 'nafn']);
  assert.match(SS.skilabod(r), /Búa til úttektarskýrslu/);
  assert.strictEqual(SS.bera(sala(), ny, { site: { nafn: 'Nýja félagið ehf', kennitala: KT_B } }).stemmir, true);
});
test('kjarni: annar greiðandi en staðurinn (rekstrarfélag) — skýrsla á kt og nafni STAÐARINS stemmir', () => {
  const s = sala({ customer_kt: KT_C, customer_nafn: 'Rekstrarfélagið hf' });
  const r = SS.bera(s, sk(KT_B, 'Nýja félagið ehf', Date.now()), { site: { nafn: 'Nýja félagið ehf', kennitala: KT_B }, base: { nafn: 'Rekstrarfélagið hf', kennitala: KT_C } });
  assert.strictEqual(r.stemmir, true, JSON.stringify(r.misraemi));
});
test('kjarni: nafn — félagaform og greinarmerki skipta ekki máli; handhlaðið skjal án kt/nafns er „óvíst", ekki rautt', () => {
  assert.strictEqual(SS.nafnStemmir('Nýja félagið ehf', 'Nýja félagið ehf.'), true);
  assert.strictEqual(SS.nafnStemmir('Gervilind', 'Gervilind 13-15,húsfélag'), true);
  assert.strictEqual(SS.nafnStemmir('Kaffibúð Gervi', 'Kaffihús Gervi ehf.'), false);
  const hand = { kind: 'skyrsla', year: ar, name: '1784888835152_Gervi_-_Gata_7_-_5 (1).pdf', path: 'company_attachments/9/1_x.pdf', uploaded_at: new Date().toISOString() };
  assert.strictEqual(SS.bera(sala(), hand, { site: { nafn: 'Nýja félagið ehf', kennitala: KT_B } }).stemmir, true);
});
test('kjarni: tækjum bætt við (salan > skýrslan) → misræmi „taeki" — aðeins ef tölurnar eru úr ÞESSARI skýrslu', () => {
  const ms = Date.now() - 864e5, s = sala({ linur: [{ qty: 5, desc: 'Yfirferð · Léttvatnstæki 6L. yfirferð' }] });
  const ferskt = { total_devices: 2, report_year: +ar, parsed_at: new Date(ms + 60e3).toISOString() };
  const r = SS.bera(s, sk(KT_B, 'Nýja félagið ehf', ms), { facts: ferskt });
  assert.deepStrictEqual(r.misraemi.map((m) => [m.svid, m.stodvar]), [['taeki', false]]);
  const gamaltFacts = { total_devices: 2, report_year: +ar, parsed_at: new Date(ms - 30 * 864e5).toISOString() };
  assert.strictEqual(SS.bera(s, sk(KT_B, 'Nýja félagið ehf', ms), { facts: gamaltFacts }).stemmir, true, 'eldri tölur en skýrslan dæma ekki');
  assert.strictEqual(SS.taekiISolu([{ qty: 2, desc: 'Léttvatnstæki 6L. yfirferð' }, { qty: 1, desc: 'Akstur' }, { qty: 1, desc: 'Skýrslugerð' }]), 2);
});

test('taekiISolu telur „Yfirferð Brunaslanga" (þjónustuorðið á undan tækinu) — R-001448/R-001116 voru taldir einu tæki of lágt', () => {
  const lin = [{ qty: 2, desc: 'Duft 6 kg. ABC yfirferð' }, { qty: 1, desc: 'Léttvatnstæki 6L. yfirferð' }, { qty: 2, desc: 'CO₂ 5 kg. yfirferð' },
    { qty: 1, desc: 'Yfirferð Brunaslanga' }, { qty: 1, desc: 'Akstur' }, { qty: 1, desc: 'Skýrslugerð' }];
  assert.strictEqual(SS.taekiISolu(lin), 6, 'slangan telst með');
  assert.strictEqual(SS.taekiISolu([{ qty: 1, desc: 'Hleðsla kútur 6 kg' }, { qty: 1, desc: 'Akstur' }]), 1);
  assert.strictEqual(SS.taekiISolu([{ qty: 1, desc: 'Yfirferð brunaslanga' }]), 1, 'lítill stafur');
  assert.strictEqual(SS.taekiISolu([{ qty: 2, desc: 'Yfirferð slanga' }]), 2, 'slang-greinin');
  assert.strictEqual(SS.taekiISolu([{ qty: 1, desc: 'Akstur' }, { qty: 1, desc: 'Skýrslugerð' }, { qty: 1, desc: 'Yfirferðargjald' }]), null, 'ekki tæki → null, ekki 0');
});

// 24.12.2026: vöruheiti verðlistans (66-pricelist-seed.js) hafa þjónustuorðið á undan tækinu. „Hleðsla Léttvatn" var á tveimur sölum 2026, ótalin.
test('taekiISolu telur slökkvitæki sem heita „Yfirferð/Hleðsla <tegund>" í vöruskránni (léttvatn, duft, ABF, CO₂)', () => {
  for (const d of ['Hleðsla Léttvatn', 'Yfirferð Léttvatn', 'Hleðsla Duft', 'Yfirferð Duft', 'Hleðsla Duft 2 kg', 'Hleðsla ABF 6 ltr', 'Yfirferð ABF 6 ltr',
    'Hleðsla CO₂ 5 kg', 'Yfirferð CO₂ 2 kg', 'Yfirferð CO2 5 kg', 'yfirferd duft', 'Hleðsla Léttvatn · −10% afsl.']) {
    assert.strictEqual(SS.taekiISolu([{ qty: 3, desc: d }, { qty: 1, desc: 'Akstur' }]), 3, d);
  }
  assert.strictEqual(SS.taekiISolu([{ magn: 2, nafn: 'Hleðsla Léttvatn' }]), 2, 'eldra snið: magn/nafn');
  assert.strictEqual(SS.taekiISolu([{ qty: 10, desc: 'Hleðsla Léttvatn' }, { qty: 1, desc: 'Yfirferð Brunaslanga' }, { qty: 2, desc: 'Yfirferð · Duft 6 kg. ABC yfirferð' }]), 13);
});
test('taekiISolu telur „Yfirferð Reykskynjari" eins og „Yfirferð · Reykskynjari" — skýrslan (168) telur þá í sér línu og í heildinni (270)', () => {
  assert.strictEqual(SS.taekiISolu([{ qty: 4, desc: 'Yfirferð · Reykskynjari' }]), 4);
  assert.strictEqual(SS.taekiISolu([{ qty: 4, desc: 'Yfirferð Reykskynjari' }]), 4);
  // Heimildin fest: hætti skýrslan að telja þá á þetta próf að falla.
  const les = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');
  assert.match(les('168-company-inspection-report.js'), /\{ k: 'reyk',\s+label: 'Reykskynjarar' \}/);
  assert.match(les('270-report-facts-sync.js'), /const BUCKETS = \[[^\]]*'reykskynjarar'/);
});
test('taekiISolu telur ekki stigleiðslulínu, gjöld né CO₂ í grömmum (þar er magnið þyngd, ekki tæki)', () => {
  for (const d of ['Yfirferð inntaks og slöngutengja', 'CO₂ byrjunargjald', 'CO₂ 100 gr.', 'Hleðsla CO₂ 100 gr.', 'Akstur', 'Skýrslugerð', 'Yfirferðargjald']) {
    assert.strictEqual(SS.taekiISolu([{ qty: 20, desc: d }]), null, d);
  }
  assert.strictEqual(SS.taekiISolu([{ qty: 6, desc: 'Yfirferð inntaks og slöngutengja' }, { qty: 2, desc: 'Yfirferð Duft' }]), 2);
});

// ── 2. payday-push á hermdu neti ──────────────────────────────────────────────────────────────────
function svar(status, body, bytes) {
  const t = typeof body === 'string' ? body : JSON.stringify(body);
  return { ok: status >= 200 && status < 300, status, json: async () => JSON.parse(t), text: async () => t, arrayBuffer: async () => (bytes || Buffer.from('%PDF-gervi')).buffer };
}
function net(st) {
  const log = [];
  const f = async (url, opt) => {
    url = String(url); opt = opt || {}; const m = (opt.method || 'GET').toUpperCase(); log.push({ url, m });
    if (url.startsWith(API)) {
      if (url.includes('/customers?ssn=')) return svar(200, []);
      if (url.endsWith('/customers') && m === 'POST') return svar(200, { id: 'pd-kunni-1' });
      if (url.includes('/invoices') && m === 'POST') return svar(200, { id: 'pd-inv-1', number: 777 });
      return svar(200, {});
    }
    if (url.includes('/rest/v1/app_kv')) return svar(200, m === 'GET' ? [{ value: { access_token: 'gervi', exp_ts: Date.now() + 1e8 } }] : {});
    if (url.includes('/rest/v1/solur?id=eq.') && m === 'GET') return svar(200, [st.sala]);
    if (url.includes('/rest/v1/solur') && m === 'PATCH') return svar(200, [{ id: st.sala.id }]);
    if (url.includes('/rest/v1/solur')) return svar(200, []);
    if (url.includes('/rest/v1/app_settings')) return svar(200, [{ settings: { company_attachments: { 9: st.vidhengi } } }]);
    if (url.includes('/rest/v1/document_pairs') && st.porVilla) return svar(500, 'niðri');
    if (url.includes('/rest/v1/document_pairs') && st.grunnur) return st.grunnur.sbGet(url.split('/rest/v1/')[1]);
    if (st.arsVilla && url.includes('/rest/v1/customer_documents') && url.includes('year=eq.' + st.arsVilla)) return svar(500, 'niðri');
    if (url.includes('/rest/v1/customer_documents') && st.grunnur) return st.grunnur.sbGet(url.split('/rest/v1/')[1]);   // síað í alvöru
    if (url.includes('/rest/v1/customer_documents')) return svar(200, st.skjol || []);
    if (url.includes('/rest/v1/arsskodun_report_facts')) return svar(200, st.facts ? [st.facts] : []);
    if (url.includes('/storage/v1/object/samningar/')) return st.storageVilla ? svar(400, 'ekki til') : svar(200, '', Buffer.from('%PDF-gervi'));
    if (url.includes('/rest/v1/customers_base')) return svar(200, [st.base || { id: 5, nafn: st.sala.customer_nafn, kennitala: st.sala.customer_kt, netfang: null }]);
    if (url.includes('/rest/v1/fyrirtaeki')) return svar(200, [st.site || { id: 9, nafn: st.sala.customer_nafn, kennitala: st.sala.customer_kt, netfang: null, heimilisfang: 'Gervigata 1' }]);
    if (url.includes('/rest/v1/thjonustubeidni') && m === 'GET') return svar(200, []);
    if (url.includes('/rest/v1/thjonustubeidni')) return svar(201, [{ id: 4242 }]);
    if (url.includes('/rest/v1/app_problems')) return svar(m === 'GET' ? 200 : 201, m === 'GET' ? [] : '');
    return svar(200, []);
  };
  return { f, log };
}
async function keyra(st, body) {
  const { f, log } = net(st);
  const upp = globalThis.fetch; globalThis.fetch = f;
  try {
    Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'gervi', PAYDAY_CLIENT_ID: 'gervi', PAYDAY_CLIENT_SECRET: 'gervi', PAYDAY_API_BASE: API });
    delete process.env.EDGE_SHARED_KEY;
    // Lota 13 (17.11.2026): payday-push krefst innskráðs starfsmanns. Notendaskráin (hub-adgangar GET) er hermd: kaka → inni.
    const HUB = require(path.join(ROT, 'netlify/functions/hub-adgangar.cjs'));
    HUB.handler = async (e) => ({ statusCode: 200, body: JSON.stringify(/hub_user=/.test(String((e.headers || {}).cookie || '')) ? { authed: true, user: { nafn: 'Prufa', rola: 'Starfsmaður' } } : { authed: false, user: null }) });
    const p = path.join(ROT, 'netlify/functions/payday-push.cjs'); delete require.cache[require.resolve(p)];
    const res = await require(p).handler({ httpMethod: 'POST', headers: { cookie: 'hub_user=prufa' }, body: JSON.stringify(Object.assign({ sale_id: st.sala.id }, body || {})) });
    let j = {}; try { j = JSON.parse(res.body); } catch (_) {}
    return { res, j, payday: log.filter((x) => x.url.startsWith(API)), nidurhal: log.filter((x) => x.url.includes('/storage/v1/object/samningar/')).map((x) => decodeURIComponent(x.url)) };
  } finally { globalThis.fetch = upp; }
}

test('payday-push: slóð úr vafranum (report_storage_path) er HUNSUÐ — skýrslan ræðst af sölunni á sendistund', async () => {
  const gamla = sk(KT_A, 'Gamla félagið', Date.now() - 40 * 864e5), ny = sk(KT_B, 'Nýja félagið ehf', Date.now() - 60e3);
  const r = await keyra({ sala: sala(), vidhengi: [gamla, ny] }, { report_storage_path: gamla.path });
  assert.strictEqual(r.res.statusCode, 200, JSON.stringify(r.j));
  assert.ok(r.nidurhal.length >= 1 && r.nidurhal.every((u) => u.includes(KT_B) && !u.includes(KT_A)), 'sótt: ' + r.nidurhal.join(' | '));
});
test('payday-push: skýrsla með gömlu nafni og kennitölu víkur fyrir annarri skýrslu ársins sem stemmir; sé hún ein er sendingin stöðvuð áfram', async () => {
  const { bua } = require('./_fake-postgrest.cjs');
  const rod = (id, kt, nafn, o) => Object.assign({ id, fyrirtaeki_id: 9, year: +ar, doc_type: 'uttektarskyrsla', is_duplicate: false, doc_date: null, skodun_ar_man: null, storage_path: 'samningar/x/' + id + '_x.pdf',
    notes: nafn + ' - Gervigata 1 - ' + kt + ' - ' + ar + ' - úttektarskýrsla - #9.pdf', created_at: ar + '-0' + id + '-01T10:00:00+00:00' }, o || {});
  const gild = rod(1, KT_B, 'Nýja félagið ehf'), gomul = rod(2, KT_A, 'Gamla félagið');   // sú gamla skráð síðar: reglan ein hefði valið hana
  for (const l of [[gild, gomul], [gomul, gild]]) {
    const r = await keyra({ sala: sala(), vidhengi: [], grunnur: bua({ customer_documents: l, document_pairs: [] }) }, { skyrsla_athugun: true });
    assert.strictEqual(r.j.skyrsla.stodvar, false, JSON.stringify(r.j.skyrsla)); assert.strictEqual(r.j.skyrsla.lysing.kt, KT_B);
  }
  const e = await keyra({ sala: sala(), vidhengi: [], grunnur: bua({ customer_documents: [gomul], document_pairs: [] }) }, { skyrsla_athugun: true });
  assert.strictEqual(e.j.skyrsla.stodvar, true);
});
test('payday-push skyrsla_athugun: dómurinn án Payday-kalls og án niðurhals — sama val og sendingin', async () => {
  const gamla = sk(KT_A, 'Gamla félagið', Date.now() - 40 * 864e5);
  const r = await keyra({ sala: sala(), vidhengi: [gamla] }, { skyrsla_athugun: true });
  assert.strictEqual(r.res.statusCode, 200, JSON.stringify(r.j));
  assert.strictEqual(r.j.athugun, true); assert.strictEqual(r.j.fylgir, true); assert.strictEqual(r.j.customer_id, 9);
  assert.strictEqual(r.j.skyrsla.stemmir, false); assert.strictEqual(r.j.skyrsla.stodvar, true);
  assert.strictEqual(r.j.skyrsla.lysing.kt, KT_A);
  assert.strictEqual(r.payday.length, 0, 'ekkert til Payday'); assert.strictEqual(r.nidurhal.length, 0, 'ekkert niðurhal');
  const r2 = await keyra({ sala: sala(), vidhengi: [gamla, sk(KT_B, 'Nýja félagið ehf', Date.now())] }, { skyrsla_athugun: true });
  assert.strictEqual(r2.j.skyrsla.stemmir, true, JSON.stringify(r2.j.skyrsla));
});
test('payday-push: annar greiðandi en staðurinn er EKKI stöðvaður; nafn eitt og sér (sama kt) er viðvörun, ekki stöðvun', async () => {
  const rf = await keyra({ sala: sala({ customer_kt: KT_C, customer_nafn: 'Rekstrarfélagið hf' }), vidhengi: [sk(KT_B, 'Nýja félagið ehf', Date.now())],
    site: { id: 9, nafn: 'Nýja félagið ehf', kennitala: KT_B, netfang: null, heimilisfang: 'Gervigata 1' },
    base: { id: 5, nafn: 'Rekstrarfélagið hf', kennitala: KT_C, netfang: null } }, { dry: true });
  assert.strictEqual(rf.res.statusCode, 200, JSON.stringify(rf.j));
  const rn = await keyra({ sala: sala(), vidhengi: [sk(KT_B, 'Allt annað nafn', Date.now())] }, { dry: true });
  assert.strictEqual(rn.res.statusCode, 200, JSON.stringify(rn.j));
  assert.deepStrictEqual(rn.j.skyrsla.misraemi.map((m) => [m.svid, m.stodvar]), [['nafn', false]]);
});

// ── Rekstrarfélög og greiðandaskipti (stjórnlotan 17.11.2026) ───────────────────────────────────
// Raundæmi (nafnlaust): eign fór af einum greiðanda á annan (kt staðarins breyttist, nafnið ekki); eign sem
// rekstrarfélag rekur rukkast á annað félag; húsfélag með umsjónarfélag; stafsetningarafbrigði sama staðar.
test('rekstrarfélag/greiðandaskipti: skýrsla STAÐARINS á kt fyrri greiðanda og sama nafni → EKKI stöðvuð (viðvörun)', async () => {
  const stadur = { id: 9, nafn: 'Gervileiga - Gervigata 16', kennitala: KT_C, netfang: null, heimilisfang: 'Gervigata 16' };
  const skyrsla = sk(KT_A, 'Gervileiga ehf', Date.now() - 100 * 864e5);
  skyrsla.name = 'Gervileiga ehf - Gervigata 16,, ' + KT_A + ' - ' + ar + ' - mars -.pdf';   // eldra skráarnafnasnið, eins og raundæmið
  const r = await keyra({ sala: sala({ customer_kt: KT_C, customer_nafn: 'Greiðandinn ehf.' }), vidhengi: [skyrsla], site: stadur,
    base: { id: 5, nafn: 'Greiðandinn ehf.', kennitala: KT_C, netfang: null } }, {});
  assert.strictEqual(r.res.statusCode, 200, JSON.stringify(r.j));
  assert.strictEqual(r.payday.filter((x) => x.url.includes('/invoices')).length, 1, 'krafan fór (hermt)');
  const ath = await keyra({ sala: sala({ customer_kt: KT_C, customer_nafn: 'Greiðandinn ehf.' }), vidhengi: [skyrsla], site: stadur }, { skyrsla_athugun: true });
  assert.strictEqual(ath.j.skyrsla.stodvar, false);
  assert.deepStrictEqual(ath.j.skyrsla.misraemi.map((m) => m.svid), ['kt']);
});
test('stafsetningarafbrigði sama staðar („Gervilundur" / „Gervalundur 13-15, húsfélag") + kt fyrri greiðanda → ekki stöðvað', () => {
  assert.strictEqual(SS.nafnStemmir('Gervilundur', 'Gervalundur 13-15,húsfélag'), true);
  assert.strictEqual(SS.nafnStemmir('Kaffibúð Gervi', 'Kaffihús Gervi ehf.'), false, 'ólík orð eru ekki stafsetningarvilla');
  const r = SS.bera(sala({ customer_nafn: 'Gervalundur 13-15,húsfélag' }), sk(KT_A, 'Gervilundur', Date.now()), { site: { nafn: 'Gervalundur 13-15,húsfélag', kennitala: KT_B } });
  assert.strictEqual(r.stodvar, false, JSON.stringify(r.misraemi));
});
test('staðurinn SJÁLFUR skipti um kt OG nafn → 409; „staðfesta og senda samt" (force_skyrsla) → sent, skráð í svarinu', async () => {
  const st = { sala: sala(), vidhengi: [sk(KT_A, 'Gamla félagið', Date.now() - 40 * 864e5)] };
  const nei = await keyra(st, {});
  assert.strictEqual(nei.res.statusCode, 409, JSON.stringify(nei.j)); assert.strictEqual(nei.j.gate, 'skyrsla_stemmir');
  assert.match(nei.j.error, /staðfestu og sendu samt/);
  assert.strictEqual(nei.payday.filter((x) => x.url.includes('/invoices')).length, 0);
  const ja = await keyra(st, { force_skyrsla: true });
  assert.strictEqual(ja.res.statusCode, 200, JSON.stringify(ja.j));
  assert.strictEqual(ja.j.skyrsla_yfirskrifud, true);
  assert.strictEqual(ja.payday.filter((x) => x.url.includes('/invoices')).length, 1);
});
test('166: „senda samt" — hak í rauða reitnum og spurning við 409 skyrsla_stemmir; sendingin ber force_skyrsla aðeins ef hakað/staðfest', () => {
  const k = fs.readFileSync(path.join(ROT, 'js/patches/166-krofu-yfirlit.js'), 'utf8');
  assert.match(k, /id="_ky-sk-samt"/);
  assert.match(k, /force_skyrsla: !!\(wrap\.querySelector\('#_ky-sk-samt'\) && wrap\.querySelector\('#_ky-sk-samt'\)\.checked\)/);
  assert.match(k, /j\.gate === 'skyrsla_stemmir'\) \{[\s\S]{0,700}okText: 'Senda samt', cancelText: 'Hætta við'[\s\S]{0,300}senda\(\{ force_skyrsla: true \}\)/);
});
test('payday-push: skjalaröð ársins (customer_documents) án viðhengis fer um SAMA dóm', async () => {
  const skjal = { storage_path: 'samningar/company_attachments/9/1_gomul.pdf', year: +ar, doc_date: ar + '-10-07',
    notes: 'Gamla félagið - Gervigata 1 - ' + KT_A + ' - ' + ar + ' - október - úttektarskýrsla - #9.pdf' };
  const r = await keyra({ sala: sala(), vidhengi: [], skjol: [skjal] }, { dry: true });
  assert.strictEqual(r.res.statusCode, 409, JSON.stringify(r.j)); assert.strictEqual(r.j.gate, 'skyrsla_stemmir');
});
// 24.12.2026 (verk 00ac7e87): röð merkt tvítak vísar oft á skýrslu annars staðar — hún má ekki fylgja kröfu.
test('payday-push: skjalaröð merkt tvítak er aldrei valin — gild röð ársins ræður, annars engin', async () => {
  const { bua } = require('./_fake-postgrest.cjs');
  const rod = (id, manudur, o) => Object.assign({ id, fyrirtaeki_id: 9, year: +ar, doc_type: 'uttektarskyrsla', is_duplicate: false, storage_path: 'samningar/company_attachments/9/' + id + '_x.pdf',
    doc_date: ar + '-0' + manudur + '-07', created_at: ar + '-0' + manudur + '-07T10:00:00+00:00', notes: 'Nýja félagið ehf - Gervigata 1 - ' + KT_B + ' - ' + ar + ' - mars - úttektarskýrsla - #9.pdf' }, o || {});
  const tvitak = rod(2, 5, { is_duplicate: true, dup_of: 77, notes: 'Gamla félagið - Gervigata 1 - ' + KT_A + ' - ' + ar + ' - maí - úttektarskýrsla - #8.pdf' });
  const b = await keyra({ sala: sala(), vidhengi: [], grunnur: bua({ customer_documents: [tvitak, rod(1, 3)] }) }, { dry: true });
  assert.strictEqual(b.res.statusCode, 200, JSON.stringify(b.j));
  assert.ok(b.nidurhal.length >= 1 && b.nidurhal.every((u) => u.includes('/9/1_x.pdf')), 'sótt: ' + b.nidurhal.join(' | '));
  const e = await keyra({ sala: sala(), vidhengi: [], grunnur: bua({ customer_documents: [tvitak] }) }, { skyrsla_athugun: true });
  assert.strictEqual(e.res.statusCode, 200, JSON.stringify(e.j));
  assert.deepStrictEqual(e.j.skyrsla.misraemi.map((m) => m.svid), ['engin']);
  assert.strictEqual(e.payday.length, 0);
});

// 24.12.2026 (verkefni c77bd319): tvær gildar skýrslur sama ár og sömu tegund — reglan er í 517 (test/skyrsla-tvaer-sama-ar.test.cjs), hér er
// sannað að sendingin noti hana hjá öllum þremur tegundunum, hver sem röðin úr grunninum er, og að búðarsala fái enga.
test('payday-push: tvær gildar skýrslur ársins → par við reikninginn, svo nýjasta skoðun, svo hæsta id; sama val hver sem röðin er', async () => {
  const { bua } = require('./_fake-postgrest.cjs');
  for (const [source, teg] of [['uttekt', 'uttektarskyrsla'], ['vinnublad', 'uttektarskyrsla'], ['brunakerfi', 'brunakerfi'], ['slokkvikerfi', 'slokkvikerfi']]) {
    const rod = (id, o) => Object.assign({ id, fyrirtaeki_id: 9, year: +ar, doc_type: teg, is_duplicate: false, storage_path: 'samningar/x/' + id + '_x.pdf', doc_date: null, skodun_ar_man: null, notes: '',
      created_at: ar + '-0' + (id - 9) + '-01T10:00:00+00:00' }, o || {});
    const par = (id, o) => Object.assign({ report_doc_id: id, solur_id: null, status: 'klarad', reikn: { invoice_number: 'R-900002' } }, o || {});
    for (const [heiti, skjol, por, id] of [
      ['par um solur_id', [rod(11), rod(12, { skodun_ar_man: ar + '-10' }), rod(17)], [par(11, { solur_id: 92001 })], 11],
      ['par um R-númer', [rod(11), rod(12)], [par(11, { reikn: { invoice_number: 'R-900001' } })], 11],
      ['par annars reiknings', [rod(11, { doc_date: ar + '-08-01' }), rod(12)], [par(12)], 11],
      ['hæsta id', [rod(11), rod(12), rod(18)], [], 18]]) for (const l of [skjol, skjol.slice().reverse()]) {
      const r = await keyra({ sala: sala({ source, num: 'R-900001' }), vidhengi: [], grunnur: bua({ customer_documents: l, document_pairs: por }) }, { dry: true });
      assert.strictEqual(r.res.statusCode, 200, JSON.stringify(r.j));
      assert.ok(r.nidurhal.length >= 1 && r.nidurhal.every((u) => u.endsWith('/x/' + id + '_x.pdf')), source + ' · ' + heiti + ': ' + r.nidurhal.join(' | '));
    }
    // Leiðrétting ber skoðunarár gömlu sölunnar (uttektar_ar): skýrsla ÞESS árs fylgir, eins og 166 sýnir, og skráarheitið ber árið.
    const l = await keyra({ sala: sala({ source, num: 'R-900001', uttektar_ar: String(+ar - 1) }), vidhengi: [], grunnur: bua({ customer_documents: [rod(11, { year: +ar - 1 }), rod(12)] }) }, { dry: true });
    assert.ok(l.nidurhal.length >= 1 && l.nidurhal.every((u) => u.endsWith('/x/11_x.pdf')), source + ' leiðrétting: ' + l.nidurhal.join(' | '));
    if (teg === source) assert.ok(l.j.attachment.name.endsWith('-' + (+ar - 1) + '.pdf'), l.j.attachment.name);
    // Ber engin skýrsla ár gömlu sölunnar: kerfisskýrsla nýja ársins fylgir (áður fór krafan skýrslulaus).
    if (teg === source) {
      const y = await keyra({ sala: sala({ source, num: 'R-900001', uttektar_ar: String(+ar - 1) }), vidhengi: [], grunnur: bua({ customer_documents: [rod(12)] }) }, { dry: true });
      assert.ok(y.j.would_attach && y.nidurhal.every((u) => u.endsWith('/x/12_x.pdf')), source + ' yfir áramót: ' + JSON.stringify(y.j.attach_skip_reason));
      assert.ok(y.j.attachment.name.endsWith('-' + ar + '.pdf'), y.j.attachment.name);
      // … en ekki þegar skýrsla gamla ársins er til á Drive, né þegar lestur gamla ársins bregst: þá færi röng skýrsla með.
      const dr = await keyra({ sala: sala({ source, num: 'R-900001', uttektar_ar: String(+ar - 1) }), vidhengi: [], grunnur: bua({ customer_documents: [rod(11, { year: +ar - 1, storage_path: null, drive_file_id: 'gervi' }), rod(12)] }) }, { dry: true });
      assert.strictEqual(dr.nidurhal.length, 0, source + ' Drive: ' + dr.nidurhal.join(' | '));
      const vi = await keyra({ sala: sala({ source, num: 'R-900001', uttektar_ar: String(+ar - 1) }), vidhengi: [], arsVilla: +ar - 1, grunnur: bua({ customer_documents: [rod(11, { year: +ar - 1 }), rod(12)] }) }, { dry: true });
      assert.strictEqual(vi.nidurhal.length, 0, source + ' lestrarvilla: ' + vi.nidurhal.join(' | '));
    }
    // Náist pörin ekki ræður dagsetning og id; krafan fer ekki án skýrslu þess vegna.
    const b = await keyra({ sala: sala({ source, num: 'R-900001' }), vidhengi: [], porVilla: true, grunnur: bua({ customer_documents: [rod(11), rod(12)] }) }, { dry: true });
    assert.ok(b.j.would_attach && b.nidurhal.every((u) => u.endsWith('/x/12_x.pdf')), source + ': ' + JSON.stringify(b.j.attach_skip_reason));
  }
});

// ── 3. 516 SkyrslaSolu í hermdum vafra ───────────────────────────────────────────────────────────
function vafri(svarAthugunar, confirmSvar) {
  const doc = new EventTarget();
  const skra = { fetch: [], confirm: [], open: [], toast: [] };
  const ctx = {
    console: { log() {}, warn() {} }, setTimeout, clearTimeout, document: doc, CustomEvent,
    fetch: async (url, o) => { skra.fetch.push({ url, body: JSON.parse(o.body) }); return { ok: true, json: async () => svarAthugunar }; },
    Confirm: { show: async (msg, opt) => { skra.confirm.push({ msg, opt }); return confirmSvar; } },
    Toast: { show: (t) => skra.toast.push(t) },
    CompanyInspectionReport: { open: async (coId) => { skra.open.push({ coId, ny: ctx.CIR_NY }); } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROT, 'js/patches/516-skyrsla-solu.js'), 'utf8'), ctx);
  return { ctx, doc, skra };
}
const bida = () => new Promise((r) => setTimeout(r, 30));
const athSvar = (o) => Object.assign({ ok: true, athugun: true, sale_id: 92001, num: 'R-GERVI-2', customer_id: 9, fylgir: true, send: false,
  skyrsla: { stemmir: false, stodvar: true, misraemi: [{ svid: 'kt', stodvar: true, texti: 'Skýrslan er á kennitölu ' + KT_A + ', en salan er á ' + KT_B + '.' }], lysing: { kt: KT_A, dags: ar + '-10-07' } } }, o || {});

test('516: Vista í ritlinum (sale-edited) → athugun hjá payday-push → „Búa til skýrslu" → CIR_NY + 168 opnað', async () => {
  const v = vafri(athSvar(), true);
  v.doc.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: 92001, finalize: false } }));
  await bida();
  assert.deepStrictEqual(v.skra.fetch.map((x) => x.body), [{ sale_id: 92001, skyrsla_athugun: true }]);
  assert.strictEqual(v.skra.confirm.length, 1); assert.match(v.skra.confirm[0].msg, /stemmir ekki lengur/);
  assert.strictEqual(v.skra.confirm[0].opt.okText, 'Búa til skýrslu');
  assert.strictEqual(v.skra.open.length, 1); assert.strictEqual(v.skra.open[0].coId, 9);
  assert.strictEqual(String(v.skra.open[0].ny && v.skra.open[0].ny.coId), '9', 'CIR_NY sett áður en 168 opnast');
});
test('516: ekkert spurt þegar skýrslan stemmir, salan er send, eða aðeins árið/viðbót stemma ekki; „Seinna" opnar ekkert', async () => {
  for (const o of [{ skyrsla: { stemmir: true, stodvar: false, misraemi: [], lysing: {} } }, { send: true },
    { skyrsla: { stemmir: false, stodvar: false, misraemi: [{ svid: 'ar', stodvar: false, texti: 'x' }], lysing: {} } }, { fylgir: false }]) {
    const v = vafri(athSvar(o), true);
    v.doc.dispatchEvent(new CustomEvent('sala-breytt', { detail: { id: 92001 } }));
    await bida();
    assert.strictEqual(v.skra.confirm.length, 0, JSON.stringify(o));
  }
  const nei = vafri(athSvar(), false);
  nei.doc.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: 92001 } }));
  await bida();
  assert.strictEqual(nei.skra.open.length, 0); assert.strictEqual(nei.skra.toast.length, 1);
});
test('516: endurgerð (önnur úttekt ársins, alltafNy) býður nýja skýrslu líka þegar sú gamla stemmir', async () => {
  const v = vafri(athSvar({ skyrsla: { stemmir: true, stodvar: false, misraemi: [], lysing: { dags: ar + '-06-01' } } }), true);
  await v.ctx.SkyrslaSolu.eftirBreytingu(92001, 'endurgerd', { alltafNy: true, texti: 'Þetta var önnur úttekt ársins (gervi).' });
  assert.strictEqual(v.skra.confirm.length, 1); assert.match(v.skra.confirm[0].msg, /önnur úttekt ársins/);
  assert.strictEqual(v.skra.open.length, 1);
});

// ── 4. Leiðirnar fara um sama fallið + gagnavörðurinn ────────────────────────────────────────────
test('allar leiðir: 165 og 488 kalla á SkyrslaSolu; 168 virðir CIR_NY og merkir eldri skýrslu (eyðir engu)', () => {
  const k = (f) => fs.readFileSync(path.join(ROT, 'js/patches', f), 'utf8');
  assert.match(k('165-visit-workflow.js'), /SkyrslaSolu\.eftirBreytingu\(saleId/);
  assert.match(k('488-vidbotar-uttekt.js'), /async function nySkyrsla\(coId\)[\s\S]{0,200}SkyrslaSolu\.endurnyja\(coId, \{ astaeda: 'vidbot' \}\)/);
  const c = k('168-company-inspection-report.js');
  assert.match(c, /const _ny = !!\(window\.CIR_NY && String\(window\.CIR_NY\.coId\) === String\(co\.id\)/);
  assert.match(c, /if \(auto && !_vb && !_ny\) \{/);
  assert.doesNotMatch(c, /CompanyAttachments\.delete\(/, '168 eyðir engri skýrslu');
  const idx = fs.readFileSync(path.join(ROT, 'index.html'), 'utf8');
  assert.match(idx, /\/js\/patches\/516-skyrsla-solu\.js\?v=/);
});
test('gagnavörðurinn: sjálfprófið (--profa) stenst — rautt á gamla kt/nafn/tæki, grænt á réttri og leystri af hólmi', () => {
  const ut = execFileSync(process.execPath, [path.join(ROT, 'tools/audit-skyrsla-solu.cjs'), '--profa'], { encoding: 'utf8' });
  assert.match(ut, /✅ sjálfspróf/);
});
test('142: „sale-edited" ber auðkenni sölunnar (close() núllar _sale — áður fór alltaf id: null og enginn vissi hvaða sala breyttist)', () => {
  const k = fs.readFileSync(path.join(ROT, 'js/patches/142-sale-editor.js'), 'utf8');
  const i = k.indexOf('const _vistadId = _sale && _sale.id;');
  assert.ok(i > 0, 'auðkennið lesið');
  const eftir = k.slice(i, i + 700);
  assert.ok(eftir.indexOf('close();') > 0 && eftir.indexOf('close();') < eftir.indexOf("new CustomEvent('sale-edited'"), 'lesið á undan close()');
  // 17.12.2026 (580): atburðurinn ber líka `anSpurningar` (breytingahamur: staðfest fyrir fram → ný skýrsla án spurningar).
  assert.match(eftir, /new CustomEvent\('sale-edited', \{ detail: \{ id: _vistadId, finalize, anSpurningar: _hamur \} \}\)/);
});
test('516: kt EÐA nafn eitt og sér (nýr greiðandi) truflar ekki — engin spurning eftir Vista', async () => {
  const v = vafri(athSvar({ skyrsla: { stemmir: false, stodvar: false, misraemi: [{ svid: 'kt', stodvar: false, texti: 'x' }], lysing: {} } }), true);
  v.doc.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: 92001 } }));
  await bida();
  assert.strictEqual(v.skra.confirm.length, 0);
});

// ── Óháð rýni 17.11.2026: galli 1 (Drive-viðhengi án path), galli 3 (nýjasta gengur fyrir), niðurhal brestur, galli 2 (texti) ──
const drive = (ms, nafn) => ({ id: 'd' + ms, kind: 'skyrsla', year: ar, uploaded_at: new Date(ms).toISOString(), external: true, drive_id: 'gervi-drive-' + ms,
  name: (nafn || 'Nýja félagið ehf') + ' - ' + KT_B + ' - ' + ar + ' - úttektarskýrsla.pdf' });
const skjalAr = { storage_path: 'samningar/company_attachments/9/5_skjal_arsins.pdf', year: +ar, doc_date: ar + '-06-01',
  notes: 'Nýja félagið ehf - Gervigata 1 - ' + KT_B + ' - ' + ar + ' - júní - úttektarskýrsla - #9.pdf' };
test('galli 1: nýjasta viðhengi ársins er Drive-tengill (ekkert path) → skjalaröð ársins fylgir, ALDREI krafa án skýrslu', async () => {
  assert.strictEqual(SS.velja(sala(), [drive(Date.now())], null, Object.assign({ uppruni: 'skjal' }, skjalAr)).storage_path, skjalAr.storage_path);
  const r = await keyra({ sala: sala(), vidhengi: [drive(Date.now())], skjol: [skjalAr] }, {});
  assert.strictEqual(r.res.statusCode, 200, JSON.stringify(r.j));
  assert.ok(r.nidurhal.length === 1 && r.nidurhal[0].includes('5_skjal_arsins'), 'sótt: ' + r.nidurhal.join(' | '));
  assert.ok(r.j.attached_report, 'skýrsla fylgdi');
});
test('galli 1: skýrsla ársins (skjalaröð) gengur fyrir sækjanlegri skýrslu ANNARS árs', () => {
  const fyrra = Object.assign(sk(KT_B, 'Nýja félagið ehf', Date.now() - 400 * 864e5), { year: String(+ar - 1) });
  const v = SS.velja(sala(), [fyrra], null, Object.assign({ uppruni: 'skjal' }, skjalAr));
  assert.strictEqual(v.storage_path, skjalAr.storage_path);
  assert.strictEqual(SS.velja(sala(), [fyrra], null, null), fyrra, 'annað ár aðeins sem síðasta úrræði');
});
test('galli 3: nýrri handhlaðin skýrsla gengur fyrir eldri sjálfgerðri — líka þótt sú eldri beri kt sölunnar', () => {
  const eldriApp = sk(KT_B, 'Nýja félagið ehf', Date.now() - 150 * 864e5);
  const nyrriHand = { id: 'h1', kind: 'skyrsla', year: ar, uploaded_at: new Date(Date.now() - 10 * 864e5).toISOString(), path: 'company_attachments/9/2_leidrett.pdf', name: 'Leiðrétt samsetning.pdf' };
  assert.strictEqual(SS.velja(sala(), [eldriApp, nyrriHand], null, null), nyrriHand);
});
test('niðurhal valinnar skýrslu brestur → 409 skyrsla_nidurhal (aldrei þegjandi án skýrslu); „án skýrslu" sendir', async () => {
  const st = { sala: sala(), vidhengi: [sk(KT_B, 'Nýja félagið ehf', Date.now())], storageVilla: true };
  const nei = await keyra(st, {});
  assert.strictEqual(nei.res.statusCode, 409, JSON.stringify(nei.j)); assert.strictEqual(nei.j.gate, 'skyrsla_nidurhal');
  assert.match(nei.j.error, /EKKI send/);
  assert.strictEqual(nei.payday.filter((x) => x.url.includes('/invoices')).length, 0);
  const an = await keyra(st, { attach_report: false });
  assert.strictEqual(an.res.statusCode, 200, JSON.stringify(an.j));
  const k = fs.readFileSync(path.join(ROT, 'js/patches/166-krofu-yfirlit.js'), 'utf8');
  assert.match(k, /j\.gate === 'skyrsla_nidurhal'\) \{[\s\S]{0,500}okText: 'Senda án skýrslu'[\s\S]{0,300}senda\(\{ attach_report: false \}\)/);
});
test('galli 2: handskrifaður texti — geymdur með skýrslunni, tekinn úr fyrri skýrslu á annarri vél, ALDREI sjálfvirk vistun án hans', () => {
  const k = fs.readFileSync(path.join(ROT, 'js/patches/168-company-inspection-report.js'), 'utf8');
  const k111 = fs.readFileSync(path.join(ROT, 'js/patches/111-company-attachments.js'), 'utf8');
  assert.match(k, /const _textiHer = !!\(String\(trip\.notes/);
  assert.match(k, /if \(_fyrri && _fyrri\.texti && typeof _fyrri\.texti === 'object'\) \{[\s\S]{0,400}textiUppruni = 'fyrri'/);
  assert.match(k, /\} else if \(_fyrri\) \{\s*textiUppruni = 'ovist'/);
  assert.match(k, /if \(ctx && ctx\.textiUppruni === 'ovist'\) \{\s*if \(auto\) \{ _cirTextiBordi\(\); return; \}/);
  assert.match(k, /okText: 'Vista samt', cancelText: 'Hætta við'/);
  assert.match(k, /CompanyAttachments\.upload\(co\.id, file, \{ year: ar, kind: 'skyrsla', texti: \(ctx && ctx\.texti\) \|\| null \}\)/);
  assert.match(k111, /texti: \(opts && opts\.texti && typeof opts\.texti === 'object'\) \? \{/);
  // ovist-athugunin kemur Á EFTIR „þegar til"-skilyrðinu — venjuleg opnun eldri skýrslu á skrifstofuvél breytist ekki
  assert.ok(k.indexOf("if (ctx && ctx.textiUppruni === 'ovist')") > k.indexOf('if (auto && !_vb && !_ny) {'));
});
// Netvörður 24.12.2026: tilvikin sem sluppu fram hjá verði og prófum (3c, 3e, 3f, 3g, 1n, 1o, 2e, 2h).
test('NV payday-push: valið á skýrslu ársins — stöðvun stendur, viðbót, kt ein og sér, staður, tvítök, dálkar', async () => {
  const { bua } = require('./_fake-postgrest.cjs');
  const rod = (id, kt, nafn, o) => Object.assign({ id, fyrirtaeki_id: 9, year: +ar, doc_type: 'uttektarskyrsla', is_duplicate: false, doc_date: null, skodun_ar_man: null, storage_path: 'samningar/x/' + id + '_x.pdf',
    notes: nafn + ' - Gervigata 1 - ' + kt + ' - ' + ar + ' - úttektarskýrsla - #9.pdf', created_at: ar + '-0' + id + '-01T10:00:00+00:00' }, o || {});
  const ath = async (docs, s) => (await keyra({ sala: sala(s), vidhengi: [], grunnur: bua({ customer_documents: docs, document_pairs: [] }) }, { skyrsla_athugun: true })).j.skyrsla;
  // 3c: allar skýrslur ársins rangar → sendingin er stöðvuð, ekki send án skýrslu
  const r = await ath([rod(1, KT_A, 'Gamla félagið'), rod(2, KT_A, 'Gamla félagið')]);
  assert.strictEqual(r.stodvar, true); assert.ok(r.path);
  // 3f/3g: misfella sem stöðvar ekki (aðeins kt önnur, nafnið stemmir) fellir ekki nýrri skýrslu
  assert.match((await ath([rod(1, KT_B, 'Nýja félagið ehf'), rod(2, KT_A, 'Nýja félagið ehf')])).path, /\/2_x\.pdf$/);
  // 3e: viðbót — skýrsla eldri en viðbótin víkur þótt reglan setji hana fremst
  const t0 = Date.now(), v = { krafa_note: 'Viðbótarúttekt við R-900000', created_at: new Date(t0).toISOString() };
  const ny = rod(1, KT_B, 'Nýja félagið ehf', { storage_path: 'samningar/x/' + (t0 + 60000) + '_ny.pdf' }), eldri = rod(2, KT_B, 'Nýja félagið ehf', { storage_path: 'samningar/x/' + (t0 - 864e5) + '_eldri.pdf' });
  assert.match((await ath([ny, eldri], v)).path, /_ny\.pdf$/);
  // 1n/1o: varaleið kerfanna — annar staður og tvítak koma aldrei til greina
  for (const teg of ['brunakerfi', 'slokkvikerfi']) {
    const k = await keyra({ sala: sala({ source: teg, num: 'R-900001' }), vidhengi: [], grunnur: bua({ customer_documents: [rod(1, KT_B, 'x', { doc_type: teg }), rod(2, KT_B, 'x', { doc_type: teg, fyrirtaeki_id: 10 }), rod(3, KT_B, 'x', { doc_type: teg, is_duplicate: true })], document_pairs: [] }) }, { dry: true });
    assert.ok(k.nidurhal.length && k.nidurhal.every((u) => u.endsWith('/x/1_x.pdf')), teg + ': ' + k.nidurhal.join(' | '));
  }
  // 2e–2h: gervið hunsar select, svo dálkarnir sem reglan les eru festir í textanum (báðar leitir payday-push og 166)
  const pp = fs.readFileSync(path.join(__dirname, '..', 'netlify/functions/payday-push.cjs'), 'utf8'), k166 = fs.readFileSync(path.join(__dirname, '..', 'js/patches/166-krofu-yfirlit.js'), 'utf8');
  assert.strictEqual((pp.match(/select=id,storage_path,(?:notes|drive_file_id),year,doc_date,skodun_ar_man,created_at&order=id/g) || []).length, 2);
  assert.match(k166, /\.select\('id,[^']*year,[^']*storage_path,doc_date,skodun_ar_man,created_at,/);
});
