// Þjónustugátt: einangrun milli viðskiptavina (verk e8914fbe, 17.12.2026). Keyrsla: node --test test/gatt-einangrun.test.cjs
//
// SPURNINGIN: getur viðskiptavinur séð gögn annars viðskiptavinar — reikninga, eignir, skjöl — um /api/gatt og /api/gatt-doc?
// Prófið keyrir raunveruleg föll (gatt.cjs, gatt-doc.cjs, _portal.cjs) gegn gerviþjóni sem hermir PostgREST (síur eq/in/is/neq/or)
// á tilbúnum gögnum: tveir óskyldir viðskiptavinir (1 og 2, aðeins 2 án lykilorðs) og rekstrarfélag (3 = höfuðfélag, 4 = dótturfélag,
// 5 = systurfélag). Engin raunveruleg nöfn, kennitölur eða upphæðir; hvert gagn ber einkvæmt „MERKI" svo leki sést í svarinu sjálfu.
// Ekkert er skrifað (öll skrif eru hermd og tekin upp); prófið skrifar hvorki í grunn né net.
'use strict';
process.env.SUPABASE_URL = 'http://stub.invalid';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'stub';
process.env.PORTAL_JWT_SECRET = 'prufuleyndarmal-gatt-einangrun-0123456789abcdef';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const P = require('../netlify/functions/_portal.cjs');
const GATT = require('../netlify/functions/gatt.cjs');
const DOC = require('../netlify/functions/gatt-doc.cjs');

