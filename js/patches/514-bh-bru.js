/* 514-bh-bru.js — appið nær í föll Brunahólfs eftir að þau lokuðust (Powerplan lota 13, 17.11.2026).
 *
 * Föll Brunahólfs krefjast nú innskráningar á Brunahólfi EÐA tíma-tóka (brunaholf/netlify/functions/_vord.js).
 * Þessi vafri á ekki Brunahólfs-kökuna (annar vefur). Í staðinn:
 *   1. fetch á https://brunaholf.netlify.app/api/… (og /.netlify/functions/…) fær tókann:
 *      GET/HEAD → hausinn x-hub-toki (lendir ekki í annálum; vörður Brunahólfs svarar CORS-forspurninni). Hafni eldri
 *      útgáfa Brunahólfs forspurninni (TypeError) er reynt einu sinni aftur með færibreytunni _hubtoki=.
 *      POST o.fl. → færibreytan _hubtoki= (engin endurtekning, svo bilað net getur aldrei tvísent skrif).
 *   2. innfelldar Brunahólfs-síður (iframe, ?embed=1) biðja um tókann: { type:'hub-toki', id } → svar
 *      { type:'hub-toki-svar', id, toki, gildir_ms } (brunaholf/js/hub-bru.js). Aðeins skeyti frá brunaholf-uppruna.
 * Tókinn kemur úr /api/bh-toki (krefst innskráningar appsins) og er geymdur þar til mínúta er eftir af gildistímanum.
 * Takist ekki að sækja hann fer kallið óbreytt (og fær 401 ef fallið er lokað) — appið hangir aldrei á þessu.
 * Hlaðið SAMSTILLT strax á eftir config.js í index.html, svo það sé komið á undan öðrum plástrum.
 */
