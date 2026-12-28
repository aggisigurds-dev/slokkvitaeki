/* === BORÐ PER STARFSMANN v1 ===
 *
 * Agnar 02.09.2026: „put a bigger name box beside of Viðskiptavinavefir.. that
 * we can choose the staffmember. so each staff can have its own board... for
 * Dagskrá, Skipulagsborð, and the joblist below… but the staff name will not
 * change to allir, it should be default remember what staff name was last time
 * used in that computer." Og: „create new name Afgreiðsla that we will keep in
 * afgreiðsla computer for everybody to see."
 *
 * TVENNS KONAR MINNI, OG ÞAÐ ER KJARNI HÖNNUNARINNAR:
 *   · HVER starfsmaðurinn er   → localStorage, EITT gildi per TÖLVU.
 *     Afgreiðslutölvan stendur alltaf á „Afgreiðsla", Agnars vél á „Agnar".
 *     Það er stillingin sem má ALDREI stökkva í „allir" við endurhleðslu —
 *     þess vegna localStorage en ekki app_settings.
 *   · HVAÐ hann á                → app_settings, samstillt milli allra véla.
 *     Sami starfsmaður sér sitt borð hvar sem hann skráir sig inn.
 *
 * Væru bæði geymd á sama stað fengist annaðhvort borð sem fylgir ekki manninum
 * milli véla, eða vél sem skiptir um mann þegar einhver annar velur sig.
 *
 * LYKLAR (báðir undir sínum eigin app_settings-lykli, sbr. #85 atómísku
 * vistunina — tveir starfsmenn geta vistað samtímis án þess að trufla hvor
 * annan):
 *     bord_starfsmenn                       → ['Agnar','Afgreiðsla', …]
 *     vikudagskra.by_staff.<nafn>.jobs      → dagskrá hvers og eins
 *     skipulagsbord.by_staff.<nafn>.cards   → spjöld hvers og eins
 *
 * FLUTNINGUR: það sem fyrir var í `vikudagskra.jobs` og `skipulagsbord.cards`
 * flyst á „Agnar" við fyrstu keyrslu — hann átti þau. Gömlu lyklarnir eru
 * SKILDIR EFTIR ósnertir sem afrit; ekkert er eytt.
 *
 * INNSKRÁNINGIN (16.12.2026, verk 6d43937e): sé ekkert valið á vélinni ræður INNSKRÁÐI notandinn (hub_user),
 * ekki fyrsta nafnið á listanum. Valið sjálft er áfram frjálst („Ég er"), líka á sameiginlegri vél. Við
 * útskráningu (475) gleymist valið AÐEINS ef það er eigið borð þess sem skráir sig út.
 *
 * API: window.BordStarfsmadur = { get, set, list, onChange, bordLykill, baetaVid, gleymaVali, innskradur }
 */
