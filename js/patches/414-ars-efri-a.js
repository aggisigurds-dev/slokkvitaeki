/* === ÁRSSKOÐUN · EFRI HLUTINN Í ÚTLITI A (414) — 25.09.2026 ===
 *
 * Agnar 25.09 (strigaspjöld H og J, „100% nákvæmt"): efri hluti Ársskoðunar — spjöldin fjögur (Virði · Búið · Eftir · Fjöldi)
 * og mánaðastrimillinn — í Brunastáli C með lánum úr Jarvis: rammi í lit merkingarinnar, tvö skorin horn, glóð í hnoðum,
 * LED-merki, Playfair-tala, súlur í dökkum málmi. Í gær kostaði það heilan dag að klæða gamalt markup með CSS ofan á tvo aðra
 * pappa (402–413). Þess vegna er farin ÖNNUR LEIÐ hér:
 *
 *   • 414 TEIKNAR SJÁLFUR efri hlutann (.b414-top) úr tölunum sem 153 og 394 hafa þegar reiknað og skrifað í sín (falin) hólf:
 *     ._kpi-n / ._kpi-s / .bstal-hero / .arsm-raun / .arsm-strip .arsm-b. Ekkert er reiknað upp á nýtt, engin ný sókn.
 *   • Gömlu spjöldin (._ars-statgrid) og strimillinn (.arsm-strip) eru FALIN með CSS, ekki fjarlægð — 394 heldur áfram að
 *     lesa og skrifa þau eins og áður, og 153 endurteiknar þau við hverja síu. Smellir á mínum súlum/tökkum kalla á
 *     upprunalegu takkana (.click()), svo síurnar, kortið og ↻ virka nákvæmlega eins.
 *   • Tikkið keyrir í SAMA tifi og 153 teiknar ('ars:render') og í rAF-tifi vaktarinnar (252) — fyrir málun. Efnið er
 *     aðeins endurskrifað þegar tölurnar breytast (strengur borinn saman), svo ekkert blikkar við síusmell.
 *   • Bílstjóra-flipinn (317) fær málmútlit og situr í hausröðinni hægra megin (position:absolute, ekki færður);
 *     Hönnunarhamur (318) er falinn á þessum stað (opnast áfram með sínum lykli).
 *
 * Gildissvið: tölva í Brunastáli, ≥ 901 px — sími/appham ósnert (þar gilda 331/382).
 */
