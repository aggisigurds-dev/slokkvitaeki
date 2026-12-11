/* === ÚTLITSVINNUSTOFA · hlada.js — hleður síðunni í réttri röð (10.12.2026) ===
 * Skeljarnar (utlitsvinnustofa.html á slokkvitaeki og brunaholf) hlaða AÐEINS þessari skrá. Hún ræður útgáfunni, svo
 * breyting á vinnustofunni þarf eina birtingu hér og enga á hinum vefnum.
 * HÆKKAÐU UTGAFA í hvert sinn sem skel.js, honnunarkerfi.js, kjarni.js, vinnustofa.js eða fanga.js breytist.
 */
(function () {
  'use strict';
  var UTGAFA = '20261210b';
  var C = window.UV_STILLING = window.UV_STILLING || {};
  C.utgafa = UTGAFA;
  var grunnur = C.grunnur || '';
  var skrar = ['skel.js', 'honnunarkerfi.js', 'kjarni.js', 'vinnustofa.js'];
  (function naest(i) {
    if (i >= skrar.length) return;
    var s = document.createElement('script');
    s.src = grunnur + '/js/utlitsvel/' + skrar[i] + '?v=' + UTGAFA;
    s.onload = function () { naest(i + 1); };
    s.onerror = function () { document.body.textContent = 'Útlitsvinnustofan hlóðst ekki (' + skrar[i] + '). Reyndu að endurhlaða síðuna.'; };
    document.head.appendChild(s);
  })(0);
})();
