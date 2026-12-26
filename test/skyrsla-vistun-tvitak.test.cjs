// Vistun úttektarskýrslu snertir aldrei skjalaröð sem er merkt tvítak (24.12.2026, verk 00ac7e87, liður 3).
// Keyrsla: node --test test/skyrsla-vistun-tvitak.test.cjs. Gervigögn eingöngu, ekkert fer á netið né í grunn.
//
// Áður: 168 tók fyrstu röð sem passaði við stað + ár + uttektarskyrsla, líka is_duplicate=true. Skýrslan fór á tvítaksröðina
// og sat þar falin. 165 og 271 töldu sömu röð sönnun um skýrslu, og payday-push gat fest hana við kröfu.
// Raðirnar hér eru síaðar í alvöru (_fake-postgrest), svo prófin falla ef sían hverfur úr kóðanum.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { bua } = require('./_fake-postgrest.cjs');

const ROT = path.join(__dirname, '..');
const les = (f) => fs.readFileSync(path.join(ROT, f), 'utf8').replace(/\r\n/g, '\n');
const sneid = (s, fra, til) => { const i = s.indexOf(fra), j = s.indexOf(til, i + fra.length); assert.ok(i >= 0 && j > i, 'fann ekki ' + fra); return s.slice(i, j); };
const slett = (x) => JSON.parse(JSON.stringify(x));
const AR = new Date().getFullYear();

// supabase-js keðja → sama fyrirspurn og PostgREST fær, keyrð á gervigrunninum.
function gerviSb(grunnur, villa) {
  return { from: (tafla) => {
    const q = []; let op = 'select', gildi = null;
    const k = {
      select: () => k, eq: (d, v) => { q.push(d + '=eq.' + encodeURIComponent(v)); return k; }, or: (x) => { q.push('or=(' + x + ')'); return k; },
      order: (d, o) => { q.push('order=' + d + (o && o.ascending === false ? '.desc' : '.asc')); return k; }, limit: (n) => { q.push('limit=' + n); return k; },
      update: (g) => { op = 'update'; gildi = g; return k; }, insert: (g) => { op = 'insert'; gildi = g; return k; },
      then: (res, rej) => (async () => {
        if (op === 'select' && villa) return { data: null, error: { message: villa } };
        if (op === 'insert') { await grunnur.sbPost(tafla, slett(Object.assign({ is_duplicate: false, dup_of: null }, gildi))); return { data: null, error: null }; }
        const r = op === 'update' ? await grunnur.sbPatch(tafla + '?' + q.join('&'), slett(gildi)) : await grunnur.sbGet(tafla + '?' + q.join('&'));
        return { data: await r.json(), error: null };
      })().then(res, rej),
    };
    return k;
  } };
}
const rod = (id, o) => Object.assign({ id, fyrirtaeki_id: 7, year: AR, doc_type: 'uttektarskyrsla', is_duplicate: false, dup_of: null, storage_path: 'samningar/gomul_' + id + '.pdf',
  notes: 'gömul ' + id, doc_date: AR + '-02-01', created_at: AR + '-02-0' + (id % 9 + 1) + 'T10:00:00+00:00' }, o || {});
const TVITAK = rod(1, { is_duplicate: true, dup_of: 50 });
const gildar = (g) => g.T.customer_documents.filter((r) => r.fyrirtaeki_id === 7 && r.year === AR && !r.is_duplicate);

// Kaflinn sem skrifar skjalaröðina í 168, óbreyttur.
const KAFLI = sneid(les('js/patches/168-company-inspection-report.js'), 'let _docRowOk = true;', '// Viðbótarúttekt (488): eldri úttektarskýrsla ársins');
async function vista(grunnur, o = {}) {
  const log = [], sb = gerviSb(grunnur, o.villa);
  const win = { DB: { sb }, logProblem: (t, m) => log.push(t + ' ' + m) };
  const ctx = { window: win, DB: win.DB, co: { id: 7 }, ar: String(AR), n: 'Gervifélag', fname: 'ný skýrsla.pdf', ctx: { monthIdx: new Date().getMonth() + 1 }, _vb: o.vb || null,
    meta: { path: 'company_attachments/7/' + (o.skra || 'ny') + '.pdf' }, document: { dispatchEvent() {} }, CustomEvent: class {}, console: { warn() {} } };
  const ok = await vm.runInNewContext('(async () => {' + KAFLI + '\nreturn _docRowOk; })()', ctx);
  return { ok, log };
}

