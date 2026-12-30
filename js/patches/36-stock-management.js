/* === STOCK MANAGEMENT / BIRGÐIR v1 === */
/* Simple parts and consumables inventory for the workshop.
 *
 * New nav view: "📦 Birgðir" — injected after Geymsla.
 * SQL (add to MIGRATION.sql):
 *   CREATE TABLE IF NOT EXISTS birgdir (
 *     id          BIGSERIAL PRIMARY KEY,
 *     nafn        TEXT NOT NULL,
 *     flokkur     TEXT DEFAULT 'almennt',
 *     eining      TEXT DEFAULT 'stk',
 *     magn        NUMERIC DEFAULT 0,
 *     lagmark     NUMERIC DEFAULT 5,
 *     verd_an_vsk NUMERIC DEFAULT 0,
 *     birgi       TEXT,
 *     notes       TEXT,
 *     created_at  TIMESTAMPTZ DEFAULT NOW()
 *   );
 *
 * Features:
 *   - List all parts with stock levels, colour-coded by low/OK
 *   - "Nota" (use) button — deducts stock, logs to birgdir_notkun
 *   - "Bæta við" (add) — increments stock (restock)
 *   - Add / edit / delete parts
 *   - Low-stock alert badge on nav button
 *   - CSV export
 */
(() => {
  if (window.__stockMgmtInstalled) return;
  window.__stockMgmtInstalled = true;

  function getSB() { return window.DB && window.DB.sb; }
  function esc(s) { return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function fmtKr(n) { if (!n&&n!==0) return '—'; var s=Math.round(n).toString(),r=[];while(s.length>3){r.unshift(s.slice(-3));s=s.slice(0,-3);}r.unshift(s);return r.join('.')+' kr'; }

  // 17.11.2026 (verk 87c972cf): Brunastál C bannar emoji — táknin eru inline SVG (currentColor, stroke).
  const IKONAR = {
    eldur: '<path d="M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 0-8z"/>',
    bjalla: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    lykill: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    pera: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    stjarna: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
    nidur: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/>',
    tengill: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    penni: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
    rusl: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    kassi: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    tafla: '<path d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v14"/>',
    spjold: '<path d="M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z"/>',
    stadfest: '<path d="M5 12l5 5L20 7"/>',
    giskad: '<path d="M12 3L2 20h20L12 3z"/><path d="M12 9.5v4.5M12 17h.01"/>'
  };
  const ik = (n, st, fyllt) => `<svg class="stk-ik" viewBox="0 0 24 24" width="${st || 14}" height="${st || 14}" fill="${fyllt ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${IKONAR[n] || ''}</svg>`;

  const NYJAR = 'Nýjar vörur';   // 12.10.2026: hugmyndir að vörum sem við erum að pæla í að selja — raðir í `birgdir` með þessum flokki
  const CATEGORIES = ['almennt','þrýstimælir','þrýstihnöttur','kragi','duft','gas','froða','vatn','skrúfur','slöngur','annað', NYJAR];
  // Hamirnir efst (Agnar 12.10.2026: „flest sem er í birgðum eru söluvörur fyrir slökkvitæki. nokkur efst eru fyrir
  // brunakerfi. en fínt að geta síðan skipt í fleiri hama… Slökkvitækjabirgðir, brunakerfis, Verkstæði, Nýjar vörur").
  const HAMIR = [
    ['slokkvitaeki', 'Slökkvitæki', 'Söluvörur úr Vörum og þjónustu — birgðastaðan er sú sama og þar og á Sölu.', 'eldur'],
    ['brunakerfi',   'Brunakerfi',  'Brunakerfisbúnaður — seldur gegnum Brunakerfis skoðun, ekki á Sölu.', 'bjalla'],
    ['verkstaedi',   'Verkstæði',   'Efni og varahlutir verkstæðisins sem eru ekki seldir sem vörur.', 'lykill'],
    ['nyjar',        'Nýjar vörur', 'Vörur sem við erum að pæla í að fara að selja — nafn, tengill birgja, verð og minnispunktar. Stjarnan = panta prufu.', 'pera']
  ];
  // Fimmti glugginn „★ Þarf að panta" (Agnar 12.10): allt stjörnumerkt úr öllum hömum á einum stað.
  const PANTA_HAM = 'panta';
  // Sjötti glugginn „Innflutningur" (Agnar 16.11.2026: „nýjan flipa þarna um innfluttning og útreikninginn á öllu
  // innfluttu sem við síðan uppfærum við núverandi birgðir"). Efnið teiknar 507-innflutningur.js í #innf-rot.
  const INNFL_HAM = 'innflutningur';
  // Sjöundi glugginn „Samkeppnisaðilar – Vörur" (Agnar 16.11.2026): verð samkeppnisaðila, ódýrara innkaup, birgjar og okkar innkaupaverð.
  // Efnið teiknar 510-samkeppnisvorur.js í #samk-rot (aðeins lestur).
  const SAMK_HAM = 'samkeppni';
  // Áttundi glugginn „Pantanir" (16.12.2026, verk 8eeff6ce): innkaupapantanir. 575-innkaupapantanir.js teiknar í #pant-rot.
  const PANT_HAM = 'pantanir';
  const hamHeiti = i => (HAMIR.find(h => passarHam(i, h[0])) || HAMIR[0])[1];
  const passarHam = (i, h) => h === PANTA_HAM ? erPanta(i)
    : h === 'brunakerfi' ? i.flokkur === 'Brunakerfi'
    : h === 'verkstaedi' ? i.uppruni === 'birgdir' && i.flokkur !== NYJAR
    : h === 'nyjar' ? i.uppruni === 'birgdir' && i.flokkur === NYJAR
    : i.uppruni === 'vorur' && i.flokkur !== 'Brunakerfi';

  // ── View div + nav ────────────────────────────────────────────────────────
  if (!document.getElementById('view-birgdir')) {
    const div = document.createElement('div');
    div.id = 'view-birgdir';
    div.className = 'view';
    div.innerHTML = '<main class="main-panel" id="birgdir-main" style="height:100%;overflow-y:auto;padding:24px"><div class="loading-state">Hleður birgðir…</div></main>';
    const geymsla = document.getElementById('view-geymsla');
    geymsla ? geymsla.after(div) : document.body.appendChild(div);
  }

  function injectNav() {
    const nav = document.querySelector('.view-nav');
    if (!nav || nav.querySelector('[data-view="birgdir"]')) return;
    const btn = document.createElement('button');
    btn.className = 'vnav-btn';
    btn.dataset.view = 'birgdir';
    btn.onclick = () => App.switchView('birgdir');
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><line x1="9" y1="22" x2="9" y2="12"/><line x1="15" y1="22" x2="15" y2="12"/>
      </svg>
      <span>Birgðir</span>
      <span id="stock-low-badge" style="display:none;background:#dc2626;color:#fff;border-radius:8px;font-size:10px;font-weight:700;padding:0 4px;min-width:15px;height:15px;line-height:15px;text-align:center"></span>`;
    // Insert before Geymsla button if present
    const geymBtn = nav.querySelector('[data-view="geymsla"]');
    geymBtn ? geymBtn.after(btn) : nav.appendChild(btn);
  }
  injectNav();

  // ── CSS ───────────────────────────────────────────────────────────────────
  if (!document.getElementById('stock-style')) {
    const s = document.createElement('style');
    s.id = 'stock-style';
    s.textContent = `
      .stock-low  { color: #dc2626; font-weight: 700; }
      .stock-ok   { color: #16a34a; font-weight: 600; }
      .stock-zero { color: #dc2626; font-weight: 700; background: #fee2e2; padding: 1px 6px; border-radius: 4px; }
      .stk-hamar { display:inline-flex; gap:4px; background:var(--bg2); border:1px solid var(--brd); border-radius:10px; padding:3px; flex-wrap:wrap }
      /* 18.11.2026 — böndin fyrir ofan töfluna. Lýsingin og rauntalningin deila einni línu; talningin
         er samanbrotin því hún er dagsett nóta, ekki fyrirsögn. Leit, stöður og flokkar standa saman
         í einni síuröð í stað tveggja banda. */
      .stk-undir { display:flex; align-items:baseline; gap:4px 16px; flex-wrap:wrap; margin:-4px 0 10px; font-size:13px; color:var(--ink3) }
      .stk-undir .stk-lysing { flex:1 1 320px; min-width:0 }
      .stk-tal { flex:0 0 auto; font-size:12px; max-width:100% }
      .stk-tal > summary { cursor:pointer; list-style:none; display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border:1px solid var(--brd); border-radius:999px; background:var(--bg2,#f7f7f8); color:var(--ink2); font-weight:600; white-space:nowrap }
      .stk-tal > summary::-webkit-details-marker { display:none }
      .stk-tal > summary::after { content:"▾"; font-size:10px; opacity:.7 }
      .stk-tal[open] > summary::after { content:"▴" }
      .stk-tal > summary:hover { background:var(--bg1) }
      .stk-tal-efni { margin:6px 0 0; padding:8px 10px; background:var(--bg2,#f7f7f8); border-radius:6px; line-height:1.6 }
      .stk-siur { display:flex; gap:8px 10px; flex-wrap:wrap; align-items:center; margin-bottom:12px }
      .stk-siur > .stk-stodur, .stk-siur > .stk-flokkar { display:flex; gap:6px; flex-wrap:wrap }
      .stk-ham { border:0; background:transparent; font:inherit; font-size:12.5px; font-weight:700; color:var(--ink2); padding:6px 12px; border-radius:8px; cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:6px }
      .stk-ham:hover { background:var(--bg1) }
      .stk-ham.on { background:#0f172a; color:#fff; box-shadow:0 1px 2px rgba(0,0,0,.25) }
      .stk-ham-n { opacity:.6; font-weight:600 }
      .stk-ham-p { background:#fef3c7; color:#92400e; border-radius:99px; padding:0 6px; font-size:10.5px; font-weight:700 }
      .stk-ham.on .stk-ham-p { background:#f59e0b; color:#1f1300 }
      .stk-hamar-panta { background:#fef3c7; border-color:#fcd34d }
      .stk-ham-panta { color:#92400e }
      .stk-ham-panta.on { background:#d97706; color:#fff }
    `;
    document.head.appendChild(s);
  }

  // ── Modal HTML (injected once) ────────────────────────────────────────────
  if (!document.getElementById('modal-birgdir-edit')) {
    const m = document.createElement('div');
    m.id = 'modal-birgdir-edit';
    m.className = 'modal modal-sm';
    m.innerHTML = `
      <div class="modal-hd">
        <h2 id="birgdir-modal-title">Ný vara</h2>
        <button class="modal-x" onclick="Modal.close('modal-birgdir-edit')">✕</button>
      </div>
      <div class="modal-bd">
        <input type="hidden" id="be-id">
        <div class="fg"><label class="fl">Nafn *</label><input class="fi" id="be-nafn" placeholder="O-hringur 25mm"></div>
        <div class="fg" style="margin-top:10px"><label class="fl">Hamur</label>
          <select class="fi" id="be-hamur" onchange="Stock._hamurIGlugga()">${HAMIR.map(h=>`<option value="${h[0]}">${h[1]}</option>`).join('')}</select>
          <div id="be-hamur-skyring" style="font-size:11px;color:var(--ink3);margin-top:4px"></div>
        </div>
        <div class="frow2" style="margin-top:10px">
          <div class="fg"><label class="fl">Flokkur</label>
            <select class="fi" id="be-flokkur">${CATEGORIES.map(c=>`<option value="${c}">${c}</option>`).join('')}</select>
          </div>
          <div class="fg"><label class="fl">Eining</label><input class="fi" id="be-eining" placeholder="stk" style="max-width:80px"></div>
        </div>
        <div class="frow2" style="margin-top:10px">
          <div class="fg"><label class="fl">Magn í birgðum</label><input class="fi" id="be-magn" type="number" min="0" step="1" placeholder="0"></div>
          <div class="fg"><label class="fl">Lágmark (viðvörun)</label><input class="fi" id="be-lagmark" type="number" min="0" step="1" placeholder="5"></div>
        </div>
        <div class="frow2" style="margin-top:10px">
          <div class="fg"><label class="fl">Kostnaðarverð (kr, án VSK)</label><input class="fi" id="be-verd" type="number" min="0" step="1" placeholder="0"></div>
          <div class="fg"><label class="fl">Birgir</label><input class="fi" id="be-birgi" placeholder="Valfrjálst"></div>
        </div>
        <div class="fg" style="margin-top:10px"><label class="fl">Tengill hjá birgja (slóð)</label><input class="fi" id="be-slod" type="url" placeholder="https://…"></div>
        <div class="fg" style="margin-top:10px"><label class="fl">Athugasemdir</label><textarea class="fi" id="be-notes" rows="2" style="resize:vertical"></textarea></div>
      </div>
      <div class="modal-ft">
        <button class="btn btn-outline" onclick="Modal.close('modal-birgdir-edit')">Hætta við</button>
        <button class="btn btn-primary" onclick="Stock.saveItem()">Vista</button>
      </div>`;
    document.body.appendChild(m);
  }

  if (!document.getElementById('modal-birgdir-nota')) {
    const m = document.createElement('div');
    m.id = 'modal-birgdir-nota';
    m.className = 'modal modal-sm';
    m.innerHTML = `
      <div class="modal-hd">
        <h2 id="nota-title">Nota / Bæta við</h2>
        <button class="modal-x" onclick="Modal.close('modal-birgdir-nota')">✕</button>
      </div>
      <div class="modal-bd">
        <input type="hidden" id="nota-id">
        <div id="nota-current" style="background:var(--bg2);border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:13px"></div>
        <div class="frow2">
          <div class="fg"><label class="fl">Magn (– til að draga frá, + til að bæta við)</label>
            <input class="fi" id="nota-magn" type="number" step="1" placeholder="-1">
          </div>
        </div>
        <div class="frow2" style="margin-top:10px">
          <div class="fg"><label class="fl">…eða talið magn (setur nákvæma tölu)</label>
            <input class="fi" id="nota-talid" type="number" min="0" step="1" placeholder="t.d. 2">
          </div>
        </div>
        <div class="fg" style="margin-top:10px"><label class="fl">Ástæða / verk</label><input class="fi" id="nota-reason" placeholder="Valfrjálst"></div>
      </div>
      <div class="modal-ft">
        <button class="btn btn-outline" onclick="Modal.close('modal-birgdir-nota')">Hætta við</button>
        <button class="btn btn-primary" onclick="Stock.confirmNota()">Vista</button>
      </div>`;
    document.body.appendChild(m);
  }

  // ── State ─────────────────────────────────────────────────────────────────
  let _items = [];
  let _filter = '';
  // Flokkur, stöðusía og hamur eru viðmótsval — 15.10.2026 (regla Agnars: engin stilling má gilda bara í einu
  // tæki) búa þau í Vidmot (472) undir 'birgdir.sia' = { f, s, h }, eitt gildi fyrir allar vélar. Gamli lykillinn
  // 'birgdir_sia' er aðeins einskiptis upphafsgildi (flytja). Þessi skrá hleðst á undan 472, svo lesið er latt
  // við hverja teikningu; skrifað aðeins við smell á flís/ham.
  const VM_SIA = 'birgdir.sia';
  let _catFilter = '', _stada = '', _hamur = 'slokkvitaeki', _bidDB = 0;
  // Giskuð kaupverð (13.12.2026, Agnar #92: "hvað eru mörg gisk í vinnslu. Vinnum það síðan niður") —
  // sían er tækjabundin (einfalt sjónrænt val, ekki gagnastaða), þarf því ekki Vidmot-samstillingu.
  let _giskFilter = false;
  // Smellur á lykiltölureit (573) síar listann; tímabundin sýn eins og leitin, ekki vistuð stilling.
  let _lykil = '', _seltVantar = false;
  let _siaLesin = '';
  const lesaSiu = () => {
    try {
      if (!window.Vidmot) return;
      Vidmot.flytja(VM_SIA, 'birgdir_sia', v => (v && typeof v === 'object') ? v : undefined);
      const v = Vidmot.lesa(VM_SIA, null);
      const m = JSON.stringify(v || null);
      if (m === _siaLesin) return;   // ekkert nýtt — hreyfum ekki við vali sem er þegar á skjánum
      _siaLesin = m;
      if (!v || typeof v !== 'object') return;
      _catFilter = v.f || ''; _stada = v.s || '';
      if (HAMIR.some(h => h[0] === v.h) || v.h === PANTA_HAM || v.h === INNFL_HAM || v.h === SAMK_HAM || v.h === PANT_HAM) _hamur = v.h;
    } catch (_) {}
  };
  const geymaSiu = () => { try { if (!window.Vidmot) return; const v = { f: _catFilter, s: _stada, h: _hamur }; _siaLesin = JSON.stringify(v); Vidmot.setja(VM_SIA, v); } catch (_) {} };
  // Myndir söluvara (vorur.mynd — oft data-URL, ~34 KB) sóttar EFTIR að listinn birtist og fylltar í þær myndir
  // sem eru á skjánum, svo listinn bíði ekki eftir 2–3 MB. Sölu-skyndiminnið (POS) er notað ef það er til.
  const _myndir = {};
  let _myndirSottar = false;

  // ── Load ──────────────────────────────────────────────────────────────────
  async function load() {
    const SB = getSB();
    const el = document.getElementById('birgdir-main');
    if (!el) return;
    // 12.10.2026: F5 beint á #birgdir sýndi „Gagngrunnur ekki tengdur" — view-shown kom á undan DB.sb. Bíða stutt og reyna aftur.
    if (!SB) {
      _bidDB = (_bidDB || 0) + 1;
      if (_bidDB <= 25) { el.innerHTML = '<div class="loading-state">Tengist gagnagrunni…</div>'; setTimeout(load, 300); return; }
      el.innerHTML = '<div class="empty-state"><div class="es-icon">' + ik('kassi', 34) + '</div><div class="es-title">Gagngrunnur ekki tengdur</div><button class="btn btn-primary btn-sm" onclick="Stock.load()" style="margin-top:10px">Reyna aftur</button></div>'; _bidDB = 0; return;
    }
    _bidDB = 0;
    // Í Innflutningi heldur flipinn sínu (507 uppfærir sig sjálfur eftir færslu) — enginn hleðsluskjár yfir hann.
    if (!(_hamur === INNFL_HAM && el.querySelector(':scope > #innf-rot')) && !(_hamur === SAMK_HAM && el.querySelector(':scope > #samk-rot'))
      && !(_hamur === PANT_HAM && el.querySelector(':scope > #pant-rot'))) el.innerHTML = '<div class="loading-state">Hleður birgðir…</div>';
    const { data, error } = await SB.from('birgdir').select('*').order('nafn');
    if (error && error.code === '42P01') {
      el.innerHTML = `<div style="padding:32px;max-width:560px">
        <div style="font-size:16px;font-weight:700;margin-bottom:10px">Birgðir — uppsetning vantar</div>
        <p style="font-size:13px;color:var(--ink3)">Búðu til töfluna í Supabase SQL Editor:</p>
        <pre style="background:var(--bg2);border-radius:8px;padding:14px;font-size:11px;overflow-x:auto">CREATE TABLE IF NOT EXISTS birgdir (
  id BIGSERIAL PRIMARY KEY, nafn TEXT NOT NULL,
  flokkur TEXT DEFAULT 'almennt', eining TEXT DEFAULT 'stk',
  magn NUMERIC DEFAULT 0, lagmark NUMERIC DEFAULT 5,
  verd_an_vsk NUMERIC DEFAULT 0, birgi TEXT, notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);</pre>
        <button class="btn btn-primary btn-sm" onclick="Stock.load()" style="margin-top:12px">Reyna aftur</button>
      </div>`;
      return;
    }
    // 05.10.2026 (Agnar: „uppfæra birgðastöðu frá öllum söluvörum … auk Kostnaðar-vara undir lið sem heitir
    // Brunakerfi … tengja við Vörur og þjónusta svo þeir lesa birgðastöðuna þaðan og séu syncuð"): birgðastaða
    // söluvara býr á EINUM stað, `vorur.birgdir` — sami reitur og Vörur og þjónusta, Sala og brunaholf Vörubirgðir
    // lesa. Hér birtist hún ásamt gömlu `birgdir`-töflunni (verkstæðisefni sem er ekki selt). Brunakerfisbúnaður er í
    // vorur með flokkur 'Brunakerfi' og virkt=false: hann er seldur gegnum útreikning Brunakerfis skoðunar, ekki á Sölu.
    const fraBirgdum = (data || []).map(i => Object.assign({}, i, { k: 'b:' + i.id, uppruni: 'birgdir' }));
    let vorur = [];
    // Selt hverrar vöru frá upphafi (maí 2026) og síðustu 30 daga — v_vorur_selt (sql/vorur_selt_og_birgdahreyfing.sql):
    // POS-línur eftir product_id, úttektarlínur eftir „Nýtt · <vara>", aðeins lokaðar sölur, nettó eftir kredit.
    // Sami gagnagrunnsregla dregur seldar vörur frá birgðum við hverja sölu (trg_solur_birgdahreyfing).
    const selt = {};
    _seltVantar = true;
    try {
      const rs = await SB.from('v_vorur_selt').select('vara_id,selt,selt_30d,sidast_selt');
      if (!rs.error) { _seltVantar = false; (rs.data || []).forEach(x => { selt[x.vara_id] = x; }); }
    } catch (_) {}
    try {
      const r = await SB.from('vorur').select('id,nafn,flokkur,birgdir,kostnadarverd,kostnadarverd_heimild,kostnadarverd_aaetlun,listaverd,verd_an_vsk,vsk_prosenta,birgi,lysing,virkt').order('nafn');
      if (!r.error) vorur = (r.data || [])
        .filter(v => (v.virkt || v.flokkur === BRUNAKERFI) && ENGAR_BIRGDIR.indexOf(v.flokkur || '') < 0)
        .map(v => ({ k: 'v:' + v.id, uppruni: 'vorur', id: v.id, nafn: v.nafn, flokkur: v.flokkur || 'Annað',
          magn: v.birgdir == null ? null : Number(v.birgdir), lagmark: null, eining: 'stk',
          verd_an_vsk: v.kostnadarverd, kvHeimild: v.kostnadarverd_heimild || null, kvAaetlun: v.kostnadarverd_aaetlun || null, birgi: v.birgi, notes: v.lysing, sala: !!v.virkt,
          sv: v.verd_an_vsk == null ? null : Number(v.verd_an_vsk), vsk: v.vsk_prosenta == null ? 24 : Number(v.vsk_prosenta),
          lv: v.listaverd == null ? null : Number(v.listaverd),
          selt: selt[v.id] ? Number(selt[v.id].selt) || 0 : 0, selt30: selt[v.id] ? Number(selt[v.id].selt_30d) || 0 : 0,
          sidast: selt[v.id] ? selt[v.id].sidast_selt : null }));
    } catch (_) {}
    _items = vorur.concat(fraBirgdum).sort((a, b) =>
      ((a.flokkur === BRUNAKERFI ? 0 : 1) - (b.flokkur === BRUNAKERFI ? 0 : 1)) ||
      String(a.flokkur || '').localeCompare(String(b.flokkur || ''), 'is') || String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is'));
    render();
    updateBadge();
  }
  const BRUNAKERFI = 'Brunakerfi';
  // Þjónusta, vinna og leiga eru ekki hlutir á lager.
  const ENGAR_BIRGDIR = ['Þjónusta', 'Vinna og akstur', 'Leiga'];
  // 16.12.2026 (d2c4430b): magn við eða undir lágmarki → ★ kviknar sjálft. „Nýjar vörur" eru hugmyndir, ekki lager.
  const erLagt = i => i.flokkur !== NYJAR && i.lagmark != null && i.magn != null && i.magn <= i.lagmark;
  const finna = k => _items.find(i => i.k === String(k));

  // ── 12.10.2026 (Agnar: „bæta við stjörnu sem lætur þetta birtast efst fyrir vörur sem við þurfum að panta" og „vill
  // geta sett inn linka líka"): ★ pöntunarmerki og 🔗 slóð birgja á hverja vöru — hvort sem hún býr í `vorur` eða
  // `birgdir`. Geymt í app_settings.birgdir_meta[k] = { panta, slod } svo það sé samstillt milli véla (sama leið og 418/419).
  const PANTA = 'Þarf að panta';
  const _metaLocal = {};
  const metaAll = () => { try { return (window.AppSettings && AppSettings.path && AppSettings.path('birgdir_meta')) || {}; } catch (_) { return {}; } };
  const talningaMeta = () => { try { return (window.AppSettings && AppSettings.path && AppSettings.path('birgdir_talning')) || null; } catch (_) { return null; } };
  const meta = k => Object.assign({}, metaAll()[k] || {}, _metaLocal[k] || {});
  const erPanta = i => !!meta(i.k).panta || erLagt(i);
  // Söluvörur bera lágmarkið úr stillingunum (vorur hefur engan dálk); verkstæðisefni sinn eigin reit.
  const setjaLagmork = () => _items.forEach(i => { if (i.uppruni !== 'vorur') return; const v = meta(i.k).lagmark; i.lagmark = v == null || v === '' || !isFinite(Number(v)) ? null : Number(v); });
  // Kemur lágmarkið (eða ★) frá annarri vél eða eftir að listinn birtist, teiknast hann aftur — aðeins þá.
  let _metaTeiknad = '';
  if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(() => {
    const v = document.getElementById('view-birgdir');
    if (v && v.classList.contains('active') && _items.length && JSON.stringify(metaAll()) !== _metaTeiknad) { render(); updateBadge(); }
  });
  const erGiskad = i => i.uppruni === 'vorur' && i.verd_an_vsk != null && !!i.kvAaetlun;
  async function vistaMeta(k, patch) {
    _metaLocal[k] = Object.assign({}, _metaLocal[k] || {}, patch);
    let ok = false;
    try { ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ birgdir_meta: { [k]: patch } })); } catch (_) {}
    if (!ok) Toast.show('⚠ Vistaðist ekki á þjóni — reyndu aftur');
    return ok;
  }
  async function togglePanta(k) {
    const n = !meta(k).panta;
    _metaLocal[k] = Object.assign({}, _metaLocal[k] || {}, { panta: n });
    render();
    if (await vistaMeta(k, { panta: n })) Toast.show(n ? 'Sett efst — þarf að panta' : 'Tekið af pöntunarlista');
    render();
  }
  async function setjaSlod(k) {
    const nu = meta(k).slod || '';
    const s = prompt('Slóð á vöruna hjá birgja (tómt = fjarlægja):', nu);
    if (s == null) return;
    const v = s.trim();
    if (v && !/^https?:\/\//i.test(v)) { Toast.show('Slóðin þarf að byrja á http:// eða https://'); return; }
    if (await vistaMeta(k, { slod: v })) Toast.show(v ? 'Tengill vistaður' : 'Tengill fjarlægður');
    render();
  }
  const hostur = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return 'tengill'; } };
  const slodHtml = (u, txt) => `<a href="${esc(u)}" target="_blank" rel="noopener" title="${esc(u)}" onclick="event.stopPropagation()" style="color:var(--blu);text-decoration:none;white-space:nowrap">↗ ${esc(txt || hostur(u))}</a>`;
  // Löng slóð í lýsingu (t.d. elko-tengill með utm-hala) þandi nafndálkinn svo magn, verð og takkar hurfu út til hægri —
  // slóðin verður stuttur tengill á hýsilinn og textinn brotnar.
  function linkify(t) {
    return esc(t).replace(/https?:\/\/[^\s<]+/g, m => { const h = m.replace(/&amp;/g, '&').replace(/[.,;:)]+$/, ''); return slodHtml(h); });
  }

  function updateBadge() {
    const badge = document.getElementById('stock-low-badge');
    if (!badge) return;
    setjaLagmork();
    const low = _items.filter(erLagt).length;
    badge.textContent = low;
    badge.style.display = low ? 'inline-block' : 'none';
  }

  // ── Render ────────────────────────────────────────────────────────────────
  // 05.10.2026 (Agnar: „raðað eftir categories og filtera til að finna þá, og kannski litla mynd tengingu í Vörur
  // og þjónustu"): flokkaflísar með fjölda, stöðusía (ótalið / á lager / ekkert), listinn í flokkahópum (Brunakerfi
  // fyrst) og smámynd + nafn sem opna vöruna í Vörum og þjónustu.
  const STODUR = [['', 'Allt'], ['otalid', 'Ótalið'], ['lager', 'Á lager'], ['ekkert', 'Ekkert á lager']];
  const passarStodu = i => !_stada ? true : _stada === 'otalid' ? i.magn == null : _stada === 'lager' ? i.magn != null && i.magn > 0 : i.magn != null && i.magn <= 0;
  const flokkRod = (a, b) => ((a === BRUNAKERFI ? 0 : 1) - (b === BRUNAKERFI ? 0 : 1)) || String(a).localeCompare(String(b), 'is');

  function render() {
    const el = document.getElementById('birgdir-main');
    if (!el) return;
    lesaSiu();   // val frá annarri vél tekur gildi við næstu teikningu (Vidmot)
    setjaLagmork();
    _metaTeiknad = JSON.stringify(metaAll());
    const q = (_filter || '').trim().toLowerCase();
    const passarLeit = i => !q || (i.nafn||'').toLowerCase().includes(q) || (i.flokkur||'').toLowerCase().includes(q) || (i.birgi||'').toLowerCase().includes(q) || (i.notes||'').toLowerCase().includes(q);
    // Leitin leitar í ÖLLUM hömum (Agnar 12.10: „hafðu leitina að hún leiti í öllum hömum") — hamurinn ræður aðeins þegar ekkert er slegið inn.
    const L = window.BirgdaLykiltolur, nu = Date.now();
    const lykil = L && !q ? _lykil : '';
    const iHam = q ? _items : lykil ? _items.filter(i => L.passar(i, lykil, nu)) : _items.filter(i => passarHam(i, _hamur));
    const leitad = iHam.filter(passarLeit);
    let items = leitad.filter(passarStodu);
    if (_catFilter) items = items.filter(i => (i.flokkur || 'almennt') === _catFilter);
    if (_giskFilter) items = items.filter(erGiskad);

    const lowCount = iHam.filter(erLagt).length;
    const nPanta = _items.filter(erPanta).length;
    const iPanta = _hamur === PANTA_HAM;
    const hamLysing = iPanta ? 'Allt sem er stjörnumerkt, úr öllum hömum. Stjarnan á línunni tekur af listanum.' : (HAMIR.find(h => h[0] === _hamur) || HAMIR[0])[2];

    // Flísar: fjöldi miðað við leit + stöðusíu, svo þær segja hvar það sem leitað er að býr.
    const fjoldi = {};
    leitad.filter(passarStodu).forEach(i => { const f = i.flokkur || 'almennt'; fjoldi[f] = (fjoldi[f] || 0) + 1; });
    const cats = [...new Set(iHam.map(i => i.flokkur || 'almennt'))].sort(flokkRod);
    const flis = (lbl, val, n, virk, fall) => `<button type="button" class="btn btn-sm ${virk ? 'btn-primary' : 'btn-outline'}" onclick="window.Stock.${fall}(${JSON.stringify(val).replace(/"/g, '&quot;')})" style="white-space:nowrap">${esc(lbl)}${n == null ? '' : ` <span style="opacity:.65;font-weight:600">${n}</span>`}</button>`;
    // Hamarnir: fjöldi í hverjum + fjöldi stjörnumerktra (þarf að panta) í hverjum.
    // Með leit sýna flipateljararnir fjölda LEITARNIÐURSTAÐNA í hverjum ham og enginn flipi er „á" (leitað er alls staðar).
    const hamFlis = ([v, l, , ic]) => { const iV = _items.filter(i => passarHam(i, v) && passarLeit(i)); const n = iV.length; const p = iV.filter(erPanta).length;
      return `<button type="button" class="stk-ham${_hamur === v && !q ? ' on' : ''}" onclick="window.Stock._setHam('${v}')" title="${q ? n + ' niðurstöður hér' : ''}">${ic ? ik(ic, 14) : ''}${esc(l)} <span class="stk-ham-n">${n}</span>${p ? `<span class="stk-ham-p" title="${p} þarf að panta">${ik('stjarna', 10, true)} ${p}</span>` : ''}</button>`; };
    const nyr = _hamur === 'nyjar' ? '+ Ný hugmynd' : _hamur === 'verkstaedi' ? '+ Ný vara' : '+ Ný söluvara';
    const nPantaLeit = q ? _items.filter(i => erPanta(i) && passarLeit(i)).length : nPanta;
    const pantaFlis = `<button type="button" class="stk-ham stk-ham-panta${iPanta && !q ? ' on' : ''}" onclick="window.Stock._setHam('${PANTA_HAM}')" title="Allt stjörnumerkt úr öllum hömum">${ik('stjarna', 13, true)}Þarf að panta <span class="stk-ham-n">${nPantaLeit}</span></button>`;
    // Giskuð kaupverð (13.12.2026, Agnar #92) — hversu mörg kaupverð eru okkar eigin ágiskun (flokks-
    // meðalverð, ekki raunreikningur) svo það sjáist hvað er í vinnslu við að staðfesta. Ekki hamur
    // (guessed vörur geta verið í hvaða ham sem er) — einföld síðuvíð sía.
    const nGisk = _items.filter(erGiskad).length;
    const giskFlis = nGisk ? `<button type="button" class="stk-ham${_giskFilter ? ' on' : ''}" onclick="window.Stock._setGisk(${!_giskFilter})" title="Kaupverð sem ER OKKAR ágiskun (flokksmeðalverð) — smelltu til að sía og vinna niður">${ik('giskad', 13)}Giskuð kaupverð <span class="stk-ham-n">${nGisk}</span></button>` : '';

    // Innflutningur (507): flipinn á sinn eigin hnút, #innf-rot. Hér er aðeins hausinn teiknaður; hnúturinn lifir
    // endurteikningar 36 (leit, Stock.load eftir færslu) svo reitir, fókus og skrun innflutningsins haldast.
    const iInnfl = _hamur === INNFL_HAM && !q;
    const nInnfl = window.Innflutningur && Innflutningur.fjoldi ? Innflutningur.fjoldi() : null;
    const innflFlis = `<button type="button" class="stk-ham${iInnfl ? ' on' : ''}" onclick="window.Stock._setHam('${INNFL_HAM}')" title="Innfluttar sendingar: kostnaðarverð með flutningi og gjöldum">Innflutningur <span class="stk-ham-n" id="innf-ham-n">${nInnfl == null ? '' : nInnfl}</span></button>`;
    // Samkeppnisaðilar – Vörur (510): eigin hnútur, #samk-rot, sama mynstur og Innflutningur.
    const iSamk = _hamur === SAMK_HAM && !q;
    const nSamk = window.Samkeppni && Samkeppni.fjoldi ? Samkeppni.fjoldi() : null;
    const iPant = _hamur === PANT_HAM && !q;
    const nPant = window.Pantanir ? Pantanir.fjoldi() : null;
    const pontFlis = window.Pantanir ? `<button type="button" class="stk-ham${iPant ? ' on' : ''}" onclick="window.Stock._setHam('${PANT_HAM}')" title="Innkaupapantanir: panta, móttaka og á lager">Pantanir <span class="stk-ham-n" id="pant-ham-n">${nPant == null ? '' : nPant}</span></button>` : '';
    const samkFlis = `<button type="button" class="stk-ham${iSamk ? ' on' : ''}" onclick="window.Stock._setHam('${SAMK_HAM}')" title="Verð samkeppnisaðila, ódýrara innkaup, birgjar og verðin sem við höfum borgað">Samkeppnisaðilar – Vörur <span class="stk-ham-n" id="samk-ham-n">${nSamk == null ? '' : nSamk}</span></button>`;
    // 24.12.2026: á síma falla aukaflipar og aukatakkar undir „Fleira" (587) svo fyrsta varan sjáist á fyrsta skjá; hún stóð
    // 1.397 px neðar en efsta brún. Flipi eða sía sem er virk felst aldrei. Ástandið hangir á #birgdir-main, sem lifir teikningar.
    const SF = window.SimiFleira;
    if (SF) { el.dataset.flRot = 'birgdir'; el.dataset.fl = SF.opid('birgdir') ? '1' : '0'; stilarC(); }
    const fal = virk => virk ? '' : ' fl-falid';
    const toppur = takkar => `<div class="stk-topp" style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:10px">
      <div class="stk-topp-v" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
        <div style="font-size:19px;font-weight:600">Birgðir</div>
        <div class="stk-hamar stk-hamar--adal">${HAMIR.map(hamFlis).join('')}</div>
        <div class="stk-hamar stk-hamar-panta">${pantaFlis}</div>
        ${SF ? SF.takki('birgdir') : ''}
        ${pontFlis ? `<div class="stk-hamar${fal(iPant)}">${pontFlis}</div>` : ''}
        <div class="stk-hamar${fal(_giskFilter)}">${giskFlis}</div>
        <div class="stk-hamar${fal(iInnfl)}">${innflFlis}</div>
        <div class="stk-hamar${fal(iSamk)}">${samkFlis}</div>
      </div>
      ${takkar}
    </div>`;
    const leitarreitur = `<input id="stk-leit" type="text" placeholder="Leita að vöru, flokki, birgja eða í athugasemdum…" value="${esc(_filter)}" oninput="window.Stock._setFilter(this.value)"
        style="flex:1;min-width:200px;padding:8px 12px;border:1px solid var(--brd);border-radius:8px;font-size:13px;background:var(--bg1);color:var(--ink1)">`;
    if (iInnfl) {
      const haus = toppur('') + `<div style="font-size:13px;color:var(--ink3);margin:-4px 0 12px">Innfluttar sendingar: kostnaðarverð á stykki með flutningi og gjöldum, fært á vörurnar í Birgðum.</div>
    <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;align-items:center">${leitarreitur}</div>`;
      const hausEl = el.querySelector(':scope > .stk-innf-haus');
      const rotEl = el.querySelector(':scope > #innf-rot');
      if (hausEl && rotEl) {
        const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(hausEl) : null;
        hausEl.innerHTML = haus;
        if (aftur) aftur();
      } else {
        el.innerHTML = `<div class="stk-innf-haus">${haus}</div><div id="innf-rot" style="min-height:480px"></div>`;
        const rot = el.querySelector('#innf-rot');
        if (window.Innflutningur) Innflutningur.teikna(rot);
        else rot.innerHTML = '<div class="loading-state">Hleður innflutning…</div>';
      }
      return;
    }

    if (iPant) {
      stilarC();
      const haus = toppur('') + `<div style="font-size:13px;color:var(--ink3);margin:-4px 0 12px">Pantanir til birgja: drög úr „Þarf að panta", þú sendir sjálfur, móttaka setur magnið og kaupverðið á lager.</div>`;
      const hausEl = el.querySelector(':scope > .stk-pant-haus');
      const rotEl = el.querySelector(':scope > #pant-rot');
      if (hausEl && rotEl) { hausEl.innerHTML = haus; }
      else {
        el.innerHTML = `<div class="stk-pant-haus">${haus}</div><div id="pant-rot" style="min-height:480px"></div>`;
        if (window.Pantanir) Pantanir.teikna(el.querySelector('#pant-rot'));
      }
      return;
    }

    if (iSamk) {
      const haus = toppur('') + `<div style="font-size:13px;color:var(--ink3);margin:-4px 0 12px">Hvað samkeppnisaðilar selja á, hvar við getum keypt ódýrara eða ef við verðum tómir, og verðin sem við höfum borgað birgjum.</div>`;
      const hausEl = el.querySelector(':scope > .stk-samk-haus');
      const rotEl = el.querySelector(':scope > #samk-rot');
      if (hausEl && rotEl) {
        hausEl.innerHTML = haus;
      } else {
        el.innerHTML = `<div class="stk-samk-haus">${haus}</div><div id="samk-rot" style="min-height:480px"></div>`;
        const rot = el.querySelector('#samk-rot');
        if (window.Samkeppni) Samkeppni.teikna(rot);
        else rot.innerHTML = '<div class="loading-state">Hleður samkeppnisgögn…</div>';
      }
      return;
    }

    stilarC();
    const syn = synin();
    let html = toppur(`<div class="stk-topp-t" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <div class="stk-rofi" role="group" aria-label="Sýn listans">
          <button type="button" aria-pressed="${syn === 'tafla'}" onclick="window.Stock._setSyn('tafla')" title="Tafla — allir dálkar, verð breytt beint">${ik('tafla', 14)}Tafla</button>
          <button type="button" aria-pressed="${syn === 'spjold'}" onclick="window.Stock._setSyn('spjold')" title="Spjöld — ein vara á spjaldi, hentar síma">${ik('spjold', 14)}Spjöld</button>
        </div>
        <button class="btn btn-outline btn-sm fl-falid" onclick="Stock.exportCsv()">${ik('nidur', 14)} CSV</button>
        ${window.LagmarkTillaga && _hamur !== 'nyjar' && _hamur !== 'verkstaedi' ? `<button class="btn btn-outline btn-sm fl-falid" onclick="Stock._lagmarkTillaga()" title="Tillaga að lágmarki út frá sölu síðustu 30 og 90 daga">${ik('stjarna', 14)} Lágmörk</button>` : ''}
        ${window.Vorutalning && _hamur !== 'nyjar' && _hamur !== 'verkstaedi' ? `<button class="btn btn-outline btn-sm stk-talning" onclick="Vorutalning.opna()" title="Telja lagerinn — líka á síma">${ik('stadfest', 14)} Talning</button>` : ''}
        ${iPanta ? '' : `<button class="btn btn-primary btn-sm stk-ny" onclick="Stock.openNew()">${esc(nyr)}</button>`}
      </div>`) + `
    <div class="stk-undir${q ? '' : ' fl-falid'}"><div class="stk-lysing">${q ? `Leitað í öllum hömum &middot; ${leitad.length} niðurstöður` : esc(hamLysing) + ' &middot; ' + iHam.length + ' hlutir'}${lowCount > 0 ? ` &middot; <span style="color:#b42318;font-weight:600">${lowCount} undir lágmarki</span>` : ''}${nPanta ? ` &middot; <span style="color:#8a5a00;font-weight:600">${ik('stjarna', 11, true)} ${nPanta} þarf að panta</span>` : ''}</div>
    ${!q && _hamur === 'slokkvitaeki' ? (() => { const t = talningaMeta(); if (!t) return ''; const ld = t.linur || []; return `<details class="stk-tal"><summary>Rauntalning ${esc(t.dags)}${ld.length ? ' &middot; ' + ld.length + (ld.length === 1 ? ' vara' : ' vörur') : ''}</summary><div class="stk-tal-efni">${ld.map(l => `<span style="white-space:nowrap">${esc(l.nafn)} ${l.eldri ? l.eldri + ' eldri + ' + l.nyrri + ' nýrri' : l.nyrri + ' nýrri'} = ${l.samtals}</span>`).join(' &middot; ')}</div></details>`; })() : ''}</div>
    ${L && !q && _hamur !== 'nyjar' && _hamur !== 'verkstaedi' ? L.html(L.reikna(_items, nu), lykil, _seltVantar) : ''}
    <div class="stk-siur">
      ${leitarreitur}
      <div class="stk-stodur">${STODUR.map(([v, l]) => flis(l, v, null, _stada === v, '_setStada')).join('')}</div>
      ${cats.length > 1 ? `<div class="stk-flokkar">${flis('Allir flokkar', '', leitad.filter(passarStodu).length, !_catFilter, '_setCat')}${cats.map(c => flis(c, c, fjoldi[c] || 0, _catFilter === c, '_setCat')).join('')}</div>` : ''}
    </div>`;

    // „Bundið fé": einn listi raðaður eftir virði; annars hópað eins og áður.
    const hopar = () => lykil === 'bundid'
      ? [['Ekkert selst í ' + L.DAGAR + ' daga — mest virði efst', items.slice().sort((a, b) => L.virdi(b) - L.virdi(a))]]
      : hopadir(items, iPanta);

    if (!items.length) {
      const tomt = iPanta ? 'Ekkert stjörnumerkt — stjarnan á línu setur vöru hingað' : _hamur === 'nyjar' ? 'Engar hugmyndir skráðar enn' : _hamur === 'verkstaedi' ? 'Ekkert skráð á verkstæðinu' : 'Engar birgðir skráðar';
      html += '<div class="empty-state"><div class="es-icon">' + ik('kassi', 34) + '</div><div class="es-title">' + (q || _catFilter || _stada ? 'Ekkert fannst' : tomt) + '</div><div class="es-sub">' + (q || _catFilter || _stada ? 'Breyttu leitinni eða síunni' : 'Smelltu á „' + esc(nyr) + '" til að bæta við') + '</div></div>';
    } else if (syn === 'spjold') {
      // 17.11.2026 (verk a65d87c2): spjaldasýn — sami hópurinn og taflan, ein vara á spjaldi.
      html += '<div class="stk-plata">';
      hopar().forEach(([f, rodir]) => {
        html += `<div class="stk-hopband${f === PANTA ? ' stk-hopband--panta' : ''}">${esc(f)} <span>· ${rodir.length}</span></div><div class="stk-spjold">${rodir.map(spjald).join('')}</div>`;
      });
      html += '</div>';
    } else {
      toflustilar();   // fastur haus + fastur nafnadalkur (12.10.2026)
      html += `<div class="stk-plata"><div class="tcard"><table class="dtbl"><thead><tr>
        <th style="width:46px"></th><th>Nafn</th><th>Magn</th><th title="Selt frá upphafi kerfisins (maí 2026), nettó eftir kreditreikninga">Selt</th><th>Lágmark</th><th>Eining</th><th title="Það sem greitt var, eftir afslátt, án VSK — Enter eða smella út vistar">Kaupverð <span class="stk-nw">(án VSK)</span></th><th title="Listaverð birgjans án VSK (fyrir afslátt) — Enter eða smella út vistar">Listaverð <span class="stk-nw">(án VSK)</span></th><th title="Söluverð með VSK — sama verð og í Vörum og þjónustu og á Sölu. Enter eða smella út vistar.">Söluverð <span class="stk-nw">(m/VSK)</span></th><th title="(söluverð án VSK − kaupverð) / kaupverð">Álagning</th><th class="stk-birgir">Birgir</th><th style="position:sticky;right:0;background:inherit"></th>
      </tr></thead><tbody>`;
      hopar().forEach(([f, rodir]) => {
        html += `<tr class="stk-hopur${f === PANTA ? ' stk-hopur--panta' : ''}"><td colspan="12">${esc(f)} <span class="stk-hopur-n">· ${rodir.length}</span>${f === BRUNAKERFI ? '<span class="stk-hopur-sk">selt gegnum Brunakerfis skoðun, ekki á Sölu</span>' : ''}${f === PANTA ? '<span class="stk-hopur-sk">stjarnan á línunni tekur af listanum</span>' : ''}</td></tr>`;
        rodir.forEach(i => { html += rod(i); });
      });
      html += '</tbody></table></div></div>';
    }
    // Stöðugt viðmót (388): leitarreiturinn heldur fókus og bendli, og skrunið helst, þegar listinn er endurteiknaður.
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(el) : null;
    el.innerHTML = html;
    if (aftur) aftur();
    // Síuraðirnar skruna til hliðar á síma: valda flagan á að sjást.
    el.querySelectorAll('.stk-stodur,.stk-flokkar').forEach(r => { const a = r.querySelector('.btn-primary'); if (a && r.scrollWidth > r.clientWidth + 1 && (a.offsetLeft < r.scrollLeft || a.offsetLeft + a.offsetWidth > r.scrollLeft + r.clientWidth)) r.scrollLeft = Math.max(0, a.offsetLeft - 44); });
    tengjaVerd(el);
    fyllaMyndir();
  }

  // Sama hópun í töflu og spjöldum: stjörnumerkt EFST, óháð flokki; í „Þarf að panta"-glugganum eftir ham.
  function hopadir(items, iPanta) {
    const hopar = {};
    items.forEach(i => { const f = iPanta ? hamHeiti(i) : erPanta(i) ? PANTA : (i.flokkur || 'almennt'); (hopar[f] = hopar[f] || []).push(i); });
    return Object.keys(hopar).sort((a, b) => (a === PANTA ? -1 : b === PANTA ? 1 : flokkRod(a, b))).map(f => [f, hopar[f]]);
  }

  const stjarnaSkyring = i => {
    if (meta(i.k).panta) return 'Taka af pöntunarlista';
    if (erLagt(i)) return 'Á listanum af því magnið er við eða undir lágmarki (' + i.lagmark + ') — smellur festir það líka handvirkt';
    return 'Þarf að panta — setja efst';
  };

  // Sýnin (17.11.2026, verk a65d87c2): Tafla eða Spjöld. Vistuð á þjóninum per tækjaflokk (Vidmot) — sama á öllum
  // símum og sama á öllum tölvum. Sjálfgefið: spjöld á síma, tafla á tölvu.
  const SYN_V = 'birgdir.syn';
  function synin() {
    let sjalfg = 'tafla';
    try { if (window.Vidmot && Vidmot.taeki && Vidmot.taeki() === 'simi') sjalfg = 'spjold'; } catch (_) {}
    let v = sjalfg;
    try { if (window.Vidmot && Vidmot.lesaTaeki) v = Vidmot.lesaTaeki(SYN_V, sjalfg); } catch (_) {}
    return v === 'spjold' ? 'spjold' : 'tafla';
  }
  function setjaSyn(v) {
    v = v === 'spjold' ? 'spjold' : 'tafla';
    try { if (window.Vidmot && Vidmot.setjaTaeki) Vidmot.setjaTaeki(SYN_V, v); } catch (_) {}
    render();
  }

  // Spjald: nafn + mynd, magn stórt, kaup / sala / álagning í einni línu, ± Nota og stjarnan sem 44 px takkar.
  function spjald(i) {
    const otalid = i.magn == null;
    const lagt = !otalid && i.lagmark != null && i.magn > 0 && i.magn <= i.lagmark;
    const tomt = !otalid && i.magn <= 0;
    const kq = "'" + i.k + "'";
    const vara = i.uppruni === 'vorur';
    const opna = vara ? ` onclick="window.Stock._opnaVoru(${i.id})" title="Opna í Vörum og þjónustu" role="button" tabindex="0"` : '';
    const src = vara ? _myndir[i.id] : '';
    const mynd = vara
      ? `<img data-stk-mynd="${i.id}" alt="" loading="lazy" ${src ? `src="${esc(src)}"` : ''} class="stk-spj-mynd" style="display:${src ? 'block' : 'none'}"><div data-stk-autt="${i.id}" class="stk-spj-mynd stk-spj-mynd--autt" style="display:${src ? 'none' : 'flex'}">${ik('kassi', 20)}</div>`
      : `<div class="stk-spj-mynd stk-spj-mynd--autt">${ik('lykill', 20)}</div>`;
    const panta = erPanta(i), sjalf = !meta(i.k).panta && erLagt(i);
    const kv = Number(i.verd_an_vsk) || 0;
    const sv = vara ? medVsk(i) : null;
    const al = (vara && kv > 0 && i.sv != null && i.sv > 0) ? Math.round((i.sv - kv) / kv * 100) : null;
    const verd = [
      `<span>Kaup <b>${kv > 0 ? fmtKr(kv) : '—'}</b></span>`,
      vara ? `<span>Sala <b>${sv == null ? '—' : fmtKr(sv)}</b></span>` : '',
      al == null ? '' : `<span>Álagning <b class="${al < 0 ? 'stk-al--rautt' : al < 15 ? 'stk-al--gult' : 'stk-al--graent'}">${al}%</b></span>`,
      i.lagmark == null ? '' : `<span>Lágmark <b>${i.lagmark}</b></span>`
    ].filter(Boolean).join('<i>·</i>');
    return `<div class="stk-spj${panta ? ' stk-spj--panta' : ''}" data-k="${esc(i.k)}">
      <div class="stk-spj-topp">
        <div class="stk-spj-myndhaldari"${opna}>${mynd}</div>
        <div class="stk-spj-nafn"${opna}><b>${esc(i.nafn)}</b><span>${esc(vara ? (i.flokkur || '') : 'verkstæði')}${i.birgi ? ' · ' + esc(i.birgi) : ''}</span></div>
        <button type="button" class="stk-spj-tk stk-spj-tk--ik${sjalf ? ' stk-tk--sjalf' : panta ? ' stk-tk--gull' : ''}" onclick="Stock.togglePanta(${kq})" title="${stjarnaSkyring(i)}" aria-label="${panta ? 'Taka af pöntunarlista' : 'Þarf að panta'}" aria-pressed="${panta}">${ik('stjarna', 18, panta)}</button>
      </div>
      <div class="stk-spj-mid">
        <div class="stk-spj-magn${tomt || lagt ? ' stk-spj-magn--rautt' : ''}">${otalid ? '<em>ótalið</em>' : esc(String(i.magn))}<span>${esc(i.eining || 'stk')}</span></div>
        ${lagt ? '<span class="stk-plate stk-plate--rautt">undir lágmarki</span>' : tomt ? '<span class="stk-plate stk-plate--rautt">tómt</span>' : ''}
        ${vara ? `<button type="button" class="stk-spj-tk stk-spj-tk--saga" onclick="window.VoruHreyfingar && VoruHreyfingar.opna(${i.id})" title="Hreyfingar vörunnar">Saga</button>` : ''}
        <button type="button" class="stk-spj-tk stk-spj-tk--nota" onclick="Stock.openNota(${kq})" title="Nota, bæta við eða telja">± Nota</button>
      </div>
      <div class="stk-spj-verd">${verd}</div>
    </div>`;
  }

  // Brunastál C (17.11.2026, verk 87c972cf) — sömu tákn og Innflutningur (507): stálplata, málmband, tafla C,
  // silfurplötur. Fjögur gervi-auðkenni: appham (261) blæs annars upp takka og reiti með !important.
  function stilarC() {
    if (document.getElementById('stk-c-css')) return;
    const MONO = '"JetBrains Mono",ui-monospace,monospace', DISPLAY = '"Playfair Display",Georgia,serif';
    const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    const STAL_IMG = 'repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)';
    const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    const V = '#view-birgdir:not(#_stk1):not(#_stk2):not(#_stk3):not(#_stk4) ';
    const st = document.createElement('style');
    st.id = 'stk-c-css';
    st.textContent = [
      V + '.stk-ik{flex:none;vertical-align:-2px}',
      V + '.stk-ham{gap:6px}',
      // Stálplatan og hvíta spjaldið
      V + '.stk-plata{background-color:#e2e6ec;background-image:' + STAL_IMG + ';border:1px solid #000;border-radius:14px;box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 10px 28px -10px rgba(10,14,22,.45);padding:10px;min-width:0}',
      V + '.stk-plata>.tcard{background:#fff!important;border:1px solid #000!important;border-radius:12px!important;box-shadow:0 18px 40px -12px rgba(10,14,22,.5),0 2px 6px rgba(10,14,22,.12)!important;margin:0!important}',
      // Tafla C: ljós haus, mono hástafir
      V + '.stk-plata .dtbl thead th{background:#eef1f6!important;color:#3a4250!important;font-family:' + MONO + '!important;font-size:10.5px!important;font-weight:700!important;letter-spacing:.08em;text-transform:uppercase;padding:9px 8px!important;white-space:nowrap;border-bottom:1px solid #d5dbe4!important;text-shadow:none!important}',
      V + '.stk-plata .dtbl tbody td{border-top:1px solid #e4e8ef;color:#141822}',
      // Hópband: málmur, mono hástafir; „Þarf að panta" með gulli
      V + '.stk-plata .dtbl tr.stk-hopur>td,' + V + '.stk-hopband{background:' + METAL + '!important;color:#fff!important;font-family:' + MONO + '!important;font-size:11px!important;font-weight:700!important;letter-spacing:.14em;text-transform:uppercase;padding:8px 14px!important;border-bottom:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)}',
      V + '.stk-hopur-n,' + V + '.stk-hopband span{color:#c9ced8;font-weight:600}',
      V + '.stk-hopur-sk{text-transform:none;letter-spacing:0;font-weight:500;color:#c9ced8;margin-left:8px;font-family:"IBM Plex Sans",system-ui,sans-serif}',
      V + '.stk-plata .dtbl tr.stk-hopur--panta>td,' + V + '.stk-hopband--panta{color:#d9b762!important}',
      // Takkar í röðinni: silfurplötur
      V + '.stk-tk{height:30px!important;min-height:30px!important;padding:0 10px!important;border-radius:6px!important;font-size:12px!important;font-weight:600!important;display:inline-flex!important;align-items:center;justify-content:center;gap:5px;white-space:nowrap;background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.16)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14)!important;color:#1f2530!important;text-decoration:none!important;line-height:1!important}',
      V + '.stk-tk--ik{width:30px!important;padding:0!important}',
      V + '.stk-tk--sjalf,' + V + '.stk-spj-tk.stk-tk--sjalf{color:#b42318!important;background:#fff1f0!important;border-color:rgba(180,35,24,.45)!important}',
      V + '.stk-tk--gull{color:#8a5a00!important;background:linear-gradient(180deg,#fff6db 0%,#f1d98f 100%)!important;border-color:rgba(138,90,0,.35)!important}',
      V + '.stk-tk--daufur{color:#8a93a3!important}',
      V + '.stk-tk--rautt{color:#b42318!important}',
      V + '.stk-tk:focus-visible,' + V + '.stk-spj-tk:focus-visible{outline:2px solid #b42318;outline-offset:2px}',
      V + '.stk-gull{color:#b7791f}',
      // Silfurplata (merki)
      V + '.stk-plate{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';font-family:' + MONO + ';font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#1f2530;white-space:nowrap}',
      V + '.stk-plate--rautt{background:#fff1f0;border-color:rgba(180,35,24,.35);color:#b42318}',
      // Lykiltölur (573)
      V + '.stk-lyklar{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,44%),1fr));gap:8px;margin:0 0 12px}',
      V + '.stk-lyk{display:block;text-align:left;background:#fff!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:8px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 2px 4px rgba(10,14,22,.14)!important;padding:8px 12px!important;min-width:0;height:auto!important;min-height:76px!important;color:#141822!important;font-family:"IBM Plex Sans",system-ui,sans-serif;width:auto!important}',
      V + '.stk-lyk>span{display:block;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#3a4250}',
      V + '.stk-lyk>b{display:block;font-family:' + DISPLAY + ';font-weight:800;font-size:23px;line-height:1.15;margin-top:2px;color:#141822;font-variant-numeric:lining-nums;white-space:nowrap}',
      V + '.stk-lyk>i{display:block;font-style:normal;font-size:12px;line-height:1.3;color:#4a5262}',
      V + '.stk-lyk--smellur{cursor:pointer}' + V + '.stk-lyk--smellur:hover{border-color:rgba(20,24,34,.4)!important}',
      V + '.stk-lyk--smellur[aria-pressed="true"]{border-color:#8a6410!important;box-shadow:inset 0 0 0 2px #d9b762,0 2px 4px rgba(10,14,22,.14)!important}',
      'html[data-viewmode="mobile"] ' + V + '.stk-lyk>span,body.appmode ' + V + '.stk-lyk>span{font-size:12px}',
      // Rofi: Tafla | Spjöld — dökkur bakki, valið = silfur
      V + '.stk-rofi{display:inline-flex;gap:3px;background:#1c1e23;border:1px solid #000;border-radius:9px;padding:3px;box-shadow:inset 0 2px 4px rgba(0,0,0,.5)}',
      V + '.stk-rofi button{height:32px!important;min-height:32px!important;padding:0 11px!important;border:0!important;border-radius:6px!important;background:transparent!important;color:#c9ced8!important;font-size:12px!important;font-weight:600!important;white-space:nowrap;display:inline-flex!important;align-items:center;gap:6px;cursor:pointer;box-shadow:none!important}',
      V + '.stk-rofi button[aria-pressed="true"]{background:' + SILVER + '!important;color:#141822!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9)!important}',
      // Spjöldin
      V + '.stk-hopband{border-radius:10px;margin:0 0 8px;border:1px solid #000}',
      V + '.stk-spjold{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr));gap:10px;margin:0 0 14px}',
      V + '.stk-spj{background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 10px 24px -12px rgba(10,14,22,.45),0 2px 5px rgba(10,14,22,.1);padding:10px 12px 11px;display:grid;gap:8px;min-width:0;color:#141822}',
      V + '.stk-spj--panta{box-shadow:inset 0 0 0 2px #d9b762,0 10px 24px -12px rgba(10,14,22,.45)}',
      V + '.stk-spj-topp{display:flex;align-items:center;gap:10px;min-width:0}',
      V + '.stk-spj-myndhaldari{flex:none;cursor:pointer}',
      V + '.stk-spj-mynd{width:44px;height:44px;border-radius:8px;object-fit:cover;background:#eef1f6}',
      V + '.stk-spj-mynd--autt{display:flex;align-items:center;justify-content:center;color:#8a93a3}',
      V + '.stk-spj-nafn{flex:1;min-width:0;display:grid;gap:2px;cursor:pointer}',
      V + '.stk-spj-nafn b{font-size:16px;font-weight:700;line-height:1.25;overflow-wrap:anywhere}',
      V + '.stk-spj-nafn span{font-size:12px;color:#5b6472;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      V + '.stk-spj-mid{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      V + '.stk-spj-magn{font-family:' + DISPLAY + ';font-weight:800;font-size:30px;line-height:1;color:#141822;font-variant-numeric:lining-nums}',
      V + '.stk-spj-magn span{font-family:"IBM Plex Sans",system-ui,sans-serif;font-size:13px;font-weight:600;color:#5b6472;margin-left:6px}',
      V + '.stk-spj-magn em{font-style:normal;font-size:18px;color:#5b6472}',
      V + '.stk-spj-magn--rautt{color:#b42318}',
      V + '.stk-spj-tk{height:44px!important;min-height:44px!important;min-width:44px;padding:0 14px!important;border-radius:9px!important;font-size:14px!important;font-weight:700!important;display:inline-flex!important;align-items:center;justify-content:center;gap:6px;background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.18)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.16)!important;color:#1f2530!important;cursor:pointer;line-height:1!important}',
      V + '.stk-spj-tk--ik{width:44px;padding:0!important;flex:none}',
      V + '.stk-spj-tk--saga{margin-left:auto}',
      V + '.stk-spj-tk--saga+.stk-spj-tk--nota{margin-left:0}',
      V + '.stk-spj-tk--nota{margin-left:auto}',
      V + '.stk-spj-tk.stk-tk--gull{color:#8a5a00!important;background:linear-gradient(180deg,#fff6db 0%,#f1d98f 100%)!important}',
      V + '.stk-spj-verd{display:flex;flex-wrap:wrap;gap:4px 8px;font-family:' + MONO + ';font-size:12.5px;color:#3a4250;border-top:1px solid #e4e8ef;padding-top:8px}',
      V + '.stk-spj-verd b{color:#141822}',
      V + '.stk-spj-verd i{font-style:normal;color:#a3aab6}',
      V + '.stk-al--rautt{color:#b42318!important}' + V + '.stk-al--gult{color:#8a5a00!important}' + V + '.stk-al--graent{color:#16783f!important}',
      // Á síma (Sími-hamur eða mjór skjár): rofinn er snertiflötur — 44 px eins og spjaldatakkarnir.
      'html[data-viewmode="mobile"] ' + V + '.stk-rofi button{height:44px!important;min-height:44px!important}',
      // Sími: hausinn í tveimur dálkum, síuraðirnar í einni línu hvor sem skrunar til hliðar, tvær fyrstu lykiltölurnar (hinar undir „Fleira").
      '@media (max-width:760px){' + [
        ['#birgdir-main', 'padding:12px!important'],
        ['.stk-topp', 'display:block!important;margin-bottom:8px!important'],
        ['.stk-topp-v', 'display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important;align-items:stretch!important'],
        ['.stk-topp-v>:first-child', 'grid-column:1 / -1'],
        ['.stk-hamar', 'display:flex!important;min-width:0;padding:0!important;border:0!important;background:transparent!important'],
        ['.stk-hamar:empty', 'display:none!important'],
        ['.stk-hamar--adal', 'display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important;grid-column:1 / -1'],
        ['.stk-ham', 'flex:1 1 auto;min-width:0;height:auto!important;min-height:44px!important;padding:4px 8px!important;justify-content:center;white-space:normal!important;line-height:1.2!important;font-size:13px!important;border:1px solid rgba(20,24,34,.16)!important;border-radius:9px!important'],
        ['.stk-ham:not(.on)', 'background:' + SILVER + '!important;color:#1f2530!important'],
        ['.stk-ham-panta:not(.on)', 'background:linear-gradient(180deg,#fff6db 0%,#f1d98f 100%)!important;color:#6b4500!important'],
        ['.stk-topp-t', 'gap:8px!important;margin-top:8px'],
        ['.stk-topp-t>.btn', 'flex:1 1 28%'],
        ['.stk-topp-t>.stk-rofi', 'order:-2;flex:1 1 calc(50% - 4px);display:flex!important;min-width:0;box-sizing:border-box'],
        ['.stk-topp-t>.stk-ny', 'order:-1;flex:1 1 calc(50% - 4px)'],
        ['.stk-topp-t>.stk-rofi button', 'flex:1 1 0;min-width:0;padding:0 4px!important;justify-content:center'],
        ['.stk-topp-t>.btn', 'height:auto!important;min-height:44px!important;margin:0!important;justify-content:center;font-size:13px!important'],
        ['.stk-undir', 'margin:0 0 8px!important'],
        ['.stk-lyklar', 'grid-template-columns:repeat(2,minmax(0,1fr))!important;margin:0 0 8px!important'],
        ['.stk-lyk', 'min-height:0!important;padding:6px 10px!important;display:flex!important;flex-direction:column;justify-content:flex-start;align-items:stretch'],
        ['.stk-lyk>span', 'letter-spacing:0!important'],
        ['.stk-lyk>b', 'font-size:20px!important'],
        ['.stk-siur', 'gap:8px!important;margin-bottom:8px!important'],
        ['.stk-siur>#stk-leit', 'flex:1 1 100%!important;min-height:44px!important;font-size:16px!important'],
        ['.stk-siur>.stk-stodur', 'flex:1 1 100%;min-width:0;flex-wrap:nowrap!important;overflow-x:auto;position:relative;scrollbar-width:none;-webkit-overflow-scrolling:touch'],
        ['.stk-siur>.stk-flokkar', 'flex:1 1 100%;min-width:0;flex-wrap:nowrap!important;overflow-x:auto;position:relative;scrollbar-width:none;-webkit-overflow-scrolling:touch'],
        ['.stk-siur .btn', 'flex:0 0 auto;min-height:44px!important;margin:0!important'],
      ].map(([s, d]) => V + s + '{' + d + '}').join('') + '#view-birgdir #birgdir-main[data-fl="0"]:not(#_stk1):not(#_stk2):not(#_stk3) .stk-lyklar>:nth-child(n+3):not([aria-pressed="true"]){display:none!important}}',
      '@media (max-width:640px){' + V + '.stk-plata{padding:8px;border-radius:12px}' + V + '.stk-rofi button{height:44px!important;min-height:44px!important}}',
      /* 24.12.2026 — takkadálkurinn (límdur hægra megin) lá OFAN Á söluverðinu: taflan er 1.465 px en gámurinn 1.168 í
         1440 px glugga og 1.008 í 1280, svo hægri helmingur verðreitsins var undir takka í öllum 103 röðum. Undir
         1.500 px GÁMI (ekki glugga: hliðarstikan tekur 220) rúmast taflan öll: birgirinn fer undir nafnið, takkarnir í
         tvær línur (röðin er 82 px há hvort sem er) og sellubilið minnkar. Yfir 1.500 er allt eins og áður. */
      V + '.stk-plata{container-type:inline-size;container-name:stk}',
      V + '.stk-birgir-undir{display:none}',
      '@container stk (max-width:1500px){' + [
        V + '.dtbl .stk-birgir{display:none}',
        V + '.dtbl .stk-birgir-undir{display:block;margin-top:2px;font-size:12px;line-height:1.3;color:#4a5262}',
        V + '.dtbl thead th,' + V + '.dtbl tr.stk-rod>td{padding-left:7px!important;padding-right:7px!important}',
        V + '.dtbl thead th{white-space:normal!important;line-height:1.35;letter-spacing:.05em!important}' + V + '.dtbl thead th .stk-nw{white-space:nowrap;color:inherit!important;-webkit-text-fill-color:currentColor!important}',
        V + '.dtbl{width:100%!important;min-width:0!important}' + V + '.dtbl tr.stk-rod>td:nth-child(2){min-width:150px;left:50px;white-space:normal!important}' + V + '.dtbl thead th:nth-child(2){left:50px}',
        V + '.dtbl .stk-tkar{flex-wrap:wrap;width:114px}' + V + '.dtbl .stk-tkar--vs{width:128px}'
      ].join('') + '}',
      // Símabreidd (tafla valin þar): nafn + takkar límd báðum megin skildu aðeins 50 px eftir handa reitunum, svo þar
      // fylgja takkarnir röðinni. Á spjaldtölvu og stærra eru þeir límdir áfram og nást án hliðarskruns.
      '@container stk (max-width:600px){' + V + '.dtbl tr.stk-rod>td:last-child,' + V + '.dtbl thead th:last-child{position:static!important;box-shadow:none!important}}',
      // leturgólf á síma/í appi (16.12.2026): ekkert undir 12 px
      ['html[data-viewmode="mobile"] ', 'body.appmode '].map((h) => ['.stk-plate', '.stk-plata .dtbl thead th', '.stk-plata .dtbl tr.stk-hopur>td', '.stk-hopband', '.stk-ham-p']
        .map((x) => h + V + x).join(',') + '{font-size:12px!important}').join('\n')
    ].join('\n');
    document.head.appendChild(st);
  }

  function rod(i) {
    const otalid = i.magn == null;
    const isLow  = !otalid && i.lagmark != null && i.magn > 0 && i.magn <= i.lagmark;
    const isZero = !otalid && i.magn <= 0;
    const magnCls = otalid ? '' : isZero ? 'stock-zero' : isLow ? 'stock-low' : 'stock-ok';
    const kq = "'" + i.k + "'";
    const vara = i.uppruni === 'vorur';
    const opna = vara ? ` onclick="window.Stock._opnaVoru(${i.id})" title="Opna í Vörum og þjónustu" style="cursor:pointer"` : '';
    const src = vara ? _myndir[i.id] : '';
    const mynd = vara
      ? `<div${opna}><img data-stk-mynd="${i.id}" alt="" loading="lazy" ${src ? `src="${esc(src)}"` : ''} style="width:36px;height:36px;object-fit:cover;border-radius:6px;background:var(--bg2);display:${src ? 'block' : 'none'}"><div data-stk-autt="${i.id}" style="width:36px;height:36px;border-radius:6px;background:var(--bg2);display:${src ? 'none' : 'flex'};align-items:center;justify-content:center;color:#8a93a3">${ik('kassi', 18)}</div></div>`
      : `<div style="width:36px;height:36px;border-radius:6px;background:var(--bg2);display:flex;align-items:center;justify-content:center;color:#8a93a3">${ik('lykill', 18)}</div>`;
    const m = meta(i.k);
    const panta = erPanta(i), sjalf = !m.panta && erLagt(i);
    return `<tr class="stk-rod"${panta ? ' data-panta="1" style="background:#fffbeb"' : ''}>
      <td style="padding:6px 8px">${mynd}</td>
      <td style="max-width:460px"><strong${opna}>${panta ? `<span class="stk-gull" style="margin-right:4px">${ik('stjarna', 12, true)}</span>` : ''}${esc(i.nafn)}</strong>${vara ? '' : '<span style="margin-left:6px;font-size:10px;color:var(--ink3)">verkstæði</span>'}${i.notes && (!vara || i.flokkur === BRUNAKERFI)?`<div style="font-size:11px;color:var(--ink3);overflow-wrap:anywhere;white-space:normal">${linkify(i.notes)}</div>`:''}${i.birgi ? `<div class="stk-birgir-undir">${esc(i.birgi)}</div>` : ''}</td>
      <td data-stk-magnreit="${esc(i.k)}">${magnHtml(i)}${isLow?'<span class="stk-plate stk-plate--rautt" style="margin-left:4px">lítið</span>':''}</td>
      <td>${vara ? `<strong>${Math.round(i.selt)}</strong>${i.selt30 > 0 ? `<div style="font-size:10px;color:var(--ink3)">${Math.round(i.selt30)} sl. 30 d.</div>` : ''}` : '<span style="color:var(--ink3)">—</span>'}</td>
      <td data-stk-lagreit="${esc(i.k)}">${lagmarkHtml(i)}</td>
      <td style="color:var(--ink3)">${esc(i.eining||'stk')}</td>
      <td data-stk-kv="${esc(i.k)}">${vara ? reiturHtml(i, 'kv') : (i.verd_an_vsk ? fmtKr(i.verd_an_vsk) : '—')}</td>
      <td data-stk-lv="${esc(i.k)}">${vara ? reiturHtml(i, 'lv') : '<span style="color:var(--ink3)">—</span>'}</td>
      <td data-stk-sv="${esc(i.k)}">${vara ? svHtml(i) : '<span style="color:var(--ink3)">—</span>'}</td>
      <td data-stk-al="${esc(i.k)}">${alagningHtml(i)}</td>
      <td class="stk-birgir" style="color:var(--ink3)">${esc(i.birgi||'—')}</td>
      <td style="position:sticky;right:0;background:${panta ? '#fffbeb' : 'var(--bg1)'};box-shadow:-6px 0 8px -6px rgba(0,0,0,.15)"><div class="stk-tkar${vara ? '' : ' stk-tkar--vs'}" style="display:flex;gap:4px">
        <button class="btn btn-ghost btn-sm stk-tk stk-tk--ik${sjalf ? ' stk-tk--sjalf' : panta ? ' stk-tk--gull' : ''}" onclick="Stock.togglePanta(${kq})" title="${stjarnaSkyring(i)}" aria-label="${panta ? 'Taka af pöntunarlista' : 'Þarf að panta'}" aria-pressed="${panta}">${ik('stjarna', 15, panta)}</button>
        ${m.slod
          ? `<a class="btn btn-ghost btn-sm stk-tk stk-tk--ik" href="${esc(m.slod)}" target="_blank" rel="noopener" oncontextmenu="Stock.setjaSlod(${kq});return false" title="Opna hjá birgja: ${esc(hostur(m.slod))} · hægrismella til að breyta eða fjarlægja" aria-label="Opna hjá birgja">${ik('tengill', 15)}</a>`
          : `<button class="btn btn-ghost btn-sm stk-tk stk-tk--ik stk-tk--daufur" onclick="Stock.setjaSlod(${kq})" title="Setja inn tengil á vöruna hjá birgja" aria-label="Setja inn tengil">${ik('tengill', 15)}</button>`}
        <button class="btn btn-ghost btn-sm stk-tk" onclick="Stock.openNota(${kq})" title="Nota, bæta við eða telja">± Nota</button>
        ${vara ? `<button class="btn btn-ghost btn-sm stk-tk" onclick="window.VoruHreyfingar && VoruHreyfingar.opna(${i.id})" title="Hreyfingar vörunnar: innkaup, kostnaðarverð með útreikningi, talningar og sala">Saga</button>` : ''}
        ${!vara ? `<button class="btn btn-ghost btn-sm stk-tk stk-tk--ik" onclick="Stock.openEdit(${i.id})" title="Breyta" aria-label="Breyta">${ik('penni', 15)}</button>
        <button class="btn btn-ghost btn-sm stk-tk stk-tk--ik stk-tk--rautt" onclick="Stock.deleteItem(${i.id})" title="Eyða" aria-label="Eyða">${ik('rusl', 15)}</button>` : ''}
      </div></td>
    </tr>`;
  }

  // ── Söluverð (05.10.2026, Agnar: „hafa söluverðið á birgðasíðunni og sé syncað fram og til baka, að ég geti breytt
  // söluverðum þarna líka … sýna álagningarprósentu ef það er kaupverð"). Sama reitur og Vörur og þjónusta og Sala:
  // vorur.verd_an_vsk. Slegið inn MEÐ VSK eins og í Vörum og þjónustu; geymt án VSK með vsk_prosenta vörunnar.
  const medVsk = i => i.sv == null ? null : Math.round(i.sv * (1 + (i.vsk || 24) / 100));
  function svHtml(i) {
    const m = medVsk(i);
    return `<input type="number" min="0" step="1" class="stk-verd" data-k="${esc(i.k)}" value="${m == null ? '' : m}" placeholder="—"
        title="Söluverð með VSK — Enter eða smelltu út til að vista" style="width:92px;padding:5px 7px;border:1px solid var(--brd);border-radius:6px;font-size:13px;background:var(--bg1);color:var(--ink1)">
      <div style="font-size:10px;color:var(--ink3);margin-top:2px">${i.sv == null ? (i.sala ? 'ekkert verð' : 'ekki á Sölu') : fmtKr(i.sv) + ' án vsk'}</div>`;
  }
  // Kaupverð og listaverð (án VSK) — 05.10.2026 (Agnar: „kaupverð, listaverð og söluverð; listaverð er það sama og
  // söluverð á flestu í brunakerfi"). vorur.kostnadarverd og vorur.listaverd; sama vistun og söluverðið.
  const REITIR = { kv: { dalkur: 'kostnadarverd', heiti: 'Kaupverð', gildi: i => i.verd_an_vsk, setja: (i, v) => { i.verd_an_vsk = v; } },
                   lv: { dalkur: 'listaverd', heiti: 'Listaverð', gildi: i => i.lv, setja: (i, v) => { i.lv = v; } } };
  function afslTexti(i) {
    const kv = Number(i.verd_an_vsk) || 0, lv = Number(i.lv) || 0;
    if (!(kv > 0) || !(lv > 0) || Math.abs(lv - kv) < 0.5) return '';
    const a = Math.round((lv - kv) / lv * 100);
    return a > 0 ? a + '% undir listaverði' : Math.abs(a) + '% yfir listaverði';
  }
  /* 12.10.2026 — Agnar, með hring utan um MAGN-dálkinn: „opppnaðu á alllt …
   * að ég geti ekki sett helvítis magnið þarna". MAGN var BARA TEXTI; eina
   * leiðin að því var „± Nota"-glugginn. Verðdálkarnir höfðu haft ritanlega
   * reiti allan tímann, svo þetta var ósamræmi, ekki vörn.
   *
   * TVEIR GEYMSLUSTAÐIR, og þeir mega ekki ruglast:
   *   söluvara (uppruni 'vorur')  → `vorur.birgdir`  (heiltala)
   *   verkstæðisvara             → `birgdir.magn`
   * Sama skipting og confirmNota() notar; hér er hún endurnýtt, ekki endurtekin.
   *
   * TÓMUR REITUR ER EKKI NÚLL. Tómt þýðir „ótalið" (magn = null) og núll þýðir
   * „ekkert til". Að gera ótalið að 0 væri talning sem enginn framkvæmdi —
   * sama regla og vorur.js ber í athugasemd um að skrifa ekki yfir talningu. */
  function magnHtml(i) {
    const cls = i.magn == null ? '' : (i.magn <= 0 ? 'stock-zero' : (i.lagmark != null && i.magn <= i.lagmark ? 'stock-low' : 'stock-ok'));
    return `<input type="number" min="0" step="1" class="stk-magn ${cls}" data-k="${esc(i.k)}"
        value="${i.magn == null ? '' : i.magn}" placeholder="ótalið"
        title="Magn í birgðum — Enter eða smelltu út til að vista. Tómt = ótalið (ekki núll)."
        style="width:74px;padding:5px 7px;border:1px solid var(--brd);border-radius:6px;font-size:13px;background:var(--bg1);color:var(--ink1);font-weight:700">`;
  }
  function lagmarkHtml(i) {
    // Söluvörur: gildið býr í birgdir_meta (16.12.2026) — verkstæðisefni í birgdir.lagmark.
    return `<input type="number" min="0" step="1" class="stk-lagmark" data-k="${esc(i.k)}"
        value="${i.lagmark == null ? '' : i.lagmark}" placeholder="—"
        title="Lágmark — viðvörun þegar magn fer niður fyrir. Enter eða smelltu út til að vista."
        style="width:64px;padding:5px 7px;border:1px solid var(--brd);border-radius:6px;font-size:13px;background:var(--bg1);color:var(--ink3)">`;
  }
  async function vistaMagn(inp) {
    const item = finna(inp.getAttribute('data-k'));
    if (!item) return;
    const txt = String(inp.value || '').trim();
    const fyrir = item.magn;
    if (txt === '' ? fyrir == null : Number(txt) === fyrir) return;
    const nytt = txt === '' ? null : Math.max(0, Math.round(Number(txt)));
    if (txt !== '' && !(nytt >= 0)) { Toast.show('⚠ Ógilt magn'); inp.value = fyrir == null ? '' : fyrir; return; }
    const SB = getSB(); if (!SB) { Toast.show('⚠ Ekki tengt gagnagrunni — ekkert vistað'); return; }
    inp.disabled = true;
    let g, saga = true;
    if (item.uppruni === 'vorur' && window.Birgdahreyfing) {
      // 16.12.2026 (ed8d1469): söluvörur fara um /api/birgdir svo breytingin skráist í „Saga" vörunnar.
      const r = await Birgdahreyfing.magn({ vara_id: item.id, fyrir, nytt, stada: fyrir, skyring: 'Magn slegið inn í Birgðum' });
      inp.disabled = false;
      if (!r.ok) {
        Toast.show('⚠ Magn vistaðist EKKI: ' + r.villa);
        if (r.arekstur) { item.magn = r.birgdir == null ? null : r.birgdir; render(); } else inp.value = fyrir == null ? '' : fyrir;
        return;
      }
      g = r.birgdir; saga = r.saga;
    } else {
      const r = item.uppruni === 'vorur'
        ? await SB.from('vorur').update({ birgdir: nytt }).eq('id', item.id).select('id,birgdir').maybeSingle()
        : await SB.from('birgdir').update({ magn: nytt }).eq('id', item.id).select('id,magn').maybeSingle();
      inp.disabled = false;
      if (r.error || !r.data) {
        Toast.show('⚠ Magn vistaðist EKKI: ' + ((r.error && r.error.message) || 'engin röð uppfærð'));
        inp.value = fyrir == null ? '' : fyrir; return;
      }
      g = item.uppruni === 'vorur' ? r.data.birgdir : r.data.magn;
    }
    item.magn = g == null ? null : Number(g);
    if (item.uppruni === 'vorur') { try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {} }
    Toast.show((item.magn == null ? '✓ Sett á ótalið' : '✓ Magn vistað: ' + item.magn + ' ' + (item.eining || 'stk')) + (saga ? '' : ' (ekki skráð í söguna)'));
    render(); updateBadge();
  }
  async function vistaLagmark(inp) {
    const item = finna(inp.getAttribute('data-k'));
    if (!item) return;
    const txt = String(inp.value || '').trim();
    const fyrir = item.lagmark;
    if (txt === '' ? fyrir == null : Number(txt) === fyrir) return;
    const nytt = txt === '' ? null : Math.max(0, Math.round(Number(txt)));
    if (txt !== '' && !(nytt >= 0)) { Toast.show('⚠ Ógilt lágmark'); inp.value = fyrir == null ? '' : fyrir; return; }
    if (item.uppruni === 'vorur') {
      inp.disabled = true;
      const ok = await vistaMeta(item.k, { lagmark: nytt });
      inp.disabled = false;
      if (!ok) { inp.value = fyrir == null ? '' : fyrir; return; }
      Toast.show(nytt == null ? '✓ Lágmark tekið af' : '✓ Lágmark vistað: ' + nytt);
      render(); updateBadge(); return;
    }
    const SB = getSB(); if (!SB) { Toast.show('⚠ Ekki tengt gagnagrunni — ekkert vistað'); return; }
    inp.disabled = true;
    const r = await SB.from('birgdir').update({ lagmark: nytt }).eq('id', item.id).select('id,lagmark').maybeSingle();
    inp.disabled = false;
    if (r.error || !r.data) {
      Toast.show('⚠ Lágmark vistaðist EKKI: ' + ((r.error && r.error.message) || 'engin röð uppfærð'));
      inp.value = fyrir == null ? '' : fyrir; return;
    }
    item.lagmark = r.data.lagmark == null ? null : Number(r.data.lagmark);
    Toast.show(item.lagmark == null ? '✓ Lágmark tekið af' : '✓ Lágmark vistað: ' + item.lagmark);
    render(); updateBadge();
  }
  /* 12.10.2026 — Agnar: „ég vill geta notað helvítis töfluna."
   *
   * MÆLT þann dag á 1600 px:
   *  · `thead` bar `position:sticky` en TH-SELLURNAR voru `static`. Sticky á
   *    <thead> gerir ekkert — það verður að sitja á sellunum. Hausinn hafði
   *    því ALDREI fests, og á 95 raða lista tapast það hvaða dálkur er hvað
   *    strax í þriðju röð. Tvær tölur hlið við hlið (Magn, Lágmark) og engin
   *    fyrirsögn er ekki tafla, það er ágiskun.
   *  · Nafnadálkurinn var 185 px og ekki fastur. Til að ná í Magn þarf að
   *    skruna til hægri — og þá hverfur nafnið. Maður breytir tölu án þess
   *    að sjá hvaða vöru hún tilheyrir. Aðgerðadálkurinn hægra megin var
   *    hins vegar fastur allan tímann, svo þetta var ósamræmi.
   *
   * Allt afmarkað við #view-birgdir: `.dtbl` ber allar töflur appsins.
   */
  function toflustilar() {
    if (document.getElementById('stk-tafla-css')) return;
    const st = document.createElement('style');
    st.id = 'stk-tafla-css';
    const V = '#view-birgdir ';
    st.textContent = [
      // Hausinn fylgir niður. z-index 5 svo hann liggi yfir föstu dálkunum.
      V + '.dtbl thead th{position:sticky;top:0;z-index:5;background:var(--surface2)}',
      // Mynd + nafn sitja föst vinstra megin. AÐEINS á gagnaröðum — flokkahausar
      // eru ein colspan-sella og myndu annars leggjast yfir alla línuna.
      V + '.dtbl tr.stk-rod>td:nth-child(1){position:sticky;left:0;z-index:2;background:var(--bg1)}',
      V + '.dtbl tr.stk-rod>td:nth-child(2){position:sticky;left:52px;z-index:2;background:var(--bg1);min-width:250px;box-shadow:6px 0 8px -6px rgba(0,0,0,.15)}',
      V + '.dtbl tr.stk-rod[data-panta]>td:nth-child(1),' + V + '.dtbl tr.stk-rod[data-panta]>td:nth-child(2){background:#fffbeb}',
      // Hornsellurnar: haus OG fastur dálkur í senn.
      V + '.dtbl thead th:nth-child(1){left:0;z-index:6}',
      V + '.dtbl thead th:nth-child(2){left:52px;z-index:6}',
      // Yfirsveimur má ekki éta bakgrunninn undan föstu sellunum.
      V + '.dtbl tbody tr.stk-rod:hover>td:nth-child(1),' + V + '.dtbl tbody tr.stk-rod:hover>td:nth-child(2){background:var(--surface2)}',
      V + '.dtbl tbody tr.stk-rod[data-panta]:hover>td:nth-child(1),' + V + '.dtbl tbody tr.stk-rod[data-panta]:hover>td:nth-child(2){background:#fdf2d0}'
      /* 21.10.2026 — Agnar: „ég get ekki skrollað í birgði page". MITT VERK.
       *
       * Hér stóð `.tcard{max-height:calc(100vh - 230px);overflow:auto}`, sett til
       * að láta listann skruna innan spjaldsins svo fasti hausinn héldi. Tvennt
       * fór úrskeiðis í einu:
       *   1. `#birgdir-main` ER þegar skrunarinn (`overflow-y:auto`, 752 px).
       *      Þakið klemmdi spjaldið NIÐUR í 670 px — inni í honum — svo hvorugur
       *      hafði nóg til að skruna.
       *   2. Brunastáls-húðin (`bstal-content-skin-css`) setur
       *      `.view .tcard{overflow:hidden !important}`, sem sló út `overflow:auto`
       *      hér. Eftir stóð 8.160 px af efni í 664 px kassa, klipptur og læstur.
       *
       *
       * MÆLT á 1600×900 með 103 röðum, þrjár leiðir bornar saman:
       *   A overflow:visible → main skrunar, haus festist (8 px), EN taflan
       *                        sleppur út úr rúnnaða spjaldinu.
       *   B þessi           → spjaldið fyllir main og skrunar, haus festist
       *                        (1 px), hornin haldast.
       *   C bara þakið af   → skrunar, en hausinn festist EKKI (−1.314 px):
       *                        overflow:hidden gerir spjaldið að sticky-umgjörð
       *                        sem skrunar aldrei.
       *
       * Þess vegna 100% en ekki pixlatala: spjaldið mælir sig við main og getur
       * ekki mis-stillst eins og calc(100vh - 230px) gerði. !important er hér
       * nauðsyn en ekki leti — húðin setur overflow:hidden með !important, og án
       * þess fæst hvorki skrun né fastur haus. */
      , V + '.tcard{max-height:100% !important;overflow-y:auto !important}'
    ].join('');
    document.head.appendChild(st);
  }
  // Heimildarmerki á kaupverði (13.12.2026, Agnar #91: "pínkulítið merki þar sem þú þarft að giska og tiny
  // grænt check mark sem er með sönnun"). vorur.kostnadarverd_heimild: sett = staðfest úr alvöru reikningi
  // (✓ grænt, tooltip = heimildin) · tómt en kaupverð sjálft er sett = áætlað/giskað (⚠, daufgult).
  // Bara „kv" (kaupverð) ber þetta — listaverð er slegið inn handvirkt, ekkert að giska þar.
  function heimildarMerkiHtml(i) {
    const g = REITIR.kv.gildi(i);
    if (g == null) return '';
    if (i.kvHeimild) return `<span title="Staðfest: ${esc(i.kvHeimild)}" style="color:#16a34a;margin-left:4px;cursor:help;display:inline-flex">${ik('stadfest', 12)}</span>`;
    // kvAaetlun = við giskuðum sjálf og skráðum HVERNIG (13.12.2026) — ekkert merki á eldri, handskráð
    // verð sem bera enga heimild EÐA áætlun; við vitum ekki hvort þau voru raunveruleg eða ágiskun í fortíð,
    // og eigum ekki að dæma það afturvirkt.
    if (i.kvAaetlun) return `<span title="${esc(i.kvAaetlun)}" style="color:#b45309;margin-left:4px;cursor:help;display:inline-flex">${ik('giskad', 12)}</span>`;
    return '';
  }
  function reiturHtml(i, r) {
    const g = REITIR[r].gildi(i);
    const undir = r === 'kv' ? afslTexti(i) : (i.lv != null && i.sv != null && Math.abs(i.lv - i.sv) < 1 ? '= söluverð' : '');
    return `<span style="display:inline-flex;align-items:center">
      <input type="number" min="0" step="1" class="stk-reitur" data-reitur="${r}" data-k="${esc(i.k)}" value="${g == null ? '' : Math.round(g)}" placeholder="—"
        title="${REITIR[r].heiti} án VSK — Enter eða smelltu út til að vista" style="width:86px;padding:5px 7px;border:1px solid var(--brd);border-radius:6px;font-size:13px;background:var(--bg1);color:var(--ink1)">
      ${r === 'kv' ? `<span data-kv-merki="${esc(i.k)}">${heimildarMerkiHtml(i)}</span>` : ''}</span>
      <div data-undir style="font-size:10px;color:var(--ink3);margin-top:2px">${undir}</div>`;
  }
  async function vistaReit(inp) {
    const item = finna(inp.getAttribute('data-k')), r = inp.getAttribute('data-reitur'), R = REITIR[r];
    if (!item || !R || item.uppruni !== 'vorur') return;
    const txt = String(inp.value || '').trim();
    const fyrir = R.gildi(item) == null ? null : Math.round(R.gildi(item));
    if (txt === '' ? fyrir == null : Number(txt) === fyrir) return;
    const nytt = txt === '' ? null : Number(txt);
    if (nytt != null && !(nytt >= 0)) { Toast.show('⚠ Ógilt verð'); inp.value = fyrir == null ? '' : fyrir; return; }
    const SB = getSB(); if (!SB) { Toast.show('⚠ Ekki tengt gagnagrunni — ekkert vistað'); return; }
    inp.disabled = true;
    // Kaupverð slegið inn hér beint hefur enga skráða heimild og er ekki okkar sjálfvirka ágiskun — hvorki
    // ✓ né ⚠ merki (sama og eldri, handskráð verð: óvitað hvort það var raunveruleg vitneskja eða ágiskun,
    // dæmum það ekki afturvirkt). Heimild/áætlun koma aðeins frá raunverulegri reikningsyfirferð eða
    // sjálfvirkri fyllingu — hvort tveggja yfirskrifast hér vísvitandi við handvirka breytingu.
    const upd = r === 'kv' ? { [R.dalkur]: nytt, kostnadarverd_heimild: null, kostnadarverd_aaetlun: null } : { [R.dalkur]: nytt };
    const r2 = await SB.from('vorur').update(upd).eq('id', item.id).select('id,' + R.dalkur + (r === 'kv' ? ',kostnadarverd_heimild,kostnadarverd_aaetlun' : '')).maybeSingle();
    inp.disabled = false;
    if (r2.error || !r2.data) { Toast.show('⚠ ' + R.heiti + ' vistaðist EKKI: ' + ((r2.error && r2.error.message) || 'engin röð uppfærð')); inp.value = fyrir == null ? '' : fyrir; return; }
    R.setja(item, r2.data[R.dalkur] == null ? null : Number(r2.data[R.dalkur]));
    if (r === 'kv') { item.kvHeimild = r2.data.kostnadarverd_heimild || null; item.kvAaetlun = r2.data.kostnadarverd_aaetlun || null; }
    uppfaeraVerdReiti(item);
    Toast.show(nytt == null ? '✓ ' + R.heiti + ' tekið af' : '✓ ' + R.heiti + ' vistað: ' + fmtKr(nytt) + ' án vsk');
  }
  // Aðeins undirtextar og álagning þessarar raðar uppfærast — reitirnir sjálfir standa (Stöðugt viðmót).
  function uppfaeraVerdReiti(item) {
    const k = CSS.escape(item.k);
    // Lykiltölurnar fylgja verðinu án þess að listinn sé endurteiknaður.
    const box = document.querySelector('#birgdir-main .stk-lyklar');
    if (box && window.BirgdaLykiltolur) box.outerHTML = BirgdaLykiltolur.html(BirgdaLykiltolur.reikna(_items, Date.now()), _lykil, _seltVantar);
    const u = (sel, t) => { const e = document.querySelector('#birgdir-main [' + sel + '="' + k + '"] [data-undir]'); if (e) e.textContent = t; };
    u('data-stk-kv', afslTexti(item));
    u('data-stk-lv', item.lv != null && item.sv != null && Math.abs(item.lv - item.sv) < 1 ? '= söluverð' : '');
    const tAl = document.querySelector('#birgdir-main [data-stk-al="' + k + '"]'); if (tAl) tAl.innerHTML = alagningHtml(item);
    const tKv = document.querySelector('#birgdir-main [data-kv-merki="' + k + '"]'); if (tKv) tKv.innerHTML = heimildarMerkiHtml(item);
  }

  function alagningHtml(i) {
    const kv = Number(i.verd_an_vsk) || 0;
    if (i.uppruni !== 'vorur' || !(kv > 0) || i.sv == null || !(i.sv > 0)) return '<span style="color:var(--ink3)">—</span>';
    const a = (i.sv - kv) / kv * 100;
    return `<strong style="color:${a < 0 ? '#dc2626' : a < 15 ? '#b45309' : '#16a34a'}">${Math.round(a)}%</strong>`;
  }
  async function vistaSoluverd(inp) {
    const item = finna(inp.getAttribute('data-k'));
    if (!item || item.uppruni !== 'vorur') return;
    const txt = String(inp.value || '').trim();
    const fyrir = medVsk(item);
    if (txt === '' ? fyrir == null : Number(txt) === fyrir) return;            // óbreytt
    if (txt === '' && item.sala) { Toast.show('⚠ Vara á Sölu verður að hafa verð — ekki vistað'); inp.value = fyrir == null ? '' : fyrir; return; }
    const m = txt === '' ? null : Number(txt);
    if (m != null && !(m >= 0)) { Toast.show('⚠ Ógilt verð'); inp.value = fyrir == null ? '' : fyrir; return; }
    const an = m == null ? null : Math.round(m / (1 + (item.vsk || 24) / 100) * 100) / 100;
    const SB = getSB(); if (!SB) { Toast.show('⚠ Ekki tengt gagnagrunni — ekkert vistað'); return; }
    inp.disabled = true;
    const r = await SB.from('vorur').update({ verd_an_vsk: an }).eq('id', item.id).select('id,verd_an_vsk').maybeSingle();
    inp.disabled = false;
    if (r.error || !r.data) { Toast.show('⚠ Söluverð vistaðist EKKI: ' + ((r.error && r.error.message) || 'engin röð uppfærð')); inp.value = fyrir == null ? '' : fyrir; return; }
    item.sv = r.data.verd_an_vsk == null ? null : Number(r.data.verd_an_vsk);
    try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {}
    // Aðeins þessir tveir reitir uppfærast — listinn er ekki endurteiknaður (Stöðugt viðmót, regla 3).
    const k = CSS.escape(item.k);
    const tSv = document.querySelector('#birgdir-main [data-stk-sv="' + k + '"] div'); if (tSv) tSv.textContent = item.sv == null ? (item.sala ? 'ekkert verð' : 'ekki á Sölu') : fmtKr(item.sv) + ' án vsk';
    uppfaeraVerdReiti(item);
    Toast.show(m == null ? '✓ Söluverð tekið af' : '✓ Söluverð vistað: ' + fmtKr(m) + ' m/vsk');
  }
  function tengjaVerd(el) {
    if (el._stkVerd) return; el._stkVerd = true;
    el.addEventListener('change', e => {
      const inp = e.target.closest && e.target.closest('input.stk-verd, input.stk-reitur, input.stk-magn, input.stk-lagmark'); if (!inp) return;
      if (inp.classList.contains('stk-magn')) vistaMagn(inp);
      else if (inp.classList.contains('stk-lagmark')) vistaLagmark(inp);
      else if (inp.classList.contains('stk-verd')) vistaSoluverd(inp);
      else vistaReit(inp);
    });
    el.addEventListener('keydown', e => {
      const inp = e.target.closest && e.target.closest('input.stk-verd, input.stk-reitur, input.stk-magn, input.stk-lagmark'); if (!inp) return;
      if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
      if (e.key === 'Escape') {
        const it = finna(inp.getAttribute('data-k'));
        const g = !it ? null : inp.classList.contains('stk-verd') ? medVsk(it) : (REITIR[inp.getAttribute('data-reitur')].gildi(it) == null ? null : Math.round(REITIR[inp.getAttribute('data-reitur')].gildi(it)));
        inp.value = g == null ? '' : g; inp.blur();
      }
    });
  }

  // Myndirnar settar í þá hnúta sem eru til — enginn endurteikning listans (Stöðugt viðmót, regla 3).
  function setjaMyndir() {
    document.querySelectorAll('#birgdir-main img[data-stk-mynd]').forEach(img => {
      const src = _myndir[img.getAttribute('data-stk-mynd')];
      if (!src || img.getAttribute('src') === src) return;
      img.src = src; img.style.display = 'block';
      const autt = img.parentNode && img.parentNode.querySelector('[data-stk-autt]'); if (autt) autt.style.display = 'none';
    });
  }
  async function fyllaMyndir() {
    try {
      const st = window.POS && typeof POS.getState === 'function' ? POS.getState() : null;
      if (st) [].concat(st.products || [], st.services || []).forEach(v => { const m = v && (v.image_url || v.mynd); if (m && !_myndir[v.id]) _myndir[v.id] = m; });
    } catch (_) {}
    setjaMyndir();
    if (_myndirSottar) return;
    const vantar = _items.filter(i => i.uppruni === 'vorur' && !_myndir[i.id]).map(i => i.id);
    if (!vantar.length) return;
    _myndirSottar = true;
    const SB = getSB(); if (!SB) return;
    try {
      const r = await SB.from('vorur').select('id,mynd,image_url').in('id', vantar);
      if (!r.error) (r.data || []).forEach(v => { const m = v.image_url || v.mynd; if (m) _myndir[v.id] = m; });
    } catch (_) {}
    setjaMyndir();
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────
  function openNew() {
    // Söluvörur (Slökkvitæki / Brunakerfi) eru stofnaðar í Vörum og þjónustu — birgðastaðan býr þar.
    if (_hamur === 'slokkvitaeki' || _hamur === 'brunakerfi') {
      Toast.show('Söluvörur eru stofnaðar í Vörum og þjónustu — opna…');
      if (window.VorurOgThjonusta && VorurOgThjonusta.ny) VorurOgThjonusta.ny(); else if (window.App) App.switchView('vorur');
      return;
    }
    const nyjar = _hamur === 'nyjar';
    document.getElementById('birgdir-modal-title').textContent = nyjar ? 'Ný hugmynd að vöru' : 'Ný vara';
    ['be-id','be-nafn','be-eining','be-birgi','be-notes','be-slod'].forEach(id => { const e=document.getElementById(id); if(e) e.value=''; });
    const magn=document.getElementById('be-magn'); if(magn) magn.value='0';
    const lag=document.getElementById('be-lagmark'); if(lag) lag.value= nyjar ? '0' : '5';
    const verd=document.getElementById('be-verd'); if(verd) verd.value='0';
    const hm=document.getElementById('be-hamur'); if(hm) hm.value = nyjar ? 'nyjar' : 'verkstaedi';
    hamurIGlugga(nyjar ? NYJAR : 'almennt');
    Modal.open('modal-birgdir-edit');
  }

  // 12.10.2026 (Agnar: „leyfðu mér að færa milli hama"): Hamur-valið í glugganum ræður hvar varan lendir.
  // Verkstæði ↔ Nýjar vörur = flokkur á birgdir-röðinni. Slökkvitæki / Brunakerfi = varan er STOFNUÐ í `vorur`
  // (söluvara — birgðastaða, kostnaðarverð, birgir, lýsing, ★ og 🔗 fylgja) og birgdir-röðin tekin út.
  function hamurIGlugga(flokkur) {
    const hm = document.getElementById('be-hamur'), fl = document.getElementById('be-flokkur'), sk = document.getElementById('be-hamur-skyring');
    if (!hm || !fl) return;
    const h = hm.value;
    let kostir, laest = false, skyring = '';
    if (h === 'nyjar') { kostir = [NYJAR]; laest = true; skyring = 'Hugmynd — ekki söluvara enn.'; }
    else if (h === 'brunakerfi') { kostir = [BRUNAKERFI]; laest = true; skyring = 'Verður söluvara í Vörum og þjónustu (Brunakerfi, seld gegnum skoðun). Söluverð seturðu þar.'; }
    else if (h === 'slokkvitaeki') {
      kostir = [...new Set(_items.filter(i => i.uppruni === 'vorur' && i.flokkur !== BRUNAKERFI).map(i => i.flokkur).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'is'));
      if (!kostir.length) kostir = ['Varahlutir'];
      skyring = 'Verður söluvara í Vörum og þjónustu og á Sölu. Söluverð seturðu þar.';
    }
    else { kostir = CATEGORIES.filter(c => c !== NYJAR); }
    fl.innerHTML = kostir.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    fl.value = kostir.includes(flokkur) ? flokkur : kostir[0];
    fl.disabled = laest;
    if (sk) sk.textContent = skyring;
  }
  async function faeraISoluvoru(id, data, hamur) {
    const SB = getSB(); if (!SB) return false;
    const gamla = id ? meta('b:' + id) : {};
    const vara = {
      nafn: data.nafn, flokkur: data.flokkur, lysing: data.notes || '', birgi: data.birgi,
      kostnadarverd: data.verd_an_vsk || null, birgdir: data.magn == null ? 0 : data.magn,
      verd_an_vsk: 0, vsk_prosenta: 24, virkt: hamur === 'slokkvitaeki', forsida: false
    };
    const r = await SB.from('vorur').insert(vara).select('id').single();
    if (r.error || !r.data) { Toast.show('⚠ Vistaðist EKKI í Vörum: ' + ((r.error && r.error.message) || 'engin röð')); return false; }
    const nyK = 'v:' + r.data.id;
    const m = {}; if (gamla.panta) m.panta = true; const slod = (document.getElementById('be-slod')?.value || '').trim() || gamla.slod; if (slod) m.slod = slod;
    if (Object.keys(m).length) await vistaMeta(nyK, m);
    if (id) {
      const d = await SB.from('birgdir').delete().eq('id', id);
      if (d.error) Toast.show('⚠ Gamla verkstæðisröðin stóð eftir: ' + d.error.message);
      if (gamla.panta || gamla.slod) await vistaMeta('b:' + id, { panta: false, slod: '' });
    }
    try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {}
    Toast.show('✓ ' + data.nafn + ' er nú söluvara — settu söluverð í Vörum og þjónustu');
    return true;
  }

  function openEdit(id) {
    const item = finna('b:' + id);
    if (!item) return;
    document.getElementById('birgdir-modal-title').textContent = 'Breyta vöru';
    document.getElementById('be-id').value = id;
    document.getElementById('be-nafn').value = item.nafn||'';
    const hm = document.getElementById('be-hamur'); if (hm) hm.value = item.flokkur === NYJAR ? 'nyjar' : 'verkstaedi';
    hamurIGlugga(item.flokkur||'almennt');
    document.getElementById('be-eining').value = item.eining||'stk';
    document.getElementById('be-magn').value = item.magn||0;
    document.getElementById('be-lagmark').value = item.lagmark||5;
    document.getElementById('be-verd').value = item.verd_an_vsk||0;
    document.getElementById('be-birgi').value = item.birgi||'';
    document.getElementById('be-notes').value = item.notes||'';
    const sl = document.getElementById('be-slod'); if (sl) sl.value = meta(item.k).slod || '';
    Modal.open('modal-birgdir-edit');
  }

  async function saveItem() {
    const nafn = (document.getElementById('be-nafn')?.value||'').trim();
    if (!nafn) { Toast.show('Sláðu inn nafn'); return; }
    const id = document.getElementById('be-id')?.value;
    const data = {
      nafn, flokkur: document.getElementById('be-flokkur')?.value||'almennt',
      eining: document.getElementById('be-eining')?.value||'stk',
      magn: parseFloat(document.getElementById('be-magn')?.value||0),
      lagmark: parseFloat(document.getElementById('be-lagmark')?.value||5),
      verd_an_vsk: parseFloat(document.getElementById('be-verd')?.value||0),
      birgi: (document.getElementById('be-birgi')?.value||'').trim()||null,
      notes: (document.getElementById('be-notes')?.value||'').trim()||null
    };
    const slod = (document.getElementById('be-slod')?.value||'').trim();
    if (slod && !/^https?:\/\//i.test(slod)) { Toast.show('Tengillinn þarf að byrja á http:// eða https://'); return; }
    const hamur = document.getElementById('be-hamur')?.value || 'verkstaedi';
    if (hamur === 'nyjar') data.flokkur = NYJAR;
    if (hamur === 'slokkvitaeki' || hamur === 'brunakerfi') {
      if (!await faeraISoluvoru(id, data, hamur)) return;
      Modal.close('modal-birgdir-edit');
      load();
      return;
    }
    const SB = getSB();
    let nyttId = id;
    if (SB) {
      // 12.10.2026: villan var gleypt áður — „✓ Vara vistuð" sást þótt ekkert hefði vistast.
      const r = id ? await SB.from('birgdir').update(data).eq('id', id).select('id').single()
                   : await SB.from('birgdir').insert(data).select('id').single();
      if (r.error || !r.data) { Toast.show('⚠ Vistaðist EKKI: ' + ((r.error && r.error.message) || 'engin röð')); return; }
      nyttId = r.data.id;
    }
    // Tengillinn býr í birgdir_meta (sama staður og 🔗 á línunni) — aðeins skrifað þegar hann breytist.
    if (nyttId && slod !== (meta('b:' + nyttId).slod || '')) await vistaMeta('b:' + nyttId, { slod });
    Modal.close('modal-birgdir-edit');
    Toast.show('✓ Vara vistuð');
    load();
  }

  async function deleteItem(id) {
    const item = finna('b:' + id);
    if (!await Confirm.show('Eyða "' + (item?.nafn||id) + '"?')) return;
    const SB = getSB();
    if (SB) await SB.from('birgdir').delete().eq('id',id);
    Toast.show('Vara eytt');
    load();
  }

  function openNota(k) {
    const item = finna(k);
    if (!item) return;
    document.getElementById('nota-title').textContent = item.nafn;
    document.getElementById('nota-id').value = item.k;
    document.getElementById('nota-magn').value = item.magn == null ? '' : '-1';
    const talid = document.getElementById('nota-talid'); if (talid) talid.value = '';
    document.getElementById('nota-reason').value = '';
    document.getElementById('nota-current').innerHTML =
      `<strong>${esc(item.nafn)}</strong> &mdash; í birgðum: <strong>${item.magn == null ? 'ótalið' : item.magn + ' ' + esc(item.eining||'stk')}</strong>`;
    Modal.open('modal-birgdir-nota');
  }

  async function confirmNota() {
    const k = document.getElementById('nota-id')?.value;
    const item = finna(k);
    if (!item) return;
    const talidTxt = (document.getElementById('nota-talid')?.value || '').trim();
    const delta = parseFloat(document.getElementById('nota-magn')?.value||0);
    const astaeda = (document.getElementById('nota-reason')?.value || '').trim();
    if (talidTxt === '' && !delta) { Toast.show('Sláðu inn magn eða talið magn'); return; }
    let newMagn = talidTxt !== '' ? Math.max(0, Math.round(parseFloat(talidTxt) || 0)) : Math.max(0, (item.magn||0) + delta);
    const SB = getSB();
    if (!SB) { Toast.show('⚠ Ekki tengt gagnagrunni — ekkert vistað'); return; }
    let saga = true;
    if (item.uppruni === 'vorur' && window.Birgdahreyfing) {
      // 16.12.2026 (ed8d1469): skráð í „Saga" vörunnar, með ástæðunni (hún vistaðist aldrei áður).
      const r = await Birgdahreyfing.magn(talidTxt !== ''
        ? { vara_id: item.id, nytt: newMagn, fyrir: item.magn, stada: item.magn, tegund: 'talning', skyring: astaeda || 'Talið (± Nota)' }
        : { vara_id: item.id, breyting: Math.round(delta), stada: item.magn, skyring: astaeda ? 'Nota: ' + astaeda : '± Nota' });
      if (!r.ok) {
        Toast.show('⚠ Birgðir vistuðust EKKI: ' + r.villa);
        if (r.arekstur) { item.magn = r.birgdir == null ? null : r.birgdir; render(); }
        return;
      }
      newMagn = r.birgdir; saga = r.saga;
    } else {
      // Verkstæðisefni (birgdir-taflan).
      const r = item.uppruni === 'vorur'
        ? await SB.from('vorur').update({ birgdir: Math.round(newMagn) }).eq('id', item.id).select('id').maybeSingle()
        : await SB.from('birgdir').update({ magn: newMagn }).eq('id', item.id).select('id').maybeSingle();
      if (r.error || !r.data) { Toast.show('⚠ Birgðir vistuðust EKKI: ' + ((r.error && r.error.message) || 'engin röð uppfærð')); return; }
    }
    item.magn = newMagn;
    if (item.uppruni === 'vorur') { try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {} }
    Modal.close('modal-birgdir-nota');
    const sagaTxt = saga ? '' : ' (ekki skráð í söguna)';
    Toast.show((talidTxt !== '' ? `✓ Talið: ${newMagn} ${item.eining||'stk'}` : delta > 0 ? `✓ Bætt við ${delta} ${item.eining||'stk'}` : `✓ Dregið frá ${Math.abs(delta)} ${item.eining||'stk'}`) + sagaTxt);
    render();
    updateBadge();
  }

  function exportCsv() {
    const hdr = ['Nafn','Flokkur','Magn','Selt frá upphafi','Selt síðustu 30 daga','Lágmark','Eining','Kaupverð án VSK','Listaverð án VSK','Söluverð án VSK','Söluverð m/VSK','Álagning %','Birgir','Uppruni'];
    const rows = _items.map(i => [i.nafn, i.flokkur, i.magn == null ? '' : i.magn,
      i.uppruni === 'vorur' ? Math.round(i.selt) : '', i.uppruni === 'vorur' ? Math.round(i.selt30) : '',
      i.lagmark == null ? '' : i.lagmark, i.eining,
      i.verd_an_vsk == null ? '' : String(i.verd_an_vsk).replace('.', ','),
      i.lv == null ? '' : String(i.lv).replace('.', ','),
      i.sv == null ? '' : String(i.sv).replace('.', ','), medVsk(i) == null ? '' : medVsk(i),
      (Number(i.verd_an_vsk) > 0 && i.sv > 0) ? Math.round((i.sv - i.verd_an_vsk) / i.verd_an_vsk * 100) : '', i.birgi || '',
      i.uppruni === 'vorur' ? (i.flokkur === BRUNAKERFI ? 'Brunakerfi' : 'Vörur og þjónusta') : 'Verkstæði']
      .map(x => String(x).replace(/;/g, ',')).join(';'));
    const bom = '﻿';
    const csv = bom + hdr.join(';') + '\n' + rows.join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    // 18.09.2026: GEYMT gildi — skráarnafn, ekki notandatexti. Heldur YYYY-MM-DD;
    // skástrik í skráarnafni klippir nafnið í pósti/niðurhali
    // (vörður tools/audit-skraarnofn-dags.cjs).
    a.download = 'birgdir_' + new Date().toISOString().slice(0,10) + '.csv';
    a.click();
  }

  // ── Hook into App.switchView ──────────────────────────────────────────────
  document.addEventListener('view-shown', e => {
    if (e.detail === 'birgdir') load();
  });

  (function patchSwitchView() {
    if (typeof App==='undefined') { setTimeout(patchSwitchView,200); return; }
    if (App.switchView?._stockPatch) return;
    const orig = App.switchView.bind(App);
    App.switchView = function(v) {
      if (v==='birgdir') {
        document.querySelectorAll('.view').forEach(el=>el.classList.remove('active'));
        document.querySelectorAll('.vnav-btn').forEach(el=>el.classList.toggle('active', el.dataset.view==='birgdir'));
        const vEl = document.getElementById('view-birgdir');
        if (vEl) vEl.classList.add('active');
        document.dispatchEvent(new CustomEvent('view-shown',{detail:'birgdir'}));
        return;
      }
      orig(v);
    };
    App.switchView._stockPatch = true;
  })();

  window.Stock = {
    load, render, openNew, openEdit, saveItem, deleteItem, openNota, confirmNota, exportCsv, togglePanta, setjaSlod,
    _setFilter(v) { _filter=v; render(); },
    _setCat(v)    { _catFilter=v; geymaSiu(); render(); },
    _setGisk(v)   { _giskFilter=!!v; render(); },
    _setHam(v)    { if (!HAMIR.some(h => h[0] === v) && v !== PANTA_HAM && v !== INNFL_HAM && v !== SAMK_HAM && v !== PANT_HAM) return; _hamur=v; _catFilter=''; _lykil=''; geymaSiu(); render(); },
    _setLykil(v)  { _lykil = _lykil === v ? '' : v; _catFilter=''; _filter=''; _stada=''; render(); },
    _hamurIGlugga() { hamurIGlugga(document.getElementById('be-flokkur')?.value); },
    _setStada(v)  { _stada=v; geymaSiu(); render(); },
    _setSyn(v)    { setjaSyn(v); },
    // ★-listinn fyrir pantanir (575): handvirkt merkt eða undir lágmarki.
    _pantaListi() { setjaLagmork(); return _items.filter(erPanta).map(i => ({ k: i.k, id: i.id, uppruni: i.uppruni, nafn: i.nafn, birgi: i.birgi, magn: i.magn, lagmark: i.lagmark, verd: Number(i.verd_an_vsk) > 0 && !i.kvAaetlun ? Number(i.verd_an_vsk) : null })); },
    _lagmarkTillaga() {
      setjaLagmork();
      if (window.LagmarkTillaga) LagmarkTillaga.opna(_items.filter(i => i.uppruni === 'vorur'), async (breytingar) => {
        const patch = {};
        breytingar.forEach(b => { patch['v:' + b.id] = { lagmark: b.lagmark }; _metaLocal['v:' + b.id] = Object.assign({}, _metaLocal['v:' + b.id] || {}, { lagmark: b.lagmark }); });
        let ok = false;
        try { ok = !!(window.AppSettings && AppSettings.save && await AppSettings.save({ birgdir_meta: patch })); } catch (_) {}
        if (!ok) Toast.show('⚠ Vistaðist ekki á þjóni — reyndu aftur');
        render(); updateBadge();
        return ok;
      });
    },
    _syn()        { return synin(); },
    _opnaVoru(id) { if (window.VorurOgThjonusta && VorurOgThjonusta.opna) VorurOgThjonusta.opna(id); else if (window.App) App.switchView('vorur'); }
  };
  console.log('[stock-management] installed');
})();
/* === END STOCK MANAGEMENT === */
