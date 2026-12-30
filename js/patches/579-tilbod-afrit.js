/* 579 — Tilboð: afrit af hverju tilboði, vörn gegn yfirskrift og „Gera að sérverði félagsins" (16.12.2026)
 *
 * Agnar 16.12.2026: „Tilboðið var gert í kerfinu undir Tilboð … þar ætti að vera skjölin fyrir öll tilboð sem við gerum" og, um
 * hugmyndalistann, „já áfram með þetta" (afrit tilboða + tilboð verður sérverð).
 *
 * VANDINN (mældur): brunakerfistilboðið til Center Hótel (02.11.2026) fannst hvergi. Tilboðsformin vista aðeins línurnar í
 * app_settings og prenta PDF beint úr vafranum — engin skrá varð til. Auk þess skrifaði vistun yfir færslu með sama id þótt kúnninn
 * hefði verið breyttur: færslan sem var stofnuð 02.11. geymir nú „Papco" með 10 %, sem er það sem gerist þegar tilboð til eins er
 * opnað sem sniðmát fyrir annan og vistað.
 *
 * ÞRJÚ ATRIÐI:
 *  1. VÖRN: breytist KÚNNINN á tilboði sem þegar er vistað (annað nafn OG ekki sama kennitala) er tilboðið vistað sem NÝTT og
 *     tilboðið til fyrri kúnna stendur óbreytt. Ein vörn á skrifleiðunum (200 saveOffers, 201 saveHub/saveBk) — nær yfir öll form.
 *  2. AFRIT: hver vistun býr til óbreytanlegt afrit (JSON með tilboðinu og nákvæmlega þeim HTML-texta sem prentast) í geymslunni
 *     og skráir það á Skjöl kúnnans: rekstrarfélag (rf:<nafn>), fyrirtæki (id) eða — finnist hvorugt — tilbod:<kt>. Sama innihald
 *     tvisvar býr ekki til nýtt afrit (hash). Afritið opnast í sama prentglugga og tilboðið; „Prenta" vistar PDF eins og áður.
 *  3. SÉRVERÐ: „Gera að sérverði" á línu í Tilboð-listanum skráir samþykktu verðin í Sérverð-flipa félagsins (578) — eftir forskoðun
 *     og staðfestingu. Skrifar ekkert nema Agnar staðfesti.
 *
 * Opið: window.TilbodAfrit = { annarKunni, vernda, afrita, eftirVistun, opna, listaModal, serverdModal, tilServerd, lykill }.
 * Hreinu föllin (annarKunni, vernda, tilServerd) eru prófuð í test/tilbod-afrit.test.cjs.
 */
