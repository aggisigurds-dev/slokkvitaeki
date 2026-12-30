/* 547 · Viðvaranir áður en skýrsla eða reikningur verður til (03.12.2026)
 *
 * Agnar: „meta hvað óreyndur starfsmaður gæti óvart gert vitlaust eða gleymt að velja, skrá, og setja einhverjar viðvaranir í
 * skýrslugerðarhnappinn og gera reikning hnappinn … litur eða rammi utan um liðina sem stemma ekki eða gleymdist að fylla út …
 * en samt leyfa okkur að hunsa ef reglan er of ströng eða ekki alveg rétt útfærð."
 *
 * EIN leið fyrir öll skýrsluformin (slökkvitæki 129/165, brunakerfi 274, slökkvikerfi 386, úðakerfi 539, stigleiðsla 543, spjaldið 546):
 *
 *   const afram = await Vidvaranir.spyrja('lykill', [{ t: 'Skoðunarmann vantar', el: reitur }, …], { titill, afram });
 *   if (!afram) return;
 *
 *  · tómur listi → true strax, enginn gluggi (og eldri merki hópsins hreinsuð)
 *  · annars: reitirnir fá appelsínugulan ramma, gluggi telur upp hvað stemmir ekki
 *      „Laga fyrst" (sjálfgefið, Enter/Esc) → false, skrunað á fyrsta reitinn; ramminn stendur þar til reitnum er breytt
 *      „Hunsa og halda áfram"               → true, merkin hreinsuð — ALDREI læsing, aðeins ábending
 *  · `el` má vera stak, fylki eða fall sem skilar staki/fylki — fallið er kallað aftur eftir endurteikningu formsins, svo ramminn
 *    lifir af innerHTML-teikningu (enginn MutationObserver; athugað eftir smell/innslátt).
 */
