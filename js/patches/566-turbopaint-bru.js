/* 566-turbopaint-bru.js — appið svarar TurboPaint um nafn staðar og tækjalista (24.12.2026).
 *
 * TurboPaint (kjarni.vercel.app/kjarni/turbopaint) á enga innskráningu og les því ekki fyrirtaeki/uttaeki sjálft: það sýndi
 * „Staður 661" og „Tæki staðarins · 0", leitin í „Staður og hæð" féll og tákn tengdust ekki skráðum tækjum við vistun.
 * TurboPaint opnast úr appinu (nýr flipi eða innfelld síða 342), svo það spyr flipann sem opnaði það:
 *   { type:'tp-spurn', id, hvad, … }  →  { type:'tp-svar', id, ok, gogn | villa }
 *     hvad 'stadur' { cid }      → { stadur:{ id, nafn, heimilisfang, status } | null, taeki:[{ id, serial, type, status }] }
 *     hvad 'leit'   { mynstur, numer } → [{ id, nafn, heimilisfang, status }]   (mest 40)
 *     hvad 'taeki'  { cids }     → [{ id, serial, type, status, fyrirtaeki_id }]
 *     hvad 'skjal'  { url }      → { baeti, tegund }   blað af skjalasafni um okkar eigið fall (teikn-pdf): Hafnarfjörður lokar á
 *                                  erlenda netþjóna, svo Kjarni nær ekki í blöðin þar. Fallið ræður hvaða söfn eru leyfð.
 *     hvad 'hallo'               → { utgafa }
 * AÐEINS LESTUR og aðeins þessir reitir. Ekkert aðgangstákn fer á milli og ekkert er opnað í gagnagrunninum: appið les með
 * réttindum þess sem er innskráður í því. Svarað er aðeins skeytum frá vefjum Kjarna (LEYFD). Hinn endinn: lib/board/app-bru.ts.
 *
 * Flipinn þarf að þekkja þann sem opnaði hann: TurboPaint-tenglar mega ekki bera rel=noopener. TurboPaintBru.opna(slod)
 * er sameiginlega leiðin (384, 451, 474; 383 opnar flipann sjálft á undan vistuninni).
 */
(function () {
  if (window.__tpBru) return;
  window.__tpBru = true;
  var LEYFD = { 'https://kjarni.vercel.app': 1, 'https://slokkvitaeki.vercel.app': 1 };
  var REITIR = 'id,serial,type,status', STADUR = 'id,nafn,heimilisfang,status';

  // Appið getur verið að ræsa sig þegar spurt er (innfellda síðan): bíða eftir tengingunni, ekki svara „engin tenging" strax
  function bidaEftirSb() {
    return new Promise(function (ok, nei) {
      var n = 0;
      (function reyna() {
        if (window.DB && DB.sb) return ok(DB.sb);
        if (++n > 40) return nei(new Error('Appið er ekki tengt gagnagrunninum.'));
        setTimeout(reyna, 150);
      })();
    });
  }
  function heil(x) { var n = Number(x); return Number.isInteger(n) && n > 0 ? n : null; }
  function gogn(r) { if (r.error) throw new Error(r.error.message || 'Lestur mistókst'); return r.data; }

  // Síðuskipt: þjónninn skilar mest 1000 röðum í einu
  async function taeki(sb, cids, reitir) {
    var ut = [];
    for (var fra = 0; fra < 20000; fra += 1000) {
      var r = gogn(await sb.from('uttaeki').select(reitir).in('fyrirtaeki_id', cids).order('id').range(fra, fra + 999)) || [];
      ut = ut.concat(r);
      if (r.length < 1000) break;
    }
    return ut;
  }

  var SVOR = {
    hallo: async function () { return { utgafa: 2 }; },
    skjal: async function (sb, d) {
      var u = new URL(String(d.url || ''));
      if (u.protocol !== 'https:') throw new Error('Ógild slóð.');
      var r = await fetch('/.netlify/functions/teikn-pdf?url=' + encodeURIComponent(u.href));
      if (!r.ok) {
        var v = await r.json().catch(function () { return null; });
        throw new Error((v && v.error) || 'Blaðið náðist ekki (' + r.status + ')');
      }
      return { baeti: await r.arrayBuffer(), tegund: r.headers.get('content-type') || 'application/pdf' };
    },
    stadur: async function (sb, d) {
      var cid = heil(d.cid);
      if (!cid) throw new Error('Númer staðar vantar.');
      var r = await Promise.all([sb.from('fyrirtaeki').select(STADUR).eq('id', cid).maybeSingle(), taeki(sb, [cid], REITIR)]);
      return { stadur: gogn(r[0]) || null, taeki: r[1] };
    },
    leit: async function (sb, d) {
      // Sama hreinsun og í TurboPaint: komma, svigar og jokerstafir skemma or-síuna
      var m = String(d.mynstur || '').replace(/[,()*%\\"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80), nr = heil(d.numer);
      if (m.replace(/[_\s]/g, '').length < 2 && !nr) return [];
      var sia = m ? ['nafn.ilike.%' + m + '%', 'heimilisfang.ilike.%' + m + '%'] : [];
      if (nr) sia.push('id.eq.' + nr);
      return gogn(await sb.from('fyrirtaeki').select(STADUR).or(sia.join(',')).limit(40)) || [];
    },
    taeki: async function (sb, d) {
      var cids = (Array.isArray(d.cids) ? d.cids : []).map(heil).filter(Boolean).slice(0, 60);
      return cids.length ? taeki(sb, cids, REITIR + ',fyrirtaeki_id') : [];
    },
  };

  window.addEventListener('message', function (e) {
    if (!LEYFD[e.origin] || !e.source) return;
    var d = e.data || {};
    if (d.type !== 'tp-spurn' || typeof d.id !== 'string' || d.id.length > 80) return;
    if (!Object.prototype.hasOwnProperty.call(SVOR, d.hvad)) return;
    var svara = function (s) { try { e.source.postMessage(Object.assign({ type: 'tp-svar', id: d.id }, s), e.origin, s.gogn && s.gogn.baeti ? [s.gogn.baeti] : []); } catch (_) { /* flipanum var lokað á meðan */ } };
    bidaEftirSb().then(function (sb) { return SVOR[d.hvad](sb, d); }).then(
      function (g) { svara({ ok: true, gogn: g }); },
      function (v) { svara({ ok: false, villa: String((v && v.message) || v).slice(0, 200) }); }
    );
  });

  window.TurboPaintBru = {
    /** Opnar TurboPaint í nýjum flipa sem getur spurt appið. Aðeins slóðir á Kjarna; annað opnast án tengingar. */
    opna: function (slod) {
      var u; try { u = new URL(String(slod), location.href); } catch (_) { return null; }
      return LEYFD[u.origin] ? window.open(u.href, '_blank') : window.open(u.href, '_blank', 'noopener');
    },
    leyfd: Object.keys(LEYFD),
  };
})();