(() => {
  if (window.__bordStarfsmennInstalled) return;
  window.__bordStarfsmennInstalled = true;

  const LS_KEY = 'vb_starfsmadur';
  // Nofnin sem eru THEGAR i notkun i thjonustubeidni.assigned_to (maelt
  // 02.09.2026: Charlize 66, Agnar 49, Bjarndis 3, Elias 2, Anni 1) plus
  // Afgreidsla sem er stadur en ekki manneskja.
  // Agnar 11.09.2026: „Hafðu starfsmennina alla. Agnar. Bjarndís. Binni. Anni. Hákon. Afgreiðsla. Charlize. Allir".
  const SJALFGEFNIR = ['Agnar', 'Bjarndís', 'Binni', 'Anni', 'Hákon', 'Afgreiðsla', 'Charlize', 'Allir'];
  const listeners = [];

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ── hver er við tölvuna ────────────────────────────────────────────────────
  function get() {
    let v = null;
    try { v = localStorage.getItem(LS_KEY); } catch (_) {}
    if (v && String(v).trim()) return String(v).trim();
    // Enginn valinn á þessari vél → borð innskráða notandans; óþekkt innskráning → fyrsta nafnið eins og áður.
    return bordNotanda(_notandi) || list()[0] || 'Agnar';
  }

  // ── hver er innskráður (sama svar og 475/495 sækja, window.__hubNotandiP) ──
  let _notandi = null;
  const GAELUNOFN = { 'Annþór': 'Anni' };
  function bordNotanda(u) {
    const fornafn = String((u && u.nafn) || '').trim().split(/\s+/)[0];
    // „Lota (Claude)" heldur því sem loturnar hafa alltaf séð.
    if (!fornafn || fornafn === 'Lota' || fornafn === 'Claude') return '';
    const nafn = (GAELUNOFN[fornafn] || fornafn).toLowerCase();
    const l = list();
    // Starfsmaður sem á ekkert eigið borð fær sameiginlegu sýnina, ekki borð annars manns.
    return l.find(x => x.toLowerCase() === nafn) || l.find(x => x === 'Allir') || '';
  }
  // Nafnið sem fer í „hver gerði þetta" þegar ekkert er valið á vélinni (286, 287, 304, 309 og heimsókn í 219).
  // Tómt fyrir lotur og óþekkta innskráningu; giskar aldrei á annan mann.
  function innskradur() {
    const f = String((_notandi && _notandi.nafn) || '').trim().split(/\s+/)[0];
    return !f || f === 'Lota' || f === 'Claude' ? '' : (GAELUNOFN[f] || f);
  }
  let _notandaSott = false, _notandaTilraunir = 0;
  function saekjaNotanda() {
    const p = window.__hubNotandiP;
    if (!p || typeof p.then !== 'function') { if (++_notandaTilraunir < 40) setTimeout(saekjaNotanda, 250); return; }
    p.then(st => {
      const fyrir = get();
      _notandi = (st && st.authed && st.user) || null;
      const eftir = get();
      if (eftir !== fyrir) { tilkynna(eftir); render(); }
    }, () => {});
  }
  function gleymaVali() {
    const eigid = bordNotanda(_notandi);
    if (!eigid) return;
    try {
      const v = localStorage.getItem(LS_KEY);
      if (v && v.trim().toLowerCase() === eigid.toLowerCase()) localStorage.removeItem(LS_KEY);
    } catch (_) {}
  }
  function set(nafn) {
    const n = String(nafn || '').trim();
    if (!n) return;
    try { localStorage.setItem(LS_KEY, n); } catch (_) {}
    tilkynna(n);
    render();
  }

  // ── hverjir eru til (samstillt) ────────────────────────────────────────────
  function list() {
    const v = (window.AppSettings && AppSettings.path) ? AppSettings.path('bord_starfsmenn') : null;
    const arr = Array.isArray(v) ? v.map(x => String(x || '').trim()).filter(Boolean) : [];
    return arr.length ? arr : SJALFGEFNIR.slice();
  }
  async function baetaVid(nafn) {
    const n = String(nafn || '').trim();
    if (!n) return;
    if (list().some(x => x.toLowerCase() === n.toLowerCase())) { set(n); return; }
    // 21.09.2026 (úttekt): bord_starfsmenn er FYLKI og fer upp í heilu lagi. Listinn var
    // byggður úr skyndiminni flipans — tvær vélar sem bættu við starfsmanni á sama tíma
    // þurrkuðu hvor annars nafn út. Nú er lesið ferskt af þjóni rétt fyrir vistun
    // (load gleypir sjálft villur) og niðurstaðan lesin — satt sagt ef óstaðfest.
    let ok = false;
    if (window.AppSettings && AppSettings.save) {
      if (typeof AppSettings.load === 'function') {
        try { await AppSettings.load(); } catch (_) {}
      }
      const nu = list();
      if (nu.some(x => x.toLowerCase() === n.toLowerCase())) { set(n); return; }
      ok = await AppSettings.save({ bord_starfsmenn: nu.concat([n]) });
    }
    if (ok !== true && window.Toast && Toast.show) {
      Toast.show('⏳ „' + n + '" í biðröð — ekki staðfest enn');
    }
    set(n);
  }

  function onChange(fn) { if (typeof fn === 'function') listeners.push(fn); }
  // Skrár sem hlaðast Á UNDAN þessari geta ekki kallað á `onChange` — þær ýta
  // í `window.__bordStarfsmadurAskrift` í staðinn. Bæði eru kölluð hér.
  function tilkynna(n) {
    const bid = window.__bordStarfsmadurAskrift || [];
    listeners.concat(bid).forEach(fn => { try { fn(n); } catch (_) {} });
  }

  // Lykilslóð borðs fyrir NÚVERANDI starfsmann. Borðin tvö kalla á þetta svo
  // slóðin sé skilgreind á EINUM stað.
  function bordLykill(grunnur) { return grunnur + '.by_staff.' + get(); }

  // ── flutningur á gömlu gögnunum yfir á Agnar (einu sinni) ─────────────────
  let _fluttThegar = false;
  async function flytjaGomul() {
    if (_fluttThegar) return;
    if (!window.AppSettings || !AppSettings.isLoaded || !AppSettings.isLoaded()) return;
    _fluttThegar = true;
    const P = k => { try { return AppSettings.path(k); } catch (_) { return null; } };
    const patch = {};
    const gomulVerk = P('vikudagskra.jobs');
    const nyVerk = P('vikudagskra.by_staff.Agnar.jobs');
    if (Array.isArray(gomulVerk) && gomulVerk.length && !Array.isArray(nyVerk)) {
      patch.vikudagskra = { by_staff: { Agnar: { jobs: gomulVerk } } };
    }
    const gomulSpjold = P('skipulagsbord.cards');
    const nySpjold = P('skipulagsbord.by_staff.Agnar.cards');
    if (Array.isArray(gomulSpjold) && gomulSpjold.length && !Array.isArray(nySpjold)) {
      patch.skipulagsbord = { by_staff: { Agnar: { cards: gomulSpjold } } };
    }
    if (!Object.keys(patch).length) return;
    // Gömlu lyklarnir eru EKKI hreinsaðir — þeir standa sem afrit ef eitthvað
    // fer úrskeiðis í flutningnum.
    const ok = await AppSettings.save(patch);
    if (ok) {
      console.log('[bord-starfsmenn] gömul borð flutt á Agnar');
      tilkynna(get());
    }
  }

  // ── veljarinn ─────────────────────────────────────────────────────────────
  const SLOT = 'vb-starfsmadur-slot';
  function render() {
    const slot = document.getElementById(SLOT);
    if (!slot) return;
    if (typeof maRender === 'function' && !maRender()) return;
    const nu = get(), nofn = list();
    const val = nofn.map(n =>
      `<option value="${esc(n)}"${n === nu ? ' selected' : ''}>${esc(n)}</option>`).join('');
    slot.innerHTML =
      '<label style="display:inline-flex;align-items:center;gap:9px;height:42px;padding:0 8px 0 14px;' +
        'border-radius:12px;border:1px solid rgba(255,255,255,.22);' +
        'background:linear-gradient(145deg,#22262e 0%,#151920 55%,#0e1116 100%);' +
        'box-shadow:inset 0 1px 0 rgba(255,255,255,.09)">' +
        '<span style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;' +
          'color:rgba(255,255,255,.45);white-space:nowrap">Borð</span>' +
        '<select id="vb-starfsmadur" title="Hvers borð er sýnt — munað á þessari tölvu" ' +
          'style="height:32px;min-width:150px;border:0;background:transparent;color:#fff;' +
          'font-family:inherit;font-size:16px;font-weight:700;cursor:pointer;outline:none">' +
          val +
          '<option value="__nyr">＋ nýtt nafn…</option>' +
        '</select>' +
      '</label>';
    const sel = document.getElementById('vb-starfsmadur');
    if (sel) sel.addEventListener('change', ev => {
      const v = ev.target.value;
      if (v === '__nyr') {
        const n = window.prompt('Nafn á nýju borði:');
        if (n && n.trim()) baetaVid(n.trim()); else render();
        return;
      }
      set(v);
    });
  }

  // Verkborðið teiknar sig upp á nýtt við hverja síu; reiturinn þarf því að
  // komast inn aftur án þess að #231 viti af okkur.
  // 2026-09-02: MÁ EKKI TEIKNA UPP Á NÝTT ÞEGAR REITURINN ER ÞEGAR TIL.
  // Fyrsta útgáfan kallaði `render()` í hverri MutationObserver-hringferð, og
  // Verkborðið breytir DOM-inu stöðugt (teljarar, merki, listinn). Þá var
  // `<select>`-inn endurbyggður undir fingrinum og fellilistinn LOKAÐIST
  // samstundis — Agnar: „það virkar ekki að reyna skipta um nafn, lokast strax
  // aftur." Reiturinn er því aðeins settur inn ef hann VANTAR; efnið hans
  // uppfærist í `set()` og þegar nafnalistinn breytist.
  function setja() {
    if (document.getElementById(SLOT)) return;
    const hopur = document.querySelector('#view-verkbord [data-act="gattadmin"]');
    if (!hopur || !hopur.parentElement) return;
    const d = document.createElement('div');
    d.id = SLOT;
    hopur.parentElement.insertBefore(d, hopur);
    render();
  }

  // Aukavörn: jafnvel þótt eitthvað kalli á render() á meðan listinn er opinn
  // sleppum við því. Fókus á <select> þýðir að notandinn er að velja.
  function maRender() {
    const sel = document.getElementById('vb-starfsmadur');
    return !(sel && document.activeElement === sel);
  }

  const mo = new MutationObserver(() => { setja(); });
  let _raesaTilraunir = 0;
  function ræsa() {
    if (!_notandaSott) { _notandaSott = true; saekjaNotanda(); }
    const v = document.getElementById('view-verkbord');
    // Gamla verkborðið (231) er farið 11.09.2026 — hætta eftir 20 tilraunir (lykkjan snerist annars endalaust).
    if (!v) { if (++_raesaTilraunir < 20) setTimeout(ræsa, 600); else flytjaGomul(); return; }
    mo.observe(v, { childList: true, subtree: true });
    setja();
    flytjaGomul();
    // Tilkynna nafnið EINU SINNI við ræsingu. 231 býr til state sitt áður en
    // þessi skrá hleðst og giskar þá á „Allir án Agnars" sé ekkert munað á
    // vélinni — veljarinn sýndi þá „Agnar" en listinn annað. Þetta réttir
    // hann af um leið og hann er til.
    setTimeout(() => tilkynna(get()), 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ræsa, { once: true });
  else ræsa();

  if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(() => { flytjaGomul(); render(); });

  window.BordStarfsmadur = { get, set, list, onChange, bordLykill, baetaVid, gleymaVali, innskradur };
})();
