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
 * SVIÐIN (28.12.2026, Agnar: „svo það sé léttara að stilla afsláttinn fyrir rekstrarfélög, með þá sviðum … slökkvitækjaþjónustuverð,
 * brunakerfisþjónustuverð … svo sé ekki bara endalaust langur listi"): flipinn opnast á einu spjaldi per svið (SVID) með % EÐA föstu verði
 * á hvern flokk hópsins; línurnar opnast aðeins þegar beðið er um þær, eitt svið í einu. Flokkarnir eru þeir SÖMU og hópasýslan (296)
 * skrifar og allir verðleggjendur lesa (dálkar discount_tiers og extra[<sérflokkur>]) — engin ný geymsla. Sérflokkur sem Agnar bætir við í
 * 296 birtist sjálfkrafa undir „Önnur kerfi". Félag ÁN hóps fær sömu spjöldin auð; vistun stofnar þá hóp með nafni félagsins og tengir
 * eignirnar með sömu leið og fellilistinn „Grunn-afsláttur" (175, RekfAfslattur.setja). Auður reitur = ekkert skráð á flokkinn; 0 = enginn
 * afsláttur. Línur og svið eru aldrei í breytingu samtímis, svo grunngildi línu er alltaf það sem er vistað.
 *
 * Opið: window.RekfServerd = { reikna, html, fylla, opna, vista, saekja, reiknaUr, flokkaBreytingar, skilmalar } — reikna, html og
 * flokkaBreytingar eru hrein föll (prófuð í test/rekstrarfelag-serverd.test.cjs og test/serverd-svid.test.cjs).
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
        if (c === 'fast_service' || c === 'akstur_vinna' || c === 'vinna') return true;
      }
    } catch (_) { /* regluna að neðan notuð */ }
    return RE_UNDAN.test(String(nafn || ''));
  }

  // Röð flokkanna í töflunni; sérflokkar (extra) á eftir innbyggðu flokkunum, svo fastir liðir, svo utan flokka.
  var ROD = ['ext_service', 'ext_refill', 'hose_service', 'detector_service', 'general_service', 'hardware_purchase'];

  // ── sviðin ──────────────────────────────────────────────────────────────────
  // fast: false → aðeins prósenta (eitt fast verð á allar skoðunarlínur kerfis hefur enga merkingu). sama: reiturinn „Sama á allt sviðið".
  var SVID = [
    { key: 'slokk', heiti: 'Slökkvitækjaþjónusta', flokkar: ['ext_service', 'ext_refill', 'hose_service', 'detector_service'], fast: true, sama: true },
    { key: 'bruna', heiti: 'Brunakerfisþjónusta', flokkar: ['brunakerfi'], fast: false },
    { key: 'onnur', heiti: 'Önnur kerfi', flokkar: ['sprinkler', 'stigleidsla'], fast: false },
    { key: 'vorur', heiti: 'Ný tæki og vörur', flokkar: ['hardware_purchase'], fast: false },
    { key: 'vinna', heiti: 'Akstur, vinna og annað', flokkar: ['akstur_vinna', 'vinna', 'general_service'], fast: true }   // akstur og vinna sitt hvor flokkurinn: fast akstursverð má aldrei lenda á tímavinnu
  ];
  var STUTT = { ext_service: 'Yfirferð', ext_refill: 'Hleðsla', hose_service: 'Brunaslöngur', detector_service: 'Reykskynjarar', brunakerfi: 'Allar skoðunarlínur',
    sprinkler: 'Sprinkler', stigleidsla: 'Stigleiðslur', hardware_purchase: 'Af listaverði', akstur_vinna: 'Akstur', vinna: 'Vinna', general_service: 'Aðrir þjónustuliðir' };
  // Dálkar innbyggðu flokkanna í discount_tiers; allt annað er sérflokkur í extra[<lykill>]
  var INNB = { ext_service: 1, ext_refill: 1, hose_service: 1, detector_service: 1, general_service: 1, hardware_purchase: 1 };
  function hratt(tier, key) {   // skráða gildið á hópnum, óháð því hvort hann er virkur
    if (!tier) return { pct: null, verd: null };
    if (INNB[key]) return { pct: num(tier[key + '_pct']), verd: num(tier[key + '_verd']) };
    var e = tier.extra && typeof tier.extra === 'object' ? tier.extra[key] : null;
    return { pct: e ? num(e.pct) : null, verd: e ? num(e.verd) : null };
  }
  function medFlokkum(tier, br) {   // hópurinn eins og hann verður með breytingunum — forskoðun og vistun nota sama fallið
    var t = Object.assign({ tier_name: '', virkt: true }, tier || {}); t.extra = Object.assign({}, t.extra && typeof t.extra === 'object' ? t.extra : {});
    (br || []).forEach(function (b) {
      if (INNB[b.key]) { t[b.key + '_pct'] = b.pct; t[b.key + '_verd'] = b.verd; }
      else t.extra[b.key] = Object.assign({}, t.extra[b.key], { pct: b.pct, verd: b.verd });
    });
    return t;
  }
  // drog = { <flokkur>: { pct: '20', verd: '' } } úr reitunum → { breytingar: [{ key, pct, verd, varPct, varVerd }], rangt: [<flokkur>] }
  function flokkaBreytingar(tier, drog) {
    var ut = [], rangt = [];
    Object.keys(drog || {}).forEach(function (k) {
      var d = drog[k] || {}, pt = String(d.pct == null ? '' : d.pct).trim(), vt = String(d.verd == null ? '' : d.verd).trim();
      var p = pt === '' ? null : innslattur(pt), v = vt === '' ? null : innslattur(vt), var_ = hratt(tier, k);
      if ((pt !== '' && (p == null || p < 0 || p > 100)) || (vt !== '' && !(v > 0))) { rangt.push(k); return; }
      if (p != null) p = Math.round(p * 100) / 100;
      if (p === var_.pct && v === var_.verd) return;
      ut.push({ key: k, pct: p, verd: v, varPct: var_.pct, varVerd: var_.verd });
    });
    return { breytingar: ut, rangt: rangt };
  }
  // Greiðslufrestur o.fl. sem stendur aðeins í texta hópsins — null þegar hann nefnir hann ekki (aldrei gefið sér)
  function skilmalar(txt) {
    var m = /grei[ðd]slufrest\S*\s*:?\s*(\d{1,3})\s*dag/i.exec(String(txt || ''));
    return { greidslufrestur: m ? +m[1] : null };
  }
  function byggjaSvid(ut, tier, cats, aukaKeys) {
    var hop = {}; ut.hopar.forEach(function (g) { hop[g.key] = g; });
    var notad = {}; SVID.forEach(function (s) { s.flokkar.forEach(function (k) { notad[k] = 1; }); });
    var auka = aukaKeys.filter(function (k) { return !notad[k] && !INNB[k] && !(cats[k] && cats[k].hidden); });
    Object.keys(tier && tier.extra && typeof tier.extra === 'object' ? tier.extra : {}).forEach(function (k) {
      if (k.charAt(0) === '_' || notad[k] || auka.indexOf(k) >= 0) return;
      var h = hratt(tier, k); if (h.pct != null || h.verd != null) auka.push(k);
    });
    return SVID.map(function (s) {
      var keys = s.key === 'onnur' ? s.flokkar.concat(auka) : s.flokkar, kaflar = [];
      if (s.key === 'bruna' && ut.brunakerfi.linur.length) kaflar.push({ heiti: 'Skoðunarlínur brunakerfis', linur: ut.brunakerfi.linur });
      keys.concat(s.key === 'vinna' ? ['fast_service'] : []).forEach(function (k) { var g = hop[k]; if (g) kaflar.push({ key: k, heiti: k === 'fast_service' ? 'Fastir liðir' : (g.heiti || k), linur: g.linur }); });
      var linur = 0, sv = 0; kaflar.forEach(function (g) { linur += g.linur.length; g.linur.forEach(function (l) { if (l.sv) sv++; }); });
      return { key: s.key, heiti: s.heiti, fast: s.fast, sama: !!s.sama, kaflar: kaflar, linur: linur, serverd: sv,
        flokkar: keys.map(function (k) { var h = hratt(tier, k); return { key: k, heiti: STUTT[k] || (cats[k] && (cats[k].stutt || cats[k].label)) || k, pct: h.pct, verd: h.verd }; }) };
    });
  }

  // ── hreina fallið: öll útreikningur, engin DOM ──────────────────────────────
  // inn = { tier, vorur:[{id,nafn,flokkur,verd_an_vsk,virkt}], brunakerfi:[{name,price,teg}], E, overrides }
  function normName(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function utanServerda(tier) {
    var t = Object.assign({}, tier), ex = Object.assign({}, tier.extra && typeof tier.extra === 'object' ? tier.extra : {});
    delete ex._serverd; t.extra = ex; return t;
  }
  function reikna(inn) {
    inn = inn || {};
    var enginn = !inn.tier, E = inn.E;
    var tier = enginn ? { id: null, tier_name: '', athugasemd: '', virkt: true, extra: {} } : inn.tier;   // án hóps: listaverð á öllu, sömu svið
    var ut = { hopurId: enginn ? null : tier.id, deilt: inn.deilt || [], serverdAlls: 0, svid: [],
      hopur: enginn ? '' : String(tier.tier_name || ('hópur ' + tier.id)), athugasemd: String(tier.athugasemd || ''),
      virkt: !enginn && tier.virkt !== false, flokkar: [], hopar: [], brunakerfi: { pct: null, linur: [], heiti: 'Brunakerfi · skoðunarlínur' }, sercat: [] };
    if (!E) return ut;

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
        if (k.charAt(0) === '_' || ut.flokkar.some(function (f) { return f.key === k; })) return;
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
    ut.svid = byggjaSvid(ut, tier, cats, aukaKeys);
    return ut;
  }

  // ── framsetning (hreint: skilar streng) ──────────────────────────────────────
  function inntak(v) { var h = String(Math.round(v * 100) / 100).split('.'); return h[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (h[1] ? ',' + h[1] : ''); }   // innslattur() les sama snið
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

  function gildiTxt(f) { return f.verd != null ? kr(f.verd) + ' kr' : (f.pct != null ? (f.pct > 0 ? '−' + pctTxt(f.pct) + ' %' : '0 %') : ''); }
  function plata(sv) {   // eitt orð í haus sviðsins: sama prósenta á öllu, bil, föst verð eða ekkert skráð
    var fast = sv.flokkar.filter(function (f) { return f.verd != null; }).length;
    var p = sv.flokkar.filter(function (f) { return f.verd == null && f.pct != null; }).map(function (f) { return f.pct; });
    if (fast) return p.length ? 'Föst verð og %' : 'Fast verð';
    if (!p.length) return 'Ekkert skráð';
    var lo = Math.min.apply(null, p), hi = Math.max.apply(null, p);
    return lo === hi ? (hi > 0 ? '−' + pctTxt(hi) + ' %' : '0 %') : pctTxt(lo) + '–' + pctTxt(hi) + ' %';
  }
  function svidSpjald(sv, opt) {
    var drog = opt.drog || {}, las = opt.breyta ? ' disabled' : '';
    var h = '<section class="_rfsv_sp _rfsv_sp_' + sv.key + '" data-svid="' + sv.key + '"><header class="_rfsv_sph"><b>' + esc(sv.heiti) + '</b><span class="_rfsv_plata" data-rfsv-plata>' + esc(plata(sv)) + '</span></header><div class="_rfsv_spb">';
    if (sv.sama) h += '<label class="_rfsv_fl _rfsv_sama"><span>Sama á allt sviðið</span><span class="_rfsv_gildi"><input class="_rfsv_in" data-rfsv-sama inputmode="decimal" autocomplete="off" aria-label="' + esc('Sama prósenta á allt: ' + sv.heiti) + '"' + las + '><i>%</i></span></label>';
    h += '<div class="_rfsv_fll">';
    sv.flokkar.forEach(function (f) {
      var d = drog[f.key], p = d ? d.pct : (f.pct == null ? '' : inntak(f.pct)), v = d ? d.verd : (f.verd == null ? '' : inntak(f.verd));
      var medFast = sv.fast || f.verd != null;   // skráð fast verð er aldrei falið, þótt sviðið bjóði það ekki
      h += '<div class="_rfsv_fl" data-fl="' + esc(f.key) + '"><span>' + esc(f.heiti) + '</span><span class="_rfsv_gildi">' +
        '<input class="_rfsv_in" data-fk="pct" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="' + esc(f.heiti + ', afsláttur í prósentum') + '" value="' + esc(p) + '"' + las + '><i>%</i>' +
        (medFast ? '<em>eða</em><input class="_rfsv_in _rfsv_inv" data-fk="verd" inputmode="decimal" autocomplete="off" placeholder="–" aria-label="' + esc(f.heiti + ', fast verð í krónum án vsk') + '" value="' + esc(v) + '"' + las + '><i>kr</i>' : '') + '</span></div>';
    });
    h += '</div>';
    if (sv.key === 'vinna') h += '<p class="_rfsv_sk">Akstur gildir í Sölu, ekki í úttektum.</p>';
    if (sv.linur) h += '<button type="button" class="_rfsv_b _rfsv_sja" data-rfsv-linur="' + sv.key + '" aria-expanded="' + (opt.opid === sv.key) + '">' + (opt.opid === sv.key ? 'Fela línur' : 'Sjá ' + sv.linur + (sv.linur === 1 ? ' línu' : ' línur')) + (sv.serverd ? ' · ' + sv.serverd + ' með eigið verð' : '') + '</button>';
    return h + '</div></section>';
  }
  // Línur eins sviðs (undir spjöldunum) — aldrei allur listinn í einu
  function linuHtml(r, opt) {
    var sv = null; r.svid.forEach(function (x) { if (x.key === opt.opid) sv = x; });
    if (!sv) return '';
    var br = !!opt.breyta, h = '<section class="_rfsv_sp _rfsv_lp"><header class="_rfsv_sph"><b>' + esc(sv.heiti) + ' · línur</b>';
    if (!br && r.hopurId != null) h += '<button type="button" class="_rfsv_b" data-rfsv-breyta' + (opt.drogTil ? ' disabled title="Vistaðu eða hættu við sviðin fyrst"' : '') + '>Breyta stökum línum</button>';
    h += '</header><div class="_rfsv_spb">';
    if (br) h += '<p class="_rfsv_sk">Verð á stakri línu gengur framar prósentu og föstu verði sviðsins. ↺ tekur það af aftur.</p>';
    sv.kaflar.forEach(function (g) { h += (sv.kaflar.length > 1 ? '<h4 class="_rfsv_h">' + esc(g.heiti) + ' <em>' + g.linur.length + '</em></h4>' : '') + toflu(g.linur, { breyta: br, fyrsta: 'Lína' }); });
    return h + '</div></section>';
  }

  function html(r, opt) {
    opt = opt || {};
    if (!r || !r.svid || !r.svid.length) return '<div class="_rfsv_tomt">Afsláttarvélin er ekki hlaðin — endurhladdu síðuna.</div>';
    var til = !!r.hopur, drogTil = !!opt.drogTil;
    var h = '<div class="_rfsv">';
    h += '<div class="_rfsv_haus"><div class="_rfsv_t">Afsláttur og sérverð · ' + esc(opt.felag || '') + '</div><div class="_rfsv_s">' +
      (til ? 'Hópur „' + esc(r.hopur) + '“ · verð án vsk · auður reitur: ekkert skráð, 0: enginn afsláttur · fast verð gildir aðeins undir listaverði' : 'Verð án vsk') + '</div></div>';
    if (!til) h += '<div class="_rfsv_vidv _rfsv_gult"><b>Enginn afsláttarhópur er skráður á félagið.</b> Fylltu út sviðin hér að neðan og vistaðu. Þá verður til hópur með nafni félagsins og allar eignir þess fylgja honum.</div>';
    else if (!r.virkt) h += '<div class="_rfsv_vidv">Hópurinn er merktur óvirkur — enginn afsláttur er reiknaður á reikninga.</div>';
    if (opt.melding) h += '<div class="_rfsv_mel" role="status">' + esc(opt.melding) + '</div>';
    if (r.deilt && r.deilt.length > 1) h += '<div class="_rfsv_vidv">Hópurinn „' + esc(r.hopur) + '“ er líka notaður af: ' + esc(r.deilt.filter(function (x) { return x !== opt.felag; }).join(', ')) + '. Breyting hér gildir hjá þeim öllum.</div>';
    h += '<div class="_rfsv_grind">' + r.svid.map(function (sv) { return svidSpjald(sv, opt); }).join('') + '</div>';
    var af = (opt.breyta || drogTil) ? '' : ' disabled';
    h += '<div class="_rfsv_stika"><label class="_rfsv_heim">Heimild <input type="text" data-rfsv-heimild placeholder="t.d. tilboð 02.11.2026" value="' + esc(opt.heimild || '') + '"></label>' +
      '<button type="button" class="_rfsv_b _rfsv_b1" data-rfsv-vista' + af + '>' + (til ? 'Vista' : 'Stofna hóp og vista') + '</button><button type="button" class="_rfsv_b" data-rfsv-haetta' + af + '>Hætta við</button></div>';
    h += '<div data-rfsv-linusvaedi>' + linuHtml(r, opt) + '</div>';
    if (r.athugasemd) h += '<details class="_rfsv_skil"><summary>Skilmálar og aðrir liðir</summary><div>' + esc(r.athugasemd) + '</div></details>';
    return h + '</div>';
  }

  // ── CSS ───────────────────────────────────────────────────────────────────
  function css() {
    if (document.getElementById('rf-serverd-css')) return;
    var s = document.createElement('style'); s.id = 'rf-serverd-css';
    // Brunastál C (sömu tákn og 413). N lyftir sérhæfninni yfir appham, sem blæs annars upp takka og reiti.
    var N = ':not(#_sv1):not(#_sv2):not(#_sv3):not(#_sv4)';
    var METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    var SILFUR = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    var MONO = '"JetBrains Mono",ui-monospace,monospace';
    s.textContent = [
      '._rfsv{padding:12px;color:#141822;container-type:inline-size;background:linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%);border-radius:12px;font-family:"IBM Plex Sans",system-ui,sans-serif}',
      '._rfsv_haus{margin:0 2px 10px}',
      '._rfsv_t{font-size:15px;font-weight:700;line-height:1.25;color:#141822}',
      '._rfsv_s{font-size:12px;color:#3a4250;margin-top:2px}',
      // sviðin: slökkvitæki stendur á móti tveimur röðum svo ekkert autt pláss verði (3 dálkar · 2 · 1, mælt á gámnum)
      '._rfsv_grind{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}',
      '@container (min-width:560px){._rfsv_grind{grid-template-columns:repeat(2,minmax(0,1fr))}._rfsv_sp_slokk{grid-column:1 / -1}._rfsv_sp_slokk ._rfsv_fll{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:22px}}',
      '@container (min-width:900px){._rfsv_grind{grid-template-columns:repeat(3,minmax(0,1fr))}._rfsv_sp_slokk{grid-column:auto;grid-row:span 2}._rfsv_sp_slokk ._rfsv_fll{grid-template-columns:minmax(0,1fr)}}',
      '._rfsv_sp{background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 8px 20px -10px rgba(10,14,22,.45);overflow:hidden;display:flex;flex-direction:column;min-width:0}',
      '._rfsv_sph{position:relative;display:flex;align-items:center;gap:10px;min-height:46px;box-sizing:border-box;padding:5px 16px 5px 20px;background:' + METAL + ';border-bottom:1px solid #000}',
      '._rfsv_sph b{color:#fff!important;font-size:15px;font-weight:600;line-height:1.2;min-width:0}',
      '._rfsv_sph::before,._rfsv_sph::after{content:"";position:absolute;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)}',
      '._rfsv_sph::before{left:7px}._rfsv_sph::after{right:6px}',
      '._rfsv_plata{margin-left:auto;flex:none;display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILFUR + ';font:700 11px/1 ' + MONO + ';color:#1f2530!important;white-space:nowrap}',
      '._rfsv_spb{padding:10px 14px 12px;display:flex;flex-direction:column;gap:8px;flex:1}',
      '._rfsv_fll{display:grid;grid-template-columns:minmax(0,1fr)}',
      '._rfsv_fl{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;padding:5px 0;border-bottom:1px solid rgba(20,24,34,.1);font-size:13.5px;font-weight:600}',
      '._rfsv_sp:not(._rfsv_sp_slokk) ._rfsv_fl:last-child{border-bottom:0}',
      '._rfsv_sama{background:#eef1f6;border:1px solid rgba(20,24,34,.14);border-radius:8px;padding:5px 8px 5px 12px;cursor:text}',
      '._rfsv_gildi{display:inline-flex;align-items:center;gap:5px;margin-left:auto;white-space:nowrap}',
      '._rfsv_gildi i,._rfsv_gildi em{font-style:normal;font-weight:500;font-size:12.5px;color:#3a4250}',
      '._rfsv_gildi em{padding:0 3px}',
      '._rfsv ._rfsv_in' + N + '{width:58px!important;min-width:0!important;height:36px!important;min-height:36px!important;box-sizing:border-box!important;margin:0!important;padding:0 7px!important;text-align:right;border:1px solid rgba(20,24,34,.32)!important;border-radius:6px!important;background:#fff!important;color:#141822!important;font:600 13px/1 ' + MONO + '!important;font-variant-numeric:tabular-nums}',
      '._rfsv ._rfsv_inv' + N + '{width:78px!important}',
      '._rfsv ._rfsv_in' + N + '::placeholder{color:#5b6472;opacity:1}',
      '._rfsv ._rfsv_in' + N + ':focus{outline:2px solid #971515!important;outline-offset:1px}',
      '._rfsv ._rfsv_in' + N + ':disabled{background:#e9ecf1!important;color:#3a4250!important}',
      '._rfsv_fl[data-dirty="1"]{background:#fff3d6;box-shadow:-6px 0 0 #fff3d6,6px 0 0 #fff3d6}',
      '._rfsv_fl[data-rangt="1"] ._rfsv_in' + N + '{border-color:#b0201b!important;background:#fdecea!important}',
      '._rfsv_sk{margin:0;font-size:12px;line-height:1.4;color:#3a4250}',
      '._rfsv ._rfsv_b' + N + '{display:inline-flex!important;align-items:center;justify-content:center;width:auto!important;min-height:36px!important;height:auto!important;margin:0!important;padding:6px 13px!important;border-radius:8px!important;border:1px solid rgba(20,24,34,.28)!important;background:' + SILFUR + '!important;color:#1f2530!important;font:600 13px/1.2 "IBM Plex Sans",system-ui,sans-serif!important;cursor:pointer;text-transform:none!important;letter-spacing:0!important}',
      '._rfsv ._rfsv_b1' + N + '{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;color:#fff!important;border-color:#000!important}',
      '._rfsv ._rfsv_b' + N + ':disabled{opacity:.38;pointer-events:none}',
      '._rfsv ._rfsv_b' + N + ':focus-visible{outline:2px solid #971515!important;outline-offset:2px}',
      '._rfsv ._rfsv_sja' + N + '{margin-top:auto!important;width:100%!important}',
      '._rfsv ._rfsv_sph ._rfsv_b' + N + '{margin-left:auto!important}',
      '._rfsv_lp{margin-top:12px}',
      '._rfsv_h{margin:6px 0 0;font-size:13px;font-weight:700;color:#141822;display:flex;gap:8px;align-items:baseline}',
      '._rfsv_h em{font-style:normal;font-weight:500;color:#5b6472;font-size:12px}',
      '._rfsv_skrun{overflow-x:auto;border:1px solid rgba(20,24,34,.16);border-radius:8px;background:#fff;-webkit-overflow-scrolling:touch}',
      // `.view table{display:block!important;…}` (sameiginlegt farsímasnið) hefur sérhæfni 0,1,1 — þessi slóð 0,3,1 svo taflan verði aftur tafla
      '._rfsv ._rfsv_skrun table._rfsv_tbl{display:table!important;width:100%!important;max-width:none!important;overflow:visible!important;border-collapse:collapse!important;font-size:12.5px;min-width:0}',
      '._rfsv_tbl th{background:#232a37;color:#e6edf8;font-weight:700;text-align:left;padding:7px 10px;font-size:11.5px;letter-spacing:.02em;white-space:nowrap}',
      '._rfsv ._rfsv_skrun table._rfsv_tbl th.r{text-align:right!important}',
      '._rfsv_tbl td{padding:6px 10px;border-top:1px solid rgba(20,24,34,.09)}',
      '._rfsv_tbl .r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '._rfsv_tbl tbody tr:nth-child(even){background:#f8f9fb}',
      '._rfsv_ut td{color:#4a5362}',
      '._rfsv_vidv{border:1px solid #c0241f;border-radius:8px;background:#fdecea;color:#7a1713;padding:8px 12px;font-size:12.5px;line-height:1.45;margin-bottom:10px}',
      '._rfsv_gult{border-color:#b98a17;background:#fff8e6;color:#4d3703}',
      '._rfsv_stika{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0 0;padding:10px 12px;background:#fff;border:1px solid rgba(20,24,34,.2);border-radius:10px}',
      '._rfsv_heim{display:flex;gap:8px;align-items:center;font-size:12.5px;font-weight:600;color:#2b323e;flex:1 1 240px;min-width:0}',
      '._rfsv ._rfsv_heim input' + N + '{flex:1;width:auto!important;min-width:0!important;height:36px!important;min-height:36px!important;margin:0!important;border:1px solid rgba(20,24,34,.25)!important;border-radius:8px!important;padding:0 10px!important;background:#fff!important;color:#141822!important;font:400 13px/1 "IBM Plex Sans",system-ui,sans-serif!important}',
      '._rfsv_pilla{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;background:#f3e3b8;color:#5a3d00;font-size:11px;font-weight:700;vertical-align:middle}',
      '._rfsv ._rfsv_hr' + N + '{border:1px solid rgba(20,24,34,.25)!important;background:#fff!important;color:#141822!important;border-radius:6px!important;width:36px!important;min-width:36px!important;height:36px!important;min-height:36px!important;padding:0!important;margin:0!important;cursor:pointer;font-size:15px!important}',
      '._rfsv_tbl tr[data-dirty="1"] td{background:#fff3d6}',
      '._rfsv_mel{border:1px solid #b9dcc5;background:#edf7f0;color:#123d22;border-radius:8px;padding:8px 12px;font-size:12.5px;margin-bottom:10px}',
      '._rfsv_skil{border:1px solid rgba(20,24,34,.2);border-radius:10px;background:#fff;margin:12px 0 0;font-size:12.5px;line-height:1.5}',
      '._rfsv_skil summary{cursor:pointer;padding:10px 12px;font-weight:700}',
      '._rfsv_skil div{padding:0 12px 11px;color:#2b323e;white-space:pre-line}',
      '._rfsv_tomt,._rfsv_bid{padding:18px 16px;font-size:13px;color:#2b323e}',
      '._rfsv_bid button{margin-left:8px;border:1px solid rgba(20,24,34,.25);border-radius:6px;background:#fff;padding:3px 10px;cursor:pointer;font:600 12px inherit}',
      // þröngur gámur (sími): heiti og reitir á einni línu, og hver verðlína verður tveggja raða svo ekkert hverfi út fyrir kantinn
      '@container (max-width:430px){._rfsv_gildi em{display:none}._rfsv_gildi{gap:4px}._rfsv_fl{gap:4px 6px;font-size:13px}._rfsv ._rfsv_fll ._rfsv_in' + N + '{width:50px!important}._rfsv ._rfsv_fll ._rfsv_inv' + N + '{width:70px!important}}',
      '@container (max-width:559px){._rfsv' + N + ' ._rfsv_skrun table._rfsv_tbl{display:block!important}._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl thead{display:none!important}._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tbody{display:block!important}' +
        '._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tbody tr{display:flex!important;flex-wrap:wrap;align-items:center;gap:2px 10px;padding:8px 10px!important;margin:0!important;border-top:1px solid rgba(20,24,34,.12)}' +
        '._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tbody td{display:block!important;border:0!important;padding:0!important;margin:0!important;width:auto!important;min-height:0!important;height:auto!important;background:none!important;box-shadow:none!important}' +
        '._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tbody td:first-child{flex:1 1 100%;font-weight:600}._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tbody td:nth-child(2){margin-right:auto;color:#4a5362}._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tbody td:empty{display:none!important}' +
        '._rfsv' + N + ' ._rfsv_skrun ._rfsv_tbl tr[data-dirty="1"]{background:#fff3d6!important}}',
      // snerting: 44 px markhæð í síma og appham
      'html[data-viewmode="mobile"] ._rfsv ._rfsv_in' + N + ',html[data-viewmode="mobile"] ._rfsv ._rfsv_b' + N + ',html[data-viewmode="mobile"] ._rfsv ._rfsv_heim input' + N + ',html[data-viewmode="mobile"] ._rfsv ._rfsv_hr' + N + ',body.appmode ._rfsv ._rfsv_in' + N + ',body.appmode ._rfsv ._rfsv_b' + N + ',body.appmode ._rfsv ._rfsv_heim input' + N + ',body.appmode ._rfsv ._rfsv_hr' + N + '{min-height:44px!important}'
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
    // Sérflokkarnir (akstur, brunakerfi, sprinkler …) ráða í hvaða svið línurnar lenda — bíða eftir þeim, annars teiknast þær á röngum stað
    // og umsamið akstursverð sýndist fullt verð
    if (window.Afslattarhopar && Afslattarhopar.flokkar && !(await Afslattarhopar.flokkar())) throw new Error('afsláttarflokkarnir náðust ekki');
    var tier = null, deilt = [];
    if (id != null) {
      var t = await sb.from('discount_tiers').select('*').eq('id', id).maybeSingle(); if (t.error) throw t.error;
      tier = t.data || null;
    }
    var vo = await DB.fetchAll(function (fra, til) { return sb.from('vorur').select('id,nafn,flokkur,verd_an_vsk,virkt').order('nafn').order('id').range(fra, til); });   // 24.12.2026: .limit(2000) fékk aldrei fleiri en 1000
    if (id != null) {
      var dl = await sb.from('rekstrarfelag_afslattur').select('rekstrarfelag').eq('discount_tier_id', id);
      if (dl.error) throw dl.error;   // annars hyrfi viðvörunin „hópurinn er líka notaður af …" þegjandi
      deilt = (dl.data || []).map(function (x) { return x.rekstrarfelag; });
    }
    var br = [];
    try { br = (window.BrunakerfiSkyrsla && BrunakerfiSkyrsla.priceItems) ? BrunakerfiSkyrsla.priceItems() : []; } catch (_) { br = []; }
    var ov = {}; try { ov = (window.AppSettings && AppSettings.path && AppSettings.path('afslattarflokkar_vorur')) || {}; } catch (_) { ov = {}; }
    var v = { tier: tier, vorur: vo || [], brunakerfi: br, overrides: ov, deilt: deilt };
    _geymt[felag] = { t: Date.now(), v: v };
    return v;
  }

  function reiknaUr(d) { return reikna({ tier: d.tier, vorur: d.vorur, brunakerfi: d.brunakerfi, E: window.DiscountEngine, overrides: d.overrides, deilt: d.deilt }); }

  // ── vistun á sérverði (EINA skrifleiðin) ─────────────────────────────────────
  // breytingar: [{ lykill, pct?, verd?, eyda? }] — aðeins `extra._serverd` á afsláttarhópnum breytist.
  // flokkar (valkvætt): úr flokkaBreytingar() — % eða fast verð á heilan flokk; dálkur hópsins eða extra[<sérflokkur>]
  async function vista(tierId, felag, breytingar, heimild, flokkar) {
    var sb = window.DB && DB.sb; if (!sb) throw new Error('engin tenging við gagnagrunn');
    breytingar = breytingar || []; flokkar = flokkar || [];
    if (!breytingar.length && !flokkar.length) return { n: 0 };
    var cur = await sb.from('discount_tiers').select('*').eq('id', tierId).maybeSingle();
    if (cur.error) throw cur.error;
    if (!cur.data) throw new Error('afsláttarhópurinn finnst ekki');
    flokkar.forEach(function (f) {   // gildið sem notandinn sá verður að standa enn — annars er hann að breyta öðru en hann heldur
      var nu = hratt(cur.data, f.key);
      if (nu.pct !== f.varPct || nu.verd !== f.varVerd) throw new Error('afslætti félagsins var breytt annars staðar á meðan — ekkert var vistað. Endurhlaðið og reyndu aftur');
    });
    var medFl = medFlokkum(cur.data, flokkar), dalkar = {};
    flokkar.forEach(function (f) { if (INNB[f.key]) { dalkar[f.key + '_pct'] = f.pct; dalkar[f.key + '_verd'] = f.verd; } });
    var extra = medFl.extra;
    var sv = Object.assign({}, extra._serverd && typeof extra._serverd === 'object' ? extra._serverd : {});
    var now = new Date().toISOString();
    breytingar.forEach(function (b) {
      if (b.eyda) { delete sv[b.lykill]; return; }
      sv[b.lykill] = { pct: b.pct != null ? b.pct : null, verd: b.verd != null ? b.verd : null, heimild: heimild || '', ts: now };
    });
    if (Object.keys(sv).length) extra._serverd = sv; else delete extra._serverd;
    // updated_at ber saman: hafi einhver breytt hópnum frá því hann var lesinn skrifast EKKERT (engin yfirskrift á vinnu annars)
    var q = sb.from('discount_tiers').update(Object.assign(dalkar, { extra: extra, updated_at: now })).eq('id', tierId);
    q = cur.data.updated_at ? q.eq('updated_at', cur.data.updated_at) : q;
    var up = await q.select('id');
    if (up.error) throw up.error;
    if (!up.data || !up.data.length) throw new Error('hópnum var breytt annars staðar á meðan — ekkert var vistað. Endurhlaðið og reyndu aftur');
    try {
      var au = await sb.from('audit_log').insert({ user_email: 'Sérverð-flipi', action: 'serverd_breyting', table_name: 'discount_tiers', row_id: String(tierId),
        details: { felag: felag, heimild: heimild || '', breytingar: breytingar, flokkar: flokkar } });
      if (au && au.error) console.warn('[578] audit_log', au.error);   // skráin er viðbót — bilun hennar stöðvar ekki vistunina sem tókst
    } catch (e) { console.warn('[578] audit_log', e); }
    try { if (window.Afslattarhopar) { Afslattarhopar.forget && Afslattarhopar.forget(); Afslattarhopar.reload && Afslattarhopar.reload(); } } catch (_) { /* skyndiminni hinna endurnýjast sjálft */ }
    _geymt = {};   // hópurinn getur átt fleiri félög
    try { if (window.RekfAfslattur) RekfAfslattur.gleyma(); } catch (_) { /* haus prófílsins endurnýjast eftir 60 s */ }
    return { n: breytingar.length + flokkar.length };
  }

  // Nýr hópur fyrir félag sem á engan. Tengingin (staðfesting, eignir, kennitölur, rekstrarfélagið) er sama leið og fellilistinn í 175.
  async function stofna(felag, flokkar, heimild) {
    var sb = window.DB && DB.sb; if (!sb) throw new Error('engin tenging við gagnagrunn');
    if (!window.RekfAfslattur || !RekfAfslattur.setja) throw new Error('Rekstrarfélagasíðan er ekki hlaðin — endurhladdu síðuna');
    var lysing = flokkar.map(flokkurTxt).join('\n');
    return RekfAfslattur.setja(felag, { nafn: felag, lysing: lysing, stofna: async function () {
      var t = medFlokkum({ tier_name: felag, virkt: true, athugasemd: heimild || null, extra: {} }, flokkar);
      var r = await sb.from('discount_tiers').insert(t).select('id').single();
      if (r.error) throw (r.error.code === '23505' ? new Error('hópur með nafninu „' + felag + '“ er þegar til — veldu hann í „Grunn-afsláttur“ efst á prófílnum') : r.error);
      return r.data.id;
    } });
  }

  // ── viðmót ──────────────────────────────────────────────────────────────────
  function tala(v) { var n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : null; }
  // það sem maður slær inn: 2.500 er tvö þúsund og fimm hundruð (áður lesið sem 2,5 kr); data-gildin í töflunni fara um tala()
  function innslattur(v) {   // eining má fylgja („2.500 kr", „20 %"); annað en tala er ógilt, aldrei lesið að hluta
    var s = String(v == null ? '' : v).replace(/\s/g, '').replace(/(kr\.?|%)$/i, '').replace(/\.(?=\d{3}(?:[.,]|$))/g, '');
    return /^\d+([.,]\d+)?$/.test(s) ? tala(s) : null;
  }

  function flokkurHeiti(key) { var h = ''; SVID.forEach(function (sv) { if (sv.flokkar.indexOf(key) >= 0) h = sv.heiti + ' · ' + STUTT[key]; }); if (h) return h; var c = window.DiscountEngine && DiscountEngine.byKey(key); return c ? c.label : key; }
  function flokkurTxt(f) {
    var g = function (p, v) { return v != null ? kr(v) + ' kr' : (p != null ? pctTxt(p) + ' %' : 'ekkert'); };
    return flokkurHeiti(f.key) + ': ' + g(f.varPct, f.varVerd) + ' → ' + g(f.pct, f.verd);
  }
  function stada(slot) { return slot.__st || (slot.__st = { drog: {}, opid: '', heimild: '' }); }
  function opt(slot, felag, melding) {
    var st = stada(slot);
    return { felag: felag, breyta: slot.dataset.breyta === '1', heimild: st.heimild, melding: melding, drog: st.drog, drogTil: Object.keys(st.drog).length > 0, opid: st.opid };
  }
  function teikna(slot, felag, melding) {
    var r = slot.__r; if (!r) return;
    var aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(slot) : null;
    slot.innerHTML = html(r, opt(slot, felag, melding));
    slot.dataset.fyllt = '1';
    if (aftur) aftur();
  }
  // Tölurnar með því sem er í reitunum núna — aðeins plöturnar, línutaflan og takkarnir uppfærast, reiturinn sem skrifað er í er ósnertur
  function forskoda(slot, felag) {
    var st = stada(slot), d = slot.__d, b = flokkaBreytingar(d.tier, st.drog), til = Object.keys(st.drog).length > 0;
    var r = b.breytingar.length ? reikna({ tier: medFlokkum(d.tier, b.breytingar), vorur: d.vorur, brunakerfi: d.brunakerfi, E: window.DiscountEngine, overrides: d.overrides, deilt: d.deilt }) : slot.__r;
    r.hopurId = slot.__r.hopurId;
    r.svid.forEach(function (sv) { var p = slot.querySelector('[data-svid="' + sv.key + '"] [data-rfsv-plata]'); if (p) p.textContent = plata(sv); });
    slot.querySelectorAll('[data-fl]').forEach(function (el) {
      var k = el.getAttribute('data-fl');
      el.dataset.dirty = b.breytingar.some(function (x) { return x.key === k; }) ? '1' : ''; el.dataset.rangt = b.rangt.indexOf(k) >= 0 ? '1' : '';
    });
    slot.querySelectorAll('[data-rfsv-vista],[data-rfsv-haetta]').forEach(function (x) { x.disabled = !til; });
    if (st.opid) { var l = slot.querySelector('[data-rfsv-linusvaedi]'); if (l) l.innerHTML = linuHtml(r, opt(slot, felag)); }
  }
  // Haus prófílsins (175) ber hæstu prósentu hópsins — sama tala strax eftir vistun, án þess að teikna kortið upp á nýtt
  function uppfaeraHaus(slot, r) {
    var kort = slot.closest && slot.closest('._rf_card'), a = kort && kort.querySelector('[data-rfh-serverd]'), b = a && a.parentNode.querySelector('b');
    if (!b || !b.nextSibling) return;
    var p = r.flokkar.filter(function (f) { return INNB[f.key] && f.pct != null; }).map(function (f) { return f.pct; });
    if (!p.length) return;
    var hi = Math.max.apply(null, p);
    b.textContent = hi + '%'; b.nextSibling.nodeValue = ' grunn-afsláttur' + (Math.min.apply(null, p) === hi ? '' : ' (allt að)') + ' · hópur ' + r.hopur + ' — allar eignir fylgja · ';
  }

  // lesa breytingar úr töflunni (aðeins línur sem notandinn hefur snert)
  function safnaBreytingum(slot) {
    var ut = [], rangt = 0;
    slot.querySelectorAll('tr[data-lykill][data-dirty="1"]').forEach(function (tr) {
      var lykill = tr.getAttribute('data-lykill'), list = tala(tr.dataset.list), gp = tala(tr.dataset.gpct) || 0, gv = tala(tr.dataset.gverd);
      if (tr.dataset.clear === '1') { ut.push({ lykill: lykill, eyda: true }); return; }
      var pIn = tr.querySelector('[data-f="pct"]'), vIn = tr.querySelector('[data-f="verd"]');
      var pct = innslattur(pIn && pIn.value), verd = innslattur(vIn && vIn.value);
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

  function oVistadarLinur(slot) { return slot.dataset.breyta === '1' && !!slot.querySelector('tr[data-dirty="1"]'); }
  function tengja(slot, felag) {
    if (slot.__tengt) return; slot.__tengt = true;
    slot.addEventListener('click', async function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var st = stada(slot);
      var sja = t.closest('[data-rfsv-linur]');
      if (sja) {
        if (oVistadarLinur(slot) && !window.confirm('Línurnar sem þú breyttir eru óvistaðar. Loka þeim samt?')) return;
        var k = sja.getAttribute('data-rfsv-linur'); st.opid = st.opid === k ? '' : k; slot.dataset.breyta = '';
        teikna(slot, felag); forskoda(slot, felag);
        return;
      }
      if (t.closest('[data-rfsv-breyta]')) { slot.dataset.breyta = '1'; teikna(slot, felag); return; }
      if (t.closest('[data-rfsv-haetta]')) { slot.dataset.breyta = ''; st.drog = {}; teikna(slot, felag); return; }
      var hr = t.closest('[data-rfsv-hreinsa]');
      if (hr) {
        var tr = hr.closest('tr'); if (!tr) return;
        tr.dataset.clear = '1'; tr.dataset.dirty = '1';
        var p = tr.querySelector('[data-f="pct"]'), v = tr.querySelector('[data-f="verd"]');
        if (p) p.value = inntak(tala(tr.dataset.gpct) || 0); if (v) v.value = inntak(tala(tr.dataset.gverd));
        hr.disabled = true; hr.textContent = '✓';
        return;
      }
      if (t.closest('[data-rfsv-vista]') && !slot.__vistar) {
        slot.__vistar = true;
        try { await vistaUrVidmoti(slot, felag); }
        catch (err) { console.warn('[578] vistun', err); alert('Vistun mistókst — ekkert var vistað: ' + (err && err.message || err)); }
        finally { slot.__vistar = false; }
      }
    });
    slot.addEventListener('input', function (e) {
      var inp = e.target, st = stada(slot); if (!inp || !inp.matches) return;
      if (inp.matches('[data-rfsv-heimild]')) { st.heimild = inp.value; return; }
      if (inp.matches('[data-rfsv-sama]')) {
        var sp = inp.closest('[data-svid]');
        sp.querySelectorAll('[data-fl]').forEach(function (el) {
          var pr = el.querySelector('[data-fk="pct"]'), ve = el.querySelector('[data-fk="verd"]');
          pr.value = inp.value; if (ve && inp.value.trim()) ve.value = '';
          st.drog[el.getAttribute('data-fl')] = { pct: pr.value, verd: ve ? ve.value : '' };
        });
      } else if (inp.matches('[data-fk]')) {
        // prósenta EÐA fast verð: sá reitur sem síðast var fylltur gildir (fast verð gengi annars alltaf framar)
        var fl = inp.closest('[data-fl]'), hinn = fl.querySelector('[data-fk="' + (inp.getAttribute('data-fk') === 'pct' ? 'verd' : 'pct') + '"]');
        if (hinn && inp.value.trim()) hinn.value = '';
        st.drog[fl.getAttribute('data-fl')] = { pct: fl.querySelector('[data-fk="pct"]').value, verd: (fl.querySelector('[data-fk="verd"]') || { value: '' }).value };
      } else return;
      var h = flokkaBreytingar(slot.__d.tier, st.drog);
      if (!h.breytingar.length && !h.rangt.length) st.drog = {};   // komið aftur í skráð gildi — ekkert að vista
      forskoda(slot, felag);
    });
    // afsláttur ↔ verð haldast samstillt þegar skrifað er í reit
    slot.addEventListener('input', function (e) {
      var inp = e.target; if (!inp || !inp.matches || !inp.matches('._rfsv_in')) return;
      var tr = inp.closest('tr'); if (!tr) return;
      var list = tala(tr.dataset.list), f = inp.getAttribute('data-f'), val = innslattur(inp.value);
      if (!(list > 0)) return;
      var p = tr.querySelector('[data-f="pct"]'), v = tr.querySelector('[data-f="verd"]');
      if (f === 'pct' && val != null && val >= 0 && val <= 100) { v.value = inntak(list * (1 - val / 100)); tr.dataset.src = 'pct'; }
      else if (f === 'verd' && val != null && val > 0) { p.value = inntak((1 - val / list) * 100); tr.dataset.src = 'verd'; }
      else return;
      tr.dataset.dirty = '1'; delete tr.dataset.clear;
    });
  }

  async function vistaUrVidmoti(slot, felag) {
    var st = stada(slot), r = slot.__r, heimild = (st.heimild || '').trim(), linuhamur = slot.dataset.breyta === '1';
    var l = linuhamur ? safnaBreytingum(slot) : { breytingar: [], rangt: 0 }, f = flokkaBreytingar(slot.__d.tier, st.drog);
    if (f.rangt.length) { alert('Lagaðu rauðmerktu reitina fyrst. Afsláttur er 0–100 % og fast verð hærra en 0 kr.'); return; }
    if (!l.breytingar.length && !f.breytingar.length) {
      slot.dataset.breyta = ''; st.drog = {}; teikna(slot, felag, l.rangt ? l.rangt + ' lína var með ógild gildi og var sleppt. Engu var breytt.' : 'Engu var breytt.'); return;
    }
    if (r.hopurId == null) {
      if (await stofna(felag, f.breytingar, heimild)) { _geymt = {}; st.drog = {}; st.heimild = ''; delete slot.dataset.fyllt; if (slot.isConnected) await fylla(slot, felag); }
      return;
    }
    var atridi = f.breytingar.map(flokkurTxt); if (l.breytingar.length) atridi.push(l.breytingar.length + (l.breytingar.length === 1 ? ' stök lína' : ' stakar línur'));
    var deilt = (r.deilt && r.deilt.length > 1) ? '\n\nHópurinn er líka notaður af: ' + r.deilt.filter(function (x) { return x !== felag; }).join(', ') + '.' : '';
    var texti = 'Vista afslátt hjá „' + felag + '“?\n\n' + atridi.join('\n') + '\n\nGildir strax á nýja reikninga, úttektir og skýrslur. Drög sem eru þegar til breytast ekki.' + deilt;
    var ok = (window.Confirm && Confirm.show) ? await Confirm.show(texti) : window.confirm(texti);
    if (!ok) return;
    await vista(r.hopurId, felag, l.breytingar, heimild, f.breytingar);
    slot.dataset.breyta = ''; st.drog = {}; st.heimild = '';
    // Vistunin er komin í grunninn hér: bregðist sóknin á eftir má aldrei standa „ekkert var vistað"
    try { slot.__d = await saekja(felag, true); slot.__r = reiknaUr(slot.__d); }
    catch (e) { console.warn('[578] sókn eftir vistun', e); bilun(slot, felag, '✓ Vistað: ' + atridi.join(' · ') + '. Næ ekki í nýju tölurnar núna.'); return; }
    teikna(slot, felag, '✓ Vistað: ' + atridi.join(' · ') + (l.rangt ? ' · ' + l.rangt + ' sleppt vegna ógildra gilda' : ''));
    uppfaeraHaus(slot, slot.__r);
  }

  function bilun(slot, felag, texti) {
    slot.innerHTML = '<div class="_rfsv_bid">' + esc(texti) + ' <button type="button" data-rfsv-aftur>Reyna aftur</button></div>';
    var b = slot.querySelector('[data-rfsv-aftur]');
    if (b) b.addEventListener('click', function () { delete _geymt[felag]; delete slot.dataset.fyllt; fylla(slot, felag); });
  }

  async function fylla(slot, felag) {
    if (!slot) return;
    css();
    if (!slot.dataset.fyllt) slot.innerHTML = '<div class="_rfsv_bid">Sæki sérverð…</div>';
    try {
      var d = await saekja(felag, false);
      slot.__d = d; slot.__r = reiknaUr(d);
      tengja(slot, felag);
      teikna(slot, felag);
    } catch (e) {
      console.warn('[578 sérverð]', e);
      bilun(slot, felag, 'Næ ekki í sérverðin núna (' + (e && e.message || e) + ').');
    }
  }

  // Kallað úr flipaborða 175 þegar „Sérverð" er valinn: fyllir rauf kortsins
  function opna(card, felag) {
    var slot = card && card.querySelector('._rf_serverd_slot');
    if (!slot) return;
    if (slot.dataset.breyta === '1' || Object.keys(stada(slot).drog).length) return;     // í miðri breytingu — ekki endurteikna undan notandanum
    fylla(slot, felag);
  }

  window.RekfServerd = { reikna: reikna, html: html, fylla: fylla, opna: opna, vista: vista, saekja: saekja, reiknaUr: reiknaUr, flokkaBreytingar: flokkaBreytingar, skilmalar: skilmalar };
})();