test('168: aðeins tvítak til → tvítakið ósnert og EIN ný gild röð verður til; endurvistun uppfærir hana', async () => {
  const annar = rod(50, { fyrirtaeki_id: 8 });
  const g = bua({ customer_documents: [TVITAK, annar] });
  assert.strictEqual((await vista(g)).ok, true);
  assert.deepStrictEqual(g.T.customer_documents.find((r) => r.id === 1), TVITAK, 'tvítaksröðin má ekki breytast');
  assert.deepStrictEqual(g.T.customer_documents.find((r) => r.id === 50), annar, 'röð annars staðar er ósnert');
  assert.strictEqual(gildar(g).length, 1);
  assert.strictEqual(gildar(g)[0].storage_path, 'samningar/company_attachments/7/ny.pdf');
  const id = gildar(g)[0].id;
  await vista(g, { skra: 'onnur' });
  assert.deepStrictEqual(gildar(g).map((r) => [r.id, r.storage_path]), [[id, 'samningar/company_attachments/7/onnur.pdf']], 'aldrei tvær gildar raðir sama árs');
});

test('168: tvítak fremst og gild röð → sú gilda uppfærð, engin ný', async () => {
  const g = bua({ customer_documents: [TVITAK, rod(2)] });
  assert.strictEqual((await vista(g)).ok, true);
  assert.deepStrictEqual(g.T.customer_documents.find((r) => r.id === 1), TVITAK);
  assert.strictEqual(g.T.customer_documents.length, 2);
  assert.strictEqual(gildar(g)[0].storage_path, 'samningar/company_attachments/7/ny.pdf');
});

test('168: engin röð → ný; ein gild → uppfærð (óbreytt hegðun)', async () => {
  const a = bua({ customer_documents: [] }); await vista(a); assert.strictEqual(gildar(a).length, 1);
  const b = bua({ customer_documents: [rod(3)] }); await vista(b); assert.deepStrictEqual(gildar(b).map((r) => r.id), [3]);
});

test('168: fleiri en ein gild röð fyrir → sú nýjasta uppfærð, engin bætist við', async () => {
  const g = bua({ customer_documents: [rod(2, { created_at: AR + '-01-05T10:00:00+00:00' }), rod(3, { created_at: AR + '-03-05T10:00:00+00:00' })] });
  await vista(g);
  assert.strictEqual(gildar(g).length, 2);
  assert.strictEqual(gildar(g).find((r) => r.id === 2).storage_path, 'samningar/gomul_2.pdf');
  assert.strictEqual(gildar(g).find((r) => r.id === 3).storage_path, 'samningar/company_attachments/7/ny.pdf');
});

test('168: brostinn lestur → ekkert skrifað (annars yrði til aukaröð) og vistunin segir frá', async () => {
  const g = bua({ customer_documents: [TVITAK, rod(2)] });
  const r = await vista(g, { villa: 'timeout' });
  assert.strictEqual(r.ok, false);
  assert.deepStrictEqual(g.skrif, []);
  assert.match(r.log.join(), /uttektarskyrsla_docrow_failed/);
});

test('168 viðbótarúttekt: dagsetning gildrar raðar stendur; á nýrri röð er hún sett', async () => {
  const g = bua({ customer_documents: [TVITAK, rod(2, { skyrsla_taeki_alls: 9 })] });
  await vista(g, { vb: { coId: 7 } });
  assert.strictEqual(gildar(g)[0].doc_date, AR + '-02-01'); assert.strictEqual(gildar(g)[0].skyrsla_taeki_alls, null);
  const h = bua({ customer_documents: [TVITAK] });
  await vista(h, { vb: { coId: 7 } });
  assert.strictEqual(gildar(h).length, 1);
  assert.match(String(gildar(h)[0].doc_date), /^\d{4}-\d\d-\d\d$/);
});

