/* === ANASTASIA — PÓSTSVÖR TIL VIÐSKIPTAVINA (562) — 12.12.2026 ====================================
 *
 * Agnar 12.12.2026: „Búa til nýjan agent Anastasia … setja upp póstsvör út frá póstum sem berast okkur úr öllum
 * pósthólfunum, lærir að þekkja hvað liggur á að svara, að ég geti kennt hvernig eigi að svara, hvaða verkferli fari í
 * gang við hvern flokk … einbeitir sér aðeins að svörum til viðskiptavina. Vantar sem fyrsti flipi inn í þjónustuver
 * app … og inn í þjónustuborð í sér lið."
 *
 *   · Ósvaraður póstur FRÁ VIÐSKIPTAVINUM úr hólfum Slökkvitækis, raðaður eftir því hvað liggur á (þjónninn reiknar).
 *   · Hvert spjald: flokkur, af hverju það liggur á, verkferlið sem flokkurinn setur af stað, það sem Agnar hefur kennt,
 *     og drögin (í Tilbúnum verkum þegar hólfið sendist þaðan; annars texti til afritunar).
 *   · KENNA: Agnar skrifar reglu í eigin orðum — fyrir flokkinn eða öll svör. Hún fer í næstu drög (postur-reply).
 *   · Leiðrétta flokk · „Ekki viðskiptavinur" (sendandinn hverfur framvegis) · Búið að svara · Þarf ekkert svar.
 *
 * EIN HEIMILD: allt um /api/anastasia (netlify/functions/anastasia.cjs). Héðan er EKKERT sent; sending er í Tilbúnum
 * verkum (511/515). Sami hluturinn teiknast á tveimur stöðum úr SAMA ástandi: símasíðan #anastasia (fremsti flipi
 * Þjónustuborðs-appsins, 261) og flipinn „Anastasia" í Stjórnstöð Agnars (553, í skuggatré 368 — smellir berast þaðan
 * með data-t5="sj-ana"). Engin leit að tökkum í DOM annarra skráa: 553 kallar Anastasia.html()/smellur() beint.
 * ============================================================================================== */
