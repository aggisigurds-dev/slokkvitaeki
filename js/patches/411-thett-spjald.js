/* === ÞÉTT FYRIRTÆKJASPJALD (411) — 24.09.2026 ===
 *
 * Agnar 24.09 (skjámynd af Ferðamálastofu): „Geturðu sent mér aðra meiri compact útgáfu — þessi er að sýna óþarflega
 * mikið af engum gögnum." Spjald E á Design-striganum samþykkt („Já flott svona"). Svæðið undir borðanum fer úr ~490 px
 * í ~205 px án þess að nokkur reitur tapist:
 *
 *   1. Staðreyndalínurnar (staður · netfang · sími …) flæða á EINA línu í stað þriggja fullbreiðra; fyrirtækjaskráin
 *      er ein dauf lína.
 *   2. Tómu reitirnir (Hús, Einingar, Tæki, Aðkoma, Tengiliður, Aðkoma nánar, Kóði, Afsláttur) eru ekki lengur átta
 *      hvítir kassar heldur EIN strikuð „Óskráð"-lína með nöfnunum og takkanum „+ Fleiri upplýsingar" (363 á takkann
 *      og opið/lokað-stöðuna, bupp_opid — hér er hann aðeins færður inn í línuna og sýndur á tölvu). Reitir með gildi
 *      sitja sem þéttar 32 px línur við hlið hver annarrar; opið sýnir tómu reitina tvo í röð.
 *   3. Athugasemdin er EIN lína sem stækkar sjálf með textanum upp í 5 línur; lengri texti fær „Sýna allt / Minna".
 *      (Agnar: „bætir við sjálf upp í 5 línur, síðan þá bara expand and collapse".)
 *   4. Loftmyndin lækkar í 150 px (12.10.2026: 428×190, myndin heil — contain á hvítum grunni).
 *
 * Reglur: engin tenging/takki má breytast — 363 teiknar reitina, hér er aðeins CSS + tvær litlar umraðanir (strikaða
 * línan og takkinn inn í hana) sem eru endurteknar í hverju tifi því 363 skrifar hólfið upp á nýtt. Aðeins tölva í
 * Brunastáli (sama gildissvið og 402/404): síminn heldur röðun 363/338.
 */
