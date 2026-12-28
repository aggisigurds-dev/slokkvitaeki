/* 585 — Rekstrarfélög · flipinn „Hreyfingar" (21.12.2026)
 *
 * Agnar (skjáskot af rekstrarfélagskorti, rauður rammi á auðum flipa): „geturðu líka sett inn hreyfingarlistann
 * fyrir heildar rekstrarfélögin, eins og er í þjónustugáttinni hjá rekstrarfélögum" — þ.e. sama tímaraðarlista yfir
 * sölur/reikninga og kreditfærslur sem rekstrarfélagið sér nú þegar í SINNI EIGIN þjónustugátt (gatt.cjs sækir
 * `solur` fyrir ÖLL base-id hópsins í einu, sbr. 537/gatt-admin), en hér SAMANLAGT fyrir allar byggingar félagsins
 * í stjórnendasýninni — ekki eina og eina byggingu í einu.
 *
 * Gögnin eru EKKERT ný tafla — bein lesröð á `solur` (sama borð og 167-hreyfingarlisti.js, Kröfu yfirlit og gáttin
 * sjálf), paruð við byggingar félagsins um `fyrirtaeki.id` (customer_id) og bakveg um kennitöluna (customer_kt,
 * fyrir eldri/ótengdar POS-sölur). LESTRARSÝN — ekkert er skrifað, engu breytt, engin bygging sameinuð.
 *
 * Opið: window.RekfHreyfingar = { saekja, html, fylla, opna } — saekja/html eru nokkurn veginn hrein (háð Supabase).
 */