// ── 165 og 271: er skýrsla ársins til? ──────────────────────────────────────────────────────
function vafri(skra, sb, auka) {
  const tomt = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, appendChild() {}, style: {}, dataset: {} };
  const document = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener() {}, createElement: () => Object.assign({}, tomt), head: tomt, body: tomt, documentElement: tomt };
  const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const win = Object.assign({ document, localStorage, addEventListener() {}, DB: { sb } }, auka); win.window = win;
  const ctx = Object.assign({ console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, MutationObserver: class { observe() {} } }, win);
  vm.createContext(ctx); vm.runInContext(les('js/patches/' + skra), ctx, { filename: skra });
  return win;
}
const TILVIK = [['aðeins tvítak', [TVITAK], false], ['tvítak og gild', [TVITAK, rod(2)], true], ['engin', [], false], ['annað ár', [rod(2, { year: AR - 1 })], false]];

test('165 skyrslaArsinsTil: tvítak telst ekki skýrsla ársins; brostinn lestur er áfram óviss (null)', async () => {
  for (const [heiti, radir, svar] of TILVIK) {
    const V = vafri('165-visit-workflow.js', gerviSb(bua({ customer_documents: radir })));
    assert.strictEqual(await V.VisitWorkflowBord.skyrslaArsinsTil(7, String(AR)), svar, heiti);
  }
  const V = vafri('165-visit-workflow.js', gerviSb(bua({}), 'timeout'));
  assert.strictEqual(await V.VisitWorkflowBord.skyrslaArsinsTil(7, String(AR)), null);
});

test('271 skyrslaSonnud: tvítak er ekki sönnun um skýrslu', async () => {
  for (const [heiti, radir, svar] of TILVIK) {
    const V = vafri('271-visit-year-lock.js', gerviSb(bua({ customer_documents: radir, arsskodun_report_facts: [] })), { ReportFactsSync: { hasComplete: () => ({ report: false }) } });
    assert.strictEqual(V.VisitYearLock.skyrslaSonnud(7, AR), null);
    await new Promise((r) => setTimeout(r, 5));
    assert.strictEqual(V.VisitYearLock.skyrslaSonnud(7, AR), svar, heiti);
  }
});

// ── Vörður: hver sú leit sem velur EINA úttektarskýrsluröð verður að sía tvítök ───────────────
test('engin leit í js/ eða netlify/functions velur eina úttektarskýrsluröð án þess að sía tvítök', () => {
  const skrar = ['js', 'js/patches', 'netlify/functions'].flatMap((m) => fs.readdirSync(path.join(ROT, m)).filter((f) => /\.c?js$/.test(f)).map((f) => m + '/' + f));
  const val = [], brot = [];
  for (const f of skrar) for (const setning of les(f).split(';')) {
    const i = setning.lastIndexOf('customer_documents'); if (i < 0) continue;
    const s = setning.slice(i);
    if (s.includes('uttektarskyrsla') && /\.limit\(1\)|limit=1(?!\d)/.test(s)) { val.push(f); if (!s.includes('is_duplicate')) brot.push(f); }
  }
  assert.ok(val.length >= 4, 'leitin fann aðeins: ' + val.join(', '));
  assert.deepStrictEqual(brot, []);
});
test('tólin sem herma eftir payday-push nota sömu síu og fallið', () => {
  const SIA = 'or=(is_duplicate.is.null,is_duplicate.eq.false)';
  for (const f of ['netlify/functions/payday-push.cjs', 'tools/audit-skyrsla-solu.cjs', 'tools/endurspilun-skyrsla-solu.cjs']) {
    const l = les(f).split('\n').filter((x) => /customer_documents\?.*uttektarsk%C3%BDrsla/.test(x));
    assert.strictEqual(l.length, 1, f); assert.ok(l[0].includes(SIA), f);
  }
  assert.match(les('tools/reikningur-lokaathugun.cjs'), /const gild = skjol\.filter\(\(d\) => \/\^uttektarsk\/\.test\(String\(d\.doc_type\)\) && !d\.is_duplicate && /);
});
