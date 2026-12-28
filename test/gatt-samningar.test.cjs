// Próf: þjónustusamningar í Þjónustugáttinni (Verkefnalisti 3ea52600, 17.11.2026). Keyrsla: node --test test/gatt-samningar.test.cjs
//
// AF HVERJU: Agnar 27.08: „would be good to have þjónustusamningar hér … linked from the companys profile like the others".
// Samningarnir lágu í customer_documents (doc_type 'samningur') en gáttin sýndi aðeins skýrslur og reikninga. Það sem má
// aldrei bila: samningur annars félags kemst aldrei í svarið (sama síun og skýrslur — docs er þegar síað á félagið), leigutaki
// sér enga samninga (eins og reikninga), OPIN gátt (ekkert lykilorð) sér þá ekki heldur, tvítök sjást ekki, og PDF fer um\n// gatt-doc (eignarhaldsprófun) — aldrei bein slóð.
// Föllin úr gatt/portal.js eru keyrð beint; öll gögn tilbúin (example).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROT = path.join(__dirname, '..');
const PORTAL = fs.readFileSync(path.join(ROT, 'gatt/portal.js'), 'utf8');
const GATT = fs.readFileSync(path.join(ROT, 'netlify/functions/gatt.cjs'), 'utf8');

function fall(nafn) {
  const i = PORTAL.indexOf('function ' + nafn + '(');
  assert.ok(i >= 0, nafn + ' fannst ekki í gatt/portal.js');
  let k = PORTAL.indexOf('{', i), d = 0;
  for (; k < PORTAL.length; k++) {
    const c = PORTAL[k];
    if (c === "'" || c === '"') { const q = c; k++; while (k < PORTAL.length && PORTAL[k] !== q) { if (PORTAL[k] === '\\') k++; k++; } continue; }
    if (c === '/' && PORTAL[k + 1] === '/') { k = PORTAL.indexOf('\n', k); continue; }
    if (c === '{') d++;
    if (c === '}' && --d === 0) break;
  }
  return PORTAL.slice(i, k + 1);
}

test('bakendinn: samningar = doc_type samningur án tvítaka, PDF aðeins með docId, leigutaki fær enga', () => {
  assert.match(GATT, /const samningar = dedupeDocs\(docs\.filter\(\(d\) => d\.doc_type === 'samningur' && !d\.is_duplicate\)/);
  assert.match(GATT, /docId: \(d\.storage_path \|\| d\.drive_file_id\) \? d\.id : null/);
  assert.match(GATT, /samningar: \(leigutaki \|\| openMode\) \? \[\] : samningar/);
  // `docs` er síað á félagið sjálft (filtQ) — samningarnir koma þaðan, ekki úr eigin fyrirspurn
  assert.ok(!/doc_type=eq\.samningur/.test(GATT), 'samningar mega ekki koma úr sérfyrirspurn framhjá félagssíuninni');
});

// gatt.cjs og gatt-doc.cjs keyrð sem föll með gervi-_portal: engin tenging, tilbúin gögn
async function kalla(fallid, { session, doc, q, adgangur }) {
  const FN = path.join(ROT, 'netlify/functions');
  const portalPath = require.resolve(path.join(FN, '_portal.cjs'));
  const slod = require.resolve(path.join(FN, fallid));
  const svar = (rows) => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(rows)), text: async () => JSON.stringify(rows) });
  const fix = {
    portal_users: adgangur === null ? [] : [{ base_id: 921, slug: 'prof', active: true, pass_hash: null, theme: 'steel', show_details: true, display_name: 'Próf', syn: null, stillingar: {}, ...adgangur }],
    fyrirtaeki: [{ id: 1404, nafn: 'Test fyrirtæki', heimilisfang: 'Prófgata 1', customer_base_id: 921, er_i_thjonustu: true, status: 'virkur' }],
    customer_documents: doc ? [doc] : [SAMN, UTT],
    app_settings: [{ settings: { branding: {} } }],
  };
  const P = {
    sbGet: async (s) => svar(fix[String(s).split('?')[0]] || []),
    sbPatch: async () => ({ ok: false, status: 500, json: async () => [] }), sbPost: async () => ({ ok: false, status: 500, json: async () => [] }),
    json: (status, body) => ({ statusCode: status, headers: {}, body: JSON.stringify(body) }),
    secHeaders: () => ({}), dbReady: () => true, envReady: () => true,
    getSession: () => (session ? { base_id: 921, name: 'Prófari', hlutverk: session, eignir: [], theme: 'steel' } : null),
    baseHopur: async (id) => ({ ids: [Number(id)], kt: [], nofn: {}, ktById: {} }),
    SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'k', signQr: () => '', hashPassword: () => '', COOKIE: 'c',
  };
  require.cache[portalPath] = { id: portalPath, filename: portalPath, loaded: true, exports: P, children: [] };
  delete require.cache[slod];
  const fyrri = global.fetch;
  global.fetch = async () => ({ ok: true, json: async () => ({ signedURL: '/object/sign/x?t=1' }) });
  try { return await require(slod).handler({ httpMethod: 'GET', headers: {}, queryStringParameters: q || {} }); }
  finally { global.fetch = fyrri; }
}
const SKJAL = { year: 2026, fyrirtaeki_id: 1404, customer_base_id: 921, is_duplicate: false, drive_file_id: null, skodun_ar_man: null, skyrsla_taeki_alls: null, skyrsla_texti: null, skyrsla_vidbot: null, notes: null };
const SAMN = { ...SKJAL, id: 77, doc_type: 'samningur', doc_date: '2025-01-15', storage_path: 'samningar/x/samningur.pdf' };
const UTT = { ...SKJAL, id: 78, doc_type: 'uttektarskyrsla', doc_date: '2026-05-05', storage_path: 'samningar/x/uttekt.pdf' };

