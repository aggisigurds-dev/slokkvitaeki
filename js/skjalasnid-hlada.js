/* Skjalasnið á sjálfstæðum síðum — 30.12.2026.
 *
 * Þjónustugáttin, rýmingaráætlun, brunaáætlun og hreyfingaryfirlit eru síður utan appsins. Þær sækja sniðið þegar skjal er prentað í
 * fyrsta sinn: 602 (útlitið og PDF-teiknarinn) og svo 604 (sniðið sjálft, sem les útlitið úr 602 við hleðslu).
 *
 * Útgáfumerkið er commit-auðkennið úr /build.json. Skrárnar undir /js/ eru geymdar í skyndiminni í klukkustund, svo án merkis
 * fengi síðan gamalt snið eftir birtingu; með því fær hún nýju skrárnar strax og þarf ekki að bera eigið ?v=.
 *
 * Notkun:  SkjalasnidHlada().then(function (S) { if (S) { …nýja útlitið… } else { …gamla útlitið… } });
 * Svarið er window.Skjalasnid, eða null þegar eitthvað brást (skrifta fannst ekki, sniðið óvirkt, bið yfir 8 sek.).
 * Prentun stoppar aldrei á útlitinu: null þýðir að síðan prentar eins og hún gerði áður.
 */
(function () {
  'use strict';
  var BID = 8000, lof = null;

  function virkt() { try { return !!(window.Skjalasnid && window.Skjalasnid.virkt && window.Skjalasnid.virkt()); } catch (_) { return false; } }
  function skrifta(src) {
    return new Promise(function (ok, nei) {
      var s = document.createElement('script');
      s.src = src; s.onload = function () { ok(); }; s.onerror = function () { nei(new Error('Næ ekki í ' + src)); };
      document.head.appendChild(s);
    });
  }
  function saekja(rot) {
    return fetch(rot + '/build.json', { cache: 'no-store' })
      .then(function (r) { return r && r.ok ? r.json() : null; }, function () { return null; })
      .then(function (b) {
        var v = '?v=' + encodeURIComponent(String((b && b.commit) || 'x'));
        return skrifta(rot + '/js/patches/602-brunavarnasamningur.js' + v).then(function () { return skrifta(rot + '/js/patches/604-skjalasnid.js' + v); });
      })
      .then(function () { return virkt() ? window.Skjalasnid : null; });
  }

  window.SkjalasnidHlada = function (o) {
    if (virkt()) return Promise.resolve(window.Skjalasnid);
    if (lof) return lof;
    var rot = String((o && o.rot) || '').replace(/\/+$/, '');
    var thetta = lof = new Promise(function (ok) {
      var buid = false, klukka = setTimeout(function () { svara(null, 'bið yfir ' + BID / 1000 + ' sek.'); }, BID);
      function svara(S, hvers_vegna) {
        if (buid) return; buid = true; clearTimeout(klukka);
        if (!S) { if (lof === thetta) lof = null; try { console.warn('[skjalasnid-hlada] gamla útlitið notað: ' + hvers_vegna); } catch (_) {} }   // næsta kall reynir aftur
        ok(S || null);
      }
      saekja(rot).then(function (S) { svara(S, 'sniðið er óvirkt'); }, function (e) { svara(null, String((e && e.message) || e)); });
    });
    return lof;
  };
})();
