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
 * Breytist verðlisti eða hópur breytist taflan með — þess vegna eru engar tölur skrifaðar hér inn.
 *
 * SÉRVERÐ LÍNU (16.12.2026, Agnar: „kanski ættu fyrirtækin að lesa úr þessum flipa … ef við þurfum að breyta einhverju er það næstum
 * ómögulegt"): hér er líka EINI staðurinn þar sem verð einnar línu er breytt hjá félagi. „Breyta sérverðum" opnar Afsl. og Sérverð
 * sem reiti; vistun skrifar tier.extra._serverd á afsláttarhópinn (discount_tiers) — hópurinn er þegar lesinn af ÖLLUM sem verðleggja
 * (Sala 296, úttektir 129, brunakerfisskýrslur 554/273), svo breytingin kemur þar fram án þess að neitt annað sé snert:
 *   { "v:<vöru-id>" | "b:<heiti brunakerfislínu>": { pct, verd, heimild, ts } }   (sjá DiscountEngine.lineOverride)
 * Vistun les hópinn ferskan og ber updated_at saman (hafi einhver breytt honum á meðan er hætt, ekkert skrifað), fer aðeins á
 * `_serverd` (aðrir reitir hópsins ósnertir; 296 heldur lyklinum við vistun hópsins), og hver breyting skráist í audit_log.
 *
 * Opið: window.RekfServerd = { reikna, html, fylla, opna, vista } — reikna/html eru hrein föll (prófuð í test/rekstrarfelag-serverd.test.cjs).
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
  function normName(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function utanServerda(tier) {
    var t = Object.assign({}, tier), ex = Object.assign({}, tier.extra && typeof tier.extra === 'object' ? tier.extra : {});
    delete ex._serverd; t.extra = ex; return t;
  }
  function reikna(inn) {
    inn = inn || {};
    var tier = inn.tier || null, E = inn.E;
    var ut = { hopurId: tier ? tier.id : null, deilt: inn.deilt || [], serverdAlls: 0,
      hopur: tier ? String(tier.tier_name || ('hópur ' + tier.id)) : '', athugasemd: tier ? String(tier.athugasemd || '') : '',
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
    var hop = {}, grunnur = utanServerda(tier);
    (inn.vorur || []).forEach(function (v) {
      if (!v || v.virkt === false) return;
      var base = num(v.verd_an_vsk); if (!(base > 0)) return;
      var it = { id: v.id, nafn: v.nafn, flokkur: v.flokkur };
      var r = E.calculateLineItemPrice({}, it, base, { tier: tier, overrides: inn.overrides || {} });
      var g = E.calculateLineItemPrice({}, it, base, { tier: grunnur, overrides: inn.overrides || {} });
      var sv = E.lineOverride ? E.lineOverride(tier, it) : null;
      if (sv) ut.serverdAlls++;
      var k = r.category || 'none';
      (hop[k] = hop[k] || []).push({ nafn: String(v.nafn || ''), list: base, pct: r.discount_pct || 0, verd: r.final_price, kjarni: r.discount_source || '',
        lykill: 'v:' + v.id, grunnPct: g.discount_pct || 0, grunnVerd: g.final_price, sv: sv });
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
      var pc = und ? 0 : (bp > 0 ? bp : 0), vd = p * (1 - pc / 100), gp = pc, gv = vd;
      var sv = E.lineOverride ? E.lineOverride(tier, { nafn: it.name, kerfi: 'brunakerfi' }) : null;
      if (sv) {
        ut.serverdAlls++;
        if (sv.verd !== null && sv.verd <= p) { vd = sv.verd; pc = Math.round((1 - sv.verd / p) * 10000) / 100; }
        else if (sv.pct !== null) { pc = sv.pct; vd = p * (1 - pc / 100); }
      }
      ut.brunakerfi.linur.push({ nafn: String(it.name || ''), list: p, pct: pc, verd: vd, undan: und,
        lykill: 'b:' + normName(it.name), grunnPct: gp, grunnVerd: gv, sv: sv });
    });
    return ut;
  }

  // ── framsetning (hreint: skilar streng) ──────────────────────────────────────
  function inntak(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }
  function toflu(linur, opt) {
    opt = opt || {};
    var br = !!opt.breyta;
    var h = '<div class="_rfsv_skrun"><table class="_rfsv_tbl"><thead><tr><th>' + esc(opt.fyrsta || 'Liður') + '</th><th class="r">Listaverð</th><th class="r">Afsl.</th><th class="r">Sérverð</th>' + (br ? '<th class="r"></th>' : '') + '</tr></thead><tbody>';
    linur.forEach(function (l) {
      var af = l.pct > 0, sv = l.sv;
      var pilla = sv ? ' <span class="_rfsv_pilla" title="' + esc('Sérverð' + (sv.heimild ? ' · ' + sv.heimild : '') + (sv.ts ? ' · ' + String(sv.ts).slice(0, 10) : '')) + '">sérverð</span>' : '';
      if (br && l.lykill) {
        h += '<tr data-lykill="' + esc(l.lykill) + '" data-list="' + l.list + '" data-gpct="' + (l.grunnPct || 0) + '" data-gverd="' + (l.grunnVerd == null ? l.list : l.grunnVerd) + '" data-sv="' + (sv ? '1' : '') + '"' + (af ? '' : ' class="_rfsv_ut"') + '>' +
          '<td>' + esc(l.nafn) + pilla + '</td><td class="r">' + kr(l.list) + '</td>' +
          '<td class="r"><input class="_rfsv_in" data-f="pct" inputmode="decimal" aria-label="Afsláttur í prósentum" value="' + inntak(l.pct || 0) + '"> %</td>' +
          '<td class="r"><input class="_rfsv_in _rfsv_inv" data-f="verd" inputmode="decimal" aria-label="Sérverð í krónum án vsk" value="' + inntak(l.verd) + '"></td>' +
          '<td class="r">' + (sv ? '<button type="button" class="_rfsv_hr" data-rfsv-hreinsa title="Fjarlægja sérverðið — línan fær verð hópsins aftur">↺</button>' : '') + '</td></tr>';
      } else {
        h += '<tr' + (af ? '' : ' class="_rfsv_ut"') + '><td>' + esc(l.nafn) + pilla + '</td><td class="r">' + kr(l.list) + '</td><td class="r">' + (af ? '−' + pctTxt(l.pct) + ' %' : '–') + '</td><td class="r"><b>' + kr(l.verd) + '</b></td>' + (br ? '<td></td>' : '') + '</tr>';
      }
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
    var br = !!opt.breyta;
    if (opt.melding) h += '<div class="_rfsv_mel">' + esc(opt.melding) + '</div>';
    if (r.deilt && r.deilt.length > 1) h += '<div class="_rfsv_vidv">Hópurinn „' + esc(r.hopur) + '“ er líka notaður af: ' + esc(r.deilt.filter(function (x) { return x !== opt.felag; }).join(', ')) + '. Sérverð sem er sett hér gildir hjá þeim öllum.</div>';
    h += '<div class="_rfsv_stika">' + (br
      ? '<label class="_rfsv_heim">Heimild <input type="text" data-rfsv-heimild placeholder="t.d. tilboð 02.11.2026 eða „Agnar 16.12.“" value="' + esc(opt.heimild || '') + '"></label>' +
        '<button type="button" class="_rfsv_b _rfsv_b1" data-rfsv-vista>Vista sérverð</button><button type="button" class="_rfsv_b" data-rfsv-haetta>Hætta við</button>'
      : '<button type="button" class="_rfsv_b" data-rfsv-breyta>Breyta sérverðum</button>') +
      '<span class="_rfsv_taln">' + (r.serverdAlls ? r.serverdAlls + (r.serverdAlls === 1 ? ' lína ber sérverð' : ' línur bera sérverð') : 'Engin lína ber sérverð — allt kemur úr afsláttarhópnum') + '</span></div>';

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
      h += toflu(b.linur, { fyrsta: 'Skoðunarlína', breyta: br });
    }
    // slökkvitæki og annað úr vöruskrá
    r.hopar.forEach(function (g) {
      var lyk = g.key === 'none' ? ' _rfsv_dauf' : '';
      var feikn = br && g.linur.some(function (x) { return x.lykill; });
      var hd = '<h4 class="_rfsv_h' + lyk + '">' + esc(g.heiti) + (g.pct != null ? ' <span>' + (g.pct > 0 ? '−' + pctTxt(g.pct) + ' %' : 'enginn afsláttur') + '</span>' : '') + ' <em>' + g.linur.length + ' línur</em></h4>';
      if (g.key === 'none' || (g.linur.length > 25 && !br)) h += '<details class="_rfsv_none"><summary>' + esc(g.heiti) + (g.pct != null ? ' · ' + (g.pct > 0 ? '−' + pctTxt(g.pct) + ' %' : 'enginn afsláttur') : '') + ' · ' + g.linur.length + ' línur — smelltu til að opna</summary>' + toflu(g.linur) + '</details>';
      else h += hd + toflu(g.linur, { breyta: feikn });
    });
    h += '<div class="_rfsv_fot">Verðin eru eins og kerfið reiknar þau (Sala, úttektir og brunakerfisskýrslur lesa þennan hóp). Sérverð línu gengur framar prósentu og fasta verði flokksins. Handsettar breytingar á einum reikningi eða einni skýrslu birtast ekki hér.</div>';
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
      '._rfsv_stika{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}',
      '._rfsv_taln{font-size:12px;color:#5b6472;margin-left:auto}',
      '._rfsv_b{min-height:36px;padding:0 14px;border-radius:6px;border:1px solid rgba(20,24,34,.3);background:#fff;color:#141822;font:700 12.5px inherit;cursor:pointer}',
      '._rfsv_b1{background:linear-gradient(180deg,#3d4048,#1c1e23);color:#fff;border-color:#000}',
      '._rfsv_heim{display:flex;gap:6px;align-items:center;font-size:12px;color:#2b323e;flex:1 1 260px}',
      '._rfsv_heim input{flex:1;min-width:140px;height:34px;border:1px solid rgba(20,24,34,.25);border-radius:6px;padding:0 8px;font:inherit}',
      '._rfsv_in{width:74px;height:30px;text-align:right;border:1px solid rgba(20,24,34,.3);border-radius:5px;padding:0 6px;font:inherit;font-variant-numeric:tabular-nums;background:#fff}',
      '._rfsv_inv{width:92px}',
      '._rfsv_in:focus{outline:2px solid #d9822b;outline-offset:0}',
      '._rfsv_pilla{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#f3e3b8;color:#5a3d00;font-size:10.5px;font-weight:700;vertical-align:middle}',
      '._rfsv_hr{border:1px solid rgba(20,24,34,.25);background:#fff;border-radius:5px;width:30px;height:30px;cursor:pointer;font-size:15px}',
      '._rfsv_tbl tr[data-dirty="1"] td{background:#fff7ea}',
      '._rfsv_mel{border:1px solid #b9dcc5;background:#edf7f0;color:#123d22;border-radius:8px;padding:8px 12px;font-size:12.5px;margin-bottom:10px}',
      '._rfsv_tomt,._rfsv_bid{padding:18px 16px;font-size:13px;color:#2b323e}',
      '._rfsv_bid button{margin-left:8px;border:1px solid rgba(20,24,34,.25);border-radius:6px;background:#fff;padding:3px 10px;cursor:pointer;font:600 12px inherit}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ── gagnaöflun ─────────────────────────────────────────────────────────────
  var _geymt = {};
  async function saekja(felag, fersk) {
    var sb = window.DB && DB.sb; if (!sb) throw new Error('engin tenging við gagnagrunn');
    var g = _geymt[felag]; if (!fersk && g && Date.now() - g.t < GEYMT_MS) return g.v;
    var a = await sb.from('rekstrarfelag_afslattur').select('discount_tier_id').eq('rekstrarfelag', felag).maybeSingle();
    if (a.error) throw a.error;
    var id = a.data && a.data.discount_tier_id;
    var v;
    if (id == null) { v = { tier: null }; }
    else {
      var t = await sb.from('discount_tiers').select('*').eq('id', id).maybeSingle(); if (t.error) throw t.error;
      var vo = await DB.fetchAll(function (fra, til) { return sb.from('vorur').select('id,nafn,flokkur,verd_an_vsk,virkt').order('nafn').order('id').range(fra, til); });   // 24.12.2026: .limit(2000) fékk aldrei fleiri en 1000
      var dl = await sb.from('rekstrarfelag_afslattur').select('rekstrarfelag').eq('discount_tier_id', id);
      if (dl.error) throw dl.error;   // annars hyrfi viðvörunin „hópurinn er líka notaður af …" þegjandi
      var br = [];
      try { br = (window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.priceItems) ? BrunakerfiSkyrsla.priceItems() : []; } catch (_) { br = []; }
      var ov = {}; try { ov = (window.AppSettings && AppSettings.path && AppSettings.path('afslattarflokkar_vorur')) || {}; } catch (_) { ov = {}; }
      v = { tier: t.data || null, vorur: vo || [], brunakerfi: br, overrides: ov, deilt: (dl.data || []).map(function (x) { return x.rekstrarfelag; }) };
    }
    _geymt[felag] = { t: Date.now(), v: v };
    return v;
  }

  function reiknaUr(d) { return reikna({ tier: d.tier, vorur: d.vorur, brunakerfi: d.brunakerfi, E: window.DiscountEngine, overrides: d.overrides, deilt: d.deilt }); }

  // ── vistun á sérverði (EINA skrifleiðin) ─────────────────────────────────────
  // breytingar: [{ lykill, pct?, verd?, eyda? }] — aðeins `extra._serverd` á afsláttarhópnum breytist.
  async function vista(tierId, felag, breytingar, heimild) {
    var sb = window.DB && DB.sb; if (!sb) throw new Error('engin tenging við gagnagrunn');
    if (!breytingar || !breytingar.length) return { n: 0 };
    var cur = await sb.from('discount_tiers').select('extra,updated_at').eq('id', tierId).maybeSingle();
    if (cur.error) throw cur.error;
    if (!cur.data) throw new Error('afsláttarhópurinn finnst ekki');
    var extra = Object.assign({}, cur.data.extra && typeof cur.data.extra === 'object' ? cur.data.extra : {});
    var sv = Object.assign({}, extra._serverd && typeof extra._serverd === 'object' ? extra._serverd : {});
    var now = new Date().toISOString();
    breytingar.forEach(function (b) {
      if (b.eyda) { delete sv[b.lykill]; return; }
      sv[b.lykill] = { pct: b.pct != null ? b.pct : null, verd: b.verd != null ? b.verd : null, heimild: heimild || '', ts: now };
    });
    if (Object.keys(sv).length) extra._serverd = sv; else delete extra._serverd;
    // updated_at ber saman: hafi einhver breytt hópnum frá því hann var lesinn skrifast EKKERT (engin yfirskrift á vinnu annars)
    var q = sb.from('discount_tiers').update({ extra: extra, updated_at: now }).eq('id', tierId);
    q = cur.data.updated_at ? q.eq('updated_at', cur.data.updated_at) : q;
    var up = await q.select('id');
    if (up.error) throw up.error;
    if (!up.data || !up.data.length) throw new Error('hópnum var breytt annars staðar á meðan — ekkert var vistað. Endurhlaðið og reyndu aftur');
    try {
      var au = await sb.from('audit_log').insert({ user_email: 'Sérverð-flipi', action: 'serverd_breyting', table_name: 'discount_tiers', row_id: String(tierId),
        details: { felag: felag, heimild: heimild || '', breytingar: breytingar } });
      if (au && au.error) console.warn('[578] audit_log', au.error);   // skráin er viðbót — bilun hennar stöðvar ekki vistunina sem tókst
    } catch (e) { console.warn('[578] audit_log', e); }
    try { if (window.Afslattarhopar) { Afslattarhopar.forget && Afslattarhopar.forget(); Afslattarhopar.reload && Afslattarhopar.reload(); } } catch (_) { /* skyndiminni hinna endurnýjast sjálft */ }
    delete _geymt[felag];
    return { n: breytingar.length };
  }

  // ── viðmót ──────────────────────────────────────────────────────────────────
  function tala(v) { var n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; }

  function teikna(slot, felag, melding) {
    var r = slot.__r; if (!r) return;
    slot.innerHTML = html(r, { felag: felag, breyta: slot.dataset.breyta === '1', heimild: slot.__heimild || '', melding: melding });
    slot.dataset.fyllt = '1';
  }

  // lesa breytingar úr töflunni (aðeins línur sem notandinn hefur snert)
  function safnaBreytingum(slot) {
    var ut = [], rangt = 0;
    slot.querySelectorAll('tr[data-lykill][data-dirty="1"]').forEach(function (tr) {
      var lykill = tr.getAttribute('data-lykill'), list = tala(tr.dataset.list), gp = tala(tr.dataset.gpct) || 0, gv = tala(tr.dataset.gverd);
      if (tr.dataset.clear === '1') { ut.push({ lykill: lykill, eyda: true }); return; }
      var pIn = tr.querySelector('[data-f="pct"]'), vIn = tr.querySelector('[data-f="verd"]');
      var pct = tala(pIn && pIn.value), verd = tala(vIn && vIn.value);
      var heimild = tr.dataset.src === 'verd' ? 'verd' : 'pct';
      if (heimild === 'verd') {
        if (!(verd > 0) || !(list > 0) || verd > list + 0.001) { rangt++; return; }
        if (gv != null && Math.abs(verd - gv) < 0.005 && !tr.dataset.sv) return;             // sama og hópurinn — ekkert sérverð
        ut.push({ lykill: lykill, verd: Math.round(verd * 100) / 100 });
      } else {
        if (pct == null || pct < 0 || pct > 100) { rangt++; return; }
        if (Math.abs(pct - gp) < 0.005 && !tr.dataset.sv) return;
        ut.push({ lykill: lykill, pct: Math.round(pct * 100) / 100 });
      }
    });
    return { breytingar: ut, rangt: rangt };
  }

  function tengja(slot, felag) {
    if (slot.__tengt) return; slot.__tengt = true;
    slot.addEventListener('click', async function (e) {
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('[data-rfsv-breyta]')) { slot.dataset.breyta = '1'; teikna(slot, felag); return; }
      if (t.closest('[data-rfsv-haetta]')) { slot.dataset.breyta = ''; teikna(slot, felag); return; }
      var hr = t.closest('[data-rfsv-hreinsa]');
      if (hr) {
        var tr = hr.closest('tr'); if (!tr) return;
        tr.dataset.clear = '1'; tr.dataset.dirty = '1';
        var p = tr.querySelector('[data-f="pct"]'), v = tr.querySelector('[data-f="verd"]');
        if (p) p.value = inntak(tala(tr.dataset.gpct) || 0); if (v) v.value = inntak(tala(tr.dataset.gverd));
        hr.disabled = true; hr.textContent = '✓';
        return;
      }
      if (t.closest('[data-rfsv-vista]')) {
        var heimild = ((slot.querySelector('[data-rfsv-heimild]') || {}).value || '').trim();
        slot.__heimild = heimild;
        var s = safnaBreytingum(slot);
        if (!s.breytingar.length) { slot.dataset.breyta = ''; teikna(slot, felag, s.rangt ? s.rangt + ' lína var með ógild gildi og var sleppt. Engu var breytt.' : 'Engu var breytt.'); return; }
        var r = slot.__r, deilt = (r.deilt && r.deilt.length > 1) ? '\n\nHópurinn er líka notaður af: ' + r.deilt.filter(function (x) { return x !== felag; }).join(', ') + '.' : '';
        var texti = 'Vista sérverð á ' + s.breytingar.length + (s.breytingar.length === 1 ? ' línu' : ' línur') + ' hjá „' + felag + '“?\n\nBreytingin gildir strax á nýja reikninga, úttektir og skýrslur.' + deilt;
        var ok = (window.Confirm && Confirm.show) ? await Confirm.show(texti) : window.confirm(texti);
        if (!ok) return;
        try {
          var res = await vista(r.hopurId, felag, s.breytingar, heimild);
          var d = await saekja(felag, true); slot.__r = reiknaUr(d); slot.dataset.breyta = ''; slot.__heimild = '';
          teikna(slot, felag, '✓ Vistað — ' + res.n + (res.n === 1 ? ' lína' : ' línur') + ' uppfærðar' + (s.rangt ? ' · ' + s.rangt + ' sleppt vegna ógildra gilda' : '') + '. Nýir reikningar og skýrslur lesa þetta verð.');
        } catch (err) {
          console.warn('[578] vistun', err);
          alert('Vistun mistókst — ekkert var vistað: ' + (err && err.message || err));
        }
      }
    });
    // afsláttur ↔ verð haldast samstillt þegar skrifað er í reit
    slot.addEventListener('input', function (e) {
      var inp = e.target; if (!inp || !inp.matches || !inp.matches('._rfsv_in')) return;
      var tr = inp.closest('tr'); if (!tr) return;
      var list = tala(tr.dataset.list), f = inp.getAttribute('data-f'), val = tala(inp.value);
      if (!(list > 0)) return;
      var p = tr.querySelector('[data-f="pct"]'), v = tr.querySelector('[data-f="verd"]');
      if (f === 'pct' && val != null && val >= 0 && val <= 100) { v.value = inntak(list * (1 - val / 100)); tr.dataset.src = 'pct'; }
      else if (f === 'verd' && val != null && val > 0) { p.value = inntak((1 - val / list) * 100); tr.dataset.src = 'verd'; }
      else return;
      tr.dataset.dirty = '1'; delete tr.dataset.clear;
    });
  }

  async function fylla(slot, felag) {
    if (!slot) return;
    css();
    if (!slot.dataset.fyllt) slot.innerHTML = '<div class="_rfsv_bid">Sæki sérverð…</div>';
    try {
      var d = await saekja(felag, false);
      slot.__r = reiknaUr(d);
      tengja(slot, felag);
      teikna(slot, felag);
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
    if (!slot) return;
    if (slot.dataset.breyta === '1') return;     // í miðri breytingu — ekki endurteikna undan notandanum
    fylla(slot, felag);
  }

  window.RekfServerd = { reikna: reikna, html: html, fylla: fylla, opna: opna, vista: vista, saekja: saekja, reiknaUr: reiknaUr };
})();