test('gatt.cjs: innskráður sér samninginn, opin gátt og leigutaki ekki', async () => {
  const inni = JSON.parse((await kalla('gatt.cjs', { session: 'stjornandi' })).body);
  assert.deepStrictEqual(inni.samningar.map((s) => [s.docId, s.bygging]), [[77, 'Test fyrirtæki']]);
  const opin = await kalla('gatt.cjs', { q: { c: 'prof' } });
  assert.strictEqual(opin.statusCode, 200, opin.body.slice(0, 200));
  const d = JSON.parse(opin.body);
  assert.strictEqual(d.account.open, true);
  assert.deepStrictEqual(d.samningar, []);
  assert.ok(d.reports.length === 1, 'skýrslurnar koma áfram í opinni gátt');
  assert.deepStrictEqual(JSON.parse((await kalla('gatt.cjs', { session: 'leigutaki' })).body).samningar, []);
});

test('gatt-doc: samningur opnast aðeins innskráðum — opin gátt fær hann ekki eftir númeri, skýrslur áfram', async () => {
  assert.strictEqual((await kalla('gatt-doc.cjs', { q: { c: 'prof', doc: '77' }, doc: SAMN })).statusCode, 401);
  assert.strictEqual((await kalla('gatt-doc.cjs', { q: { c: 'prof', doc: '78' }, doc: UTT })).statusCode, 302);
  assert.strictEqual((await kalla('gatt-doc.cjs', { session: 'stjornandi', q: { doc: '77' }, doc: SAMN })).statusCode, 302);
});

// 23.12.2026: gatt-doc staðfestir að slóðin eigi við gáttina sem er opin og að aðgangurinn sé enn virkur — annars fer ekkert skjal út.
test('gatt-doc: rangt slug, óvirkur aðgangur, falið skjal eða skjal annars félags → engin undirrituð slóð', async () => {
  const lokad = async (o, kodi, hvad) => { const r = await kalla('gatt-doc.cjs', o); assert.strictEqual(r.statusCode, kodi, hvad); assert.ok(!(r.headers || {}).Location, hvad + ': engin slóð'); };
  await lokad({ session: 'stjornandi', q: { c: 'onnur-gatt', doc: '77' }, doc: SAMN }, 403, 'innskráður með slug annarrar gáttar');
  await lokad({ q: { c: 'onnur-gatt', doc: '78' }, doc: UTT }, 403, 'opin gátt með öðru slug');
  await lokad({ session: 'stjornandi', q: { doc: '77' }, doc: SAMN, adgangur: null }, 403, 'aðgangurinn er ekki lengur virkur');
  await lokad({ session: 'stjornandi', q: { felag: '922', doc: '77' }, doc: SAMN }, 409, 'síðan er opin á öðru félagi');
  await lokad({ session: 'stjornandi', q: { doc: '78' }, doc: UTT, adgangur: { stillingar: { falin_skjol: [78] } } }, 404, 'skjal sem starfsfólk faldi');
  await lokad({ q: { c: 'prof', doc: '78' }, doc: UTT, adgangur: { pass_hash: 'x' } }, 401, 'gátt með lykilorði er ekki opin');
  await lokad({ session: 'stjornandi', q: { doc: '78' }, doc: { ...UTT, customer_base_id: 922, fyrirtaeki_id: null } }, 403, 'skjal annars félags');
});

