/* === ANASTASIA — PÓSTSVÖR TIL VIÐSKIPTAVINA (562) — 12.12.2026 ====================================
 *
 * Agnar 12.12.2026: „Búa til nýjan agent Anastasia … setja upp póstsvör út frá póstum sem berast okkur úr öllum
 * pósthólfunum, lærir að þekkja hvað liggur á að svara, að ég geti kennt hvernig eigi að svara, hvaða verkferli fari í
 * gang við hvern flokk … einbeitir sér aðeins að svörum til viðskiptavina. Vantar sem fyrsti flipi inn í þjónustuver
 * app … og inn í þjónustuborð í sér lið."
 *
 *   · Ósvaraður póstur FRÁ VIÐSKIPTAVINUM úr hólfunum fimm, raðaður eftir því hvað liggur á (þjónninn reiknar).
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
  var S = { gogn: null, busy: false, villa: null, sia: 'allt', opid: null, texti: {}, kennslaOpin: false, bidur: {}, skilabod: null, kl: 0 };
  var hlustarar = [];
  var HOLF = { 'eldklar@eldklar.is': 'eldklar@', 'bokhald@eldklar.is': 'bókhald@eldklar', 'Brunaholf@brunaholf.is': 'brunaholf@', 'bokhald@brunaholf.is': 'bókhald@brunaholf', 'slokkvitaeki@brunaholf.is': 'slokkvitaeki@' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var dagsIs = function (iso) { var d = new Date(iso); if (isNaN(d)) return ''; var p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' kl. ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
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
  function tryggja() { if (!S.gogn && !S.busy) saekja(); else if (S.gogn && Date.now() - S.kl > 120000 && !S.busy && !ritad()) saekja(); }
  function senda(body) {
    return fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status)); return j; }); });
  }

  /* ── HREIN FÖLL (prófuð í test/anastasia-vidmot.test.cjs) ─────────────────────────────────────── */
  function sia(postar, k) {
    if (!k || k === 'allt') return postar.slice();
    if (k === 'strax' || k === 'i_dag') return postar.filter(function (p) { return p.liggur.merki === k; });
    return postar.filter(function (p) { return p.flokkur === k; });
  }
  function flisar(g) {
    var t = g.taln || { alls: 0, flokkar: {} }, l = [['allt', 'Allt', t.alls], ['strax', 'Strax', t.strax || 0], ['i_dag', 'Í dag', t.i_dag || 0]];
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
  function drogHtml(p) {
    var b = S.bidur['semja:' + p.digest_id];
    if (b) return '<p class="ana-bid">Anastasia semur drög…</p>';
    if (p.drog && p.drog.hvar === 'afgreidsla') {
      return '<p class="ana-ok">Drög eru tilbúin í Tilbúnum verkum (' + esc(p.drog.stada === 'tilbuid' ? 'bíða sendingar' : p.drog.stada) + ').</p>' +
        '<div class="ana-rod"><a class="ana-b ana-adal" href="#tilbuin-verk"' + T5 + ' data-ana="opna_tilbuin">Opna í Tilbúnum verkum</a></div>';
    }
    if (p.drog && p.drog.texti) {
      return '<pre class="ana-pre">' + esc(p.drog.texti) + '</pre><p class="ana-sm">Þetta hólf (' + esc(HOLF[p.holf] || p.holf) + ') sendist ekki úr kerfinu. Afritaðu textann og svaraðu úr pósthólfinu.</p>' +
        '<div class="ana-rod">' + takki('afrita', 'Afrita svarið', ' data-id="' + p.digest_id + '"', 'ana-adal') + takki('semja', 'Semja aftur', ' data-id="' + p.digest_id + '"') + '</div>';
    }
    return '<div class="ana-rod">' + takki('semja', p.svara ? 'Semja svar' : 'Semja svar samt', ' data-id="' + p.digest_id + '"', 'ana-adal') + '</div>' +
      (p.sendist ? '' : '<p class="ana-sm">Hólfið ' + esc(HOLF[p.holf] || p.holf) + ' sendist ekki úr kerfinu: drögin birtast hér til afritunar.</p>');
  }
  function opidHtml(p) {
    var f = flokkur(p.flokkur) || { heiti: p.flokkur, verkferli: [] }, fl = (S.gogn && S.gogn.flokkar) || [];
    var val = '<label class="ana-lb">Flokkur<select class="ana-sel" data-ana-sel="flokka" data-id="' + p.digest_id + '">' + fl.map(function (x) {
      return '<option value="' + esc(x.lykill) + '"' + (x.lykill === p.flokkur ? ' selected' : '') + '>' + esc(x.heiti) + '</option>';
    }).join('') + '</select></label>';
    return '<div class="ana-op">' +
      '<div class="ana-skeyti"><div class="ana-sm">' + esc(p.netfang) + ' → ' + esc(HOLF[p.holf] || p.holf) + ' · ' + esc(dagsIs(p.barst)) + (p.fjoldi > 1 ? ' · ' + p.fjoldi + ' skeyti ósvöruð' : '') + (p.vidhengi ? ' · með viðhengi' : '') + '</div>' +
      '<pre>' + esc(p.texti || '(enginn texti)') + '</pre></div>' +
      '<h4>Af hverju ' + esc(p.liggur.heiti.toLowerCase()) + '</h4><p class="ana-ast">' + esc(p.liggur.astaedur.join(' · ') || 'engin sérstök ástæða') + '</p>' +
      val + (p.flokkad_af === 'agnar' ? '<p class="ana-sm">Þú valdir þennan flokk.</p>' : (p.flokk_ord && p.flokk_ord.length ? '<p class="ana-sm">Þekkt á: ' + esc(p.flokk_ord.join(', ')) + '</p>' : '')) +
      '<h4>Verkferlið</h4>' + ((f.verkferli || []).length ? '<ol class="ana-vf">' + f.verkferli.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '<p class="ana-tom">Ekkert verkferli skráð.</p>') +
      (f.agent ? '<p class="ana-sm">Verkið á bak við svarið: ' + esc(f.agent) + '</p>' : '') +
      '<h4>Svarið</h4>' + drogHtml(p) +
      '<h4>Kennt um þennan flokk</h4>' + kennsluListi(kennslaFyrir(p.flokkur)) + kennaReitur('p' + p.digest_id, p.flokkur) +
      '<div class="ana-rod ana-lok">' + takki('stada', 'Búið að svara', ' data-id="' + p.digest_id + '" data-stada="svarad"') + takki('stada', 'Þarf ekkert svar', ' data-id="' + p.digest_id + '" data-stada="sleppt"') +
      takki('ekki_kunni', 'Ekki viðskiptavinur', ' data-id="' + p.digest_id + '"', 'ana-vara') + '</div></div>';
  }
  function spjald(p) {
    var opid = S.opid === p.digest_id, f = flokkur(p.flokkur);
    return '<article class="ana-sp ana-m-' + p.liggur.merki + '">' +
      '<button type="button" class="ana-haus"' + T5 + ' data-ana="opna" data-id="' + p.digest_id + '" aria-expanded="' + opid + '">' +
      '<span class="ana-topp"><span class="ana-merki">' + esc(p.liggur.heiti) + '</span><span class="ana-fl">' + esc(f ? f.heiti.split(/[:,]/)[0] : p.flokkur) + '</span>' +
      (p.drog ? '<span class="ana-dr">Drög til</span>' : '') + '<span class="ana-ald">' + (p.liggur.dagar ? p.liggur.dagar + ' d' : 'í dag') + '</span></span>' +
      '<span class="ana-fra">' + esc(p.kunni ? p.kunni.nafn : p.fra) + (p.kunni && p.fra && p.kunni.nafn !== p.fra ? ' <small>· ' + esc(p.fra) + '</small>' : '') + (p.kunni ? '' : ' <small>· óþekktur sendandi</small>') + '</span>' +
      '<span class="ana-efni">' + esc(p.efni) + '</span>' +
      (opid ? '' : '<span class="ana-stutt">' + esc(String(p.texti || '').replace(/\s+/g, ' ').slice(0, 140)) + '</span>') +
      '</button>' + (opid ? opidHtml(p) : '') + '</article>';
  }
  function kennsluSpjald() {
    var g = S.gogn, alm = (g.kennsla || []).filter(function (k) { return !k.flokkur; });
    return '<section class="ana-sp ana-kenn"><h3>Flokkar og kennsla</h3><p class="ana-sm">Það sem þú kennir hér fer í næstu drög. Reglur fyrir öll svör:</p>' +
      kennsluListi(alm) + kennaReitur('alm', null) +
      (g.flokkar || []).map(function (f) {
        var k = (g.kennsla || []).filter(function (x) { return x.flokkur === f.lykill; });
        return '<details class="ana-fd"><summary>' + esc(f.heiti) + ' <small>' + esc(({ strax: 'strax', i_dag: 'í dag', venjulegt: 'í vikunni', ma_bida: 'má bíða' })[f.liggur_a] || '') + (k.length ? ' · ' + k.length + ' kennt' : '') + '</small></summary>' +
          '<p class="ana-sm">' + esc(f.lysing || '') + '</p>' + ((f.verkferli || []).length ? '<ol class="ana-vf">' + f.verkferli.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '') +
          (f.svarsnid ? '<p class="ana-sm">Uppsetning svars: ' + esc(f.svarsnid) + '</p>' : '') + kennsluListi(k) + kennaReitur('f' + f.lykill, f.lykill) + '</details>';
      }).join('') + '</section>';
  }
  function html() {
    var g = S.gogn;
    var haus = '<header class="ana-h"><div><div class="ana-tt">Anastasia</div><div class="ana-st">' +
      (g ? g.taln.alls + ' bíða svars · ' + (g.taln.strax || 0) + ' strax · ' + (g.taln.i_dag || 0) + ' í dag · sótt kl. ' + klukka(S.kl) : (S.busy ? 'Sæki póstinn…' : 'Póstsvör til viðskiptavina')) +
      '</div></div><button type="button" class="ana-uppf"' + T5 + ' data-ana="uppfaera" aria-label="Sækja aftur"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? '…' : 'Sækja') + '</button></header>';
    if (S.villa) return '<div class="ana">' + haus + '<div class="ana-msg">' + esc(S.villa.texti) + (S.villa.inn ? ' <a href="/innskraning.html?next=' + encodeURIComponent('/#' + NAV_KEY) + '">Skrá inn</a>' : '') + '</div></div>';
    if (!g) return '<div class="ana">' + haus + '<div class="ana-beina"></div><div class="ana-beina"></div><div class="ana-beina"></div></div>';
    var l = sia(g.postar, S.sia);
    var fl = '<div class="ana-flis" role="toolbar" aria-label="Sía">' + flisar(g).map(function (x) {
      return '<button type="button"' + T5 + ' data-ana="sia" data-v="' + esc(x[0]) + '" aria-pressed="' + (S.sia === x[0]) + '">' + esc(x[1]) + ' <b>' + x[2] + '</b></button>';
    }).join('') + '<button type="button"' + T5 + ' data-ana="kennsla" aria-pressed="' + S.kennslaOpin + '">Flokkar og kennsla</button></div>';
    var sl = g.sleppt || {}, ek = sl.ekki_kunni || {}, ekN = Object.keys(ek).reduce(function (a, k) { return a + ek[k]; }, 0);
    var fot = '<p class="ana-fot">Síðustu ' + g.dagar + ' dagar, fimm hólf: ' + (sl.alls || 0) + ' póstar komu inn. ' + ekN + ' eru ekki frá viðskiptavinum, ' + (sl.svarad || 0) + ' er búið að svara, ' +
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
      case 'opna': S.opid = S.opid === id ? null : id; tilkynna(); return true;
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
      case 'semja': {
        S.bidur['semja:' + id] = true; skilabod(null); tilkynna();
        senda({ adgerd: 'semja', digest_id: id }).then(function (j) {
          delete S.bidur['semja:' + id];
          if (!j.ok) { skilabod('Drög urðu ekki til: ' + (j.astaeda || 'óþekkt ástæða'), true); tilkynna(); return; }
          skilabod(j.hvar === 'afgreidsla' ? 'Drögin eru komin í Tilbúin verk. Þú sendir þaðan.' : 'Drögin eru komin á spjaldið.');
          return saekja();
        }).catch(function (e) { delete S.bidur['semja:' + id]; skilabod('Drög urðu ekki til: ' + (e && e.message || e), true); tilkynna(); });
        return true;
      }
      case 'afrita': {
        var pp = postur(id), t = pp && pp.drog && pp.drog.texti;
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
    rotin.addEventListener('focusout', function () { setTimeout(function () { if (S._bidTeikn && !ritad()) { S._bidTeikn = false; tilkynna(); } }, 0); });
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
      A + ' button:focus-visible,' + A + ' a:focus-visible,' + A + ' select:focus-visible,' + A + ' textarea:focus-visible,' + A + ' summary:focus-visible{outline:2px solid #b42318;outline-offset:2px}',
    ].join('\n');
  }

  /* ── símasíðan #anastasia ───────────────────────────────────────────────────────────────────── */
  function injectCss() {
    if (document.getElementById('_ana562-css')) return;
    var st = document.createElement('style'); st.id = '_ana562-css';
    st.textContent = 'html body #' + VIEW_ID + '{display:none;min-height:100vh;padding-bottom:96px;background:#e2e6ec;background-image:linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)}html body #' + VIEW_ID + '.active{display:block}' +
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

  rot.Anastasia = { version: '562', S: S, html: html, css: css, smellur: smellur, festa: festa, tryggja: tryggja, saekja: saekja, open: open,
    vakta: function (f) { if (typeof f === 'function' && hlustarar.indexOf(f) < 0) hlustarar.push(f); },
    fjoldi: function () { return S.gogn ? (S.gogn.taln.strax || 0) + (S.gogn.taln.i_dag || 0) : null; }, sia: sia, flisar: flisar };
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
