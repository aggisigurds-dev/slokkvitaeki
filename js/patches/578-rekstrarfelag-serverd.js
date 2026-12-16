/* 578 — Rekstrarfélög · flipinn „Sérverð" (16.12.2026)
 *
 * Agnar 16.12.2026 (Center Hótel): „þú þarft bara að gera sér flipa með sérverðum, gengur ekki að sjá ekki andskotans neitt".
 * Prófíll rekstrarfélags sýndi aðeins prósentur afsláttarhópsins og einn texta; engin tala sem hægt var að bera saman við
 * tilboð eða reikning. Hér er EIN tafla með hverri línu: listaverð → afsláttur hópsins → verðið sem félagið greiðir (án vsk).
 *
 * Gögnin eru þau sömu og reikningar nota, ekkert afrit og engin ný tafla:
 *   - hópurinn            discount_tiers (hópur rekstrarfélagsins úr rekstrarfelag_afslattur)
 *   - slökkvitæki/þjónusta vorur (verd_an_vsk) flokkað og reiknað af DiscountEngine, sömu vél og Sala og reikningar
 *   - brunakerfi          app_settings.brunakerfi_verdlisti (BrunakerfiSkyrsla.priceItems) × sérflokkur hópsins (extra.brunakerfi)
 *   - skilmálar           discount_tiers.athugasemd orðrétt (greiðslufrestur, stigleiðsla, sprinkler, tímavinna)
 * Taflan SKRIFAR ekkert. Breytist verðlisti eða hópur breytist taflan með — þess vegna eru engar tölur skrifaðar hér inn.
 *
 * Opið: window.RekfServerd = { reikna, html, fylla, opna } — reikna/html eru hrein föll (prófuð í test/rekstrarfelag-serverd.test.cjs).
 */
