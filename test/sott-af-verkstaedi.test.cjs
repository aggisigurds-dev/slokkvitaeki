'use strict';
// Verkstæði ↔ fyrirtæki: hvað gerist þegar tæki er SÓTT (269 close → 476 reglan → 224 röðin).
// Keyrsla: node --test test/sott-af-verkstaedi.test.cjs
//
// AF HVERJU (Agnar 23.12.2026): „þegar ég skrái það sótt þá dettur það úr vinnslu, þó verkið sé ekki búið að klára að senda
// reikning fyrir … þegar sótt þá er staðan ekki að uppfærast inn á fyrirtækinu, en það ætti að uppfærast í hleðslu."
// Það sem má aldrei bila:
//   1. sótt tæki heldur félaginu í vinnslu þar til árið er lokað eða reikningurinn kominn — og ekki degi lengur;
//   2. áramót hvorki fella það út né kveikja aftur á lokuðum félögum;
//   3. handvirkt slökkt (-1 / Afmerkja) er virt, en nýtt verk núllar það;
//   4. þjónustan (Hlaðið) fer á fyrirtækið sem Hleðsla, í sögu tækisins og á röðina;
//   5. „Afturkalla" tekur allt til baka.
// Öll nöfn og auðkenni hér eru tilbúin (repóið er opið).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const lesa = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', f), 'utf8');
const S476 = lesa('476-i-vinnslu-kjarni.js'), S269 = lesa('269-verkstaedi-loaned.js'), S224 = lesa('224-uttekt-taeki.js');
const AR = new Date().getFullYear();
const bid = () => new Promise((r) => setTimeout(r, 15));

// Hermdur grunnur: töflur í minni, sömu kedjur og supabase-js.
function grunnur(toflur) {
  let id = 100;
  return {
    toflur,
    from(tafla) {
      const k = { op: 'select', g: null, sia: [] };
      const radir = () => (toflur[tafla] || []).filter((r) => k.sia.every((f) => f(r)));
      const ked = {
        select() { return ked; },
        insert(g) { k.op = 'insert'; k.g = g; return ked; },
        update(g) { k.op = 'update'; k.g = g; return ked; },
        delete() { k.op = 'delete'; return ked; },
        eq(a, b) { k.sia.push((r) => String(r[a]) === String(b)); return ked; },
        is(a, b) { k.sia.push((r) => (r[a] == null ? null : r[a]) === b); return ked; },
        gte(a, b) { k.sia.push((r) => String(r[a]) >= String(b)); return ked; },
        not() { k.sia.push((r) => r.fyrirtaeki_id != null); return ked; },
        order() { return ked; }, limit() { return ked; }, range() { return ked; }, maybeSingle() { k.ein = true; return ked; },
        then(res, rej) {
          let data = null;
          if (k.op === 'insert') { data = Object.assign({ id: ++id, sott_at: new Date().toISOString(), afturkallad_at: null }, k.g); (toflur[tafla] = toflur[tafla] || []).push(data); }
          else if (k.op === 'update') radir().forEach((r) => Object.assign(r, k.g));
          else if (k.op === 'delete') { const ut = new Set(radir()); toflur[tafla] = toflur[tafla].filter((r) => !ut.has(r)); }
          else {
            data = radir().map((r) => Object.assign({}, r));
            if (tafla === 'uttaeki_sott_log') data.forEach((r) => { const u = toflur.uttaeki.find((x) => x.id === r.uttaeki_id); r.uttaeki = u ? { fyrirtaeki_id: u.fyrirtaeki_id } : null; });
          }
          return Promise.resolve({ error: null, data }).then(res, rej);
        },
      };
      return ked;
    },
  };
}

