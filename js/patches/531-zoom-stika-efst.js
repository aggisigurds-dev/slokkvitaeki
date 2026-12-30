/* === SÍÐUSTÆRÐ · ALLTAF SÝNILEG STIKA EFST + VISTA-TAKKI (25.11.2026) ======================
 *
 * Agnar 25.11.2026: „Ég vill allavega geta alltaf breytt efst uppi zoominu. Ýtt á vista svo það
 * haldist þannig næst líka."
 *
 * Stærðin sjálf (patch 333) er óbreytt — þetta er aðeins stjórntæki ofan á hana:
 *
 *   [ −  85 %  + ]  [ Vista ]
 *
 * efst til hægri, undir borðanum (eða app-hausnum), á HVERRI síðu í símaham. − og + sýna nýju
 * stærðina STRAX en vista hana ekki (AppPageZoom.prufa), svo hægt sé að máta. Vista-takkinn
 * lifnar við um leið og eitthvað er ómáta og skrifar þá stærðina á þjóninn (AppPageZoom.setS),
 * svo hún gildi næst þegar síðan er opnuð — í öllum vélum, eins og reglan segir (15.10.2026).
 *
 * Talan á stikunni opnar gamla blaðið („Stærð og útlit", 333) fyrir sleðann, forstillingarnar,
 * festinguna og listann yfir vistaðar síður. Ekkert af því er tvítekið hér.
 *
 * SAMANBROTIN í eina pillu þar til snert er á henni. Fyrsta útgáfan stóð alltaf opin og huldi þá
 * efsta takkann á síðunni undir (mælt á Sölu: „Skanna" hvarf undir Vista-takkann). Pillan sýnir
 * töluna, opnast við snertingu, og lokast aftur eftir 6 sekúndur — þó ALDREI á meðan óvistuð
 * breyting bíður, því þá þarf Vista-takkinn að vera innan seilingar. Aa-hnappur 333 er falinn á
 * meðan stikan er uppi: tvö tól fyrir sama hlutinn á sama stað eru verri en eitt.
 *
 * ÞRENNT SEM ER VARIÐ:
 *   1. Forskoðun er TÍMABUNDIN. Sé farið á aðra síðu án þess að vista er hún hreinsuð strax
 *      (prufa(null)) — annars erfði næsta síða stærð sem enginn bað um.
 *   2. „Vistað ✓" birtist EKKI fyrr en þjónninn hefur staðfest (AppPageZoom.uppruni() verður
 *      'vistad'). Stikan segir „Vista…" á meðan. Óstaðfest vistun er ekki vistun.
 *   3. Stikan býr á <body>, ALDREI inni í .view — allt þar inni er margfaldað með zoom-inu
 *      sem hún á að stjórna og hún myndi þá minnka með því sem hún er að laga.
 * ========================================================================================== */