(function (rot) {
  'use strict';
  if (rot.Anastasia) return;

  var VIEW_ID = 'view-anastasia', NAV_KEY = 'anastasia', API = '/api/anastasia';
  var S = { gogn: null, busy: false, villa: null, sia: 'allt', opid: null, texti: {}, kennslaOpin: false, bidur: {}, skilabod: null, kl: 0, einn: {}, reynt: {}, fleiri: false, vopnad: null, sendi: null };
  var hlustarar = [];
  var HOLF = { 'eldklar@eldklar.is': 'eldklar@', 'bokhald@eldklar.is': 'bókhald@eldklar', 'Brunaholf@brunaholf.is': 'brunaholf@', 'bokhald@brunaholf.is': 'bókhald@brunaholf', 'slokkvitaeki@brunaholf.is': 'slokkvitaeki@' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var dagsIs = function (iso) { var d = new Date(iso); if (isNaN(d)) return ''; var p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' kl. ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  // Raunveruleg dagsetning í stað „19 d“ einnar: „í dag 09:12“, „í gær“, „23.11. · 20 d“.
  var dagsKort = function (p) {
    var d = new Date(p.barst); if (isNaN(d)) return '';
    var pp = function (n) { return (n < 10 ? '0' : '') + n; }, dg = p.liggur && p.liggur.dagar || 0;
    if (dg === 0) return 'í dag ' + pp(d.getUTCHours()) + ':' + pp(d.getUTCMinutes());
    if (dg === 1) return 'í gær ' + pp(d.getUTCHours()) + ':' + pp(d.getUTCMinutes());
    return pp(d.getUTCDate()) + '.' + pp(d.getUTCMonth() + 1) + '. · ' + dg + ' d';
  };
  var klukka = function (ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getHours()) + ':' + p(d.getMinutes()); };
  var toast = function (t, villa) { try { if (rot.Toast && rot.Toast.show) rot.Toast.show(t, villa ? 'error' : 'success'); } catch (_) {} };
  var flokkur = function (lyk) { var f = (S.gogn && S.gogn.flokkar) || []; for (var i = 0; i < f.length; i++) if (f[i].lykill === lyk) return f[i]; return null; };

  /* ── gögn ───────────────────────────────────────────────────────────────────────────────────── */
  function tilkynna() { teljari(); hlustarar.forEach(function (f) { try { f(); } catch (_) {} }); }
  function saekja() {
    if (S.busy) return S._p;
    S.busy = true; tilkynna();
    S._p = fetch(API, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401) S.villa = { texti: 'Innskráning vantar.', inn: true };
        else if (r.status === 403) S.villa = { texti: 'Anastasia er aðeins fyrir stjórnanda.' };
        else if (!r.ok || !j || !j.postar) S.villa = { texti: 'Náði ekki í póstinn (' + ((j && j.error) || ('HTTP ' + r.status)) + ').' };
        else { S.villa = null; S.gogn = j; S.kl = Date.now(); }
      });
    }).catch(function () { S.villa = { texti: 'Náði ekki sambandi. Reyndu aftur.' }; })
      .then(function () { S.busy = false; tilkynna(); });
    return S._p;
  }
  // Stjórnstöð (553) kallar hingað við HVERJA teikningu og hver sókn teiknar aftur: 5 s bilið slítur þá lykkju.
  function tryggja() { if (S.opid != null && bidurStadfestingar(einnRec(S.opid)) && Date.now() - einnRec(S.opid).kl > 5000) saekjaEinn(S.opid); if (!S.gogn && !S.busy) saekja(); else if (S.gogn && Date.now() - S.kl > 120000 && !S.busy && !ritad()) saekja(); }
  function senda(body) {
    return fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status)); return j; }); });
  }

  /* ── HREIN FÖLL (prófuð í test/anastasia-vidmot.test.cjs) ─────────────────────────────────────── */
  // „Í dag“ = póstur sem BARST í dag (Ísland = UTC). Forgangurinn „Fljótt“ er annað og heitir ekki „í dag“.
  function erIDag(p, nu) { return String(p.barst || '').slice(0, 10) === new Date(nu || Date.now()).toISOString().slice(0, 10); }
  function sia(postar, k) {
    if (!k || k === 'allt') return postar.slice();
    if (k === 'nytt') return postar.filter(function (p) { return erIDag(p); });
    if (k === 'strax' || k === 'i_dag') return postar.filter(function (p) { return p.liggur.merki === k; });
    return postar.filter(function (p) { return p.flokkur === k; });
  }
  function flisar(g) {
    var t = g.taln || { alls: 0, flokkar: {} }, l = [['allt', 'Allt', t.alls], ['strax', 'Strax', t.strax || 0], ['i_dag', 'Fljótt', t.i_dag || 0], ['nytt', 'Í dag', (g.postar || []).filter(function (p) { return erIDag(p); }).length]];
    (g.flokkar || []).forEach(function (f) { var n = (t.flokkar || {})[f.lykill]; if (n) l.push([f.lykill, f.heiti.split(/[:,]| eða /)[0], n]); });
    return l;
  }
  function kennslaFyrir(lyk) { return ((S.gogn && S.gogn.kennsla) || []).filter(function (k) { return !k.flokkur || k.flokkur === lyk; }); }

  /* ── HTML ───────────────────────────────────────────────────────────────────────────────────── */
  var T5 = ' data-t5="sj-ana"';
  function takki(adgerd, texti, attr, klasi) {
    return '<button type="button" class="ana-b ' + (klasi || '') + '"' + T5 + ' data-ana="' + adgerd + '"' + (attr || '') + '>' + esc(texti) + '</button>';
  }
  function kennsluListi(listi) {
    if (!listi.length) return '<p class="ana-tom">Ekkert kennt enn.</p>';
    return '<ul class="ana-kl">' + listi.map(function (k) {
      return '<li><span>' + esc(k.regla) + '<small>' + esc((k.flokkur ? '' : 'öll svör · ') + (k.kennt_af || '') + (k.kennt_at ? ' · ' + dagsIs(k.kennt_at).slice(0, 5) : '')) + '</small></span>' +
        '<button type="button" class="ana-x"' + T5 + ' data-ana="kennsla_af" data-id="' + k.id + '" aria-label="Taka regluna úr notkun" title="Taka regluna úr notkun">Taka út</button></li>';
    }).join('') + '</ul>';
  }
  function kennaReitur(lykill, lyk) {
    var v = S.texti[lykill] || '';
    return '<textarea class="ana-ta" data-ana-texti="' + esc(lykill) + '" rows="3" placeholder="Skrifaðu hvernig á að svara svona pósti. Dæmi: „Alltaf bjóða tíma innan tveggja daga og nefna hver kemur.“">' + esc(v) + '</textarea>' +
      '<div class="ana-rod">' + (lyk ? takki('kenna', 'Kenna fyrir þennan flokk', ' data-lykill="' + esc(lykill) + '" data-flokkur="' + esc(lyk) + '"', 'ana-adal') : '') +
      takki('kenna', 'Kenna fyrir öll svör', ' data-lykill="' + esc(lykill) + '"') + '</div>';
  }
  /* ── EINN SKJÁR (fyrirmynd Agnars 13.12.2026): Spurningin · Skjalið · Svarið · einn grænn takki ───────────── */
  var REIKN_FLOKKAR = { reikningur_spurt: 1, reikningur_afrit: 1, hreyfingarlisti: 1, onnur_kennitala: 1 };
  var krona = function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var dagsStutt = function (d) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  function einnRec(id) { return S.einn[id] || null; }
  // Netfangið er staðfest á öðrum skjá (Tilbúin verk): slíkt svar er því alltaf sótt aftur, aldrei úr minni.
  function bidurStadfestingar(rec) { var sv = rec && rec.gogn && rec.gogn.svar; return !!(sv && sv.ostadfest && sv.ostadfest.length); }
  function saekjaEinn(id, afl) {
    var fyrir = S.einn[id];
    if (fyrir && (fyrir.stada === 'saeki' || (!afl && fyrir.gogn && !bidurStadfestingar(fyrir) && Date.now() - fyrir.kl < 120000))) return;
    var rec = S.einn[id] = { stada: 'saeki', gogn: fyrir && fyrir.gogn, kl: Date.now() };
    fetch(API + '?digest_id=' + encodeURIComponent(id), { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error((j && j.error) || ('HTTP ' + r.status)); rec.gogn = j; rec.stada = 'klar'; }); })
      .catch(function (e) { rec.stada = 'villa'; rec.villa = (e && e.message) || String(e); })
      .then(function () {
        rec.kl = Date.now();
        // Svarið stendur tilbúið um leið og erindið er opnað: samið einu sinni, aldrei í lykkju.
        var p = postur(id);
        if (rec.stada === 'klar' && !rec.gogn.svar && p && p.svara && !S.reynt[id] && !S.bidur['semja:' + id]) { S.reynt[id] = true; semja(id); }
        tilkynna();
      });
  }
  function semja(id) {
    S.bidur['semja:' + id] = true; skilabod(null); tilkynna();
    senda({ adgerd: 'semja', digest_id: id }).then(function (j) {
      delete S.bidur['semja:' + id];
      if (!j.ok) { skilabod('Drög urðu ekki til: ' + (j.astaeda || 'óþekkt ástæða'), true); tilkynna(); return; }
      delete S.texti['s' + id];
      saekjaEinn(id, true);
    }).catch(function (e) { delete S.bidur['semja:' + id]; skilabod('Drög urðu ekki til: ' + (e && e.message || e), true); tilkynna(); });
  }
  // mailto-slóð svarsins: viðtakandi, „RE: efni" og textinn. Viðhengi komast ekki með í slíkri slóð.
  function postSlod(p, texti) {
    var efni = /^\s*(re|sv)\s*:/i.test(p.efni || '') ? p.efni : 'RE: ' + (p.efni || '');
    return 'mailto:' + encodeURIComponent(p.netfang || '').replace(/%40/g, '@') + '?subject=' + encodeURIComponent(efni) + '&body=' + encodeURIComponent(String(texti || '').replace(/\r?\n/g, '\r\n'));
  }
  function svarTexti(id) {
    var k = 's' + id, rec = einnRec(id), sv = rec && rec.gogn && rec.gogn.svar;
    return S.texti[k] != null ? S.texti[k] : ((sv && sv.texti) || '');
  }
  // Reikningurinn sem fylgir svarinu: skráarnafn viðhengisins ber númerið.
  function fylgir(g) {
    var v = (g.svar && g.svar.vidhengi) || [], r = (g.skjal && g.skjal.reikningar) || [];
    for (var i = 0; i < r.length; i++) for (var j = 0; j < v.length; j++) if (String(v[j]).indexOf(r[i].num) >= 0) return r[i];
    return null;
  }
  function reiknRod(p, r) {
    var merki = r.passar === 'naerri' ? 'munar ' + r.munur + ' kr' : r.passar === 'laegri' ? r.munur + ' kr lægri en í póstinum' : '';
    var undir = [dagsStutt(r.dags), r.greitt ? 'greitt' : '', merki, r.lysing].filter(Boolean).join(' · ');
    return '<div class="ana-rk-rod' + (r.passar ? ' _passar' : '') + '"><div class="ana-rk-l1"><span><strong>' + esc(r.num) + '</strong> ' + krona(r.kr) + ' kr</span><span class="ana-rk-tk">' +
      (r.slod ? '<a class="ana-b" href="' + esc(r.slod) + '" target="_blank" rel="noopener">PDF</a>' : '') +
      takki('velja', 'Velja', ' data-id="' + p.digest_id + '" data-num="' + esc(r.num) + '"' + (S.bidur['velja:' + p.digest_id] ? ' disabled' : ''), 'ana-graen') + '</span></div>' +
      (undir ? '<small>' + esc(undir) + '</small>' : '') + '</div>';
  }
  // Skýrslan með reikningnum (Agnar 13.12.2026): til taks, fylgir aðeins þegar hann velur það.
  function skyrslaFylgir(g, r) { var v = (g.svar && g.svar.vidhengi) || []; return !!(r.skyrsla && v.indexOf(r.skyrsla.skjalnafn) >= 0); }
  function skyrslaRod(p, g, r) {
    var k = r.skyrsla; if (!k) return '';
    var fy = skyrslaFylgir(g, r), nafn = 'Úttektarskýrsla ' + (k.dags ? dagsStutt(k.dags) : k.ar);
    return '<div class="ana-rk-sk' + (fy ? ' _fylgir' : '') + '"><span><strong>' + esc(nafn) + '</strong><small>' + (fy ? 'fylgir svarinu' : 'til taks') + '</small></span><span class="ana-rk-tk">' +
      '<a class="ana-b" href="' + esc(k.slod) + '" target="_blank" rel="noopener">PDF</a>' +
      takki('velja', fy ? 'Taka út' : 'Láta fylgja', ' data-id="' + p.digest_id + '" data-num="' + esc(r.num) + '" data-skyrsla="' + (fy ? '0' : '1') + '"' + (S.bidur['velja:' + p.digest_id] ? ' disabled' : ''), fy ? '' : 'ana-graen') + '</span></div>';
  }
  // Hreyfingarlisti: yfirlit í stað þriggja valinna reikninga (Agnar 13.12.2026). Reiknað úr reikningunum sem þjónninn skilar.
  function yfirlitHtml(p, sk) {
    var allir = sk.reikningar || [], ogr = allir.filter(function (x) { return !x.greitt; }), sum = ogr.reduce(function (a, x) { return a + (Number(x.kr) || 0); }, 0);
    return '<div class="ana-skjal _listi"><strong>Yfirlit · ' + allir.length + ' nýjustu reikningar</strong>' +
      '<small>' + (ogr.length ? 'Ógreitt: ' + ogr.length + ' (' + krona(sum) + ' kr)' : 'Allt greitt') + '</small>' +
      allir.map(function (x) { return reiknRod(p, x); }).join('') + '</div>';
  }
  function skjalHtml(p, g) {
    var sk = g.skjal || { reikningar: [] }, r = fylgir(g);
    if (r) {
      var l = (r.linur || []).map(function (x) { return '<div class="ana-rk-l"><span>' + (x.qty > 1 ? x.qty + ' × ' : '') + esc(x.texti) + '</span><span>' + (x.kr == null ? '' : krona(x.kr) + ' kr') + '</span></div>'; }).join('');
      return '<div class="ana-skjal"><div class="ana-rk-haus"><span><strong>Reikningur ' + esc(r.num) + '</strong><small>' + esc(dagsStutt(r.dags)) + (r.greitt ? ' · greitt' : '') + '</small></span><span class="ana-rk-tk">' +
        (r.slod ? '<a class="ana-b" href="' + esc(r.slod) + '" target="_blank" rel="noopener">PDF</a>' : '') + takki('velja', 'Taka út', ' data-id="' + p.digest_id + '" data-num=""') + '</span></div>' + l +
        '<div class="ana-rk-l ana-rk-samt"><span>Samtals með vsk</span><span>' + krona(r.kr) + ' kr</span></div>' +
        (r.passar === 'naerri' ? '<small>Upphæðinni í póstinum munar ' + r.munur + ' kr.</small>' : '') + skyrslaRod(p, g, r) + '</div>';
    }
    if (!(sk.spyr || REIKN_FLOKKAR[p.flokkur])) return '';
    if (p.flokkur === 'hreyfingarlisti' && !sk.villa && (sk.reikningar || []).length) return yfirlitHtml(p, sk);
    if (sk.villa) return '<div class="ana-skjal"><strong>Reikningar</strong><small>Náði ekki í reikningana: ' + esc(sk.villa) + '</small></div>';
    var allir = sk.reikningar || [];
    if (!allir.length) return '<div class="ana-skjal"><strong>Reikningar</strong><small>Enginn reikningur fannst á ' + esc((sk.kts || []).join(', ') || 'þennan sendanda') + '.</small></div>';
    var passa = allir.filter(function (x) { return x.passar; }), synd = passa.length ? passa : allir.slice(0, 3);
    return '<div class="ana-skjal _listi"><strong>' + (passa.length ? 'Reikningurinn sem spurt er um' : 'Enginn passar · nýjustu reikningar') + '</strong>' + synd.map(function (x) { return reiknRod(p, x); }).join('') + '</div>';
  }
  function fleiriHtml(p) {
    var f = flokkur(p.flokkur) || { heiti: p.flokkur, verkferli: [] }, fl = (S.gogn && S.gogn.flokkar) || [];
    var val = '<label class="ana-lb">Flokkur<select class="ana-sel" data-ana-sel="flokka" data-id="' + p.digest_id + '">' + fl.map(function (x) {
      return '<option value="' + esc(x.lykill) + '"' + (x.lykill === p.flokkur ? ' selected' : '') + '>' + esc(x.heiti) + '</option>';
    }).join('') + '</select></label>';
    return '<div class="ana-fleiri">' +
      '<h4>Af hverju ' + esc(p.liggur.heiti.toLowerCase()) + '</h4><p class="ana-ast">' + esc(p.liggur.astaedur.join(' · ') || 'engin sérstök ástæða') + '</p>' +
      val + (p.flokkad_af === 'agnar' ? '<p class="ana-sm">Þú valdir þennan flokk.</p>' : (p.flokk_ord && p.flokk_ord.length ? '<p class="ana-sm">Þekkt á: ' + esc(p.flokk_ord.join(', ')) + '</p>' : '')) +
      '<h4>Verkferlið</h4>' + ((f.verkferli || []).length ? '<ol class="ana-vf">' + f.verkferli.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '<p class="ana-tom">Ekkert verkferli skráð.</p>') +
      (f.agent ? '<p class="ana-sm">Verkið á bak við svarið: ' + esc(f.agent) + '</p>' : '') +
      '<h4>Kennt um þennan flokk</h4>' + kennsluListi(kennslaFyrir(p.flokkur)) + kennaReitur('p' + p.digest_id, p.flokkur) +
      '<div class="ana-rod ana-lok">' + takki('semja', 'Semja svarið aftur', ' data-id="' + p.digest_id + '"') + takki('stada', 'Búið að svara', ' data-id="' + p.digest_id + '" data-stada="svarad"') +
      takki('stada', 'Þarf ekkert svar', ' data-id="' + p.digest_id + '" data-stada="sleppt"') + takki('ekki_kunni', 'Ekki viðskiptavinur', ' data-id="' + p.digest_id + '"', 'ana-vara') + '</div></div>';
  }
  function einnHtml(p) {
    var id = p.digest_id, rec = einnRec(id), g = (rec && rec.gogn) || null, sv = g && g.svar, semur = !!S.bidur['semja:' + id];
    var spurning = String(p.texti || '').split(/\n(?=\s*(?:kv\.?|kveðja|með (?:bestu )?kveðju|bestu kveðjur|best regards|mvh)(?=[\s,/]|$))/i)[0].trim() || p.texti || '(enginn texti)';
    var haus = '<header class="ana-e-h">' + takki('til_baka', '‹ Til baka') + '<span><b>' + esc(p.kunni ? p.kunni.nafn : p.fra) + '</b><small>' + esc(p.netfang) + ' · ' + esc(dagsIs(p.barst).slice(0, 5)) + '</small></span>' +
      '<button type="button" class="ana-b"' + T5 + ' data-ana="fleiri" aria-expanded="' + !!S.fleiri + '">' + (S.fleiri ? 'Loka' : 'Fleiri') + '</button></header>';
    var midja = '<h4 class="ana-e-t">Spurningin</h4><div class="ana-e-q"><strong>' + esc(p.efni) + '</strong>' + esc(spurning) + '</div>';
    if (!g) midja += rec && rec.stada === 'villa' ? '<div class="ana-msg">Náði ekki í svarið (' + esc(rec.villa) + ').</div>' : '<div class="ana-skjal _listi"><small>Leita að skjalinu og svarinu…</small></div>';
    else midja += skjalHtml(p, g);
    var leidb = semur ? 'Anastasia semur svarið…' : (g && !sv ? 'Skrifaðu svarið hér.' : '');
    midja += '<h4 class="ana-e-t">Svarið' + (semur ? ' · í smíðum' : '') + '</h4><textarea class="ana-ta ana-e-ta" data-ana-texti="s' + id + '" aria-label="Svarið" placeholder="' + esc(leidb) + '">' + esc(svarTexti(id)) + '</textarea>';
    if (S.fleiri) midja += fleiriHtml(p);
    var fot = '', tilr = sv && sv.sidasta_tilraun ? '<p class="ana-e-note _villa">' + esc(sv.sidasta_tilraun) + '</p>' : '';
    var skb = S.skilabod ? '<p class="ana-e-note' + (S.skilabod.villa ? ' _villa' : '') + '">' + esc(S.skilabod.texti) + '</p>' : '';
    if (g && sv && sv.hvar === 'afgreidsla' && sv.stada === 'tilbuid') {
      var vopn = S.vopnad === id, upptekid = S.sendi === id;
      // 01.01.2027: skjal sem lota hengdi við (ekki reikningur úr kerfinu) og óstaðfest netfang sjást hér, annars færi svarið óséð.
      var onnur = fylgir(g) ? [] : (sv.vidhengi || []), ost = sv.ostadfest || [];
      if (onnur.length) tilr += '<p class="ana-e-note">Fylgir: ' + esc(onnur.join(', ')) + '</p>';
      if (ost.length) tilr += '<p class="ana-e-note _villa">⚠ Netfangið ' + esc(ost.join(', ')) + ' er óstaðfest. Staðfestu það í Tilbúnum verkum á Þjónustuborðinu, þá er hægt að senda.</p>';
      fot = tilr + '<button type="button" class="ana-e-senda' + (vopn ? ' _vopn' : '') + '"' + T5 + ' data-ana="senda" data-id="' + id + '"' + (upptekid || semur || ost.length ? ' disabled' : '') + '>' +
        esc(upptekid ? 'Sendi…' : vopn ? 'Ýttu aftur til að senda til ' + ((sv.til || [])[0] || p.netfang) : (fylgir(g) ? (((sv.vidhengi || []).length > 1) ? 'Senda svar með reikningi og skýrslu' : 'Senda svar með reikningnum') : (onnur.length ? 'Senda svar með skjalinu' : 'Senda svar'))) + '</button>';
    } else if (g && sv && sv.hvar === 'afgreidsla') {
      fot = '<p class="ana-e-note">Þetta svar er ' + esc(sv.stada === 'i_vinnslu' ? 'í sendingu' : sv.stada) + '.</p>';
    } else if (g && !g.sendist) {
      // Agnar 13.12.2026: „náum ekki að svara til baka á slokkvitaeki@brunaholf.is svo ég þarf að kópera það yfir í hólfið".
      // Póstforritið opnast með viðtakanda, efni og texta útfyllt; hann velur hólfið þar og sendir sjálfur.
      var rf = g && fylgir(g);
      fot = '<p class="ana-e-note">Hólfið ' + esc(HOLF[p.holf] || p.holf) + ' sendist ekki úr kerfinu. Svarið opnast útfyllt í póstforritinu og þú sendir þaðan' +
        (rf ? '. Reikningurinn fylgir ekki sjálfkrafa: sæktu PDF-ið hér að ofan og hengdu það við.' : '.') + '</p>' +
        '<button type="button" class="ana-e-senda"' + T5 + ' data-ana="postforrit" data-id="' + id + '">Opna svarið í póstforriti</button>' +
        '<div class="ana-rod ana-e-auka">' + takki('afrita', 'Afrita svarið', ' data-id="' + id + '"') + takki('stada', 'Búið að svara', ' data-id="' + id + '" data-stada="svarad"') + '</div>';
    } else if (g && !semur) {
      fot = '<button type="button" class="ana-e-senda _afrita"' + T5 + ' data-ana="semja" data-id="' + id + '">Semja svar</button>';
    }
    return '<div class="ana-einn" role="dialog" aria-label="Svara pósti">' + haus + '<div class="ana-e-body">' + midja + '</div><footer class="ana-e-f">' + skb + fot + '</footer></div>';
  }
  function spjald(p) {
    var opid = S.opid === p.digest_id, f = flokkur(p.flokkur);
    return '<article class="ana-sp ana-m-' + p.liggur.merki + '">' +
      '<button type="button" class="ana-haus"' + T5 + ' data-ana="opna" data-id="' + p.digest_id + '" aria-expanded="' + opid + '">' +
      '<span class="ana-topp"><span class="ana-merki">' + esc(p.liggur.heiti) + '</span><span class="ana-fl">' + esc(f ? f.heiti.split(/[:,]/)[0] : p.flokkur) + '</span>' +
      (p.drog ? '<span class="ana-dr">Drög til</span>' : '') + '<span class="ana-ald">' + esc(dagsKort(p)) + '</span></span>' +
      '<span class="ana-fra">' + esc(p.kunni ? p.kunni.nafn : p.fra) + (p.kunni && p.fra && p.kunni.nafn !== p.fra ? ' <small>· ' + esc(p.fra) + '</small>' : '') + (p.kunni ? '' : ' <small>· óþekktur sendandi</small>') + '</span>' +
      '<span class="ana-efni">' + esc(p.efni) + '</span>' +
      (opid ? '' : '<span class="ana-stutt">' + esc(stytta(p.texti)) + '</span>') +
      '</button></article>';
  }
  // 14.12.2026: brotið var skorið við 140 stafi í miðju orði („öllum hé“). Nú endar það á heilu orði og „…“.
  function stytta(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    return t.length > 240 ? t.slice(0, 240).replace(/\s+\S*$/, '') + '…' : t;
  }
  function kennsluSpjald() {
    var g = S.gogn, alm = (g.kennsla || []).filter(function (k) { return !k.flokkur; });
    return '<section class="ana-sp ana-kenn"><h3>Flokkar og kennsla</h3><p class="ana-sm">Það sem þú kennir hér fer í næstu drög. Reglur fyrir öll svör:</p>' +
      kennsluListi(alm) + kennaReitur('alm', null) +
      (g.flokkar || []).map(function (f) {
        var k = (g.kennsla || []).filter(function (x) { return x.flokkur === f.lykill; });
        return '<details class="ana-fd"><summary>' + esc(f.heiti) + ' <small>' + esc(({ strax: 'strax', i_dag: 'fljótt', venjulegt: 'í vikunni', ma_bida: 'má bíða' })[f.liggur_a] || '') + (k.length ? ' · ' + k.length + ' kennt' : '') + '</small></summary>' +
          '<p class="ana-sm">' + esc(f.lysing || '') + '</p>' + ((f.verkferli || []).length ? '<ol class="ana-vf">' + f.verkferli.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '') +
          (f.svarsnid ? '<p class="ana-sm">Uppsetning svars: ' + esc(f.svarsnid) + '</p>' : '') + kennsluListi(k) + kennaReitur('f' + f.lykill, f.lykill) + '</details>';
      }).join('') + '</section>';
  }
  function html() {
    var g = S.gogn;
    var haus = '<header class="ana-h"><div><div class="ana-tt">Anastasia</div><div class="ana-st">' +
      (g ? g.taln.alls + ' bíða svars · ' + (g.taln.strax || 0) + ' strax · ' + (g.taln.i_dag || 0) + ' fljótt · sótt kl. ' + klukka(S.kl) : (S.busy ? 'Sæki póstinn…' : 'Póstsvör til viðskiptavina')) +
      '</div></div><button type="button" class="ana-uppf"' + T5 + ' data-ana="uppfaera" aria-label="Sækja aftur"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? '…' : 'Sækja') + '</button></header>';
    if (S.villa) return '<div class="ana">' + haus + '<div class="ana-msg">' + esc(S.villa.texti) + (S.villa.inn ? ' <a href="/innskraning.html?next=' + encodeURIComponent('/#' + NAV_KEY) + '">Skrá inn</a>' : '') + '</div></div>';
    if (!g) return '<div class="ana">' + haus + '<div class="ana-beina"></div><div class="ana-beina"></div><div class="ana-beina"></div></div>';
    var opinn = S.opid != null ? postur(S.opid) : null;
    if (S.opid != null && !opinn) S.opid = null;
    if (opinn) return '<div class="ana">' + einnHtml(opinn) + '</div>';
    var l = sia(g.postar, S.sia);
    var fl = '<div class="ana-flis" role="toolbar" aria-label="Sía">' + flisar(g).map(function (x) {
      return '<button type="button"' + T5 + ' data-ana="sia" data-v="' + esc(x[0]) + '" aria-pressed="' + (S.sia === x[0]) + '">' + esc(x[1]) + ' <b>' + x[2] + '</b></button>';
    }).join('') + '<button type="button"' + T5 + ' data-ana="kennsla" aria-pressed="' + S.kennslaOpin + '">Flokkar og kennsla</button></div>';
    var sl = g.sleppt || {}, ek = sl.ekki_kunni || {}, ekN = Object.keys(ek).reduce(function (a, k) { return a + ek[k]; }, 0);
    var fot = '<p class="ana-fot">Síðustu ' + g.dagar + ' dagar, hólf Slökkvitækis: ' + (sl.alls || 0) + ' póstar komu inn. ' + ekN + ' eru ekki frá viðskiptavinum, ' + (sl.svarad || 0) + ' er búið að svara, ' +
      (sl.afgreitt || 0) + ' afgreiddir hér eða í Tilbúnum verkum.</p>';
    return '<div class="ana">' + haus + fl + (S.skilabod ? '<div class="ana-msg ' + (S.skilabod.villa ? '' : 'ana-okm') + '">' + esc(S.skilabod.texti) + '</div>' : '') +
      (S.kennslaOpin ? kennsluSpjald() : '') +
      (l.length ? l.map(spjald).join('') : '<div class="ana-tom ana-sp">Enginn póstur frá viðskiptavini bíður svars' + (S.sia === 'allt' ? '.' : ' í þessari síu.') + '</div>') + fot + '</div>';
  }

  /* ── aðgerðir ───────────────────────────────────────────────────────────────────────────────── */
  function skilabod(t, villa) { S.skilabod = t ? { texti: t, villa: !!villa } : null; }
  function postur(id) { var l = (S.gogn && S.gogn.postar) || []; for (var i = 0; i < l.length; i++) if (l[i].digest_id === id) return l[i]; return null; }
  function eftir(p, okTexti) {
    return p.then(function () { skilabod(okTexti); return saekja(); }).catch(function (e) { skilabod('Tókst ekki: ' + (e && e.message || e), true); tilkynna(); });
  }
  function smellur(el) {
    var a = el && el.getAttribute && el.getAttribute('data-ana'); if (!a) return false;
    var id = Number(el.getAttribute('data-id'));
    switch (a) {
      case 'uppfaera': skilabod(null); saekja(); return true;
      case 'sia': S.sia = el.getAttribute('data-v') || 'allt'; S.opid = null; tilkynna(); return true;
      case 'kennsla': S.kennslaOpin = !S.kennslaOpin; tilkynna(); return true;
      case 'opna': S.opid = id; S.fleiri = false; S.vopnad = null; skilabod(null); saekjaEinn(id); tilkynna(); return true;
      case 'til_baka': S.opid = null; S.fleiri = false; S.vopnad = null; skilabod(null); tilkynna(); return true;
      case 'fleiri': S.fleiri = !S.fleiri; tilkynna(); return true;
      case 'velja': {
        var num = el.getAttribute('data-num') || null, medSk = el.getAttribute('data-skyrsla') === '1', fyrri = (einnRec(id) && einnRec(id).gogn && einnRec(id).gogn.svar && einnRec(id).gogn.svar.texti) || '';
        S.bidur['velja:' + id] = true; skilabod(null); tilkynna();
        senda({ adgerd: 'velja', digest_id: id, num: num, skyrsla: medSk }).then(function () {
          delete S.bidur['velja:' + id];
          // Eigin texti er aldrei yfirskrifaður: reiturinn fylgir nýja svarinu aðeins ef honum var ekki breytt.
          if (S.texti['s' + id] == null || String(S.texti['s' + id]).trim() === String(fyrri).trim()) delete S.texti['s' + id];
          saekjaEinn(id, true);
        }).catch(function (e) { delete S.bidur['velja:' + id]; skilabod('Tókst ekki: ' + (e && e.message || e), true); tilkynna(); });
        return true;
      }
      case 'senda': {
        var rc = einnRec(id), sv = rc && rc.gogn && rc.gogn.svar;
        if (!sv || sv.hvar !== 'afgreidsla' || S.sendi) return true;
        if (!String(svarTexti(id)).trim()) { skilabod('Svarið er tómt. Ekkert sent.', true); tilkynna(); return true; }
        if (S.vopnad !== id) { S.vopnad = id; clearTimeout(S._vt); S._vt = setTimeout(function () { if (S.vopnad === id) { S.vopnad = null; tilkynna(); } }, 6000); tilkynna(); return true; }
        S.vopnad = null; S.sendi = id; skilabod(null); tilkynna();
        var til = (sv.til || [])[0] || '';
        fetch('/api/afgreidsla', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sv.id, adgerd: 'framkvaema', texti: svarTexti(id) }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._status = r.status; return j; }); })
          .then(function (j) {
            S.sendi = null;
            if (j._status === 200 && j.ok) {
              if (S.gogn) S.gogn.postar = S.gogn.postar.filter(function (x) { return x.digest_id !== id; });
              delete S.texti['s' + id]; delete S.einn[id]; S.opid = null;
              skilabod('Sent' + (til ? ' til ' + til : '') + ' kl. ' + klukka(Date.now()) + '.'); tilkynna(); saekja();
            } else if (j.urelt) { S.opid = null; delete S.einn[id]; skilabod((j.error || 'Svarið á ekki lengur við') + ' Ekkert sent.', true); tilkynna(); saekja(); }
            else { skilabod(j.error || ('Villa ' + j._status + '. Ekkert sent.'), true); saekjaEinn(id, true); tilkynna(); }
          })
          .catch(function (e) {
            // Svarið barst ekki: óvíst hvort þjónninn sendi. Aldrei segja „ekkert gerðist“; staðan er sótt.
            S.sendi = null; skilabod('Netvilla: óvíst hvort svarið fór. Staðan er sótt aftur; ýttu ekki aftur fyrr en hún er komin. (' + String((e && e.message) || e) + ')', true);
            saekjaEinn(id, true); tilkynna();
          });
        return true;
      }
      case 'opna_tilbuin':
        try { if (rot.App && rot.App.switchView && document.body.classList.contains('_app-mode')) { rot.App.switchView('tilbuin-verk'); } else location.hash = '#tilbuin-verk'; } catch (_) { location.hash = '#tilbuin-verk'; }
        return true;
      case 'kenna': {
        var lyk = el.getAttribute('data-lykill'), regla = String(S.texti[lyk] || '').trim();
        if (regla.length < 4) { skilabod('Skrifaðu regluna fyrst.', true); tilkynna(); return true; }
        var fl = el.getAttribute('data-flokkur') || null, did = /^p\d+$/.test(lyk) ? Number(lyk.slice(1)) : null;
        eftir(senda({ adgerd: 'kenna', regla: regla, flokkur: fl, digest_id: did }).then(function () { delete S.texti[lyk]; }), fl ? 'Kennt. Reglan fer í næstu drög í þessum flokki.' : 'Kennt. Reglan fer í öll næstu drög.');
        return true;
      }
      case 'kennsla_af': eftir(senda({ adgerd: 'kennsla_af', id: id }), 'Reglan er tekin úr notkun.'); return true;
      case 'stada': {
        var st = el.getAttribute('data-stada');
        if (S.gogn) S.gogn.postar = S.gogn.postar.filter(function (p) { return p.digest_id !== id; });
        S.opid = null; tilkynna();
        eftir(senda({ adgerd: 'stada', digest_id: id, stada: st }), st === 'svarad' ? 'Merkt svarað.' : 'Merkt: þarf ekkert svar.');
        return true;
      }
      case 'ekki_kunni': {
        var p = postur(id);
        if (S.gogn) S.gogn.postar = S.gogn.postar.filter(function (x) { return x.digest_id !== id; });
        S.opid = null; tilkynna();
        eftir(senda({ adgerd: 'ekki_kunni', digest_id: id }), (p ? p.netfang : 'Sendandinn') + ' er ekki viðskiptavinur: póstur þaðan kemur ekki hingað aftur.');
        return true;
      }
      case 'semja': S.reynt[id] = true; semja(id); return true;
      case 'postforrit': {
        var pf = postur(id), tx = String(svarTexti(id) || '');
        if (!pf) return true;
        if (!tx.trim()) { skilabod('Svarið er tómt.', true); tilkynna(); return true; }
        rot.location.href = postSlod(pf, tx);
        return true;
      }
      case 'afrita': {
        var t = svarTexti(id);
        if (t && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Svarið er afritað'); }, function () { toast('Náði ekki að afrita', true); });
        return true;
      }
    }
    return false;
  }
  // Innsláttur og val — bæði á símasíðunni og í skuggatré borðsins (festa er kallað á rótina einu sinni).
  function festa(rotin) {
    if (!rotin || rotin.__anaFest) return;
    rotin.__anaFest = true;
    rotin.addEventListener('input', function (e) { var t = e.target, k = t && t.getAttribute && t.getAttribute('data-ana-texti'); if (k) S.texti[k] = t.value; });
    rotin.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.getAttribute || t.getAttribute('data-ana-sel') !== 'flokka') return;
      eftir(senda({ adgerd: 'flokka', digest_id: Number(t.getAttribute('data-id')), flokkur: t.value }), 'Flokkurinn er leiðréttur.');
    });
    rotin.addEventListener('focusout', function (e) {
      // Breytt svar vistast á þjóninn þegar farið er úr reitnum (sama á öllum vélum).
      var t = e.target, k = t && t.getAttribute && t.getAttribute('data-ana-texti'), m = k && /^s(\d+)$/.exec(k);
      if (m) {
        var rc = einnRec(Number(m[1])), sv = rc && rc.gogn && rc.gogn.svar;
        // Aðeins það sem var slegið inn: annars skrifaðist gamli textinn yfir svar sem kom nýrra frá þjóninum meðan bendillinn stóð í reitnum.
        if (S.texti[k] != null && sv && sv.hvar === 'afgreidsla' && sv.stada === 'tilbuid' && String(t.value) !== String(sv.texti || '')) {
          var nyr = String(t.value);
          fetch('/api/afgreidsla', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: sv.id, adgerd: 'vista', texti: nyr }) })
            .then(function (r) { if (r.ok) sv.texti = nyr; }).catch(function () {});
        }
      } setTimeout(function () { if (S._bidTeikn && !ritad()) { S._bidTeikn = false; tilkynna(); } }, 0); });
  }
  function ritad() {
    var a = document.activeElement;
    while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
    return !!(a && a.getAttribute && a.getAttribute('data-ana-texti'));
  }

  /* ── CSS — sama útlit á báðum stöðum, allt undir .ana ───────────────────────────────────────── */
  function css() {
    var SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif', MONO = '"JetBrains Mono",ui-monospace,monospace', DISP = '"Playfair Display",Georgia,serif';
    var SILFUR = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)', A = '.ana';
    return [
      A + '{max-width:780px;margin:0 auto;font:15px/1.45 ' + SANS + ';color:#141822;text-align:left}',
      A + ' *{box-sizing:border-box}',
      A + ' .ana-h{display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(180deg,#2b2e35 0%,#191b20 100%);color:#fff;border-radius:0 0 10px 10px}',
      A + ' .ana-h>div{flex:1 1 auto;min-width:0}',
      A + ' .ana-tt{font:800 20px/1 ' + DISP + '}',
      A + ' .ana-st{font:11px ' + MONO + ';color:#c3cad6;margin-top:5px}',
      A + ' .ana-uppf{flex:none;min-width:64px;min-height:44px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;font:700 14px ' + SANS + ';cursor:pointer}',
      A + ' .ana-flis{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:10px 12px 4px}',
      A + ' .ana-flis::-webkit-scrollbar{display:none}',
      A + ' .ana-flis button{flex:none;min-height:44px;padding:0 14px;border-radius:9px;border:1px solid rgba(20,24,34,.22);background:' + SILFUR + ';color:#1f2530;font:700 14px ' + SANS + ';white-space:nowrap;cursor:pointer}',
      A + ' .ana-flis button b{font-family:' + MONO + ';margin-left:3px}',
      A + ' .ana-flis button[aria-pressed="true"]{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);color:#fff;border-color:#000}',
      A + ' .ana-sp{margin:10px 12px;border-radius:12px;background:#fff;border:1px solid rgba(20,24,34,.16);box-shadow:0 1px 2px rgba(0,0,0,.06);overflow:hidden}',
      A + ' .ana-sp.ana-m-strax{box-shadow:inset 5px 0 0 #a1161a,0 1px 2px rgba(0,0,0,.06)}',
      A + ' .ana-sp.ana-m-i_dag{box-shadow:inset 5px 0 0 #b8892e,0 1px 2px rgba(0,0,0,.06)}',
      A + ' .ana-haus{display:block;width:100%;padding:12px 14px;border:0;background:none;text-align:left;font:inherit;color:inherit;cursor:pointer;min-height:64px}',
      A + ' .ana-haus>span{display:block}',
      A + ' .ana-topp{display:flex!important;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px}',
      A + ' .ana-merki{font:700 11px ' + MONO + ';letter-spacing:.06em;text-transform:uppercase;padding:3px 8px;border-radius:3px;background:#e9ecf1;color:#2a313d}',
      A + ' .ana-m-strax .ana-merki{background:#a1161a;color:#fff}',
      A + ' .ana-m-i_dag .ana-merki{background:#1c1608;color:#f1d98f}',
      A + ' .ana-fl{font:700 11px ' + MONO + ';padding:3px 8px;border:1px solid rgba(20,24,34,.28);border-radius:3px;color:#2a313d}',
      A + ' .ana-dr{font:700 11px ' + MONO + ';padding:3px 8px;border-radius:3px;background:#e6f4ea;color:#135c2e}',
      A + ' .ana-ald{margin-left:auto;font:700 12px ' + MONO + ';color:#4a5361}',
      A + ' .ana-fra{font-weight:700;font-size:16px;overflow-wrap:anywhere}',
      A + ' .ana-fra small{font-weight:500;color:#4a5361;font-size:13px}',
      A + ' .ana-efni{font-size:15px;color:#141822;overflow-wrap:anywhere}',
      A + ' .ana-stutt{font-size:14px;color:#4a5361;margin-top:2px;display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      A + ' .ana-op{padding:0 14px 14px}',
      A + ' .ana-op h4,' + A + ' .ana-kenn h3{margin:16px 0 4px;font:800 12px ' + SANS + ';letter-spacing:.08em;text-transform:uppercase;color:#3a4250}',
      A + ' .ana-kenn{padding:4px 14px 14px}',
      A + ' .ana-skeyti{padding:8px 10px;border:1px solid rgba(20,24,34,.15);border-radius:8px;background:#f6f7f9}',
      A + ' .ana-skeyti pre,' + A + ' .ana-pre{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.5 ' + SANS + ';color:#141822}',
      A + ' .ana-pre{padding:10px 12px;border:1px solid rgba(20,24,34,.15);border-radius:8px;background:#fffdf7}',
      A + ' .ana-sm{margin:4px 0;font-size:13px;color:#4a5361;overflow-wrap:anywhere}',
      A + ' .ana-ast{margin:0;font-size:14px}',
      A + ' .ana-vf{margin:4px 0;padding-left:22px}',
      A + ' .ana-vf li{margin-bottom:5px}',
      A + ' .ana-lb{display:block;margin-top:14px;font:800 12px ' + SANS + ';letter-spacing:.08em;text-transform:uppercase;color:#3a4250}',
      A + ' .ana-sel{display:block;width:100%;min-height:44px;margin-top:4px;padding:0 10px;border:1px solid rgba(20,24,34,.28);border-radius:8px;background:#fff;font:16px ' + SANS + ';color:#141822;text-transform:none;letter-spacing:0}',
      A + ' .ana-ta{display:block;width:100%;margin-top:8px;padding:10px 12px;border:1px solid rgba(20,24,34,.28);border-radius:8px;background:#fff;font:16px/1.45 ' + SANS + ';color:#141822;resize:vertical}',
      A + ' .ana-rod{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}',
      A + ' .ana-lok{margin-top:18px;padding-top:12px;border-top:1px solid rgba(20,24,34,.14)}',
      A + ' .ana-b{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 14px;border-radius:9px;border:1px solid rgba(20,24,34,.25);background:' + SILFUR + ';color:#1f2530;font:700 14px ' + SANS + ';text-decoration:none;cursor:pointer}',
      A + ' .ana-b.ana-adal{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);color:#fff;border-color:#000}',
      A + ' .ana-b.ana-vara{color:#8a1c12;border-color:rgba(138,28,18,.45)}',
      A + ' .ana-kl{list-style:none;margin:4px 0;padding:0}',
      A + ' .ana-kl li{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(20,24,34,.1)}',
      A + ' .ana-kl li>span{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}',
      A + ' .ana-kl small{display:block;font:11px ' + MONO + ';color:#4a5361;margin-top:2px}',
      A + ' .ana-x{flex:none;min-height:44px;padding:0 10px;border-radius:8px;border:1px solid rgba(20,24,34,.22);background:#fff;color:#3a4250;font:600 13px ' + SANS + ';cursor:pointer}',
      A + ' .ana-fd{border-top:1px solid rgba(20,24,34,.12);padding:2px 0}',
      A + ' .ana-fd summary{min-height:44px;display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer}',
      A + ' .ana-fd summary small{font:11px ' + MONO + ';color:#4a5361;font-weight:500}',
      A + ' .ana-tom{color:#4a5361;font-size:14px;margin:4px 0}',
      A + ' .ana-sp.ana-tom{padding:18px 14px;margin:10px 12px}',
      A + ' .ana-msg{margin:10px 12px;padding:10px 12px;border-radius:8px;border:1px solid rgba(180,35,24,.5);background:#fff3f1;color:#8a1c12;font-weight:600;font-size:14px}',
      A + ' .ana-msg.ana-okm{border-color:rgba(22,120,60,.5);background:#eefaf1;color:#135c2e}',
      A + ' .ana-ok{margin:4px 0;color:#135c2e;font-weight:700}',
      A + ' .ana-bid{margin:4px 0;font-weight:700;color:#3a4250}',
      A + ' .ana-fot{margin:14px 14px 24px;font-size:13px;color:#4a5361}',
      A + ' .ana-beina{height:96px;margin:10px 12px;border-radius:12px;background:rgba(255,255,255,.6);border:1px solid rgba(20,24,34,.1)}',
      A + ' .ana-einn{display:flex;flex-direction:column;min-height:620px;background:#e2e6ec;border-radius:12px;overflow:hidden;border:1px solid rgba(20,24,34,.16)}',
      A + ' .ana-e-h{flex:none;display:flex;align-items:center;gap:10px;padding:8px 10px;background:linear-gradient(180deg,#2b2e35 0%,#191b20 100%);color:#fff}',
      A + ' .ana-e-h .ana-b{flex:none;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.3);color:#fff}',
      A + ' .ana-e-h>span{flex:1 1 auto;min-width:0}',
      A + ' .ana-e-h b,' + A + ' .ana-e-h small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}',
      A + ' .ana-e-h b{font-size:15px}',
      A + ' .ana-e-h small{font:12px ' + MONO + ';color:#c3cad6}',
      A + ' .ana-e-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:8px;padding:10px;overflow-y:auto}',
      A + ' .ana-e-t{flex:none;margin:2px 2px -3px;font:700 11px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#3a4250}',
      A + ' .ana-e-q{flex:none;max-height:20vh;overflow-y:auto;background:#fff;border:1px solid rgba(20,24,34,.16);border-radius:9px;padding:9px 12px;font-size:15px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}',
      A + ' .ana-e-q strong{display:block;margin-bottom:4px}',
      A + ' .ana-skjal{flex:none;background:#fff;border:1px solid #8a6218;border-radius:9px;padding:8px 12px;color:#1f2530}',
      A + ' .ana-skjal._listi{border-color:rgba(20,24,34,.2)}',
      A + ' .ana-skjal small{display:block;font-size:13px;line-height:1.4;color:#3a4250;margin-top:3px}',
      A + ' .ana-rk-haus,' + A + ' .ana-rk-l1{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:15px}',
      A + ' .ana-rk-haus strong{display:block}',
      A + ' .ana-rk-tk{display:flex;gap:6px;margin-left:auto}',
      A + ' .ana-rk-tk .ana-b{min-width:56px}',
      A + ' .ana-b.ana-graen{background:linear-gradient(180deg,#2d8a4e,#1f6b3c);border-color:#0b3519;color:#fff}',
      A + ' .ana-rk-rod{margin-top:8px;padding:8px 10px;border-radius:8px;border:1px solid rgba(20,24,34,.18)}',
      A + ' .ana-rk-rod._passar{border-color:#8a6218;background:#fbf3dd}',
      A + ' .ana-rk-l{display:flex;justify-content:space-between;gap:10px;font-size:14px;line-height:1.4;padding:4px 0;border-top:1px solid rgba(20,24,34,.08)}',
      A + ' .ana-rk-l span:last-child{white-space:nowrap}',
      A + ' .ana-rk-samt{font-weight:700;font-size:15px;border-top:1px solid rgba(20,24,34,.35)}',
      A + ' .ana-rk-sk{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:8px;padding:8px 10px;border-radius:8px;border:1px dashed rgba(20,24,34,.35);font-size:15px}',
      A + ' .ana-rk-sk._fylgir{border-style:solid;border-color:#1f6b3c;background:#eefaf1}',
      A + ' .ana-rk-sk strong{display:block}',
      A + ' .ana-e-ta{flex:1 0 230px;min-height:230px;margin:0;resize:none;font-size:15px;line-height:1.38;padding:8px 12px}',
      A + ' .ana-fleiri{flex:none;background:#fff;border:1px solid rgba(20,24,34,.16);border-radius:9px;padding:2px 12px 12px}',
      A + ' .ana-fleiri h4{margin:14px 0 4px;font:800 12px ' + SANS + ';letter-spacing:.08em;text-transform:uppercase;color:#3a4250}',
      A + ' .ana-e-f{flex:none;padding:8px 10px calc(10px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid rgba(20,24,34,.2)}',
      A + ' .ana-e-note{margin:0 0 8px;font-size:14px;line-height:1.4;color:#135c2e;font-weight:600}',
      A + ' .ana-e-note._villa{color:#8a1c12}',
      A + ' .ana-e-senda{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;padding:6px 12px;border-radius:10px;border:1px solid #0b3519;background:linear-gradient(180deg,#2d8a4e,#1f6b3c);color:#fff;font:700 16px ' + SANS + ';cursor:pointer}',
      A + ' .ana-e-senda._vopn{background:linear-gradient(180deg,#c0392b,#8a1c12);border-color:#5c0f08}',
      A + ' .ana-e-senda._afrita{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);border-color:#000}',
      A + ' .ana-e-auka{margin-top:8px}',
      A + ' .ana-e-auka .ana-b{flex:1 1 0}',
      A + ' .ana-e-senda:disabled,' + A + ' .ana-b:disabled{opacity:.5}',
      A + ' button:focus-visible,' + A + ' a:focus-visible,' + A + ' select:focus-visible,' + A + ' textarea:focus-visible,' + A + ' summary:focus-visible{outline:2px solid #b42318;outline-offset:2px}',
    ].join('\n');
  }

  /* ── símasíðan #anastasia ───────────────────────────────────────────────────────────────────── */
  function injectCss() {
    if (document.getElementById('_ana562-css')) return;
    var st = document.createElement('style'); st.id = '_ana562-css';
    st.textContent = 'html body #' + VIEW_ID + '{display:none;min-height:100vh;padding-bottom:96px;background:#e2e6ec;background-image:linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)}html body #' + VIEW_ID + '.active{display:block}' +
      '#' + VIEW_ID + ' .ana-einn{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147482000;border:0;border-radius:0;min-height:0}' +
      '#_app-nav ._app-tab[data-k="' + NAV_KEY + '"]{position:relative}#_app-nav ._app-tab[data-k="' + NAV_KEY + '"][data-ana-n]::after{content:attr(data-ana-n);position:absolute;top:4px;right:6px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#a1161a;color:#fff;font:700 11px/18px "JetBrains Mono",monospace;text-align:center}\n' + css();
    (document.head || document.documentElement).appendChild(st);
  }
  function teljari() {
    try {
      var t = document.querySelector('#_app-nav ._app-tab[data-k="' + NAV_KEY + '"]'); if (!t) return;
      var n = S.gogn ? (S.gogn.taln.strax || 0) + (S.gogn.taln.i_dag || 0) : 0;
      if (n) t.setAttribute('data-ana-n', String(n)); else t.removeAttribute('data-ana-n');
    } catch (_) {}
  }
  function ensureView() {
    var v = document.getElementById(VIEW_ID); if (v) return v;
    v = document.createElement('div'); v.id = VIEW_ID; v.className = 'view'; v.innerHTML = '<div id="_ana562-root"></div>';
    v.addEventListener('click', function (e) { var el = e.target && e.target.closest ? e.target.closest('[data-ana]') : null; if (el && smellur(el) && el.tagName === 'A') e.preventDefault(); });
    festa(v);
    document.body.appendChild(v);
    return v;
  }
  function render() {
    var v = document.getElementById(VIEW_ID); if (!v || !v.classList.contains('active')) return;
    if (ritad()) { S._bidTeikn = true; return; }
    var r = v.querySelector('#_ana562-root'); if (!r) return;
    var aftur = (rot.Stodugt && rot.Stodugt.vernda) ? rot.Stodugt.vernda(r) : null;
    r.innerHTML = html();
    if (aftur) aftur();
  }
  var _poll = 0;
  function open() {
    injectCss();
    var v = ensureView();
    document.querySelectorAll('.view,[id^="view-"]').forEach(function (x) { x.style.display = 'none'; x.classList.remove('active'); });
    v.style.display = 'block'; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY); });
    try { if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) history.replaceState(null, '', '#' + NAV_KEY); } catch (_) {}
    render(); tryggja();
    clearInterval(_poll);
    _poll = setInterval(function () { var vv = document.getElementById(VIEW_ID); if (vv && vv.classList.contains('active') && !document.hidden) tryggja(); }, 60000);
  }
  function hide() { try { var v = document.getElementById(VIEW_ID); if (v) { v.style.display = 'none'; v.classList.remove('active'); } } catch (_) {} clearInterval(_poll); _poll = 0; }
  function patchSwitchView() {
    if (!rot.App) { setTimeout(patchSwitchView, 150); return; }
    if (rot.App._anastasiaPatched) return;
    var orig = rot.App.switchView;
    rot.App.switchView = function (view) {
      if (view === NAV_KEY) { open(); return; }
      var r = orig ? orig.apply(this, arguments) : undefined;
      hide();
      return r;
    };
    for (var k in orig) { try { rot.App.switchView[k] = orig[k]; } catch (_) {} }
    rot.App._anastasiaPatched = true;
  }
  function boot() {
    patchSwitchView();
    hlustarar.push(render);
    if ((location.hash || '').replace(/^#/, '') === NAV_KEY) setTimeout(function () { if (rot.App && rot.App.switchView) rot.App.switchView(NAV_KEY); else open(); }, 300);
    rot.addEventListener('hashchange', function () { if ((location.hash || '').replace(/^#/, '') === NAV_KEY) open(); });
  }

  rot.Anastasia = { version: '562e', erIDag: erIDag, dagsKort: dagsKort, postSlod: postSlod, einnHtml: einnHtml, fylgir: fylgir, S: S, html: html, css: css, smellur: smellur, festa: festa, tryggja: tryggja, saekja: saekja, open: open,
    vakta: function (f) { if (typeof f === 'function' && hlustarar.indexOf(f) < 0) hlustarar.push(f); },
    fjoldi: function () { return S.gogn ? (S.gogn.taln.strax || 0) + (S.gogn.taln.i_dag || 0) : null; }, sia: sia, flisar: flisar };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