function umhverfi({ ars = {}, uttaeki = [], log = [] } = {}) {
  const sb = grunnur({ uttaeki, uttaeki_sott_log: log, taeki_saga: [] });
  const geymsla = {}, vistad = [];
  const eining = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const win = {
    DB: { sb, cache: { units: uttaeki.map((u) => Object.assign({}, u)) }, fetchAll: async (f) => { const r = await f(0, 999); if (r.error) throw r.error; return r.data; } },
    AppSettings: {
      path: (k) => (k === 'arsskodun_customers' ? ars : k === 'inspection_trips' ? {} : null),
      load: async () => {},
      save: async (p) => { vistad.push(p); Object.entries(p.arsskodun_customers || {}).forEach(([c, v]) => { ars[c] = Object.assign({}, ars[c], v); }); return true; },
    },
    ArsWorkflow: { curYear: AR },
    Companies: { list: [] }, SavedReports: { has: () => false },
    localStorage: { getItem: (k) => (k in geymsla ? geymsla[k] : null), setItem: (k, v) => { geymsla[k] = String(v); }, removeItem: (k) => { delete geymsla[k]; } },
    UnitServicePicker: {
      val: {}, getChoice(c, u) { return this.val[c + '|' + u] || 'yfirferd'; }, setChoice(c, u, v) { this.val[c + '|' + u] = v; },
    },
    Toast: { show() {} }, Confirm: { show: async () => true }, taekiUrNotkun: (s) => s === 'onytt' || s === 'urelt',
    document: { readyState: 'complete', head: eining(), body: eining(), documentElement: eining(), visibilityState: 'visible', getElementById: () => null, createElement: eining, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
    addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, MutationObserver: class { observe() {} disconnect() {} },
    console: { log() {}, warn() {}, info() {} }, clearTimeout,
    setTimeout: (f, ms) => { const t = setTimeout(f, ms); t.unref(); return t; },   // vaktirnar í 269 bíða að eilífu eftir #view-workshop
    setInterval() {}, Date, U: { fd: (d) => d },
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(S476, win); vm.runInContext(S269, win); vm.runInContext(S224, win);
  return { win, sb, ars, vistad };
}
const taeki = (id, co, auka) => Object.assign({ id, client: 'Prófhús', type: 'Léttvatn', size: '6 L', serial: 'T-' + id, status: 'loaned', custody_status: 'tilbuid', service_choice: 'hladid', fyrirtaeki_id: co, last_insp: (AR - 1) + '-12-01', next_insp: AR + '-12-01' }, auka);
const afhending = (id, uid, dags, auka) => Object.assign({ id, uttaeki_id: uid, sott_at: dags + 'T10:00:00+00:00', adur: { service_choice: 'hladid' }, eftir: { last_insp: dags }, afturkallad_at: null }, auka);
const lyklar = (iv, c) => Array.from(iv.astaedur(c), (x) => x.lykill);

test('síðasta tækið sótt → félagið er ÁFRAM í vinnslu þar til reikningurinn er kominn', async () => {
  const { win, ars } = umhverfi({ ars: { 5: { last_year_inspected: AR - 1 } }, uttaeki: [taeki(1, 5), taeki(2, 5)] });
  await win.IVinnslu.hlada(true);
  assert.deepStrictEqual(lyklar(win.IVinnslu, 5), ['verkstaedi']);
  await win.VkLoaned.sottTaeki(1); await win.VkLoaned.sottTaeki(2); await bid(); await win.IVinnslu.hlada(true);
  assert.deepStrictEqual(lyklar(win.IVinnslu, 5), ['skilad'], 'datt úr vinnslu við sótt — það er gallinn sem Agnar sá');
  assert.strictEqual(win.IVinnslu.skilad(5), 2);
  ars[5]['steps_' + AR] = { reikningur: true };
  assert.strictEqual(win.IVinnslu.er(5), false, 'reikningur kominn → á að detta út');
});

test('þjónustan fylgir tækinu: Hleðsla á fyrirtækið, „hladid" í söguna, tækið í skyndiminni prófílsins', async () => {
  const { win, sb } = umhverfi({ ars: { 5: {} }, uttaeki: [taeki(1, 5), taeki(2, 5, { service_choice: 'nytt' }), taeki(3, 5, { service_choice: 'yfirferd' })] });
  for (const id of [1, 2, 3]) await win.VkLoaned.sottTaeki(id);
  await bid();
  assert.deepStrictEqual(Object.assign({}, win.UnitServicePicker.val), { '5|1': 'hledsla', '5|2': 'nyitt' }, 'Yfirferð er sjálfgefin og þarf enga skrift');
  assert.deepStrictEqual(sb.toflur.taeki_saga.map((r) => r.uttaeki_id + ':' + r.vidburdur).sort(), ['1:hladid', '2:nytt', '3:skodad']);
  assert.strictEqual(win.DB.cache.units.find((u) => u.id === 1).status, 'active');
});

test('valið fer á fyrirtækið strax og það er merkt á verkstæðinu (reikningur kemur oft á undan afhendingu)', async () => {
  const { win } = umhverfi({ ars: { 5: {} }, uttaeki: [taeki(1, 5, { custody_status: null, service_choice: null })] });
  await win.VkLoaned.sottTaeki(999);          // hleður borðið, finnur ekkert
  await win.VkLoaned.act(1, 'hladid'); await bid();
  assert.strictEqual(win.UnitServicePicker.val['5|1'], 'hledsla');
});

test('árið lokað MEÐ reikningi → ferðin sem var rukkuð er ósnert og félagið kviknar ekki', async () => {
  const { win } = umhverfi({ ars: { 6: { last_year_inspected: AR, ['steps_' + AR]: { reikningur: true } } }, uttaeki: [taeki(1, 6)] });
  await win.VkLoaned.sottTaeki(1); await bid(); await win.IVinnslu.hlada(true);
  assert.deepStrictEqual(Object.assign({}, win.UnitServicePicker.val), {});
  assert.strictEqual(win.IVinnslu.er(6), false);
});

test('áramót: órukkuð afhending í fyrra helst inni, lokað félag í fyrra kviknar ekki aftur', async () => {
  const d = (AR - 1) + '-12-23';
  const { win } = umhverfi({
    ars: { 7: { last_year_inspected: AR - 2 }, 8: { last_year_inspected: AR - 1 }, 9: { ['steps_' + (AR - 1)]: { reikningur: true } } },
    uttaeki: [taeki(1, 7, { status: 'active' }), taeki(2, 8, { status: 'active' }), taeki(3, 9, { status: 'active' })],
    log: [afhending(1, 1, d), afhending(2, 2, d), afhending(3, 3, d)],
  });
  await win.IVinnslu.hlada(true);
  assert.deepStrictEqual([7, 8, 9].map((c) => win.IVinnslu.er(c)), [true, false, false]);
});

test('handvirkt slökkt er virt, en ný afhending núllar gamalt slökkt-merki', async () => {
  const { win, ars } = umhverfi({ ars: { 7: { field_inspected_year: -1 }, 8: { field_inspected_year: -1, sv_force_unstarted: true } },
    uttaeki: [taeki(1, 7, { status: 'active' }), taeki(2, 8)], log: [afhending(1, 1, AR + '-06-01')] });
  await win.IVinnslu.hlada(true);
  assert.strictEqual(win.IVinnslu.er(7), false);
  await win.VkLoaned.sottTaeki(2); await bid(); await win.IVinnslu.hlada(true);
  assert.strictEqual(ars[8].field_inspected_year, 0); assert.strictEqual(ars[8].sv_force_unstarted, false);
  assert.strictEqual(win.IVinnslu.er(8), true);
});

test('tekið úr vinnslu með „Já, merkja sótt" kveikir EKKI aftur á félaginu', async () => {
  const { win, vistad } = umhverfi({ ars: { 5: { field_inspected_year: -1 } }, uttaeki: [taeki(1, 5)] });
  assert.strictEqual(await win.VkLoaned.sottFyrirFelag(5), 1); await bid();
  assert.deepStrictEqual(vistad, []);
});

test('Afturkalla: tækið aftur á verkstæðið, úr sögunni og úr „sótt" — önnur saga ósnert', async () => {
  const { win, sb } = umhverfi({ ars: { 5: {} }, uttaeki: [taeki(1, 5)] });
  sb.toflur.taeki_saga.push({ id: 1, uttaeki_id: 1, vidburdur: 'hladid', ar: AR - 5, heimild: 'eldri færsla' });
  await win.VkLoaned.sottTaeki(1); await bid();
  assert.strictEqual(sb.toflur.taeki_saga.length, 2);
  // „Eldri · afhent" er lesið þegar borðið teiknast; hér er það lesið með þvingaðri teikningu á (tómu) borði
  win.document.querySelectorAll = (s) => (/bw-sh-body/.test(s) ? [{ querySelector: () => null, insertAdjacentHTML() {} }] : []);
  await win.VkLoaned.inject(); await win.VkLoaned.afturkalla(sb.toflur.uttaeki_sott_log[0].id); await bid(); await win.IVinnslu.hlada(true);
  assert.deepStrictEqual(sb.toflur.taeki_saga.map((r) => r.heimild), ['eldri færsla']);
  assert.strictEqual(sb.toflur.uttaeki[0].status, 'loaned'); assert.strictEqual(sb.toflur.uttaeki[0].service_choice, 'hladid');
  assert.deepStrictEqual(lyklar(win.IVinnslu, 5), ['verkstaedi']);
});

test('röðin á fyrirtækinu: „Tilbúið · Hlaðið" → „Skilað dd/mm · Hlaðið" með grænu, staðfestu haki', async () => {
  const { win } = umhverfi({ ars: { 5: {} }, uttaeki: [taeki(1, 5), taeki(2, 5, { status: 'active', custody_status: null, service_choice: null, last_insp: AR + '-02-01' })] });
  const rod = (id) => { const h = win.UttektTaeki.buildHtml(5, [win.DB.cache.units.find((u) => u.id === id)]); return h; };
  assert.match(rod(1), /Tilbúið · Hlaðið/);
  await win.VkLoaned.sottTaeki(1); await bid(); await win.IVinnslu.hlada(true);
  const h = rod(1);
  assert.match(h, /vt-skilad[^>]*>Skilað \d\d\/\d\d · Hlaðið</);
  assert.match(h, /ut-check on vt-stadfest/);
  assert.match(h, /class="ut-svc on"[^>]*data-v="hledsla"/);
  assert.doesNotMatch(h, /ut-svcseg vt-laest/, 'valið á að vera ólæst — tækið rukkast í ársskoðuninni');
  assert.match(rod(2), /Yfirfarið/);
  assert.doesNotMatch(rod(2), /vt-stadfest/);
});

test('villa í lestri afhendinga fellir hvorki verkstæðistöluna né fyrra svar', async () => {
  const { win, sb } = umhverfi({ ars: { 5: {}, 6: {} }, uttaeki: [taeki(1, 5), taeki(2, 6, { status: 'active' })], log: [afhending(1, 2, AR + '-06-01')] });
  await win.IVinnslu.hlada(true);
  const from = sb.from.bind(sb);
  sb.from = (t) => { if (t === 'uttaeki_sott_log') throw new Error('net'); return from(t); };
  await win.IVinnslu.hlada(true);
  assert.deepStrictEqual([win.IVinnslu.er(5), win.IVinnslu.er(6)], [true, true]);
});

// ── Ónýtt tæki, sótt af verkstæðinu → rukkað á yfirferðarverði (Agnar 23.12.2026: „Já, rukka yfirferð") ──
const S129 = lesa('129-company-total-cost.js');
// fetchUnits (129) er innri: tekin orðrétt úr skránni og keyrð með reglunni úr 476 — sama val tækja og kostnaðartaflan fær.
function kostnadarval(win) {
  const a = S129.indexOf('  let _unitIdx = null;'), b = S129.indexOf('  // 2026-07-14 (ósk Agnars): þegar úttektarskýrsla');
  assert.ok(a > 0 && b > a, 'fetchUnits fannst ekki í 129');
  return vm.runInContext('(() => {' + S129.slice(a, b) + '; return fetchUnits; })()', win);
}
const onytt = (id, co, auka) => taeki(id, co, Object.assign({ status: 'onytt', custody_status: null, service_choice: null }, auka));
const onyttLog = (id, uid, dags) => afhending(id, uid, dags, { adur: { service_choice: 'onytt' }, eftir: { status: 'onytt' } });

test('ónýtt tæki er á kostnaðinum fyrir OG eftir sótt, og valið er Ónýtt', async () => {
  const { win } = umhverfi({ ars: { 5: {} }, uttaeki: [taeki(1, 5, { service_choice: 'onytt' }), taeki(2, 5, { status: 'active', custody_status: null })] });
  win.Companies.list.push({ id: 5, nafn: 'Prófhús' });
  const val = kostnadarval(win);
  assert.deepStrictEqual(Array.from(await val('Prófhús', 5), (u) => u.id), [1, 2]);
  await win.VkLoaned.sottTaeki(1); await bid(); await win.IVinnslu.hlada(true);
  assert.strictEqual(win.DB.cache.units.find((u) => u.id === 1).status, 'onytt');
  assert.deepStrictEqual(Array.from(await val('Prófhús', 5), (u) => u.id), [1, 2], 'hvarf af kostnaðinum við sótt');
  assert.strictEqual(win.UnitServicePicker.val['5|1'], 'onytt');
  assert.match(win.UttektTaeki.buildHtml(5, win.DB.cache.units.filter((u) => u.status !== 'onytt')), /rukkað sem yfirferð: Léttvatn 6 L 1 \(/);
});

test('ónýtt án afhendingar, og úrelt tæki, rukkast aldrei', async () => {
  const { win } = umhverfi({ ars: { 5: {} }, uttaeki: [onytt(1, 5), taeki(2, 5, { status: 'urelt' }), onytt(3, 5)], log: [afhending(1, 2, AR + '-06-01'), afhending(2, 3, AR + '-06-01')] });
  await win.IVinnslu.hlada(true);
  assert.deepStrictEqual(Array.from(await kostnadarval(win)('Prófhús', 5)), []);   // #3 var sótt HLAÐIÐ og dæmt ónýtt síðar
});

test('áramót: rukkað ónýtt tæki í fyrra kemur ekki aftur á reikning, órukkað fylgir þar til reikningur er kominn', async () => {
  const d = (AR - 1) + '-12-23', fyrra = 'steps_' + (AR - 1);
  const { win, ars } = umhverfi({ ars: { 5: { [fyrra]: { reikningur: true } }, 6: {} }, uttaeki: [onytt(1, 5), onytt(2, 6)], log: [onyttLog(1, 1, d), onyttLog(2, 2, d)] });
  await win.IVinnslu.hlada(true);
  const val = kostnadarval(win);
  assert.strictEqual((await val('Prófhús', 5)).length, 0, 'tvírukkun');
  assert.strictEqual((await val('Prófhús', 6)).length, 1);
  ars[6].last_year_inspected = AR;
  assert.strictEqual((await val('Prófhús', 6)).length, 0);
});

test('talan stendur út árið eftir reikning — spjaldið sýnir sömu upphæð og reikningurinn', async () => {
  const { win } = umhverfi({ ars: { 5: { last_year_inspected: AR, ['steps_' + AR]: { reikningur: true } } }, uttaeki: [onytt(1, 5)], log: [onyttLog(1, 1, AR + '-02-01')] });
  await win.IVinnslu.hlada(true);
  assert.strictEqual((await kostnadarval(win)('Prófhús', 5)).length, 1);
  assert.strictEqual(win.IVinnslu.er(5), false);
});

test('afhendingar ekki komnar → kostnaðurinn bíður eftir þeim í stað þess að sleppa tækinu þegjandi', async () => {
  const { win } = umhverfi({ ars: { 5: {} }, uttaeki: [onytt(1, 5)], log: [onyttLog(1, 1, AR + '-06-01')] });
  assert.strictEqual((await kostnadarval(win)('Prófhús', 5)).length, 1);
});

test('Afturkalla á ónýtt tæki: aftur á verkstæðið og talið einu sinni', async () => {
  const { win, sb } = umhverfi({ ars: { 5: {} }, uttaeki: [taeki(1, 5, { service_choice: 'onytt' })] });
  await win.VkLoaned.sottTaeki(1); await bid();
  win.document.querySelectorAll = (s) => (/bw-sh-body/.test(s) ? [{ querySelector: () => null, insertAdjacentHTML() {} }] : []);
  await win.VkLoaned.inject(); await win.VkLoaned.afturkalla(sb.toflur.uttaeki_sott_log[0].id); await bid(); await win.IVinnslu.hlada(true);
  assert.strictEqual(win.DB.cache.units[0].status, 'loaned');
  assert.strictEqual((await kostnadarval(win)('Prófhús', 5)).length, 1);
});
