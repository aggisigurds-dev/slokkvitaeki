'use strict';
// Features: Companies, Settings, Income

// Endurnýja á opnum prófíl má sækja kennitölu, hús og kort EINU SINNI.
// Venjuleg opnun má það ekki þegar gildið er þegar á færslunni.
// Hvert kall eyðir sínum lykli svo teikning sem keyrir tvisvar sæki ekki tvisvar.
window.__coMaEndurnyja = function (id, lykill) {
  var e = window.__coEndurnyja;
  if (!e || +e.id !== +id) return false;
  e.notad = e.notad || {};
  if (e.notad[lykill]) return false;
  e.notad[lykill] = true;
  return true;
};

var Companies = {
  list: [],
  render: function() {
    var el = document.getElementById('companies-main');
    if (!el) return;
    // HT-3.10 (03.10.2026, afköst): load() er kallað úr 153/114/146/360 við ræsingu og teiknaði þá ALLT gridið —
    // 1.217 spjöld + töfluna sem companieslist.js smíðar úr þeim = 28.000 hnútar — inn í sýn sem enginn sér, líka
    // þegar staðið er á Fyrirtæki í þjónustu. Mælt: DOM 49.000 hnútar, 174 fraus í 14 s við að sía spjöldin og hver
    // einasta vakt og stílumferð eftir það borgaði fyrir hnúta sem sjást ekki. Falin sýn er nú ekki teiknuð.
    // Listinn er teiknaður um leið og sýnin verður virk (_vaktaSyn hér fyrir neðan) — úr minni, án nýrrar sóknar.
    var _syn = document.getElementById('view-companies');
    if (_syn && !_syn.classList.contains('active')) { this._gridStale = true; this._vaktaSyn(_syn); return; }
    this._gridStale = false;
    var L = this.list;
    var html = '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">' +
      '<div><div style="font-size:19px;font-weight:600">Fyrirt\u00e6ki</div>' +
      '<div style="font-size:13px;color:var(--ink3)">' + L.length + ' skr\u00e1\u00f0</div></div>' +
      '<button class="btn btn-primary btn-sm" onclick="Companies.openNew()">+ N\u00fdtt fyrirt\u00e6ki</button></div>';
    if (!L.length) {
      html += '<div class="empty-state"><div class="es-icon">\ud83c\udfe2</div>' +
        '<div class="es-title">Engin fyrirt\u00e6ki</div>' +
        '<div class="es-sub">Smelltu \u00e1 \u201e+ N\u00fdtt fyrirt\u00e6ki\u201c</div></div>';
    } else {
      // 2026-05-08: Use the pre-built `DB.cache.unitsByClient` index for
      // O(1) lookup instead of scanning all units per company. At 456
      // companies × 3000 units this changes 1.36M iterations into 456
      // hash lookups.
      var _ubc = (DB.cache && DB.cache.unitsByClient) || {};
      // 24.12.2026 (afköst): companieslist.js felur spjöldin og sýnir töflu yfir ÖLL félögin úr Companies.list — aðeins þau
      // spjöld sem sjást í eitt augnablik á undan töflunni eru teiknuð (mælt fyrir: 1.372 spjöld = 22.000 hnútar sem enginn sá).
      html += '<div class="company-grid">' + (window.CompaniesListSpjold ? L.slice(0, window.CompaniesListSpjold) : L).map(function(c) {
        var units = _ubc[c.nafn] || [];
        // "Overdue" = active unit whose next inspection is in the past. Real status values
        // are 'active'/'geymsla'/etc. — there's no 'overdue' status string.
        var _today = new Date().toISOString().substring(0,10);
        var ov = units.filter(function(u) { return !taekiUrNotkun(u.status) && u.next_insp && u.next_insp < _today; }).length;
        var nafn = U.e(c.nafn);
        var simi = c.simi ? '<div class="company-meta">' + U.e(c.simi) + '</div>' : '';
        var addr = c.heimilisfang || c.heimilisFang || '';
        var hv = addr ? '<span class="company-stat">' + U.e(addr) + '</span>' : '';
        var badge = ov > 0 ? '<span class="st st-ov">' + ov + ' \u00fatrunnin</span>' : '<span class="st st-ok">\u00cd lagi</span>';
        return '<div class="company-card" onclick="Companies.openDetail(' + c.id + ')">' +
          '<div class="company-card-top">' +
            '<div class="company-initials">' + c.nafn.slice(0, 2).toUpperCase() + '</div>' +
            '<div style="flex:1;min-width:0"><div class="company-name">' + nafn + '</div>' + simi + '</div>' +
            badge +
          '</div>' +
          '<div class="company-card-bottom"><span class="company-stat"><strong>' + units.length + '</strong> t\u00e6ki</span>' + hv + '</div>' +
          '<div style="display:flex;gap:6px;margin-top:10px">' +
            '<button class="btn btn-outline btn-sm" onclick="event.stopPropagation();Companies.openDetail(' + c.id + ')">Sko\u00f0a t\u00e6ki</button>' +
            '<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();Companies.addUnit(' + c.id + ',\'' + nafn + '\')">+ T\u00e6ki</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    }
    this.currentId = null;
    el.innerHTML = html;
  },
  // HT-3.10: sýnin verður virk → teikna listann sem var sleppt meðan hún var falin. Ekki er hægt að treysta á load():
  // 431 (Uppfærsluborð) sleppir endursókn þegar listinn er í minni, og þá kallar enginn á render() — sýnin stæði auð
  // (mælt: 5 hnútar eftir smell á „Fyrirtæki"). Vaktin er óinngjöfuð og keyrir í sama verki og klasaskiptin, fyrir málun.
  // EKKI þegar verið er að opna prófíl: _openCompanySafe setur currentId í sama verki og það virkjar sýnina, svo
  // 1.217 spjöld eru aldrei smíðuð til þess eins að prófíllinn skrifi yfir þau augnabliki síðar.
  _vaktaSyn: function(el) {
    if (this._synVakt || !el) return;
    this._synVakt = true;
    var self = this;
    try {
      new (window.__NativeMutationObserver || MutationObserver)(function() {
        if (!self._gridStale || !el.classList.contains('active')) return;
        if (self.currentId != null || self._detailOpen()) return;
        try { Companies.render(); } catch (e) { console.warn('[Companies] teikning við opnun', e); }
      }).observe(el, { attributes: true, attributeFilter: ['class'] });
    } catch (_) { this._synVakt = false; }
  },
  _detailOpen: function(id) {
    var main = document.getElementById('companies-main');
    if (!main || !main.querySelector('.co-banner')) return false;
    if (id == null) return !!(this.currentId);
    return !!(main.querySelector('button[onclick*="Companies.openEdit(' + id + ')"]'));
  },
  // Tæki á OPNA prófílnum — ekki DB.cache.units sem heild (prófílsneið er
  // ekki alla töfluna). Auðkennið ræður; nafn aðeins sem varaleið.
  _taekiAProfill: function(c) {
    if (!c) return [];
    if (this.currentId === c.id && this._detailUnits) return this._detailUnits;
    var all = (window.DB && DB.cache && DB.cache.units) || [];
    return all.filter(function(u) {
      if (taekiUrNotkun(u.status)) return false;
      return (u.fyrirtaeki_id != null) ? (+u.fyrirtaeki_id === +c.id) : (u.client === c.nafn);
    });
  },
  opnaTeikningu: function(id) {
    id = +id;
    var c = (this.list || []).find(function(x) { return +x.id === id; });
    if (!c || !window.FloorPlan || typeof FloorPlan.open !== 'function') return;
    FloorPlan.load(id);
    FloorPlan.open(id, c.nafn, this._taekiAProfill(c));
  },
  // 21.09.2026 (afköst, mælt á lifandi): við EINA opnun á fyrirtækjaspjaldi kölluðu fjórir aðilar á load() í sömu andrá
  // (allir +0 ms) og hver sótti ALLA töfluna — 1.192 raðir × allar súlur × 4 = 8 netköll og ~2,5 s af sókn og þáttun.
  // Nú deila kallarar EINNI sókn ef hún hófst fyrir < 800 ms. Glugginn er vísvitandi þröngur: sá sem vistar breytingu og
  // kallar svo á load() má ekki fá sókn sem hófst FYRIR vistunina — 800 ms nær samtíma kallurum en ekki slíkri röð.
  load: function() {
    var self = this, nu = Date.now();
    if (self._loadP && (nu - (self._loadHofst || 0)) < 800) return self._loadP;
    self._loadHofst = nu;
    var p = self._loadInner();
    self._loadP = p;
    var hreinsa = function () { if (self._loadP === p) self._loadP = null; };
    p.then(hreinsa, hreinsa);
    return p;
  },
  _loadInner: async function() {
    // 2026-09-09 (Agnar: „enginn texti má nokkurntíma tínast"). ÁÐUR stóð hér
    // `this.list = []` þegar DB.online var ósatt. Companies.load() er kallað úr
    // mörgum áttum (patch 146 á 2 mín fresti, 147 eftir stofnun, ræsi-
    // skyndiminnið í 360 …) og lendi EITT slíkt kall áður en DB.loadAll hefur
    // náð sambandi þurrkaðist ALLUR listinn út — 1310 raðir → 0 — og hvert
    // einasta fyrirtækjaspjald, Allir viðskiptavinir, Rekstrarfélög, banner-
    // athugasemdin og afsláttar-uppflettingin las tóman lista. Textinn stóð
    // óhreyfður í grunninum en SÁST hvergi. Mælt í viðmótinu 09.09.2026:
    // DB.online=false + Companies.load() → Companies.list 1310 → 0.
    // Nú höldum við síðustu góðu mynd (og teiknum hana aftur) — tómur listi er
    // aðeins settur ef við HÖFÐUM aldrei neitt.
    //
    // OG: hliðið er nú `DB.sb` (er tengill til?) en EKKI `DB.online`. `DB.online`
    // verður satt fyrst ÞEGAR DB.loadAll hefur klárað fimm töflur; á meðan
    // (og alltaf ef sú hleðsla brestur — sbr. Supabase-504 06.09.2026) sagði
    // gamla hliðið „ekki sækja" þótt tengillinn virkaði fullkomlega. POS-
    // forsóknin í patch 114 notar `DB.sb` beint og skrifar SÍNAR TÓLF súlur í
    // Companies.list — svo í slíkri ræsingu stóð listinn MJÓR alla lotuna:
    // customer_base_id, status, review_note, tengiliður, postnumer, ovisst,
    // discount_tier_id … öll `undefined`. Mælt 09.09.2026: ræsing þar sem
    // DB.online var ósatt → Companies.list 1310 raðir en aðeins 12 súlur.
    if (!DB.sb) {
      if (!Array.isArray(this.list)) this.list = [];
      if (!this._detailOpen()) this.render();
      return;
    }
    // Page through — Supabase caps each response at 1000 rows.
    var nyr;
    try {
      nyr = await DB.fetchAll(function(from, to){ return DB.sb.from('fyrirtaeki').select('*').is('deleted_at', null).order('nafn').order('id').range(from, to); });  // .order('id') tiebreaker — samnefnd fyrirtæki mega ekki fella raðir milli síðna
    } catch (e) {
      // Sóknin brást (net/RLS/504). Höldum síðustu góðu mynd — aldrei blanka.
      console.warn('[Companies.load] sókn brást — held eldri lista (' + ((this.list && this.list.length) || 0) + '):', e && e.message || e);
      if (!Array.isArray(this.list)) this.list = [];
      if (!this._detailOpen()) this.render();
      return;
    }
    // 0 raðir úr VEL HEPPNAÐRI sókn er í reynd alltaf bilun (RLS/lykill), aldrei
    // raunveruleiki — `fyrirtaeki` er aldrei tómt. Að taka slíkt svar gilt blankar
    // allt viðmótið þegjandi. Höldum síðustu góðu mynd og gerum bilunina SÝNILEGA.
    if ((!nyr || !nyr.length) && Array.isArray(this.list) && this.list.length) {
      try { if (window.logProblem) window.logProblem('companies_load_tomt', 'fyrirtaeki skilaði 0 röðum en ' + this.list.length + ' voru í minni — hélt eldri lista'); } catch(_) {}
      console.warn('[Companies.load] 0 raðir úr grunni — held eldri lista (' + this.list.length + ')');
      if (!this._detailOpen()) this.render();
      return;
    }
    this.list = nyr;
    // 01.10.2026: load() er kallað úr 153/114/146/360 á meðan prófíllinn er opinn.
    // render() skrifar fyrirtækja-grid yfir #companies-main og stælir valinu —
    // listinn er uppfærður, spjaldið situr. 357 lýsir sama stuld.
    if (!this._detailOpen()) this.render();
  },
  openNew: function() {
    var ids = ['nf-nafn', 'nf-kt', 'nf-simi', 'nf-netfang', 'nf-heimilisfang', 'nf-tengiliður', 'nf-athugasemdir'];
    ids.forEach(function(id) { var el = document.getElementById(id); if (el) el.value = ''; });
    Modal.open('modal-nyfyrirtaeki');
  },
  submitNew: async function() {
    var nafn = ((document.getElementById('nf-nafn') || {}).value || '').trim();
    if (!nafn) { Toast.show('Sl\u00e1\u00f0u inn nafn'); return; }
    var g = function(id) { var el = document.getElementById(id); return el ? (el.value || '').trim() : ''; };
    // NB: column names must match the table exactly (lowercase `heimilisfang`,
    // and the id `nf-tengili\u00f0ur`/`nf-heimilisfang` from the modal). The old code
    // sent `heimilisFang` (capital F) which is not a column, so PostgREST
    // rejected every insert \u2014 yet the modal still closed and toasted "success",
    // which is why new companies "disappeared" without ever saving.
    var data = {
      nafn: nafn,
      kennitala: g('nf-kt'),
      simi: g('nf-simi'),
      netfang: g('nf-netfang'),
      'tengili\u00f0ur': g('nf-tengili\u00f0ur'),
      heimilisfang: g('nf-heimilisfang'),
      athugasemdir: g('nf-athugasemdir')
    };
    if (DB.online && DB.sb) {
      var r = await DB.sb.from('fyrirtaeki').insert(data).select().single();
      if (r.error) {
        // Keep the modal open so the half-filled form isn't lost.
        Toast.show('Villa vi\u00f0 vistun: ' + (r.error.message || r.error));
        console.error('[Companies.submitNew]', r.error);
        return;
      }
      this.list.push(r.data);
    } else {
      data.id = Date.now();
      this.list.push(data);
    }
    Modal.close('modal-nyfyrirtaeki');
    this.render();
    Toast.show('Fyrirt\u00e6ki skr\u00e1\u00f0: ' + nafn);
  },
  // The only manual refresh of this company's row and its units.
  // Does not page through every device in the database.
  endurnyja: async function(id) {
    id = +id;
    if (!id || !window.DB || typeof DB._primeCompany !== 'function') return;
    var btn = document.getElementById('_co-endurnyja');
    if (btn) { btn.disabled = true; btn.textContent = 'Sæki…'; }
    window.__coEndurnyja = { id: id, notad: {} };
    try {
      DB._companyFetched[id] = false;
      DB._companySlice = null;
      DB._companySliceId = 0;
      await DB._primeCompany(id, { force: true });
      try { if (window.__hakHopp) { __hakHopp.sidast = 0; __hakHopp.tegund = ''; } } catch (_) {}
      this._openedAt = 0;
      if (this.list && this.list.some(function(x) { return x && x.id === id; })) this.openDetail(id);
    } catch (e) {
      console.warn('[profill] endurnýja', e && e.message);
    } finally {
      var b2 = document.getElementById('_co-endurnyja');
      if (b2 && b2.textContent !== 'Endurnýja') { b2.disabled = false; b2.textContent = 'Endurnýja'; }
    }
  },
  openDetail: function(id) {
    var c = this.list.find(function(x) { return x.id === id; });
    if (!c) return;
    // 01.10.2026: _openCompanySafe + 235 hash + 357 hashchange kölluðu openDetail
    // á sama id þrisvar á ~300 ms — hvert kall rífur #companies-main og skrunar upp.
    // Sama félag sem þegar er á skjánum er ekki endurteiknað. v9/unit-save kemur
    // sekúndum síðar (eftir Vista) og fær þá ferska teikningu.
    if (this.currentId === id && this._openedAt && (Date.now() - this._openedAt) < 500 && this._detailOpen(id)) {
      return;
    }
    if (this._detailOpen(id) && window.__hakHopp && window.__hakHopp.skalSleppa && window.__hakHopp.skalSleppa()) {
      return;
    }
    this.currentId = id;
    this._openedAt = Date.now();
    this._detailUnits = null;
    // 2026-09-08: síaði AÐEINS á nafni. Tæki sem ber rétt `fyrirtaeki_id` en
    // staðnað `client` (endurnefnt félag — mælt á fid 1570) hvarf af prófílnum
    // þótt aðalyfirlitið teldi það. Notandinn hélt að vistun hefði mistekist og
    // stofnaði annað tæki: draugafærsla. Auðkennið ræður; nafnið er AÐEINS
    // varaleið fyrir raðir sem bera ekkert auðkenni, svo systkinastaður með
    // sama nafni dragist aldrei inn.
    // Úrelt tæki eru FARIN og eiga hvergi heima í úttektarlistanum — nafnasían
    // faldi þau áður fyrir slysni, auðkennis-sían gerir það ekki. Sama regla og
    // 129/168 nota (NONBILL) og audit-status-gildi ver.
    var units = ((window.DB && DB.cache && DB.cache.units) || []).filter(function(u) {
      if (taekiUrNotkun(u.status)) return false;
      return (u.fyrirtaeki_id != null) ? (u.fyrirtaeki_id === c.id) : (u.client === c.nafn);
    });
    this._detailUnits = units;
    var el = document.getElementById('companies-main');
    var nafn = U.e(c.nafn);
    var kt = c.kennitala ? U.e(c.kennitala) : '';
    var addr = U.e(c.heimilisFang || c.heimilisfang || '');
    // 2026-09-16 (ósk Agnars): pinninn og heimilisfangið opna Google Maps á staðnum,
    // eins og síminn og netfangið hér fyrir neðan opna síma og póst. ATH: `addr` er
    // þegar HTML-varið með U.e og má því ekki fara í slóð — fyrirspurnin notar hráa
    // heimilisfangið. „, Ísland" er bætt við þegar landið vantar, svo Google rugli
    // ekki saman götum með sama nafni erlendis.
    var addrHreint = String(c.heimilisFang || c.heimilisfang || '').trim();
    var addrMaps = addrHreint
      ? 'https://www.google.com/maps/search/?api=1&amp;query=' +
        encodeURIComponent(/ísland|iceland/i.test(addrHreint) ? addrHreint : addrHreint + ', Ísland')
      : '';
    // 2026-09-16 (ósk Agnars): lítil merki við kennitöluna opna uppflettingarnar sem hann
    // slær annars inn í höndunum — Keldan (fjárhagur), 1819 (símanúmer, opnunartími,
    // netfang) og Fyrirtækjaskrá Skattsins (skráð heimilisfang, forráðamaður).
    // Keldan og Fyrirtækjaskrá eru AÐEINS fyrir félög: kennitala félags ber dag + 40, svo
    // fyrstu tveir stafirnir eru 41 eða hærri. Einstaklingur fengi hlekk sem endar í 404.
    // 1819 er símaskrá og á við hvort tveggja.
    var ktTolur = String(c.kennitala || '').replace(/\D/g, '');
    // 16.12.2026: staðarnúmerið (sama og fer á Payday sem „kt nr. N“) — aðeins þegar kennitalan á fleiri en einn stað.
    var stadurNr = '';
    if (c.stadur_nr != null && ktTolur.length === 10 && (+c.stadur_nr > 1 || (Companies.list || []).some(function (x) {
      return x.id !== c.id && String(x.kennitala || '').replace(/\D/g, '') === ktTolur;
    }))) stadurNr = ' <span class="co-banner-nr">nr. ' + (+c.stadur_nr) + '</span>';
    var ktMerki = '';
    if (ktTolur.length === 10) {
      var ktStrik = ktTolur.slice(0, 6) + '-' + ktTolur.slice(6);
      var erFelag = +ktTolur.slice(0, 2) >= 41;
      var ktHlekkur = function (slod, texti, titill, bakgr) {
        return '<a href="' + slod + '" target="_blank" rel="noopener" title="' + titill + '"' +
          ' style="display:inline-flex;align-items:center;justify-content:center;height:15px;padding:0 4px;' +
          'border-radius:3px;background:' + bakgr + ';color:#fff;font:800 9.5px/1 system-ui,sans-serif;' +
          'margin-left:5px;text-decoration:none;vertical-align:middle">' + texti + '</a>';
      };
      if (erFelag) ktMerki += ktHlekkur('https://keldan.is/Fyrirtaeki/Yfirlit/' + ktTolur,
        'K', 'Keldan — fjárhagsupplýsingar og ársreikningar', '#123a6b');
      ktMerki += ktHlekkur('https://1819.is/?q=' + ktStrik,
        '1819', '1819 — símanúmer, opnunartími, vefsíða og netfang', '#1c5975');
      if (erFelag) ktMerki += ktHlekkur('https://www.skatturinn.is/fyrirtaekjaskra/leit/kennitala/' + ktTolur,
        'FS', 'Fyrirtækjaskrá Skattsins — skráð heimilisfang og forráðamaður', '#3f5161');
    }
    var simi = c.simi ? U.e(c.simi) : '';
    var netfang = c.netfang ? U.e(c.netfang) : '';
    // Inspection-month chip for the banner (from the visit-date helper if present).
    var inspBadge = '';
    try {
      var _vd = (window.SlokkVisitDate && SlokkVisitDate.get) ? SlokkVisitDate.get(c.id) : null;
      if (_vd && _vd.manudur && !_vd.sjalf) inspBadge = '📅 Skoðun: ' + U.e(_vd.manudur);
    } catch (_e) {}
    // 2026-05-19: redesigned header \u2014 company name gets its own line at
    // the top (no longer squeezed next to a row of 8 action buttons),
    // info chips below, then a clean wrap-friendly action bar. Patches
    // 91 (Mikilv\u00e6gt), 154 (Ey\u00f0a), 123 (\u00dattektarsk\u00fdrsla), 73 (M\u00f6rg t\u00e6ki),
    // 137 (Merkja sko\u00f0un) inject into the action bar via the existing
    // selectors so nothing needs re-wiring.
    var html =
      // Top bar: back button on its own line
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px">' +
        '<button class="btn btn-ghost btn-sm" onclick="App.switchView(\'arsskodun\')" style="padding:6px 12px;display:inline-flex;align-items:center;gap:4px">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px"><polyline points="15 18 9 12 15 6"/></svg>' +
          ' Til baka' +
        '</button>' +
        '<div style="display:flex;gap:6px;align-items:center">' +
          '<button type="button" class="btn btn-outline btn-sm" id="_co-endurnyja" data-co-endurnyja="1" onclick="Companies.endurnyja(' + c.id + ')" style="padding:4px 10px;font-size:12px">Endurnýja</button>' +
          '<button class="btn btn-outline btn-sm" onclick="Companies.openEdit(' + c.id + ')" style="padding:6px 12px;display:inline-flex;align-items:center;gap:5px">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
            ' Breyta' +
          '</button>' +
        '</div>' +
      '</div>' +

      // Header banner (v6 design \u2014 dark theme-aware gradient + monogram).
      // Styled by patch 223 (.co-banner*); adapts to the active \u2699\ufe0f \u00datlit theme.
      '<div class="co-banner">' +
        '<div class="co-banner-id">' +
          '<div class="co-banner-mono">' + c.nafn.slice(0, 2).toUpperCase() + '</div>' +
          '<div style="min-width:0">' +
            '<div class="co-banner-name" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' + nafn + ((window.RekstrarfelagBadge && (c.customer_base_id != null || c.kennitala)) ? RekstrarfelagBadge.html(c.kennitala, c.customer_base_id) : '') + '</div>' +
            (kt ? '<div class="co-banner-kt">kt. ' + kt + stadurNr + ktMerki + '</div>' : '') +
            '<div class="co-banner-facts">' +
              (addr    ? '<span><a href="' + addrMaps + '" data-adr-maps="1" target="_blank" rel="noopener" title="Opna heimilisfangi\u00f0 \u00ed Google Maps">\ud83d\udccd <b>' + addr + '</b></a></span>' : '') +
              (simi    ? '<span>\ud83d\udcde <a href="tel:' + simi + '">' + simi + '</a></span>' : '') +
              (netfang ? '<span>\u2709 <a href="mailto:' + netfang + '">' + netfang + '</a></span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        // Right side: optional inspection badge + an always-editable banner
        // note (black box, white letters) that saves immediately (patch:
        // 2026-06-26). Stored in fyrirtaeki.banner_note.
        '<div class="co-banner-right">' +
          (inspBadge ? '<span class="co-banner-badge">' + inspBadge + '</span>' : '') +
          '<textarea class="co-banner-note" placeholder="✍ Athugasemd…" rows="2" ' +
            'oninput="Companies.onBannerNoteInput(' + c.id + ', this.value)" ' +
            'onblur="Companies.saveBannerNote(' + c.id + ', this.value)" ' +
            'style="background:#000;color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:8px;' +
            'padding:7px 10px;font-size:12.5px;line-height:1.35;width:210px;max-width:48vw;min-height:44px;' +
            'resize:vertical;font-family:inherit;outline:none;box-shadow:0 1px 4px rgba(0,0,0,.45);">' +
            U.e(c.banner_note || '') +
          '</textarea>' +
        '</div>' +
      '</div>' +

      // Action bar (patches 102/91/154/137/73/123 etc. inject into this row).
      // 2026-05-19: data-co-id makes the row addressable independently of
      // the Companies.openEdit button (which lives in the top bar now).
      '<div data-co-id="' + c.id + '" style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:18px">' +
        // Hidden anchor button \u2014 patches that derive co_id from a
        // Companies.openEdit onclick handler (e.g. patch 102) still find
        // it here without showing a duplicate visible button.
        '<button class="_co-edit-anchor" type="button" onclick="Companies.openEdit(' + c.id + ')" style="display:none">edit anchor</button>' +
        '<button class="btn btn-primary btn-sm" onclick="Companies.addUnit(' + c.id + ',\'' + nafn + '\')">+ B\u00e6ta vi\u00f0 t\u00e6ki</button>' +
        // 29.10.2026 (patch 490): sk\u00fdr lei\u00f0 til a\u00f0 b\u00e6ta vi\u00f0 n\u00fdjum sta\u00f0 (verksta\u00f0) \u00e1 S\u00d6MU kennit\u00f6lu \u2014 \u00ed sta\u00f0 \u00feess a\u00f0
        // stofna n\u00fdtt fyrirt\u00e6ki. S\u00fdnir sta\u00f0ina sem eru til og varar vi\u00f0 heimilisfangi sem er \u00feegar skr\u00e1\u00f0.
        (c.kennitala ? '<button class="btn btn-outline btn-sm" type="button" title="B\u00e6ta vi\u00f0 n\u00fdjum sta\u00f0 (verksta\u00f0) \u00e1 s\u00f6mu kennit\u00f6lu" onclick="window.Companies&&Companies.nyrStadur&&Companies.nyrStadur(' + c.id + ')">\uff0b N\u00fdr sta\u00f0ur</button>' : '') +
        // 2026-05-31: opens the main "\u00dej\u00f3nustusamningur" template (patch 94)
        // pre-filled with this company's nafn/kt/heimilisfang.
        '<button class="btn btn-outline btn-sm" onclick="window.DocTemplates&&DocTemplates.openForCompany(' + c.id + ')">\ud83d\udcd1 \u00dej\u00f3nustusamningur</button>' +
        '<button class="btn btn-outline btn-sm" onclick="Companies.opnaTeikningu(' + c.id + ')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg> Teikning</button>' +
      '</div>';
    // Keep the legacy info-grid empty (kept for other patches that
    // selectorize into it). S\u00edmi + netfang already shown in the card above.
    html += '<div class="info-grid" style="display:none"></div>';
    html += '<div class="uttekt-cols"><div class="uttekt-col-l">';
    html += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">' +
      '<span style="font-size:14px;font-weight:600">Sl\u00f6kkvit\u00e6ki (' + units.length + ')</span>' +
      '</div>';
    if (window.UttektTaeki && UttektTaeki.buildHtml) {
      // v6 design (patch 224): grouped two-column rows, wired to the same
      // UnitServicePicker billing choices the cost panel reads.
      // 24.11.2026: alltaf teikna .ut-list — líka með 0 tæki. Annars birtist aðeins
      // „Engin tæki skráð…" og „+ Bæta við tæki" hverfur: 404 setur umboðstakkann í
      // Úttekt-hausinn, en upprunalega takkaröðin (features.js data-co-id) er flokkuð
      // undir „Aðrar þjónustur" í prófílnum (500) þegar félagið á kennitölu.
      html += UttektTaeki.buildHtml(c.id, units);
    } else if (!units.length) {
      html += '<div class="empty-state" style="padding:24px"><div class="es-sub">Engin t\u00e6ki skr\u00e1\u00f0 fyrir \u00feetta fyrirt\u00e6ki</div></div>';
    } else {
      html += '<div class="tcard"><table class="dtbl"><thead><tr>' +
        '<th>Ra\u00f0n\u00famer</th><th>Tegund</th><th>Sta\u00f0setning</th><th>N\u00e6sta sko\u00f0un</th><th>Sta\u00f0a</th><th></th>' +
        '</tr></thead><tbody>';
      units.forEach(function(u) {
        html += '<tr>' +
          '<td><span class="ser">' + U.e(u.serial) + '</span></td>' +
          '<td>' + U.e(u.type) + '</td>' +
          '<td>' + U.e(u.location || '') + '</td>' +
          '<td>' + U.fd(u.next_insp) + '</td>' +
          '<td>' + Companies._unitStatusSelect(u) + '</td>' +
          '<td><button class="btn btn-ghost btn-sm" onclick="Field.openInspect(DB.getUnit(' + u.id + '))" title="Skr\u00e1 sko\u00f0un">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px"><polyline points="20 6 9 17 4 12"/></svg>' +
          '</button>' +
          '<button class="btn btn-ghost btn-sm" onclick="Print.showQR(DB.getUnit(' + u.id + '))" title="Prenta QR">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px"><path d="M4 6V4h2"/><path d="M4 18v2h2"/><path d="M20 6V4h-2"/><path d="M20 18v2h-2"/><line x1="4" y1="12" x2="20" y2="12"/></svg>' +
          '</button></td>' +
        '</tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div><div class="uttekt-col-r" id="_ctc-slot"></div></div>';
    el.innerHTML = html;
    // Kennitalan og heimilisfangið eru þegar á færslunni og teiknuð hér að ofan.
    // 01.10.2026 (Agnar: „hvaðan er verið að flétta kennitölu húsi og korti“ /
    // „húsið er ekkert að fara færa sig“): /api/kt-lookup er ekki kallað við opnun.
    // Skráningarlína úr localStorage (ktskra3) er sýnd ef hún er til. Ný uppfletting
    // fer aðeins út þegar ýtt er á Endurnýja á þessum prófíl.
    (function (kt, rot, okkarAdr, coId) {
      if (!kt) return;
      // UTGAFA hækkar þegar kt-lookup fer að skila fleiri reitum. Hún þarf að vera bæði í
      // geymslulyklinum OG í fyrirspurninni: 16.09 var aðeins fyrirspurnin útgáfumerkt og þá
      // sat gamla svarið eftir í localStorage — línan sýndi áfram bara heimilisfangið.
      var UTGAFA = 3;
      var lykill = 'ktskra' + UTGAFA + ':' + kt;
      try {
        localStorage.removeItem('ktadr:' + kt);      // eldri lyklar — aðeins heimilisfang
        localStorage.removeItem('ktskra:' + kt);
        for (var eldri = 2; eldri < UTGAFA; eldri++) localStorage.removeItem('ktskra' + eldri + ':' + kt);
      } catch (_) {}
      // Samanburður sem þolir þágufall: gatan (5 stafir) + allar tölur. „Fjarðargötu 17 220
      // Hafnarfirði" og „Fjarðargötu 17, 220 Hafnarfjörður" gefa bæði fjarð|17-220.
      var stafir = function (s) {
        s = String(s || '').toLowerCase();
        var ord = (s.match(/[a-záðéíóúýþæö]+/g) || [])[0] || '';
        return ord.slice(0, 5) + '|' + (s.match(/\d+/g) || []).join('-');
      };
      var syna = function (d) {
        if (!d) return;
        var adr = d.heimilisfang_full || '';
        // 18.09.2026 (Agnar, Árskógar 6-8): húsfélög í umsjón eru skráð „b.t." (berist til)
        // umsjónaraðilans hjá fyrirtækjaskrá — heimilisfangið þar er skrifstofa Eignareksturs
        // (Krókhálsi 5a), EKKI húsið. Uppflettingin er á kennitölunni og er rétt; það er
        // SKRÁNINGIN sem vísar á umsjónaraðilann. Þá má hvorki senda Google-pinnann þangað né
        // flagga misræmi — okkar heimilisfang er húsið sjálft og það ræður.
        var bt = String(d.bt_adili || '').trim();
        var a = rot.querySelector('a[data-adr-maps]');
        if (a && adr && !bt) {
          a.href = 'https://www.google.com/maps/search/?api=1&query=' +
            encodeURIComponent(/ísland|iceland/i.test(adr) ? adr : adr + ', Ísland');
          a.title = 'Opna í Google Maps — skráð hjá fyrirtækjaskrá: ' + adr;
        }
        var fetur = rot.querySelector('.co-banner-facts');
        if (!fetur || rot.querySelector('.co-banner-skra')) return;
        var bitar = [];
        if (adr) bitar.push('🏛 ' + (bt ? 'b.t. ' + bt + ' · ' : '') + adr);
        if (d.rekstrarform) bitar.push(d.rekstrarform);
        if (d.stofnad) bitar.push('skráð ' + d.stofnad);
        if (d.isat && d.isat.length) bitar.push(d.isat[0]);
        if (d.forradamenn && d.forradamenn.length) bitar.push(d.forradamenn.join(' · '));
        // Afskráð félag hefur ENGA heimilisfangsröð í skránni (mælt á Bílanaust 411112-0390),
        // svo línan má ekki hanga á bitunum einum — staðan ein og sér verður að birtast.
        if (!bitar.length && !(d.stada && d.stada.length)) return;
        var lina = document.createElement('div');
        lina.className = 'co-banner-skra';
        // 18.09.2026 (Agnar: „prófíllinn voða gjarn á því að liðast til ef það kemur löng lína á
        // skattaskráningunni. hún má frekar fara niður á við í fleiri línur"). Línan var EINN
        // textahnútur → eitt óbrjótanlegt flex-atriði sem breikkaði dálkinn og ýtti myndinni og
        // reitunum til hægri. Nú er hver biti sitt atriði (brotnar milli bita og innan þeirra)
        // og línan má aldrei verða breiðari en dálkurinn.
        lina.style.cssText = 'margin-top:5px;font-size:11.5px;color:rgba(255,255,255,.72);' +
          'display:flex;flex-wrap:wrap;gap:2px 12px;align-items:center;' +
          'max-width:min(100%,560px);min-width:0;line-height:1.45';
        bitar.forEach(function (b, i) {
          var sp = document.createElement('span');
          sp.textContent = (i ? '· ' : '') + b;
          sp.style.cssText = 'min-width:0;overflow-wrap:anywhere;white-space:normal';
          lina.appendChild(sp);
        });
        // Afskráð eða gjaldþrota félag — rautt og fremst. Slíkt félag á ekki að fá reikning.
        if (d.stada && d.stada.length) {
          var stadaFlagg = document.createElement('span');
          stadaFlagg.textContent = '⛔ ' + d.stada.join(' · ');
          stadaFlagg.title = 'Staða hjá fyrirtækjaskrá' + (d.bt_adili ? '\n' + d.bt_adili : '');
          stadaFlagg.style.cssText = 'background:rgba(239,68,68,.22);color:#fecaca;' +
            'border:1px solid rgba(239,68,68,.5);border-radius:999px;padding:1px 9px;font-weight:700';
          lina.insertBefore(stadaFlagg, lina.firstChild);
        }
        if (adr && okkarAdr && !bt && stafir(adr) !== stafir(okkarAdr)) {
          var flagg = document.createElement('span');
          flagg.textContent = '⚠';   // 18.09.2026 (Agnar): aðeins þríhyrningurinn — skýringin er í tooltip
          flagg.title = 'Stemmir ekki við okkar heimilisfang\nFyrirtækjaskrá: ' + adr + '\nHjá okkur: ' + okkarAdr;
          flagg.style.cssText = 'background:rgba(251,191,36,.18);color:#fde68a;' +
            'border:1px solid rgba(251,191,36,.35);border-radius:999px;padding:1px 8px;font-weight:600;cursor:help';
          lina.appendChild(flagg);
        }
        fetur.parentNode.insertBefore(lina, fetur.nextSibling);
      };
      try {
        var geymt = JSON.parse(localStorage.getItem(lykill) || 'null');
        if (geymt && geymt.d) syna(geymt.d);
      } catch (_) {}
      // Kennitalan er þegar á færslunni. Ekki sækja Skattinn við opnun.
      if (!window.__coMaEndurnyja(coId, 'kt')) return;
      // `skra`-talan er útgáfa reitanna sem við lesum. Svarið ber Cache-Control max-age=86400,
      // svo vafri sem sótti kennitöluna fyrir viðbótina fengi annars gamla svarið í sólarhring
      // (það gerðist 16.09: línan sýndi bara heimilisfangið). Hækkaðu töluna þegar kt-lookup
      // fer að skila fleiri reitum.
      var bid = (window.__ktBid = window.__ktBid || {});
      delete bid[lykill];
      bid[lykill] = fetch('/api/kt-lookup?kt=' + kt + '&skra=' + UTGAFA)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || d.error) return null;
          try { localStorage.setItem(lykill, JSON.stringify({ d: d, t: Date.now() })); } catch (_) {}
          return d;
        })
        .catch(function () { return null; });
      bid[lykill].then(function (d) { if (d) syna(d); });
    })(ktTolur, el, addrHreint, c.id);

    // ── Skýrslupunktar ────────────────────────────────────────────────────────
    // 2026-09-16 (ósk Agnars: „jafnvel góða punkta sem eru í skýrslunum sem gefa góða mynd").
    // `uttekt_skyrsla_lines` geymir það sem lesið var úr úttektarskýrslunum: flokk, fjölda og
    // hvort allt var í lagi — 470 staðir, árin 2023–2026. VARÚÐ: 1001 af 1078 línum eru aðeins
    // lyklaðar á `customer_base_id` og 14 base eiga fleiri en einn virkan stað. Slík lína er því
    // birt AÐEINS þegar baseið á einn stað — annars lenti skýrsla systurstaðar á röngum prófíl.
    (function (co, rot) {
      try {
        if (!co || !window.DB || !DB.sb) return;
        var fid = co.id, base = co.customer_base_id || null;
        // 04.10.2026 (HT-3.10, fundið við mælingu): systkinin voru talin í Companies.list — en við RÆSINGU á
        // #company/<id> geymir listinn aðeins sneiðina (EINA röð), svo talan varð 1 og base-lyklaðar línur birtust þótt
        // baseið eigi fleiri staði. Mælt á 1612 (Bílabúð Benna - Fiskislóð, base 868 = tveir staðir: 532 og 1612):
        // borðinn sýndi „Skýrsla 2023: 8× Léttvatn …" við beina hleðslu en ekki þegar prófíllinn var opnaður úr listanum.
        // Sé listinn ekki heill er spurt grunninn; bregðist það er gert ráð fyrir fleiri stöðum (aldrei sýna skýrslu
        // systurstaðar). Sama slóð og 286 sækir hvort eð er, svo þetta er ekki aukakall.
        // 14.10.2026 (Agnar: „3" — hopp í síma): línan kom ~0,5 s eftir teikningu, líka við endurkomu á sama prófíl
        // (sótt upp á nýtt í hvert sinn), og hausinn stækkaði um eina línu (CLS 0,013–0,016). Allar línurnar (~1.080)
        // eru nú sóttar EINU sinni í bakgrunni; sé minnið komið er línan teiknuð í SAMA tifi og borðinn. Ferska sóknin
        // fyrir félagið keyrir áfram og uppfærir línuna á sama hnút ef eitthvað breyttist (ný skýrsla á meðan).
        var SL = Companies._saekjaSkyrslulinur();
        var DALKAR = Companies._SKYRSLU_DALKAR;
        var teikna = function (systkini) {
        var sia = 'fyrirtaeki_id.eq.' + fid + (base && systkini <= 1 ? ',customer_base_id.eq.' + base : '');
        var byggja = function (radir) {
            if (!radir.length || !rot.isConnected) return;
            var ar = Math.max.apply(null, radir.map(function (x) { return +x.year || 0; }));
            var nu = radir.filter(function (x) { return +x.year === ar && (x.fyrirtaeki_id === fid || !x.fyrirtaeki_id); });
            if (!nu.length) return;
            var hlutar = nu.map(function (x) { return (x.cnt ? x.cnt + '× ' : '') + (x.category_label || x.category || '?'); });
            var ekki = nu.filter(function (x) { return String(x.in_order).toLowerCase() === 'no' || x.in_order === false; }).length;
            var texti = '📋 Skýrsla ' + ar + ': ' + hlutar.join(' · ');
            var flaggTexti = ekki ? '⚠ ' + ekki + ' ekki í lagi' : '✓ allt í lagi';
            var til = rot.querySelector('.co-banner-skyrsla');
            if (til) {
              // Sama hnútur — aðeins uppfærður ef textinn breyttist (STÖÐUGT VIÐMÓT, regla 3).
              if (til.dataset.sig !== texti + '|' + flaggTexti) { til.firstChild.nodeValue = texti; til.lastChild.textContent = flaggTexti; til.dataset.sig = texti + '|' + flaggTexti; }
              return;
            }
            var lina = document.createElement('div');
            lina.className = 'co-banner-skyrsla';
            lina.style.cssText = 'margin-top:5px;font-size:11.5px;color:rgba(255,255,255,.72);' +
              'display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center';
            lina.textContent = texti;
            lina.dataset.sig = texti + '|' + flaggTexti;
            var flagg = document.createElement('span');
            flagg.textContent = flaggTexti;
            flagg.style.cssText = 'border-radius:999px;padding:1px 8px;font-weight:600;' + (ekki
              ? 'background:rgba(251,191,36,.18);color:#fde68a;border:1px solid rgba(251,191,36,.35)'
              : 'background:rgba(34,197,94,.16);color:#bbf7d0;border:1px solid rgba(34,197,94,.3)');
            lina.appendChild(flagg);
            var eftir = rot.querySelector('.co-banner-skra') || rot.querySelector('.co-banner-facts');
            if (eftir && eftir.parentNode) eftir.parentNode.insertBefore(lina, eftir.nextSibling);
            // 12.10.2026 (hopp): 405 flytur línuna í haus borðans — strax, ekki í næsta tifi (línan stóð ~80 ms í
            // staðreyndunum og ýtti öllu 49 px niður og upp aftur).
            if (window.Efsta405 && Efsta405.scope()) { try { Efsta405.tick(); } catch (_) {} }
        };
        if (SL.allar) {
          byggja(SL.allar.filter(function (x) { return x.fyrirtaeki_id === fid || (base && systkini <= 1 && x.customer_base_id === base); })
            .sort(function (a, b) { return (+b.year || 0) - (+a.year || 0); }).slice(0, 80));
        }
        DB.sb.from('uttekt_skyrsla_lines')
          .select(DALKAR)
          .or(sia).order('year', { ascending: false }).limit(80)
          .then(function (r) { byggja((r && r.data) || []); }, function () {});
        };
        var listi = Companies.list || [];
        // 14.10.2026: mjór listi (114) ber ekki customer_base_id — þá taldist 0 systkini og skýrsla systurstaðar gat
        // lent á þessum prófíl. Listinn er aðeins notaður sé röðin hér breið.
        var rodHer = listi.find(function (x) { return +x.id === +fid; });
        if (!base) teikna(1);
        else if (listi.length >= 100 && rodHer && ('customer_base_id' in rodHer)) teikna(listi.filter(function (x) { return x.customer_base_id === base; }).length);
        else DB.sb.from('fyrirtaeki').select('id').eq('customer_base_id', base).is('deleted_at', null)
          .then(function (r) { teikna((r && !r.error && r.data) ? r.data.length : 2); }, function () { teikna(2); });
      } catch (_) {}
    })(c, el);
  },
  // 14.10.2026: allar skýrslulínur (uttekt_skyrsla_lines, ~1.080 raðir) í minni — sjá Skýrslupunkta í openDetail.
  // Sótt einu sinni (í bakgrunni eftir ræsingu eða við fyrstu opnun prófíls); brestur sóknin er reynt aftur næst.
  _SKYRSLU_DALKAR: 'year,category,category_label,cnt,in_order,fyrirtaeki_id,customer_base_id',
  _skyrslulinur: null,
  _saekjaSkyrslulinur: function () {
    var SL = this._skyrslulinur || (this._skyrslulinur = { allar: null, p: null });
    var D = this._SKYRSLU_DALKAR;
    if (!SL.p && window.DB && DB.sb && typeof DB.fetchAll === 'function') {
      SL.p = Promise.resolve(DB.fetchAll(function (fra, til) { return DB.sb.from('uttekt_skyrsla_lines').select(D).order('id').range(fra, til); }))
        .then(function (allar) { SL.allar = Array.isArray(allar) ? allar : null; if (!SL.allar) SL.p = null; }, function () { SL.p = null; });
    }
    return SL;
  },
  // Banner note (the black box in the company header) — saves immediately.
  // oninput debounces ~500ms; onblur flushes. Writes fyrirtaeki.banner_note
  // and keeps the in-memory list row in sync so re-renders show the text.
  // 25.09.2026 (Agnar: „mjög mikilvægar nótur — sami texti á báðum stöðum, samstillt, vistast alltaf"):
  // athugasemdin er EIN — banner_note = plan_note (Ferðanóta á Ársskoðun) í gagnagrunns-kveikju. Hér:
  //  • misheppnuð vistun er SÝNILEG (rauður rammi + logProblem) og minnið ekki uppfært, svo næsta blur reynir aftur;
  //  • óvistuð innsláttur (500 ms bið) er vistaður þegar síðunni er lokað (pagehide);
  //  • vistun tilkynnir 'fyrirtaeki-nota' svo Ársskoðun/Verkstæði sýni nýja textann strax.
  _bnTimers: {},
  _bnPending: {},
  onBannerNoteInput: function(id, value) {
    var self = this;
    clearTimeout(this._bnTimers[id]);
    this._bnPending[id] = value;
    this._bnTimers[id] = setTimeout(function() { self.saveBannerNote(id, value); }, 500);
  },
  saveBannerNote: function(id, value) {
    clearTimeout(this._bnTimers[id]);
    delete this._bnPending[id];
    var c = this.list.find(function(x) { return x.id === id; });
    var val = (value == null ? '' : String(value)).trim();
    if (c && (c.banner_note || '') === val) return; // no change → skip write
    function merkja(villa) {
      document.querySelectorAll('#companies-main .co-banner-note').forEach(function(ta) {
        ta.style.outline = villa ? '2px solid #dc2626' : '';
        if (villa) ta.title = 'Athugasemdin vistaðist EKKI — smelltu úr reitnum til að reyna aftur'; else ta.removeAttribute('title');
      });
    }
    function villa(e) {
      console.warn('banner_note save', e);
      merkja(true);
      try { if (window.logProblem) window.logProblem('banner_note_save_failed', 'co ' + id); } catch (_) {}
    }
    try {
      DB.sb.from('fyrirtaeki').update({ banner_note: val || null, plan_note: val || null }).eq('id', id)
        .then(function(r) {
          if (r && r.error) { villa(r.error); return; }
          if (c) { c.banner_note = val; c.plan_note = val; }
          merkja(false);
          try { document.dispatchEvent(new CustomEvent('fyrirtaeki-nota', { detail: { id: id, texti: val, uppruni: 'features' } })); } catch (_) {}
        }, villa);
    } catch (e) { villa(e); }
  },
  // 2026-06-11: stable per-tæki status dropdown rendered as part of the
  // canonical company-detail HTML (was previously bolted on by a 2s
  // setInterval in 00-legacy, which flickered/was wiped on every re-render).
  // 'onytt'/'geymsla'/'urelt' fall out of the bill below (patch 129 only
  // counts status='active').
  _STATUS_STYLE: {
    active:    { bg: '#dcfce7', fg: '#166534', label: '✓ Virkt' },
    i_vinnslu: { bg: '#fef3c7', fg: '#92400e', label: '⏳ Í vinnslu' },
    geymsla:   { bg: '#dbeafe', fg: '#1e40af', label: '📦 Í geymslu' },
    urelt:     { bg: '#fee2e2', fg: '#b91c1c', label: '♻ Úrelt' },
    onytt:     { bg: '#fecaca', fg: '#991b1b', label: '🚫 Ónýtt' }
  },
  _normStatus: function(s) {
    var c = String(s == null ? '' : s).toLowerCase();
    if (c === 'onytt' || c === 'ónýtt') return 'onytt';
    if (c === 'geymsla' || c === 'í geymslu' || c === 'i_geymslu' || c === 'i geymslu') return 'geymsla';
    if (c === 'urelt' || c === 'úrelt') return 'urelt';
    if (c === 'i_vinnslu' || c === 'í vinnslu' || c === 'i vinnslu') return 'i_vinnslu';
    return 'active'; // active / ok / null all show (and bill) as virkt
  },
  _unitStatusSelect: function(u) {
    var val = Companies._normStatus(u.status);
    var st = Companies._STATUS_STYLE[val] || Companies._STATUS_STYLE.active;
    var order = ['active', 'i_vinnslu', 'geymsla', 'urelt', 'onytt'];
    var opts = order.map(function(k) {
      return '<option value="' + k + '"' + (k === val ? ' selected' : '') + '>' +
        Companies._STATUS_STYLE[k].label + '</option>';
    }).join('');
    return '<select class="_pm_status_sel _co-status" data-uid="' + u.id + '" ' +
      'onchange="Companies.setUnitStatus(this,' + u.id + ')" ' +
      'style="padding:3px 7px;border:1px solid ' + st.bg + ';background:' + st.bg + ';color:' + st.fg +
      ';border-radius:5px;font:inherit;font-size:11px;font-weight:600;cursor:pointer">' + opts + '</select>';
  },
  setUnitStatus: function(sel, id) {
    var v = sel.value;
    var st = Companies._STATUS_STYLE[v] || Companies._STATUS_STYLE.active;
    sel.style.background = st.bg; sel.style.borderColor = st.bg; sel.style.color = st.fg;
    var tr = sel.closest('tr'); if (tr) tr.style.opacity = (v === 'active') ? '1' : '0.55';
    DB.sb.from('uttaeki').update({ status: v }).eq('id', id).then(function(r) {
      if (r.error) { alert('Villa við að vista stöðu: ' + r.error.message); return; }
      var u = DB.cache && DB.cache.units && DB.cache.units.find(function(x) { return x.id === id; });
      if (u) u.status = v;
      // ónýtt/geymsla/úrelt drop out of the bill → recompute the total below.
      if (typeof window.recomputeCompanyTotalCost === 'function') window.recomputeCompanyTotalCost();
    });
  },
  addUnit: function(id, nafn) {
    // 2026-08-30 (regla 0): id-ið barst hingað en fór aldrei lengra — tækið var
    // skráð með nafni einu saman og varð draugur (fyrirtaeki_id NULL). Geymt á
    // forminu svo submitAddUnit geti sent það með.
    var _f = document.getElementById('modal-addunit');
    if (_f) { _f.dataset.coId = String(id == null ? '' : id); _f.dataset.coNafn = String(nafn == null ? '' : nafn); }
    document.getElementById('au-client').value = nafn;
    document.getElementById('au-loc').value = '';
    var t = U.today(), n = (parseInt(t.slice(0, 4)) + 1) + t.slice(4);
    document.getElementById('au-inst').value = t;
    document.getElementById('au-next').value = n;
    document.getElementById('au-type').selectedIndex = 0;
    document.getElementById('au-size').value = '';
    Modal.open('modal-addunit');
  }
};

var Settings = {
  taekjategundier: [],
  thjonustategundier: [],
  taeknimenn: [],
  render: function() {
    var el = document.getElementById('settings-main');
    if (!el) return;
    var html = '<div style="font-size:19px;font-weight:600;margin-bottom:4px">Stillingar</div>' +
      '<div style="font-size:13px;color:var(--ink3);margin-bottom:20px">Stj\u00f3rna\u00f0u t\u00e6kjategundum, \u00fej\u00f3nustum og t\u00e6knim\u00f6nnum</div>';
    html += '<div class="tcard" style="margin-bottom:16px">' +
      '<div class="card-header"><span class="card-title">T\u00e6kjategundir</span>' +
      '<button class="btn btn-primary btn-sm" onclick="Settings.addRow(\'tg\')">+ B\u00e6ta vi\u00f0</button></div>' +
      '<div style="padding:0">' +
      (this.taekjategundier.length ? this.taekjategundier.map(function(t) {
        return '<div class="settings-row">' +
          '<div><div style="font-size:14px;font-weight:500">' + U.e(t.heiti) + '</div>' +
          (t.lysing ? '<div style="font-size:12px;color:var(--ink3)">' + U.e(t.lysing) + '</div>' : '') +
          '</div><div style="display:flex;align-items:center;gap:8px">' +
          '<span class="st ' + (t.virkur ? 'st-ok' : 'st-col') + '">' + (t.virkur ? 'Virk' : '\u00d3virk') + '</span>' +
          '<button class="btn btn-ghost btn-sm" onclick="Settings.editRow(\'tg\',' + t.id + ',\'' + U.e(t.heiti) + '\')">Breyta</button>' +
          '</div></div>';
      }).join('') : '<div style="padding:16px;color:var(--ink3)">Engar t\u00e6kjategundir</div>') +
      '</div></div>';
    html += '<div class="tcard" style="margin-bottom:16px">' +
      '<div class="card-header"><span class="card-title">\u00dej\u00f3nustategundir</span>' +
      '<button class="btn btn-primary btn-sm" onclick="Settings.addRow(\'svc\')">+ B\u00e6ta vi\u00f0</button></div>' +
      '<div style="padding:0">' +
      (this.thjonustategundier.length ? this.thjonustategundier.map(function(t) {
        return '<div class="settings-row">' +
          '<div style="font-size:14px;font-weight:500">' + U.e(t.heiti) + '</div>' +
          '<button class="btn btn-ghost btn-sm" onclick="Settings.editRow(\'svc\',' + t.id + ',\'' + U.e(t.heiti) + '\')">Breyta</button>' +
          '</div>';
      }).join('') : '<div style="padding:16px;color:var(--ink3)">Engar \u00fej\u00f3nustategundir</div>') +
      '</div></div>';
    html += '<div class="tcard">' +
      '<div class="card-header"><span class="card-title">T\u00e6knimenn</span>' +
      '<button class="btn btn-primary btn-sm" onclick="Settings.addTech()">+ B\u00e6ta vi\u00f0</button></div>' +
      '<div style="padding:0">' +
      (this.taeknimenn.length ? this.taeknimenn.map(function(t) {
        return '<div class="settings-row">' +
          '<div><div style="font-size:14px;font-weight:500">' + U.e(t.nafn) + '</div>' +
          (t.simi ? '<div style="font-size:12px;color:var(--ink3)">' + U.e(t.simi) + '</div>' : '') +
          '</div><span class="st ' + (t.virkur ? 'st-ok' : 'st-col') + '">' + (t.virkur ? 'Virkur' : '\u00d3virkur') + '</span>' +
          '</div>';
      }).join('') : '<div style="padding:16px;color:var(--ink3)">Engir t\u00e6knimenn</div>') +
      '</div></div>';
    el.innerHTML = html;
  },
  load: async function() {
    if (!DB.online) { this.render(); return; }
    var results = await Promise.all([
      DB.sb.from('taekjategundier').select('*').order('heiti'),
      DB.sb.from('thjonustategundier').select('*').order('heiti'),
      DB.sb.from('taeknimenn').select('*').order('nafn')
    ]);
    this.taekjategundier = results[0].data || [];
    this.thjonustategundier = results[1].data || [];
    this.taeknimenn = results[2].data || [];
    this.render();
  },
  addRow: function(type) {
    var h = prompt(type === 'tg' ? 'Heiti t\u00e6kjategundar:' : 'Heiti \u00fej\u00f3nustu:');
    if (!h) return;
    var tbl = type === 'tg' ? 'taekjategundier' : 'thjonustategundier';
    var arr = type === 'tg' ? this.taekjategundier : this.thjonustategundier;
    var item = { heiti: h.trim(), virkur: true };
    if (type === 'tg') { var l = prompt('L\u00fdsing (valfrj\u00e1lst):') || ''; item.lysing = l.trim(); }
    if (DB.online) {
      var self = this;
      DB.sb.from(tbl).insert(item).select().single().then(function(r) {
        if (!r.error) { arr.push(r.data); self.render(); }
      });
    } else { item.id = Date.now(); arr.push(item); this.render(); }
    Toast.show('B\u00e6tt vi\u00f0: ' + h);
  },
  editRow: function(type, id, cur) {
    var h = prompt('Breyta heiti:', cur);
    if (!h) return;
    var tbl = type === 'tg' ? 'taekjategundier' : 'thjonustategundier';
    var arr = type === 'tg' ? this.taekjategundier : this.thjonustategundier;
    var item = arr.find(function(x) { return x.id === id; });
    if (item) { item.heiti = h.trim(); }
    if (DB.online) DB.sb.from(tbl).update({ heiti: h.trim() }).eq('id', id);
    this.render();
  },
  addTech: function() {
    var n = prompt('Nafn t\u00e6knimanns:');
    if (!n) return;
    var s = prompt('S\u00edman\u00famer:') || '';
    var item = { nafn: n.trim(), simi: s.trim(), virkur: true };
    var self = this;
    if (DB.online) {
      DB.sb.from('taeknimenn').insert(item).select().single().then(function(r) {
        if (!r.error) { self.taeknimenn.push(r.data); self.render(); }
      });
    } else { item.id = Date.now(); this.taeknimenn.push(item); this.render(); }
    Toast.show('T\u00e6knima\u00f0ur: ' + n);
  }
};

var Income = {
  render: function() {
    var el = document.getElementById('income-main');
    if (!el) return;
    var jobs = DB.cache.jobs || [];
    var today = new Date().toISOString().slice(0,10);
    var thisMonth = today.slice(0,7);
    var lastMonth = (function(){var d=new Date(today);d.setMonth(d.getMonth()-1);return d.toISOString().slice(0,7);})();
    var sum = function(arr){return arr.reduce(function(s,j){return s+(parseFloat(j.verd)||0);},0);};
    var todayInc = sum(jobs.filter(function(j){return j.dropoff===today&&j.verd&&parseFloat(j.verd)>0;}));
    var monthInc = sum(jobs.filter(function(j){return (j.dropoff||'').startsWith(thisMonth)&&j.verd&&parseFloat(j.verd)>0;}));
    var lastInc  = sum(jobs.filter(function(j){return (j.dropoff||'').startsWith(lastMonth)&&j.verd&&parseFloat(j.verd)>0;}));
    var totalInc = sum(jobs.filter(function(j){return j.verd&&parseFloat(j.verd)>0;}));
    var months=['jan','feb','mar','apr','ma\u00ed','j\u00fan','j\u00fal','\u00e1g\u00fa','sep','okt','n\u00f3v','des'];
    var md={};
    jobs.forEach(function(j){if(!j.dropoff||!(j.verd&&parseFloat(j.verd)>0))return;var k=j.dropoff.slice(0,7);md[k]=(md[k]||0)+(parseFloat(j.verd)||0);});
    var maxVal=Math.max.apply(null,Object.values(md).concat([1]));
    var bars=Object.keys(md).sort().slice(-6).map(function(k){var v=md[k],pct=Math.round((v/maxVal)*100);var d=new Date(k+'-01');return'<div class="income-bar-col"><div class="income-bar-wrap"><div class="income-bar" style="height:'+pct+'%"></div></div><div class="income-bar-label">'+months[d.getMonth()]+'</div><div class="income-bar-val">'+Math.round(v).toLocaleString('is')+'</div></div>';}).join('');
    var html='<div style="font-size:19px;font-weight:600;margin-bottom:4px">Tekjuyfirlit</div>'+
      '<div style="font-size:13px;color:var(--ink3);margin-bottom:20px">Tekjur verkst\u00e6\u00f0is eftir d\u00f6gum og m\u00e1nu\u00f0um</div>'+
      '<div class="stat-grid4" style="margin-bottom:20px">'+
        '<div class="ic" style="text-align:center"><div class="ic-lbl">\u00cd dag</div><div style="font-size:24px;font-weight:700;color:var(--grn)">'+todayInc.toLocaleString('is')+' kr</div></div>'+
        '<div class="ic" style="text-align:center"><div class="ic-lbl">\u00deessi m\u00e1nu\u00f0ur</div><div style="font-size:24px;font-weight:700;color:var(--blu)">'+monthInc.toLocaleString('is')+' kr</div></div>'+
        '<div class="ic" style="text-align:center"><div class="ic-lbl">S\u00ed\u00f0asti m\u00e1nu\u00f0ur</div><div style="font-size:24px;font-weight:700">'+lastInc.toLocaleString('is')+' kr</div></div>'+
        '<div class="ic" style="text-align:center"><div class="ic-lbl">Samtals</div><div style="font-size:24px;font-weight:700">'+totalInc.toLocaleString('is')+' kr</div></div>'+
      '</div>'+
      '<div class="tcard" style="margin-bottom:16px"><div class="card-header"><span class="card-title">M\u00e1na\u00f0arlegar tekjur</span></div>'+
      '<div style="padding:20px">'+(bars?'<div class="income-chart">'+bars+'</div>':'<div style="text-align:center;color:var(--ink3);padding:20px">B\u00e6ttu ver\u00f0i vi\u00f0 verk til a\u00f0 sj\u00e1 t\u00f6lfr\u00e6\u00f0i</div>')+'</div></div>'+
      '<div class="tcard"><div class="card-header"><span class="card-title">\u00d6ll verk</span>'+
      '<span style="font-size:12px;color:var(--ink3);margin-left:8px">Smelltu \u00e1 ver\u00f0 til a\u00f0 breyta</span></div>'+
      '<table class="dtbl"><thead><tr><th>Dagsetning</th><th>Vi\u00f0skiptavinur</th><th>Verk</th><th>Ver\u00f0</th><th>Sta\u00f0a</th></tr></thead><tbody>'+
      (jobs.length?jobs.slice(0,30).map(function(j){var hv=j.verd&&parseFloat(j.verd)>0;return'<tr><td>'+U.fd(j.dropoff)+'</td><td>'+U.e(j.customer)+'</td><td>'+U.e(j.num)+'</td><td><span onclick="Counter.editVerd('+j.id+')" style="cursor:pointer;font-family:var(--mono);font-weight:600;color:'+(hv?'var(--grn)':'var(--ink3)')+'" title="Smelltu til a\u00f0 setja ver\u00f0">'+(hv?parseFloat(j.verd).toLocaleString('is')+' kr':'+ Setja ver\u00f0')+'</span></td><td>'+U.badge(j.status)+'</td></tr>';}).join(''):'<tr><td colspan="5" style="text-align:center;color:var(--ink3);padding:20px">Engin verk skr\u00e1\u00f0</td></tr>')+
      '</tbody></table></div>';
    el.innerHTML = html;
  }
};

function _patchAppSwitchView() {
  if (typeof App === 'undefined') return;
  if (App.switchView._patched) return;
  var orig = App.switchView.bind(App);
  App.switchView = function(v) {
    orig(v);
    if (v === 'companies' && typeof Companies !== 'undefined') Companies.load();
    if (v === 'settings' && typeof Settings !== 'undefined') Settings.load();
    if (v === 'income' && typeof Income !== 'undefined') Income.render();
    if (v === 'geymsla' && typeof Geymsla !== 'undefined') Geymsla.load();
  };
  App.switchView._patched = true;
}
document.addEventListener('DOMContentLoaded', function() {
  _patchAppSwitchView();
  setTimeout(_patchAppSwitchView, 200);
  setTimeout(_patchAppSwitchView, 800);
});

// 25.09.2026 — athugasemd fyrirtækis (banner_note = Ferðanóta): nýr texti héðan eða annars staðar
// (Ársskoðun, Verkstæði, önnur vél um realtime) uppfærir minnið og opna reitinn — nema verið sé að skrifa í hann.
document.addEventListener('fyrirtaeki-nota', function(e) {
  var d = e.detail || {}; if (!d.id || d.uppruni === 'features' || typeof Companies === 'undefined') return;
  var id = +d.id, val = d.texti == null ? '' : String(d.texti);
  var c = (Companies.list || []).find(function(x) { return +x.id === id; });
  if (c) { c.banner_note = val; c.plan_note = val; }
  document.querySelectorAll('#companies-main .co-banner-note[oninput*="onBannerNoteInput(' + id + ',"]').forEach(function(ta) {
    if (document.activeElement === ta || Companies._bnPending[id] != null) return;
    if (ta.value !== val) { ta.value = val; try { ta.dispatchEvent(new Event('input', { bubbles: false })); } catch (_) {} }
  });
});
// Óvistaður texti (innan 500 ms biðarinnar) vistaður þegar síðunni er lokað eða skipt um flipa.
function _bnFlush() {
  if (typeof Companies === 'undefined' || !Companies._bnPending) return;
  Object.keys(Companies._bnPending).forEach(function(id) { try { Companies.saveBannerNote(+id, Companies._bnPending[id]); } catch (_) {} });
}
window.addEventListener('pagehide', _bnFlush);
document.addEventListener('visibilitychange', function() { if (document.visibilityState === 'hidden') _bnFlush(); });

// 14.10.2026: skýrslulínur prófílsins sóttar í bakgrunni eftir ræsingu, svo línan „📋 Skýrsla …" teiknist í sama tifi og
// borðinn strax við fyrstu opnun (annars bættist hún við ~0,5 s síðar og hausinn stækkaði — hopp í síma).
setTimeout(function () {
  try {
    var k = function () { try { if (window.Companies && Companies._saekjaSkyrslulinur) Companies._saekjaSkyrslulinur(); } catch (_) {} };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(k, { timeout: 3000 }); else k();
  } catch (_) {}
}, 9000);