(() => {
  if (window.__zoomStika531) return;
  window.__zoomStika531 = true;

  const ID = '_zs-stika';
  const STIL = '_zs-stil';
  const SKREF = 0.05, MIN = 0.3, MAX = 1.6;
  const GULL = '#d9b762';
  const MALMUR = 'linear-gradient(180deg,#2d3037 0%,#1b1d22 55%,#141519 100%)';
  const SILFUR = 'linear-gradient(180deg,#fbfcfd 0%,#e3e7ec 52%,#cdd3da 100%)';
  const SANS = "'IBM Plex Sans',-apple-system,'Segoe UI',Roboto,sans-serif";
  const DISP = "'Playfair Display',Georgia,serif";

  let opin = false;         // pillan útflett (− % + Vista)
  let lokaTif = null;
  let forskodun = null;     // stærð sem er mátuð en óvistuð
  let sidasti = null;       // lykill síðunnar sem forskoðunin á við
  let stada = '';           // '' | 'vista' | 'vistad' | 'villa'
  let stadaTif = null;

  const Z = () => window.AppPageZoom || null;
  const klemma = s => Math.max(MIN, Math.min(MAX, Math.round(s * 100) / 100));

  const PILLA_KEY = 'slokk_zs_pilla';   // eldra val eins tækis, aðeins lesið sem upphafsgildi
  function pillaVirk() {
    try {
      const gamalt = localStorage.getItem(PILLA_KEY) || 'off';
      return (window.Vidmot ? Vidmot.lesaTaeki('zoom.pilla', gamalt) : gamalt) === 'on';
    } catch (_) { return false; }
  }
  window.ZoomStika531 = {
    isPillaOn: pillaVirk,
    setPillaOn: on => {
      if (window.Vidmot) Vidmot.setjaTaeki('zoom.pilla', on ? 'on' : 'off');
      opin = false;
      teikna();
    },
    sync: () => teikna()
  };

  function virkt() {
    try {
      if (!pillaVirk()) return false;
      if (document.body && document.body.classList.contains('appmode')) return true;
      return document.documentElement.getAttribute('data-viewmode') === 'mobile';
    } catch (_) { return false; }
  }
  function synilegt(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return !!(r.width && r.height) && getComputedStyle(el).visibility !== 'hidden';
  }

  function stil() {
    if (document.getElementById(STIL)) return;
    const s = document.createElement('style');
    s.id = STIL;
    s.textContent = [
      '#' + ID + '{position:fixed;right:8px;top:var(--zs-top,8px);z-index:2147483599;display:none;',
      'align-items:center;gap:6px;font-family:' + SANS + ';-webkit-tap-highlight-color:transparent}',
      '#' + ID + '.synt{display:flex}',
      'body.appmode #' + ID + '{display:none!important}',
      '#' + ID + ' .zs-pilla{min-width:46px;height:30px;padding:0 10px;border-radius:8px;border:1px solid #000;',
      'background:' + MALMUR + ';color:#f6e7b8;font:800 13px/28px ' + DISP + ';',
      'font-variant-numeric:lining-nums tabular-nums;position:relative;',
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px -6px rgba(0,0,0,.6)}',
      '#' + ID + ' .zs-pilla.omata::after{content:"";position:absolute;top:3px;right:3px;width:7px;height:7px;',
      'border-radius:50%;background:' + GULL + '}',
      '#' + ID + '.opin .zs-pilla{display:none}',
      '#' + ID + ':not(.opin) .zs-hop,#' + ID + ':not(.opin) .zs-v{display:none}',
      // (Aa-hnappur 333 er falinn i JS, ekki her: regla med haerri serhaefni og !important
      //  annars stadar i simapotchunum vann yfir '#_sz-aa{display:none!important}' - maelt 25.11.2026.)
      '#' + ID + ' .zs-hop{display:flex;align-items:center;border-radius:8px;border:1px solid #000;',
      'background:' + MALMUR + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 4px 12px -6px rgba(0,0,0,.6);overflow:hidden}',
      '#' + ID + ' button{font-family:' + SANS + ';cursor:pointer;touch-action:manipulation;border:0;background:none}',
      '#' + ID + ' .zs-pm{width:34px;height:30px;color:' + GULL + ';font:700 18px/1 ' + SANS + '}',
      '#' + ID + ' .zs-pm:active{background:rgba(217,183,98,.18)}',
      '#' + ID + ' .zs-tala{min-width:46px;height:30px;color:#f6e7b8;font:800 13px/30px ' + DISP + ';',
      'font-variant-numeric:lining-nums tabular-nums;border-left:1px solid rgba(217,183,98,.3);',
      'border-right:1px solid rgba(217,183,98,.3)}',
      '#' + ID + ' .zs-v{height:30px;padding:0 11px;border-radius:8px;border:1px solid #000;',
      'background:rgba(255,255,255,.07);color:#9aa1ab;font:700 12px/28px ' + SANS + ';letter-spacing:.02em}',
      '#' + ID + ' .zs-v.omata{background:' + SILFUR + ';color:#1f2530;box-shadow:inset 0 1px 0 #fff,0 2px 4px -2px rgba(0,0,0,.6)}',
      '#' + ID + ' .zs-v.ok{background:#1f6b45;border-color:#0d3f27;color:#eafff3}',
      '#' + ID + ' .zs-v.villa{background:#7f1d1d;border-color:#450a0a;color:#ffe4e4}'
    ].join('');
    document.head.appendChild(s);
  }

  function nuS() {
    const z = Z();
    if (forskodun != null) return forskodun;
    try { return z && z.getS ? z.getS() : 1; } catch (_) { return 1; }
  }

  function breyta(att) {
    const z = Z(); if (!z) return;
    forskodun = klemma(nuS() + att * SKREF);
    sidasti = z.lykill ? z.lykill() : null;
    stada = '';
    try { z.prufa(forskodun); } catch (_) {}
    teikna();
  }

  function hreinsaForskodun() {
    if (forskodun == null) return;
    forskodun = null; sidasti = null;
    try { const z = Z(); if (z && z.prufa) z.prufa(null); } catch (_) {}
  }

  function vista() {
    const z = Z(); if (!z || forskodun == null) return;
    const s = forskodun;
    forskodun = null; sidasti = null;
    stada = 'vista';
    teikna();
    try { z.prufa(null); } catch (_) {}
    try { z.setS(s); } catch (_) { stada = 'villa'; teikna(); return; }
    // „Vistað" aðeins þegar þjónninn hefur staðfest — 333 skiptir uppruna í 'vistad' við svarið.
    clearInterval(stadaTif);
    let beid = 0;
    stadaTif = setInterval(() => {
      let u = '';
      try { u = z.uppruni ? z.uppruni() : ''; } catch (_) {}
      if (u === 'vistad') { clearInterval(stadaTif); stada = 'vistad'; teikna(); setTimeout(() => { if (stada === 'vistad') { stada = ''; opin = false; teikna(); } }, 2200); }
      else if (++beid > 24) { clearInterval(stadaTif); stada = 'villa'; teikna(); }
    }, 250);
  }

  // Lokast eftir 6 sek adgerdaleysi - en ALDREI medan ovistud breyting bidur.
  function fresta() {
    clearTimeout(lokaTif);
    lokaTif = setTimeout(() => {
      if (forskodun != null || stada === 'vista') { fresta(); return; }
      opin = false; teikna();
    }, 6000);
  }

  function byggja() {
    const el = document.createElement('div');
    el.id = ID;
    el.innerHTML =
      '<button type="button" class="zs-pilla" data-zs="opna" aria-label="Stærð síðunnar">100%</button>' +
      '<span class="zs-hop">' +
        '<button type="button" class="zs-pm" data-zs="-" aria-label="Minnka síðuna">−</button>' +
        '<button type="button" class="zs-tala" data-zs="blad" aria-label="Stærð og útlit">100%</button>' +
        '<button type="button" class="zs-pm" data-zs="+" aria-label="Stækka síðuna">+</button>' +
      '</span>' +
      '<button type="button" class="zs-v" data-zs="vista">Vista</button>';
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-zs]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const a = b.getAttribute('data-zs');
      if (a === 'opna') { opin = true; teikna(); fresta(); return; }
      if (a === '-') breyta(-1);
      else if (a === '+') breyta(1);
      else if (a === 'vista') vista();
      else { const z = Z(); if (z && z.vixla) z.vixla(); }
      fresta();
    });
    document.body.appendChild(el);
    return el;
  }

  /* Pillan víkur fyrir opnum glugga. Mælt 27.11.2026: ritilgluggi Vara (#vorur-modal,
     z-index 10000, fyllir skjáinn í símaham) fékk pilluna ofan á titilinn sinn — hún er
     position:fixed á <body> eins og glugginn sjálfur. Prófað á EIGINLEIKUM (fixed +
     z-index ≥ 900 + þekur meirihluta skjásins), ekki á auðkenni eins gluggans, svo
     næsti gluggi sem einhver skrifar erfi vörnina. */
  function yfirlagOpid() {
    try {
      const vw = innerWidth, vh = innerHeight;
      const born = document.body.children;
      for (let i = 0; i < born.length; i++) {
        const e = born[i];
        if (e.id === ID) continue;
        const st = getComputedStyle(e);
        if (st.position !== 'fixed' || st.display === 'none' || st.visibility === 'hidden') continue;
        if ((parseInt(st.zIndex, 10) || 0) < 900) continue;
        if (st.pointerEvents === 'none' || parseFloat(st.opacity) < 0.1) continue;
        const r = e.getBoundingClientRect();
        // Maelt a SKORUN vid vidmotid, ekki a staerd kassans: lokada nav-skufflan
        // (#…, z 9000, 260x844) situr a translateX(-260) og er ALLTAF jafn stor.
        // Fyrsta utgafan taldi hana opid yfirlag og pillan birtist hvergi (maelt
        // 27.11.2026: #_zs-stika var ekki til a #vorur).
        const bw = Math.min(r.right, vw) - Math.max(r.left, 0);
        const bh = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        if (bw >= vw * 0.6 && bh >= vh * 0.5) return true;
      }
    } catch (_) {}
    return false;
  }

  // Snertir DOM AÐEINS þegar gildið er raunverulega annað (reglan um tvo pappa, CLAUDE.md).
  function teikna() {
    if (!document.body) return;
    const syna = virkt() && !!Z() && !yfirlagOpid();
    let el = document.getElementById(ID);
    if (!el) { if (!syna) return; stil(); el = byggja(); }
    if (el.classList.contains('synt') !== syna) el.classList.toggle('synt', syna);
    if (!syna) return;

    // Forskoðun fylgir EKKI yfir á aðra síðu.
    const z = Z();
    const lykill = z && z.lykill ? z.lykill() : null;
    if (forskodun != null && sidasti && lykill !== sidasti) { hreinsaForskodun(); stada = ''; }

    const tala = Math.round(nuS() * 100) + '%';
    const t = el.querySelector('.zs-tala');
    if (t && t.textContent !== tala) t.textContent = tala;
    const pilla = el.querySelector('.zs-pilla');
    if (pilla) {
      if (pilla.textContent !== tala) pilla.textContent = tala;
      pilla.classList.toggle('omata', forskodun != null);
    }
    if (el.classList.contains('opin') !== opin) el.classList.toggle('opin', opin);

    const v = el.querySelector('.zs-v');
    if (v) {
      const omata = forskodun != null;
      const texti = stada === 'vista' ? 'Vista…' : stada === 'vistad' ? '✓ Vistað' : stada === 'villa' ? 'Villa' : 'Vista';
      if (v.textContent !== texti) v.textContent = texti;
      v.classList.toggle('omata', omata && !stada);
      v.classList.toggle('ok', stada === 'vistad');
      v.classList.toggle('villa', stada === 'villa');
      const slokkt = !omata && !stada;
      if (v.disabled !== slokkt) v.disabled = slokkt;
    }

    // Eitt tol fyrir sama hlutinn: Aa-hnappur 333 vikur medan stikan er uppi (talan opnar sama blad).
    // Endurheimtur strax og stikan hverfur, svo bladid tapist aldrei.
    // ATH: venjulegur inline-still dugar EKKI - regla med !important i simapotchunum vinnur
    // lika yfir hann (maelt 25.11.2026). Inline MED forgangi er thad eina sem byrgir hana.
    const aaBtn = document.getElementById('_sz-aa');
    if (aaBtn) {
      const nuna = aaBtn.style.getPropertyValue('display');
      if (syna && nuna !== 'none') aaBtn.style.setProperty('display', 'none', 'important');
      else if (!syna && nuna) aaBtn.style.removeProperty('display');
    }

    // Sama stadsetningarregla og Aa-hnappur 333 notadi: i appham undir app-hausnum, annars
    // undir bordanum, annars 8 px fra toppi - thar sem hann sat adur og Agnar er vanur ad
    // leita ad honum. (Fyrri utgafa setti hana undir haus appsins lika i vafra og hun lenti
    // tha ofan a efstu rod sidunnar - "Skanna" a Solu.)
    // STADSETNING. Reiknud ut fra SAMANBROTNU pillunni (50 px) - hun er thad sem stendur
    // uppi allan timann; utflett stika ma skyggja a i þær 6 sekundur sem hun er opin.
    // Í appham: undir app-hausnum. Annars: undir litla samanbrots-takkanum ("▴") efst til
    // haegri, sem er eini fasti punkturinn thar uppi. Svo faerist hun til vinstri thangad til
    // hun skarast ekki vid neinn smellanlegan hlut (maelt, ekki agiskad: thrjar tilraunir).
    const erApp = !!(document.body && document.body.classList.contains('appmode'));
    const hdr = document.getElementById('_app-hdr');
    const mini = document.querySelector('.bb-mini');
    let top = 8;
    if (erApp && synilegt(hdr)) top = Math.round(hdr.getBoundingClientRect().bottom + 6);
    else if (synilegt(mini)) top = Math.max(8, Math.round(mini.getBoundingClientRect().bottom + 4));

    // 27.11.2026: a 390 px er BORDINN efst ALVEG fullur — hamborgari (10-50),
    // logo (59-155), hamtakkarnir (160-290), birtuskil (300-350), ^ (355-385).
    // Fyrsta utgafan leitadi ad lareltu plassi OG settist tha ofan a logoid
    // (maelt: pilla 133-183, div.bb-logo 59-155). Thad er ekkert lareltt plass:
    // pillan fer UNDIR bordann i stad thess ad troda ser inn i hann.
    try {
      const bann = document.getElementById('bstal-banner') || document.querySelector('.bb-face');
      if (bann && synilegt(bann)) {
        const bb = bann.getBoundingClientRect();
        if (bb.height > 20 && top < bb.bottom) top = Math.round(bb.bottom + 6);
      }
    } catch (_) {}

    // 03.12.2026 (Agnar skjáskot: útflett stikan „− 85% + Vista" skaraðist við titil fyrirtækis
    // — t.d. „Center Hótel - Miðgarður" í h1.p2-nafn — og klipptist af vinstri brún skjásins
    // á viðhengjaskjánum). TVÆR rætur, mældar í símahermi 375px breidd á #company/192:
    //   1. BREIDD var FÖST 50px í árekstrarútreikningnum, sama hvort stikan var samanbrotin
    //      (raunbreidd ~50px) eða útflett (mælt raunbreidd 175px) — svo víkjunin reiknaði með
    //      allt of litlum kassa þegar útflett, og ýtti henni ekki nógu langt til vinstri.
    //   2. Fyrirtækjatitillinn (h1.p2-nafn) var ekki í listanum sem á að „sjást" — aðeins
    //      haus-logo/takkar voru vardir, ekki titill síðunnar sjálfrar fyrir neðan borðann.
    // Mælt FYRIR: h1.p2-nafn rect {top:108,left:84,right:350} skaraðist beint við stikuna
    // {top:90,left:192,right:367} — overlap=true.
    // Titill er oftast því sem næst jafn breiður og skjárinn — hliðarvíkjun (haegri-lykkjan
    // fyrir neðan) dugar þá ekki, hún myndi bara enda í „ekkert pláss" og skila sér aftur í
    // overlap. Því er titillinn hreinsaður LÓÐRÉTT fyrst: finnur hvort einhver h1/h2/h3 er í
    // sömu hæð og stikan myndi lenda í, og ýtir toppnum niður fyrir hann ef svo er.
    const BREIDD = opin ? Math.max(el.offsetWidth || 0, 150) : 50, HAED = 32;
    document.querySelectorAll('h1,h2,h3').forEach(h => {
      if (el.contains(h)) return;
      const r = h.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.right < innerWidth - BREIDD - 8 || r.bottom < top || r.top > top + HAED) return;
      top = Math.round(r.bottom + 6);
    });
    let haegri = 8;
    for (let n = 0; n < 3; n++) {
      const kassi = { t: top, b: top + HAED, l: innerWidth - haegri - BREIDD, r: innerWidth - haegri };
      let min = null;
      // 27.11.2026: logoid og nafn fyrirtaekisins eru ekki smellanleg, svo fyrsta
      // utgafan ta pilluna ofan a „Brunaholf" (maelt i hermi 390 px). Merkin eru
      // tekin med i listann thott enginn smelli a thau — thau eiga ad sjast.
      document.querySelectorAll('button,a[href],input,select,[role="button"],h1,h2,h3,' +
        '.app-header__brand,.app-header__title,.bb-brand,.app-logo,[class*="logo"]').forEach(e => {
        if (el.contains(e)) return;
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) return;
        if (r.right < kassi.l || r.left > kassi.r || r.bottom < kassi.t || r.top > kassi.b) return;
        if (min === null || r.left < min) min = r.left;
      });
      if (min === null) break;
      haegri = Math.round(innerWidth - min + 6);
      if (haegri > innerWidth - BREIDD - 8) { haegri = 8; break; }   // ekkert plass: aftur til haegri
    }

    const stilla = (n, v2) => { if (el.style.getPropertyValue(n) !== v2) el.style.setProperty(n, v2); };
    stilla('--zs-top', top + 'px');
    stilla('right', haegri + 'px');
  }

  function raesa() {
    teikna();
    addEventListener('hashchange', () => { hreinsaForskodun(); stada = ''; opin = false; setTimeout(teikna, 60); });
    document.addEventListener('slokk-viewmode', () => setTimeout(teikna, 60));
    new MutationObserver(() => teikna()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-viewmode'] });
    addEventListener('resize', () => teikna());
    // Ódýr púls: teikna() snertir ekkert nema gildi hafi breyst (stærð síðu, haus færst, önnur síða).
    // Gluggar eru hengdir beint a <body>: tha vikur pillan STRAX, ekki eftir 1,2 sek.
    try { new MutationObserver(() => teikna()).observe(document.body, { childList: true }); } catch (_) {}
    setInterval(teikna, 1200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', raesa);
  else raesa();
  console.log('[patch-531] Zoom-stika efst');
})();