// ── Tilbúin gögn ────────────────────────────────────────────────────────────
const LYKILORD = 'scrypt$00$00';   // aðeins „til" — hér er aldrei skráð inn með lykilorði
const T = {
  customers_base: [
    { id: 1, nafn: 'Aðili Eitt ehf', kennitala: '1111111111', rekstrarfelag: null },
    { id: 2, nafn: 'Aðili Tvö ehf', kennitala: '2222222222', rekstrarfelag: null },
    { id: 3, nafn: 'Móðir ehf', kennitala: '3333333333', rekstrarfelag: 'Móðir' },
    { id: 4, nafn: 'Dóttir ehf', kennitala: '4444444444', rekstrarfelag: 'Móðir' },
    { id: 5, nafn: 'Systir ehf', kennitala: '5555555555', rekstrarfelag: 'Móðir' },
  ],
  fyrirtaeki: [
    { id: 11, nafn: 'HUS-MERKI-EITT', heimilisfang: 'Gata-EITT 1', customer_base_id: 1, er_i_thjonustu: true, deleted_at: null, status: 'active', eign: null, stadur_nr: 1 },
    { id: 21, nafn: 'HUS-MERKI-TVO', heimilisfang: 'Gata-TVO 1', customer_base_id: 2, er_i_thjonustu: true, deleted_at: null, status: 'active', eign: null, stadur_nr: 1 },
    { id: 31, nafn: 'HUS-MERKI-MODIR', heimilisfang: 'Gata-MODIR 1', customer_base_id: 3, er_i_thjonustu: true, deleted_at: null, status: 'active', eign: null, stadur_nr: 1 },
    { id: 41, nafn: 'HUS-MERKI-DOTTIR', heimilisfang: 'Gata-DOTTIR 1', customer_base_id: 4, er_i_thjonustu: true, deleted_at: null, status: 'active', eign: null, stadur_nr: 1 },
    { id: 51, nafn: 'HUS-MERKI-SYSTIR', heimilisfang: 'Gata-SYSTIR 1', customer_base_id: 5, er_i_thjonustu: true, deleted_at: null, status: 'active', eign: null, stadur_nr: 1 },
  ],
  customer_documents: [
    { id: 101, doc_type: 'reikningur', invoice_number: 'R-MERKI-EITT', year: 2023, doc_date: '2023-05-02', amount: 1111, fyrirtaeki_id: 11, customer_base_id: 1, storage_path: 'skjol/eitt.pdf', is_duplicate: false },
    { id: 102, doc_type: 'uttektarskyrsla', year: 2025, doc_date: '2025-05-02', fyrirtaeki_id: 11, customer_base_id: 1, storage_path: 'skjol/eitt-skyrsla.pdf', is_duplicate: false },
    { id: 201, doc_type: 'reikningur', invoice_number: 'R-MERKI-TVO', year: 2023, doc_date: '2023-06-02', amount: 2222, fyrirtaeki_id: 21, customer_base_id: 2, storage_path: 'skjol/tvo.pdf', is_duplicate: false },
    { id: 202, doc_type: 'uttektarskyrsla', year: 2025, doc_date: '2025-06-02', fyrirtaeki_id: 21, customer_base_id: 2, storage_path: 'skjol/tvo-skyrsla.pdf', is_duplicate: false },
    { id: 203, doc_type: 'samningur', year: 2025, doc_date: '2025-06-03', fyrirtaeki_id: 21, customer_base_id: 2, storage_path: 'skjol/tvo-samningur.pdf', is_duplicate: false },
    { id: 301, doc_type: 'reikningur', invoice_number: 'R-MERKI-MODIR', year: 2024, doc_date: '2024-03-02', amount: 3333, fyrirtaeki_id: 31, customer_base_id: 3, storage_path: 'skjol/modir.pdf', is_duplicate: false },
    { id: 401, doc_type: 'reikningur', invoice_number: 'R-MERKI-DOTTIR', year: 2024, doc_date: '2024-04-02', amount: 4444, fyrirtaeki_id: 41, customer_base_id: 4, storage_path: 'skjol/dottir.pdf', is_duplicate: false },
    { id: 501, doc_type: 'reikningur', invoice_number: 'R-MERKI-SYSTIR', year: 2024, doc_date: '2024-05-02', amount: 5555, fyrirtaeki_id: 51, customer_base_id: 5, storage_path: 'skjol/systir.pdf', is_duplicate: false },
  ],
  portal_users: [
    { id: 1, base_id: 1, slug: 'slug-eitt', active: true, pass_hash: LYKILORD, display_name: 'Aðili Eitt', show_details: true, theme: 'blar' },
    { id: 2, base_id: 2, slug: 'slug-tvo', active: true, pass_hash: null, display_name: 'Aðili Tvö', show_details: true, theme: 'blar' },
    { id: 3, base_id: 3, slug: 'slug-modir', active: true, pass_hash: LYKILORD, display_name: 'Móðir', show_details: true, theme: 'blar' },
    { id: 4, base_id: 4, slug: 'slug-dottir', active: true, pass_hash: LYKILORD, display_name: 'Dóttir', show_details: true, theme: 'blar' },
    { id: 5, base_id: 5, slug: 'slug-systir', active: true, pass_hash: LYKILORD, display_name: 'Systir', show_details: true, theme: 'blar' },
  ],
  portal_messages: [
    { base_id: 1, sender: 'okkar', body: 'SKILABOD-MERKI-EITT', author_name: 'x', created_at: '2026-01-01T00:00:00Z' },
    { base_id: 2, sender: 'okkar', body: 'SKILABOD-MERKI-TVO', author_name: 'x', created_at: '2026-01-01T00:00:00Z' },
  ],
  app_settings: [{ id: 1, settings: { rekstrarfelog: {} } }],
};
const OLL_MERKI = ['EITT', 'TVO', 'MODIR', 'DOTTIR', 'SYSTIR'];