(function () {
  'use strict';
  if (window.__arsEfri414) return;
  window.__arsEfri414 = true;

  var MONO = '"JetBrains Mono",ui-monospace,monospace';
  var SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  var DISPLAY = '"Playfair Display",Georgia,serif';
  var GRAIN = 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 120 120\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.85\' numOctaves=\'2\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")';
  var METAL = 'radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.16) 0%,rgba(15,23,42,0) 60%),radial-gradient(70% 70% at 92% 100%,rgba(59,130,246,.08) 0%,transparent 65%),linear-gradient(180deg,#121621 0%,#0b0e15 58%,#080a0f 100%)';
  var INNI = METAL;
  var INNI_RAUTT = 'radial-gradient(95% 85% at 8% 0%,rgba(239,68,68,.34) 0%,rgba(127,29,29,.12) 42%,transparent 72%),radial-gradient(65% 75% at 95% 100%,rgba(185,28,28,.16) 0%,transparent 65%),linear-gradient(180deg,#1c0a0d 0%,#100507 62%,#0a0305 100%)';
  var INNI_GRAENT = 'radial-gradient(95% 85% at 8% 0%,rgba(16,185,129,.34) 0%,rgba(6,78,59,.10) 42%,transparent 72%),radial-gradient(65% 75% at 95% 100%,rgba(5,150,105,.16) 0%,transparent 65%),linear-gradient(180deg,#081912 0%,#040e0a 62%,#030907 100%)';
  var R_STAL = 'linear-gradient(160deg,rgba(255,255,255,.32) 0%,rgba(148,163,184,.14) 35%,rgba(255,255,255,.06) 70%,rgba(255,255,255,.18) 100%)';
  var R_GULL = 'linear-gradient(160deg,rgba(253,230,138,.85) 0%,rgba(245,158,11,.34) 40%,rgba(120,53,15,.22) 75%,rgba(251,191,36,.48) 100%)';
  var R_GRAENT = 'linear-gradient(160deg,rgba(110,231,183,.78) 0%,rgba(16,185,129,.30) 40%,rgba(6,78,59,.22) 75%,rgba(52,211,153,.42) 100%)';
  var R_RAUTT = 'linear-gradient(160deg,rgba(252,165,165,.78) 0%,rgba(239,68,68,.30) 40%,rgba(127,29,29,.22) 75%,rgba(248,113,113,.42) 100%)';
  var GR = 'linear-gradient(180deg,#63b88c 0%,#1f6f42 35%,#0c3d22 60%,#1a5a35 100%)';
  var GU = 'linear-gradient(180deg,#e2c67a 0%,#9c7c2c 35%,#5c4412 60%,#8c6c24 100%)';
  var RA = 'linear-gradient(180deg,#d97878 0%,#8a2020 35%,#4a0d0d 60%,#7a1a1a 100%)';
  var ST = 'linear-gradient(180deg,#8a919c 0%,#454a55 35%,#26292f 60%,#3a3f49 100%)';
  var DARK = 'linear-gradient(180deg,#7a8190 0%,#454a55 35%,#26292f 60%,#3a3f49 100%)';
  var GOLDBAR = 'linear-gradient(180deg,#ffe9b0 0%,#d3ab4e 40%,#7a5608 60%,#a67f22 100%)';
  var DIMBAR = 'linear-gradient(180deg,#a8aeb9 0%,#6b7381 40%,#3c424d 60%,#525a67 100%)';
  var SILVER_BTN = 'background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);border:1px solid rgba(20,24,34,.16);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530';
  var METAL_BTN = 'background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);border:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45);color:#eef1f4';
  var RIVET_STAL = 'radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)';
  var RIVET_GULL = 'radial-gradient(circle at 40% 35%,#fff3c4 0%,#f0a83c 45%,#7a4a08 100%)';
  var RIVET_GRAENT = 'radial-gradient(circle at 40% 35%,#d8ffe6 0%,#23a35a 45%,#073a1d 100%)';
  var RIVET_RAUTT = 'radial-gradient(circle at 40% 35%,#ffd6d0 0%,#e25555 45%,#5a0a0a 100%)';

  var S = 'html[data-thm-preset="brunastal"] body #view-arsskodun ';
  var F = ':not(#_p414a):not(#_p414b):not(#_p414c):not(#_p414d):not(#_p414e):not(#_p414f)';
  var SV = S.replace(/\s+$/, '');   // sýnin sjálf: #view-arsskodun.b414-on …
  function rv(sel, css) { return sel.split(',').map(function (x) { return SV + x.trim() + F; }).join(',') + '{' + blek(css) + '}'; }
  // blek-reglur: bstal-polish-css setur `small{color:…!important}` — hvert `color:` hjá okkur fær sama þunga
  function blek(css) { return css.replace(/(^|;)color:([^;!]+)(?=;|$)/g, '$1color:$2!important'); }
  function r(sel, css) { return sel.split(',').map(function (s) { var m = s.trim().match(/^(.*?)(::?(?:before|after))$/); return S + (m ? m[1] + F + m[2] : s.trim() + F); }).join(',') + '{' + blek(css) + '}'; }
  // rammi með tveimur skornum hornum: ytra lag (litur rammans) + innra lag (spjaldið), bæði klippt — og ská-línurnar sem
  // klippingin tekur af eru málaðar sem hallandi gradient-lög í hornunum tveimur
  // Umgjörðin (25.09.2026, Agnar: „mikill gæðamunur í hero-boxunum, border-svæðið"): nákvæmlega .sk/.inni/.hn úr spjaldi J —
  // ramminn er padding 2 px með málmgradient, skorið 18 px að utan og 16 px að innan (skáflöturinn sýnir rammann sjálfan),
  // ENGAR teiknaðar skálínur, hnoðin eru hnútar (.hn) með box-shadow-glóð í lit spjaldsins, og 3 px ljósrönd efst (::before).
  function rammi(cls, frame, inni) {
    return [
      r('.b414-k.' + cls, 'background:' + frame + ';background-color:#07090e;padding:1.5px;position:relative;clip-path:polygon(0 0,calc(100% - 18px) 0,100% 18px,100% 100%,18px 100%,0 calc(100% - 18px));filter:drop-shadow(0 12px 24px rgba(0,0,0,.6));min-width:0'),
      r('.b414-k.' + cls + ' > .b414-i', 'position:relative;clip-path:polygon(0 0,calc(100% - 16px) 0,100% 16px,100% 100%,16px 100%,0 calc(100% - 16px));color:#fff;background-image:' + inni + ';background-color:#080a0f;box-shadow:inset 0 1px 0 rgba(255,255,255,.15),inset 0 -1px 0 rgba(0,0,0,.55);padding:10px 14px 10px;display:flex;flex-direction:column;gap:6px;height:100%;box-sizing:border-box;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility'),
      r('.b414-k.' + cls + ' > .b414-i::before', 'content:"";position:absolute;left:0;right:0;top:0;height:2px;background:' + toppLina(cls) + ';pointer-events:none'),
      r('.b414-k.' + cls + ' > .b414-i::after', 'content:"";position:absolute;inset:0;background-image:' + GRAIN + ';background-size:120px 120px;opacity:.045;mix-blend-mode:overlay;pointer-events:none;z-index:0'),
      r('.b414-k.' + cls + ' .hn', 'background:' + hnod(cls) + ';box-shadow:' + hnodGlod(cls))
    ].join('\n');
  }
  function toppLina(cls) { return cls === 'gull' ? 'linear-gradient(90deg,#3d2b05,#ffe9b0 50%,#3d2b05)' : cls === 'graent' ? 'linear-gradient(90deg,#06331a,#7fe0a8 50%,#06331a)' : cls === 'rautt' ? 'linear-gradient(90deg,#380506,#ff9d95 50%,#380506)' : 'linear-gradient(90deg,#3b3f46,#e2e6ec 50%,#3b3f46)'; }
  function hnod(cls) { return cls === 'gull' ? RIVET_GULL : cls === 'graent' ? RIVET_GRAENT : cls === 'rautt' ? RIVET_RAUTT : RIVET_STAL; }
  function hnodGlod() { return '0 1px 1px rgba(0,0,0,.85),inset 0 0.5px 0 rgba(255,255,255,.55)'; }
  var HN = '<span class="hn" style="top:6px;left:6px" aria-hidden="true"></span><span class="hn" style="top:7px;right:24px" aria-hidden="true"></span><span class="hn" style="bottom:7px;left:24px" aria-hidden="true"></span><span class="hn" style="bottom:6px;right:6px" aria-hidden="true"></span>';

  var SW = 'html.ars-wide-table[data-thm-preset="brunastal"] body #view-arsskodun ';   // síminn í Skjár/Tafla (331)
  function vitt(inni) { return inni.split(S).join(SW).split(S.replace(/\s+$/, '')).join(SW.replace(/\s+$/, '')); }
  // 25.09 (Agnar: „lagað app símahaminn"): sími í Sími-ham (331 html.ars-simi-phone) leggur út ~980 px í Tölvusíðu-ham,
  // svo @media (min-width:901px) tók borðtölvuútlitið og kreisti það á símann. Borðtölvublokkin gildir því ekki þar.
  var SP = 'html[data-thm-preset="brunastal"]:not(.ars-simi-phone) body #view-arsskodun ';
  function simalaus(inni) { return inni.split(S).join(SP).split(S.replace(/\s+$/, '')).join(SP.replace(/\s+$/, '')); }
  var SM = 'html.ars-simi-phone[data-thm-preset="brunastal"] body #view-arsskodun ';   // Sími-hamurinn á síma: sömu reglur án miðils, símalagið kemur úr 417
  function simi(inni) { return inni.split(S).join(SM).split(S.replace(/\s+$/, '')).join(SM.replace(/\s+$/, '')); }
  // Optimized copies of the supplied Ársskoðun artwork.
  var ARS_HERO = 'url(data:image/webp;base64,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)';
  // 23.11.2026 (Agnar: hetjumyndin á ÖLL hero-boxin): ein :root-breyta fyrir myndina, svo 418 (Brunakerfis/Slökkvikerfis skoðun),
  // 425 (Allir viðskiptavinir) og 190 (ÞjónustuVerkstæði) noti hana með var(--ars-hero-img) í stað þess að geyma þrjú afrit.
  if (!document.getElementById('bstal-hero-img')) { var hs = document.createElement('style'); hs.id = 'bstal-hero-img'; hs.textContent = ':root{--ars-hero-img:' + ARS_HERO + '}'; (document.head || document.documentElement).appendChild(hs); }
  var rules = [
    // gömlu hólfin falin — 394 og 153 skrifa þau áfram, við lesum úr þeim
    rv('.b414-on ._ars-statgrid', 'display:none!important'),
    rv('.b414-on .arsm-strip', 'display:none!important'),
    rv('.b414-scope #_hh-toggle', 'display:none!important'),   // 25.09: á .b414-scope (strax), ekki .b414-on — annars 48 px hopp þegar gögnin lenda
    rv('.b414-scope ._ars-morow', 'display:none!important'),   // síminn: strimillinn okkar leysir gömlu mánaðaröð 153 af
    // umgjörðin okkar
    r('.b414-top', 'display:flex;flex-direction:column;gap:12px;margin:0 0 14px;font-family:' + SANS),
    r('.b414-grid', 'display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:10px;align-items:stretch'),
    '@media (max-width:1180px){html[data-thm-preset="brunastal"] body #view-arsskodun .b414-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}',
    rammi('gull', R_GULL, INNI),
    rammi('graent', R_GRAENT, INNI_GRAENT),
    rammi('rautt', R_RAUTT, INNI_RAUTT),
    rammi('stal', R_STAL, INNI),
    r('.b414-k .hn', 'position:absolute;width:5px;height:5px;border-radius:50%;z-index:2;pointer-events:none;opacity:.85'),
    // rönd efst í lit merkingarinnar
    r('.b414-i::before', 'content:"";position:absolute;left:0;right:0;top:0;height:3px'),
    r('.b414-k.gull > .b414-i::before', 'background:linear-gradient(90deg,#3d2b05,#ffe9b0 50%,#3d2b05)'),
    r('.b414-k.graent > .b414-i::before', 'background:linear-gradient(90deg,#06331a,#7fe0a8 50%,#06331a)'),
    r('.b414-k.rautt > .b414-i::before', 'background:linear-gradient(90deg,#380506,#ff9d95 50%,#380506)'),
    r('.b414-k.stal > .b414-i::before', 'background:linear-gradient(90deg,#3b3f46,#e2e6ec 50%,#3b3f46)'),
    // merki með LED
    r('.b414-m', 'display:flex;align-items:center;gap:9px;white-space:nowrap;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#d9dee6;min-width:0'),
    r('.b414-m .led', 'width:7px;height:7px;border-radius:50%;flex:none'),
    r('.b414-k.gull .led', 'background:#e0a93e;box-shadow:0 0 0 3px rgba(246,181,69,.18),0 0 10px rgba(246,181,69,.85)'),
    r('.b414-k.graent .led', 'background:#3cc47c;box-shadow:0 0 0 3px rgba(60,196,124,.16),0 0 10px rgba(60,196,124,.8)'),
    r('.b414-k.rautt .led', 'background:#f0584c;box-shadow:0 0 0 3px rgba(240,88,76,.18),0 0 10px rgba(240,88,76,.85)'),
    r('.b414-k.stal .led', 'background:#8f98a8'),
    // plötur
    r('.b414-p', 'display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:3px;border:1px solid #000;background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#eef1f4;white-space:nowrap;flex:none'),
    r('.b414-p.ghost', 'background:transparent;border:1px solid rgba(255,255,255,.3);color:#e9edf3;box-shadow:none'),
    r('.b414-p.ghost.gull', 'border-color:rgba(211,171,78,.7);color:#f3d98a;letter-spacing:.1em'),
    r('.b414-p.gull', 'background:linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%);border-color:rgba(190,150,60,.5);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5)'),
    // talan
    r('.b414-t', 'font-family:' + DISPLAY + ';font-size:36px;font-weight:800;line-height:1;letter-spacing:-.02em;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35);white-space:nowrap'),
    r('.b414-t small', 'font-size:16px;font-weight:700;color:#d9dee6;margin-left:6px;letter-spacing:0'),
    r('.b414-t.gull', 'color:#f3d98a;text-shadow:0 0 18px rgba(230,190,90,.35),0 1px 0 rgba(0,0,0,.7)'),
    r('.b414-t.gull small', 'color:#d3ab4e'),
    // súlur
    r('.b414-s', 'height:9px;border-radius:5px;background:#131316;box-shadow:inset 0 1px 2px rgba(0,0,0,.7);display:flex;overflow:hidden;gap:2px;flex:none'),
    r('.b414-s.stor', 'height:12px;border-radius:4px'),
    r('.b414-s span', 'height:100%;display:block;box-shadow:inset 0 1px 0 rgba(255,255,255,.16)'),
    // skýring
    r('.b414-l', 'display:flex;flex-wrap:wrap;gap:6px 16px;font-family:' + MONO + ';font-size:11.5px;color:#d5dbe6;align-items:center;min-width:0'),
    r('.b414-l i', 'width:9px;height:9px;border-radius:2px;display:inline-block;margin-right:6px;vertical-align:-1px;border:1px solid rgba(0,0,0,.4)'),
    // fastar hæðir skýringa: hetjan alltaf tvær raðir (mældist 46→44→46 við leturskipti á 1896 px), litlu spjöldin 44 px (17→43 þegar „án tækja"-platan kemur seinna)
    r('.b414-k.gull .b414-l', 'flex-direction:column;align-items:flex-start;gap:6px;flex-wrap:nowrap'),
    r('.b414-k:not(.gull) .b414-l', 'min-height:44px;align-content:flex-start'),
    r('.b414-l b', 'color:#fff;font-weight:700'), r('.b414-l small', 'color:#8e97a6;margin-left:5px;font-size:11px'),
    r('.b414-l .gr', 'background:#1f6f42'), r('.b414-l .gu', 'background:#9c7c2c'), r('.b414-l .st', 'background:#8f98a8'),
    // litlu súlurnar (Eftir)
    r('.b414-tikk', 'display:flex;flex-direction:column;gap:5px;min-height:60px'),
    r('.b414-tikk .r', 'display:grid;grid-template-columns:92px minmax(0,1fr) 34px;gap:8px;align-items:center;font-family:' + MONO + ';font-size:11px;color:#d5dbe6'),
    r('.b414-tikk .r b', 'color:#fff;text-align:right;font-weight:700'),
    r('.b414-tikk .bar', 'height:5px;border-radius:3px;background:#131316;box-shadow:inset 0 1px 2px rgba(0,0,0,.7)'),
    r('.b414-tikk .bar span', 'display:block;height:100%;border-radius:3px'),
    // flísar (Virði)
    r('.b414-f3', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px'),
    r('.b414-f', 'display:flex;flex-direction:column;justify-content:center;gap:1px;height:42px;box-sizing:border-box;padding:4px 8px;border-radius:6px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);min-width:0;overflow:hidden'),
    r('.b414-f .l,.b414-f .v', 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block'),
    r('.b414-f .l', 'font-family:' + MONO + ';font-size:9.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#a9b1bf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'),
    r('.b414-f .v', 'font-family:' + MONO + ';font-size:13px;font-weight:700;color:#fff;white-space:nowrap'),
    r('.b414-f .v small', 'font-size:10.5px;font-weight:400;color:#a9b1bf;margin-left:3px'),
    // ↻ (kallar á #_ars-virdi-refresh)
    r('.b414-refresh', imp(SILVER_BTN) + ';width:26px;height:22px;border-radius:5px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer;font-family:' + SANS + ';padding:0;flex:none'),
    // strimillinn
    r('.b414-strim', 'background:' + METAL + ';background-color:#0a0a0c;border:1px solid #000;border-radius:10px;padding:12px 16px 10px;display:flex;flex-direction:column;gap:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)'),
    r('.b414-strim .hd', 'height:17px;display:flex;align-items:center;gap:10px;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#e9cf85'),
    r('.b414-strim .hd .dl', 'width:7px;height:7px;background:#e0a93e;transform:rotate(45deg);display:inline-block;flex:none'),
    r('.b414-strim .hd .r', 'margin-left:auto;color:#d5dbe6;letter-spacing:.04em;text-transform:none;font-weight:400;font-size:11.5px'),
    r('.b414-strim .hd .r b', 'color:#fff;font-weight:700'),
    r('.b414-man', 'display:grid;grid-template-columns:repeat(15,minmax(0,1fr));gap:5px;align-items:end;height:72px'),
    r('.b414-man button', 'all:unset;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;height:100%;cursor:pointer;min-width:0;box-sizing:border-box'),
    r('.b414-man button i', 'display:block;width:100%;border-radius:3px 3px 0 0;background:' + DARK + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1px 2px rgba(0,0,0,.5);transition:filter .12s'),
    r('.b414-man button:hover i', 'filter:brightness(1.15)'),
    r('.b414-man button.nu i', 'background:' + GOLDBAR + ';box-shadow:0 0 12px rgba(230,190,90,.5),inset 0 1px 0 rgba(255,255,255,.5)'),
    r('.b414-man button.on i', 'box-shadow:0 0 0 2px #f3d98a,0 0 14px rgba(230,190,90,.5),inset 0 1px 0 rgba(255,255,255,.3)'),
    r('.b414-man button.skuld i', 'background:' + DIMBAR),
    r('.b414-man button.all i', 'background:transparent;border:1px dashed rgba(255,255,255,.35);box-shadow:none;box-sizing:border-box'),
    // 21.10.2026 (Agnar: „put the golden glowing ring around Allir when it is chosen"): .all i hér að ofan setti box-shadow:none
    // og kom Á EFTIR .on i, svo valið Allir fékk aldrei hringinn. Sami gyllti hringur og valinn mánuður; strikin víkja.
    r('.b414-man button.all.on i', 'border:1px solid #f3d98a;box-shadow:0 0 0 2px #f3d98a,0 0 14px rgba(230,190,90,.5),inset 0 1px 0 rgba(255,255,255,.3)'),
    r('.b414-man button em', 'font-family:' + MONO + ';font-size:10px;font-weight:700;font-style:normal;color:#d5dbe6;letter-spacing:.04em;white-space:nowrap;line-height:15px'),
    r('.b414-man button u', 'font-family:' + MONO + ';font-size:10px;color:#8e97a6;text-decoration:none;line-height:15px'),
    r('.b414-man button.nu em,.b414-man button.on em', 'color:#f3d98a'),
    r('.b414-man button.nu u,.b414-man button.on u', 'color:#e9cf85'),
    r('.b414-man button:focus-visible', 'outline:2px solid #f3d98a;outline-offset:2px;border-radius:3px'),
    // Bílstjóra-flipinn (317): situr í hausröðinni hægra megin sem málmtakki — ekki færður, aðeins staðsettur
    rv('.b414-on', 'position:relative'),
    // 25.09.2026 (hopp): 317 setir Bílstjóra-takkann inn í flæðið strax, en .b414-on kemur fyrst þegar gögnin
    // lenda (~6 s) — þá varð takkinn absolute og allt #ars-main hoppaði 49 px upp (CLS 0,57). Á skjá sem 414 á
    // (.b414-scope, sett um leið og sýnin er til) er takkinn því strax úr flæðinu og ósýnilegur þar til 414 staðsetur hann.
    rv('.b414-scope:not(.b414-on) #_bil-toggle', 'position:absolute!important;visibility:hidden!important;margin:0!important'),
    rv('.b414-on #_bil-toggle', imp(METAL_BTN) + ';position:absolute!important;right:var(--b414-bil-r,14px)!important;top:var(--b414-bil,181px)!important;height:36px!important;padding:0 14px!important;border-radius:9px!important;font-family:' + SANS + '!important;font-size:13px!important;font-weight:600!important;display:inline-flex!important;align-items:center!important;gap:8px!important;margin:0!important;z-index:3;float:none!important'),
    // 213 (theme-inspection) merkir flísar sem „spjöld" (.thm-stat: hvítur rammi, 13 px horn) og tölur sem .thm-statnum (Plex Sans)
    r('.b414-f.thm-stat', 'border:1px solid rgba(255,255,255,.1)!important;border-radius:6px!important;box-shadow:none!important'),
    r('.b414-top .thm-statnum', 'font-family:' + MONO + '!important;letter-spacing:0!important'),
    // app-hamur (261 þvingar .view button{font-size:17px;padding:12px;min-height:50px}) — takkarnir okkar halda stærð
    r('.b414-man button', 'padding:0!important;min-height:0!important;font-size:10px!important;line-height:1!important'),
    r('.b414-refresh', 'padding:0!important;min-height:22px!important;font-size:13px!important;line-height:1!important'),
  ];
  // Sléttir málmfletir, skorin horn og tölur í stað framvindulína.
  var yfirbragd = [
    rv('.b414-scope', 'background:radial-gradient(ellipse at 17% 0%,#1f150c 0%,transparent 38%),linear-gradient(180deg,#0c1018,#07090e 65%);color:#edf2f7;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility'),
    r('.b414-grid', 'gap:12px;grid-template-columns:minmax(0,1.55fr) repeat(3,minmax(0,1fr))'),
    r('.b414-k.gull > .b414-i', 'background:linear-gradient(90deg,#090b10 8%,#090b10ef 35%,#090b1024 100%),var(--ars-hero-img) right center/cover no-repeat,#090b10'),
    r('.b414-k > .b414-i::before', 'display:none'),
    r('.b414-f3', 'margin-top:auto'),
    r('.b414-m', 'font-family:' + SANS + ';text-transform:none;letter-spacing:0;font-size:13px;color:#f6f8fb;white-space:normal'),
    r('.b414-t', 'font-family:' + DISPLAY + ';font-variant-numeric:tabular-nums;font-size:clamp(27px,2.5vw,44px);letter-spacing:-.03em;text-shadow:none'),
    r('.b414-t.gull', 'color:#ffca7c;text-shadow:none'),
    r('.b414-l,.b414-tikk .r', 'font-family:' + SANS + ';color:#e7edf5'),
    r('.b414-tikk .r', 'grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:4px 7px;border-radius:4px;background:#ffffff0d'),
    r('.b414-s,.b414-tikk .bar', 'display:none'),
    r('.b414-f', 'height:41px;border-color:#ffffff1a;background:#1d2325de'),
    r('.b414-f .l', 'font-family:' + SANS + ';letter-spacing:0;text-transform:none;color:#d7e1ec'),
    r('.b414-f .v', 'font-family:' + SANS + ';font-variant-numeric:tabular-nums'),
    r('#_ars-new', 'background:linear-gradient(180deg,#9a451b,#4e1d0d)!important;border:1px solid #f49c51!important;color:#fff;border-radius:8px!important;box-shadow:inset 0 1px 0 #ffba6f66'),
    r('.arsm-seg', 'background:linear-gradient(180deg,#262d35,#161b20)!important;border:1px solid #48525e!important;border-radius:8px!important'),
    r('.arsm-seg button,.arsm-seg button span', 'color:#edf3fa!important'),
    r('.arsm-seg button.is-on,.arsm-seg button.is-on:hover', 'background:linear-gradient(180deg,#ffc46c,#ff8a30)!important;color:#221409!important;text-shadow:none!important'),
    r('.arsm-seg button.is-on span', 'color:#40220b!important'),
    r('#_ars-search', 'background:#e8eef4!important;color:#152437!important;border:1px solid #a3b1c1!important;border-radius:8px!important'),
    r('.b414-strim', 'position:relative;isolation:isolate;background:' + METAL + ';border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.12);border-radius:10px'),
    r('.b414-strim .hd', 'height:auto;min-height:17px;flex-wrap:wrap;font-family:' + SANS + ';text-transform:none;letter-spacing:0;color:#f2f5fc;font-size:13px'),
    r('.b414-man button i', 'border-radius:5px 5px 0 0;background:linear-gradient(180deg,#778795,#34404b 45%,#151b22);box-shadow:inset 0 1px 0 #ffffff55'),
    // 23.11.2026 (Agnar: „enginn gull kassi yfir núverandi mánuð, sést ekki þegar hann er valinn — gera hann dekkri appelsínugulan"):
    // .nu i setti box-shadow á eftir .on i og át gyllta hringinn, og ljós appelsínugulur toppur (#ffcf7d) rann saman við gullið.
    // Nú: dekkri appelsínugulur, og núverandi mánuður sem er VALINN fær sama gyllta hringinn og aðrir valdir mánuðir.
    r('.b414-man button.nu i', 'background:linear-gradient(180deg,#f5a24a,#d96f1c 28%,#57230f);box-shadow:0 0 10px #ec8b4359'),
    r('.b414-man button.nu.on i', 'box-shadow:0 0 0 2px #f3d98a,0 0 14px rgba(230,190,90,.5),inset 0 1px 0 rgba(255,255,255,.3)'),
    r('.b414-man button em,.b414-man button u', 'font-family:' + SANS + ';letter-spacing:0;color:#e3eaf3')
  ];
  var inni = rules.concat(yfirbragd).join('\n');
  // Leturgólf á síma (16.12.2026): mánaðarstrimill, merkimiðar og undirtölur ekki undir 12 px
  var golf = r('.b414-f', 'height:auto!important;min-height:46px!important') + '\n' + r('.b414-f .l,.b414-f .v', 'line-height:1.3!important;flex:none!important') + '\n' + r('.b414-man button,.b414-man button em,.b414-man button u,.b414-l,.b414-l small,.b414-f .l,.b414-f .v small,.b414-tikk .r,.b414-strim .hd .r,.b414-m .vsk-merki,.b414-naesta,.b414-p.ghost', 'font-size:12px!important');
  // 30.12.2026 (Agnar, skjámynd: „hafa stærri kassana"): spjöldin, síutakkarnir og mánaðastrimillinn stærri í tölvuútlitinu, líka þegar
  // það er opið í síma. Símalagið (417/563) er ósnert. Kemur á eftir `golf`, sem festir 12 px letur.
  var staerra = [
    r('.b414-grid', 'gap:14px!important'),
    r('.b414-k > .b414-i', 'padding:18px 20px 20px!important;gap:12px!important'),
    r('.b414-m', 'font-size:17px!important;gap:11px!important'),
    r('.b414-m .led', 'width:9px!important;height:9px!important'),
    r('.b414-m .vsk-merki', 'font-size:13px!important'),
    r('.b414-p,.b414-p.ghost', 'height:28px!important;padding:0 10px!important;font-size:13px!important'),
    r('.b414-refresh', 'width:44px!important;height:44px!important;min-height:44px!important;margin:-10px 0!important;font-size:19px!important'),
    r('.b414-t', 'font-size:clamp(46px,3.6vw,64px)!important'),
    r('.b414-t small', 'font-size:20px!important'),
    r('.b414-l', 'font-size:16px!important;gap:9px 18px!important'), r('.b414-l small', 'font-size:14px!important;color:#b4bdca'),
    r('.b414-l i', 'width:12px!important;height:12px!important'),
    r('.b414-naesta', 'font-size:15px!important;line-height:1.45!important;opacity:1!important'),
    r('.b414-tikk', 'gap:7px!important'), r('.b414-tikk .r', 'font-size:16px!important;padding:7px 11px!important'),
    r('.b414-f3', 'gap:9px!important'),
    r('.b414-f', 'height:auto!important;min-height:64px!important;padding:8px 12px!important;gap:3px!important'),
    r('.b414-f .l', 'font-size:14px!important'), r('.b414-f .v', 'font-size:19px!important'), r('.b414-f .v small', 'font-size:14px!important'),
    r('.arsm-seg', 'height:62px!important'), r('.arsm-seg button', 'font-size:16px!important;padding:0 22px!important;gap:3px!important'),
    r('.arsm-seg button span', 'font-size:15px!important'),
    r('.b414-strim', 'padding:16px 20px 14px!important'), r('.b414-strim .hd', 'font-size:16px!important'), r('.b414-strim .hd .r', 'font-size:14px!important'),
    r('.b414-man', 'height:100px!important;gap:7px!important'),
    r('.b414-man button em,.b414-man button u', 'font-size:14px!important;line-height:19px!important')
  ].join('\n');
  // þrengri gluggi (og sími í tölvuútliti, ~1450 px): gullna spjaldið fær meiri hlut og flísarnar minni spássíur svo ekkert klippist
  var staerraThrongt = [
    r('.b414-grid', 'grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr))!important;gap:12px!important'),
    r('.b414-k > .b414-i', 'padding:16px 16px 18px!important'),
    r('.b414-tikk .r', 'font-size:15px!important;padding:6px 9px!important'),
    r('.b414-f3', 'gap:7px!important'), r('.b414-f', 'padding:8px 9px!important'),
    r('.b414-f .l', 'font-size:13px!important'), r('.b414-f .v', 'font-size:17px!important')
  ].join('\n');
  var css = rv('.b414-scope', '--ars-hero-img:' + ARS_HERO) + '\n' + '@media (min-width:901px){' + simalaus(inni) + '}\n' + vitt(inni) + '\n' + simi(inni) + '\n' + vitt(golf) + '\n' + simi(golf) + '\n@media (min-width:1101px){' + simalaus(staerra) + '\n' + vitt(staerra) + '}\n@media (min-width:1101px) and (max-width:1720px){' + simalaus(staerraThrongt) + '\n' + vitt(staerraThrongt) + '}\n' + [
    '@media (max-width:2100px){' + S + '.b414-p.ghost.raun' + F + '{display:none}}',
    '@media (max-width:1720px){' + S + '.b414-m > .b414-p:not(.raun)' + F + '{display:none}}'
  ].join('\n');
  function imp(s) { return s.split(';').filter(Boolean).map(function (d) { return /!important/.test(d) ? d : d + '!important'; }).join(';'); }
  if (!document.getElementById('ars-efri-414')) { var st = document.createElement('style'); st.id = 'ars-efri-414'; st.textContent = css; (document.head || document.documentElement).appendChild(st); }

  // ── lestur úr földu hólfunum ──────────────────────────────────────────────
  // 25.09 (Agnar: appið í Skjár + Tölvusíðu-hamur á síma): gildir á breiðum glugga OG í Skjár/Tafla á símanum (331 html.ars-wide-table);
  // Sími-hamurinn (mrows, 412 px án ars-wide-table) heldur sínu. Appmode/phone-dev útiloka ekki lengur — CSS-ið sér um símabreiddina (417).
  // 25.09 kvöld (Agnar, skjámynd úr appinu í Sími-ham: „the app mobile version is still crap · mobile website mobile and desktop"):
  // Sími-hamurinn á síma (331 html.ars-simi-phone) fær spjöldin og strimilinn LÍKA — í símalagi 417 (tveir dálkar), ekki
  // borðtölvublokkinni. Mánuðirnir lesast þá úr gömlu mánaðaröð 153 (._ars-morow), því 394 byggir engan strimil undir 901.
  function scope() { var h = document.documentElement; return h.getAttribute('data-thm-preset') === 'brunastal' && (innerWidth >= 901 || h.classList.contains('ars-wide-table') || h.classList.contains('ars-simi-phone')); }
  function txt(e) { return String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function tala(s) { var m = String(s || '').replace(/ /g, ' ').match(/-?\d[\d.]*(?:,\d+)?/); if (!m) return NaN; return parseFloat(m[0].replace(/\./g, '').replace(',', '.')); }
  // 153 styttir hvora tölu fyrir sig: „2,0M" en „400þ". Í janúar er búið undir milljón og 400þ las sig sem 400,0 m.kr (24.12.2026).
  function buidIEiningu(s, eining) {
    var n = tala(s), fra = /M/.test(s) ? 1e6 : /þ/.test(s) ? 1e3 : 0, i = eining === 'm.kr' ? 1e6 : eining === 'þ.kr' ? 1e3 : 1;
    return fra ? n * fra / i : n;
  }
  function heil(s) { var m = String(s || '').match(/\d[\d.]*/); return m ? parseInt(m[0].replace(/\./g, ''), 10) : NaN; }
  function isk(n) { return isFinite(n) ? Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '—'; }
  function mkr(n) { return isFinite(n) ? (Math.round(n * 10) / 10).toFixed(1).replace('.', ',') : '—'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function lesa(root) {
    var g = root.querySelector('._ars-statgrid'); if (!g) return null;
    var hero = g.querySelector('.bstal-hero'); if (!hero) return null;
    var hk = hero.children;
    // „29,9M" + „m.kr" → 29,9 m.kr ; „þar af 18,6M búið · 123 raunreiknuð"
    var totalTxt = hk[1] ? txt(hk[1]).replace(/m\.?kr/i, '') : '';
    var total = tala(totalTxt);                           // í milljónum þegar „M", í þúsundum þegar „þ"
    var hra = hk[1] ? txt(hk[1]) : '';   // 394-hetjan skrifar „30,0 m.kr", 153-hetjan „30M" — hvort tveggja er m.kr
    var eining = (/M/.test(totalTxt) || /m.?kr/i.test(hra)) ? 'm.kr' : ((/þ/.test(totalTxt) || /þ.?kr/i.test(hra)) ? 'þ.kr' : 'kr');
    var buidTxt = hk[2] ? txt(hk[2]) : '';
    var buidM = buidIEiningu((buidTxt.match(/þar af\s*([\d.,]+\s*[Mþ]?)/) || [])[1] || '', eining);
    var raun = heil(txt(hero.querySelector('.arsm-raun')) || (buidTxt.match(/(\d[\d.]*)\s*raunreiknu/) || [])[1]);
    // 11.12.2026: staðir sem bera Stólpa-reikning (rukkað af fyrri eiganda fyrir yfirtökuna) — 153 merkir þá sér.
    var stEl = hero.querySelector('._ars-stolpi');
    var stolpiN = stEl ? +stEl.getAttribute('data-n') : NaN;
    var stolpiKr = stEl ? +stEl.getAttribute('data-kr') : NaN;
    var fjoldi = heil(txt(g.querySelector('._kpi--hlut ._kpi-n')));
    var hlutS = txt(g.querySelector('._kpi--hlut ._kpi-s'));         // síað: „77 raðir í töflunni · af 636 á borðinu"
    var radir = /raðir í töflunni/.test(hlutS) ? heil(hlutS) : NaN;
    var fjoldiAf = heil((hlutS.match(/af\s+(\d[\d.]*)\s+á borðinu/) || [])[1]);
    // staðatölur virðisins eru ÓSÍAÐAR eins og krónurnar — 153 skrifar þær á hetjuna (24.12.2026: textinn í 394 bar síuðu töluna)
    var buidStadir = heil(hero.getAttribute('data-buid-stadir'));
    var eftirStadir = heil(hero.getAttribute('data-eftir-stadir'));
    var buid = heil(txt(g.querySelector('._kpi--graent ._kpi-n')));
    var eftir = heil(txt(g.querySelector('._kpi--rautt ._kpi-n')));
    var gs = txt(g.querySelector('._kpi--graent ._kpi-s'));        // „58% af borðinu · 375 með 2026-skýrslu skjalfesta" | síað: „79% af borðinu · af 366 á borðinu"
    var medSkyrslu = heil((gs.match(/(\d[\d.]*)\s+með\s+\S*\s*skýrslu/) || [])[1]);
    var buidAf = heil((gs.match(/af\s+(\d[\d.]*)\s+á borðinu/) || [])[1]);
    // 11.12.2026 (Agnar): Búið = lokið + í vinnslu — 153 skrifar skiptinguna í ._kpi-iv („1 lokið · 3 í vinnslu").
    var ivs = txt(g.querySelector('._kpi--graent ._kpi-iv'));
    var lokid = heil((ivs.match(/(\d[\d.]*)\s*lokið/) || [])[1]);
    var ivN = heil((ivs.match(/(\d[\d.]*)\s*í vinnslu/) || [])[1]);
    var rs = txt(g.querySelector('._kpi--rautt ._kpi-s'));         // „95 komin á tíma · 6 án mánaðar · 161 eiga mánuð framundan"
    var komin = heil((rs.match(/(\d[\d.]*)\s+komin/) || [])[1]);          // merkin ráða, ekki staðan í setningunni
    var anMan = heil((rs.match(/(\d[\d.]*)\s+án mánaðar/) || [])[1]);
    var framundan = heil((rs.match(/(\d[\d.]*)\s+eiga mánuð/) || [])[1]);
    var eftirAf = heil((rs.match(/af\s+(\d[\d.]*)\s+á borðinu/) || [])[1]);
    if (!isFinite(framundan) && !isFinite(eftirAf) && isFinite(eftir) && isFinite(komin) && isFinite(anMan)) framundan = eftir - komin - anMan;
    var hs = Array.prototype.slice.call(g.querySelectorAll('._kpi--hlut ._kpi-s'));
    var sum = hs.find(function (e) { return /\+/.test(txt(e)); });
    var st = sum ? (txt(sum).match(/\d[\d.]*/g) || []).map(function (x) { return parseInt(x.replace(/\./g, ''), 10); }) : [];
    // 27.09.2026: „✅ 0 + 🗓️ 63 = 63" — án ❓-liðar er ÞRIÐJA talan summan, ekki óvíst (sýndi „63 óvíst").
    var ovist = st.length >= 4 ? st[2] : (st.length === 3 ? 0 : NaN);
    // 11.12.2026: 394 endurskrifar línuna sem „495 búið + 126 eftir + 40 óvíst" (engin summa) — þá er
    // óvíst-talan sú sem stendur við orðið, ekki 0 (spjaldið sýndi „0 óvíst" meðan 40 voru óvís).
    var ovM = sum ? txt(sum).match(/(\d[\d.]*)\s*óvíst/) : null;
    if (ovM) ovist = parseInt(ovM[1].replace(/\./g, ''), 10);
    var anTaekja = heil(txt(g.querySelector('.arsm-hlut-extra')));
    var sub = txt(root.querySelector('._ars-sub'));
    var medTaeki = heil((sub.match(/(\d[\d.]*)\s*með skráð/) || [])[1]);
    // strimillinn 394
    var strip = root.querySelector('.arsm-strip');
    var man = strip ? Array.prototype.slice.call(strip.querySelectorAll('.arsm-b')).map(function (b) {
      return { nafn: txt(b.querySelector('em')), n: heil(txt(b.querySelector('u'))), h: parseFloat((b.querySelector('i') || {}).style ? b.querySelector('i').style.height : '') || 0, cls: b.className.replace('arsm-b', '').trim(), el: b };
    }) : [];
    if (!man.length) {   // síminn: 394 byggir engan strimil undir 901 — gamla mánaðaröð 153 ber sömu tölur og sömu smelli
      var nuM = new Date().getMonth() + 1;
      man = Array.prototype.slice.call(root.querySelectorAll('._ars-morow button._ars-mo[data-month]')).map(function (b) {
        var all = b.getAttribute('data-month') === 'all'; var n = heil(txt(b.querySelector('span'))); var m = parseInt(b.getAttribute('data-month'), 10);
        return { nafn: all ? 'Allir' : txt(b).replace(/\s*\d[\d.]*\s*$/, ''), n: all ? NaN : n, h: isFinite(n) ? n : 0, cls: (all ? 'is-all' : '') + (b.getAttribute('aria-pressed') === 'true' ? ' is-on' : '') + (m === nuM ? ' is-nu' : ''), el: b };
      });
      var maxN = Math.max(1, Math.max.apply(null, man.map(function (m) { return m.h; })));
      man.forEach(function (m) { m.h = m.h / maxN * 52; });
      var summa = man.reduce(function (t, m) { return t + (isFinite(m.n) ? m.n : 0); }, 0);
      man.forEach(function (m) { if (/is-all/.test(m.cls)) { m.n = summa; m.h = 52; } });
    }
    var ar = (txt(strip && strip.querySelector('.arsm-head b')).match(/\d{4}/) || [String(new Date().getFullYear())])[0];
    return { buidAf: buidAf, eftirAf: eftirAf, radir: radir, fjoldiAf: fjoldiAf, buidStadir: buidStadir, eftirStadir: eftirStadir, lokid: lokid, ivN: ivN, siad: isFinite(fjoldiAf) || isFinite(buidAf) || isFinite(eftirAf), total: total, eining: eining, buidM: buidM, eftirM: (isFinite(total) && isFinite(buidM)) ? total - buidM : NaN, raun: raun, stolpiN: stolpiN, stolpiKr: stolpiKr, fjoldi: fjoldi, buid: buid, eftir: eftir, medSkyrslu: medSkyrslu, komin: komin, anMan: anMan, framundan: framundan, ovist: ovist, anTaekja: anTaekja, medTaeki: medTaeki, man: man, ar: ar, curYear: ar };
  }

  // ── teikning ─────────────────────────────────────────────────────────────
  function html(d) {
    var pctBuid = (isFinite(d.buidM) && isFinite(d.total) && d.total > 0) ? Math.round(d.buidM / d.total * 100) : NaN;
    var pctBord = (isFinite(d.buid) && isFinite(d.fjoldi) && d.fjoldi > 0) ? Math.round(d.buid / d.fjoldi * 100) : NaN;
    var stadir = isFinite(d.medTaeki) ? d.medTaeki : d.fjoldi;
    var medal = (isFinite(d.total) && isFinite(stadir) && stadir > 0) ? (d.eining === 'm.kr' ? d.total * 1e6 / stadir : d.eining === 'þ.kr' ? d.total * 1e3 / stadir : d.total / stadir) : NaN;
    var nu = d.man.find(function (m) { return /is-nu/.test(m.cls); });
    var medMan = d.man.filter(function (m) { return !/is-skuld|is-all|is-tom/.test(m.cls); }).reduce(function (a, m) { return a + (isFinite(m.n) ? m.n : 0); }, 0);
    var anMan2 = (d.man.find(function (m) { return /is-tom/.test(m.cls); }) || {}).n;
    var gleymt = (d.man.find(function (m) { return /is-skuld/.test(m.cls); }) || {}).n;
    var maxH = d.man.reduce(function (a, m) { return Math.max(a, m.h); }, 0) || 1;
    var eftirMax = Math.max(1, isFinite(d.eftir) ? d.eftir : 1);
    var w = function (n, of) { return isFinite(n) && isFinite(of) && of > 0 ? Math.max(0, Math.min(100, n / of * 100)).toFixed(1) + '%' : '0%'; };
    return { grid: '' +
      '<div class="b414-grid">' +
        // Virði
        '<div class="b414-k gull"><div class="b414-i">' + HN +
          '<div class="b414-m"><span class="led" aria-hidden="true"></span>Virði ársþjónustu ' + esc(d.ar) + '<span class="vsk-merki" style="display:inline;margin-left:6px;font-size:10px;font-weight:600;letter-spacing:.02em;text-transform:none;color:#f3dfa6">m. vsk</span>' +
            (isFinite(stadir) ? '<span class="b414-p">' + isk(stadir) + ' staðir</span>' : '') +
            (isFinite(d.raun) ? '<span class="b414-p ghost raun" style="margin-left:auto"' + (d.stolpiN > 0 ? ' title="Þar af ' + isk(d.stolpiN) + ' rukkaðir af Stólpa (fyrri eiganda) fyrir yfirtökuna"' : '') + '>' + isk(d.raun) + ' raunreiknuð</span>' : '<span style="margin-left:auto"></span>') +
            '<button type="button" class="b414-refresh" data-b414="refresh" title="Endurreikna út frá reiknivélinni inni í fyrirtækjunum — keyrist aðeins þegar ýtt er á hana">↻</button>' +
          '</div>' +
          '<div style="display:flex;align-items:flex-end;gap:14px;min-width:0">' +
            '<div class="b414-t gull">' + esc(mkr(d.total)) + '<small>' + esc(d.eining) + '</small></div>' +
            '<span class="b414-l" style="padding-bottom:5px"><span><i class="gr" aria-hidden="true"></i>Búið <b>' + esc(mkr(d.buidM)) + ' ' + esc(d.eining) + '</b><small>' + isk(d.buidStadir) + ' staðir</small></span><span><i class="gu" aria-hidden="true"></i>Eftir <b>' + esc(mkr(d.eftirM)) + ' ' + esc(d.eining) + '</b><small>' + isk(d.eftirStadir) + ' staðir</small></span></span>' +
          '</div>' +
          '<div class="b414-s stor" role="img" aria-label="' + (isFinite(pctBuid) ? pctBuid + '% af virðinu búið' : '') + '"><span class="gr" style="width:' + w(d.buidM, d.total) + '"></span><span class="gu" style="width:' + w(d.eftirM, d.total) + '"></span></div>' +
          // 11.12.2026 (Agnar: „viljum sjá hvað allt er virði, og þá getum við áætlað söluna fyrir næsta ár"):
          // virðið ER heilt ár af þjónustu (raun þar sem hún er til, annars áætlun), svo það er sala næsta árs ef sama kemur inn.
          (isFinite(d.total) ? '<div class="b414-naesta" style="font-size:11.5px;opacity:.88;margin:4px 0 2px">≈ Sala ' + (parseInt(d.ar, 10) + 1) + ': <b>' + esc(mkr(d.total)) + ' ' + esc(d.eining) + '</b> ef sama kemur inn' +
            (d.stolpiN > 0 ? ' · þar af <b>' + isk(d.stolpiN) + '</b> staðir rukkaðir af Stólpa ' + esc(d.ar) + (isFinite(d.stolpiKr) ? ' (' + isk(d.stolpiKr) + ' kr)' : '') : '') + '</div>' : '') +
          '<div class="b414-f3">' +
            '<div class="b414-f"><span class="l">Meðalstaður</span><span class="v">' + isk(medal) + '<small>kr</small></span></div>' +
            '<div class="b414-f"><span class="l">' + esc(nu ? nu.nafn : 'Mánuðurinn') + '</span><span class="v">' + (nu && isFinite(nu.n) ? isk(nu.n) + ' staðir' : '—') + '</span></div>' +
            '<div class="b414-f"><span class="l">Áætlað · raun</span><span class="v">' + (isFinite(stadir) && isFinite(d.raun) ? isk(stadir - d.raun) + ' · ' + isk(d.raun) : '—') + '</span></div>' +
          '</div>' +
        '</div></div>' +
        // Búið
        '<div class="b414-k graent"><div class="b414-i">' + HN +
          '<div class="b414-m"><span class="led" aria-hidden="true"></span>Búið ' + esc(d.ar) + '</div>' +
          '<div class="b414-t">' + isk(d.buid) + '<small>staðir</small></div>' +
          '<div class="b414-s" role="img" aria-label="' + (isFinite(pctBord) ? pctBord + '% af borðinu' : '') + '"><span class="gr" style="width:' + w(d.buid, d.fjoldi) + '"></span></div>' +
          '<div class="b414-l"><span><b>' + (isFinite(pctBord) ? pctBord + '%' : '—') + '</b> af borðinu</span>' + (isFinite(d.lokid) && isFinite(d.ivN) ? '<span class="b414-iv" title="Búið = lokið (merkt Skoðað) + í vinnslu (úttekt hafin, drög eða tæki á verkstæði)"><b>' + isk(d.lokid) + '</b> lokið · <b>' + isk(d.ivN) + '</b> í vinnslu</span>' : '') + (isFinite(d.medSkyrslu) ? '<span><b>' + isk(d.medSkyrslu) + '</b> með ' + esc(d.ar) + '-skýrslu<small>skjalfesta</small></span>' : (isFinite(d.buidAf) ? '<span>af <b>' + isk(d.buidAf) + '</b> á borðinu</span>' : '')) + '</div>' +
        '</div></div>' +
        // Eftir
        '<div class="b414-k rautt"><div class="b414-i">' + HN +
          '<div class="b414-m"><span class="led" aria-hidden="true"></span>Eftir ' + esc(d.ar) + '</div>' +
          '<div class="b414-t">' + isk(d.eftir) + '<small>staðir</small></div>' +
          '<div class="b414-tikk">' +
            '<div class="r"><span>Komin á tíma</span><div class="bar"><span class="ra" style="width:' + w(d.komin, eftirMax) + '"></span></div><b>' + isk(d.komin) + '</b></div>' +
            (isFinite(d.anMan) ? '<div class="r"><span>Án mánaðar</span><div class="bar"><span class="st" style="width:' + w(d.anMan, eftirMax) + '"></span></div><b>' + isk(d.anMan) + '</b></div>' : '') +
            (isFinite(d.framundan) ? '<div class="r"><span>Framundan</span><div class="bar"><span class="gu" style="width:' + w(d.framundan, eftirMax) + '"></span></div><b>' + isk(d.framundan) + '</b></div>' : '') +
            (isFinite(d.eftirAf) ? '<div class="r"><span>Af borðinu</span><div class="bar"><span class="st" style="width:' + w(d.eftir, d.eftirAf) + '"></span></div><b>' + isk(d.eftirAf) + '</b></div>' : '') +
          '</div>' +
        '</div></div>' +
        // Fjöldi
        '<div class="b414-k stal"><div class="b414-i">' + HN +
          '<div class="b414-m"><span class="led" aria-hidden="true"></span>Fjöldi</div>' +
          '<div class="b414-t">' + isk(d.fjoldi) + '<small>' + (isFinite(d.radir) ? 'í töflunni' : 'á borðinu') + '</small></div>' +
          '<div class="b414-s" role="img" aria-label="' + isk(d.buid) + ' búið, ' + isk(d.eftir) + ' eftir, ' + isk(d.ovist) + ' óvíst"><span class="gr" style="width:' + w(d.buid, d.fjoldi) + '"></span><span class="gu" style="width:' + w(d.eftir, d.fjoldi) + '"></span><span class="st" style="width:' + w(d.ovist, d.fjoldi) + '"></span></div>' +
          '<div class="b414-l"><span><i class="gr" aria-hidden="true"></i><b>' + isk(d.buid) + '</b> búið</span><span><i class="gu" aria-hidden="true"></i><b>' + isk(d.eftir) + '</b> eftir</span>' + (isFinite(d.ovist) ? '<span><i class="st" aria-hidden="true"></i><b>' + isk(d.ovist) + '</b> óvíst</span>' : '') + (isFinite(d.fjoldiAf) ? '<span class="b414-p ghost" style="height:20px;font-size:10px">af ' + isk(d.fjoldiAf) + ' á borðinu</span>' : (isFinite(d.anTaekja) ? '<span class="b414-p ghost" style="height:20px;font-size:10px">' + isk(d.anTaekja) + ' án tækja</span>' : '')) + '</div>' +
        '</div></div>' +
      // sími (14.12.2026): takkinn sést aðeins þar (CSS í 563); opið/lokað er klasi á #view-arsskodun og vistast ekki
      '<button type="button" class="b414-allt" data-b414="allt"><span class="o">Sýna meira ▾</span><span class="l">Sýna minna ▴</span></button>' +
      '</div>', strim:
      // strimillinn (smellir kalla á .arsm-b takkana sem 394 á)
      '<div class="b414-strim' + (d.man.length ? '' : ' b414-strim--bid') + '">' +
        '<div class="hd"><span class="dl" aria-hidden="true"></span>Skoðunarmánuður · ' + esc(d.ar) +
          (!d.man.length ? '' : '<span class="r"><b>' + isk(medMan) + '</b> með mánuð' + (isFinite(anMan2) ? ' · <b>' + isk(anMan2) + '</b> án mánaðar' : '') + (isFinite(gleymt) ? ' · <b>' + isk(gleymt) + '</b> gleymt' : '') + (nu ? ' · ' + esc(nu.nafn) + ' <b>' + isk(nu.n) + '</b> í dag' : '') + '</span>') + '</div>' +
        '<div class="b414-man" role="group" aria-label="Skoðunarmánuður">' + d.man.map(function (m, i) {
          var cls = (/is-nu/.test(m.cls) ? ' nu' : '') + (/is-on/.test(m.cls) ? ' on' : '') + (/is-skuld/.test(m.cls) ? ' skuld' : '') + (/is-all/.test(m.cls) ? ' all' : '');
          var h = Math.max(6, Math.round(m.h / maxH * 52));
          return '<button type="button" class="' + cls.trim() + '" data-b414="man" data-i="' + i + '" aria-pressed="' + (/is-on/.test(m.cls) ? 'true' : 'false') + '" title="' + esc(m.nafn) + ' · ' + isk(m.n) + '"><i style="height:' + h + 'px"></i><em>' + esc(m.nafn) + '</em><u>' + isk(m.n) + '</u></button>';
        }).join('') + '</div>' +
      '</div>' };
  }

  var sidast = { grid: '', strim: '' };
  var maeltHaus = null, maelaAftur = true, ro = null;
  // 24.12.2026: opið/lokað á síma lifir endurhleðslu og fylgir milli tækja (Vidmot, þjónninn geymir). Lesið við fyrstu teikningu og
  // þegar Vidmot segir frá; skrifað aðeins við smell.
  var opidLesid = false;
  function stillaOpid() {
    var v = document.getElementById('view-arsskodun'); if (!v || !window.Vidmot) return;
    opidLesid = true;
    var o = Vidmot.lesaTaeki('ars.efriOpid', false) === true;
    if (v.classList.contains('b414-opid') !== o) v.classList.toggle('b414-opid', o);
  }
  document.addEventListener('vidmot-breytt', function (e) {
    var d = e.detail || {}, v = document.getElementById('view-arsskodun');
    if (String(d.lykill || '').indexOf('ars.efriOpid') === 0 && (d.heima || !v || !v.offsetParent)) stillaOpid();   // annað tæki: ekkert hopp á opinni síðu
  });
  function smellur(e) {
    var main = document.getElementById('ars-main');
    var b = e.target.closest('[data-b414]'); if (!b || !main) return;
    if (b.dataset.b414 === 'allt') { var v = document.getElementById('view-arsskodun'); if (v) { var o2 = v.classList.toggle('b414-opid'); if (window.Vidmot) Vidmot.setjaTaeki('ars.efriOpid', o2); } return; }
    if (b.dataset.b414 === 'refresh') { var o = document.getElementById('_ars-virdi-refresh'); if (o) o.click(); return; }
    if (b.dataset.b414 === 'man') { var m = (lesa(main) || { man: [] }).man[+b.dataset.i]; if (m && m.el) m.el.click(); }
  }
  // okkar hnútur stendur á undan `fyrir` — búinn til einu sinni, færður aðeins ef 153 teiknaði nýjan nágranna
  function hnutur(main, cls, fyrir) {
    var sel = '.' + cls.split(' ').join('.');
    var n = main.querySelector(sel);
    if (!n) { n = document.createElement('div'); n.className = cls; n.setAttribute('data-s409-skip', '1'); n.addEventListener('click', smellur); }
    if (n.nextElementSibling !== fyrir || n.parentNode !== fyrir.parentNode) fyrir.parentNode.insertBefore(n, fyrir);
    return n;
  }
  function tick() {
    var view = document.getElementById('view-arsskodun'); if (!view) return;
    var main = document.getElementById('ars-main'); if (!main) return;
    if (!scope()) { if (view.classList.contains('b414-scope')) view.classList.remove('b414-scope'); view.classList.remove('b414-on'); Array.prototype.slice.call(main.querySelectorAll('.b414-top')).forEach(function (n) { n.remove(); }); sidast = { grid: '', strim: '' }; return; }
    if (!view.classList.contains('b414-scope')) view.classList.add('b414-scope');
    if (!opidLesid) stillaOpid();
    var grid = main.querySelector('._ars-statgrid');
    if (!grid || !grid.querySelector('.bstal-hero') || !grid.querySelector('._kpi--rautt ._kpi-n')) { return; }   // 153 ekki búin — bíða næstu teikningar
    var d = lesa(main); if (!d || !isFinite(d.fjoldi)) return;
    var out = html(d);
    var top = hnutur(main, 'b414-top', grid);                                    // grindin: fyrir framan ._ars-statgrid
    var morow = main.querySelector('._ars-morow');
    var strim = morow ? hnutur(main, 'b414-top b414-top--strim', morow) : null;  // strimillinn: fyrir framan ._ars-morow (eftir síustikunni)
    if (out.grid !== sidast.grid) { top.innerHTML = out.grid; sidast.grid = out.grid; }
    if (strim && out.strim !== sidast.strim) { strim.innerHTML = out.strim; sidast.strim = out.strim; }
    if (!view.classList.contains('b414-on')) view.classList.add('b414-on');   // 26.09: aðeins ef vantar — annars skráir add breytingu, vaktin vaknar og tikkar ~13×/s
    // Bílstjóri í haus-röðina hægra megin (sama lína og Prenta lista) — mælt aðeins þegar hausinn hefur færst
    // 25.09.2026 (afköst): mælingin (getBoundingClientRect/offsetHeight) þvingaði layout í HVERJU tifi — tick keyrir
    // við hverja class/style-breytingu í sýninni (2,4 s af 18 s á Ársskoðun). Nú aðeins þegar ResizeObserver segir
    // að haus eða sýn hafi breytt stærð, eða hausinn er nýr hnútur.
    try {
      var haus = main.firstElementChild && main.firstElementChild.firstElementChild;
      if (haus && haus !== top && (haus !== maeltHaus || maelaAftur)) {
        maelaAftur = false;
        if (haus !== maeltHaus) { maeltHaus = haus; try { if (!ro && window.ResizeObserver) ro = new ResizeObserver(function () { maelaAftur = true; schedule(); }); if (ro) { ro.disconnect(); ro.observe(haus); ro.observe(view); var efl = document.getElementById('efl-ars'); if (efl) ro.observe(efl); /* 588: listinn fyrir ofan opnast og lokast */ } } catch (_) { maelaAftur = true; } }
        // brotin haus-röð (sími, 417): takkinn efst í hægri kantinum, ekki í miðju 200 px hárrar raðar
        var hausH = haus.offsetHeight;
        var y = Math.round(haus.getBoundingClientRect().top - view.getBoundingClientRect().top + (hausH > 96 ? 6 : (hausH - 36) / 2));
        if (y >= 0 && String(y) !== view.dataset.b414bil) { view.dataset.b414bil = String(y); view.style.setProperty('--b414-bil', y + 'px'); }
        var rx = Math.round(view.getBoundingClientRect().right - haus.getBoundingClientRect().right);   // hægri brún haus-raðarinnar (spjaldið 416 er mjórra en sýnin)
        if (rx >= 0 && String(rx) !== view.dataset.b414bilr) { view.dataset.b414bilr = String(rx); view.style.setProperty('--b414-bil-r', rx + 'px'); }
      }
    } catch (_) {}
  }
  function schedule() { if (schedule.inni) return; schedule.inni = true; try { tick(); } catch (e) { console.error('[414]', e); } finally { schedule.inni = false; } }
  document.addEventListener('ars:render', function () { maelaAftur = true; schedule(); });
  (function watch() {
    var v = document.getElementById('view-arsskodun');
    if (!v) { setTimeout(watch, 700); return; }
    new MutationObserver(function (ms) {
      if (document.hidden) return;
      var view = document.getElementById('view-arsskodun');
      if (!view || !view.classList.contains('active')) return;
      for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t && t.closest && t.closest('.b414-top')) continue; schedule(); return; }
    }).observe(v, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style'] });
    schedule();
  })();
  setInterval(function () {
    if (document.hidden) return;
    var view = document.getElementById('view-arsskodun');
    if (!view || !view.classList.contains('active')) return;
    schedule();
  }, 2000);
  window.addEventListener('resize', function () { maelaAftur = true; schedule(); });
})();