(function () {
  if (window.__bhBru) return;
  window.__bhBru = true;
  var BH = 'https://brunaholf.netlify.app';
  var toki = '', gildirTil = 0, bidur = null, ekkiFyrrEn = 0;

  // hub_user er HttpOnly, svo kökuna sést ekki hér. Stöðan kemur úr
  // /api/hub-adgangar (loforðið í <head>, endurnýtt í 475). Óinnskráð síða
  // sækir ekki /api/bh-toki — það var 401 á hverju kalli til Brunahólfs.
  function saekja() {
    if (toki && Date.now() < gildirTil - 60000) return Promise.resolve(toki);
    if (Date.now() < ekkiFyrrEn) return Promise.resolve('');
    if (bidur) return bidur;
    var stada = window.__hubNotandiP;
    if (!stada || typeof stada.then !== 'function') {
      ekkiFyrrEn = Date.now() + 60000;
      return Promise.resolve('');
    }
    bidur = stada.then(function (st) {
      if (!st || !st.authed) {
        ekkiFyrrEn = Date.now() + 5 * 60 * 1000;
        bidur = null;
        return '';
      }
      return upphaflegt('/api/bh-toki', { credentials: 'same-origin', cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (j && typeof j.toki === 'string' && /^\d+\.[0-9a-f]{64}$/.test(j.toki)) {
            toki = j.toki; gildirTil = Date.now() + Math.min(Number(j.gildir_ms) || 0, 10 * 60000);
          } else {
            ekkiFyrrEn = Date.now() + 60000;
          }
          bidur = null; return toki;
        });
    }).catch(function () { bidur = null; ekkiFyrrEn = Date.now() + 60000; return ''; });
    return bidur;
  }

  function erBhFall(url) {
    try { var u = new URL(String(url), location.href); return u.origin === BH && /^\/(api|\.netlify\/functions)\//.test(u.pathname); }
    catch (e) { return false; }
  }
  function medToka(url, t) {
    var u = new URL(String(url), location.href);
    if (!u.searchParams.has('_hubtoki')) u.searchParams.set('_hubtoki', t);
    return u.toString();
  }

  var upphaflegt = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = typeof input === 'string' || input instanceof URL ? String(input) : (input && input.url);
    if (!erBhFall(url)) return upphaflegt(input, init);
    return saekja().then(function (t) {
      if (!t) return upphaflegt(input, init);
      var medFaeribreytu = function () {
        if (typeof input === 'string' || input instanceof URL) return upphaflegt(medToka(url, t), init);
        return upphaflegt(new Request(medToka(url, t), input), init);
      };
      var adferd = String((init && init.method) || (input && typeof input === 'object' && input.method) || 'GET').toUpperCase();
      if (adferd !== 'GET' && adferd !== 'HEAD') return medFaeribreytu();
      var hausar = new Headers((init && init.headers) || (input && typeof input === 'object' && input.headers) || {});
      if (!hausar.has('x-hub-toki')) hausar.set('x-hub-toki', t);
      return upphaflegt(input, Object.assign({}, init || {}, { headers: hausar })).catch(function (e) {
        if (e && e.name === 'AbortError') throw e;
        return medFaeribreytu();
      });
    });
  };

  // Innfelldar Brunahólfs-síður biðja um tókann (brunaholf/js/hub-bru.js)
  window.addEventListener('message', function (e) {
    if (e.origin !== BH || !e.source) return;
    var d = e.data || {};
    if (d.type !== 'hub-toki' || typeof d.id !== 'string' || d.id.length > 80) return;
    saekja().then(function (t) {
      try { e.source.postMessage({ type: 'hub-toki-svar', id: d.id, toki: t || '', gildir_ms: t ? Math.max(0, gildirTil - Date.now()) : 0 }, BH); } catch (_) {}
    });
  });

  // 06.12.2026 (Agnar: „já opnaðu hann fyrir innskráða"): innfelld Brunahólfs-síða (t.d. Jarvis) biður um gagnagrunns-
  // tákn INNSKRÁÐA notandans: { type:'sb-toki', id } → { type:'sb-toki-svar', id, sb_jwt }. Táknið er hans eigið (sama
  // hlutverk og RLS-réttindi og appið sjálft notar, window.__sbToki úr <head>) — óinnskráður fær tómt svar. Aðeins til
  // Brunahólfs-uppruna. Móttakandinn er brunaholf/js/sb-starfstok.js.
  window.addEventListener('message', function (e) {
    if (e.origin !== BH || !e.source) return;
    var d = e.data || {};
    if (d.type !== 'sb-toki' || typeof d.id !== 'string' || d.id.length > 80) return;
    var p = typeof window.__sbToki === 'function' ? window.__sbToki() : Promise.resolve(null);
    Promise.resolve(p).catch(function () { return null; }).then(function (t) {
      try { e.source.postMessage({ type: 'sb-toki-svar', id: d.id, sb_jwt: typeof t === 'string' ? t : '' }, BH); } catch (_) {}
    });
  });

  // 01.01.2027: Skipanaborðið innfellt í Þjónustuborðs-appinu. Ljósin og pósturinn krefjast STJÓRNANDA og tókinn hér að ofan
  // dugar ekki til þess (hann segir ekki hver er inni). Appið sækir því með innskráningu notandans sjálfs og réttir svarið:
  // { type:'skipanabord', id, hvad:'stada'|'postur' } → { type:'skipanabord-svar', id, status, json }. Aðeins lestur.
  window.addEventListener('message', function (e) {
    if (e.origin !== BH || !e.source) return;
    var d = e.data || {};
    if (d.type !== 'skipanabord' || typeof d.id !== 'string' || d.id.length > 80 || (d.hvad !== 'stada' && d.hvad !== 'postur')) return;
    var skila = function (status, json) { try { e.source.postMessage({ type: 'skipanabord-svar', id: d.id, status: status, json: json || null }, BH); } catch (_) {} };
    upphaflegt('/api/skipanabord?hvad=' + d.hvad, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { skila(r.status, r.ok ? j : null); }); })
      .catch(function () { skila(0); });
  });

  window.bhSlodMedToka = function (url) { return saekja().then(function (t) { return t ? medToka(url, t) : String(url); }); };
})();