(function () {
  'use strict';
  if (window.TilbodAfrit) return;

  var ENDING = '.tilbod.json';
  var VSK_HEITI = { brunakerfi: 'Brunaviðvörunarkerfi', slokkvitaeki: 'Slökkvitæki', serverd: 'Sérverð', samningur: 'Samningur' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function digits(s) { return String(s == null ? '' : s).replace(/\D+/g, ''); }
  function normNafn(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9áðéíóúýþæö]+/g, ''); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function kr(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function toast(m) { try { if (window.Toast && Toast.show) { Toast.show(m); return; } } catch (_) { /* alert að neðan */ } try { console.log('[579]', m); } catch (_) { /* ekkert */ } }

  // ── 1. VÖRN GEGN YFIRSKRIFT (hrein föll) ───────────────────────────────────────
  // Annar kúnni = annað nafn OG ekki sama kennitala. Vanti nafn öðru megin er ekkert til að bera saman (engin ályktun).
  function annarKunni(a, b) {
    a = a || {}; b = b || {};
    var na = normNafn(a.nafn), nb = normNafn(b.nafn);
    if (!na || !nb || na === nb) return false;
    var ka = digits(a.kennitala), kb = digits(b.kennitala);
    if (ka.length === 10 && kb.length === 10 && ka === kb) return false;   // sama félag, nafn lagfært
    return true;
  }
  function strip(x) { var c = Object.assign({}, x); delete c.updated_at; return JSON.stringify(c); }
  function nyttId(n) {
    var s = String(n && n.id || 'T'), p = /^[A-Za-z]/.test(s) ? s.charAt(0) : 'T';
    return p + Date.now() + Math.floor(Math.random() * 1000);
  }
  // gamalt: listinn eins og hann er vistaður · nytt: listinn sem á að vista.
  // Skilar { arr, breytt, forkad }: breytt = færslur sem eru nýjar eða breyttar (afrit er gert af þeim); forkad = [{ fra, til }].
  function vernda(gamalt, nytt, mkId) {
    var g = {}; (gamalt || []).forEach(function (x) { if (x && x.id != null) g[x.id] = x; });
    var ut = [], fremst = [], breytt = [], forkad = [], nu = new Date().toISOString();
    (nytt || []).forEach(function (n) {
      if (!n) return;
      var o = g[n.id];
      if (!o) { ut.push(n); breytt.push(n); return; }
      if (strip(o) === strip(n)) { ut.push(n); return; }
      // Samningur um brunavarnaþjónustu (602) er bundinn við staðinn: sami staður með leiðréttu nafni er sami samningurinn.
      var samiStadur = n.type === 'bvsamn' && +n.fid > 0 && +n.fid === +o.fid;
      if (!samiStadur && annarKunni(o.customer, n.customer)) {
        var n2 = Object.assign({}, n, { id: (mkId || nyttId)(n), created_at: nu });
        ut.push(o); fremst.push(n2); breytt.push(n2); forkad.push({ fra: o, til: n2 });
        return;
      }
      ut.push(n); breytt.push(n);
    });
    return { arr: fremst.concat(ut), breytt: breytt, forkad: forkad };
  }

  // ── 2. AFRIT ───────────────────────────────────────────────────────────────
  function hash(s) { var h = 5381; s = String(s); for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  var SB = function () { return (window.DB && DB.sb) || null; };

  // Nafnasamanburður án hástafa, broddstafa og greinarmerkja: „Center Hotel" = „Center Hótel", „Center Hótel - Miðgarður" hefst á „Center Hótel"
  function mjukt(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9þæðö]+/g, ' ').trim(); }
  // Hreint: rekstrarfélagið sem nafn kúnnans tilheyrir (jafnt nafn, eða nafnið hefst á félagsnafninu og orðamörk á eftir) — lengsta félagsnafn vinnur
  function felagAfNafni(nafn, felog) {
    var n = mjukt(nafn), best = null, bl = 0;
    (felog || []).forEach(function (f) {
      var m = mjukt(f); if (!m) return;
      if ((n === m || n.indexOf(m + ' ') === 0) && m.length > bl) { best = f; bl = m.length; }
    });
    return best;
  }
  var _felog = null, _felogTs = 0;
  async function felagsnofn(sb) {
    if (_felog && Date.now() - _felogTs < 300000) return _felog;
    // 24.12.2026: .limit(3000) fékk aldrei fleiri en 1000 raðir (þak PostgREST, án villu) — flett blaðsíðu fyrir blaðsíðu.
    var l = await DB.fetchAll(function (fra, til) { return sb.from('customers_base').select('id,rekstrarfelag').not('rekstrarfelag', 'is', null).order('id').range(fra, til); });
    var m = {}; (l || []).forEach(function (x) { if (x.rekstrarfelag) m[x.rekstrarfelag] = 1; });
    _felog = Object.keys(m); _felogTs = Date.now(); return _felog;
  }

  function lesid(r) { if (!r || r.error) throw (r && r.error) || new Error('lestur brást'); return r.data || []; }

  // Hvaða Skjöl fá afritið: rekstrarfélag (customers_base.rekstrarfelag á kennitölunni) · eitt fyrirtæki á kennitölunni · tilbod:<kt>
  // 24.12.2026: KASTAR ef lesturinn bregst eða tengingin er ekki komin. Áður var villan gleypt og leit út eins og „ekkert félag":
  // afritið lenti á tilbod:<kt> þar sem enginn leitar, og glugginn sagði „Ekkert afrit er til" um tilboð sem átti afrit.
  async function lykill(customer) {
    customer = customer || {};
    var sb = SB();
    var kt = digits(customer.kennitala);
    if (!sb && (kt.length === 10 || customer.nafn)) throw new Error('engin tenging við gagnagrunn');
    if (kt.length === 10) {
      var fm = [kt.slice(0, 6) + '-' + kt.slice(6), kt];
      var rf = lesid(await sb.from('customers_base').select('id,rekstrarfelag').in('kennitala', fm).limit(10)).filter(function (x) { return x.rekstrarfelag; })[0];
      if (rf) return { key: 'rf:' + rf.rekstrarfelag, felag: rf.rekstrarfelag, kt: kt };
    }
    // Tilboð án kennitölu (eða kennitala sem finnst ekki): nafn kúnnans á móti rekstrarfélögum („Center Hotel" → „Center Hótel")
    if (customer.nafn) {
      var b = felagAfNafni(customer.nafn, await felagsnofn(sb)); if (b) return { key: 'rf:' + b, felag: b, kt: kt };
    }
    if (kt.length === 10) {
      var f = lesid(await sb.from('fyrirtaeki').select('id').in('kennitala', fm).limit(3));
      if (f.length === 1) return { key: String(f[0].id), felag: null, kt: kt };
    }
    var slug = kt.length === 10 ? kt : (normNafn(customer.nafn).replace(/[áàä]/g, 'a').replace(/ð/g, 'd').replace(/é/g, 'e').replace(/í/g, 'i').replace(/[óö]/g, 'o')
      .replace(/ú/g, 'u').replace(/ý/g, 'y').replace(/þ/g, 'th').replace(/æ/g, 'ae').slice(0, 40) || 'oskrad');   // ASCII: lykillinn lendir í slóð í geymslunni
    return { key: 'tilbod:' + slug, felag: null, kt: kt };
  }

  function listi(key) { try { return (window.CompanyAttachments && CompanyAttachments.list) ? (CompanyAttachments.list(key) || []) : []; } catch (_) { return []; } }

  // Skilar skjalinu, eða null þegar sama innihald á þegar afrit. KASTAR ef afritið varð ekki til, svo „þegar til" og „mistókst" ruglist ekki.
  async function geraAfrit(tegund, o, html) {
    if (!window.CompanyAttachments || !CompanyAttachments.upload || typeof File === 'undefined') throw new Error('skjalageymslan er ekki hlaðin');
    var k = await lykill(o.customer || {});
    var h = hash(strip(o));
    var til = listi(k.key);
    if (til.some(function (a) { return a && a.tilbod_id === o.id && a.hash === h; })) return null;   // sama innihald og seinasta afrit
    var ts = new Date().toISOString();
    var nafn = ['Tilboð', o.customer && o.customer.nafn, VSK_HEITI[tegund] || tegund, (o.date || ts).slice(0, 10), 'v' + ts.slice(11, 19).replace(/:/g, '')]
      .filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, '-') + ENDING;
    var skra = new File([JSON.stringify({ v: 1, tegund: tegund, id: o.id, ts: ts, offer: o, html: html || '' })], nafn, { type: 'application/json' });
    var m = await CompanyAttachments.upload(k.key, skra, { kind: 'tilbod', extra: { tilbod_id: o.id, tegund: tegund, hash: h, afrit_ts: ts } });
    if (!m) throw new Error('upphlaðning tókst ekki');
    return m;
  }
  // Kastar aldrei (vistun tilboðsins má ekki stöðvast) en þegir ekki heldur: notandinn sér að afritið vantar.
  async function afrita(tegund, o, html) {
    try { return await geraAfrit(tegund, o, html); } catch (e) {
      console.warn('[579] afrit mistókst', e);
      toast('⚠ Tilboðið er vistað en afrit af því varð ekki til (' + (e && e.message || e) + '). Tilboð → Afrit → „Vista afrit núna".');
      return null;
    }
  }

  // v: niðurstaða vernda(); htmlFor(tegund, færsla) → HTML textinn sem prentast. Aldrei kastað — vistunin er þegar búin.
  function eftirVistun(tegund, v, htmlFor) {
    try {
      (v.forkad || []).forEach(function (x) {
        toast('Tilboðið var vistað sem NÝTT tilboð fyrir „' + ((x.til.customer || {}).nafn || '') + '“ — tilboðið til „' + ((x.fra.customer || {}).nafn || '') + '“ er óbreytt.');
      });
      // í röð, ekki samtímis: hver upphlaðning les og skrifar skjalalista kúnnans, svo samhliða keyrsla gæti glatað færslu
      (async function () {
        for (var i = 0; i < (v.breytt || []).length; i++) {
          var o = v.breytt[i], t = tegund || o.type || 'tilboð', html = '';
          try { html = htmlFor ? htmlFor(t, o) : ''; } catch (_) { html = ''; }
          await afrita(t, o, html);
        }
      })().catch(function (e) { console.warn('[579] afrit í röð', e); });
    } catch (e) { console.warn('[579] eftirVistun', e); }
  }

  function erAfrit(a) { return !!(a && /\.tilbod\.json$/i.test(String(a.name || ''))); }

  function modalGrunnur(titill, innihald) {
    var ov = document.createElement('div'); ov.id = '_ta-modal';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.6);z-index:100001;display:flex;flex-direction:column;padding:18px';
    ov.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;color:#fff;font:600 13px system-ui,sans-serif"><span>' + titill + '</span><span data-slot="takkar"></span></div>' + innihald;
    document.body.appendChild(ov); return ov;
  }
  function takki(txt, litur) { return '<button type="button" style="padding:9px 18px;border:none;border-radius:8px;background:' + (litur || '#fff') + ';color:' + (litur ? '#fff' : '#475569') + ';font-weight:700;cursor:pointer;margin-left:8px">' + txt + '</button>'; }

  // Sýnir afrit í sama glugga og tilboðið er prentað úr.
  function sjaAfrit(p) {
    var gamall = document.getElementById('_ta-modal'); if (gamall) gamall.remove();
    var ov = modalGrunnur('Afrit af tilboði · vistað ' + esc(String(p.ts || '').replace('T', ' ').slice(0, 16)) + ' · óbreytanlegt',
      '<iframe style="flex:1;border:none;background:#fff;border-radius:10px" sandbox="allow-same-origin allow-modals allow-scripts"></iframe>');
    var slot = ov.querySelector('[data-slot="takkar"]'); slot.innerHTML = takki('🖨 Prenta / vista PDF', '#16a34a') + takki('Loka');
    var fr = ov.querySelector('iframe');
    var o = p.offer || {};
    fr.srcdoc = p.html || ('<body style="font:14px Arial;padding:24px"><h3>Tilboð til ' + esc((o.customer || {}).nafn) + '</h3><p>' + esc(o.date || '') + '</p><table border="1" cellpadding="6" style="border-collapse:collapse">' +
      (o.lines || []).map(function (l) { return '<tr><td>' + esc(l.n || l.lysing || l.h || '') + '</td><td>' + esc(l.magn == null ? '' : l.magn) + '</td><td>' + esc(l.verd == null ? (l.full == null ? '' : l.full) : l.verd) + '</td><td>' + esc(l.afsl == null ? '' : l.afsl) + '</td></tr>'; }).join('') + '</table></body>');
    var bs = slot.querySelectorAll('button');
    bs[1].onclick = function () { ov.remove(); };
    bs[0].onclick = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { alert('Prentun tókst ekki: ' + (e && e.message || e)); } };
  }
  async function opna(att) {
    try {
      var url = await CompanyAttachments.getPublicUrl(att.path);
      if (!url) throw new Error('fékk enga slóð á afritið');
      var r = await fetch(url); if (!r.ok) throw new Error('afritið svaraði ' + r.status);
      sjaAfrit(await r.json());
    } catch (e) { alert('Gat ekki opnað afritið: ' + (e && e.message || e)); }
  }
  // Afrit opnast í tilboðsglugganum hvar sem Skjöl eru sýnd (rekstrarfélag, fyrirtæki, Kröfu yfirlit …)
  function tengjaOpnun() {
    var CA = window.CompanyAttachments; if (!CA || CA.__afritTengt) return; CA.__afritTengt = true;
    ['openPreview', 'download'].forEach(function (fn) {
      var orig = CA[fn]; if (typeof orig !== 'function') return;
      CA[fn] = function (a) { if (erAfrit(a)) return opna(a); return orig.apply(this, arguments); };
    });
  }

  async function listaModal(f) {
    var k;
    try { k = await lykill(f.customer || {}); } catch (e) { console.warn('[579] afrit', e); alert('Næ ekki í afritin núna (' + (e && e.message || e) + '). Reyndu aftur.'); return; }
    var afrit = listi(k.key).filter(function (a) { return a && a.tilbod_id === f.id; }).sort(function (a, b) { return String(b.afrit_ts || b.uploaded_at).localeCompare(String(a.afrit_ts || a.uploaded_at)); });
    var gamall = document.getElementById('_ta-modal'); if (gamall) gamall.remove();
    var rod = afrit.length ? afrit.map(function (a, i) {
      return '<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #e2e8f0"><span>' + esc(String(a.afrit_ts || a.uploaded_at || '').replace('T', ' ').slice(0, 16)) + ' · ' + esc(a.name) + '</span><button type="button" data-i="' + i + '" style="border:0;background:none;color:#1d4ed8;font-weight:700;cursor:pointer">opna</button></div>';
    }).join('') : '<div style="padding:14px 0;color:#475569">Ekkert afrit er til af þessu tilboði ennþá. Afrit verður til við næstu vistun — eldri tilboð voru gerð áður en afrit voru geymd.</div>';
    var ov = modalGrunnur('Afrit tilboðs · ' + esc((f.customer || {}).nafn || ''), '<div style="background:#fff;border-radius:10px;padding:14px 18px;max-width:760px;width:100%;margin:0 auto;font:13px system-ui,sans-serif;color:#0f172a;overflow:auto">' + rod +
      '<div style="margin-top:10px;font-size:11.5px;color:#64748b">Afritin eru líka á Skjölum ' + (k.felag ? 'rekstrarfélagsins „' + esc(k.felag) + '“' : (/^tilbod:/.test(k.key) ? 'kúnnans (hér, ekki á fyrirtækjasíðu — engin kennitala fannst)' : 'fyrirtækisins')) + '.</div></div>');
    ov.querySelector('[data-slot="takkar"]').innerHTML = takki('Vista afrit núna', '#16a34a') + takki('Loka');
    var tk = ov.querySelectorAll('[data-slot="takkar"] button');
    tk[1].onclick = function () { ov.remove(); };
    // afrit af tilboðinu EINS OG ÞAÐ ER NÚNA (eldri tilboð voru gerð áður en afrit voru geymd)
    tk[0].onclick = async function () {
      tk[0].disabled = true; tk[0].textContent = 'Vista…';
      var t = f.type || (f.lines && f.lines[0] && f.lines[0].n !== undefined ? 'brunakerfi' : 'tilboð'), html = '';
      try { html = (window.TilbodHub && TilbodHub.htmlFor) ? TilbodHub.htmlFor(t, f) : ''; } catch (_) { html = ''; }
      var m;
      try { m = await geraAfrit(t, f, html); } catch (e) { console.warn('[579] afrit', e); tk[0].disabled = false; tk[0].textContent = 'Reyna aftur'; alert('Afritið vistaðist ekki: ' + (e && e.message || e)); return; }
      ov.remove(); if (m) { toast('✓ Afrit vistað á Skjölum'); listaModal(f); } else toast('Afrit af þessari útgáfu er þegar til.');
    };
    ov.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-i]'); if (b) opna(afrit[+b.dataset.i]); });
  }

  // ── 3. TILBOÐ → SÉRVERÐ (hreint fall) ────────────────────────────────────────
  // f: tilboðið · ctx: { brunakerfi: [{ lykill, nafn, list, verd }] (línur Sérverð-flipans), vorur: [{ id, nafn, verd_an_vsk }] }
  // Skilar { breytingar: [{ lykill, pct|verd, nafn, fra, til }], ospurt: [{ nafn, astaeda }] }. Aðeins línur sem eru ÖNNUR en nú gilda.
  function tilServerd(f, ctx) {
    ctx = ctx || {};
    var td = Math.max(0, Math.min(100, num(f.total_disc))), ut = { breytingar: [], ospurt: [] };
    var br = {}; (ctx.brunakerfi || []).forEach(function (l) { br[l.lykill] = l; });
    var vo = {}; (ctx.vorur || []).forEach(function (v) { vo[normNafn(v.nafn)] = v; });
    var erBk = f.type === 'brunakerfi' || (!f.type && Array.isArray(f.lines) && f.lines[0] && f.lines[0].n !== undefined);
    (f.lines || []).forEach(function (l) {
      if (!l || l.heading || l.h) return;
      var nafn = String(l.n || l.lysing || '').trim(); if (!nafn) return;
      var listOffer = num(l.verd != null ? l.verd : l.full), afsl = num(l.afsl);
      if (!(listOffer > 0)) return;
      var net = listOffer * (1 - afsl / 100) * (1 - td / 100);
      var m = null, lykill = null;
      if (erBk) { lykill = 'b:' + nafn.toLowerCase().replace(/\s+/g, ' ').trim(); m = br[lykill] ? { list: br[lykill].list, nu: br[lykill].verd } : null; }
      else { var v = vo[normNafn(nafn)]; if (v) { lykill = 'v:' + v.id; m = { list: num(v.verd_an_vsk), nu: (ctx.nuVara && ctx.nuVara[v.id] != null) ? ctx.nuVara[v.id] : num(v.verd_an_vsk) }; } }
      if (!m || !(m.list > 0)) { ut.ospurt.push({ nafn: nafn, astaeda: erBk ? 'ekki á brunakerfisverðskránni' : 'finnst ekki í vöruskrá' }); return; }
      if (Math.abs(net - m.nu) < 0.5) return;                       // sama verð og gildir nú — ekkert að skrá
      if (net > m.list + 0.5) { ut.ospurt.push({ nafn: nafn, astaeda: 'tilboðsverðið (' + kr(net) + ') er hærra en listaverð (' + kr(m.list) + ') — sérverð lækkar aðeins verð' }); return; }
      // Sérverð er ívilnun: tilboðsverð sem er HÆRRA en félagið fær nú (t.d. eldra tilboð sem seinna var bætt) er ekki skráð sjálfkrafa
      if (net > m.nu + 0.5) { ut.ospurt.push({ nafn: nafn, astaeda: 'tilboðsverðið (' + kr(net) + ') er hærra en það sem félagið fær nú (' + kr(m.nu) + ') — ekki skráð' }); return; }
      var eins = Math.abs(listOffer - m.list) < 0.5;                 // tilboðið byggir á núgildandi listaverði → prósenta fylgir listanum
      var b = { lykill: lykill, nafn: nafn, fra: m.nu, til: net };
      if (eins) b.pct = Math.round((1 - net / m.list) * 10000) / 100; else b.verd = Math.round(net * 100) / 100;
      ut.breytingar.push(b);
    });
    return ut;
  }

  async function serverdModal(f) {
    try {
      var gamall = document.getElementById('_ta-modal'); if (gamall) gamall.remove();
      if (!window.RekfServerd || !RekfServerd.saekja) { alert('Sérverð-flipinn (578) er ekki hlaðinn.'); return; }
      var k = await lykill(f.customer || {});
      if (!k.felag) { alert('Tilboðið er til „' + ((f.customer || {}).nafn || '') + '“, sem er ekki skráð í rekstrarfélag — sérverð er skráð á afsláttarhóp rekstrarfélags. Settu félagið í rekstrarfélag og hóp fyrst (Rekstrarfélög → Grunn-afsláttur).'); return; }
      var d = await RekfServerd.saekja(k.felag, true);
      if (!d || !d.tier) { alert('Rekstrarfélagið „' + k.felag + '“ hefur engan afsláttarhóp. Veldu hóp á prófíl félagsins áður en sérverð er skráð.'); return; }
      var r = RekfServerd.reiknaUr(d);
      var vara = {}; r.hopar.forEach(function (g) { g.linur.forEach(function (l) { vara[String(l.lykill || '').replace(/^v:/, '')] = l.verd; }); });
      var t = tilServerd(f, { brunakerfi: r.brunakerfi.linur, vorur: d.vorur, nuVara: vara });
      var heimild = 'Tilboð ' + String(f.date || '').slice(0, 10) + ' (' + f.id + ')';
      var deilt = (d.deilt && d.deilt.length > 1) ? '<div style="background:#fff7ea;border:1px solid #f0cf96;border-radius:8px;padding:8px 12px;margin-bottom:10px">Hópurinn „' + esc(r.hopur) + '“ er líka notaður af: ' + esc(d.deilt.filter(function (x) { return x !== k.felag; }).join(', ')) + '. Sérverðið gildir hjá þeim öllum.</div>' : '';
      var tafla = t.breytingar.length ? '<table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="background:#232a37;color:#fff"><th style="text-align:left;padding:6px 8px">Lína</th><th style="text-align:right;padding:6px 8px">Gildir nú</th><th style="text-align:right;padding:6px 8px">Tilboð</th><th style="text-align:right;padding:6px 8px">Skráð sem</th></tr></thead><tbody>' +
        t.breytingar.map(function (b) { return '<tr><td style="padding:5px 8px;border-top:1px solid #e2e8f0">' + esc(b.nafn) + '</td><td style="padding:5px 8px;border-top:1px solid #e2e8f0;text-align:right">' + kr(b.fra) + '</td><td style="padding:5px 8px;border-top:1px solid #e2e8f0;text-align:right"><b>' + kr(b.til) + '</b></td><td style="padding:5px 8px;border-top:1px solid #e2e8f0;text-align:right">' + (b.pct != null ? '−' + String(b.pct).replace('.', ',') + ' %' : 'fast verð') + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<div style="padding:10px 0;color:#475569">Engin lína í tilboðinu er frábrugðin því verði sem félagið fær nú — ekkert að skrá.</div>';
      var osp = t.ospurt.length ? '<details style="margin-top:10px;font-size:12px;color:#475569"><summary>' + t.ospurt.length + ' lína/línur sleppt</summary>' + t.ospurt.map(function (x) { return '<div>' + esc(x.nafn) + ' — ' + esc(x.astaeda) + '</div>'; }).join('') + '</details>' : '';
      var ov = modalGrunnur('Gera að sérverði · ' + esc(k.felag), '<div style="background:#fff;border-radius:10px;padding:14px 18px;max-width:780px;width:100%;margin:0 auto;font:13px system-ui,sans-serif;color:#0f172a;overflow:auto">' +
        '<div style="margin-bottom:10px">Verðin í tilboðinu til „' + esc((f.customer || {}).nafn) + '“ (' + esc(String(f.date || '').slice(0, 10)) + ') verða sérverð hjá rekstrarfélaginu <b>' + esc(k.felag) + '</b> (hópur ' + esc(r.hopur) + '). Þau gilda strax á nýja reikninga, úttektir og skýrslur. Verð án vsk.</div>' + deilt + tafla + osp + '</div>');
      var slot = ov.querySelector('[data-slot="takkar"]');
      slot.innerHTML = (t.breytingar.length ? takki('Skrá ' + t.breytingar.length + (t.breytingar.length === 1 ? ' línu' : ' línur') + ' sem sérverð', '#16a34a') : '') + takki('Loka');
      var bs = slot.querySelectorAll('button');
      bs[bs.length - 1].onclick = function () { ov.remove(); };
      if (t.breytingar.length) bs[0].onclick = async function () {
        bs[0].disabled = true; bs[0].textContent = 'Vista…';
        try {
          var res = await RekfServerd.vista(r.hopurId, k.felag, t.breytingar.map(function (b) { var x = { lykill: b.lykill }; if (b.pct != null) x.pct = b.pct; else x.verd = b.verd; return x; }), heimild);
          ov.remove(); toast('✓ ' + res.n + ' línur skráðar sem sérverð hjá „' + k.felag + '“ (' + heimild + ')');
        } catch (e) { bs[0].disabled = false; bs[0].textContent = 'Reyna aftur'; alert('Vistun mistókst — ekkert var vistað: ' + (e && e.message || e)); }
      };
    } catch (e) { console.warn('[579] sérverð', e); alert('Gat ekki lesið verð félagsins: ' + (e && e.message || e)); }
  }

  tengjaOpnun();
  document.addEventListener('DOMContentLoaded', tengjaOpnun);
  setTimeout(tengjaOpnun, 3000);

  window.TilbodAfrit = { annarKunni: annarKunni, vernda: vernda, afrita: afrita, eftirVistun: eftirVistun, opna: opna, listaModal: listaModal,
    serverdModal: serverdModal, tilServerd: tilServerd, lykill: lykill, erAfrit: erAfrit, felagAfNafni: felagAfNafni };
})();
