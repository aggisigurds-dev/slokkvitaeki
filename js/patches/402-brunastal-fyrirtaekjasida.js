/* === 402 · Brunastál á fyrirtækjasíðunni (23.09.2026) ===
 *
 * Fyrirtækjasíðan (#company/<id>) í sömu þungu málmáferð og Afgreiðsla (389):
 * málmhausar með hnoðum, burstuð stálplata undir efninu, hvítar innfelldar
 * línur, silfur- og málmtakkar, Playfair-tölur. Hönnun samþykkt af Agnari
 * 23.09.2026 á Design-striga (útgáfa B + síða C).
 *
 * REGLAN: CSS EITT. Ekkert DOM er snert, engum takka bætt við eða fjarlægður,
 * engin hlustun á atburði — hver einasta tenging síðunnar (199, 224, 129, 286,
 * 359, 363, 367, 91, 370, 113, 296, 311, 265, 111, 00-legacy) stendur eins.
 * Aðeins útlitið breytist. Takkar sem eiga að hverfa í ⋯-valmynd koma síðar
 * sem sérstakur patch sem SMELLIR á upprunalegu hnappana, felur þá aldrei.
 *
 * Gildissvið: aðeins Brunastál (frosið þema), aðeins fyrirtækjaspjaldið
 * (#companies-main:has(.co-banner)), aðeins tölvuútlit — sími og app-hamur
 * (338/356) eru ósnert.
 *
 * Hvað er stílað (allt afkomendur #companies-main):
 *   .co-banner                → málmhaus fyrirtækisins (223 átti bláa hallann)
 *   ._samskipti-card (286)    → skel + málmhaus (._skx-head) + stálplata
 *   .ut-list (224)            → skel, .ut-bulk = málmhaus, raðir hvítar á plötu
 *   #_ctc-notes / #_ctc-section (129, inline-stílar → !important hér)
 *   ._dyg-section.sk-card:not(.b403) (199) → málmhaus .sk-h, ársbönd, þjónustuspjöld með
 *                                málmhaus (.sk-svc-hd), skjalalínur hvítar
 *   ._afsl-box (113/296/307)  → skel + málmhaus
 *   .info-grid, ._co-mail-box → hvít spjöld í sömu skel
 *
 * Sérhæfni: html[attr]:not(...) body:not(.appmode) #companies-main:has(.co-banner)
 * slær 199/224/223/129 út án !important nema þar sem 129 setur inline-stíl.
 */