(function () {
  'use strict';
  if (window.__thett411) return;
  window.__thett411 = true;

  // HT-3.10 (03.10.2026, afköst): var '#companies-main:has(.co-banner)'. :has() gerði #companies-main að akkeri sem hver
  // DOM-breyting inni í prófílnum ógilti, og þá var stíll ALLS prófílsins endurreiknaður í hvert sinn. 440-kyrrd setur
  // klasann co-opid á #companies-main um leið og .co-banner er þar (sama skilyrði, sama sértækni 1,1,0).
  var S = 'html[data-thm-preset="brunastal"]:not([data-viewmode="mobile"]):not(.slokk-phone-dev) body:not(.appmode) #companies-main.co-opid ';
  var F = ':not(#_p411a):not(#_p411b):not(#_p411c):not(#_p411d):not(#_p411e):not(#_p411f)';   // sex gervi-auðkenni: yfir F í 402 (fimm)
  var MONO = '"JetBrains Mono",ui-monospace,monospace';
  var LINA_H = 20, MAX_LINUR = 5;

  function r(sel, css) { return sel.split(',').map(function (s) { var m = s.trim().match(/^(.*?)(::?(?:before|after))$/); return S + (m ? m[1] + F + m[2] : s.trim() + F); }).join(',') + '{' + css + '}'; }   // gervi-auðkennin á undan ::before (annars ógild regla)
  var css = [
    // 1) staðreyndir á eina línu
    r('.co-banner-facts', 'display:flex!important;flex-direction:row!important;flex-wrap:wrap!important;gap:6px!important;align-items:stretch!important'),
    r('.co-banner-facts > span', 'flex:0 1 auto!important;min-height:32px!important;min-width:0!important;max-width:100%!important;margin:0!important'),
    r('.co-banner-facts > span:has(a[href*="maps"]),.co-banner-facts > span:first-child', 'flex:1 1 auto!important'),
    r('.b405-facts .co-banner-facts > span::before', 'width:auto!important;margin-right:2px;font-family:' + MONO + '!important;font-size:10.5px!important;font-weight:700!important;letter-spacing:.08em;text-transform:uppercase;color:#3a4250!important'),
    r('.co-banner-skra', 'min-height:30px!important;font-size:12px!important;margin:0!important'),
    r('.b405-facts .co-banner-skra::before', 'width:auto!important;margin-right:6px;font-family:' + MONO + '!important;font-size:10.5px!important;font-weight:700!important;letter-spacing:.08em;text-transform:uppercase;color:#3a4250!important'),
    r('.b405-facts .co-banner-skra', 'color:#6b7483!important'),
    r('.b405-facts', 'gap:6px!important'),
    // 4) loftmynd lægri
    // 12.10.2026 (Agnar: „minnka breiddina á myndakassanum og auka hæðina smá á móti … myndin haldi sér allri innan
    // kassans … hvítur bakgrunnur sem vantar upp á"): 548×150 → 428×190. Myndin er ALLTAF heil (contain, aldrei skorin
    // eða teygð); auða svæðið til hliðanna/ofan er hvítt. Tóm flís („engin mynd") heldur dökka litnum.
    r('.co-banner', 'grid-template-columns:minmax(0,1fr) 440px!important'),
    r('.co-mynd-flis', 'height:190px!important;min-height:190px!important;max-height:190px!important;overflow:hidden!important'),
    r('.co-mynd-flis img,.co-mynd-flis canvas', 'width:100%!important;height:100%!important;object-fit:contain!important;background:#fff!important'),
    r('.co-mynd .co-mynd-flis.med,.co-mynd .co-mynd-flis.med .co-mynd-vefja', 'background:#fff!important'),
    // 2b) Agnar 24.09 („move 2 boxes under the 2 boxes on the right"): reitasvæðið í hægri dálkinn, undir loftmynd og
    //     tökkunum tveimur — athugasemdin fyllir vinstri dálkinn á móti.
    // 24.09 14:11 (Agnar: „to empty space on the left now … have it even, afsláttur box only 50% wide and teikningar"):
    // reitirnir vinstra megin undir athugasemdinni, tveir í röð; loftmynd + takkar hægra megin.
    // 25.09.2026 (Agnar, skjámynd með örvum): „switch the places of texti and the other boxes."
    // Athugasemdin sat MILLI heimilisfangsins og upplýsingagrindarinnar; nú fer grindin upp að
    // loftmyndinni (hæðir þeirra passa: 110 px á móti 150) og athugasemdin niður við takkana
    // (36 px á móti 40). Sama röð og á öðrum fyrirtækjasíðum.
    r('.co-banner', 'grid-template-areas:"id id" "facts mynd" "bupp mynd" "top top" "note knappar"!important;grid-template-rows:auto auto auto auto 1fr!important;align-items:start!important'),   // 25.10.2026: „top" = lína með helstu upplýsingum (485: bygging + búnaður sbr. teikningum)
    r('.co-bupp', 'grid-area:bupp!important;margin:0 0 0 12px!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;align-items:stretch!important'),
    r('.co-bupp ._bupp-lina', 'min-width:0!important'),
    r('.co-bupp .b411-oskrad', 'grid-column:1 / -1!important'),
    // 02.10.2026 (Agnar, skjámynd af Heimaleigu: „compact the heimaleiga better. Many full page white lines with few
    // letters. Can you reorganize it"): grindin er nú FJÓRIR dálkar. Hópar sem lögðu fullbreiðar línur hver undir aðra
    // (._serupp 432-seruppdrattir, ._fasteign 432-fasteign-facts) verða display:contents, svo línurnar þeirra raðast beint
    // í grindina: Hæðir · Kjallari · Jarðhæð · Afsláttur á EINNI línu, Séruppdrættir ¾ með Skráningartöflur við hliðina,
    // Tillaga og Teikningar hálf hvor. Aðrar línur (opið „Fleiri upplýsingar") tvær í röð eins og áður. `dense` fyllir göt.
    // Engin hnútur færður — aðeins CSS; 363/432 teikna áfram sín hólf.
    r('.co-bupp', 'grid-template-columns:repeat(4,minmax(0,1fr))!important;grid-auto-flow:row dense!important'),
    r('.co-bupp > ._bupp-lina', 'grid-column:span 2!important'),
    r('.co-bupp > ._serupp,.co-bupp > ._fasteign', 'display:contents!important'),
    r('.co-bupp ._serupp > ._bupp-lina', 'grid-column:span 1!important'),
    r('.co-bupp ._serupp > ._bupp-lina:first-child', 'grid-column:span 3!important'),
    r('.co-bupp ._serupp > ._bupp-lina:only-child', 'grid-column:1 / -1!important'),
    r('.co-bupp ._fasteign > ._bupp-lina', 'grid-column:span 1!important'),
    r('.co-bupp ._fasteign > ._bupp-lina:only-child', 'grid-column:span 2!important'),
    r('.co-bupp > ._bupp-lina:has(._bupp-afsl)', 'grid-column:span 1!important'),
    // 12.10.2026 (hopp): „Teikningar · Sæki…" (363, meðan teikningar eru sóttar) tekur heila línu — svarið fyllir hana
    // oftast með Tillögu + Teikningum (mælt á 6 af 6). Hálf lína hleypti Hús-línunni upp við hliðina á henni (dense) og
    // Tillagan ýtti henni svo aftur niður: borðinn óx um 38–54 px eftir ~1 s.
    r('.co-bupp > ._bupp-lina._bupp-teikn-saekir', 'grid-column:1 / -1!important'),
    // 12.10.2026: „Sækja fasteignaupplýsingar" (432) var hvítur texti (gerður fyrir dökka borðann) á hvítri línu — ósýnilegur
    r('.co-bupp button._fasteign-takki', 'color:#3a4250!important'),
    r('.co-bupp button._fasteign-takki:hover', 'color:#141822!important'),
    r('.co-bupp ._bupp-lina > ._fasteign-gildi,.co-bupp ._bupp-lina > ._bupp-afsl,.co-bupp ._serupp-lina > ._serupp-inn', 'min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important'),
    r('.b405-knappar', 'grid-area:knappar!important;margin:0 12px 0 0!important;flex-wrap:wrap!important;align-self:start!important'),
    // 12.10.2026: myndadálkurinn er 428 px — takkaröðin brotnar ALDREI (seinni línan kom ~1,3 s eftir opnun þegar
    // teikningarofinn (405) bættist við: +48 px hopp). Rofinn er þéttur (ör + fjöldi); takkar mega styttast með „…".
    r('.b405-knappar', 'flex-wrap:nowrap!important'),
    r('.b405-knappar > *', 'min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important'),
    r('.b405-knappar > *:not(#b405-fpt)', 'flex:1 1 auto!important;padding-left:10px!important;padding-right:10px!important'),
    r('.b405-knappar #b405-fpt', 'flex:0 0 auto!important;padding:0 10px!important;gap:4px!important'),
    r('.b405-knappar #b405-fpt .b405-fpt-t', 'display:none!important'),
    r('.b405-knappar #b405-fpt .b405-fpt-n', 'font-family:' + MONO + ';font-size:11.5px;font-weight:700'),
    r('.co-mynd', 'align-self:stretch!important'),
    r('.co-banner-right', 'grid-area:note!important;align-self:start!important'),
    // 2) reitirnir: þéttar línur hlið við hlið, tómir faldir meðan lokað er
    r('.co-bupp ._bupp-lina', 'min-height:32px!important;padding:3px 10px!important;gap:8px!important'),
    r('.co-bupp._bupp-thjappad ._bupp-lina._bupp-tomt', 'display:none!important'),
    r('.co-bupp ._bupp-lina._bupp-tomt', 'background:transparent!important;box-shadow:inset 0 0 0 1px rgba(20,24,34,.16)!important;outline:1px dashed rgba(20,24,34,.22);outline-offset:-1px'),
    r('.co-bupp ._bupp-innri', 'justify-content:flex-start!important'),
    r('.co-bupp .b411-oskrad', 'flex:1 1 100%!important;display:flex!important;align-items:center;gap:8px;min-height:32px;padding:0 6px 0 10px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(20,24,34,.16);outline:1px dashed rgba(20,24,34,.26);outline-offset:-1px;font-size:12.5px;color:#525b6b;min-width:0'),
    r('.co-bupp .b411-oskrad > b', 'font-family:' + MONO + ';font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#3a4250;flex:none'),
    r('.co-bupp .b411-oskrad > span', 'flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'),
    r('.co-bupp:not(._bupp-thjappad) .b411-oskrad > span', 'opacity:.55'),
    r('.co-bupp .b411-oskrad ._bupp-vixl', 'display:inline-flex!important;align-items:center;height:26px!important;padding:0 10px!important;margin:0!important;border:1px dashed rgba(20,24,34,.35)!important;border-radius:7px!important;background:transparent!important;box-shadow:none!important;color:#3a4250!important;font-size:12px!important;font-weight:600!important;white-space:nowrap;flex:none'),
    r('.co-bupp > ._bupp-vixl', 'display:none!important'),   // takkinn utan línunnar (augnablikið áður en hann er færður)
    // „Greining" (452) — sama stærð og stíll og „+ Fleiri upplýsingar", lítið stækkunarglerstákn; utan línunnar (engin auð lína) stakur
    r('.co-bupp .b411-oskrad ._gr-profil-takki,.co-bupp > ._gr-profil-takki', 'display:inline-flex!important;align-items:center;gap:5px;height:26px!important;min-height:0!important;width:auto!important;min-width:0!important;padding:0 10px!important;margin:0!important;border:1px dashed rgba(20,24,34,.35)!important;border-radius:7px!important;background:transparent!important;box-shadow:none!important;color:#3a4250!important;font-size:12px!important;font-weight:600!important;text-decoration:none!important;white-space:nowrap;flex:none;cursor:pointer'),
    r('.co-bupp .b411-oskrad ._gr-profil-takki:hover,.co-bupp > ._gr-profil-takki:hover', 'border-style:solid!important;color:#141822!important'),
    r('.co-bupp > ._gr-profil-takki', 'grid-column:1 / -1!important;justify-self:start!important;align-self:start!important'),
    // 3) athugasemdin: ein lína sem vex
    r('.co-banner-right', 'gap:4px!important'),
    r('.co-banner-right .co-banner-note', 'flex:none!important;min-height:36px!important;height:36px;line-height:' + LINA_H + 'px!important;padding:7px 10px!important;resize:none!important;overflow:hidden!important;box-sizing:border-box!important;transition:none!important'),
    r('.co-banner-right .co-banner-note.b411-opin', 'overflow:auto!important'),
    r('.co-banner-right .b411-meira', 'align-self:flex-end;height:22px;padding:0 8px;border:0;border-radius:5px;background:transparent;color:#525b6b;font-family:' + MONO + ';font-size:11px;font-weight:700;cursor:pointer;display:none'),
    r('.co-banner-right .b411-meira.syna', 'display:inline-flex;align-items:center;gap:4px'),
    // 5) Samskipti þétt: haus 56 px, tölur sem plötur á einni línu, nýjasta uppfærslan ein lína; „Meira" opnar allt
    // 24.09.2026: hýsillinn (286) stendur tómur í ~1 s áður en kortið kemur (159 px) — frátekið pláss svo Úttektin hoppi ekki niður
    r('._samskipti-host', 'min-height:240px'),
    r('._samskipti-host ._skx-hledur', 'max-height:240px!important;overflow:hidden!important;box-sizing:border-box!important'),   // beinagrindin (286) var 279 px → kortið 159 px: 120 px hopp
    // 12.10.2026 (hopp): kortið er nú 280–290 px þegar félagið á póst („Nýjasta uppfærsla", 5 af 6 mældum) og 240 px annars.
    // Beinagrindin er því 280 px — algengasta lokahæðin — svo kortið stækkar ekki um 40–50 px eftir ~2 s.
    r('._samskipti-host ._skx-hledur', 'height:280px!important;max-height:280px!important'),
    r('.card._samskipti-card:not(.b411-opid) ', 'padding:0 0 8px!important;gap:6px!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head', 'padding:5px 12px!important;min-height:0!important;display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;align-items:center!important;gap:14px!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-acts', 'margin-left:auto!important;display:flex!important;flex-wrap:nowrap!important;flex:none!important;gap:6px!important;align-items:center!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-acts button', 'white-space:nowrap!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-title', 'white-space:nowrap!important;flex:none!important;line-height:1!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head .b405-talning', 'flex:none!important;margin:0!important;order:1!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-title', 'order:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-acts', 'order:2!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-title', 'font-size:11px!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head .b405-talning', 'gap:6px!important;align-items:baseline!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head .b405-talning .tala', 'font-size:18px!important;line-height:1!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head .b405-talning .tlabel', 'font-size:12px!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-head ._skx-acts button', 'height:28px!important;padding:0 10px!important;font-size:12px!important'),
    r('.card._samskipti-card:not(.b411-opid) ._smx-strip', 'min-height:26px!important;padding:0 14px!important;margin:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._smx-strip ._smx-imp', 'height:26px!important;padding:0 8px!important;font-size:11.5px!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-tiles', 'display:flex!important;flex-wrap:wrap!important;gap:8px!important;padding:0 14px!important;margin:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-tile', 'flex:1 1 170px!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;justify-content:center!important;gap:2px!important;min-height:62px!important;height:auto!important;padding:8px 14px!important;margin:0!important'),   // 24.09: „stækka samskiptaboxin aftur" — tveggja lína spjöld sem fylla breiddina
    r('.card._samskipti-card:not(.b411-opid) ._skx-tile > b', 'font-family:' + MONO + '!important;font-size:10.5px!important;font-weight:700!important;letter-spacing:.08em!important;text-transform:uppercase!important;color:#525b6b!important;margin:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-tile > span', 'font-size:16px!important;font-weight:700!important;margin:0!important;line-height:1.2!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-tile > small', 'font-size:12px!important;margin:0!important;white-space:nowrap!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-lbl:not(._ssk-full ._skx-lbl)', 'display:none!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-nyjast', 'margin:0 14px!important;padding:0!important'),
    // 24.09 (Agnar: „allavega skilaboðin sem koma þarna frá kúnna … sýna alveg 3 línur allavega"): skilaboðin sjálf fá þrjár
    // línur — merkjalína (Frá kúnna · nafn · dags) efst, efnið feitt á næstu, svo allt að þrjár línur af textanum (line-clamp).
    r('.card._samskipti-card:not(.b411-opid) ._skx-nyjast ._skx-rod-inni', 'display:flex!important;flex-wrap:wrap!important;align-items:flex-start!important;gap:3px 12px!important;min-height:0!important;padding:10px 16px 12px!important;overflow:hidden!important;font-size:14px!important;line-height:1.4!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-nyjast ._skx-meta', 'flex:1 1 100%!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;margin:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-nyjast ._skx-subj', 'flex:1 1 100%!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;font-size:15px!important;font-weight:700!important;margin:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-nyjast ._skx-txt', 'flex:1 1 100%!important;min-width:0!important;white-space:normal!important;display:-webkit-box!important;-webkit-line-clamp:3!important;-webkit-box-orient:vertical!important;overflow:hidden!important;font-size:14px!important;line-height:1.45!important;min-height:calc(1.45em * 3)!important;color:#334155!important;margin:0!important'),
    r('.card._samskipti-card:not(.b411-opid) ._skx-nyjast ._ssk-body', 'display:none!important'),
    r('.card._samskipti-card:not(.b411-opid) ._ssk-note,.card._samskipti-card:not(.b411-opid) ._skx-pts', 'display:none!important'),
    r('.card._samskipti-card .b411-samsk-meira', 'height:28px;padding:0 10px;border-radius:7px;border:1px dashed rgba(255,255,255,.35);background:transparent;color:#d5dbe6;font-family:' + MONO + ';font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:4px')
  ].join('\n');
  var st = document.createElement('style'); st.id = 'thett-411'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  function scope() {
    var h = document.documentElement;
    return h.getAttribute('data-thm-preset') === 'brunastal' && h.getAttribute('data-viewmode') !== 'mobile' && !h.classList.contains('slokk-phone-dev') && !(document.body && document.body.classList.contains('appmode'));
  }
  function txt(e) { return String((e && e.textContent) || '').replace(/\s+/g, ' ').trim(); }

  // ── 2) strikaða „Óskráð"-línan — endurgerð í hverju tifi (363 skrifar hólfið upp á nýtt) ──
  function oskrad(box) {
    var tom = Array.prototype.slice.call(box.querySelectorAll('._bupp-lina._bupp-tomt'));
    var vixl = box.querySelector('._bupp-vixl');
    var lina = box.querySelector(':scope > .b411-oskrad');
    var gr = box.querySelector('._gr-profil-takki');   // „Greining" (363/452) fylgir víxltakkanum, beint á undan honum
    if (!tom.length) { if (lina) { if (gr && lina.contains(gr)) box.appendChild(gr); if (vixl && lina.contains(vixl)) box.appendChild(vixl); lina.remove(); } return; }
    if (!lina) {
      lina = document.createElement('div'); lina.className = 'b411-oskrad';
      lina.innerHTML = '<b>Óskráð</b><span></span>';
      box.appendChild(lina);
    }
    var nofn = tom.map(function (l) { return txt(l.querySelector('._bupp-merki')) || txt(l).slice(0, 14); }).filter(Boolean).join(' · ');
    var sp = lina.querySelector('span'); if (sp && sp.textContent !== nofn) sp.textContent = nofn;
    if (vixl && vixl.parentElement !== lina) lina.appendChild(vixl);     // sami takki, sama hlustun (363)
    if (gr && vixl && (gr.parentElement !== lina || gr.nextElementSibling !== vixl)) lina.insertBefore(gr, vixl);
    if (box.lastElementChild !== lina) box.appendChild(lina);
  }

  // ── 3) athugasemdin vex með textanum upp í 5 línur; meira/minna þar fyrir ofan ──
  // 12.10.2026 (afköst): fit skrifar hæð, LES scrollHeight og skrifar aftur — hver lestur þvingar útlit alls prófílsins.
  // Tifið kallaði það við HVERJA DOM-breytingu í #companies-main: 19–22 sinnum við eina opnun, ~80–120 ms hvert
  // (1,7–2,2 s á Brynju, Hátúni 10 — CPU-prófíll). Hæðin ræðst aðeins af textanum, opið/lokað og breidd reitsins,
  // svo tifið mælir nú aðeins þegar eitthvað af því breyttist: texti/opið með undirskrift, breidd með ResizeObserver
  // (les clientWidth þegar útlitið er þegar reiknað) og letur með document.fonts. input/smellur mæla alltaf.
  function undirskrift(ta) { return ta.value + '\u0001' + ta.classList.contains('b411-opin'); }
  var breiddVakt = window.ResizeObserver ? new ResizeObserver(function (fl) {
    fl.forEach(function (f) { var ta = f.target; if (!ta.isConnected) { breiddVakt.unobserve(ta); return; } if (ta.__b411w !== ta.clientWidth) fit(ta); });
  }) : null;
  function fit(ta) {
    var max = LINA_H * MAX_LINUR + 14;
    var takki = ta.parentElement && ta.parentElement.querySelector('.b411-meira');
    ta.__b411sig = undirskrift(ta);
    ta.style.setProperty('height', '36px', 'important');   // 338/402 setja hæð með !important — inline án important tapar
    var h = ta.value ? ta.scrollHeight : 36;                 // tómur reitur: scrollHeight telur placeholder-textann (2 línur) — ein lína samt
    ta.__b411w = ta.value ? ta.clientWidth : -1;             // útlitið var reiknað rétt í þessu (scrollHeight) — lesturinn kostar ekkert
    var opin = ta.classList.contains('b411-opin');
    if (h <= max) {
      ta.style.setProperty('height', Math.max(36, h) + 'px', 'important');
      if (takki) takki.classList.remove('syna');
    } else {
      ta.style.setProperty('height', (opin ? h : max) + 'px', 'important');
      if (takki) {
        var linur = Math.round((h - 14) / LINA_H);
        takki.textContent = opin ? '⌃ Minna' : '⌄ Sýna allt · ' + linur + ' línur';
        takki.classList.add('syna');
      }
    }
  }
  function note(ta) {
    if (ta.__b411) { if (ta.__b411sig !== undirskrift(ta) || !ta.style.getPropertyValue('height')) fit(ta); return; }
    ta.__b411 = true;
    if (breiddVakt) breiddVakt.observe(ta);
    ta.rows = 1;
    var p = ta.parentElement;
    if (p && !p.querySelector('.b411-meira')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'b411-meira'; b.textContent = '⌄ Sýna allt';
      b.addEventListener('click', function () { ta.classList.toggle('b411-opin'); fit(ta); });
      if (ta.nextSibling) p.insertBefore(b, ta.nextSibling); else p.appendChild(b);
    }
    ta.addEventListener('input', function () { fit(ta); });
    fit(ta);
  }

  // ── 5) Samskipti-spjaldið: þétt sjálfgefið, „Meira" opnar allt (valið í Vidmot 'profill.samskOpid', 472 — eitt val fyrir
  //       allar vélar, 15.10.2026; var localStorage samsk_opid, flutt einu sinni) ──
  var SAMSK_LYKILL = 'profill.samskOpid';
  try { if (window.Vidmot) Vidmot.flytja(SAMSK_LYKILL, 'samsk_opid', function (v) { return (v === 1 || v === '1') ? true : (v === 0 || v === '0') ? false : undefined; }); } catch (_) {}
  function samskOpid() { try { return !!(window.Vidmot && Vidmot.lesa(SAMSK_LYKILL, false) === true); } catch (_) { return false; } }
  function samsk(card) {
    var opid = samskOpid();
    // 24.09.2026: þétta útlitið er sjálfgefið í CSS (:not(.b411-opid)) svo kortið málast ALDREI fyrst í fullri hæð (371 px) og
    // skreppur svo saman (159 px) þegar tifið nær því — það var 212 px hopp ~400 ms eftir að 286 teiknaði. Klasinn merkir aðeins OPIÐ.
    if (card.classList.contains('b411-opid') !== opid) card.classList.toggle('b411-opid', opid);
    var acts = card.querySelector('._skx-head ._skx-acts');
    var b = card.querySelector('.b411-samsk-meira');
    if (!b && acts) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'b411-samsk-meira';
      b.addEventListener('click', function () { try { if (window.Vidmot) Vidmot.setja(SAMSK_LYKILL, !samskOpid()); } catch (_) {} tick(); });
      acts.appendChild(b);
    }
    if (b) { var t = opid ? '⌃ Minna' : '⌄ Meira'; if (b.textContent !== t) b.textContent = t; if (acts && b.parentElement !== acts) acts.appendChild(b); }
  }

  var timer = null;
  function tick() {
    if (document.hidden || !scope()) return;
    var main = document.getElementById('companies-main'); if (!main) return;
    Array.prototype.slice.call(main.querySelectorAll('.co-bupp')).forEach(function (box) { try { oskrad(box); } catch (e) { console.error('[411]', e); } });
    Array.prototype.slice.call(main.querySelectorAll('.co-banner-right .co-banner-note')).forEach(function (ta) { try { note(ta); } catch (e) { console.error('[411]', e); } });
    Array.prototype.slice.call(main.querySelectorAll('.card._samskipti-card')).forEach(function (c) { try { samsk(c); } catch (e) { console.error('[411]', e); } });
  }
  function schedule() { if (schedule.inni) return; schedule.inni = true; try { tick(); } finally { schedule.inni = false; } }   // 24.09.2026: vaktin (252) skilar sér í rAF, FYRIR málun — setTimeout héðan lenti EFTIR málun og hrái ramminn sást sem hopp (mælt: 224-listinn 601 → 741 px, valstikan 205 → 154 px). Sama tif, engin millistaða.
  (function watch() {
    var main = document.getElementById('companies-main');
    if (!main) { setTimeout(watch, 500); return; }
    new MutationObserver(function (ms) {
      if (document.hidden) return;
      for (var i = 0; i < ms.length; i++) {
        var t = ms[i].target;
        if (t && (t.id === '_ctc-section' || (t.closest && (t.closest('#_ctc-section') || t.closest('.b411-oskrad,.b411-meira,.b411-samsk-meira'))))) continue;
        schedule(); return;
      }
    }).observe(main, { childList: true, subtree: true });
    tick();
  })();
  setInterval(function () { if (!document.hidden) tick(); }, 1200);
  window.addEventListener('resize', schedule);
  window.Thett411 = { tick: schedule, samskVixla: function () { try { if (window.Vidmot) Vidmot.setja(SAMSK_LYKILL, !samskOpid()); } catch (_) {} tick(); } };   // 29.11.2026: samskVixla — bein köllun úr 500   // 12.10.2026: 453 kallar strax við teikningu borðans
  // Breytt letur brýtur línur öðruvísi án þess að breiddin breytist — undirskriftin hreinsuð svo næsta tif mælir aftur.
  // Án ResizeObserver gerir stærðarbreyting gluggans það sama.
  function endurmaela() { var m = document.getElementById('companies-main'); if (!m) return; Array.prototype.forEach.call(m.querySelectorAll('.co-banner-note'), function (ta) { ta.__b411sig = null; }); schedule(); }
  try { if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', endurmaela); } catch (_) {}
  if (!breiddVakt) window.addEventListener('resize', endurmaela);
})();