function skyrsluSamhengi(data, filter) {
  const html = { '#sk-body': '', '#sk-foot': '' };
  const ctx = {
    state: { data, demo: false },
    $: (s) => ({ get innerHTML() { return html[s]; }, set innerHTML(v) { html[s] = v; } }),
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    fmtDate: (d) => String(d || ''), skManTxt: (r) => String(r.dags || ''), vidbotHtml: () => '',
    tegundPilla: (t) => '<span class="tb">' + t + '</span>',
    docLink: (l, id) => '<a href="/api/gatt-doc?doc=' + id + '">' + l + '</a>',
    foot: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(fall('renderSkyrslur'), ctx);
  ctx.renderSkyrslur(filter);
  return html['#sk-body'];
}

test('Skjöl-sýnin: samningar eignarinnar koma á eftir skýrslunum, með PDF um gatt-doc', () => {
  const data = {
    reports: [{ docId: 11, dags: '2026-05-01', bygging: 'Prófgata 1', tegund: 'Slökkvitæki' }],
    samningar: [{ docId: 21, dags: '2025-01-15', bygging: 'Prófgata 1', heimilisfang: 'Prófgata 1, 101 Reykjavík' },
      { docId: 22, dags: '2024-03-01', bygging: 'Önnur gata 2', heimilisfang: '' },
      { docId: null, dags: '2023-01-01', bygging: 'Prófgata 1', heimilisfang: '' }],
  };
  const allt = skyrsluSamhengi(data, '');
  assert.strictEqual((allt.match(/class="sk-samn"/g) || []).length, 3);
  assert.ok(allt.indexOf('doc=11') < allt.indexOf('doc=21'), 'samningar á eftir skýrslunum');
  assert.match(allt, /Þjónustusamningur/);
  assert.match(allt, /skjal vantar/);   // samningur án skrár fær engan dauðan hlekk
  const sia = skyrsluSamhengi(data, 'Prófgata 1');
  assert.match(sia, /doc=21/);
  assert.ok(!/doc=22/.test(sia), 'samningur annarrar eignar má ekki koma í síaðri sýn');
});

test('Skjöl-sýnin: „Engar skýrslur skráðar" aðeins þegar hvorki skýrsla né samningur er til', () => {
  assert.match(skyrsluSamhengi({ reports: [], samningar: [] }, ''), /Engar skýrslur skráðar/);
  const bara = skyrsluSamhengi({ reports: [], samningar: [{ docId: 5, dags: '2025-01-01', bygging: 'X', heimilisfang: '' }] }, '');
  assert.ok(!/Engar skýrslur skráðar/.test(bara));
  assert.match(bara, /doc=5/);
});

test('heiti eigna samræmd: samningar fylgja eigninni eins og skýrslur og reikningar', () => {
  const ctx = { esc: (s) => s };
  vm.createContext(ctx);
  vm.runInContext(fall('gataSemHeiti'), ctx);
  const o = { account: { name: 'Dæmi ehf' },
    buildings: [{ nafn: 'Dæmi ehf', heimilisfang: 'Dæmigata 9, 110 Reykjavík' }, { nafn: 'Prófgata', heimilisfang: 'Prófgata 41' }],
    reports: [], invoices: [], samningar: [{ bygging: 'Dæmi ehf' }] };
  ctx.gataSemHeiti(o);
  assert.strictEqual(o.samningar[0].bygging, 'Dæmigata 9');
});

test('normalísering og eignasíðan bera samningana', () => {
  assert.match(PORTAL, /samningar: \(d\.samningar \|\| \[\]\)\.map\(function \(s\) \{ return \{ docId: s\.docId/);
  assert.match(PORTAL, /<h4>Þjónustusamningar <span class="cnt">/);
  const h = fs.readFileSync(path.join(ROT, 'gatt/index.html'), 'utf8');
  const m = /portal\.js\?v=(\d{8})/.exec(h);
  assert.ok(m && m[1] >= '20261117', 'útgáfumerki portal.js');
});
