/* === FYRIRTÆKI · YFIRFERÐ v2 ===
 *
 * Viðskiptavina-/fyrirtækja fix-síða. Tveir flipar:
 *   • Fyrirtæki (fyrirtaeki + rekstrarfélag úr customers_base): síur Í þjónustu ·
 *     Vantar kt · Vantar heimili · Vantar netfang · Vantar samning · Ótengt grunni ·
 *     Bank-only · Flögguð · Rekstrarfélög. Athugasemd → fyrirtaeki.review_note
 *     (+ review_flag=true). Aðgerðir (afturkræfar): Flagga/Afflagga,
 *     Í/Úr þjónustu (er_i_thjonustu), Fjarlægja/Endurheimta (deleted_at).
 *   • Viðskiptavinir / einstaklingar (vidskiptavinir): Walk-in án kt →
 *     "Tengja Staðgreitt" (customer_base_id=870). "Uppfæra í þjónustu" = LIVE
 *     gegnum window.PromoteCustomer (stofnar fyrirtaeki + customers_base, afturkræft).
 *
 * SAMEINING (v2, Agnar): hak í línur (checkbox) + "Sameina valin (N)" í haus →
 *   öruggt, atómískt, afritað merge gegnum RPC `merge_customers` (dry-run
 *   forskoðun í staðfestingu, repoint solur.customer_id + grunn-tengingar,
 *   mjúk-eyðing afgangs, afrit í cowork_merge_backups). Sama-tafla per flipa.
 *
 * Notar DB.sb. Scaffolding speglar patch 166/197.
 */