// ── Gerviþjónn: PostgREST-síur eins og gatt.cjs notar þær (eq, neq, in, is, not.in, gt/gte/lt/lte, or=(…)) ──
const split = (s) => { const out = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c; } if (cur) out.push(cur); return out; };
function prof(row, col, cond) {
  const v = row[col];
  const m = /^(not\.)?(eq|neq|in|is|gt|gte|lt|lte|cs|ilike|like)\.(.*)$/s.exec(cond);
  if (!m) return true;
  const neg = !!m[1], op = m[2], arg = m[3];
  let r;
  if (op === 'eq') r = String(v) === arg;
  else if (op === 'neq') r = String(v) !== arg;
  else if (op === 'in') r = split(arg.replace(/^\(|\)$/g, '')).map((x) => x.replace(/^"|"$/g, '')).includes(String(v));
  else if (op === 'is') r = arg === 'null' ? v == null : arg === 'true' ? v === true : arg === 'false' ? v === false : true;
  else if (op === 'gt') r = v > arg; else if (op === 'gte') r = v >= arg; else if (op === 'lt') r = v < arg; else if (op === 'lte') r = v <= arg;
  else r = true;   // cs/ilike/like: ekki notað til afmörkunar á viðskiptavini
  return neg ? !r : r;
}
function sia(rows, u) {
  let out = rows.slice();
  for (const [k, v] of u.searchParams.entries()) {
    if (['select', 'order', 'limit', 'offset'].includes(k)) continue;
    if (k === 'or') { const kl = split(v.replace(/^\(|\)$/g, '')); out = out.filter((r) => kl.some((c) => { const i = c.indexOf('.'); return prof(r, c.slice(0, i), c.slice(i + 1)); })); continue; }
    out = out.filter((r) => prof(r, k, v));
  }
  return out;
}
const SKRIF = [];
global.fetch = async (url, opts = {}) => {
  const u = new URL(url), svar = (body, status = 200) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) });
  const meth = String(opts.method || 'GET').toUpperCase();
  if (u.pathname.startsWith('/storage/v1/object/sign/')) return svar({ signedURL: '/object/sign/leyni?token=t' });
  const tafla = u.pathname.split('/').pop();
  if (meth !== 'GET') { SKRIF.push({ meth, tafla, body: opts.body ? JSON.parse(opts.body) : null }); return svar([{ id: 999 }]); }
  const sel = u.searchParams.get('select') || '';
  let rows = sia(T[tafla] || [], u);
  if (/^settings->/.test(sel)) rows = rows.map((r) => ({ [sel.split('->')[1]]: (r.settings || {})[sel.split('->')[1]] }));
  return svar(rows);
};

const kaka = (baseId, extra) => 'gatt_session=' + encodeURIComponent(P.signToken(Object.assign({ base_id: baseId, email: 'x@prufa.is', name: 'Prufa' }, extra || {})));
const kallGatt = async (o) => { const r = await GATT.handler({ httpMethod: 'GET', headers: o.kaka ? { cookie: o.kaka } : {}, queryStringParameters: o.q || {} }); return { status: r.statusCode, texti: r.body || '', json: r.body ? JSON.parse(r.body) : null }; };
const kallDoc = async (o) => { const r = await DOC.handler({ httpMethod: 'GET', headers: o.kaka ? { cookie: o.kaka } : {}, queryStringParameters: o.q || {} }); return { status: r.statusCode, loc: r.headers && r.headers.Location, texti: r.body || '' }; };
const merki = (texti) => OLL_MERKI.filter((m) => texti.includes('MERKI-' + m));   // hvaða viðskiptavinir sjást í svarinu

test('innskráður viðskiptavinur 1 sér AÐEINS sín gögn (eignir, reikninga, skilaboð)', async () => {
  const r = await kallGatt({ kaka: kaka(1) });
  assert.equal(r.status, 200);
  assert.deepEqual(merki(r.texti), ['EITT']);
  assert.ok(r.json.invoices.some((i) => i.nr === 'R-MERKI-EITT'), 'eigin reikningur (2023) er með');
  assert.ok(!r.texti.includes('R-MERKI-TVO'));
});