(function () {
  'use strict';
  if (window.RekfHreyfingar) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kr(n) { if (n == null || !isFinite(n)) return '–'; var neg = n < 0, s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (neg ? '−' : '') + s + ' kr'; }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function dashKt(d) { return d && d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : d; }
  function dags(d) { if (!d) return '—'; var t = new Date(d); if (isNaN(t)) return '—'; return ('0' + t.getDate()).slice(-2) + '.' + ('0' + (t.getMonth() + 1)).slice(-2) + '.' + t.getFullYear(); }

  var GEYMT_MS = 45000;
  var _geymt = {};

  // s = solur-röð. Sömu reglur og 167-hreyfingarlisti.js (erOgreitt/kredit): final sala án greiðslu á reikningi
  // eða „greiða síðar" telst ógreidd; drög/void teljast hvorki greidd né ógreidd — þau eru ekki enn raunveruleg sala.
  // Reikningur sem lokin kreditnóta vísar á er bakfærður — hvorki ógreiddur né í greiddu (sama regla og kreditfaerdur() í 167).
  function merkjaKreditfaerda(solur) {
    var idn = {};
    (solur || []).forEach(function (s) { if (s.is_credit && s.credit_of != null && String(s.status || '') === 'final') idn[String(s.credit_of)] = 1; });
    (solur || []).forEach(function (s) { if (!s.is_credit && idn[String(s.id)]) s._kreditfaerd = true; });
    return solur || [];
  }

  function stadaRow(s) {
    if (s.is_credit) return (String(s.status || '') === 'final') ? 'kredit' : 'ogilt';
    var st = String(s.status || '');
    if (st === 'void') return 'ogilt';
    if (s.paid_at) return 'greitt';
    if (s._kreditfaerd) return 'kreditfaerd';
    if (st === 'drog' && s.greitt_med !== 'reikningur') return 'drog';
    if (s.greitt_med === 'reikningur' || (s.greitt_med === 'greitt_sidar' && st === 'final')) return 'ogreitt';
    return st === 'final' ? 'ogreitt' : 'drog';
  }

  async function saekja(felag, blds, fersk) {
    var g = _geymt[felag];
    if (!fersk && g && Date.now() - g.t < GEYMT_MS) return g.v;
    var sb = window.DB && DB.sb; if (!sb) throw new Error('engin tenging við gagnagrunn');

    // kt → byggingarheiti (fyrsta samsvörun ræður; ein kt á sjaldan tvær byggingar í sama félagi).
    var ktNafn = {}, kts = [];
    (blds || []).forEach(function (b) {
      var d = digits(b && b.kt);
      if (!d || d.length !== 10 || d === '9999999999') return;
      if (!ktNafn[d]) ktNafn[d] = b.nafn || d;
      if (kts.indexOf(d) < 0) kts.push(d);
    });

    var idNafn = {};
    if (kts.length) {
      var dashKts = kts.map(dashKt);
      var fr = await sb.from('fyrirtaeki').select('id,nafn,kennitala').in('kennitala', dashKts);
      if (fr.error) throw fr.error;
      (fr.data || []).forEach(function (r) {
        var d = digits(r.kennitala);
        if (ktNafn[d]) idNafn[r.id] = r.nafn || ktNafn[d];   // staðurinn sjálfur: tveir staðir geta borið sömu kt
      });
    }
    var ids = Object.keys(idNafn).map(Number);

    var parts = [];
    if (ids.length) parts.push('customer_id.in.(' + ids.join(',') + ')');
    kts.forEach(function (k) {
      var d2 = dashKt(k);
      parts.push('customer_kt.eq.' + k);
      if (d2 !== k) parts.push('customer_kt.eq.' + d2);
    });
    if (!parts.length) return { rows: [], ktNafn: ktNafn, idNafn: idNafn };

    // 24.12.2026: .limit(3000) fékk aldrei fleiri en 1000 raðir (þak PostgREST, án villu) og samtölurnar hefðu orðið of lágar
    // án þess að nokkuð sæist. Flett blaðsíðu fyrir blaðsíðu; id brýtur jafntefli svo engin sala lendi á tveimur síðum.
    var solur = await DB.fetchAll(function (fra, til) {
      return sb.from('solur')
        .select('id,num,customer_nafn,customer_id,customer_kt,samtals,greitt_med,created_at,paid_at,is_credit,credit_of,status,source')
        .or(parts.join(','))
        .order('created_at', { ascending: false }).order('id', { ascending: false })
        .range(fra, til);
    });
    var v = { rows: merkjaKreditfaerda(solur), ktNafn: ktNafn, idNafn: idNafn };
    _geymt[felag] = { t: Date.now(), v: v };
    return v;
  }

  function bygging(s, d) {
    if (s.customer_id != null && d.idNafn[s.customer_id]) return d.idNafn[s.customer_id];
    var k = digits(s.customer_kt);
    if (k && d.ktNafn[k]) return d.ktNafn[k];
    return s.customer_nafn || 'Ótengt';
  }

  var STADA_LIT = { greitt: '#1f7a44', ogreitt: '#845400', kredit: '#b3261e', ogilt: '#8a93a1', kreditfaerd: '#5b6472', drog: '#5b6472' };
  var STADA_TXT = { greitt: 'Greitt', ogreitt: 'Ógreitt', kredit: 'Kredit', ogilt: 'Ógilt', kreditfaerd: 'Kreditfært', drog: 'Drög' };

  function reikna(d, sia) {
    var rows = (d.rows || []).filter(function (s) { return stadaRow(s) !== 'drog'; });
    var byggingar = {};
    rows.forEach(function (s) { var b = bygging(s, d); (byggingar[b] = byggingar[b] || []).push(s); });
    var bNofn = Object.keys(byggingar).sort(function (a, b) { return a.localeCompare(b, 'is'); });
    if (sia && sia !== 'allt') rows = rows.filter(function (s) { return bygging(s, d) === sia; });
    var sum = { greitt: 0, ogreitt: 0, kredit: 0, n: 0 };
    rows.forEach(function (s) {
      var st = stadaRow(s), upp = Math.abs(+s.samtals || 0);
      if (st === 'ogilt') return;
      sum.n++;
      if (st === 'kredit') sum.kredit += upp;
      else if (st === 'greitt') sum.greitt += upp;
      else if (st === 'ogreitt') sum.ogreitt += upp;
    });
    return { rows: rows, byggNofn: bNofn, byggFjoldi: bNofn.length, sum: sum };
  }

  function html(r, opt) {
    opt = opt || {};
    var h = '<div class="_rfhr">';
    h += '<div class="_rfhr_haus"><div class="_rfhr_t">Hreyfingar — allar byggingar félagsins</div>' +
      '<div class="_rfhr_s">Sölur og reikningar úr sama borði og Kröfu yfirlit og þjónustugáttin — ' + r.byggFjoldi + (r.byggFjoldi === 1 ? ' bygging' : ' byggingar') + ', ' + r.sum.n + (r.sum.n === 1 ? ' færsla' : ' færslur') + '.</div></div>';
    h += '<div class="_rfhr_kpi">' +
      '<div class="_rfhr_k"><i>Greitt</i><b class="g">' + esc(kr(r.sum.greitt)) + '</b></div>' +
      '<div class="_rfhr_k"><i>Ógreitt</i><b class="o">' + esc(kr(r.sum.ogreitt)) + '</b></div>' +
      '<div class="_rfhr_k"><i>Kredit</i><b class="r">' + esc(kr(r.sum.kredit)) + '</b></div>' +
      '</div>';
    h += '<div class="_rfhr_stika">' +
      '<select class="_rfhr_sel" data-rfhr-bygg><option value="allt"' + (!opt.sia || opt.sia === 'allt' ? ' selected' : '') + '>Allar byggingar</option>' +
      r.byggNofn.map(function (n) { return '<option value="' + esc(n) + '"' + (opt.sia === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>' +
      '<button type="button" class="_rfhr_csv" data-rfhr-csv>⬇︎ CSV</button>' +
      '</div>';
    if (!r.rows.length) {
      h += '<div class="_rfhr_tomt">Engar hreyfingar fundust' + (opt.sia && opt.sia !== 'allt' ? ' fyrir „' + esc(opt.sia) + '"' : ' fyrir byggingar félagsins') + '.</div>';
      return h + '</div>';
    }
    var synd = r.rows.slice(0, opt.synd || 300);
    h += '<div class="_rfhr_skrun"><table class="_rfhr_tbl"><thead><tr>' +
      '<th>Dags.</th><th>Bygging</th><th>Nr.</th><th>Greiðslumáti</th><th>Staða</th><th class="r">Upphæð</th></tr></thead><tbody>';
    synd.forEach(function (s) {
      var d0 = opt._d, st = stadaRow(s), upp = s.is_credit ? -Math.abs(+s.samtals || 0) : (+s.samtals || 0);
      h += '<tr><td>' + esc(dags(s.created_at)) + '</td><td>' + esc(bygging(s, d0)) + '</td><td>' + esc(s.num || '—') + '</td>' +
        '<td>' + esc(s.greitt_med || '—') + '</td>' +
        '<td><span class="_rfhr_p" style="color:' + STADA_LIT[st] + '">' + STADA_TXT[st] + '</span></td>' +
        '<td class="r">' + esc(kr(upp)) + '</td></tr>';
    });
    h += '</tbody></table></div>';
    if (r.rows.length > synd.length) h += '<button type="button" class="_rfhr_meira" data-rfhr-meira>Sýna fleiri (' + (r.rows.length - synd.length) + ' eftir)</button>';
    return h + '</div>';
  }

  function css() {
    if (document.getElementById('rf-hreyfingar-css')) return;
    var s = document.createElement('style'); s.id = 'rf-hreyfingar-css';
    s.textContent = [
      '._rfhr{padding:14px 16px 20px;color:#141822}',
      '._rfhr_haus{margin-bottom:10px}',
      '._rfhr_t{font:800 15px/1.2 inherit}',
      '._rfhr_s{font-size:11.5px;color:#5b6472;margin-top:3px}',
      '._rfhr_kpi{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}',
      '._rfhr_k{flex:1 1 140px;border:1px solid rgba(20,24,34,.14);border-radius:8px;background:#fff;padding:9px 12px}',
      '._rfhr_k i{display:block;font-style:normal;font-size:11px;color:#5b6472;margin-bottom:3px}',
      '._rfhr_k b{font:700 16px/1.2 inherit}',
      '._rfhr_k b.g{color:#1f7a44}._rfhr_k b.o{color:#845400}._rfhr_k b.r{color:#b3261e}',
      '._rfhr_stika{display:flex;gap:8px;align-items:center;margin-bottom:10px}',
      '._rfhr_sel{height:32px;border:1px solid rgba(20,24,34,.3);border-radius:6px;padding:0 8px;font:inherit;font-size:12.5px;max-width:260px}',
      '._rfhr_csv{margin-left:auto;min-height:32px;padding:0 12px;border-radius:6px;border:1px solid rgba(20,24,34,.3);background:#fff;font:700 12px inherit;cursor:pointer}',
      '._rfhr_skrun{overflow-x:auto;border:1px solid rgba(20,24,34,.16);border-radius:8px;background:#fff;-webkit-overflow-scrolling:touch}',
      '._rfhr ._rfhr_skrun table._rfhr_tbl{display:table!important;width:100%!important;max-width:none!important;overflow:visible!important;border-collapse:collapse!important;font-size:12.5px;min-width:520px}',
      '._rfhr_tbl th{background:#232a37;color:#e6edf8;font-weight:700;text-align:left;padding:7px 10px;font-size:11.5px;letter-spacing:.02em;white-space:nowrap}',
      '._rfhr_tbl td{padding:6px 10px;border-top:1px solid rgba(20,24,34,.09);white-space:nowrap}',
      '._rfhr_tbl .r{text-align:right;font-variant-numeric:tabular-nums}',
      '._rfhr_tbl tbody tr:nth-child(even){background:#f8f9fb}',
      '._rfhr_p{font-weight:700;font-size:11.5px}',
      '._rfhr_meira{margin-top:10px;min-height:32px;padding:0 12px;border-radius:6px;border:1px solid rgba(20,24,34,.3);background:#fff;font:600 12px inherit;cursor:pointer}',
      '._rfhr_tomt,._rfhr_bid{padding:18px 0;font-size:13px;color:#2b323e}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function csv(r, d, felag) {
    var lines = [['Dags.', 'Bygging', 'Nr.', 'Greiðslumáti', 'Staða', 'Upphæð'].join(';')];
    r.rows.forEach(function (s) {
      var st = stadaRow(s), upp = s.is_credit ? -Math.abs(+s.samtals || 0) : (+s.samtals || 0);
      lines.push([dags(s.created_at), bygging(s, d), s.num || '', s.greitt_med || '', STADA_TXT[st], Math.round(upp)].map(function (x) { return String(x).replace(/;/g, ','); }).join(';'));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'hreyfingar-' + felag.replace(/[^\w\-]+/g, '_') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function teikna(slot, felag, d) {
    var sia = slot.dataset.sia || 'allt';
    var synd = +slot.dataset.synd || 300;
    var r = reikna(d, sia);
    slot.__r = r; slot.__d = d;
    slot.innerHTML = html(r, { sia: sia, synd: synd, _d: d });
    slot.dataset.fyllt = '1';
  }

  function tengja(slot, felag) {
    if (slot.__tengt) return; slot.__tengt = true;
    slot.addEventListener('change', function (e) {
      if (!e.target || !e.target.matches || !e.target.matches('[data-rfhr-bygg]')) return;
      slot.dataset.sia = e.target.value; slot.dataset.synd = '300';
      teikna(slot, felag, slot.__d);
    });
    slot.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      if (t.closest('[data-rfhr-meira]')) { slot.dataset.synd = String((+slot.dataset.synd || 300) + 300); teikna(slot, felag, slot.__d); return; }
      if (t.closest('[data-rfhr-csv]') && slot.__r) { csv(slot.__r, slot.__d, felag); }
    });
  }

  async function fylla(slot, felag, blds) {
    if (!slot) return;
    css();
    if (!slot.dataset.fyllt) slot.innerHTML = '<div class="_rfhr_bid">Sæki hreyfingar…</div>';
    try {
      var d = await saekja(felag, blds, false);
      tengja(slot, felag);
      teikna(slot, felag, d);
    } catch (e) {
      console.warn('[585 hreyfingar]', e);
      slot.innerHTML = '<div class="_rfhr_bid">Næ ekki í hreyfingarnar núna (' + esc((e && e.message) || e) + '). <button type="button" data-rfhr-aftur>Reyna aftur</button></div>';
      var b = slot.querySelector('[data-rfhr-aftur]');
      if (b) b.addEventListener('click', function () { delete _geymt[felag]; delete slot.dataset.fyllt; fylla(slot, felag, blds); });
    }
  }

  // Kallað úr flipaborða 175 þegar „Hreyfingar" er valinn: fyllir rauf kortsins.
  function opna(card, felag, blds) {
    var slot = card && card.querySelector('._rf_hreyfingar_slot');
    if (!slot) return;
    fylla(slot, felag, blds);
  }

  window.RekfHreyfingar = { saekja: saekja, html: html, fylla: fylla, opna: opna, reikna: reikna, stadaRow: stadaRow, merkjaKreditfaerda: merkjaKreditfaerda };
})();