(function () {
  'use strict';
  if (window.RekfServerd) return;

  var GEYMT_MS = 60000;

  // ── sniðmát ────────────────────────────────────────────────────────────────
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kr(n) {
    if (n == null || !isFinite(n)) return '–';
    var neg = n < 0, s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + s;
  }
  function pctTxt(p) { return String(Math.round(p * 100) / 100).replace('.', ','); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; }

  // Línur sem bera aldrei hópafslátt í brunakerfi (sama regla og afsláttarvörðurinn, patch 554)
  var RE_UNDAN = /(akstur|uppsetning|rafvirkjavinn|tímavinn|timavinn|dagvinn|yfirvinn|skýrslugerð|skyrslugerd|vottun|\bvinna\b|útkall|utkall)/i;
  function erUndan(nafn, E) {
    try {
      if (E && E.classifyItem) {
        var c = E.classifyItem({ nafn: nafn, type: 'service' }, {});
        if (c === 'fast_service' || c === 'akstur_vinna') return true;
      }
    } catch (_) { /* regluna að neðan notuð */ }
    return RE_UNDAN.test(String(nafn || ''));
  }

  // Röð flokkanna í töflunni; sérflokkar (extra) á eftir innbyggðu flokkunum, svo fastir liðir, svo utan flokka.
  var ROD = ['ext_service', 'ext_refill', 'hose_service', 'detector_service', 'general_service', 'hardware_purchase'];

  // ── hreina fallið: öll útreikningur, engin DOM ──────────────────────────────
  // inn = { tier, vorur:[{id,nafn,flokkur,verd_an_vsk,virkt}], brunakerfi:[{name,price,teg}], E, overrides }
  function reikna(inn) {
    inn = inn || {};
    var tier = inn.tier || null, E = inn.E;
    var ut = { hopur: tier ? String(tier.tier_name || ('hópur ' + tier.id)) : '', athugasemd: tier ? String(tier.athugasemd || '') : '',
      virkt: !!tier && tier.virkt !== false, flokkar: [], hopar: [], brunakerfi: { pct: null, linur: [], heiti: 'Brunakerfi · skoðunarlínur' }, sercat: [] };
    if (!tier || !E) return ut;

    var cats = {};
    (E.allCategories ? E.allCategories() : E.CATEGORIES || []).forEach(function (c) { cats[c.key] = c; });
    var aukaKeys = (E.extraCategories ? E.extraCategories() : []).map(function (c) { return c.key; });

    // prósentur hópsins (efst í töflunni)
    ROD.concat(aukaKeys).forEach(function (k) {
      var c = cats[k]; if (!c) return;
      var p = E.tierPct(tier, k), f = E.tierFast(tier, k);
      if (p == null && f == null) return;
      ut.flokkar.push({ key: k, label: c.label || c.stutt || k, pct: p, fast: f });
    });

    // sérflokkar beint úr hópnum (t.d. brunakerfi) — líka þegar DiscountEngine hefur ekki hlaðið sérflokkana ennþá
    var EX_HEITI = { brunakerfi: 'Brunakerfi · skoðunarlínur', sprinkler: 'Sprinkler', stigleidsla: 'Stigleiðsla', slokkvikerfi: 'Slökkvikerfi' };
    if (tier.extra && typeof tier.extra === 'object') {
      Object.keys(tier.extra).forEach(function (k) {
        if (ut.flokkar.some(function (f) { return f.key === k; })) return;
        var e = tier.extra[k]; if (!e) return;
        var p = num(e.pct), f = num(e.verd); if (p == null && f == null) return;
        ut.flokkar.push({ key: k, label: (cats[k] && cats[k].label) || EX_HEITI[k] || k, pct: p, fast: f });
      });
    }

    // vörur og þjónusta úr vöruskránni
    var hop = {};
    (inn.vorur || []).forEach(function (v) {
      if (!v || v.virkt === false) return;
      var base = num(v.verd_an_vsk); if (!(base > 0)) return;
      var r = E.calculateLineItemPrice({}, { id: v.id, nafn: v.nafn, flokkur: v.flokkur }, base, { tier: tier, overrides: inn.overrides || {} });
      var k = r.category || 'none';
      (hop[k] = hop[k] || []).push({ nafn: String(v.nafn || ''), list: base, pct: r.discount_pct || 0, verd: r.final_price, kjarni: r.discount_source || '' });
    });
    var rodin = ROD.concat(aukaKeys).concat(['fast_service']);
    Object.keys(hop).forEach(function (k) { if (rodin.indexOf(k) < 0 && k !== 'none') rodin.push(k); });
    rodin.push('none');
    rodin.forEach(function (k) {
      var l = hop[k]; if (!l || !l.length) return;
      l.sort(function (a, b) { return a.nafn.localeCompare(b.nafn, 'is'); });
      var c = cats[k];
      var hp = (k === 'fast_service') ? null : (k === 'none' ? null : E.tierPct(tier, k));
      var heiti = k === 'fast_service' ? 'Fastir liðir — akstur, vinna, uppsetning (enginn hópafsláttur)'
        : k === 'none' ? 'Utan hópsflokka (fullt verð)' : (c ? c.label : k);
      ut.hopar.push({ key: k, heiti: heiti, pct: hp, linur: l });
    });

    // brunakerfi: línur verðlistans × sérflokkur hópsins
    var ex = (tier.extra && typeof tier.extra === 'object') ? tier.extra.brunakerfi : null;
    var bp = ex ? num(ex.pct) : null, bf = ex ? num(ex.verd) : null;
    if (bp == null) { try { bp = E.tierPct(tier, 'brunakerfi'); } catch (_) { bp = null; } }
    ut.brunakerfi.pct = bp; ut.brunakerfi.fast = bf;
    (inn.brunakerfi || []).forEach(function (it) {
      if (!it || it.teg === 'vara' || it.teg === 'efni') return;
      var p = num(it.price); if (!(p > 0)) return;
      var und = erUndan(it.name, E);
      var pc = und ? 0 : (bp > 0 ? bp : 0);
      ut.brunakerfi.linur.push({ nafn: String(it.name || ''), list: p, pct: pc, verd: p * (1 - pc / 100), undan: und });
    });
    return ut;
  }

  // ── framsetning (hreint: skilar streng) ──────────────────────────────────────
  function toflu(linur, opt) {
    opt = opt || {};
    var h = '<div class="_rfsv_skrun"><table class="_rfsv_tbl"><thead><tr><th>' + esc(opt.fyrsta || 'Liður') + '</th><th class="r">Listaverð</th><th class="r">Afsl.</th><th class="r">Sérverð</th></tr></thead><tbody>';
    linur.forEach(function (l) {
      var af = l.pct > 0;
      h += '<tr' + (af ? '' : ' class="_rfsv_ut"') + '><td>' + esc(l.nafn) + '</td><td class="r">' + kr(l.list) + '</td><td class="r">' + (af ? '−' + pctTxt(l.pct) + ' %' : '–') + '</td><td class="r"><b>' + kr(l.verd) + '</b></td></tr>';
    });
    return h + '</tbody></table></div>';
  }

  function html(r, opt) {
    opt = opt || {};
    if (!r || !r.hopur) {
      return '<div class="_rfsv_tomt"><b>Enginn afsláttarhópur er skráður á félagið.</b> Það greiðir því listaverð. Hópur er valinn efst á prófílnum (Grunn-afsláttur).</div>';
    }
    var h = '<div class="_rfsv">';
    h += '<div class="_rfsv_haus"><div><div class="_rfsv_t">Sérverð · ' + esc(opt.felag || '') + '</div>' +
      '<div class="_rfsv_s">Hópur „' + esc(r.hopur) + '“ · allt verð án vsk · reiknað beint úr afsláttarhópnum og núgildandi verðlistum, sömu vél og reikningar</div></div></div>';
    if (!r.virkt) h += '<div class="_rfsv_vidv">Hópurinn er merktur óvirkur — enginn afsláttur er reiknaður á reikninga.</div>';

    // flokkayfirlit
    if (r.flokkar.length) {
      h += '<div class="_rfsv_chips">' + r.flokkar.map(function (f) {
        var t = f.fast != null ? 'fast ' + kr(f.fast) + ' kr' : (f.pct != null ? '−' + pctTxt(f.pct) + ' %' : '');
        return '<span class="_rfsv_chip"><i>' + esc(f.label) + '</i><b>' + esc(t) + '</b></span>';
      }).join('') + '</div>';
    }

    // skilmálar orðrétt úr hópnum
    if (r.athugasemd) h += '<details class="_rfsv_skil"' + (opt.opid === false ? '' : ' open') + '><summary>Skilmálar og aðrir liðir (úr tilboði, orðrétt úr hópnum)</summary><div>' + esc(r.athugasemd) + '</div></details>';

    // brunakerfi
    var b = r.brunakerfi;
    if (b.linur.length) {
      h += '<h4 class="_rfsv_h">' + esc(b.heiti) + (b.pct > 0 ? ' <span>−' + pctTxt(b.pct) + ' % á allar skoðunarlínur · akstur og vinna án afsláttar</span>' : ' <span>enginn sérflokkur í hópnum — listaverð</span>') + '</h4>';
      h += toflu(b.linur, { fyrsta: 'Skoðunarlína' });
    }
    // slökkvitæki og annað úr vöruskrá
    r.hopar.forEach(function (g) {
      var lyk = g.key === 'none' ? ' _rfsv_dauf' : '';
      var hd = '<h4 class="_rfsv_h' + lyk + '">' + esc(g.heiti) + (g.pct != null ? ' <span>' + (g.pct > 0 ? '−' + pctTxt(g.pct) + ' %' : 'enginn afsláttur') + '</span>' : '') + ' <em>' + g.linur.length + ' línur</em></h4>';
      if (g.key === 'none' || g.linur.length > 25) h += '<details class="_rfsv_none"><summary>' + esc(g.heiti) + (g.pct != null ? ' · ' + (g.pct > 0 ? '−' + pctTxt(g.pct) + ' %' : 'enginn afsláttur') : '') + ' · ' + g.linur.length + ' línur — smelltu til að opna</summary>' + toflu(g.linur) + '</details>';
      else h += hd + toflu(g.linur);
    });
    h += '<div class="_rfsv_fot">Þessi flipi sýnir verðin eins og kerfið reiknar þau. Handsettar breytingar á einstökum reikningi eða skýrslu (t.d. aukaafsláttur á eina línu) birtast ekki hér.</div>';
    return h + '</div>';
  }

  // ── CSS ───────────────────────────────────────────────────────────────────
  function css() {
    if (document.getElementById('rf-serverd-css')) return;
    var s = document.createElement('style'); s.id = 'rf-serverd-css';
    s.textContent = [
      '._rfsv{padding:14px 16px 20px;color:#141822}',
      '._rfsv_haus{display:flex;justify-content:space-between;gap:12px;margin-bottom:10px}',
      '._rfsv_t{font:800 15px/1.2 inherit}',
      '._rfsv_s{font-size:11.5px;color:#5b6472;margin-top:3px}',
      '._rfsv_chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px}',
      '._rfsv_chip{display:inline-flex;gap:6px;align-items:baseline;border:1px solid rgba(20,24,34,.16);border-radius:999px;padding:4px 10px;background:#f6f8fb;font-size:12px}',
      '._rfsv_chip i{font-style:normal;color:#5b6472}',
      '._rfsv_chip b{color:#141822}',
      '._rfsv_skil{border:1px solid rgba(20,24,34,.16);border-radius:8px;background:#fff;margin:0 0 14px;font-size:12.5px;line-height:1.5}',
      '._rfsv_skil summary{cursor:pointer;padding:9px 12px;font-weight:700}',
      '._rfsv_skil div{padding:0 12px 11px;color:#2b323e}',
      '._rfsv_h{margin:16px 0 6px;font:800 13px/1.3 inherit;display:flex;flex-wrap:wrap;gap:8px;align-items:baseline}',
      '._rfsv_h span{font-weight:600;color:#1f6b3b;font-size:12px}',
      '._rfsv_h em{font-style:normal;font-weight:500;color:#8a93a1;font-size:11.5px;margin-left:auto}',
      '._rfsv_dauf{color:#5b6472}',
      '._rfsv_skrun{overflow-x:auto;border:1px solid rgba(20,24,34,.16);border-radius:8px;background:#fff;-webkit-overflow-scrolling:touch}',
      // `.view table{display:block!important;…}` (sameiginlegt farsímasnið) hefur sérhæfni 0,1,1 — þessi slóð 0,3,1 svo taflan verði aftur tafla
      '._rfsv ._rfsv_skrun table._rfsv_tbl{display:table!important;width:100%!important;max-width:none!important;overflow:visible!important;border-collapse:collapse!important;font-size:12.5px;min-width:420px}',
      '._rfsv_tbl th{background:#232a37;color:#e6edf8;font-weight:700;text-align:left;padding:7px 10px;font-size:11.5px;letter-spacing:.02em;white-space:nowrap}',
      '._rfsv_tbl td{padding:6px 10px;border-top:1px solid rgba(20,24,34,.09)}',
      '._rfsv_tbl .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '._rfsv_tbl tbody tr:nth-child(even){background:#f8f9fb}',
      '._rfsv_ut td{color:#5b6472}',
      '._rfsv_none{margin-top:14px}',
      '._rfsv_none summary{cursor:pointer;font-size:12.5px;color:#5b6472;padding:4px 0}',
      '._rfsv_vidv{border:1px solid #c0241f;border-radius:8px;background:#fdecea;color:#7a1713;padding:8px 12px;font-size:12.5px;margin-bottom:10px}',
      '._rfsv_fot{margin-top:14px;font-size:11.5px;color:#5b6472}',
      '._rfsv_tomt,._rfsv_bid{padding:18px 16px;font-size:13px;color:#2b323e}',
      '._rfsv_bid button{margin-left:8px;border:1px solid rgba(20,24,34,.25);border-radius:6px;background:#fff;padding:3px 10px;cursor:pointer;font:600 12px inherit}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ── gagnaöflun ─────────────────────────────────────────────────────────────
  var _geymt = {};
  async function saekja(felag) {
    var sb = window.DB && DB.sb; if (!sb) throw new Error('engin tenging við gagnagrunn');
    var g = _geymt[felag]; if (g && Date.now() - g.t < GEYMT_MS) return g.v;
    var a = await sb.from('rekstrarfelag_afslattur').select('discount_tier_id').eq('rekstrarfelag', felag).maybeSingle();
    if (a.error) throw a.error;
    var id = a.data && a.data.discount_tier_id;
    var v;
    if (id == null) { v = { tier: null }; }
    else {
      var t = await sb.from('discount_tiers').select('*').eq('id', id).maybeSingle(); if (t.error) throw t.error;
      var vo = await sb.from('vorur').select('id,nafn,flokkur,verd_an_vsk,virkt').order('nafn').limit(2000); if (vo.error) throw vo.error;
      var br = [];
      try { br = (window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.priceItems) ? BrunakerfiSkyrsla.priceItems() : []; } catch (_) { br = []; }
      var ov = {}; try { ov = (window.AppSettings && AppSettings.path && AppSettings.path('afslattarflokkar_vorur')) || {}; } catch (_) { ov = {}; }
      v = { tier: t.data || null, vorur: vo.data || [], brunakerfi: br, overrides: ov };
    }
    _geymt[felag] = { t: Date.now(), v: v };
    return v;
  }

  async function fylla(slot, felag) {
    if (!slot) return;
    css();
    if (!slot.dataset.fyllt) slot.innerHTML = '<div class="_rfsv_bid">Sæki sérverð…</div>';
    try {
      var d = await saekja(felag);
      var r = reikna({ tier: d.tier, vorur: d.vorur, brunakerfi: d.brunakerfi, E: window.DiscountEngine, overrides: d.overrides });
      slot.innerHTML = html(r, { felag: felag });
      slot.dataset.fyllt = '1';
    } catch (e) {
      console.warn('[578 sérverð]', e);
      slot.innerHTML = '<div class="_rfsv_bid">Næ ekki í sérverðin núna (' + esc(e && e.message || e) + '). <button type="button" data-rfsv-aftur>Reyna aftur</button></div>';
      var b = slot.querySelector('[data-rfsv-aftur]');
      if (b) b.addEventListener('click', function () { delete _geymt[felag]; delete slot.dataset.fyllt; fylla(slot, felag); });
    }
  }

  // Kallað úr flipaborða 175 þegar „Sérverð" er valinn: fyllir rauf kortsins
  function opna(card, felag) {
    var slot = card && card.querySelector('._rf_serverd_slot');
    if (slot) fylla(slot, felag);
  }

  window.RekfServerd = { reikna: reikna, html: html, fylla: fylla, opna: opna };
})();