(function () {
  if (window.__bfs402) return;
  window.__bfs402 = true;
  if (document.getElementById('bfs-402')) return;

  // Sömu síma-merki og 356 útilokar með: html[data-viewmode="mobile"], html.slokk-phone-dev, body.appmode.
  // HT-3.10 (03.10.2026, afköst): var '#companies-main:has(.co-banner)'. :has() gerði #companies-main að akkeri sem hver
  // DOM-breyting inni í prófílnum ógilti, og þá var stíll ALLS prófílsins endurreiknaður í hvert sinn. 440-kyrrd setur
  // klasann co-opid á #companies-main um leið og .co-banner er þar (sama skilyrði, sama sértækni 1,1,0).
  var S = 'html[data-thm-preset="brunastal"]:not([data-viewmode="mobile"]):not(.slokk-phone-dev) body:not(.appmode) #companies-main.co-opid ';
  // Sími / app (Agnar 23.09 19:47 „þetta er svolítið út um allt í símanum. Óuppfært“): SAMA málning, en 338/356 halda
  // uppröðun símans (dálkar undir hver öðrum, flísa-takkar). 403/404/405 keyra ekki í símaham — hér er CSS eitt.
  var S2 = 'html[data-thm-preset="brunastal"]:is([data-viewmode="mobile"],.slokk-phone-dev,.likami-app:not(kyrrd-x)) body #companies-main.co-opid ';
  var F = ':not(#_p402a):not(#_p402b):not(#_p402c):not(#_p402d):not(#_p402e)';
  function p(sel, css) { return sel.split(',').map(function (x) { return S2 + x.trim() + F; }).join(',') + '{' + css + '}'; }
  var MONO = '"JetBrains Mono",ui-monospace,monospace';
  var SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  var DISPLAY = '"Playfair Display",Georgia,serif';
  var METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  var METAL_BTN = 'linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)';
  var TABLE_HEAD = 'linear-gradient(180deg,#2b2f37,#15171c)';
  var SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  var PLATE = '#e2e6ec';
  var PLATE_IMG = 'linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)';
  var INNER_PLATE = '#eef1f6';
  var INNER_IMG = 'linear-gradient(180deg,rgba(255,255,255,.9),rgba(20,30,60,.05))';
  var SAEKJA = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
  var BSTAL = 'linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%)';
  var GULL = 'linear-gradient(145deg,#171001 0%,#3d2b05 20%,#8a6410 43%,#d3ab4e 53%,#5a3f07 74%,#171001 100%)';
  var RIVET = 'radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)';

  var SHELL = 'background:#fff;border:1px solid #000;border-radius:14px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3)';
  var HEAD = 'position:relative;background:' + METAL + ';color:#fff;border-bottom:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)';
  var RIVETS_BEFORE = 'content:"";position:absolute;width:6px;height:6px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7);left:7px;top:50%;margin-top:-3px;pointer-events:none';
  var RIVETS_AFTER = 'content:"";position:absolute;width:6px;height:6px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7);right:7px;top:50%;margin-top:-3px;pointer-events:none';
  var LINE = 'background:#fff;border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14)';
  var SILVER_BTN = 'background:' + SILVER + ';border:1px solid rgba(20,24,34,.14);color:#1f2530;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);text-shadow:none';
  var METAL_BTN_CSS = 'background:' + METAL_BTN + ';border:1px solid #000;color:#eef1f4;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.45)';
  var GREEN_BTN = 'background:' + SAEKJA + ';border:1px solid rgba(52,168,98,.55);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(22,140,72,.65),0 2px 5px rgba(0,0,0,.3);text-shadow:0 1px 1px rgba(0,0,0,.55)';
  var RED_BTN = 'background:' + BSTAL + ';border:1px solid rgba(190,32,28,.55);color:#fff;box-shadow:0 0 16px -4px rgba(160,16,16,.55),inset 0 1px 0 rgba(255,255,255,.16);text-shadow:0 1px 1px rgba(0,0,0,.55)';
  var PLATE_CHIP = 'display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:' + SILVER + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12);color:#11141c;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;text-shadow:none';
  var MERKI = 'font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#3a4250';

  function k(sel, css) { return sel.split(',').map(function (s) { return S + '._dyg-section:not(.b403) ' + s.trim(); }).join(',') + '{' + css + '}'; }
  function u(sel, css) { return sel.split(',').map(function (s) { s = s.trim(); return S + (/^.ut-/.test(s) ? '.ut-list:not(.b404) ' + s : s); }).join(',') + '{' + css + '}'; }
  function r(sel, css) { return sel.split(',').map(function (s) { return S + s.trim(); }).join(',') + '{' + css + '}'; }

  function imp(css) { return css.split(';').map(function (d) { return d.trim() ? d + '!important' : ''; }).filter(Boolean).join(';'); }
  var css = [
    /* ── grunnur ── */
    r('.co-banner,._samskipti-card,.ut-list,._afsl-box,._dyg-section:not(.b403),._ufs-section,.info-grid .ic,._co-mail-box', 'font-family:' + SANS),

    /* ── fyrirtækjahausinn (223 átti bláa hallann; jafn-sérhæfð regla síðar í röð vinnur, þessi er sérhæfðari) ── */
    r('.co-banner', 'background:' + METAL + ';border:1px solid #000;border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 30px 60px -20px rgba(0,0,0,.7),0 2px 6px rgba(0,0,0,.3);padding:18px 22px 16px'),
    r('.co-banner::before', 'content:"";position:absolute;left:8px;top:8px;right:auto;width:7px;height:7px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7)'),
    r('.co-banner::after', 'content:"";position:absolute;right:8px;top:8px;width:7px;height:7px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7);pointer-events:none'),
    r('.co-banner-mono', 'width:56px;height:56px;border-radius:10px;background:' + BSTAL + ';border:1px solid rgba(190,32,28,.55);box-shadow:0 0 16px -4px rgba(160,16,16,.55),inset 0 1px 0 rgba(255,255,255,.16);font-family:' + DISPLAY + ';font-size:24px;font-weight:800;text-shadow:0 1px 1px rgba(0,0,0,.55)'),
    r('.co-banner-name', 'font-family:' + DISPLAY + ';font-size:30px;font-weight:800;letter-spacing:-.01em;line-height:1.05;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)'),
    r('.co-banner-kt', 'font-family:' + MONO + ';font-size:12.5px;color:#d5dbe6;margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap'),
    r('.co-banner-kt a', PLATE_CHIP + ';text-decoration:none;color:#11141c!important;background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.12)!important;padding:0 8px!important;font-size:10.5px!important'),
    r('.co-banner-facts', 'font-family:' + SANS + ';font-size:12.5px;color:#d5dbe6;margin-top:8px'),
    r('.co-banner-facts a', 'color:#fff'),
    r('.co-banner-facts a[href*="tel"],.co-banner-facts span:nth-child(2)', 'font-family:' + MONO),
    r('.co-banner-skra', 'color:#aeb6c4;font-size:12px'),
    r('.co-banner-skyrsla', 'color:#d5dbe6'),
    r('.co-banner-skyrsla > span', PLATE_CHIP + ';color:#0b6b3a!important;background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.12)!important'),
    r('.co-banner-badge', 'background:' + SILVER + ';border:1px solid rgba(20,24,34,.12);color:#11141c;font-family:' + MONO + ';font-size:11px;font-weight:700;border-radius:3px;text-transform:uppercase;letter-spacing:.06em;box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 2px rgba(0,0,0,.12)'),
    r('.co-banner-note', 'background:#eef1f6!important;color:#141822!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:8px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;font-family:' + SANS + '!important'),
    /* 363: upplýsingareitirnir inni í hausnum */
    r('.co-bupp ._bupp-lina', 'background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);border-radius:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.06)'),
    r('.co-bupp ._bupp-merki', 'font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#aeb6c4'),
    r('.co-bupp .co-bupp-reitur', 'background:rgba(0,0,0,.35)!important;color:#fff!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:5px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.45)!important;font-family:' + SANS + '!important'),
    r('.co-bupp ._bupp-vixl', SILVER_BTN + ';border-radius:7px;font-size:12px;font-weight:600;padding:5px 10px;font-family:' + SANS),
    /* 367: loftmyndin */
    r('.co-mynd-flis', 'border:1px solid rgba(255,255,255,.14);border-radius:8px;box-shadow:inset 0 2px 5px rgba(0,0,0,.35)'),
    r('.co-mynd-hlekkir a,.co-mynd-upp', PLATE_CHIP + ';text-decoration:none'),


    /* ── fyrirtækjaspjaldið sem málmhaus + stálplata (hönnun C): grid án DOM-breytinga ── */
    r('.co-banner', 'display:grid;grid-template-columns:minmax(0,1fr) 420px;grid-template-areas:"id id" "bupp mynd" "note mynd";gap:12px;padding:0 0 12px;background:' + PLATE + ';background-image:' + PLATE_IMG + ';align-items:start;overflow:visible'),
    r('.co-banner::before', 'content:none'),
    r('.co-banner-id', 'grid-area:id;position:relative;background:' + METAL + ';padding:18px 22px 16px;border-bottom:1px solid #000;border-radius:13px 13px 0 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.1);align-items:center;gap:14px;margin:0'),
    r('.co-banner-id::before,.co-banner-id::after', 'content:"";position:absolute;top:8px;width:7px;height:7px;border-radius:50%;background:' + RIVET + ';box-shadow:0 1px 1px rgba(0,0,0,.7);pointer-events:none'),
    r('.co-banner-id::before', 'left:8px'), r('.co-banner-id::after', 'right:8px'),
    r('.co-banner::after', 'content:none'),
    r('.co-mynd', 'grid-area:mynd;margin:0 12px 0 0;min-width:0'),
    r('.co-bupp', 'grid-area:bupp;margin:0 0 0 12px;color:#1f2530'),
    r('.co-banner-right', 'grid-area:note;margin:0 0 0 12px;align-items:flex-start'),
    r('.co-banner-right .co-banner-note', 'width:100%;min-height:64px'),
    r('.co-bupp ._bupp-lina', LINE + ';border:0;color:#1f2530'),
    r('.co-bupp ._bupp-lina span,.co-bupp ._bupp-afsl', 'color:#1f2530'),
    r('.co-bupp ._bupp-merki', 'color:#525b6b'),
    r('.co-bupp .co-bupp-reitur', 'background:#eef1f6!important;color:#141822!important;border:1px solid rgba(20,24,34,.14)!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important'),
    r('.co-mynd-flis', 'border:1px solid rgba(20,24,34,.14);background:#8f98a8;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)'),
    r('.co-mynd-flis.med', 'border-color:rgba(20,24,34,.14)'),


    r('.co-bupp ._bupp-merki', 'color:#525b6b!important;font-family:' + MONO + '!important;font-size:10.5px!important;font-weight:700!important;letter-spacing:.08em!important;text-transform:uppercase!important'),
    r('.co-bupp ._bupp-eining,.co-bupp ._bupp-afsl,.co-bupp ._bupp-lina > span', 'color:#1f2530!important'),
    r('.co-bupp ._bupp-flis', 'background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.14)!important;color:#3a4250!important;border-radius:7px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)!important;font-family:' + SANS + '!important;font-size:11.5px!important;font-weight:600!important;padding:0 8px!important;height:26px!important;text-shadow:none!important'),
    r('.co-bupp ._bupp-flis._on,.co-bupp ._bupp-flis.valin,.co-bupp ._bupp-flis[aria-pressed="true"]', 'background:' + METAL_BTN + '!important;border-color:#000!important;color:#fff!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)!important'),
    r('.co-bupp ._bupp-tala', 'width:44px!important;text-align:right!important;font-family:' + MONO + '!important'),


    /* ── tækjalistinn fær meira pláss en útreikningurinn (Agnar 23.09): 60/40 í stað fastra 780px hægra megin (224) ── */
    // 02.10.2026 (Agnar: „put the tæki skýrslan the left part the same wide as the skýrslan in brunakerfi, so the
    // hlutföllin will stay the same switching between slökkvitæki and brunakerfi"): 50/50 og 12px bil — NÁKVÆMLEGA eins
    // og brunakerfis-gridið (274 ._bkc-grid.b274 1fr 1fr + 12px hér neðar), og sami brotpunktur (1100px) í einn dálk.
    r('.uttekt-cols', 'display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:start'),
    r('.uttekt-col-l,.uttekt-col-r', 'flex:none;width:auto;max-width:none;min-width:0'),
    r('.uttekt-col-r #_ctc-section table', 'min-width:0!important;width:100%'),
    r('.uttekt-col-r #_ctc-section table th,.uttekt-col-r #_ctc-section table td', 'padding:6px 6px!important'),
    r('.uttekt-col-r #_ctc-section table td:last-child,.uttekt-col-r #_ctc-section table th:last-child', 'white-space:nowrap'),
    r('.uttekt-col-r #_ctc-section table td .inn,.uttekt-col-r #_ctc-section table td input', 'width:64px!important;max-width:64px'),
    '@media(max-width:1100px){' + S + '.uttekt-cols{grid-template-columns:minmax(0,1fr)}}',


    /* ── 23.09 kvöld (skjámynd Agnars, Fríða gull): upplýsingareitirnir teygðust yfir allan vinstri dálkinn sem tómar
       rendur og athugasemdin sat skökk. Nú: haus | athugasemd + loftmynd | reitirnir í 4 dálkum eins og hönnun C. ── */
    r('.co-banner', 'grid-template-areas:"id id" "note mynd" "bupp bupp";grid-template-columns:minmax(0,1fr) 420px'),
    r('.co-banner-right', 'grid-area:note;margin:0 0 0 12px;display:flex;flex-direction:column;align-items:stretch;gap:8px;min-width:0'),
    r('.co-banner-right .co-banner-badge', 'align-self:flex-start'),
    r('.co-banner-right .co-banner-note', 'width:100%!important;min-height:140px!important;box-sizing:border-box;flex:1'),
    r('.co-mynd', 'grid-area:mynd;margin:0 12px 0 0;min-width:0'),
    r('.co-bupp', 'grid-area:bupp;margin:0 12px;display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;align-items:stretch'),
    r('.co-bupp ._bupp-lina', 'min-height:44px;padding:6px 8px 6px 10px;display:flex!important;align-items:center;gap:8px;margin:0!important;box-sizing:border-box;min-width:0'),
    r('.co-bupp ._bupp-merki', 'width:auto!important;min-width:0!important;flex:none;margin:0!important;text-align:left!important'),
    r('.co-bupp ._bupp-innri', 'flex:1 1 auto;display:flex!important;flex-wrap:wrap;gap:4px;justify-content:flex-end;min-width:0'),
    r('.co-bupp ._bupp-innri .co-bupp-reitur._simi,.co-bupp ._bupp-innri input:not(._bupp-tala)', 'flex:1 1 60px;min-width:0;width:auto!important;height:26px!important;padding:0 8px!important;font-size:12px!important'),
    r('.co-bupp ._bupp-vixl', 'grid-column:1/-1;justify-self:start'),
    r('.co-bupp > *:not(._bupp-lina):not(._bupp-vixl)', 'grid-column:1/-1'),
    /* fyrirtæki án tækja: enginn tómur vinstri dálkur — útreikningurinn fær alla breiddina */
    r('.uttekt-cols:not(:has(.ut-row))', 'grid-template-columns:minmax(0,1fr)'),
    r('.uttekt-col-l .empty-state', 'background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 12px 30px -16px rgba(0,0,0,.55);padding:14px 16px;font-family:' + SANS + ';color:#525b6b;font-size:13px'),


    /* ── staðreyndalínurnar (405 færir þær í .b405-facts) sem hvítar línur vinstra megin við loftmyndina ── */
    r('.co-banner', 'grid-template-areas:"id id" "facts mynd" "note mynd" "bupp bupp"'),
    r('.b405-facts', 'grid-area:facts;margin:0 0 0 12px;display:flex;flex-direction:column;gap:6px;min-width:0'),
    r('.b405-facts .co-banner-facts', 'display:flex;flex-direction:column;gap:6px;margin:0;font-size:12.5px;color:#3a4250'),
    r('.b405-facts .co-banner-facts > span,.b405-facts .co-banner-skra,.b405-facts .co-banner-skyrsla', LINE + ';display:flex;align-items:center;gap:8px;min-height:38px;padding:0 10px;font-size:12.5px;color:#1f2530;margin:0'),
    r('.b405-facts .co-banner-facts > span::before,.b405-facts .co-banner-skra::before,.b405-facts .co-banner-skyrsla::before', 'content:"";width:92px;flex:none;font-family:' + SANS + ';font-size:12px;font-weight:500;color:#2b313c'),
    r('.b405-facts .co-banner-facts > span:has(a[data-adr-maps])::before', 'content:"Staður"'),
    r('.b405-facts .co-banner-facts > span:has(a[href^="tel"])::before', 'content:"Sími"'),
    r('.b405-facts .co-banner-facts > span:has(a[href^="mailto"])::before', 'content:"Netfang"'),
    r('.b405-facts .co-banner-skra::before', 'content:"Fyrirtækjaskrá"'),
    r('.b405-facts .co-banner-skyrsla::before', 'content:"Skýrsla"'),
    r('.b405-facts .co-banner-skra::after', 'content:"sjálfsótt";margin-left:auto;height:18px;padding:0 6px;border-radius:5px;background:#eceff4;color:#1f2530;font-family:' + MONO + ';font-size:10.5px;font-weight:700;display:inline-flex;align-items:center;flex:none'),
    r('.b405-facts .co-banner-facts a', 'color:#1f2530;text-decoration:none'),
    r('.b405-facts .co-banner-facts a[href^="tel"]', 'font-family:' + MONO),
    r('.b405-facts .co-banner-facts b', 'color:#1f2530;font-weight:600'),
    r('.b405-facts .co-banner-skra', 'color:#3a4250;font-size:12.5px'),
    r('.b405-facts .co-banner-skyrsla', 'color:#3a4250'),
    r('.b405-facts .co-banner-skyrsla > span', 'margin-left:auto'),
    r('.co-banner-right .co-banner-note', 'min-height:72px!important'),


    /* ── Playwright-yfirferð 23.09 19:06 (1920 px): stöðuplata hjá Til baka, staðreyndalínur fullbreiðar og dökkar, athugasemd fullbreið ── */
    r('.b405-plata', 'margin-right:auto'),
    r('.b405-facts > *', 'align-self:stretch;width:100%!important;max-width:none!important;box-sizing:border-box;display:flex!important'),
    r('.b405-facts .co-banner-skra,.b405-facts .co-banner-skyrsla,.b405-facts .co-banner-facts', 'color:#1f2530!important;font-size:12.5px!important;opacity:1!important'),
    r('.b405-facts .co-banner-skyrsla', 'flex-wrap:wrap'),
    r('.co-banner-right', 'width:100%;max-width:none'),
    r('.co-banner-right .co-banner-note', 'max-width:none!important'),
    'html[data-thm-preset="brunastal"] #companies-main .uttekt-col-l:has(.ut-list.b404) > :not(.ut-list){display:none!important}',


    /* ── sirka eins og hönnun C (Agnar 23.09 19:12): samantekt hægra megin í haus, Google Maps á Staður-línu, takkar undir loftmynd ── */
    r('.co-banner', 'grid-template-areas:"id id" "facts mynd" "note mynd" "note knappar" "bupp bupp";grid-template-rows:auto auto auto auto auto'),
    r('.co-banner-id', 'align-items:center'),
    r('.b405-sky', 'margin-left:auto;align-self:center;display:flex;flex-direction:column;align-items:flex-end;gap:8px;font-family:' + MONO + ';font-size:11.5px;color:#d5dbe6!important;text-align:right;max-width:46%'),
    r('.b405-sky > span', PLATE_CHIP + ';color:#0b6b3a!important;background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.12)!important'),
    r('.b405-facts .co-banner-facts > span:has(a[data-adr-maps]) a', 'flex:1;display:flex;align-items:center;gap:8px;min-width:0'),
    r('.b405-facts .co-banner-facts > span:has(a[data-adr-maps]) a::after', 'content:"Google Maps";margin-left:auto;color:#b42318;text-decoration:underline;font-weight:500;font-size:12px;font-family:' + SANS),
    r('.b405-knappar', 'grid-area:knappar;margin:0 12px 0 0;display:flex;gap:8px'),
    r('.b405-knappur', 'flex:1;justify-content:center;height:40px!important;border-radius:9px!important;background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.16)!important;color:#1f2530!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)!important;text-shadow:none!important;font-family:' + SANS + '!important;font-size:13px!important;font-weight:600!important;display:inline-flex!important;align-items:center;gap:8px;padding:0 14px!important'),


    /* ── Agnar 23.09 19:19: stærra myndasvæði — hægri dálkur 560px, flísin fyllir hæð staðreynda + athugasemdar ── */
    r('.co-banner', 'grid-template-columns:minmax(0,1fr) 560px'),
    r('.co-mynd', 'align-self:stretch;display:flex;flex-direction:column;min-height:0;width:auto!important;max-width:none!important;flex-basis:auto!important'),
    r('.co-mynd .co-mynd-flis', 'width:100%!important;max-width:none!important'),
    r('.co-mynd .co-mynd-flis', 'flex:1 1 auto;min-height:260px!important;height:auto!important'),
    r('.co-mynd .co-mynd-vefja img', 'width:100%!important;height:100%!important;object-fit:contain;background:#3a3a41'), /* fit to box (Agnar) */
    r('.co-mynd .co-mynd-flis', 'background:#3a3a41!important'),
    r('.co-banner-right .co-banner-note', 'min-height:96px!important'),

    /* ── skeljar ── */
    r('._samskipti-card,.ut-list:not(.b404),._afsl-box,._dyg-section.sk-card:not(.b403),._ufs-section.sk-card,._co-mail-box', SHELL + ';padding:0'),
    r('#_ctc-notes', SHELL.replace('border-radius:14px', 'border-radius:14px 14px 0 0') + '!important;border-bottom:0!important;background:' + PLATE + '!important;background-image:' + PLATE_IMG + '!important;margin:0!important;padding:14px 12px 10px!important;box-shadow:none!important'),
    r('#_ctc-section', SHELL.replace('border-radius:14px', 'border-radius:0 0 14px 14px') + '!important;border-top:1px dashed rgba(20,24,34,.24)!important;background:' + PLATE + '!important;background-image:' + PLATE_IMG + '!important;padding:12px 12px 16px!important'),
    r('.uttekt-col-r', 'filter:drop-shadow(0 30px 40px rgba(0,0,0,.28))'),

    /* ── málmhausar ── */
    r('.sk-h,._skx-head,._afsl-head,.ut-bulk,.ut-bulk.show', HEAD + ';padding:12px 20px;gap:10px;align-items:center;margin:0;border-radius:0'),
    r('.sk-h::before,._skx-head::before,._afsl-head::before,.ut-bulk::before', RIVETS_BEFORE),
    r('.sk-h::after,._skx-head::after,._afsl-head::after,.ut-bulk::after', RIVETS_AFTER),
    r('.sk-h h3,._skx-title,._afsl-title', 'font-family:' + MONO + ';font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#eef1f4;text-shadow:0 1px 1px rgba(0,0,0,.5)'),
    r('._afsl-head > span:nth-child(2)', 'font-family:' + MONO + ';font-size:11.5px;color:#d5dbe6'),
    r('._afsl-step', PLATE_CHIP),
    r('._afsl-arrow', 'color:#8e97a6'),

    /* ── stálplötur undir efni ── */
    r('._samskipti-card,._afsl-box,.ut-list:not(.b404),._dyg-section.sk-card:not(.b403),._ufs-section.sk-card', 'background:' + PLATE + ';background-image:' + PLATE_IMG),
    r('._samskipti-card > *:not(._skx-head)', 'margin-left:12px;margin-right:12px'),
    r('._samskipti-card > ._skx-tiles', 'margin-top:12px'),
    r('._samskipti-card > *:last-child', 'margin-bottom:14px'),

    /* ── hvítar línur og flísar ── */
    r('._skx-tile,._ssk-mail._skx-nyjast,._ssk-note,._skx-beidni,._ssk-mail._skx-rod,.info-grid .ic', LINE + ';border:0'),
    r('._skx-tile b', MERKI + ';font-size:10.5px;color:#525b6b;letter-spacing:.12em'),
    r('._skx-tile > span', 'font-family:' + SANS + ';font-size:15px;font-weight:600;color:#11141c'),
    r('._skx-tile > small', 'color:#5b6472'),
    r('._skx-lbl', MERKI),
    r('._skx-chip', PLATE_CHIP),
    r('._skx-meta', 'font-family:' + MONO + ';font-size:11.5px;color:#5b6472'),
    r('._skx-subj', 'font-weight:600;color:#11141c'),
    r('._ssk-note-head', 'font-weight:500;color:#1f2530'),
    r('._smx-strip', 'padding:8px 0 0'),
    // B33 (Agnar 30.09: „hressa aðeins upp á Samskiptaboxin … ljósar rendur einhvers staðar til að brjóta upp")
    r('._samskipti-card > ._skx-tiles', 'background:' + INNER_PLATE + ';background-image:' + INNER_IMG + ';border-radius:8px;padding:8px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12)'),
    r('._samskipti-card > ._smx-strip', 'background:rgba(255,255,255,.55)!important;border-radius:6px;padding:6px 10px!important;box-shadow:inset 0 0 0 1px rgba(20,24,34,.08);margin-top:8px'),
    r('._samskipti-card ._ssk-mail._skx-nyjast', 'border-left:4px solid #4f74dc!important;background-image:linear-gradient(90deg,rgba(79,116,220,.06),transparent 220px)!important'),
    r('._samskipti-card ._ssk-mail._skx-rod:nth-child(even)', 'background:#f6f8fb!important'),
    r('._samskipti-card > ._ssk-note', 'background:#fffbea!important;border-left:4px solid #e0a93e!important'),
    r('.info-grid .ic-lbl', MERKI + ';font-size:10.5px;color:#525b6b;letter-spacing:.12em'),
    r('.info-grid .ic-val', 'font-size:14px;font-weight:600;color:#11141c'),

    /* ── takkar á hausum og plötum ── */
    r('._skx-btn,._smx-imp,._smx-mute,._ssk-toggle,._cmb-hist,.sk-mailpref', SILVER_BTN + ';border-radius:9px;font-family:' + SANS + ';font-size:13px;font-weight:600;padding:0 12px;height:36px;display:inline-flex;align-items:center;gap:6px'),
    r('._skx-svara', GREEN_BTN + ';border-radius:9px;font-weight:700'),
    r('.sk-add-btn', RED_BTN + ';border-radius:10px;font-family:' + SANS + ';font-size:13px;font-weight:700;padding:0 14px;height:36px'),

    /* ── tækjalistinn (224) ── */
    u('.uttekt-col-l > div:first-child span', 'font-family:' + DISPLAY + ';font-size:22px;font-weight:800;color:#11141c'),
    u('.ut-bulk', 'padding:10px 20px'),
    u('.ut-bulk-cnt', 'font-family:' + MONO + ';font-size:12px;font-weight:700;color:#fff'),
    u('.ut-selall,.ut-bulk-act,.ut-bulk-size,.ut-bulk-dateset,.ut-bulk-lastset,.ut-bulk-qr', SILVER_BTN + ';border-radius:7px;font-size:12px;font-weight:600;padding:0 10px;height:32px;display:inline-flex;align-items:center;font-family:' + SANS),
    u('.ut-bulk-del', SILVER_BTN + ';color:#b42318;border-radius:7px;font-size:12px;font-weight:600;padding:0 10px;height:32px;font-family:' + SANS),
    u('.ut-bulk-date,.ut-bulk-lastdate', 'background:#eef1f6!important;color:#141822!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:6px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;font-family:' + MONO + '!important;font-size:12px!important;height:30px;padding:0 8px'),
    u('.ut-bulk-clear', 'color:#d5dbe6'),
    u('.ut-bulk ._pm_quick_inspect_month', 'background:#eef1f6!important;color:#141822!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:6px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;font-family:' + MONO + '!important'),
    u('.ut-bulk ._pm_quick_inspect', METAL_BTN_CSS + '!important;border-radius:9px!important;font-weight:600!important;height:36px'),
    // Dálkahausinn „Frá síðustu skýrslur / Þessi skoðun" fylgdi föstum dálkabreiddum (190/252px) sem kremja
    // tækjaheitið í 2px þegar hægri dálkurinn (780px, 224) tekur sitt. Hér gefa dálkarnir eftir og hausinn fer,
    // svo heitið fái plássið (hönnun C, 23.09) — engin regla 224 er snert, aðeins yfirskrifuð.
    u('.ut-head', 'display:none'),
    u('.ut-main', 'min-width:140px'),
    u('.ut-t', 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis'),
    u('.ut-lastcol', 'width:auto;margin-right:8px'),
    u('.ut-far', 'width:auto;margin-left:6px'),
    u('.ut-grp-h', 'background:transparent;border-top:0;padding:8px 12px 6px 14px;font-family:' + SANS),
    u('.ut-grp-h::before', 'content:"";width:4px;height:20px;border-radius:2px;background:#8a93a3;flex:none;margin-right:2px'),
    u('.ut-grp-h:has(.ut-ico.duft)::before', 'background:#2563eb'),
    u('.ut-grp-h:has(.ut-ico.lettv)::before', 'background:#38bdf8'),
    u('.ut-grp-h:has(.ut-ico.co2)::before', 'background:#dc2626'),
    u('.ut-grp-h:has(.ut-ico.slanga)::before', 'background:#14b8a6'),
    u('.ut-grp-h .ut-ico', 'display:none'),
    u('.ut-grp-nm', 'font-size:13px;font-weight:600;color:#1f2530'),
    u('.ut-grp-cnt', 'font-family:' + MONO + ';font-size:11px;font-weight:700;color:#5b6472'),
    u('.ut-grp-body', 'padding:0 10px 8px;display:flex;flex-direction:column;gap:6px'),
    u('.ut-row', LINE + ';border-top:0;padding:6px 8px 6px 0;min-height:44px;overflow:hidden;gap:10px'),
    u('.ut-row::before', 'content:"";width:4px;align-self:stretch;flex:none;background:#8a93a3;border-radius:6px 0 0 6px;margin:-6px 6px -6px 0'),
    u('.ut-row:has(.ut-ico.duft)::before', 'background:#2563eb'),
    u('.ut-row:has(.ut-ico.lettv)::before', 'background:#38bdf8'),
    u('.ut-row:has(.ut-ico.co2)::before', 'background:#dc2626'),
    u('.ut-row:has(.ut-ico.slanga)::before', 'background:#14b8a6'),
    u('.ut-row .ut-ico', 'display:none'),
    u('.ut-row.sel', 'background:#fff8f7;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),inset 0 0 0 1px rgba(201,42,42,.45),0 2px 4px rgba(10,14,22,.14)'),
    u('.ut-chk', 'width:18px;height:18px;border-radius:4px;accent-color:#0a4a26'),
    u('.ut-t', 'font-size:13px;font-weight:600;color:#11141c'),
    u('.ut-sub', 'font-family:' + MONO + ';font-size:11.5px;color:#5b6472'),
    u('.ut-last', 'height:22px;padding:0 7px;border-radius:5px;' + SILVER_BTN + ';font-family:' + SANS + ';font-size:11px;font-weight:600;color:#3a4250;display:inline-flex;align-items:center'),
    u('.ut-last.h', 'color:#845400'),
    u('.ut-last.old', 'color:#b42318'),
    u('.ut-last.none', 'background:transparent;border-style:dashed;color:#6b7483'),
    u('.ut-now', 'border-left:0;margin-left:8px;padding-left:0;width:auto;justify-content:flex-end'),
    u('.ut-check', 'width:32px;height:32px;border-radius:7px;border:1px solid rgba(20,24,34,.14);background:' + SILVER + ';color:#3a4250;font-size:15px;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1)'),
    u('.ut-check.on', 'background:linear-gradient(180deg,#1f9d57,#0a4a26);border-color:#0a4a26;color:#fff'),
    u('.ut-svcseg', 'background:' + SILVER + ';border:1px solid rgba(20,24,34,.14);border-radius:7px;padding:0;gap:0;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.1);height:30px'),
    u('.ut-svc', 'font-size:12px;font-weight:600;color:#3a4250;padding:0 10px;border-radius:0;height:30px;font-family:' + SANS),
    u('.ut-svc + .ut-svc', 'border-left:1px solid rgba(20,24,34,.12)'),
    u('.ut-svc.on', 'background:' + METAL_BTN + '!important;color:#fff!important;border:0!important;border-left:1px solid #000!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);text-shadow:0 1px 1px rgba(0,0,0,.4);border-radius:0'),
    u('.ut-svc.on:first-child', 'border-left:0!important'),
    u('.ut-onytt,.ut-act', SILVER_BTN + ';border-radius:7px;width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;font-size:13px'),
    u('.ut-onytt.on', 'color:#b42318;box-shadow:inset 0 0 0 1px rgba(201,42,42,.45)'),
    u('.ut-listlock', GREEN_BTN + ';border-radius:10px;font-family:' + SANS + ';font-size:14px;font-weight:700;margin:6px 10px 12px;width:calc(100% - 20px);padding:12px'),
    u('.ut-listlock.on', METAL_BTN_CSS + ';color:#7fe0a8'),

    /* ── skýrsluvinnan (129) ── */
    r('#_ctc-notes > div:first-child > div,#_ctc-notes > div:nth-of-type(2)', MERKI + '!important;font-size:10.5px!important;letter-spacing:.12em!important;color:#3a4250!important'),
    r('#_ctc-notes > div:nth-of-type(2) span', 'font-family:' + SANS + '!important;font-weight:400!important;letter-spacing:0!important;text-transform:none!important;color:#6b7483!important'),
    r('#_ctc-notes textarea,#_ctc-section input,#_ctc-section textarea', 'background:#eef1f6!important;color:#141822!important;border:1px solid rgba(20,24,34,.14)!important;border-radius:8px!important;box-shadow:inset 0 2px 5px rgba(0,0,0,.18)!important;font-family:' + SANS + '!important'),
    r('#_va-opna', SILVER_BTN + ';border-radius:7px;font-size:12px;font-weight:600;height:32px;padding:0 10px;font-family:' + SANS),
    r('#_ctc-section > div:first-child', 'border:1px solid #000!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 6px 14px -8px rgba(0,0,0,.6)!important;border-radius:8px!important'),
    r('#_ctc-section > div:first-child > div:first-child', 'font-family:' + MONO + '!important;font-size:12px!important;letter-spacing:.2em!important;text-transform:uppercase'),
    r('#_ctc-section > div:first-child > div:last-child', 'font-family:' + MONO + '!important;font-size:11.5px!important;color:#d5dbe6!important;opacity:1!important'),
    r('#_ctc-section label > span,#_ctc-section label', 'font-family:' + SANS),
    r('#_ctc-section button', 'font-family:' + SANS),
    r('#_ctc-skyrsla', METAL_BTN_CSS + '!important;border-radius:9px!important;font-weight:600!important'),
    r('#_ctc-vista,#_ctc-endurreikna,#_ctc-add-extra', SILVER_BTN + '!important;border-radius:9px!important;font-weight:600!important'),
    r('#_ctc-section table', 'background:#fff;border-radius:8px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(20,24,34,.12),0 2px 4px rgba(10,14,22,.14);border-collapse:separate;border-spacing:0'),
    r('#_ctc-section table th', 'background:' + TABLE_HEAD + '!important;color:#eef1f4!important;font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;border-bottom:1px solid #000!important;height:34px'),
    r('#_ctc-section table td', 'border-bottom:1px solid #edf0f4;background:#fff;color:#1f2530'),
    r('#_ctc-section table td input', 'font-family:' + MONO + '!important;text-align:right'),
    r('#_ctc-section div:has(> #_ctc-sum-total)', 'background:' + METAL + '!important;color:#fff!important;border:1px solid #000!important;border-radius:8px!important;padding:10px 18px!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)!important;margin-top:8px!important'),
    r('#_ctc-section div:has(> #_ctc-sum-total) > span:first-child', 'font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#d5dbe6'),
    r('#_ctc-sum-total', 'font-family:' + DISPLAY + '!important;font-size:28px!important;font-weight:800!important;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)'),
    r('#_ctc-sum-subex,#_ctc-sum-vsk', 'font-family:' + MONO),
    r('#_vw-invinnsla', METAL_BTN_CSS + '!important;border-radius:9px!important;font-weight:600!important'),
    r('#_vw-finish', GREEN_BTN + '!important;border-radius:10px!important;font-weight:700!important'),

    /* ── Skjöl & viðhengi (199) ── */
    k('.sk-strip', 'border-top:0;padding:12px 12px 0'),
    k('.sk-strip-l', MERKI + ';min-width:0'),
    k('.sk-pill', PLATE_CHIP + ';height:26px;padding:0 10px;font-size:12px;letter-spacing:0;cursor:pointer'),
    k('.sk-pill::before', 'content:"";width:5px;height:5px;border-radius:50%;background:#8f98a8;display:inline-block'),
    k('.sk-pill.ok::before', 'background:#7fe0a8'),
    k('.sk-pill.gap::before', 'background:#ffe0a0'),
    k('.sk-pill.claude::before', 'background:#9fd0ff'),
    k('.sk-pill.now', 'background:' + GULL + ';border-color:rgba(190,150,60,.5);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.14)'),
    k('.sk-pill.now::before', 'background:#f7e6a8'),
    k('.sk-month-pill', PLATE_CHIP + ';height:26px;padding:0 10px;font-size:12px;letter-spacing:0;cursor:pointer'),
    k('.sk-samn-grid', 'padding:12px 12px 0;gap:10px'),
    k('.sk-samn-card', 'background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 12px 30px -16px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.9);padding:8px 12px'),
    k('.sk-samn-card > b', 'font-size:13px;font-weight:600;color:#1f2530'),
    k('.sk-samn-pill', PLATE_CHIP),
    k('.sk-samn-pill.vantar', 'color:#b42318'),
    k('.sk-samn-pill.vantar::before,.sk-svc-st::before', 'content:"";width:5px;height:5px;border-radius:50%;background:currentColor;display:inline-block;margin-right:4px'),
    k('.sk-yrwrap', 'padding:10px 12px 14px'),
    k('.sk-yrblock', 'border-top:0;padding:6px 0 10px'),
    k('.sk-yr-label', 'display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;position:relative;background:' + METAL + ';border:1px solid #000;border-radius:6px;min-height:40px;padding:0 16px 0 20px;margin-bottom:10px;font-family:' + DISPLAY + ';font-size:18px;font-weight:800;letter-spacing:-.01em;color:#eef1f4!important;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.1),0 6px 14px -8px rgba(0,0,0,.6)'),
    k('.sk-yr-label::before', RIVETS_BEFORE),
    k('.sk-yr-label::after', RIVETS_AFTER),
    k('.sk-yr-label.sk-yr-ok', 'color:#7fe0a8!important'),
    k('.sk-yr-label.sk-yr-claude', 'color:#9fd0ff!important'),
    k('.sk-yr-label.sk-yr-gap', 'color:#ffe0a0!important'),
    k('.sk-yr-label.sk-yr-now', 'color:#f7e6a8!important'),
    k('.sk-svc-grid', 'gap:10px'),
    k('.sk-svc-card', 'padding:0;overflow:hidden;background:' + INNER_PLATE + ';background-image:' + INNER_IMG + ';border:1px solid #000;border-radius:12px;box-shadow:0 18px 40px -12px rgba(10,14,22,.5),0 2px 6px rgba(10,14,22,.12);display:flex;flex-direction:column'),
    k('.sk-svc-card.sk-svc-empty', 'opacity:1;background:rgba(255,255,255,.35);border:1.5px dashed rgba(20,24,34,.24);box-shadow:inset 0 2px 5px rgba(0,0,0,.06)'),
    k('.sk-svc-hd', 'position:relative;background:' + METAL + ';color:#fff;min-height:46px;padding:5px 16px 5px 20px;margin:0;border-bottom:1px solid #000;box-shadow:inset 0 1px 0 rgba(255,255,255,.1);font-size:15px'),
    k('.sk-svc-hd::before', RIVETS_BEFORE),
    k('.sk-svc-hd::after', RIVETS_AFTER),
    k('.sk-svc-card.sk-svc-empty .sk-svc-hd', 'background:transparent;border-bottom:0;box-shadow:none;color:#525b6b'),
    k('.sk-svc-card.sk-svc-empty .sk-svc-hd::before,.sk-svc-card.sk-svc-empty .sk-svc-hd::after', 'display:none'),
    k('.sk-svc-card.sk-svc-empty .sk-svc-hd b', 'color:#525b6b;text-shadow:none'),
    k('.sk-svc-hd b', 'font-weight:600;color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'),
    k('.sk-svc-st', 'background:transparent;border:0;padding:0;font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;display:inline-flex;align-items:center;margin-left:auto'),
    k('.sk-svc-st.ok', 'color:#7fe0a8'),
    k('.sk-svc-st.part', 'color:#ff9d95'),
    k('.sk-svc-st.prog', 'color:#9fd0ff'),
    k('.sk-svc-send', GREEN_BTN + ';border-radius:9px;height:34px;padding:0 12px;font-family:' + SANS + ';font-size:13px;font-weight:700;display:inline-flex;align-items:center;margin-left:8px'),
    k('.sk-svc-ws', METAL_BTN_CSS + ';border-radius:9px;height:34px;padding:0 12px;font-family:' + SANS + ';font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;margin-left:8px'),
    k('.sk-svc-card > .sk-svc-row', LINE + ';margin:6px 8px 0;padding:4px 8px;min-height:36px;flex-wrap:wrap'),
    k('.sk-svc-card > .sk-svc-row:last-child', 'margin-bottom:8px'),
    k('.sk-svc-card.sk-svc-empty > *', 'margin-left:12px;margin-right:12px'),
    k('.sk-dot', 'display:none'),
    // Merkið „skýrsla"/„reikningur" er SÍÐASTA barn línunnar í 199 — verður stöðuplata lengst til hægri.
    k('.sk-svc-tag', PLATE_CHIP + ';margin-left:auto;flex:none;color:#3a4250'),
    k('.sk-svc-tag.inv', 'color:#3a4250;background:' + SILVER),
    k('.sk-svc-body', 'display:flex;align-items:center;flex-wrap:wrap;gap:4px;flex:1;min-width:0'),
    k('.sk-doc', 'font-family:' + SANS + ';font-size:12px;font-weight:600;padding:0 9px;height:26px;border-radius:6px;margin:0 4px 0 0;display:inline-flex;align-items:center'),
    k('.sk-doc.rep,.sk-doc.pd', SILVER_BTN + ';color:#1f2530'),
    k('.sk-doc.inv', SILVER_BTN + ';color:#1f2530;font-family:' + MONO + ';font-size:11.5px;font-weight:700'),
    k('.sk-doc.stolpi', 'height:18px;padding:0 6px;border-radius:5px;border:0;background:#eceff4;color:#1f2530;font-family:' + MONO + ';font-size:10.5px;font-weight:700'),
    k('.sk-doc.prog', 'background:transparent;border:0;color:#16306f;font-weight:600;padding:0;height:auto'),
    k('.sk-doc.prog::before', 'content:"";width:5px;height:5px;border-radius:50%;background:#4f74dc;display:inline-block'),
    k('.sk-doc.add', 'background:rgba(255,255,255,.35);border:1.5px dashed rgba(20,24,34,.24);color:#525b6b;box-shadow:inset 0 2px 5px rgba(0,0,0,.06);font-weight:600'),
    k('.sk-doc.add:hover', 'color:#b42318;border-color:rgba(201,42,42,.45)'),
    k('.sk-att-wrap', 'margin:0 4px 0 0'),
    k('.sk-att-x', 'height:26px;border:1px solid rgba(20,24,34,.14);border-left:0;background:' + SILVER + ';color:#5b6472;border-radius:0 6px 6px 0;padding:0 7px;display:inline-flex;align-items:center'),
    k('.sk-att-x:hover', 'color:#b42318'),
    k('.sk-dfc', 'width:18px;height:18px;border-radius:4px;border:1px solid rgba(20,24,34,.32);background:#fff;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:#fff'),
    k('.sk-strip[style],._dyg-section > .sk-strip:not(:nth-of-type(1))', 'padding:0 12px 10px'),
    k('._dyg-section > .sk-strip .sk-strip-l', 'padding-top:2px'),

    /* ── pör-bandið (311) ── */
    r('._dpb-company', SHELL + ';background:' + PLATE + ';background-image:' + PLATE_IMG + ';margin:14px 0'),
    r('._dpb-company > div:first-child', HEAD + ';padding:12px 20px;font-family:' + MONO + ';font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#eef1f4;text-shadow:0 1px 1px rgba(0,0,0,.5)'),
    r('._dpb-company > div:first-child::before', RIVETS_BEFORE),
    r('._dpb-company > div:first-child::after', RIVETS_AFTER),
    r('._dpb-company > div:first-child span', 'font-family:' + MONO + ';font-size:11.5px;letter-spacing:0;text-transform:none;color:#d5dbe6;margin-left:8px'),
    r('._dpb-company > div:nth-child(2)', 'padding:10px 12px 12px;display:flex;flex-direction:column;gap:6px'),
    r('._dpb-company > div:nth-child(2) > div', LINE + ';padding:6px 10px;min-height:44px;display:flex;align-items:center;gap:8px;border:0'),
    r('._dpb-rep,._dpb-inv-doc,._dpb-inv', SILVER_BTN + ';border-radius:9px;height:34px;padding:0 12px;font-family:' + SANS + ';font-size:12.5px;font-weight:600;display:inline-flex;align-items:center'),
    r('._dpb-send', GREEN_BTN + ';border-radius:9px;height:34px;padding:0 12px;font-family:' + SANS + ';font-size:13px;font-weight:700;display:inline-flex;align-items:center'),

    /* ── afslættir (113/296/307) ── */
    r('._afsl-grid,._afsl-wide', 'padding:12px'),
    r('._afsl-grid > div,._cpr-section,._ahop-section,._cad-section', 'background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 12px 30px -16px rgba(0,0,0,.55)'),
    r('._afsl-grid > div > div,._afsl-wide > div', 'border:0!important;box-shadow:none!important'),
    r('._cpr-toggle', 'font-family:' + SANS + ';font-weight:600'),

    /* ── miðjan: þjónustuflipar (386) — efst og neðst eins á 🧯 · 🚨 · 🍳, aðeins miðjan skiptir (Agnar 23.09 19:45) ── */
    // 02.10.2026 — þjónustuskiptirinn (Agnar: „make the switch button more noticable" → samþykkt á striganum, og svo:
    // „meinti að slökkvitækin væru dökk blá og brunakerfin dark red metal"): HVER flís ber ALLTAF málm þjónustunnar —
    // slökkvitæki dökkblár, brunakerfi dökkrauður, slökkvikerfi grafít. Óvalin flís er dempuð (birta/mettun niður,
    // díóðan slökkt); valin flís í fullum lit með ljósum hring og logandi díóðu. Markupið (tákn/heiti/undirlína) er í 386.
    r('#_sks-tabs', 'display:flex;align-items:stretch;gap:10px;flex-wrap:wrap;margin:18px 0 12px;padding:10px;border:1px solid #000;border-radius:12px;background:' + METAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 14px 30px -14px rgba(0,0,0,.7)'),
    r('#_sks-tabs ._sks-tlbl', 'display:flex;flex-direction:column;justify-content:center;gap:4px;padding:0 14px 0 8px;border-right:1px solid rgba(255,255,255,.1);font:700 10px/1 ' + MONO + ';letter-spacing:.18em;text-transform:uppercase;color:#c9a95a;white-space:nowrap'),
    r('#_sks-tabs ._sks-tab', 'flex:1 1 220px;display:flex;align-items:center;gap:14px;min-height:64px;margin:0;padding:10px 18px 10px 12px;box-sizing:border-box;border:1px solid #000;border-radius:9px;background:' + METAL + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.12);color:#fff;font-family:' + SANS + ';text-transform:none;letter-spacing:0;text-align:left;text-shadow:0 1px 1px rgba(0,0,0,.5);cursor:pointer;filter:brightness(.62) saturate(.75);transition:filter .12s'),
    r('#_sks-tabs ._sks-tab:hover', 'filter:brightness(.85) saturate(.9)'),
    r('#_sks-tabs ._sks-tab[data-flipi="ars"]', 'background:linear-gradient(145deg,#02060f 0%,#0a1a3a 22%,#183363 45%,#2a4c8f 53%,#0e2147 74%,#03070f 100%);border-color:#020611'),
    r('#_sks-tabs ._sks-tab[data-flipi="bru"]', 'background:linear-gradient(145deg,#080001 0%,#260304 22%,#4a0809 45%,#6c0d10 53%,#2a0304 74%,#080001 100%);border-color:#0a0102'),
    r('#_sks-tabs ._sks-ti', 'display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;flex:none;border-radius:9px;background:rgba(0,0,0,.3);border:1px solid rgba(0,0,0,.35);box-shadow:inset 0 1px 3px rgba(0,0,0,.5);color:#fff'),
    r('#_sks-tabs ._sks-ti svg', 'width:20px;height:20px'),
    r('#_sks-tabs ._sks-tt', 'display:flex;flex-direction:column;gap:5px;min-width:0'),
    r('#_sks-tabs ._sks-th', 'font:700 17px/1 ' + SANS + ';color:#fff'),
    r('#_sks-tabs ._sks-tu', 'font:500 11.5px/1.2 ' + MONO + ';color:#d5dbe6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'),
    r('#_sks-tabs ._sks-tl', 'display:block;margin-left:auto;width:9px;height:9px;flex:none;border-radius:50%;background:#4a4f59;box-shadow:inset 0 1px 1px rgba(0,0,0,.5)'),
    // valin: fullur litur, ljós hringur, logandi díóða
    r('#_sks-tabs ._sks-tab.on', 'filter:none;box-shadow:0 0 0 2px rgba(255,255,255,.55),inset 0 1px 0 rgba(255,255,255,.18),0 10px 22px -10px rgba(0,0,0,.9)'),
    // Agnar 02.10: „make the red and blue bulb light up more when chosen … and some backlight in red and blue" —
    // stærri, bjartari díóða með þreföldum ljóma, og baklýsing í lit þjónustunnar á bak við valda flís.
    r('#_sks-tabs ._sks-tab.on ._sks-tl', 'width:12px;height:12px'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="ars"]', 'box-shadow:0 0 0 2px rgba(150,195,255,.7),0 0 26px 4px rgba(46,110,235,.55),0 0 60px 8px rgba(46,110,235,.22),inset 0 1px 0 rgba(255,255,255,.2)'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="ars"] ._sks-tu', 'color:#cfe0ff'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="ars"] ._sks-tl', 'background:radial-gradient(circle at 40% 35%,#ffffff 0%,#bcd9ff 35%,#5b9bff 100%);box-shadow:0 0 0 3px rgba(127,180,255,.3),0 0 10px 3px rgba(127,180,255,.95),0 0 26px 8px rgba(80,140,255,.65)'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="bru"]', 'box-shadow:0 0 0 2px rgba(255,150,140,.7),0 0 26px 4px rgba(225,35,35,.55),0 0 60px 8px rgba(225,35,35,.22),inset 0 1px 0 rgba(255,255,255,.2)'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="bru"] ._sks-tu', 'color:#ffd8d4'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="bru"] ._sks-tl', 'background:radial-gradient(circle at 40% 35%,#ffffff 0%,#ffc2bb 35%,#ff4f42 100%);box-shadow:0 0 0 3px rgba(255,107,94,.3),0 0 10px 3px rgba(255,107,94,.95),0 0 26px 8px rgba(255,60,50,.65)'),
    r('#_sks-tabs ._sks-tab.on[data-flipi="slokk"] ._sks-tl', 'background:#e0a93e;box-shadow:0 0 0 3px rgba(246,181,69,.18),0 0 10px rgba(246,181,69,.85)'),

    /* 🚨 Brunakerfi — vinnusíða 274 hýst í #_sks-bru: skel + málmhaus + stálplata, spjöldin hvít með málmhaus */
    // 30.09.2026: miðjan í Brunastáli C (274 b274-*) — hýsillinn er gegnsær, spjöldin tvö standa beint á síðunni eins og 🧯-miðjan
    r('#_sks-bru', 'background:transparent;border:0;box-shadow:none;margin:0 0 18px;padding:0'),
    r('#_sks-bru::before', 'display:none'),   // bandið „Brunakerfi · skoðun og skjöl“ — flipinn sjálfur segir það
    r('#_sks-bru #_bkc-overlay._sks-inni', 'background:transparent!important;font-family:' + SANS + ';color:#11141c'),
    r('#_sks-bru #_bkc-overlay._sks-inni ._bkc-wrap', 'padding:0!important'),
    r('#_sks-bru #_bkc-overlay ._bkc-cust', 'display:none!important'),   // prófílhausinn er tvítekning; minnispunkturinn býr nú í hægra spjaldinu
    r('#_sks-bru #_bkc-overlay ._bkc-cust', LINE + ';padding:10px 12px;margin-bottom:12px;border:0'),
    r('#_sks-bru #_bkc-overlay ._bkc-lbl', MERKI + ';font-size:10.5px;color:#525b6b;letter-spacing:.12em;margin-bottom:6px'),
    r('#_sks-bru #_bkc-overlay ._bkc-note', 'background:#f6f7fa;border:1px solid rgba(20,24,34,.16);color:#11141c;border-radius:6px;font-family:' + SANS + ';font-size:13.5px;min-height:56px'),
    r('#_sks-bru #_bkc-overlay ._bkc-note::placeholder', 'color:#8a93a3'),
    r('#_sks-bru #_bkc-overlay ._bkc-grid', 'gap:12px'),
    r('#_sks-bru #_bkc-overlay ._bkc-card', 'background:#fff;border:1px solid #000;border-radius:12px;box-shadow:0 12px 30px -16px rgba(0,0,0,.55);margin-bottom:12px;overflow:hidden'),
    r('#_sks-bru #_bkc-overlay ._bkc-ch,#_sks-bru #_bkc-overlay ._bkc-herohd', HEAD + ';padding:10px 20px;gap:10px;font-family:' + MONO + ';font-size:11.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;text-shadow:0 1px 1px rgba(0,0,0,.5)'),
    r('#_sks-bru #_bkc-overlay ._bkc-ch::before,#_sks-bru #_bkc-overlay ._bkc-herohd::before', RIVETS_BEFORE),
    r('#_sks-bru #_bkc-overlay ._bkc-ch::after,#_sks-bru #_bkc-overlay ._bkc-herohd::after', RIVETS_AFTER),
    r('#_sks-bru #_bkc-overlay ._bkc-herot', 'font-family:' + MONO + ';font-size:11.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase'),
    r('#_sks-bru #_bkc-overlay ._bkc-ch small', 'font-family:' + MONO + ';color:#c9d0da;text-transform:none;letter-spacing:.02em;font-size:11px'),
    r('#_sks-bru #_bkc-overlay ._bkc-body', 'padding:12px 14px;background:#fff'),
    r('#_sks-bru #_bkc-overlay ._bkc-row', 'border-bottom:1px solid rgba(20,24,34,.08)'),
    r('#_sks-bru #_bkc-overlay ._bkc-act', METAL_BTN_CSS + ';border-radius:6px;font-family:' + SANS + ';font-size:12.5px;font-weight:600;min-height:32px;padding:6px 12px'),
    r('#_sks-bru #_bkc-overlay ._bkc-act._ghost', SILVER_BTN + ';border-radius:6px'),
    r('#_sks-bru #_bkc-overlay ._bkc-act[style*="0f766e"]', imp(GREEN_BTN) + ';border-radius:6px!important'),
    r('#_sks-bru #_bkc-overlay ._bkc-act._x', 'background:transparent;border:0;box-shadow:none;color:#8a93a3;min-height:0;padding:0 5px;text-shadow:none'),
    r('#_sks-bru #_bkc-overlay ._bkc-act._x:hover', 'color:#b0201b;background:#fdeeee'),
    r('#_sks-bru #_bkc-overlay ._bkc-yr._meira ._bkc-act._x', 'color:#b0201b;border:1px solid rgba(190,32,28,.5);border-radius:6px;padding:5px 9px;font-size:12px;font-weight:700;background:#fff;min-height:30px'),
    r('#_sks-bru #_bkc-overlay ._bkc-new', GREEN_BTN + ';border-radius:8px;font-family:' + SANS + ';font-weight:700;font-size:13.5px;padding:11px'),
    r('#_sks-bru #_bkc-overlay ._bkc-new._litid', 'background:transparent;color:#525b6b;border:1px dashed rgba(20,24,34,.3);box-shadow:none;text-shadow:none;font-size:12.5px;font-weight:600;padding:8px'),
    r('#_sks-bru #_bkc-overlay ._bkc-yrlbl', 'font-family:' + DISPLAY + ';font-size:19px'),
    r('#_sks-bru #_bkc-overlay ._bkc-meira', SILVER_BTN + ';border-radius:6px'),
    r('#_sks-bru #_bkc-overlay ._bkc-yr._meira ._bkc-meira', METAL_BTN_CSS + ';border-radius:6px'),
    r('#_sks-bru #_bkc-overlay ._bkc-pill,#_sks-bru #_bkc-overlay ._bkc-invst', 'font-family:' + MONO + ';letter-spacing:.06em'),
    r('#_sks-bru #_bkc-overlay #_bkr-link', imp(SILVER_BTN) + ';border-radius:6px!important;font-family:' + SANS + '!important;font-weight:600!important'),
    r('#_sks-bru #_bkc-overlay ._bkc-tbl th', MERKI + ';font-size:10px;color:#525b6b;letter-spacing:.12em'),

    /* 🍳 Slökkvikerfi — blaðið (386) í sömu skel: haus ._sks-hd = málmhaus, pappírinn og reikningsdálkurinn hvít spjöld á plötu */
    r('#_sks-host', SHELL + ';background:' + PLATE + ';background-image:' + PLATE_IMG + ';margin:0 0 18px;padding:0 12px 12px;font-family:' + SANS),
    r('#_sks-host ._sks-hd', HEAD + ';margin:0 -12px 12px;border-radius:0;padding:12px 24px;border:0;border-bottom:1px solid #000'),
    r('#_sks-host ._sks-hd::before', RIVETS_BEFORE),
    r('#_sks-host ._sks-hd::after', RIVETS_AFTER),
    r('#_sks-host ._sks-hd h2', 'font-family:' + MONO + ';font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#eef1f4;text-shadow:0 1px 1px rgba(0,0,0,.5)'),
    r('#_sks-host ._sks-hd small,#_sks-host ._sks-hd .hint', 'color:#c9d0da;font-family:' + MONO + ';font-size:11px;letter-spacing:.04em;text-transform:none'),
    r('#_sks-host ._sks-kbtn', PLATE_CHIP + ';cursor:pointer'),
    r('#_sks-host ._sks-kbtn.on', METAL_BTN_CSS + ';height:22px;border-radius:3px;font-family:' + MONO + ';font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;padding:0 8px'),
    r('#_sks-host ._sks-lok', GREEN_BTN + ';border-radius:6px;font-family:' + MONO + ';font-size:11px;letter-spacing:.06em;text-transform:uppercase'),
    r('#_sks-host .sheet', 'border:1px solid #000;border-radius:8px;box-shadow:0 12px 30px -16px rgba(0,0,0,.55)'),
    r('#_sks-host .kost', 'border:1px solid #000;border-radius:12px;box-shadow:0 12px 30px -16px rgba(0,0,0,.55);top:12px'),
    r('#_sks-host .khd b', MERKI + ';font-size:11px;letter-spacing:.16em'),
    r('#_sks-host ._sks-bar', 'background:' + PLATE + ';background-image:' + PLATE_IMG + ';border:1px solid #000;border-radius:10px;box-shadow:0 -6px 16px rgba(0,0,0,.18)'),
    r('#_sks-host ._sks-btn', SILVER_BTN + ';border-radius:6px;font-family:' + SANS + ';font-weight:600'),
    r('#_sks-host ._sks-btn.pri', RED_BTN + ';border-radius:6px'),
    r('#_sks-host ._sks-saved', 'font-family:' + MONO + ';font-size:11px'),

    /* ── efsta röðin ── */
    r('._co-mail-box', 'background:' + PLATE + ';background-image:' + PLATE_IMG + ';padding:10px 12px'),
    r('._co-mail-box > div', LINE + ';padding:6px 10px;margin-bottom:6px'),
    r('.info-grid', 'gap:8px'),
    r('.info-grid .ic', 'padding:10px 12px')
  ].join('\n');

  // ── símaútgáfan: sömu reglur með símaforskeyti + yfirskrift á því sem hönnun C raðar í grid (405 er ekki í símanum) ──
  var cssSimi = css.split(S).join(S2) + '\n' + [
    p('.co-banner', 'display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:10px!important;padding:0 0 12px!important;margin-bottom:12px!important;overflow:hidden!important;border-radius:14px!important'),
    p('.co-banner-id', 'width:100%!important;box-sizing:border-box!important;margin:0!important;border-radius:13px 13px 0 0!important;flex-wrap:wrap!important;padding:14px 16px 12px!important'),
    p('.co-banner-right,.co-mynd,.co-bupp,.co-banner-facts-simi', 'margin:0 12px!important;width:auto!important;max-width:none!important;box-sizing:border-box!important'),
    p('.co-banner-right', 'display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:8px!important'),
    p('.co-banner-right .co-banner-note', 'width:100%!important;max-width:none!important;min-height:64px!important'),
    p('.co-mynd', 'display:flex!important;flex-direction:column!important'),
    p('.co-mynd .co-mynd-flis', 'min-height:200px!important;width:100%!important'),
    p('.co-bupp', 'grid-template-columns:repeat(2,minmax(0,1fr))!important'),
    /* Agnar 24.09 06:27 (S26): reitirnir urðu 300 px háir hvítir kassar með textann í miðjunni — 363 gefur .co-bupp flex:0 1 300px (breidd í röð á tölvu),
       en í dálkinum hér verður grunnstærðin HÆÐ og grindin teygir raðirnar í hana (1 röð = 300, 2 = 150). Hæð eftir efni, raðir efst, fullbreitt. */
    p('.co-bupp', 'flex:none!important;height:auto!important;min-height:0!important;align-self:stretch!important;grid-auto-rows:min-content!important;align-content:start!important'),
    p('.co-mynd,.co-banner-right', 'flex:none!important;height:auto!important;min-height:0!important;align-self:stretch!important'),
    p('.co-bupp ._bupp-lina', 'height:auto!important;align-self:start!important'),
    /* langt nafn brotnar í stað þess að klippast („FOSS, stéttarfélag í almannaþjónust…") */
    p('.co-banner-name', 'white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere!important;line-height:1.1!important;font-size:24px!important'),
    p('.co-banner-id > div', 'min-width:0!important;flex:1 1 auto!important'),
    p('.co-bupp ._bupp-innri .co-bupp-reitur,.co-bupp ._bupp-innri input', 'height:32px!important;min-height:32px!important;flex:0 1 96px!important;font-size:13px!important;padding:0 8px!important'),
    p('.co-bupp ._bupp-innri ._bupp-tala', 'flex:0 0 52px!important'),
    p('.co-bupp ._bupp-lina', 'min-height:44px!important;padding:6px 8px 6px 10px!important'),
    /* Agnar 23.09 20:03 (skjámynd): „galið plássfrekt með engu efni" — 363 felur auðar línur undir „Fleiri upplýsingar" í símanum; reglan að ofan þvingaði þær fram. Loftmyndin fyllir flísina (cover) í stað dökkra randa. */
    p('.co-bupp._bupp-thjappad ._bupp-lina._bupp-tomt,._bupp-simi._bupp-thjappad ._bupp-lina._bupp-tomt', 'display:none!important'),
    p('.co-mynd .co-mynd-flis', 'min-height:170px!important'),
    /* 04.10.2026 (Agnar, S26: „skelfileg nýting á plássi í company profile"): án myndar var 170 px tómur kassi
       („engin mynd"). Þá aðeins ræma með myndavélar-takkanum; með mynd stendur 170 px. */
    p('.co-mynd .co-mynd-flis:has(> .co-mynd-engin)', 'min-height:44px!important;height:44px!important'),
    /* 04.10.2026 (Agnar, S26 á 95 %: „má skipuleggja fyrirtækjaupplýsingahlutann mun betur"): tveir 190 px dálkar
       gáfu misháa kassa (Einingar/Aðkoma vöfðust í tvær línur) og hálfar auðar raðir (Teikningar, Afsláttur). Í þröngri
       breidd (gámafyrirspurn — S26 segist 980 px svo @media nær ekki) verða línurnar EINN listi: merki í fastri breidd
       vinstra megin, stýringar hægra megin. Þjöppunin (auðar línur faldar) heldur — sú regla hefur fleiri klasa. */
    p('.co-banner', 'container-type:inline-size'),
    /* 04.10.2026 (Agnar, S26: „úttektin fyrir slökkvitæki er aðeins of þröng · þyrfti frekar að sjá Yfirferð, Hleðsla
       frekar en hvenær síðast var yfirfarið '26 · headerinn svolítið stór á köflum"):
       • 338 lét hverja tækjalínu skruna lárétt — ✓ / Yfirferð | Hleðsla | Nýtt / 🚫 duttu út af hægri brúninni og
         „↺ Yfirfarið '26" tók plássið. Í þröngri breidd (gámafyrirspurn á .ut-list) fær línan tvær raðir: nafn og ✓ efst,
         þjónustuvalið + 🚫 + árið (lítið) + QR undir. .ut-right / .ut-now verða display:contents svo börnin raðist í grindina.
       • Aðgerðastikan (.ut-bulk): app-hamurinn blés takkana í 40–52 px og „→" fór í sér línu ofan við textann.
       • „Í VINNSLU"-röðin þjöppuð. */
    p('.ut-list', 'container-type:inline-size'),
    '@container (max-width:720px){' + [
      p('.ut-list.ut-list .ut-row.ut-row', 'display:grid!important;grid-template-columns:4px 22px minmax(0,1fr) auto auto auto!important;'
        + 'grid-template-areas:"str chk main main verk check" "str chk seg onytt sidast far"!important;column-gap:8px!important;row-gap:7px!important;'
        + 'align-items:center!important;overflow:visible!important;flex-wrap:nowrap!important;padding:8px 10px 8px 0!important;min-height:0!important'),
      S2 + '.ut-list.ut-list .ut-row.ut-row' + F + '::before{grid-area:str!important;margin:-8px 0!important;align-self:stretch!important}',   // gervistak síðast — F má ekki koma á eftir ::before
      p('.ut-list.ut-list .ut-row.ut-row .ut-right,.ut-list.ut-list .ut-row.ut-row .ut-now', 'display:contents!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-ico', 'display:none!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-chk', 'grid-area:chk!important;margin:0!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-main', 'grid-area:main!important;min-width:0!important;flex:none!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-check', 'grid-area:check!important;justify-self:end!important;width:34px!important;height:34px!important;min-height:0!important;padding:0!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-svcseg', 'grid-area:seg!important;justify-self:start!important;flex-wrap:nowrap!important;min-width:0!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-svc', 'height:32px!important;min-height:0!important;padding:0 8px!important;font-size:12.5px!important;line-height:1!important;white-space:nowrap!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-onytt', 'grid-area:onytt!important;width:32px!important;height:32px!important;min-height:0!important;padding:0!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-lastcol', 'grid-area:sidast!important;justify-self:center!important;width:auto!important;margin:0!important'),
      // „Á verkstæði" (224, 04.10) í efri röð við hliðina á ✓ — árið („'26") fer niður milli 🚫 og QR (teikning Agnars)
      p('.ut-list.ut-list .ut-row.ut-row .ut-verk', 'grid-area:verk!important;justify-self:end!important;height:32px!important;min-height:0!important;padding:0 10px!important;font-size:12px!important;line-height:1!important;white-space:nowrap!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-last', 'font-size:10.5px!important;padding:2px 6px!important;opacity:.8'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-far', 'grid-area:far!important;width:auto!important;margin:0!important;justify-content:flex-end!important'),
      p('.ut-list.ut-list .ut-row.ut-row .ut-far .ut-act', 'width:30px!important;height:30px!important;min-height:0!important;padding:0!important')
    ].join('') + '}',
    p('.ut-bulk', 'padding:8px 18px!important;gap:6px!important;min-height:0!important'),
    p('.ut-list .ut-verk', 'background:' + SILVER + '!important;border:1px solid rgba(20,24,34,.18)!important;border-radius:8px!important;color:#1f2530!important;font-family:' + SANS + '!important;font-weight:600!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14)!important'),
    // 05.10.2026 (Agnar: „geturðu gert Á verkstæði í meira svona dökk metal bláum"): virka staðan er dökkur málmblár,
    // sama uppskrift og græni Sækja-málmurinn (skáhallur stigull, ljósbrún að innan, daufur bjarmi) — sker sig úr svarta.
    p('.ut-list .ut-verk.on', 'background:linear-gradient(145deg,#02060f 0%,#0a1c3a 20%,#123166 43%,#1b4488 53%,#0b2148 74%,#020814 100%)!important;border-color:rgba(84,132,214,.55)!important;color:#fff!important;text-shadow:0 1px 1px rgba(0,0,0,.55)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(40,90,190,.6),0 2px 5px rgba(0,0,0,.35)!important'),
    p('.ut-bulk button,.ut-bulk .ut-selall', 'height:32px!important;min-height:0!important;padding:0 10px!important;font-size:12.5px!important;line-height:1!important;white-space:nowrap!important;flex:0 0 auto!important'),
    p('.ut-bulk input', 'height:32px!important;min-height:0!important;font-size:13px!important;padding:0 8px!important'),
    p('.ut-bulk .ut-bulk-lbl', 'font-size:10.5px!important;white-space:nowrap!important'),
    p('.ut-bulk .ut-bulk-datewrap', 'gap:6px!important;flex:0 0 auto!important'),
    // 18.12.2026 (Agnar: "SÍÐASTA SKOÐUN"/"NÆSTA SKOÐUN" allt of stórir á síma —
    // sjá 338): .dd-date-text (149) er flex:1 1 auto án breiddar, svo hvor
    // .ut-bulk-datewrap tognaði í 270-290px inni í skrunræmunni (373's strip).
    // Heimili reglunnar er HÉR, ekki í 338: sértækari undirveljarar en .ut-bulk
    // button/input hér fyrir ofan vinna sjálfkrafa (fleiri klasar/element í
    // veljaranum), án þess að þurfa að elta sértækni 402's F-viðskeytis í öðru
    // skjali — fyrri tilraun í 338 (lægra :not()-ígildi) varð dauður kóði.
    // .ut-bulk-datewrap ein og sér (0,1,0) tapar fyrir .ut-bulk .ut-bulk-datewrap
    // hér fyrir ofan (0,2,0, gap:6px) — því .ut-bulk sem forföður hér líka,
    // sannreynt með getComputedStyle-prófi.
    p('.ut-bulk .ut-bulk-datewrap.ut-bulk-datewrap', 'flex:0 0 auto!important;gap:4px!important;margin-left:4px!important;padding-left:6px!important'),
    p('.ut-bulk-datewrap .ut-bulk-lbl', 'font-size:10px!important'),
    // 18.12.2026 (leiðrétt eftir ráðgjöf): þessar þrjár vantaði .ut-bulk-forskeytið sem þær höfðu
    // í 338 — án þess hittu þær HVERN .dd-date-wrap sem er á síðunni í þessum ham (149 pakkar ALLA
    // dagsetningareiti, ekki bara tæki-bulk toolbar-ið), ekki bara þá sem eiga heima í þessum kassa.
    p('.ut-bulk .dd-date-wrap', 'flex:0 0 auto!important'),
    p('.ut-bulk .dd-date-wrap input.dd-date-text', 'flex:0 0 auto!important;width:64px!important;min-width:0!important;height:30px!important;padding:0 4px!important;font-size:11px!important'),
    p('.ut-bulk .dd-date-wrap button.dd-date-btn', 'height:30px!important;padding:0 6px!important'),
    // .ut-bulk-lastset/.ut-bulk-dateset ein og sér (0,1,0) tapar fyrir .ut-bulk
    // button hér fyrir ofan (0,1,1) — því .ut-bulk sem forföður-veljara hér
    // (0,2,0), sannreynt með getComputedStyle-prófi (sjá verkefnalista-athugasemd).
    p('.ut-bulk .ut-bulk-lastset,.ut-bulk .ut-bulk-dateset', 'flex:0 0 auto!important;height:30px!important;padding:0 8px!important;font-size:11px!important;white-space:nowrap!important'),
    // „Í VINNSLU" í eigin röð: á milli hennar og tækjalistans geta staðið teikningaborði/verkbeiðnir, svo hún er ekki
    // hífð upp á fyrirsagnarlínuna (myndi skarast) — röðin er bara þjöppuð.
    p('> div:has(> ._vw-topbtn)', 'margin:2px 0 4px!important;min-height:0!important'),
    p('> div:has(> ._vw-topbtn) ._vw-topbtn', 'height:32px!important;min-height:0!important;padding-top:0!important;padding-bottom:0!important'),
    '@container (max-width:640px){' + [
      p('.co-bupp', 'grid-template-columns:minmax(0,1fr)!important;gap:6px!important'),
      p('.co-bupp > *', 'grid-column:1 / -1!important'),
      p('.co-bupp:not(._bupp-thjappad) ._bupp-lina,.co-bupp ._bupp-lina:not(._bupp-tomt)', 'display:grid!important;grid-template-columns:112px minmax(0,1fr)!important;align-items:center!important;column-gap:10px!important;min-height:42px!important;padding:6px 10px!important'),
      // auðar línur í þjöppuðum ham haldast faldar (363 felur án !important — grid-reglan að ofan má ekki birta þær)
      p('.co-bupp._bupp-thjappad ._bupp-lina._bupp-tomt', 'display:none!important'),
      p('.co-bupp ._bupp-merki', 'white-space:normal!important;line-height:1.2!important;overflow:visible!important;letter-spacing:.06em!important'),
      p('.co-bupp ._serupp ._bupp-merki,.co-bupp ._fasteign ._bupp-merki', 'flex:0 0 112px!important;width:112px!important'),
      // app-hamurinn blés textareitina (Tengiliður, Aðkoma nánar, Kóði) upp í 52 px / 16 px
      p('.co-bupp input.co-bupp-reitur', 'height:36px!important;min-height:36px!important;font-size:13.5px!important;padding:0 8px!important'),
      p('.co-bupp ._bupp-innri,.co-bupp ._bupp-teikn-inn', 'display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:flex-start!important;gap:6px!important;min-width:0!important;width:auto!important'),
      // 14.10.2026 (Agnar: „3" — hopp við fyrstu opnun í síma): Teikningar, Séruppdrættir, Hús og Tillaga komu sem einnar
      // línu „Sæki…" en svarið brotnaði í 2–3 línur (mælt 153 → 282 px á 226) og ýtti öllu niður. Í síma er hver þeirra nú
      // EIN lína sem rennur til hliðar með fingri; undirlínur Séruppdrátta og Húss standa hlið við hlið í sömu línu.
      // Staðgengill og svar eru jafnhá. Ekkert falið — allt næst með því að strjúka. Tölva óbreytt.
      p('.co-bupp ._bupp-teikn-inn,.co-bupp ._serupp-inn,.co-bupp ._bupp-till-lina ._bupp-innri', 'flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;overscroll-behavior-x:contain'),
      p('.co-bupp ._bupp-teikn-inn > *,.co-bupp ._serupp-inn > *,.co-bupp ._bupp-till-lina ._bupp-innri > *', 'flex:none!important;white-space:nowrap!important'),
      p('.co-bupp ._serupp,.co-bupp ._fasteign', 'display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;overscroll-behavior-x:contain;gap:0!important'),
      p('.co-bupp ._serupp > ._bupp-lina,.co-bupp ._fasteign > ._bupp-lina', 'flex:none!important;grid-template-columns:112px max-content!important'),
      p('.co-bupp ._bupp-teikn-lina,.co-bupp ._serupp > ._bupp-lina,.co-bupp ._fasteign > ._bupp-lina,.co-bupp ._bupp-till-lina', 'height:42px!important;min-height:42px!important;max-height:42px!important;box-sizing:border-box!important'),
      p('.co-bupp ._bupp-teikn-inn button,.co-bupp ._serupp-inn button,.co-bupp ._bupp-till-lina button', 'height:28px!important;min-height:0!important;line-height:28px!important;padding-top:0!important;padding-bottom:0!important')
    ].join('') + '}',
    p('.co-mynd .co-mynd-vefja img', 'object-fit:cover!important'),
    /* „Yfirferðin á ekki að vera þarna megin": Yfirfarið-flísin fylgir nafninu/raðnúmerinu, aðgerðirnar sitja hægra megin */
    p('.ut-list .ut-row .ut-main', 'flex:0 1 auto!important;min-width:0!important'),
    p('.ut-list .ut-row .ut-right', 'flex:1 1 auto!important;margin-left:0!important;display:flex!important;align-items:center!important;min-width:0!important'),
    p('.ut-list .ut-row .ut-lastcol', 'margin-right:auto!important;flex:none!important'),
    p('.uttekt-cols', 'display:flex!important;flex-direction:column!important;gap:12px!important'),
    p('.uttekt-col-l,.uttekt-col-r', 'width:100%!important;max-width:none!important'),
    p('#_sks-tabs ._sks-tab', 'flex:1 1 auto!important;text-align:left!important'),
    // sími: flísarnar staflast; merkið „Þjónusta á staðnum" víkur fyrir plássinu
    p('#_sks-tabs ._sks-tlbl', 'display:none!important'),
    '@media(max-width:600px){' + p('.co-bupp', 'grid-template-columns:minmax(0,1fr)!important') + p('.co-banner-name', 'font-size:22px!important') + '}'
  ].join('\n');
  // ── vinnusíða 274 EIN OG SÉR (úr Brunakerfi yfirliti 272, „Þjónustusíða →" og eigin reload): sömu reglur og undir
  //    🚨-flipanum, með forskeyti fyrir yfirlagið á body. Toppstikan verður málmhaus, flöturinn stálgrár, efnið 1600 px.
  //    Agnar 23.09 22:40: „can you also fix the company profile in brunaskoðun". ──
  var OV = 'html[data-thm-preset="brunastal"] body > #_bkc-overlay:not(._sks-inni)';
  var HOST = S + '#_sks-bru #_bkc-overlay';
  var cssOv = css.split('\n').filter(function (l) { return l.indexOf(HOST) === 0 && l.indexOf('._sks-inni') < 0; }).map(function (l) { return l.split(HOST).join(OV); }).join('\n') + '\n' + [
    OV + '{background:#9ba1ad!important;background-image:linear-gradient(180deg,#0b0c0e 0px,#1c1e22 120px,#8f96a1 360px,#9ba1ad 100%)!important;font-family:' + SANS + '!important;color:#11141c}',
    OV + ' ._bkc-top{' + HEAD + ';padding:12px 24px!important;gap:14px!important}',
    OV + ' ._bkc-top::before{' + RIVETS_BEFORE + '}',
    OV + ' ._bkc-top::after{' + RIVETS_AFTER + '}',
    OV + ' ._bkc-hb{' + SILVER_BTN + ';border-radius:9px!important;height:40px;padding:0 14px!important;font-family:' + SANS + '!important;font-size:13px!important;font-weight:600!important}',
    OV + ' ._bkc-logo{display:none!important}',
    OV + ' #_bkc-topname{font-family:' + DISPLAY + ';font-size:22px!important;font-weight:800!important;text-shadow:0 1px 0 rgba(0,0,0,.6),0 2px 6px rgba(0,0,0,.35)}',
    OV + ' ._bkc-wrap{max-width:1600px!important;padding:20px 24px 80px!important}',
    OV + ' ._bkc-cust{' + SHELL + ';background:' + PLATE + ';background-image:' + PLATE_IMG + ';padding:14px 16px!important;display:flex!important;gap:16px!important}',
    OV + ' ._bkc-custL{display:block!important}',
    OV + ' ._bkc-nafn{font-family:' + DISPLAY + ';font-size:26px!important;font-weight:800!important;color:#11141c!important}',
    OV + ' ._bkc-sub{font-family:' + MONO + ';font-size:12px!important;color:#525b6b!important}',
    OV + ' ._bkc-chip{' + SILVER_BTN + ';border-radius:8px!important;color:#1f2530!important;font-family:' + SANS + '!important;font-weight:600!important;min-height:34px!important;text-shadow:none}',
    OV + ' ._bkc-lbl{' + MERKI + ';font-size:10.5px;color:#525b6b;letter-spacing:.12em;margin-bottom:6px}'
  ].join('\n');
  css += '\n' + cssOv;
  var st = document.createElement('style');
  st.id = 'bfs-402';
  st.textContent = css + '\n' + cssSimi;
  document.head.appendChild(st);

  // Þyngdirnar 700/800 sem hausarnir og tölurnar nota; appið sjálft hleður aðeins 400–600 (389 skýrir loðna letrið).
  if (!document.getElementById('_bfs-font')) {
    var l = document.createElement('link');
    l.id = '_bfs-font';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&family=Playfair+Display:wght@700;800&display=swap';
    document.head.appendChild(l);
  }
})();