(function () {
  'use strict';
  if (window.Vidvaranir) return;
  const SANS = "'Inter',system-ui,-apple-system,'Segoe UI',sans-serif";
  const hopar = new Map();   // lykill → [{ t, el }]
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function css() {
    if (document.getElementById('_vv547-css')) return;
    const s = document.createElement('style'); s.id = '_vv547-css';
    s.textContent = [
      '.vv-merkt{outline:2px solid #d9822b!important;outline-offset:2px!important;border-radius:5px;box-shadow:0 0 0 5px rgba(217,130,43,.2)!important;scroll-margin:90px}',
      '#_vv547{position:fixed;inset:0;z-index:100150;background:rgba(12,16,24,.58);display:flex;align-items:center;justify-content:center;padding:14px;font-family:' + SANS + '}',
      '#_vv547 .vv-k{background:#fff;border-radius:10px;box-shadow:0 22px 60px rgba(0,0,0,.4);width:min(480px,100%);max-height:calc(100vh - 28px);display:flex;flex-direction:column;overflow:hidden;border:1px solid #11141c}',
      '#_vv547 .vv-h{background:linear-gradient(180deg,#2b2f37,#15171c);color:#f4f6f8;padding:13px 18px;font:700 15px ' + SANS + ';display:flex;align-items:center;gap:10px}',
      '#_vv547 .vv-h i{flex:none;width:10px;height:10px;border-radius:50%;background:#e8952f;box-shadow:0 0 0 3px rgba(232,149,47,.3)}',
      '#_vv547 .vv-b{padding:14px 18px 6px;overflow:auto;color:#1f2530;font:400 14px/1.45 ' + SANS + '}',
      '#_vv547 .vv-b p{margin:0 0 10px;color:#3a4250}',
      '#_vv547 ul{list-style:none;margin:0 0 8px;padding:0;display:flex;flex-direction:column;gap:6px}',
      '#_vv547 li button{display:flex;gap:9px;align-items:flex-start;width:100%;text-align:left;background:#fff7ea;border:1px solid #f0cf96;border-left:4px solid #d9822b;border-radius:6px;padding:9px 11px;font:600 13.5px/1.4 ' + SANS + ';color:#1f2530;cursor:pointer;min-height:44px}',
      '#_vv547 li button:hover{background:#ffefd3}',
      '#_vv547 li button small{display:block;font:400 12px ' + SANS + ';color:#6a5a3c;margin-top:2px}',
      '#_vv547 .vv-f{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;padding:12px 18px 14px;border-top:1px solid #e6e9ee;background:#f4f6f9}',
      '#_vv547 .vv-f button{min-height:44px;padding:0 16px;border-radius:5px;font:700 13.5px ' + SANS + ';cursor:pointer}',
      '#_vv547 .vv-hunsa{background:linear-gradient(180deg,#fbfcfd,#dfe3ea);border:1px solid rgba(20,24,34,.28);color:#1f2530}',
      '#_vv547 .vv-laga{background:linear-gradient(180deg,#3d4048,#1c1e23);border:1px solid #000;color:#f4f6f8;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}',
      '@media (max-width:520px){#_vv547 .vv-f button{flex:1 1 100%}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  // Reiturinn sem sést: falinn dagsetningarreitur (149 vefur input[type=date]) eða ósýnilegt stak → merkið fer á umgjörðina
  function synilegt(el) {
    if (!el || !el.isConnected) return null;
    if (el.matches && el.matches('input[type=hidden],input.dd-date-iso')) el = el.closest('label') || el.parentElement;
    if (el && el.offsetParent === null && el.parentElement && getComputedStyle(el).position !== 'fixed') {
      const upp = el.closest('label') || el.parentElement;
      if (upp && upp.offsetParent !== null) el = upp;
    }
    return el;
  }
  function stok(v) {
    let x = v;
    try { if (typeof x === 'function') x = x(); } catch (_) { x = null; }
    if (!x) return [];
    const a = (x instanceof Element) ? [x] : Array.from(x);
    return a.map(synilegt).filter(Boolean);
  }
  function merkja(lykill) {
    (hopar.get(lykill) || []).forEach((a) => { a._el = stok(a.el); a._el.forEach((e) => { e.classList.add('vv-merkt'); e.dataset.vvLykill = lykill; }); });
  }
  function afmerkja(lykill) {
    document.querySelectorAll('.vv-merkt').forEach((e) => { if (lykill == null || e.dataset.vvLykill === lykill) { e.classList.remove('vv-merkt'); delete e.dataset.vvLykill; } });
  }
  function hreinsa(lykill) { hopar.delete(lykill); afmerkja(lykill); }
  // Öll merki af fyrst (líka hópa sem tæmdust þegar síðasta atriðið var lagað), svo aftur á það sem enn stendur.
  function endurmerkja() { afmerkja(null); hopar.forEach((_, lykill) => merkja(lykill)); }
  // Formið gæti hafa endurteiknast síðan merkt var: finna stökin upp á nýtt ÁÐUR en atburður er borinn saman við þau.
  function ferskt() { hopar.forEach((listi) => listi.forEach((a) => { a._el = stok(a.el); })); }

  // Púls á meðan merki standa: form sem teiknar sig aftur (innerHTML) fær rammann aftur innan sekúndu. Ódýr í kyrrstöðu
  // (ekkert gerist nema hnútur vanti merkið) og hættir sjálfur þegar hóparnir tæmast eða formið er horfið í ~30 s.
  let _puls = 0, _tomt = 0;
  function pulsa() {
    if (_puls) return;
    _tomt = 0;
    _puls = setInterval(() => {
      if (!hopar.size) { clearInterval(_puls); _puls = 0; return; }
      let fundid = 0;
      hopar.forEach((listi, lykill) => listi.forEach((a) => {
        a._el = stok(a.el); fundid += a._el.length;
        a._el.forEach((e) => { if (!e.classList.contains('vv-merkt')) { e.classList.add('vv-merkt'); e.dataset.vvLykill = lykill; } });
      }));
      if (fundid) _tomt = 0;
      else if (++_tomt > 33) { hopar.clear(); afmerkja(null); clearInterval(_puls); _puls = 0; }
    }, 900);
  }

  // Notandinn lagar reitinn → merkið fer af honum. Eftir smell/innslátt (formið gæti hafa endurteiknast) eru merkin sett aftur.
  let _t1 = 0, _t2 = 0;
  function eftirAtburd(e) {
    if (!hopar.size) return;
    const tg = e && e.target;
    ferskt();
    if (tg && tg.closest && e.type !== 'click') {
      hopar.forEach((listi, lykill) => {
        const eftir = listi.filter((a) => !(a._el || []).some((el) => el === tg || el.contains(tg)));
        if (eftir.length !== listi.length) { if (eftir.length) hopar.set(lykill, eftir); else hopar.delete(lykill); }
      });
    } else if (tg && tg.closest && e.type === 'click' && !tg.closest('#_vv547')) {
      // smellur á valhnapp (OK/ATH, niðurstaða …) inni í merktri röð telst lagfæring á þeirri röð
      const hn = tg.closest('button[aria-pressed],input[type=checkbox],input[type=radio],select');
      if (hn) hopar.forEach((listi, lykill) => {
        const eftir = listi.filter((a) => !(a._el || []).some((el) => el.contains(hn)));
        if (eftir.length !== listi.length) { if (eftir.length) hopar.set(lykill, eftir); else hopar.delete(lykill); }
      });
    }
    clearTimeout(_t1); clearTimeout(_t2);
    _t1 = setTimeout(endurmerkja, 80); _t2 = setTimeout(endurmerkja, 700);
  }
  ['input', 'change', 'click'].forEach((n) => document.addEventListener(n, eftirAtburd, true));

  function syna(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) { try { el.scrollIntoView(); } catch (__) {} }
    const f = el.matches && el.matches('input,textarea,select,button') ? el : (el.querySelector && el.querySelector('input:not([type=hidden]),textarea,select'));
    if (f) setTimeout(() => { try { f.focus({ preventScroll: true }); } catch (_) {} }, 250);
  }

  function spyrja(lykill, listi, opts) {
    opts = opts || {};
    const L = (listi || []).filter((a) => a && a.t);
    hreinsa(lykill);
    if (!L.length) return Promise.resolve(true);
    css();
    hopar.set(lykill, L.map((a) => ({ t: a.t, nanar: a.nanar || '', el: a.el })));
    merkja(lykill);
    return new Promise((resolve) => {
      // 30.12.2026: opinn gluggi er lokaður með sínu eigin loka(false) — annars leysist loforð hans aldrei og hnappurinn sem bíður stendur dauður.
      const gamalt = document.getElementById('_vv547'); if (gamalt) { if (typeof gamalt._loka === 'function') gamalt._loka(); else gamalt.remove(); }
      const d = document.createElement('div'); d.id = '_vv547'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      const hop = hopar.get(lykill);
      d.innerHTML = '<div class="vv-k"><div class="vv-h"><i></i><span>' + esc(opts.titill || 'Áður en lengra er haldið') + '</span></div>' +
        '<div class="vv-b"><p>' + (L.length === 1 ? 'Eitt atriði stemmir ekki eða vantar.' : L.length + ' atriði stemma ekki eða vantar.') + ' Reitirnir eru merktir með appelsínugulum ramma.</p><ul>' +
        hop.map((a, i) => '<li><button type="button" data-vv-i="' + i + '"><span>' + esc(a.t) + (a.nanar ? '<small>' + esc(a.nanar) + '</small>' : '') + '</span></button></li>').join('') + '</ul></div>' +
        '<div class="vv-f"><button type="button" class="vv-hunsa" data-vv="hunsa">' + esc(opts.afram || 'Hunsa og halda áfram') + '</button>' +
        '<button type="button" class="vv-laga" data-vv="laga">Laga fyrst</button></div></div>';
      document.body.appendChild(d);
      pulsa();
      const opnad = Date.now();   // tvísmellur á hnappinn sem opnaði gluggann má ekki loka honum né velja í honum
      let buid = false;
      function loka(afram, a) {
        if (buid) return; buid = true;
        d.remove(); document.removeEventListener('keydown', lykla, true);
        if (a === 'vikur') { resolve(false); return; }
        if (afram) { try { console.info('[547] viðvörun hunsuð · ' + lykill + ' · ' + L.map((x) => x.t).join(' | ')); } catch (_) {} hreinsa(lykill); }
        else { const fyrst = a || hop.find((x) => (x._el || []).length); syna(fyrst && (fyrst._el || [])[0]); }
        resolve(!!afram);
      }
      d._loka = () => loka(false, 'vikur');
      function lykla(e) { if (!d.isConnected) { loka(false, 'vikur'); return; } if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); loka(false); } }
      document.addEventListener('keydown', lykla, true);
      d.addEventListener('click', (e) => {
        if (Date.now() - opnad < 400) return;
        if (e.target === d) return;   // smellur utan gluggans gerir ekkert: velja þarf „Laga fyrst" eða halda áfram
        const li = e.target.closest('[data-vv-i]'); if (li) return loka(false, hop[+li.dataset.vvI]);
        const b = e.target.closest('[data-vv]'); if (b) loka(b.dataset.vv === 'hunsa');
      });
      setTimeout(() => { const b = d.querySelector('.vv-laga'); if (b) b.focus(); }, 30);
    });
  }

  // Hjálp við algengar athuganir
  const tomt = (v) => !String(v == null ? '' : v).trim();
  function dagsUtan(iso, fraIso, tilIso) { return !!iso && ((fraIso && iso < fraIso) || (tilIso && iso > tilIso)); }
  function idag() { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }

  window.Vidvaranir = { spyrja, hreinsa, merkja: (lykill, listi) => { hreinsa(lykill); const L = (listi || []).filter((a) => a && a.t); if (!L.length) return; css(); hopar.set(lykill, L); merkja(lykill); pulsa(); }, tomt, dagsUtan, idag };
})();