// 23.12.2026: áður var slugið hunsað og gögn innskráðs félags birtust undir slóð hins. Nú er kallinu hafnað (409) og ENGIN gögn fylgja.
test('viðskiptavinur 1 getur ekki sótt gögn viðskiptavinar 2 með ?c=<slug> eða ?felag= á meðan hann er innskráður', async () => {
  for (const q of [{ c: 'slug-tvo' }, { felag: '2' }, { c: 'slug-eitt', felag: '2' }, { c: 'slug-tvo', felag: '1' }, { c: 'slug-oþekkt' }]) {
    const r = await kallGatt({ kaka: kaka(1), q });
    assert.equal(r.status, 409, JSON.stringify(q));
    assert.deepEqual(merki(r.texti), [], 'hvorki gögn 2 né 1 fylgja höfnuninni: ' + JSON.stringify(q));
    assert.deepEqual(Object.keys(r.json), ['error'], 'aðeins villutexti');
  }
  for (const q of [{ c: 'slug-eitt' }, { felag: '1' }, { c: 'slug-eitt', felag: '1' }]) {
    const r = await kallGatt({ kaka: kaka(1), q });
    assert.equal(r.status, 200, 'eigin gátt opnast áfram: ' + JSON.stringify(q)); assert.deepEqual(merki(r.texti), ['EITT']);
  }
  assert.equal((await kallGatt({ q: { c: 'slug-tvo', felag: '2' } })).status, 409, 'óinnskráður getur ekki valið félag');
});

test('session sem vísar á base_id 2 gefur gögn 2 — en base_id kemur aðeins úr undirrituðu tokeni', async () => {
  assert.deepEqual(merki((await kallGatt({ kaka: kaka(2) })).texti), ['TVO']);
  const fals = kaka(1).replace(/\.[^.]+$/, '.' + Buffer.from('rangt').toString('base64url'));
  assert.equal((await kallGatt({ kaka: fals })).status, 401, 'rangt undirritað token');
  const [h, b, s] = decodeURIComponent(kaka(1).split('=')[1]).split('.');
  const breytt = Buffer.from(JSON.stringify(Object.assign(JSON.parse(Buffer.from(b, 'base64url')), { base_id: 2 }))).toString('base64url');
  assert.equal((await kallGatt({ kaka: 'gatt_session=' + encodeURIComponent([h, breytt, s].join('.')) })).status, 401, 'breytt base_id með gömlu undirskriftinni');
  const utrunnid = P.signToken({ base_id: 1 }, -10);
  assert.equal((await kallGatt({ kaka: 'gatt_session=' + encodeURIComponent(utrunnid) })).status, 401, 'útrunnið token');
});

test('án innskráningar: gátt með lykilorði er læst (slug eitt sér nægir ekki); gátt án lykilorðs er opin en aðeins sinn eigin', async () => {
  assert.equal((await kallGatt({ q: { c: 'slug-eitt' } })).status, 401);
  assert.equal((await kallGatt({})).status, 401, 'hvorki slug né session');
  assert.equal((await kallGatt({ q: { c: 'slug-oþekkt' } })).status, 401);
  const opin = await kallGatt({ q: { c: 'slug-tvo' } });
  assert.equal(opin.status, 200);
  assert.deepEqual(merki(opin.texti), ['TVO'], 'opin gátt 2 sýnir ekkert frá 1');
  assert.equal(opin.json.samningar.length, 0, 'opin gátt fær enga samninga');
});

test('rekstrarfélag: höfuðfélagið sér dótturfélög og systur; dóttir og systir sjá aðeins sitt', async () => {
  assert.deepEqual(merki((await kallGatt({ kaka: kaka(3) })).texti).sort(), ['DOTTIR', 'MODIR', 'SYSTIR']);
  assert.deepEqual(merki((await kallGatt({ kaka: kaka(4) })).texti), ['DOTTIR'], 'dóttir sér ekki móður eða systur');
  assert.deepEqual(merki((await kallGatt({ kaka: kaka(5) })).texti), ['SYSTIR']);
  const utan = merki((await kallGatt({ kaka: kaka(3) })).texti);
  assert.ok(!utan.includes('EITT') && !utan.includes('TVO'), 'rekstrarfélag nær aldrei til óskyldra viðskiptavina');
});