(() => {
  if (window.__fyrirtaekiYfirferdInstalled) return;
  window.__fyrirtaekiYfirferdInstalled = true;

  const VIEW_ID = 'view-fyrirtaeki-yfirferd';
  const NAV_KEY = 'fyrirtaeki-yfirferd';
  const STADGREITT_BASE = 870;

  function getSB() { return (window.DB && window.DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const B = v => v === true || v === 'true';
  const nowISO = () => new Date().toISOString();
  function toast(m) { if (window.Toast && Toast.show) Toast.show(m); }

  function ensureStyle() {
    if (document.getElementById('fyr-style')) return;
    const s = document.createElement('style');
    s.id = 'fyr-style';
    s.textContent = `
      #${VIEW_ID} .fyr-wrap{max-width:1240px;margin:0 auto;padding:20px}
      #${VIEW_ID} h1{margin:0;font-size:21px;color:#0f172a;display:flex;align-items:center;gap:9px}
      #${VIEW_ID} .sub{font-size:12.5px;color:#64748b;margin:2px 0 14px}
      #${VIEW_ID} .tabs{display:flex;gap:6px;margin-bottom:14px;border-bottom:2px solid #e2e8f0}
      #${VIEW_ID} .tab{padding:9px 16px;cursor:pointer;font-weight:700;font-size:13.5px;color:#64748b;border-bottom:2px solid transparent;margin-bottom:-2px}
      #${VIEW_ID} .tab.active{color:#1d4ed8;border-bottom-color:#1d4ed8}
      #${VIEW_ID} .chips{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:12px}
      #${VIEW_ID} .chip{padding:6px 11px;border:1px solid #cbd5e1;border-radius:99px;background:#fff;cursor:pointer;font-size:12px;font-weight:600;color:#475569}
      #${VIEW_ID} .chip.sel{background:#1d4ed8;border-color:#1d4ed8;color:#fff}
      #${VIEW_ID} .chip .c-n{opacity:.75;margin-left:4px}
      #${VIEW_ID} .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
      #${VIEW_ID} .bar input[type=search]{padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px}
      #${VIEW_ID} .meta{font-size:12px;color:#94a3b8}
      #${VIEW_ID} .merge-btn{padding:7px 12px;border:1px solid #7c3aed;border-radius:8px;background:#7c3aed;color:#fff;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
      #${VIEW_ID} .merge-btn:disabled{background:#e2e8f0;border-color:#e2e8f0;color:#94a3b8;cursor:default}
      #${VIEW_ID} table{width:100%;border-collapse:collapse;font-size:12.5px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden}
      #${VIEW_ID} th{text-align:left;padding:8px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:#64748b;background:#f8fafc;border-bottom:1px solid #e2e8f0}
      #${VIEW_ID} td{padding:7px 10px;border-bottom:1px solid #f1f5f9;vertical-align:middle}
      #${VIEW_ID} tr.dim td{opacity:.5}
      #${VIEW_ID} tr.picked td{background:#f5f3ff}
      #${VIEW_ID} .miss{color:#dc2626;font-size:11px}
      #${VIEW_ID} .ok{color:#16a34a}
      #${VIEW_ID} .note-in{width:100%;min-width:90px;padding:4px 7px;border:1px solid #e2e8f0;border-radius:6px;font:inherit;font-size:12px}
      #${VIEW_ID} .note-in.has{border-color:#f59e0b;background:#fffbeb}
      #${VIEW_ID} .ab{padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer;font:inherit;font-size:11px;font-weight:600;margin-right:3px;white-space:nowrap}
      #${VIEW_ID} .ab.armed{background:#dc2626;color:#fff;border-color:#dc2626}
      #${VIEW_ID} .skel{padding:30px;text-align:center;color:#94a3b8}`;
    document.head.appendChild(s);
  }

  function injectNav() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(injectNav, 500); return; }
    if (nav.querySelector('[data-view="' + NAV_KEY + '"]')) return;
    const btns = Array.from(nav.querySelectorAll('.vnav-btn'));
    const anchor = btns.find(b => b.dataset.view === 'bokhald-yfirferd')
                || btns.find(b => /Viðskiptavinir|Vidskiptavinir|Fyrirtæki/.test(b.textContent || ''))
                || btns[0];
    if (!anchor) { setTimeout(injectNav, 500); return; }
    const btn = document.createElement('button');
    btn.className = (anchor.className || 'vnav-btn').replace(/\bactive\b/g, '').trim();
    btn.setAttribute('data-view', NAV_KEY);
    btn.innerHTML = '<span style="margin-right:6px">🏢</span>Fyrirtæki · yfirferð';
    btn.style.display = 'flex'; btn.style.alignItems = 'center';
    btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (window.App && App.switchView) App.switchView(NAV_KEY); else show(); });
    if (anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling); else nav.appendChild(btn);
  }

  // 14.10.2026 (hopp, mælt): síuflögurnar og talningin voru tóm í sniðmátinu og fylltust fyrst þegar gögnin lentu
  // (~2 s) — leitarstikan og taflan hrukku 55 px niður á tölvu og 211 px á síma (CLS 0,13). FILTERS-listinn er fastur,
  // svo flögurnar eru teiknaðar strax með „–" í stað fjöldans; renderFyr skrifar yfir eins og áður (regla 5 í CLAUDE.md).
  function ensureView() {
    if (document.getElementById(VIEW_ID)) return;
    const sample = document.getElementById('view-counter') || document.getElementById('view-sala');
    if (!sample || !sample.parentElement) return;
    ensureStyle();
    const v = document.createElement('div');
    v.id = VIEW_ID;
    v.className = sample.className.replace(/\bactive\b/g, '').trim();
    v.innerHTML = `
      <main class="main-panel"><div class="fyr-wrap">
        <h1>🏢 Fyrirtæki · yfirferð</h1>
        <div class="sub">Lagaðu viðskiptavina-grunninn — vantar kt/heimili/netfang/samning, ótengt grunni, tvíteknir. Hakaðu við tvítekna og veldu „Sameina valin". Allt afturkræft.</div>
        <div class="tabs">
          <div class="tab active" data-tab="fyr">Fyrirtæki</div>
          <div class="tab" data-tab="ars" title="Aðeins fyrirtæki sem eru á Ársskoðunar-borðinu — sömu síur og aðgerðir">🧯 Í ársskoðun</div>
          <div class="tab" data-tab="vid">Viðskiptavinir / einstaklingar</div>
        </div>
        <section data-sec="fyr">
          <div class="chips" id="fyr-chips">${FILTERS.map(f => `<div class="chip ${f.k === fFilter ? 'sel' : ''}" data-f="${f.k}">${esc(f.label)}<span class="c-n">–</span></div>`).join('')}</div>
          <div class="bar">
            <input id="fyr-q" type="search" placeholder="Leita: nafn, kt…">
            <button class="merge-btn" id="fyr-merge" disabled>🔗 Sameina valin (0)</button>
            <span class="meta" id="fyr-count">– / – fyrirtæki</span>
            <button class="merge-btn" id="fyr-reload" type="button" title="Sækir ALLT upp á nýtt af þjóninum: fyrirtækin, tækin, myndirnar, stillingarnar og póst-tengslin" style="margin-left:auto">↻ Endurhlaða allt</button>
          </div>
          <div id="fyr-app"><div class="skel">Sæki fyrirtæki…</div></div>
        </section>
        <section data-sec="vid" style="display:none">
          <div class="bar">
            <input id="vid-q" type="search" placeholder="Leita: nafn, kt…">
            <label style="font-size:12.5px;color:#475569;display:flex;align-items:center;gap:5px"><input type="checkbox" id="vid-onlywalkin"> Bara án kt (walk-in)</label>
            <button class="merge-btn" id="vid-merge" disabled>🔗 Sameina valin (0)</button>
            <span class="meta" id="vid-count"></span>
          </div>
          <div id="vid-app"><div class="skel">Sæki viðskiptavini…</div></div>
        </section>
      </div></main>`;
    sample.parentElement.appendChild(v);
    v.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));
    const rl = v.querySelector('#fyr-reload');
    if (rl) rl.addEventListener('click', async () => {
      const orig = rl.textContent; rl.disabled = true; rl.textContent = '… sæki allt';
      try {
        if (window.AppSettings && AppSettings.load) { try { await AppSettings.load(); } catch (_) {} }
        await load();
        if (_vidLoaded) { _vidLoaded = false; const a = v.querySelector('.tab.active'); if (a && a.dataset.tab === 'vid') loadVid(); }
        rl.textContent = '✓ Uppfært ' + new Date().toLocaleTimeString('is-IS', { hour: '2-digit', minute: '2-digit' });
      } catch (e) { rl.textContent = '⚠ ' + ((e && e.message) || e); }
      finally { rl.disabled = false; setTimeout(() => { rl.textContent = orig; }, 5000); }
    });
    v.querySelector('#fyr-merge').addEventListener('click', () => mergeFlow('fyrirtaeki', fSel, FROWS, () => { fSel.clear(); load(); }));
    v.querySelector('#vid-merge').addEventListener('click', () => mergeFlow('vidskiptavinir', vidSel, VROWS, () => { vidSel.clear(); loadVid(); }));
  }

  function patchSwitchView() {
    if (!window.App || window.App._fyrSwitchPatched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) {
        ensureView();
        document.querySelectorAll('[id^="view-"]').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
        const v = document.getElementById(VIEW_ID);
        if (v) { v.style.display = 'block'; v.classList.add('active'); }
        document.querySelectorAll('.vnav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === NAV_KEY));
        load();
        return;
      }
      return orig.apply(this, arguments);
    };
    window.App._fyrSwitchPatched = true;
  }

  function switchTab(which) {
    const v = document.getElementById(VIEW_ID); if (!v) return;
    v.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === which));
    // 18.09.2026 (Agnar: „auka yfirflokkur sem eru bara fyrirtæki í ársskoðun"): „ars" er SAMA
    // taflan og „fyr" (sömu síur, sameining, aðgerðir) — aðeins þrengd við Ársskoðunar-borðið.
    const sec = which === 'ars' ? 'fyr' : which;
    v.querySelectorAll('section[data-sec]').forEach(s => { s.style.display = s.dataset.sec === sec ? '' : 'none'; });
    if (which === 'fyr' || which === 'ars') { const nytt = which === 'ars' ? 'ars' : 'all'; if (nytt !== fScope) { fScope = nytt; fSel.clear(); if (FROWS.length) renderFyr(); } }
    if (which === 'vid' && !_vidLoaded) loadVid();
  }

  // ── filters (chips) ───────────────────────────────────────────────────────
  const FILTERS = [
    { k: 'all', label: 'Allt', test: () => true },
    { k: 'thjon', label: 'Í þjónustu', test: f => B(f.er_i_thjonustu) },
    { k: 'nokt', label: 'Vantar kt', test: f => !f.kennitala },
    { k: 'noaddr', label: 'Vantar heimili', test: f => !f.heimilisfang },
    { k: 'nomail', label: 'Vantar netfang', test: f => !f.netfang },
    // 18.09.2026 (Agnar): hvad vantar a PROFILINN - simi, mynd i bannernum, taekjalisti, postsaga.
    { k: 'nosimi', label: 'Vantar síma', test: f => !String(f.simi || '').trim() && !String(f.farsimi || '').trim() },
    { k: 'nomynd', label: 'Vantar mynd', test: f => !(MYND[String(f.id)] && MYND[String(f.id)].url) },
    { k: 'notaeki', label: 'Tómur tækjalisti', test: f => !(TAEKI[f.id] > 0) },
    { k: 'noteikn', label: 'Vantar teikningu', test: f => TEIKN != null && !TEIKN.has(+f.id) },
    { k: 'nosamsk', label: 'Ekki í Samskiptum', test: f => TENGD != null && !TENGD.has(+f.id) },
    { k: 'nosamn', label: 'Vantar samning', test: f => B(f.er_i_thjonustu) && !f.greidsluskilmali },
    { k: 'nobase', label: 'Ótengt grunni', test: f => f.customer_base_id == null },
    { k: 'bank', label: 'Bank-only', test: f => B(f.is_bank_only) },
    { k: 'flag', label: 'Flögguð', test: f => B(f.review_flag) },
    { k: 'rek', label: 'Rekstrarfélög', test: f => !!f._rek }
  ];
  let fFilter = 'all';
  // Yfirflokkur: 'all' = öll fyrirtæki · 'ars' = aðeins þau sem standa á Ársskoðunar-borðinu.
  // SAMA regla og inService() í 153-arsskodun.js (flaggið á röðinni, áskrift/tæki í
  // arsskodun_customers-blobbinu; brunakerfissamningur einn telst EKKI með, 24.12.2026; handvirk úrtaka úr þjónustu vinnur
  // nema fyrirtækið hafi verið virkjað aftur). Breytist reglan þar þarf hún að breytast hér.
  let fScope = 'all';
  function iArsskodun(f) {
    const P = (window.AppSettings && AppSettings.path) ? (k => AppSettings.path(k) || {}) : (() => ({}));
    const key = String(f.id), a = P('arsskodun_customers')[key];
    if (a && (a.removed_from_service_at || a.subscribed === false) && !B(f.er_i_thjonustu) && a.subscribed !== true) return false;   // sama og _afskrad í 153
    return B(f.er_i_thjonustu) || !!(a && (a.subscribed === true || (a.equipment && Object.values(a.equipment).some(v => +v > 0))));
  }
  const iScope = f => !f.deleted_at && (fScope !== 'ars' || iArsskodun(f));

  let FROWS = [], VROWS = [], BASE_REK = {}, _vidLoaded = false;
  // TAEKI = fjoldi taekja i notkun per fyrirtaeki (uttaeki a fyrirtaeki_id, allt NEMA 'urelt' - sama regla og
  // loadActiveUnitsByFid i 153). MYND = AppSettings co_bygging_mynd (367). TENGD = fyrirtaeki med tengdan post
  // (taflan samskipti_tengd, naeturafrit af syninni fyrirtaeki_samskipti sem er of thung fyrir vafra); null = nadist ekki.
  let TAEKI = {}, MYND = {}, TENGD = null, TENGD_REIKNAD = null;
  // TEIKN = fyrirtaeki med vistada teikningu a profilnum (teikning_bord, 375: mynd eda merkingar); null = nadist ekki.
  let TEIKN = null;
  const fSel = new Set(), vidSel = new Set();

  async function load() {
    const SB = getSB(); const app = document.getElementById('fyr-app');
    // 18.09.2026: bein slóð (#fyrirtaeki-yfirferd) keyrði load() áður en biðlarinn var til og
    // síðan stóð á „Engin gagnabankatenging" þar til notandinn fór annað og kom aftur. Bíðum
    // í allt að ~10 sek áður en við gefumst upp.
    if (!SB) {
      load._bid = (load._bid || 0) + 1;
      if (load._bid <= 12) { if (app) app.innerHTML = '<div class="skel">Bíð eftir gagnabanka…</div>'; setTimeout(load, 800); return; }
      if (app) app.innerHTML = '<div class="skel" style="color:#dc2626">Engin gagnabankatenging — smelltu á „↻ Endurhlaða allt".</div>'; return;
    }
    load._bid = 0;
    // customers_base = 1.043 raðir og fyrirtaeki = 1.340 → stakar .select() skiluðu
    // aðeins 1000 hvor, svo ~340 fyrirtæki vantaði alveg af yfirferðar-listanum.
    const cb = { data: await DB.fetchAll((from, to) => SB.from('customers_base').select('id,rekstrarfelag').range(from, to)) };
    BASE_REK = {};
    (cb.data || []).forEach(b => { if (b.rekstrarfelag) BASE_REK[b.id] = b.rekstrarfelag; });
    const r = { data: await DB.fetchAll((from, to) => SB.from('fyrirtaeki')
      .select('id,nafn,kennitala,simi,farsimi,netfang,heimilisfang,greidsluskilmali,status,er_i_thjonustu,deleted_at,customer_base_id,review_flag,review_note,is_bank_only')
      .order('nafn').range(from, to)) };
    if (r.error) { if (app) app.innerHTML = '<div class="skel" style="color:#dc2626">Villa: ' + esc(r.error.message) + '</div>'; return; }
    TAEKI = {}; TENGD = null; TEIKN = null;
    try {
      const cached = window.DB && DB.cache && Array.isArray(DB.cache.units) ? DB.cache.units : null;
      if (cached && cached.length) {
        cached.forEach(x => { if (x && x.fyrirtaeki_id != null && !taekiUrNotkun(x.status)) TAEKI[x.fyrirtaeki_id] = (TAEKI[x.fyrirtaeki_id] || 0) + 1; });
      } else {
        const u = await DB.fetchAll((from, to) => SB.from('uttaeki').select('id,fyrirtaeki_id').not('status','in','(urelt,onytt)').order('id').range(from, to));
        (u || []).forEach(x => { if (x.fyrirtaeki_id != null) TAEKI[x.fyrirtaeki_id] = (TAEKI[x.fyrirtaeki_id] || 0) + 1; });
      }
    } catch (_) {}
    try {
      const t = await DB.fetchAll((from, to) => SB.from('samskipti_tengd').select('fyrirtaeki_id,reiknad').order('fyrirtaeki_id').range(from, to));
      if (Array.isArray(t)) { TENGD = new Set(t.map(x => +x.fyrirtaeki_id)); TENGD_REIKNAD = t[0] ? t[0].reiknad : null; }
    } catch (_) { TENGD = null; }
    try {
      const tk = await DB.fetchAll((from, to) => SB.from('teikning_bord').select('company_id,image_url,haed1:haedir->0->>image_url,markers').order('company_id').range(from, to));
      if (Array.isArray(tk)) TEIKN = new Set(tk.filter(x => x.image_url || x.haed1 || (Array.isArray(x.markers) && x.markers.length)).map(x => +x.company_id));
    } catch (_) { TEIKN = null; }
    MYND = (window.AppSettings && AppSettings.path && AppSettings.path('co_bygging_mynd')) || {};
    FROWS = (r.data || []).map(f => ({ ...f, _rek: f.customer_base_id != null ? (BASE_REK[f.customer_base_id] || '') : '' }));
    bindFilters();
    renderFyr();
  }

  // ── generic sortable table (click any header to sort, click again = reverse) ─
  let fSort = { key: 'nafn', dir: 1 }, vidSort = { key: 'nafn', dir: 1 };
  const COLS_FYR = [
    { label: '', sortable: false },
    { key: 'nafn', label: 'Nafn', get: f => f.nafn },
    { key: 'kennitala', label: 'Kt', get: f => f.kennitala },
    { key: 'heimilisfang', label: 'Heimili', get: f => f.heimilisfang },
    { key: 'netfang', label: 'Netfang', get: f => f.netfang },
    { key: 'er_i_thjonustu', label: 'Þjón.', type: 'num', get: f => B(f.er_i_thjonustu) ? 1 : 0 },
    { key: 'customer_base_id', label: 'Grunnur', type: 'num', get: f => f.customer_base_id == null ? -1 : f.customer_base_id },
    { key: 'review_note', label: 'Athugasemd', get: f => f.review_note },
    { label: '', sortable: false }
  ];
  const COLS_VID = [
    { label: '', sortable: false },
    { key: 'nafn', label: 'Nafn', get: v => v.nafn },
    { key: 'kennitala', label: 'Kt', get: v => v.kennitala },
    { key: 'simi', label: 'Sími', get: v => v.simi },
    { key: 'customer_base_id', label: 'Grunnur', type: 'num', get: v => v.customer_base_id == null ? -1 : v.customer_base_id },
    { label: '', sortable: false }
  ];
  // 14.10.2026 (Agnar: „3 og 4" — frost við opnun): 1.234 raðir í einni töflu = 39.500 útlitshlutir, 0,7–0,95 s samfellt
  // verk við hverja opnun (stíll 211 ms + útlit 309 ms + málun ~290 ms, trace). Innri töfluhlutir taka ekki við
  // content-visibility, svo fyrstu SYNA raðirnar (eftir röðun og síu) eru teiknaðar og hnappur sýnir allar. Leit sýnir
  // alltaf allar samsvaranir; síur og talning ná áfram yfir allt mengið.
  const SYNA = 150;
  let fAllar = false;
  function buildTable(rows, cols, st, rowFn, hamark) {
    const c = cols.find(x => x.key === st.key) || cols.find(x => x.sortable !== false);
    let sorted = rows;
    if (c) sorted = rows.slice().sort((a, b) => {
      const va = c.get(a), vb = c.get(b);
      if (c.type === 'num') return ((Number(va) || 0) - (Number(vb) || 0)) * st.dir;
      return String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb), 'is', { numeric: true }) * st.dir;
    });
    const thead = '<thead><tr>' + cols.map(col => {
      const al = col.align === 'right' ? 'text-align:right;' : '';
      if (col.sortable === false) return `<th style="${al}">${esc(col.label || '')}</th>`;
      const ar = st.key === col.key ? (st.dir > 0 ? ' ▲' : ' ▼') : '';
      return `<th class="th-sort" data-key="${esc(col.key)}" style="cursor:pointer;white-space:nowrap;${al}">${esc(col.label)}<span style="color:#1d4ed8;font-size:10px">${ar}</span></th>`;
    }).join('') + '</tr></thead>';
    const synd = (hamark && sorted.length > hamark) ? sorted.slice(0, hamark) : sorted;
    const fleiri = synd.length < sorted.length
      ? '<div class="fyr-fleiri" style="padding:12px 4px 4px;display:flex;align-items:center;gap:10px;font-size:12.5px;color:#64748b">' +
        '<button type="button" class="ab fyr-allar">Sýna allar ' + sorted.length.toLocaleString('is-IS') + '</button>' +
        '<span>sýni ' + synd.length + ' fyrstu — leitin hér að ofan nær yfir allar</span></div>'
      : '';
    return '<table>' + thead + '<tbody>' + synd.map(rowFn).join('') + '</tbody></table>' + fleiri;
  }
  function bindSort(scope, st, rerender) {
    scope.querySelectorAll('.th-sort').forEach(th => th.onclick = () => {
      const k = th.dataset.key;
      if (st.key === k) st.dir = -st.dir; else { st.key = k; st.dir = 1; }
      rerender();
    });
  }
  function selCell(sel, id) { return `<td><input type="checkbox" class="msel" data-id="${id}" ${sel.has(Number(id)) ? 'checked' : ''}></td>`; }
  function updateMergeBtn(which) {
    const sel = which === 'fyr' ? fSel : vidSel;
    const btn = document.getElementById(which + '-merge');
    if (!btn) return;
    btn.textContent = '🔗 Sameina valin (' + sel.size + ')';
    btn.disabled = sel.size < 2;
  }
  function bindSel(scope, sel, which) {
    scope.querySelectorAll('.msel').forEach(cb => cb.addEventListener('change', () => {
      const id = Number(cb.dataset.id);
      if (cb.checked) sel.add(id); else sel.delete(id);
      const tr = cb.closest('tr'); if (tr) tr.classList.toggle('picked', cb.checked);
      updateMergeBtn(which);
    }));
  }

  function renderFyr() {
    const app = document.getElementById('fyr-app'); if (!app) return;
    const live = FROWS.filter(iScope);
    const chipsEl = document.getElementById('fyr-chips');
    chipsEl.innerHTML = FILTERS.map(f => {
      const n = (f.k === 'all') ? live.length : live.filter(x => f.test(x)).length;
      return `<div class="chip ${fFilter === f.k ? 'sel' : ''}" data-f="${f.k}">${esc(f.label)}<span class="c-n">${n}</span></div>`;
    }).join('');
    chipsEl.querySelectorAll('.chip').forEach(c => c.onclick = () => { fFilter = c.dataset.f; fAllar = false; renderFyr(); });
    const flt = FILTERS.find(x => x.k === fFilter) || FILTERS[0];
    const q = (document.getElementById('fyr-q')?.value || '').toLowerCase().trim();
    let rows = live.filter(f => flt.test(f) && (!q || (f.nafn || '').toLowerCase().includes(q) || (f.kennitala || '').includes(q)));
    document.getElementById('fyr-count').textContent = rows.length + ' / ' + live.length + (fScope === 'ars' ? ' fyrirtæki í ársskoðun' : ' fyrirtæki');
    if (!rows.length) { app.innerHTML = '<div class="skel">Engin fyrirtæki í þessari síu.</div>'; return; }
    app.innerHTML = buildTable(rows, COLS_FYR, fSort, rowFyr, (fAllar || q) ? 0 : SYNA);
    const allar = app.querySelector('.fyr-allar');
    if (allar) allar.onclick = () => { fAllar = true; renderFyr(); };
    bindFyrRows(app);
    bindSort(app, fSort, renderFyr);
    bindSel(app, fSel, 'fyr');
    updateMergeBtn('fyr');
  }
  function rowFyr(f) {
    const acts = `
      <button class="ab" data-act="${B(f.review_flag) ? 'unflag' : 'flag'}" data-id="${f.id}">${B(f.review_flag) ? 'Afflagga' : '⚑ Flagga'}</button>
      <button class="ab" data-act="${B(f.er_i_thjonustu) ? 'outsvc' : 'insvc'}" data-id="${f.id}">${B(f.er_i_thjonustu) ? 'Úr þjónustu' : 'Í þjónustu'}</button>
      <button class="ab" data-act="del" data-id="${f.id}">Fjarlægja</button>`;
    return `<tr class="${fSel.has(Number(f.id)) ? 'picked' : ''}">
      ${selCell(fSel, f.id)}
      <td style="font-weight:600;color:#0f172a"><a class="fyr-prof" href="#company/${f.id}" title="Opna fyrirtækjaprófílinn (Ctrl+smellur opnar í nýjum flipa)" onclick="event.stopPropagation()" style="color:inherit;text-decoration:none;border-bottom:1px dotted #94a3b8">${esc(f.nafn || '(nafnlaust)')}</a>${B(f.review_flag) ? ' ⚑' : ''}${f._rek ? ' <span style="font-size:10px;color:#7c3aed">· ' + esc(f._rek) + '</span>' : ''}</td>
      <td>${f.kennitala ? esc(f.kennitala) : '<span class="miss">vantar</span>'}</td>
      <td>${f.heimilisfang ? esc(f.heimilisfang) : '<span class="miss">vantar</span>'}</td>
      <td>${f.netfang ? esc(f.netfang) : '<span class="miss">vantar</span>'}</td>
      <td>${B(f.er_i_thjonustu) ? '<span class="ok">✓</span>' : '—'}</td>
      <td>${f.customer_base_id != null ? '#' + f.customer_base_id : '<span class="miss">ótengt</span>'}</td>
      <td><input class="note-in${f.review_note ? ' has' : ''}" data-id="${f.id}" value="${esc(f.review_note || '')}" placeholder="skrifa…"></td>
      <td style="white-space:nowrap">${acts}</td>
    </tr>`;
  }

  // ── viðskiptavinir tab ────────────────────────────────────────────────────
  async function loadVid() {
    const SB = getSB(); const app = document.getElementById('vid-app'); if (!SB) return;
    _vidLoaded = true;
    const r = await SB.from('vidskiptavinir').select('id,nafn,kennitala,simi,netfang,heimilisfang,customer_base_id,deleted_at').order('nafn');
    if (r.error) { if (app) app.innerHTML = '<div class="skel" style="color:#dc2626">Villa: ' + esc(r.error.message) + '</div>'; return; }
    VROWS = (r.data || []).filter(v => !v.deleted_at);
    bindVidFilters();
    renderVid();
  }
  function renderVid() {
    const app = document.getElementById('vid-app'); if (!app) return;
    const q = (document.getElementById('vid-q')?.value || '').toLowerCase().trim();
    const onlyWalkin = document.getElementById('vid-onlywalkin')?.checked;
    let rows = VROWS.filter(v => (!onlyWalkin || !v.kennitala) && (!q || (v.nafn || '').toLowerCase().includes(q) || (v.kennitala || '').includes(q)));
    document.getElementById('vid-count').textContent = rows.length + ' / ' + VROWS.length + ' viðskiptavinir';
    if (!rows.length) { app.innerHTML = '<div class="skel">Engir viðskiptavinir í þessari síu.</div>'; return; }
    app.innerHTML = buildTable(rows, COLS_VID, vidSort, rowVid);
    bindVidRows(app);
    bindSort(app, vidSort, renderVid);
    bindSel(app, vidSel, 'vid');
    updateMergeBtn('vid');
  }
  function rowVid(v) {
    const linkStad = v.customer_base_id === STADGREITT_BASE
      ? '<span class="ok" style="font-size:11px">✓ Staðgreitt</span>'
      : (!v.kennitala ? `<button class="ab" data-act="stad" data-id="${v.id}">Tengja Staðgreitt</button>` : '');
    const upgrade = v.kennitala ? `<button class="ab" data-act="upgrade" data-id="${v.id}" title="Stofna sem fyrirtæki í þjónustu (afturkræft)">⬆ Uppfæra í þjónustu</button>` : '';
    return `<tr class="${vidSel.has(Number(v.id)) ? 'picked' : ''}">
      ${selCell(vidSel, v.id)}
      <td style="font-weight:600;color:#0f172a">${esc(v.nafn || '(nafnlaust)')}</td>
      <td>${v.kennitala ? esc(v.kennitala) : '<span class="miss">vantar (walk-in)</span>'}</td>
      <td style="color:#64748b">${esc(v.simi || '—')}</td>
      <td>${v.customer_base_id != null ? '#' + v.customer_base_id : '—'}</td>
      <td style="white-space:nowrap">${linkStad} ${upgrade}</td>
    </tr>`;
  }

  // ── row actions ───────────────────────────────────────────────────────────
  function armBtn(btn, go) {
    if (btn.dataset.armed !== '1') {
      document.querySelectorAll('#' + VIEW_ID + ' .ab.armed').forEach(x => { x.classList.remove('armed'); x.dataset.armed = '0'; x.textContent = x.dataset.lbl || x.textContent; });
      btn.dataset.armed = '1'; btn.classList.add('armed'); btn.dataset.lbl = btn.textContent; btn.textContent = 'Staðfesta?';
      setTimeout(() => { if (btn.dataset.armed === '1') { btn.dataset.armed = '0'; btn.classList.remove('armed'); btn.textContent = btn.dataset.lbl; } }, 4000);
      return;
    }
    go();
  }
  function bindFyrRows(scope) {
    scope.querySelectorAll('.ab[data-act]').forEach(b => b.onclick = () => armBtn(b, () => fyrAct(b.dataset.act, Number(b.dataset.id))));
    // 09.09.2026 (ósk Agnars: „enginn texti má nokkurntíma tínast").
    // Áður var AÐEINS `change`. `change` kviknar við blur — en EKKI þegar
    // reiturinn er fjarlægður úr DOM-inu með fókus á sér (endurteikning
    // töflunnar, sýnaskipti, flipi lokaður). Þá fór athugasemdin aldrei neitt.
    // Nú: debounce við innslátt (textinn er á þjóninum innan 600 ms), blur-skol
    // og `dataset.saved`-far svo sama gildi sé ekki skrifað tvisvar.
    scope.querySelectorAll('.note-in').forEach(inp => {
      inp.dataset.saved = inp.value;
      const vista = () => {
        clearTimeout(inp._t); inp._t = null;
        if (inp.dataset.saved === inp.value) return;      // óbreytt → sleppa
        fyrNote(Number(inp.dataset.id), inp.value, inp);
      };
      inp.addEventListener('input', () => { inp.style.outline = ''; clearTimeout(inp._t); inp._t = setTimeout(vista, 600); });
      inp.addEventListener('change', vista);
      inp.addEventListener('blur', vista);
    });
  }
  async function fyrAct(act, id) {
    const SB = getSB(); if (!SB) return;
    const f = FROWS.find(x => Number(x.id) === id); if (!f) return;
    let patch;
    if (act === 'flag') patch = { review_flag: true };
    else if (act === 'unflag') patch = { review_flag: false };
    else if (act === 'insvc') patch = { er_i_thjonustu: true };
    else if (act === 'outsvc') patch = { er_i_thjonustu: false };
    else if (act === 'del') patch = { deleted_at: nowISO(), status: 'óvirkur' };
    const r = await SB.from('fyrirtaeki').update(patch).eq('id', id);
    if (r.error) { toast('Villa: ' + r.error.message); return; }
    Object.assign(f, patch);
    toast({ flag: 'Flaggað', unflag: 'Afflaggað', insvc: 'Sett í þjónustu', outsvc: 'Tekið úr þjónustu', del: 'Fjarlægt (afturkræft)' }[act] + ' ✓');
    renderFyr();
  }
  async function fyrNote(id, text, inp) {
    const SB = getSB();
    if (!SB) { if (inp) { inp.style.outline = '2px solid #dc2626'; inp.title = 'Engin gagnagrunnstenging — textinn er enn hér.'; } toast('Villa: engin gagnagrunnstenging'); return; }
    const patch = { review_note: text };
    if (String(text).trim()) patch.review_flag = true;
    const r = await SB.from('fyrirtaeki').update(patch).eq('id', id);
    if (r.error) {
      // Sýnileg villa OG textinn skilinn eftir í reitnum — aldrei þögult fall.
      if (inp) { inp.style.outline = '2px solid #dc2626'; inp.title = 'Athugasemdin vistaðist EKKI — textinn er enn hér, reyndu aftur.'; }
      try { if (window.logProblem) window.logProblem('yfirferd_review_note_failed', 'co ' + id + ' — ' + r.error.message); } catch (_) {}
      toast('Villa: ' + r.error.message); return;
    }
    const f = FROWS.find(x => Number(x.id) === id); if (f) { f.review_note = text; if (String(text).trim()) f.review_flag = true; }
    if (inp) { inp.dataset.saved = text; inp.style.outline = ''; inp.title = ''; inp.classList.toggle('has', !!String(text).trim()); }
    toast('Athugasemd vistuð ✓');
  }
  function bindVidRows(scope) {
    scope.querySelectorAll('.ab[data-act]').forEach(b => b.onclick = () => {
      const id = Number(b.dataset.id), act = b.dataset.act;
      if (act === 'stad') armBtn(b, () => vidLinkStad(id));
      else if (act === 'upgrade') vidUpgrade(id);
    });
  }
  async function vidLinkStad(id) {
    const SB = getSB(); if (!SB) return;
    const r = await SB.from('vidskiptavinir').update({ customer_base_id: STADGREITT_BASE }).eq('id', id);
    if (r.error) { toast('Villa: ' + r.error.message); return; }
    const v = VROWS.find(x => Number(x.id) === id); if (v) v.customer_base_id = STADGREITT_BASE;
    toast('Tengt við Staðgreitt (870) ✓'); renderVid();
  }
  function vidUpgrade(id) {
    const v = VROWS.find(x => Number(x.id) === id); if (!v) return;
    if (!window.PromoteCustomer || !PromoteCustomer.run) { toast('Promote-eining ekki tiltæk'); return; }
    PromoteCustomer.run(
      { kennitala: v.kennitala, nafn: v.nafn, simi: v.simi, netfang: v.netfang, heimilisfang: v.heimilisfang, vidsk_id: v.id },
      { onDone: () => loadVid() }
    );
  }

  // ── MERGE (checkbox-select + header button → atomic backed-up RPC) ──────────
  async function mergeFlow(table, sel, rows, reload) {
    const SB = getSB(); if (!SB) return;
    const ids = [...sel];
    if (ids.length < 2) { toast('Veldu a.m.k. 2 línur til að sameina'); return; }
    const byId = id => rows.find(r => Number(r.id) === Number(id));
    // survivor = best record: has base + kt, then has base, then lowest id
    const score = r => (r && r.customer_base_id != null ? 2 : 0) + (r && r.kennitala ? 1 : 0);
    const survivor = ids.slice().sort((a, b) => (score(byId(b)) - score(byId(a))) || (Number(a) - Number(b)))[0];
    const dead = ids.filter(i => Number(i) !== Number(survivor)).map(Number);
    const dry = await SB.rpc('merge_customers', { p_table: table, p_survivor: Number(survivor), p_dead: dead, p_dry: true });
    if (dry.error) { toast('Villa (forskoðun): ' + dry.error.message); return; }
    const s = byId(survivor) || {};
    const deadNames = dead.map(i => (byId(i) || {}).nafn || ('#' + i)).join(', ');
    const d = dry.data || {};
    const msg = 'SAMEINA ' + ids.length + ' línur:\n\n'
      + 'HALDA: ' + (s.nafn || ('#' + survivor)) + '  (#' + survivor + ')\n'
      + 'Sameina inn (verða falin, afturkræft): ' + deadNames + '\n\n'
      + 'Færir ' + (d.solur_customer_id_repoint || 0) + ' sölur á þann sem heldur og sameinar grunn-tengingar.\n'
      + 'Afrit vistað í cowork_merge_backups.\n\nStaðfesta sameiningu?';
    const mergeOk = (window.Confirm && Confirm.show) ? await Confirm.show(msg) : window.confirm(msg);
    if (!mergeOk) return;
    const r = await SB.rpc('merge_customers', { p_table: table, p_survivor: Number(survivor), p_dead: dead, p_dry: false });
    if (r.error) { toast('Villa við sameiningu: ' + r.error.message); return; }
    toast('✓ Sameinað → ' + (s.nafn || ('#' + survivor)));
    reload();
  }

  // ── filter wiring ─────────────────────────────────────────────────────────
  let _fb = false, _vb = false;
  function bindFilters() { if (_fb) return; _fb = true; document.getElementById('fyr-q')?.addEventListener('input', renderFyr); }
  function bindVidFilters() { if (_vb) return; _vb = true; document.getElementById('vid-q')?.addEventListener('input', renderVid); document.getElementById('vid-onlywalkin')?.addEventListener('change', renderVid); }

  function show() { ensureView(); if (window.App && App.switchView) App.switchView(NAV_KEY); else load(); }

  injectNav(); setTimeout(injectNav, 1000);
  ensureView();
  patchSwitchView();
  window.FyrirtaekiYfirferd = { show, load };
  console.log('[patch-198] Fyrirtæki · yfirferð v2 installed (fix + live upgrade + checkbox merge)');
})();
/* === END FYRIRTÆKI · YFIRFERÐ === */
