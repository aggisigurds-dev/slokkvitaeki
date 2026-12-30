/* === ÚTLITSVINNUSTOFA · skel.js — útlit og beinagrind síðunnar (10.12.2026) ===
 * Þetta er EINA eintakið: utlitsvinnustofa.html á slokkvitaeki OG á brunaholf eru þunnar skeljar sem hlaða
 * hlada.js → skel.js → honnunarkerfi.js → kjarni.js → vinnustofa.js héðan. Breyting á útliti síðunnar er því gerð
 * hér og birt einu sinni (og útgáfan í hlada.js hækkuð). Auðkennin (#uv-…) eru samningurinn við vinnustofa.js.
 */
(function () {
  'use strict';
  var CSS = `
  :root{--navy950:#02193c;--navy800:#0b2d5f;--page:#e9f0fa;--ink:#101e43;--ink2:#2e4064;--muted:#5a6882;--line:#d8dee9;--soft:#e7ecf3;--or:#ff6702;--orink:#c2410c;--bad:#b91c1c;--sh:0 1px 2px rgba(2,25,60,.06),0 8px 24px rgba(2,25,60,.08)}
  *{box-sizing:border-box}
  html,body{height:100%;margin:0}
  body{background:var(--page);color:var(--ink);font:14px/1.5 Poppins,system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column}
  button,input,select,textarea{font:inherit;color:inherit}
  :focus-visible{outline:3px solid var(--or);outline-offset:2px}

  .uv-top{background:var(--navy950);color:#fff;padding:10px 16px;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
  .uv-top h1{margin:0 8px 0 0;font-size:16px;font-weight:600;white-space:nowrap}
  .uv-top form{display:flex;gap:8px;flex:1 1 320px;min-width:240px}
  .uv-top input[type=text]{flex:1 1 auto;min-width:0;height:40px;padding:0 12px;border:0;border-radius:10px;background:#fff;color:var(--ink)}
  .uv-hopur{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .tk{height:40px;padding:0 14px;border:0;border-radius:10px;background:rgba(255,255,255,.1);color:#fff;font-weight:600;font-size:13px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.28);cursor:pointer;white-space:nowrap}
  .tk:hover{background:rgba(255,255,255,.18)}
  .tk[aria-pressed=true]{background:#fff;color:var(--navy950)}
  .tk.adal{background:linear-gradient(180deg,#ff8a1f,#ff6702 55%,#ec5300);box-shadow:0 6px 16px rgba(255,103,2,.35)}
  .tk:disabled{opacity:.4;cursor:default}
  .tk.adal:disabled{background:rgba(255,255,255,.1);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28)}
  .tk.sma{padding:0 10px;min-width:40px}
  #uv-adr{min-width:44px;text-align:center;font-size:12px;color:#c9d3e3}
  body:not([data-hamur=lifandi]) .a-lifandi,body[data-hamur=lifandi] .a-fryst,body:not([data-hamur=mynd]) .a-mynd{display:none}

  .uv-bod{margin:0;padding:8px 16px;background:#fff;border-bottom:1px solid var(--soft);color:var(--ink2);font-size:13px;min-height:36px}
  .uv-bod.villa{color:var(--bad);font-weight:500}

  .uv-main{flex:1 1 auto;min-height:0;display:flex;gap:16px;padding:16px}
  .uv-svid{position:relative;flex:1 1 auto;min-width:0;display:flex;justify-content:center;background:#fff;border-radius:14px;box-shadow:var(--sh);overflow:hidden}
  #uv-ramma{flex:1 1 auto;width:100%;min-height:60vh;border:0;background:#fff}
  #uv-hylki{position:absolute;inset:0;overflow:auto;scrollbar-gutter:stable;padding:12px;background:repeating-conic-gradient(#eef2f8 0% 25%,#f8fafd 0% 50%) 0 0/20px 20px}
  /* Lifandi síðan heldur stærð sinni á bak við frystu myndina, svo hægt sé að frysta aftur (stærra svæði) án þess að hún raðist upp á nýtt. */
  body[data-hamur=lifandi] #uv-hylki{display:none}
  body:not([data-hamur=lifandi]) #uv-ramma{visibility:hidden}
  body[data-breidd=simi] #uv-ramma{flex:0 0 390px;width:390px;box-shadow:0 0 0 1px var(--line)}
  [hidden]{display:none!important}
  #uv-kvardi{position:relative;margin:0 auto;box-shadow:0 0 0 1px var(--line),0 10px 30px rgba(2,25,60,.18);background:#fff}
  #uv-kvardi.hefur-val,#uv-kvardi.rammar{touch-action:none}
  #uv-kvardi.rammar{cursor:crosshair}
  #uv-stig{position:absolute;left:0;top:0;overflow:hidden;transform-origin:0 0;user-select:none;-webkit-user-select:none}
  #uv-stig [data-uv]{cursor:default}
  #uv-stig [contenteditable]{user-select:text;-webkit-user-select:text;outline:2px solid var(--or);cursor:text}
  #uv-yfir{position:absolute;inset:0;pointer-events:none}
  .uv-val{position:absolute;outline:2px solid var(--or);outline-offset:0;box-shadow:0 0 0 1px #fff}
  .uv-h{position:absolute;width:12px;height:12px;margin:-6px;background:#fff;border:2px solid var(--or);border-radius:3px;pointer-events:auto;touch-action:none}
  .uv-h-nw{left:0;top:0;cursor:nwse-resize}.uv-h-n{left:50%;top:0;cursor:ns-resize}.uv-h-ne{left:100%;top:0;cursor:nesw-resize}
  .uv-h-e{left:100%;top:50%;cursor:ew-resize}.uv-h-se{left:100%;top:100%;cursor:nwse-resize}.uv-h-s{left:50%;top:100%;cursor:ns-resize}
  .uv-h-sw{left:0;top:100%;cursor:nesw-resize}.uv-h-w{left:0;top:50%;cursor:ew-resize}
  .uv-band{position:absolute;border:2px dashed var(--or);background:rgba(255,103,2,.12)}

  .uv-hlid{flex:0 0 320px;min-width:0;display:flex;flex-direction:column;gap:16px;overflow:auto}
  .uv-kort{background:#fff;border-radius:14px;box-shadow:var(--sh);padding:14px}
  .uv-kort h2{margin:0 0 10px;font-size:15px;font-weight:700;display:flex;align-items:center;gap:8px}
  .uv-kort h2 .n{min-width:24px;height:24px;padding:0 7px;border-radius:999px;background:var(--or);color:var(--navy950);font-size:13px;display:inline-flex;align-items:center;justify-content:center}
  .uv-tomt{margin:0;color:var(--muted);font-size:13px}
  .uv-heiti b{display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .uv-heiti small,.uv-br small{display:block;color:var(--muted);font-size:12px;overflow-wrap:anywhere}
  .uv-adg{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
  .uv-adg button,.uv-lit button,.uv-mark button{height:32px;padding:0 10px;border:0;border-radius:8px;background:#fff;box-shadow:inset 0 0 0 1px var(--line);font-size:13px;font-weight:600;cursor:pointer}
  .uv-adg button:hover,.uv-lit button:hover{background:#f6f9fd}
  .uv-adg .haetta{color:var(--bad)}
  .uv-mark button[aria-pressed=true]{background:var(--navy800);color:#fff;box-shadow:none}
  .uv-r{display:block;margin:0 0 10px}
  .uv-r>span{display:block;font-size:12px;font-weight:600;color:var(--ink2);margin-bottom:4px}
  .uv-r input[type=number],.uv-r input[type=text],.uv-r select,.uv-r textarea,#uv-kerfi{width:100%;min-height:36px;padding:6px 10px;border:0;border-radius:8px;background:#fff;box-shadow:inset 0 0 0 1px var(--line)}
  .uv-r input[type=range]{width:100%}
  .uv-tvo{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .uv-fjogur{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  .uv-lit{display:flex;gap:6px;align-items:center}
  .uv-lit input[type=color]{flex:0 0 40px;width:40px;height:36px;padding:0;border:0;background:none;cursor:pointer}
  .uv-lit input[type=text]{flex:1 1 auto;min-width:0}
  .uv-litahaus{display:flex;gap:8px;align-items:center;margin-bottom:10px;flex-wrap:wrap}
  .uv-litahaus select{flex:1 1 150px}
  .uv-mark{display:inline-flex;gap:4px}
  .uv-flisar{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));gap:6px}
  .uv-flis{position:relative;height:34px;border:0;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(2,25,60,.18);cursor:pointer;padding:0;overflow:hidden}
  .uv-flis span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
  .uv-flis:hover{box-shadow:inset 0 0 0 2px var(--or)}
  .uv-br{padding:8px 0;border-top:1px solid var(--soft)}
  .uv-br:first-child{border-top:0;padding-top:0}
  .uv-br[data-k]{cursor:pointer}
  .uv-br b{font-size:13px}
  .uv-br ul{margin:4px 0 0;padding-left:18px;font-size:13px;color:var(--ink2)}
  #uv-texti{width:100%;margin-top:10px;min-height:90px;padding:8px 10px;border:0;border-radius:8px;box-shadow:inset 0 0 0 1px var(--line);font:12px/1.45 ui-monospace,Consolas,monospace;resize:vertical}
  #uv-skra{display:none}

  @media (max-width:900px){
    body{height:auto;min-height:100%}
    /* Sviðið nær út í brúnir svo lifandi síðan fái fulla símabreidd (annars frysti hún 35 px mjórra útlit en síminn sýnir). */
    .uv-main{flex-direction:column;padding:10px 0;gap:10px}
    .uv-svid{border-radius:0}
    #uv-hylki{padding:0}
    .uv-hlid{flex:0 0 auto;overflow:visible;padding:0 10px}
    .uv-top{padding:8px 10px;gap:6px}
    .uv-top h1{flex:1 0 100%;font-size:15px}
    .tk{padding:0 10px;font-size:12.5px}
    #uv-ramma{min-height:70vh}
    .tk{height:44px}
  }
`;
  var BEINAGRIND = `
<header class="uv-top">
  <h1>Útlitsvinnustofa</h1>
  <form id="uv-form">
    <input type="text" id="uv-slod" aria-label="Slóð síðunnar" placeholder="/#rekstrarfelog eða full slóð" autocomplete="off" spellcheck="false">
    <button class="tk" type="submit">Opna</button>
  </form>
  <div class="uv-hopur">
    <button class="tk adal a-lifandi" type="button" id="uv-frysta">Frysta</button>
    <button class="tk adal a-fryst" type="button" id="uv-afrita" disabled>Afrita fyrir Claude</button>
    <button class="tk" type="button" id="uv-velja" aria-pressed="false">Velja svæði</button>
    <button class="tk" type="button" id="uv-staerra" hidden title="Frysta kassann utan um þetta svæði">Stærra svæði</button>
    <button class="tk a-lifandi" type="button" id="uv-simi" aria-pressed="false" title="Sýna síðuna í símabreidd, 390 px">Sími</button>
    <button class="tk a-fryst" type="button" id="uv-lifandi">Aftur á lifandi síðu</button>
    <button class="tk" type="button" id="uv-lima" title="Eða Ctrl+V hvar sem er á síðunni">Skjámynd</button>
    <button class="tk a-mynd" type="button" id="uv-rammainn" aria-pressed="false">Ramma inn</button>
    <input type="file" id="uv-skra" accept="image/*">
  </div>
  <div class="uv-hopur a-fryst">
    <button class="tk sma" type="button" id="uv-aftur" title="Afturkalla (Ctrl+Z)" aria-label="Afturkalla">Afturkalla</button>
    <button class="tk sma" type="button" id="uv-fram" title="Endurgera (Ctrl+Y)" aria-label="Endurgera">Endurgera</button>
    <button class="tk sma" type="button" id="uv-minna" aria-label="Minnka">−</button>
    <span id="uv-adr">100%</span>
    <button class="tk sma" type="button" id="uv-meira" aria-label="Stækka">+</button>
    <button class="tk sma" type="button" id="uv-passa">Passa</button>
  </div>
</header>
<p class="uv-bod" id="uv-bod" role="status" aria-live="polite"></p>
<main class="uv-main">
  <section class="uv-svid" aria-label="Síðan">
    <iframe id="uv-ramma" title="Lifandi síða"></iframe>
    <div id="uv-hylki"><div id="uv-kvardi"><div id="uv-stig"></div><div id="uv-yfir"></div></div></div>
  </section>
  <aside class="uv-hlid">
    <div class="uv-kort"><h2>Valið</h2><div id="uv-spjald"></div></div>
    <div class="uv-kort"><h2>Litir úr hönnunarkerfi</h2><div id="uv-litir"></div></div>
    <div class="uv-kort">
      <h2>Breytingar <span class="n" id="uv-fjoldi">0</span></h2>
      <div id="uv-listi"></div>
      <textarea id="uv-texti" readonly aria-label="Breytingalistinn sem texti" placeholder="Hér birtist listinn sem texti. Takkinn Afrita fyrir Claude efst setur hann á klippiborðið."></textarea>
    </div>
  </aside>
</main>
`;
  var h = document.head, d = document;
  function hlekkur(id, href) { var l = d.createElement('link'); l.rel = 'stylesheet'; if (id) l.id = id; if (href) l.href = href; h.appendChild(l); }
  hlekkur('', 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap');
  hlekkur('uv-letur', '');                       // letur frystu síðunnar (vinnustofa.js setur slóðina)
  var r = d.createElement('style'); r.id = 'uv-reglur'; h.appendChild(r);   // myndbakgrunnar frystu rammanna
  var s = d.createElement('style'); s.textContent = CSS; h.appendChild(s);
  d.body.setAttribute('data-hamur', 'lifandi');
  d.body.insertAdjacentHTML('afterbegin', BEINAGRIND);
})();