test('afmarkað session (leigutaki með eina eign) sér ekki aðrar eignir eigin félags', async () => {
  T.fyrirtaeki.push({ id: 12, nafn: 'HUS-MERKI-EITT-B', heimilisfang: 'x', customer_base_id: 1, er_i_thjonustu: true, deleted_at: null, status: 'active', eign: null, stadur_nr: 2 });
  try {
    const r = await kallGatt({ kaka: kaka(1, { hlutverk: 'leigutaki', eignir: [12] }) });
    assert.equal(r.status, 200);
    assert.ok(!r.texti.includes('HUS-MERKI-EITT"') && !r.json.buildings.some((b) => b.nafn === 'HUS-MERKI-EITT'), 'eign 11 sést ekki');
    assert.deepEqual(r.json.invoices, [], 'leigutaki sér enga reikninga');
  } finally { T.fyrirtaeki.pop(); }
});

test('skjöl: eigin skjal opnast (undirrituð slóð), skjal annars viðskiptavinar → 403, hvort sem er innskráður eða í opnum ham', async () => {
  const eigin = await kallDoc({ kaka: kaka(1), q: { doc: '101' } });
  assert.equal(eigin.status, 302);
  assert.match(eigin.loc, /object\/sign\/leyni/);
  for (const id of ['201', '202', '301', '401', '501']) assert.equal((await kallDoc({ kaka: kaka(1), q: { doc: id } })).status, 403, 'skjal ' + id);
  // innskráður 1 undir slóð 2: hvorki skjal 2 né eigið skjal (síðan stendur á annarri gátt)
  for (const id of ['101', '201', '202']) { const d = await kallDoc({ kaka: kaka(1), q: { c: 'slug-tvo', doc: id } }); assert.equal(d.status, 403, 'röng gátt, skjal ' + id); assert.ok(!d.loc, 'engin slóð'); }
  assert.equal((await kallDoc({ kaka: kaka(1), q: { c: 'slug-eitt', doc: '101' } })).status, 302, 'eigin gátt');
  assert.equal((await kallDoc({ q: { c: 'slug-tvo', doc: '101' } })).status, 403, 'opin gátt 2 nær ekki í skjal 1');
  assert.equal((await kallDoc({ q: { c: 'slug-tvo', doc: '202' } })).status, 302, 'opin gátt 2 nær í eigin skýrslu');
  assert.equal((await kallDoc({ q: { c: 'slug-tvo', doc: '203' } })).status, 401, 'samningar aðeins innskráðum');
  assert.equal((await kallDoc({ q: { c: 'slug-eitt', doc: '101' } })).status, 401, 'læst gátt án session');
  assert.equal((await kallDoc({ kaka: kaka(4), q: { doc: '301' } })).status, 403, 'dóttir nær ekki í skjal móður');
  assert.equal((await kallDoc({ kaka: kaka(3), q: { doc: '401' } })).status, 302, 'móðir nær í skjal dóttur');
  assert.equal((await kallDoc({ kaka: kaka(3), q: { doc: '201' } })).status, 403, 'móðir nær ekki í óskylt skjal');
});

test('skrif: eign annars viðskiptavinar er hafnað (eldvarnabók) og ekkert er skrifað', async () => {
  SKRIF.length = 0;
  const b = JSON.stringify({ action: 'eldvarnabok', site_id: 21, manudur: new Date().toISOString().slice(0, 7), svor: { 1: { n: 'ja' } }, stada: 'drog' });
  const r = await GATT.handler({ httpMethod: 'POST', headers: { cookie: kaka(1) }, queryStringParameters: {}, body: b });
  assert.ok([403, 404].includes(r.statusCode), 'fékk ' + r.statusCode);
  assert.deepEqual(SKRIF.filter((x) => x.tafla === 'eldvarnabok'), [], 'ekkert skrifað á eldvarnabók annars');
});
