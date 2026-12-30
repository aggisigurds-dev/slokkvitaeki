/* === MÍNAR SÍÐUR — síðusmiður + tenglasafn (302, 2026-08-05) ================
 *
 * Ósk Agnars: „það að geta búið til nýtt page yrði frábært og ýmsa möguleika
 * að setja á hana og vinna. vantar t.d. betra tenglaskjal. bakendi síðan á
 * brunaholf er algjört chaos að finna hluti þar."
 *
 * Þess vegna: í stað þess að laga kaos sem einhver annar raðaði upp, býrðu til
 * ÞÍNAR eigin síður og raðar á þær því sem þú notar raunverulega.
 *
 *   Hliðarstika → „Mínar síður"
 *     • margar síður, hver með sínu nafni (flipar efst)
 *     • ✎ Breyta → bæta við kubbum, draga þá til og teygja í grind, eyða
 *
 * Kubbarnir (v1):
 *   🔗 Tenglasafn   — hlekkir í hópum, með lýsingu; opnast í nýjum flipa
 *   📝 Minnispunktar — frjáls texti sem vistast sjálfkrafa
 *   ➡️ Flýtileiðir   — beint í síður appsins (velur úr hliðarstikunni)
 *   🔤 Fyrirsögn     — til að skipta síðunni upp
 *
 * 29.10.2026: Tala og Listi fengu fleiri fyrirfram skilgreindar mælingar/lista — ógreiddar kröfur (með síu
 * „eldri en N daga“), drög sem bíða, tæki með útrunna skoðun, opin verkefni. Mengið er enn FASTUR listi
 * (MAELINGAR/LISTAR), engin frjáls SQL úr viðmótinu; sían er bara fjöldi daga sem vistast á kubbnum.
 *
 * Geymt í `app_settings.min_sidur` og vistað með atómísku vistuninni
 * (sql/2026-08-05_app_settings_atomisk_vistun.sql), svo síðurnar birtast á
 * öllum tækjunum og tvær vélar geta unnið samtímis án þess að skrifa hvor
 * yfir aðra.
 *
 * GRINDIN (verk 0731987b): dragðu í titilstikuna til að færa kubb, í brúnirnar eða hornið til að teygja. Grindin er
 * 12 dálkar og 32 px raðir; hver kubbur fær {x,y,w,h}. Síða sem aldrei hefur verið dregin flæðir eins og áður (engin
 * hnit). Í síma (< 900 px) standa kubbarnir í einum dálki í lesröð hnitanna og ↑↓ raða.
 * ========================================================================== */
(() => {
  if (window.__minarSidurInstalled) return;
  window.__minarSidurInstalled = true;

  const KEY = 'min_sidur';
  const VIEW_ID = 'view-minar-sidur';

  // Gagnagrunnstenging — var notuð í gagnakubbunum en aldrei skilgreind hér
  // (hjálparfallið kom úr patch 296/300/301). Afleiðing: „SB is not defined“
  // inni í ósóttu loforði → engin sýnileg villa, tölurnar sátu bara í „…“.
  const SB = () => (window.DB && DB.sb) || null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (n, sz) => (window.UIIcons ? UIIcons.svg(n, { size: sz || 14 }) : '');
  const toast = m => { try { if (window.Toast && Toast.show) Toast.show(m); } catch (_) {} };
  const nyttId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ── Gögn ──────────────────────────────────────────────────────────────────
  let _state = null;              // { sidur: [...] }
  let _virk = null;               // id á opinni síðu
  let _breyta = false;            // ritháttur á/af
  let _vistT = null;
  let _hashLest = false;          // djúptengils-auðkenni (#minar/<id>) aðeins lesið EINU SINNI á hleðslu

  // Djúptenging (t.d. Öpp-kubbur sem opnar EINA tiltekna síðu beint): #minar/<id>
  const idFraHash = () => { const m = (location.hash || '').match(/^#minar\/([a-z0-9]+)/i); return m ? m[1] : null; };

  // MIKILVÆGT: lesa AÐEINS af servernum þegar við höfum ekkert í höndunum eða
  // engin vistun er í bið. Annars strokaði endurteikningin út það sem notandinn
  // var að búa til, af því að vistunin er tafin (350 ms) og AppSettings.path()
  // skilaði enn gamla gildinu — nýstofnuð síða hvarf um leið og hún birtist.
  function lesa(force) {
    if (_state && !force) {
      if (!_virk && _state.sidur.length) _virk = _state.sidur[0].id;
      return _state;
    }
    const s = (window.AppSettings && AppSettings.path && AppSettings.path(KEY)) || null;
    _state = (s && Array.isArray(s.sidur)) ? JSON.parse(JSON.stringify(s)) : { sidur: [] };
    if (!_virk && _state.sidur.length) _virk = _state.sidur[0].id;
    return _state;
  }
  // vista() = debounce (350 ms) svo hraður innsláttur verði EIN vistun.
  // vistaStrax() = sama vistun án biðar; focusout-vörðurinn neðar kallar í hana
  // svo síðasti stafurinn tapist ekki þótt farið sé beint af síðunni.
  async function vistaStrax() {
    if (_vistT) { clearTimeout(_vistT); _vistT = null; }
    if (!window.AppSettings || !AppSettings.save) return;
    const ok = await AppSettings.save({ [KEY]: _state });
    if (!ok) toast('Náði ekki að vista síðuna.');
  }
  function vista() {
    if (_vistT) clearTimeout(_vistT);
    _vistT = setTimeout(vistaStrax, 350);
  }
  const sidan = () => (_state.sidur.find(s => s.id === _virk) || null);

  // ── Grind (hrein föll — prófuð í test/minar-sidur-grind.test.cjs) ─────────
  const ROD = 32;                                  // hæð einnar raðar, px
  const MINW = 2;
  const mjor = () => typeof window !== 'undefined' && window.innerWidth < 900;
  const klemma = (v, a, b) => Math.max(a, Math.min(b, v));
  const skarast = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  // Raðar kubbum án skörunar. `fyrstur` = sá sem notandinn er að færa/teygja: hann fær staðinn og hinir víkja (upp fyrir
  // hann ef þeir stóðu ofar og það er laust, annars niður); svo fljóta allir eins hátt og þeir komast. Kubbur án y fer
  // neðst. Skrifar x,y,w,h á kubbana og skilar þeim í LESRÖÐ (efst til vinstri fyrst).
  function rada(kubbar, fyrstur) {
    const r = kubbar.map((k, i) => {
      const w = klemma(Math.round(+k.w || 6), MINW, 12);
      return { k, i, w, h: klemma(Math.round(+k.h || 6), 1, 80), x: klemma(Math.round(+k.x || 0), 0, 12 - w),
        y: k.y == null ? null : Math.max(0, Math.round(+k.y || 0)) };
    });
    let nedst = r.reduce((m, p) => (p.y == null ? m : Math.max(m, p.y + p.h)), 0);
    r.forEach(p => { if (p.y == null) { p.y = nedst; p.x = 0; nedst += p.h; } });
    const er = p => (p.k.id === fyrstur ? 0 : 1);
    const rod = (a, b) => a.y - b.y || er(a) - er(b) || a.x - b.x || a.i - b.i;
    const f = r.find(p => p.k.id === fyrstur);
    const sett = f ? [f] : [];
    const laust = p => !sett.some(q => q !== p && skarast(p, q));
    for (const p of [...r].sort(rod)) {
      if (p === f) continue;
      if (f && skarast(p, f) && p.y < f.y && f.y - p.h >= 0 && laust({ ...p, y: f.y - p.h })) p.y = f.y - p.h;
      while (!laust(p)) p.y++;
      sett.push(p);
    }
    for (const p of [...sett].sort(rod)) {
      while (p.y > 0 && !sett.some(q => q !== p && skarast({ ...p, y: p.y - 1 }, q))) p.y--;
    }
    return sett.sort((a, b) => a.y - b.y || a.x - b.x || a.i - b.i)
      .map(p => Object.assign(p.k, { x: p.x, y: p.y, w: p.w, h: p.h }));
  }
  const HAED = { fyrirsogn: 1, tolur: 4, skyrsla: 4, flytileidir: 4, tenglar: 7, minnispunktar: 6, listi: 8 };
  const raduSidu = (s, fyrstur) => { s.kubbar = rada(s.kubbar || [], fyrstur); };

  // ── Kubbar ────────────────────────────────────────────────────────────────
  const GERDIR = [
    { g: 'tolur',         nafn: 'Tala',          tákn: 'layers',    w: 3,  lysing: 'Ein lifandi tala úr kerfinu — fyrirtæki, sölur, tæki…' },
    { g: 'skyrsla',       nafn: 'Skýrsla',       tákn: 'sliders',   w: 3,  lysing: 'Vistuð tala/samantekt með föstu auðkenni (Re-01) — þú skrifar gildið sjálf(ur) og getur breytt hvenær sem er.' },
    { g: 'listi',         nafn: 'Listi',         tákn: 'list',      w: 6,  lysing: 'Nýjustu sölurnar eða fyrirtækin — og fyrirfram skilgreindir listar með síu: ógreiddar kröfur, drög sem bíða, tæki með útrunna skoðun, opin verkefni.' },
    { g: 'tenglar',       nafn: 'Tenglasafn',    tákn: 'tag',       w: 6,  lysing: 'Hlekkir í hópum — dkPlus, Drive, bankinn, hvað sem er.' },
    { g: 'minnispunktar', nafn: 'Minnispunktar', tákn: 'clipboard', w: 6,  lysing: 'Frjáls texti sem vistast sjálfkrafa.' },
    { g: 'flytileidir',   nafn: 'Flýtileiðir',   tákn: 'grid',      w: 6,  lysing: 'Beint í síður appsins — Sala, Verkstæði, Reikningar…' },
    { g: 'fyrirsogn',     nafn: 'Fyrirsögn',     tákn: 'list',      w: 12, lysing: 'Til að skipta síðunni upp í kafla.' }
  ];

  // Öruggar, fyrirfram skilgreindar mælingar — engin frjáls fyrirspurn, svo
  // ekkert getur sótt of mikið eða brotið neitt.
  const MAELINGAR = [
    { m: 'fyrirtaeki',  nafn: 'Fyrirtæki',            lysing: 'Öll fyrirtæki í skránni' },
    { m: 'vidskiptavinir', nafn: 'Viðskiptavinir',    lysing: 'Einstaklingar í viðskiptamannaskrá' },
    { m: 'uttaeki',     nafn: 'Tæki í skrá',          lysing: 'Öll skráð tæki' },
    { m: 'vorur',       nafn: 'Virkar vörur',         lysing: 'Vörur og þjónusta í sölu' },
    { m: 'solur_man',   nafn: 'Sölur í mánuðinum',    lysing: 'Fjöldi sala frá mánaðamótum' },
    { m: 'kr_man',      nafn: 'Velta í mánuðinum',    lysing: 'Samtala sala frá mánaðamótum' },
    // 29.10.2026 — fleiri mælingar. Allar úr töflum sem lykillinn les (solur, uttaeki, verkefnalisti — staðfest
    // með anon-lyklinum). Ekki `invoices`: RLS skilar þar tómu, og tómt lítur út eins og „0“.
    { m: 'krofur_fj',   nafn: 'Útistandandi kröfur',          lysing: 'Ógreiddar kröfur — sama mengi og í Kröfu yfirliti' },
    { m: 'krofur_kr',   nafn: 'Útistandandi kröfur (kr)',     lysing: 'Samtala ógreiddra krafna' },
    { m: 'drog_fj',     nafn: 'Drög sem bíða',                lysing: 'Sölur sem eru enn í drögum' },
    { m: 'taeki_utrunnin', nafn: 'Tæki með útrunna skoðun',   lysing: 'Næsta skoðun fyrir daginn í dag' },
    { m: 'skodun_man',  nafn: 'Tæki með skoðun í mánuðinum',  lysing: 'Næsta skoðun á tímabili þessa mánaðar' },
    { m: 'verkefni_opin', nafn: 'Opin verkefni',              lysing: 'Beiðnir og verk í yfirferð á verkefnalistanum' }
  ];
  // `sia` = fyrirfram skilgreind sía sem notandinn stillir (fjöldi daga) — ENGIN frjáls fyrirspurn. `def` er sjálfgildið;
  // gildið sem notandinn velur geymist á kubbnum (`k.dagar`) í sömu atómísku vistun og restin af síðunni.
  const LISTAR = [
    { l: 'solur',      nafn: 'Nýjustu sölur' },
    { l: 'fyrirtaeki', nafn: 'Nýjustu fyrirtæki' },
    { l: 'krofur',   nafn: 'Ógreiddar kröfur',        sia: { fyrir: 'Eldri en',                 allt: 'Allar ógreiddar kröfur',  def: 30 } },
    { l: 'drog',     nafn: 'Drög sem bíða',           sia: { fyrir: 'Eldri en',                 allt: 'Öll drög sem bíða',       def: 0 } },
    { l: 'utrunnin', nafn: 'Tæki með útrunna skoðun', sia: { fyrir: 'Útrunnin fyrir meira en',  allt: 'Öll útrunnin tæki',       def: 0 } },
    { l: 'verkefni', nafn: 'Opin verkefni' }
  ];
  const listiGerd = l => LISTAR.find(x => x.l === l) || LISTAR[0];
  // Sía kubbsins í dögum (0–3650); ónýtt gildi falla á sjálfgildi listans.
  function siaDagar(k) {
    const lm = listiGerd(k && k.l);
    if (!lm.sia) return 0;
    const v = (k && k.dagar != null && k.dagar !== '') ? Math.round(+k.dagar) : NaN;
    return Number.isFinite(v) ? Math.max(0, Math.min(3650, v)) : lm.sia.def;
  }

  // Re-01, Re-02… — sequential, ALDREI endurnýtt (talan hækkar bara), sameiginlegur
  // teljari fyrir allar síður svo tvær skýrslur fái aldrei sama auðkenni.
  function naestaRe() {
    _state.reTeljari = (_state.reTeljari || 0) + 1;
    return 'Re-' + String(_state.reTeljari).padStart(2, '0');
  }

  function nyrKubbur(g) {
    const gerd = GERDIR.find(x => x.g === g) || {};
    const grunn = { id: nyttId(), g, titill: gerd.nafn || '', w: gerd.w || 6 };
    if (g === 'tenglar') grunn.tenglar = [];
    if (g === 'minnispunktar') grunn.texti = '';
    if (g === 'flytileidir') grunn.sidur = [];
    if (g === 'tolur') grunn.m = 'fyrirtaeki';
    if (g === 'listi') { grunn.l = 'solur'; grunn.fjoldi = 6; }
    if (g === 'skyrsla') { grunn.reNum = naestaRe(); grunn.gildi = ''; grunn.undirtexti = ''; }
    return grunn;
  }

  // ── Útlit síðunnar (aðeins ÞESSI síða — snertir ekkert annað í appinu) ────
  const THETT = { thett: { p: '8px 10px', bil: 8, let: 12 }, venjulegt: { p: '12px 13px', bil: 14, let: 12.5 }, loftgott: { p: '18px 18px', bil: 20, let: 13.5 } };
  const KORT = {
    rammi: 'border:1px solid var(--brd);box-shadow:none',
    skuggi: 'border:1px solid var(--brd);box-shadow:0 2px 10px rgba(15,23,42,.08)',
    flatt: 'border:1px solid transparent;background:var(--surface2);box-shadow:none'
  };
  const utlit = () => {
    const s = sidan() || {};
    return { thettleiki: s.thettleiki || 'venjulegt', kort: s.kort || 'skuggi' };
  };

  // Síður appsins úr hliðarstikunni — svo flýtileiðirnar séu alltaf réttar.
  function appSidur() {
    return [...document.querySelectorAll('.vnav-btn[data-view]')]
      .map(b => ({ view: b.dataset.view, nafn: (b.textContent || '').trim().split('\n')[0].replace(/\s+\d+$/, '').trim() }))
      .filter(x => x.nafn);
  }

  // ── Teikning ──────────────────────────────────────────────────────────────
  const kortStill = () => 'border-radius:12px;background:var(--surface);overflow:hidden;' + KORT[utlit().kort];
  const hnappur = 'display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border:1px solid var(--brd);background:var(--surface2);color:var(--ink1);border-radius:8px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer';

  function kubburHTML(k, idx, alls, grind) {
    const breiddir = _breyta
      ? '<span style="display:inline-flex;gap:2px;margin-left:auto">' +
          [[3, '¼'], [4, '⅓'], [6, '½'], [12, 'Heil']].map(([w, merki]) =>
            '<button class="_ms-breidd" data-id="' + k.id + '" data-w="' + w + '" type="button" title="Breidd" style="' + hnappur +
              ';padding:3px 7px;font-size:11px' + ((k.w || 6) === w ? ';background:#0f172a;border-color:#0f172a;color:#fff!important' : '') + '">' + merki + '</button>').join('') +
        '</span>'
      : '';
    const stjorn = _breyta
      ? '<div style="display:flex;gap:4px;margin-left:6px">' +
          '<button class="_ms-upp" data-id="' + k.id + '" type="button" title="Færa upp" ' + (idx === 0 ? 'disabled' : '') + ' style="' + hnappur + ';padding:4px 8px">↑</button>' +
          '<button class="_ms-nidur" data-id="' + k.id + '" type="button" title="Færa niður" ' + (idx === alls - 1 ? 'disabled' : '') + ' style="' + hnappur + ';padding:4px 8px">↓</button>' +
          '<button class="_ms-eyda-kubb" data-id="' + k.id + '" type="button" title="Eyða kubbi" style="' + hnappur + ';padding:4px 8px;border-color:#fecaca;color:#dc2626">✕</button>' +
        '</div>'
      : '';

    const stada = grind
      ? 'grid-column:' + (k.x + 1) + ' / span ' + k.w + ';grid-row:' + (k.y + 1) + ' / span ' + k.h + ';min-width:0'
      : '';
    // Teygjuhandföng (aðeins í rithætti á breiðum skjá): hægri brún = breidd, neðri brún = hæð, hornið = hvort tveggja.
    const tog = (_breyta && !mjor())
      ? [['w', 'top:8px;bottom:22px;right:0;width:10px;cursor:ew-resize', 'Teygja breidd'],
         ['h', 'left:8px;right:22px;bottom:0;height:10px;cursor:ns-resize', 'Teygja hæð'],
         ['wh', 'right:0;bottom:0;width:24px;height:24px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,var(--brand) 50%);border-radius:0 0 11px 0', 'Teygja']]
          .map(([teg, st, heiti]) => '<span class="_ms-tog" data-teg="' + teg + '" title="' + heiti + '" style="position:absolute;z-index:2;touch-action:none;' + st + '"></span>').join('')
      : '';
    const hausStill = (_breyta && !mjor()) ? ';cursor:move;touch-action:none;user-select:none' : '';

    if (k.g === 'fyrirsogn') {
      return '<div class="_ms-kubbur" data-id="' + k.id + '" style="' + (grind ? stada : 'grid-column:1/-1;margin:6px 0 0') + ';position:relative">' +
        '<div class="_ms-haus" style="display:flex;align-items:center;gap:10px;height:100%' + hausStill + '">' +
        (_breyta
          ? '<input class="_ms-titill" data-id="' + k.id + '" value="' + esc(k.titill || '') + '" placeholder="Fyrirsögn" style="flex:1;font-size:15px;font-weight:800;color:var(--ink1);border:1px dashed var(--brd2);border-radius:8px;padding:6px 10px;background:transparent">'
          : '<div style="font-size:15px;font-weight:800;color:var(--ink1)">' + esc(k.titill || '') + '</div>') +
        stjorn + '</div>' + tog + '</div>';
    }

    let innihald = '';
    if (k.g === 'tenglar') {
      const t = k.tenglar || [];
      innihald = (t.length
        ? '<div style="display:flex;flex-direction:column;gap:5px">' + t.map((l, i) =>
            '<div style="display:flex;align-items:center;gap:9px">' +
              (_breyta
                ? '<input class="_ms-lnafn" data-id="' + k.id + '" data-i="' + i + '" value="' + esc(l.nafn || '') + '" placeholder="Nafn" style="width:170px;padding:6px 9px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:12.5px">' +
                  '<input class="_ms-lurl" data-id="' + k.id + '" data-i="' + i + '" value="' + esc(l.url || '') + '" placeholder="https://…" style="flex:1;padding:6px 9px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:12.5px">' +
                  '<button class="_ms-leyda" data-id="' + k.id + '" data-i="' + i + '" type="button" style="' + hnappur + ';padding:4px 8px;border-color:#fecaca;color:#dc2626">✕</button>'
                : '<a href="' + esc(l.url || '#') + '" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;padding:8px 10px;border:1px solid var(--brd);border-radius:9px;text-decoration:none;background:var(--surface2)">' +
                    '<span style="color:var(--brand);display:flex">' + ic('tag', 14) + '</span>' +
                    '<span style="flex:1;min-width:0"><span style="display:block;font-size:12.5px;font-weight:700;color:var(--ink1)">' + esc(l.nafn || l.url) + '</span>' +
                    (l.lysing ? '<span style="display:block;font-size:10.5px;color:var(--ink3)">' + esc(l.lysing) + '</span>' : '') + '</span>' +
                    '<span style="color:var(--ink4);font-size:11px">↗</span>' +
                  '</a>') +
            '</div>').join('') + '</div>'
        : '<div style="color:var(--ink4);font-size:12px;font-style:italic">Enginn tengill enn.</div>') +
        (_breyta ? '<button class="_ms-lbaeta" data-id="' + k.id + '" type="button" style="' + hnappur + ';margin-top:8px">' + ic('plus', 12) + 'Bæta við tengli</button>' : '');
    }

    if (k.g === 'minnispunktar') {
      innihald = '<textarea class="_ms-texti" data-id="' + k.id + '" placeholder="Skrifaðu hér — vistast sjálfkrafa." ' +
        'style="width:100%;box-sizing:border-box;min-height:110px;padding:10px 12px;border:1px solid var(--brd2);border-radius:9px;font:inherit;font-size:12.5px;line-height:1.55;resize:vertical;background:var(--surface2);color:var(--ink1)">' +
        esc(k.texti || '') + '</textarea>';
    }

    if (k.g === 'tolur') {
      const m = MAELINGAR.find(x => x.m === k.m) || MAELINGAR[0];
      innihald =
        '<div class="_ms-tala" data-id="' + k.id + '" data-m="' + esc(k.m) + '" style="font-size:30px;font-weight:800;color:var(--ink1);font-variant-numeric:tabular-nums;line-height:1.1">…</div>' +
        '<div style="font-size:11.5px;color:var(--ink3);margin-top:3px">' + esc(m.lysing) + '</div>' +
        (_breyta
          ? '<select class="_ms-maeling" data-id="' + k.id + '" style="margin-top:9px;width:100%;padding:6px 9px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:12px;background:var(--surface)">' +
              MAELINGAR.map(x => '<option value="' + x.m + '"' + (x.m === k.m ? ' selected' : '') + '>' + esc(x.nafn) + '</option>').join('') +
            '</select>'
          : '');
    }

    if (k.g === 'skyrsla') {
      innihald =
        '<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">' +
          '<span style="font-size:10.5px;font-weight:800;letter-spacing:.04em;padding:2px 7px;border-radius:5px;background:var(--surface2);border:1px solid var(--brd2);color:var(--ink3)">' + esc(k.reNum || '') + '</span>' +
        '</div>' +
        (_breyta
          ? '<input class="_ms-gildi" data-id="' + k.id + '" value="' + esc(k.gildi || '') + '" placeholder="Gildi — t.d. 1.234.000 kr" style="width:100%;box-sizing:border-box;font-size:24px;font-weight:800;color:var(--ink1);border:1px dashed var(--brd2);border-radius:8px;padding:6px 9px;background:transparent;font-variant-numeric:tabular-nums">' +
            '<input class="_ms-undirtexti" data-id="' + k.id + '" value="' + esc(k.undirtexti || '') + '" placeholder="Undirtexti — t.d. staðan 06.08" style="width:100%;box-sizing:border-box;margin-top:6px;font-size:11.5px;color:var(--ink3);border:1px dashed var(--brd2);border-radius:8px;padding:5px 9px;background:transparent">'
          : '<div style="font-size:24px;font-weight:800;color:var(--ink1);font-variant-numeric:tabular-nums;line-height:1.1">' + (k.gildi ? esc(k.gildi) : '<span style="color:var(--ink4);font-weight:600;font-size:13px;font-style:italic">Ekkert gildi enn</span>') + '</div>' +
            (k.undirtexti ? '<div style="font-size:11.5px;color:var(--ink3);margin-top:4px">' + esc(k.undirtexti) + '</div>' : ''));
    }

    if (k.g === 'listi') {
      const lm = listiGerd(k.l), dagar = siaDagar(k);
      innihald = '<div class="_ms-listi" data-id="' + k.id + '" data-l="' + esc(k.l) + '" data-n="' + (k.fjoldi || 6) + '" data-dagar="' + dagar + '" style="font-size:12.5px;color:var(--ink3)">Sæki…</div>' +
        (_breyta
          ? '<div style="display:flex;gap:6px;margin-top:9px;flex-wrap:wrap">' +
              '<select class="_ms-listaval" data-id="' + k.id + '" style="flex:1;padding:6px 9px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:12px;background:var(--surface)">' +
                LISTAR.map(x => '<option value="' + x.l + '"' + (x.l === k.l ? ' selected' : '') + '>' + esc(x.nafn) + '</option>').join('') +
              '</select>' +
              '<input class="_ms-listafj" data-id="' + k.id + '" type="number" min="3" max="20" value="' + (k.fjoldi || 6) + '" title="Fjöldi lína" style="width:70px;padding:6px 9px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:12px">' +
              (lm.sia
                ? '<label style="flex-basis:100%;display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--ink3)">' + esc(lm.sia.fyrir) +
                    '<input class="_ms-listadagar" data-id="' + k.id + '" type="number" min="0" max="3650" value="' + dagar + '" title="Fjöldi daga — 0 sýnir allt" style="width:70px;padding:6px 9px;border:1px solid var(--brd2);border-radius:7px;font:inherit;font-size:12px">' +
                    'daga <span style="color:var(--ink4)">(0 = allt)</span></label>'
                : '') +
            '</div>'
          : '');
    }

    if (k.g === 'flytileidir') {
      const valdar = k.sidur || [];
      const allar = appSidur();
      innihald = (valdar.length
        ? '<div style="display:flex;flex-wrap:wrap;gap:6px">' + valdar.map((v, i) => {
            const nafn = (allar.find(a => a.view === v) || {}).nafn || v;
            return '<span style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border:1px solid var(--brd);border-radius:9px;background:var(--surface2)">' +
              '<button class="_ms-fara" data-view="' + esc(v) + '" type="button" style="all:unset;cursor:pointer;font-size:12.5px;font-weight:700;color:var(--ink1)">' + esc(nafn) + '</button>' +
              (_breyta ? '<button class="_ms-feyda" data-id="' + k.id + '" data-i="' + i + '" type="button" style="all:unset;cursor:pointer;color:#dc2626;font-size:11px">✕</button>' : '') +
            '</span>';
          }).join('') + '</div>'
        : '<div style="color:var(--ink4);font-size:12px;font-style:italic">Engin flýtileið valin.</div>') +
        (_breyta
          ? '<select class="_ms-fbaeta" data-id="' + k.id + '" style="margin-top:8px;padding:7px 10px;border:1px solid var(--brd2);border-radius:8px;font:inherit;font-size:12.5px;background:var(--surface)">' +
              '<option value="">+ Bæta við síðu…</option>' +
              allar.map(a => '<option value="' + esc(a.view) + '">' + esc(a.nafn) + '</option>').join('') +
            '</select>'
          : '');
    }

    const u = utlit(), th = THETT[u.thettleiki];
    const breidd = Math.min(12, Math.max(3, +k.w || 6));
    return '<div class="_ms-kubbur" data-id="' + k.id + '"' +
      ' style="' + (grind ? stada + ';display:flex;flex-direction:column' : 'grid-column:span ' + (mjor() ? 12 : breidd)) + ';position:relative;' + kortStill() + '">' +
        '<div class="_ms-haus" style="display:flex;align-items:center;flex-wrap:wrap;gap:9px;padding:' + (u.thettleiki === 'loftgott' ? '13px 16px' : '10px 13px') + ';border-bottom:1px solid var(--brd);background:var(--surface2)' + hausStill + '">' +
          '<span style="color:var(--brand);display:flex">' + ic((GERDIR.find(x => x.g === k.g) || {}).tákn || 'dot', 15) + '</span>' +
          (_breyta
            ? '<input class="_ms-titill" data-id="' + k.id + '" value="' + esc(k.titill || '') + '" placeholder="Titill" style="flex:1 1 90px;min-width:0;font-size:13px;font-weight:700;color:var(--ink1);border:1px dashed var(--brd2);border-radius:7px;padding:4px 8px;background:transparent">'
            : '<span style="font-size:13px;font-weight:700;color:var(--ink1)">' + esc(k.titill || '') + '</span>') +
          breiddir + stjorn +
        '</div>' +
        '<div style="padding:' + th.p + ';font-size:' + th.let + 'px' + (grind ? ';flex:1;min-height:0;overflow:auto' : '') + '">' + innihald + '</div>' +
        tog +
      '</div>';
  }

  function teikna() {
    const v = document.getElementById(VIEW_ID);
    if (!v) return;
    lesa();
    if (!_hashLest) {
      _hashLest = true;
      const vildi = idFraHash();
      if (vildi && _state.sidur.some(p => p.id === vildi)) _virk = vildi;
    }
    const s = sidan();

    const flipar = _state.sidur.map(p =>
      '<button class="_ms-flipi" data-id="' + p.id + '" type="button" style="' + hnappur +
        (p.id === _virk ? ';background:#0f172a;border-color:#0f172a;color:#fff!important' : '') + '">' + esc(p.nafn || 'Ónefnd síða') + '</button>').join('');

    const haus =
      '<div style="display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-bottom:14px">' +
        '<div style="font-size:19px;font-weight:800;color:var(--ink1);margin-right:6px">Mínar síður</div>' +
        flipar +
        '<button class="_ms-ny" type="button" style="' + hnappur + '">' + ic('plus', 12) + 'Ný síða</button>' +
        '<div style="margin-left:auto;display:flex;gap:6px">' +
          (s ? '<button class="_ms-breyta" type="button" style="' + hnappur + (_breyta ? ';background:var(--brand);border-color:var(--brand);color:#fff!important' : '') + '">' +
                 ic('pencil', 12) + (_breyta ? 'Hætta að breyta' : 'Breyta') + '</button>' : '') +
          (s && _breyta ? '<button class="_ms-endurnefna" type="button" style="' + hnappur + '">Endurnefna</button>' +
                          '<button class="_ms-eyda-sidu" type="button" style="' + hnappur + ';border-color:#fecaca;color:#dc2626">Eyða síðu</button>' : '') +
        '</div>' +
      '</div>';

    if (!s) {
      v.innerHTML = '<div style="padding:22px">' + haus +
        '<div style="' + kortStill() + ';padding:30px;text-align:center;max-width:560px">' +
          '<div style="font-size:15px;font-weight:700;color:var(--ink1);margin-bottom:6px">Engin síða enn</div>' +
          '<div style="font-size:12.5px;color:var(--ink3);line-height:1.6;margin-bottom:14px">' +
            'Búðu til þína eigin síðu og raðaðu á hana því sem þú notar daglega — tenglasafni, minnispunktum og flýtileiðum í appið. Síðan birtist á öllum tækjunum þínum.' +
          '</div>' +
          '<button class="_ms-ny" type="button" style="' + hnappur + ';background:var(--brand);border-color:var(--brand);color:#fff!important">' + ic('plus', 13) + 'Búa til fyrstu síðuna</button>' +
        '</div></div>';
      return;
    }

    // Grind: síðan hefur verið dregin/teygð og skjárinn er breiður. Annars flæði (sími: einn dálkur í lesröð).
    const grind = !!s.grind && !mjor();
    if (grind) raduSidu(s);
    const kubbar = (s.kubbar || []);
    v.innerHTML = '<div style="padding:22px;max-width:1180px">' + haus +
      (_breyta
        ? '<div style="' + kortStill() + ';padding:12px 13px;margin-bottom:14px;background:var(--surface2)">' +
            '<div style="font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--ink3);margin-bottom:8px">Bæta við kubbi</div>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px">' +
              GERDIR.map(g => '<button class="_ms-baeta" data-g="' + g.g + '" type="button" title="' + esc(g.lysing) + '" style="' + hnappur + '">' +
                ic(g.tákn, 13) + g.nafn + '</button>').join('') +
            '</div>' +
            '<div style="font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--ink3);margin-bottom:8px">Útlit þessarar síðu</div>' +
            '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center">' +
              '<span style="display:flex;gap:5px;align-items:center"><span style="font-size:11.5px;color:var(--ink3)">Þéttleiki</span>' +
                [['thett','Þétt'],['venjulegt','Venjulegt'],['loftgott','Loftgott']].map(([v,n]) =>
                  '<button class="_ms-thett" data-v="' + v + '" type="button" style="' + hnappur + ';padding:5px 10px;font-size:11.5px' +
                  (utlit().thettleiki === v ? ';background:#0f172a;border-color:#0f172a;color:#fff!important' : '') + '">' + n + '</button>').join('') + '</span>' +
              '<span style="display:flex;gap:5px;align-items:center"><span style="font-size:11.5px;color:var(--ink3)">Kort</span>' +
                [['rammi','Rammi'],['skuggi','Skuggi'],['flatt','Flatt']].map(([v,n]) =>
                  '<button class="_ms-kort" data-v="' + v + '" type="button" style="' + hnappur + ';padding:5px 10px;font-size:11.5px' +
                  (utlit().kort === v ? ';background:#0f172a;border-color:#0f172a;color:#fff!important' : '') + '">' + n + '</button>').join('') + '</span>' +
              '<span style="font-size:11px;color:var(--ink4)">Gildir aðeins um þessa síðu.</span>' +
              (mjor() ? '' : '<span style="flex-basis:100%;font-size:11.5px;color:var(--ink3)">Dragðu í titilstikuna til að færa kubb, í brúnirnar eða hornið til að teygja.</span>') +
            '</div>' +
          '</div>'
        : '') +
      (kubbar.length
        ? '<div id="_ms-grid" style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:' + THETT[utlit().thettleiki].bil + 'px;' +
            (grind ? 'grid-auto-rows:' + ROD + 'px' : 'align-items:start') + '">' +
            kubbar.map((k, i) => kubburHTML(k, i, kubbar.length, grind)).join('') + '</div>'
        : '<div style="' + kortStill() + ';padding:26px;text-align:center;color:var(--ink3);font-size:12.5px">' +
            'Síðan er tóm. Smelltu á <b>Breyta</b> og bættu við kubbi.</div>') +
      '</div>';
    fyllaGogn();
  }


  // ── Lifandi gögn í kubbana ────────────────────────────────────────────────
  const tala = n => String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const manadamot = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString(); };

  // 29.10.2026 — hjálparar fyrir nýju listana/mælingarnar.
  const tvo = n => String(n).padStart(2, '0');
  const dagsISO = d => d.getFullYear() + '-' + tvo(d.getMonth() + 1) + '-' + tvo(d.getDate());
  // Dagsetning á sniðinu DD/MM/YYYY — bæði fyrir „2026-10-29“ (date) og tímastimpil (timestamptz).
  function dagsetn(v) {
    if (!v) return '';
    const s = String(v), m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return m[3] + '/' + m[2] + '/' + m[1];
    const d = new Date(s);
    return isNaN(d) ? '' : tvo(d.getDate()) + '/' + tvo(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  // Dagur fyrir `dagar` dögum síðan sem 'YYYY-MM-DD' (til samanburðar við date-dálka).
  const dagurFyrir = dagar => { const d = new Date(); return dagsISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() - dagar)); };
  // Tæki í notkun = allt NEMA 'urelt' og 'onytt' (sama sía og 153/DB.getOverdue). Hjálpari svo `status` standi ekki í sölukalli
  // (audit-solu-stada dæmir hvert status-gildi nálægt sölu-fyrirspurn eftir solur_status_check).
  const virkTaeki = q => q.not('status','in','(urelt,onytt)');
  // Villa skilar null → „—“, aldrei „0“ (tómt svar og núll eru ekki það sama).
  const talaEdaStrik = n => (n == null ? '—' : tala(n));

  // Útistandandi kröfur — NÁKVÆMLEGA sama mengi og „Kröfur“ í Kröfu yfirliti (166): greitt_med = reikningur,
  // ógreitt, ekki ógild; kreditreikningar og reikningarnir sem þeir bakfæra teljast ekki. Mældur samanburður
  // 29.10.2026: 52 kröfur · 3.852.439 kr, eins og 166. Sótt EINU sinni og deilt milli kubba í 20 sek.
  let _krofurP = null, _krofurT = 0;
  function utistandandiKrofur() {
    if (_krofurP && Date.now() - _krofurT < 20000) return _krofurP;
    const sb = SB();
    _krofurT = Date.now();
    _krofurP = DB.fetchAll((from, to) => sb.from('solur')
      .select('id,num,customer_nafn,samtals,created_at,is_credit,credit_of')
      .eq('greitt_med', 'reikningur').is('paid_at', null).neq('status', 'void')
      .order('id').range(from, to))
      .then(rows => {
        const bakfaerdir = new Set(rows.filter(s => s.is_credit && s.credit_of != null).map(s => String(s.credit_of)));
        return rows.filter(s => !s.is_credit && !bakfaerdir.has(String(s.id)));
      })
      .catch(e => { _krofurP = null; throw e; });   // misheppnuð sókn er ekki geymd
    return _krofurP;
  }

  async function maelingGildi(m) {
    const sb = SB(); if (!sb) return '—';
    const telja = async (tafla, sia) => {
      let q = sb.from(tafla).select('*', { count: 'exact', head: true });
      if (sia) q = sia(q);
      const r = await q;
      return r.error ? null : r.count;
    };
    try {
      if (m === 'fyrirtaeki')     return tala(await telja('fyrirtaeki'));
      if (m === 'vidskiptavinir') return tala(await telja('vidskiptavinir'));
      if (m === 'uttaeki')        return tala(await telja('uttaeki'));
      if (m === 'vorur')          return tala(await telja('vorur', q => q.eq('virkt', true)));
      if (m === 'solur_man')      return tala(await telja('solur', q => q.eq('status', 'final').not('is_credit', 'is', true).gte('created_at', manadamot())));   // 30.12.2026: drög og bakfærðar töldust með
      if (m === 'kr_man') {
        const r = await sb.from('solur').select('id,samtals,status,credit_of').in('status', ['final', 'void']).gte('created_at', manadamot());
        if (r.error) return '—';
        // sama regla og Tekjur (js/tekjur.js): lokið og ekki bakfært, kreditnótur dragast frá
        const v = new Set((r.data || []).filter(x => x.status === 'void').map(x => String(x.id)));
        return tala((r.data || []).filter(x => x.status === 'final' && !(x.credit_of != null && v.has(String(x.credit_of)))).reduce((a, x) => a + (+x.samtals || 0), 0)) + ' kr';
      }
      // 29.10.2026 — nýju mælingarnar: villa gefur „—“ (kastar → catch neðar), aldrei „0“.
      if (m === 'krofur_fj') return tala((await utistandandiKrofur()).length);
      if (m === 'krofur_kr') return tala((await utistandandiKrofur()).reduce((a, x) => a + (+x.samtals || 0), 0)) + ' kr';
      if (m === 'drog_fj')   return talaEdaStrik(await telja('solur', q => q.eq('status', 'drog').neq('hidden', true)));   // sama og Drög-flipinn (143)
      if (m === 'taeki_utrunnin') return talaEdaStrik(await telja('uttaeki', q => virkTaeki(q).lt('next_insp', dagurFyrir(0))));   // sama skilgreining og DB.getOverdue
      if (m === 'skodun_man') {
        const d = new Date();
        return talaEdaStrik(await telja('uttaeki', q => virkTaeki(q)
          .gte('next_insp', dagsISO(new Date(d.getFullYear(), d.getMonth(), 1)))
          .lt('next_insp', dagsISO(new Date(d.getFullYear(), d.getMonth() + 1, 1)))));
      }
      if (m === 'verkefni_opin') return talaEdaStrik(await telja('verkefnalisti', q => q.in('status', ['beidni', 'i_yfirferd'])));   // sama og „opin“ í 489
    } catch (e) { console.warn('[minar-sidur] mæling ' + m + ':', e); }
    return '—';
  }

  // Fyrirfram skilgreindir listar með síu (29.10.2026). Skila HTML; kasta við villu (fyllaGogn sýnir þá „Náði ekki í gögnin“
  // — aldrei tóman lista sem lítur út eins og „ekkert fannst“). `lina(vinstri, haegri)` kemur frá listaHTML.
  async function siuListi(l, n, dagar, lina) {
    const sb = SB(); if (!sb) return 'Engin tenging.';
    const fyrirsogn = () => {
      const s = listiGerd(l).sia;
      return s ? '<div style="font-size:11px;color:var(--ink3);margin-bottom:3px">' + esc(dagar > 0 ? s.fyrir + ' ' + dagar + ' daga' : s.allt) + '</div>' : '';
    };
    const framhald = (alls, synt) => alls > synt
      ? '<div style="padding:5px 0 0;border-top:1px solid var(--brd);font-size:11px;color:var(--ink3)">+ ' + tala(alls - synt) + ' til viðbótar</div>' : '';
    const fra = Date.now() - dagar * 86400000;
    if (l === 'krofur') {
      const rows = (await utistandandiKrofur())
        .filter(x => dagar <= 0 || new Date(x.created_at).getTime() < fra)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));   // elstu fyrst
      return fyrirsogn() + (rows.slice(0, n).map(x => lina(x.customer_nafn || '—',
        tala(x.samtals) + ' kr · ' + dagsetn(x.created_at))).join('') || 'Engar ógreiddar kröfur.') + framhald(rows.length, Math.min(n, rows.length));
    }
    if (l === 'drog') {
      // .order/.limit í SÖMU keðju og fyrirspurnin (vörðurinn audit-pagination les afmörkun innan einnar keðju); síunni er bætt við á eftir.
      let q = sb.from('solur').select('id,customer_nafn,samtals,created_at', { count: 'exact' }).eq('status', 'drog').neq('hidden', true).order('created_at', { ascending: true }).limit(n);
      if (dagar > 0) q = q.lt('created_at', new Date(fra).toISOString());
      const r = await q;
      if (r.error) throw r.error;
      const rows = r.data || [];
      return fyrirsogn() + (rows.map(x => lina(x.customer_nafn || 'Staðgreitt',
        tala(x.samtals) + ' kr · ' + dagsetn(x.created_at))).join('') || 'Engin drög bíða.') + framhald(r.count || 0, rows.length);
    }
    if (l === 'utrunnin') {
      const r = await virkTaeki(sb.from('uttaeki').select('id,serial,type,size,client,location,next_insp', { count: 'exact' }))
        .not('next_insp', 'is', null).lt('next_insp', dagurFyrir(dagar))
        .order('next_insp', { ascending: true }).limit(n);
      if (r.error) throw r.error;
      const rows = r.data || [];
      return fyrirsogn() + (rows.map(x => lina((x.client || x.location || '—') + (x.serial ? ' · ' + x.serial : ''),
        dagsetn(x.next_insp))).join('') || 'Engin tæki með útrunna skoðun.') + framhald(r.count || 0, rows.length);
    }
    if (l === 'verkefni') {
      const r = await sb.from('verkefnalisti').select('id,title,status,priority,created_at', { count: 'exact' })
        .in('status', ['beidni', 'i_yfirferd'])
        .order('priority', { ascending: true }).order('created_at', { ascending: true }).limit(n);
      if (r.error) throw r.error;
      const rows = r.data || [];
      return fyrirsogn() + (rows.map(x => lina(x.title || '—',
        (x.status === 'i_yfirferd' ? 'í yfirferð · ' : '') + dagsetn(x.created_at))).join('') || 'Engin opin verkefni.') + framhald(r.count || 0, rows.length);
    }
    return '—';
  }

  async function listaHTML(l, n, dagar) {
    const sb = SB(); if (!sb) return 'Engin tenging.';
    const lina = (v, h) => '<div style="display:flex;gap:10px;align-items:baseline;padding:5px 0;border-top:1px solid var(--brd)">' +
      '<span style="flex:1;min-width:0;color:var(--ink1);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(v) + '</span>' +
      '<span style="color:var(--ink3);font-size:11.5px;white-space:nowrap">' + esc(h) + '</span></div>';
    // Listar með síu (29.10.2026) fara utan við try/catch hér að neðan: villa þeirra á að BIRTAST, ekki verða að „—“.
    if (listiGerd(l).sia || l === 'verkefni') return siuListi(l, n, dagar, lina);
    try {
      if (l === 'solur') {
        const r = await sb.from('solur').select('created_at,customer_nafn,samtals').order('created_at', { ascending: false }).limit(n);
        if (r.error || !r.data) return 'Náði ekki í sölur.';
        return r.data.map(x => lina(x.customer_nafn || 'Staðgreitt',
          tala(x.samtals) + ' kr · ' + new Date(x.created_at).toLocaleDateString('is-IS', { day: 'numeric', month: 'short' }))).join('') || 'Engar sölur.';
      }
      if (l === 'fyrirtaeki') {
        const r = await sb.from('fyrirtaeki').select('nafn,kennitala,id').order('id', { ascending: false }).limit(n);
        if (r.error || !r.data) return 'Náði ekki í fyrirtæki.';
        return r.data.map(x => lina(x.nafn || '—', x.kennitala || '')).join('') || 'Engin fyrirtæki.';
      }
    } catch (_) {}
    return '—';
  }

  async function fyllaGogn() {
    const v = document.getElementById(VIEW_ID);
    if (!v) return;
    // Hver kubbur er sóttur í sínu try/catch og villan BIRTIST í kubbnum.
    // Áður féll allt á fyrsta hnökra og notandinn sá bara „…“ að eilífu.
    for (const el of v.querySelectorAll('._ms-tala')) {
      try { el.textContent = await maelingGildi(el.dataset.m); }
      catch (e) { el.textContent = '—'; el.title = String(e && e.message || e); console.warn('[minar-sidur] tala:', e); }
    }
    for (const el of v.querySelectorAll('._ms-listi')) {
      try { el.innerHTML = await listaHTML(el.dataset.l, Math.max(3, Math.min(20, +el.dataset.n || 6)), Math.max(0, +el.dataset.dagar || 0)); }
      catch (e) { el.textContent = 'Náði ekki í gögnin.'; console.warn('[minar-sidur] listi:', e); }
    }
  }

  // ── Atburðir ──────────────────────────────────────────────────────────────
  document.addEventListener('click', e => {
    const v = document.getElementById(VIEW_ID);
    if (!v || !v.contains(e.target)) return;

    const flipi = e.target.closest('._ms-flipi');
    if (flipi) { _virk = flipi.dataset.id; _breyta = false; teikna(); return; }

    if (e.target.closest('._ms-ny')) {
      const nafn = prompt('Nafn á nýrri síðu:', 'Mín síða ' + (_state.sidur.length + 1));
      if (!nafn) return;
      const p = { id: nyttId(), nafn: nafn.trim(), kubbar: [] };
      _state.sidur.push(p); _virk = p.id; _breyta = true;
      vista(); teikna(); return;
    }
    if (e.target.closest('._ms-breyta')) { _breyta = !_breyta; teikna(); return; }
    if (e.target.closest('._ms-endurnefna')) {
      const s = sidan(); if (!s) return;
      const nafn = prompt('Nýtt nafn:', s.nafn || '');
      if (nafn && nafn.trim()) { s.nafn = nafn.trim(); vista(); teikna(); }
      return;
    }
    if (e.target.closest('._ms-eyda-sidu')) {
      const s = sidan(); if (!s) return;
      if (!confirm('Eyða síðunni „' + (s.nafn || '') + '“ og öllu á henni?')) return;
      _state.sidur = _state.sidur.filter(x => x.id !== s.id);
      _virk = _state.sidur.length ? _state.sidur[0].id : null;
      _breyta = false; vista(); teikna(); return;
    }

    const breidd = e.target.closest('._ms-breidd');
    if (breidd) {
      const p2 = sidan(); if (!p2) return;
      const k = p2.kubbar.find(x => x.id === breidd.dataset.id);
      if (k) { k.w = +breidd.dataset.w; if (p2.grind) raduSidu(p2, k.id); vista(); teikna(); }
      return;
    }
    const thett = e.target.closest('._ms-thett'), kort = e.target.closest('._ms-kort');
    if (thett || kort) {
      const p2 = sidan(); if (!p2) return;
      if (thett) p2.thettleiki = thett.dataset.v; else p2.kort = kort.dataset.v;
      vista(); teikna(); return;
    }

    const baeta = e.target.closest('._ms-baeta');
    if (baeta) {
      const s = sidan(); if (!s) return;
      const nyr = nyrKubbur(baeta.dataset.g);
      (s.kubbar = s.kubbar || []).push(nyr);
      if (s.grind) { nyr.h = HAED[nyr.g] || 6; raduSidu(s); }     // án y → neðst
      vista(); teikna(); return;
    }

    const eyda = e.target.closest('._ms-eyda-kubb');
    if (eyda) {
      const s = sidan(); if (!s) return;
      s.kubbar = (s.kubbar || []).filter(k => k.id !== eyda.dataset.id);
      if (s.grind) raduSidu(s);
      vista(); teikna(); return;
    }
    const upp = e.target.closest('._ms-upp'), nidur = e.target.closest('._ms-nidur');
    if (upp || nidur) {
      const s = sidan(); if (!s) return;
      const id = (upp || nidur).dataset.id;
      const i = s.kubbar.findIndex(k => k.id === id);
      const j = upp ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= s.kubbar.length) return;
      const a = s.kubbar[i], b = s.kubbar[j];
      if (s.grind) {
        // Grindin ræður röðinni: hlið við hlið skipta x, annars tekur kubburinn stað nágrannans (sem víkur).
        if (a.y === b.y) { const ax = a.x; a.x = b.x; b.x = ax; } else { a.x = b.x; a.y = upp ? b.y : b.y + b.h; }
        raduSidu(s, a.id);
      } else { s.kubbar[i] = b; s.kubbar[j] = a; }
      vista(); teikna(); return;
    }

    const lbaeta = e.target.closest('._ms-lbaeta');
    if (lbaeta) {
      const s = sidan(); const k = s && s.kubbar.find(x => x.id === lbaeta.dataset.id);
      if (!k) return;
      (k.tenglar = k.tenglar || []).push({ nafn: '', url: '' });
      vista(); teikna(); return;
    }
    const leyda = e.target.closest('._ms-leyda');
    if (leyda) {
      const s = sidan(); const k = s && s.kubbar.find(x => x.id === leyda.dataset.id);
      if (!k) return;
      k.tenglar.splice(+leyda.dataset.i, 1); vista(); teikna(); return;
    }
    const feyda = e.target.closest('._ms-feyda');
    if (feyda) {
      const s = sidan(); const k = s && s.kubbar.find(x => x.id === feyda.dataset.id);
      if (!k) return;
      k.sidur.splice(+feyda.dataset.i, 1); vista(); teikna(); return;
    }
    const fara = e.target.closest('._ms-fara');
    if (fara) {
      const b = document.querySelector('.vnav-btn[data-view="' + fara.dataset.view + '"]');
      if (b) b.click(); else toast('Fann ekki síðuna.');
      return;
    }
  });

  document.addEventListener('input', e => {
    const v = document.getElementById(VIEW_ID);
    if (!v || !v.contains(e.target)) return;
    const s = sidan(); if (!s) return;

    const titill = e.target.closest('._ms-titill');
    if (titill) { const k = s.kubbar.find(x => x.id === titill.dataset.id); if (k) { k.titill = titill.value; vista(); } return; }

    const texti = e.target.closest('._ms-texti');
    if (texti) { const k = s.kubbar.find(x => x.id === texti.dataset.id); if (k) { k.texti = texti.value; vista(); } return; }

    const gildi = e.target.closest('._ms-gildi');
    if (gildi) { const k = s.kubbar.find(x => x.id === gildi.dataset.id); if (k) { k.gildi = gildi.value; vista(); } return; }

    const undirtexti = e.target.closest('._ms-undirtexti');
    if (undirtexti) { const k = s.kubbar.find(x => x.id === undirtexti.dataset.id); if (k) { k.undirtexti = undirtexti.value; vista(); } return; }

    const lnafn = e.target.closest('._ms-lnafn'), lurl = e.target.closest('._ms-lurl');
    if (lnafn || lurl) {
      const el = lnafn || lurl;
      const k = s.kubbar.find(x => x.id === el.dataset.id);
      if (!k) return;
      const l = k.tenglar[+el.dataset.i];
      if (!l) return;
      if (lnafn) l.nafn = el.value; else l.url = el.value.trim();
      vista();
    }
  });

  // 2026-09-09: yfirgefi notandinn reit með óvistaða breytingu í bið vistum við
  // STRAX — 350 ms biðin gat étið síðasta innsláttinn ef farið var beint af
  // síðunni. Aðeins þegar vistun er raunverulega í bið (_vistT), svo venjulegt
  // flakk milli reita skrifi ekki að óþörfu.
  document.addEventListener('focusout', e => {
    if (!_vistT) return;
    const v = document.getElementById(VIEW_ID);
    if (!v || !e.target || !v.contains(e.target)) return;
    vistaStrax();
  });

  document.addEventListener('change', e => {
    const v = document.getElementById(VIEW_ID);
    if (!v || !v.contains(e.target)) return;
    const maeling = e.target.closest('._ms-maeling');
    if (maeling) {
      const p2 = sidan(); const k = p2 && p2.kubbar.find(x => x.id === maeling.dataset.id);
      if (k) { k.m = maeling.value; vista(); teikna(); }
      return;
    }
    const listaval = e.target.closest('._ms-listaval');
    if (listaval) {
      const p2 = sidan(); const k = p2 && p2.kubbar.find(x => x.id === listaval.dataset.id);
      if (k) {
        k.l = listaval.value;
        // Sían er per lista: nýr listi byrjar á sínu sjálfgildi (og listi án síu skilur ekkert eftir).
        const s2 = listiGerd(k.l).sia;
        if (s2) k.dagar = s2.def; else delete k.dagar;
        vista(); teikna();
      }
      return;
    }
    const listadagar = e.target.closest('._ms-listadagar');
    if (listadagar) {
      const p2 = sidan(); const k = p2 && p2.kubbar.find(x => x.id === listadagar.dataset.id);
      if (k) { k.dagar = Math.max(0, Math.min(3650, Math.round(+listadagar.value) || 0)); vista(); teikna(); }
      return;
    }
    const listafj = e.target.closest('._ms-listafj');
    if (listafj) {
      const p2 = sidan(); const k = p2 && p2.kubbar.find(x => x.id === listafj.dataset.id);
      if (k) { k.fjoldi = Math.max(3, Math.min(20, +listafj.value || 6)); vista(); teikna(); }
      return;
    }
    const fb = e.target.closest('._ms-fbaeta');
    if (!fb || !fb.value) return;
    const s = sidan(); const k = s && s.kubbar.find(x => x.id === fb.dataset.id);
    if (!k) return;
    (k.sidur = k.sidur || []).push(fb.value);
    vista(); teikna();
  });


  // ── Draga og teygja í grindinni (aðeins í rithætti á breiðum skjá) ────────
  // Bendil-atburðir (mús, snerting, penni). Fyrsta hreyfing á síðu án hnita mælir kubbana þar sem þeir standa og býr til
  // grindina; eftir það er aðeins fært til á skjánum þar til sleppt er — þá er vistað einu sinni.
  let _tog = null;
  function maelaGrind(s) {
    const g = document.getElementById('_ms-grid');
    if (!g) return false;
    const bil = THETT[utlit().thettleiki].bil, rg = g.getBoundingClientRect(), dalkur = (rg.width + bil) / 12;
    s.kubbar.forEach(k => {
      const el = g.querySelector('._ms-kubbur[data-id="' + k.id + '"]');
      if (!el) return;
      const r = el.getBoundingClientRect();
      k.x = Math.round((r.left - rg.left) / dalkur);
      k.w = Math.max(MINW, Math.round((r.width + bil) / dalkur));
      k.y = Math.round((r.top - rg.top) / (ROD + bil));
      k.h = Math.max(k.g === 'fyrirsogn' ? 1 : 2, Math.ceil((r.height + bil) / (ROD + bil)));
    });
    s.grind = true;
    raduSidu(s);
    // Kubbarnir fá grindarsniðið beint á skjáinn — ekki endurteikning, hún myndi sækja öll gögnin aftur í miðjum drætti.
    g.style.gridAutoRows = ROD + 'px';
    g.style.alignItems = 'stretch';
    g.querySelectorAll('._ms-kubbur').forEach(el => {
      el.style.display = 'flex'; el.style.flexDirection = 'column'; el.style.margin = '0';
      const inni = el.children[1];
      if (inni && !inni.classList.contains('_ms-tog')) Object.assign(inni.style, { flex: '1', minHeight: '0', overflow: 'auto' });
    });
    setjaStadi(s.kubbar);
    return true;
  }
  function setjaStadi(kubbar) {
    const g = document.getElementById('_ms-grid');
    if (!g) return;
    kubbar.forEach(k => {
      const el = g.querySelector('._ms-kubbur[data-id="' + k.id + '"]');
      if (!el) return;
      el.style.gridColumn = (k.x + 1) + ' / span ' + k.w;
      el.style.gridRow = (k.y + 1) + ' / span ' + k.h;
      el.style.outline = k.id === _tog.id ? '2px dashed var(--brand)' : '';
    });
  }
  function hreyfa(e) {
    if (!_tog || e.pointerId !== _tog.pid) return;
    const dx = e.clientX - _tog.x0, dy = e.clientY - _tog.y0;
    const s = sidan(); if (!s) return;
    if (!_tog.grunnur) {
      if (Math.hypot(dx, dy) < 5) return;
      if (!s.grind) { if (!maelaGrind(s)) return; _tog.nyGrind = true; }
      _tog.grunnur = s.kubbar.map(k => ({ id: k.id, g: k.g, x: k.x, y: k.y, w: k.w, h: k.h }));
    }
    const g = document.getElementById('_ms-grid'); if (!g) return;
    const bil = THETT[utlit().thettleiki].bil, dalkur = (g.getBoundingClientRect().width + bil) / 12;
    const cx = Math.round(dx / dalkur), cy = Math.round(dy / (ROD + bil));
    const afrit = _tog.grunnur.map(k => ({ ...k }));
    const k = afrit.find(x => x.id === _tog.id); if (!k) return;
    if (_tog.teg === 'f') { k.x = klemma(k.x + cx, 0, 12 - k.w); k.y = Math.max(0, k.y + cy); }
    if (_tog.teg === 'w' || _tog.teg === 'wh') k.w = klemma(k.w + cx, MINW, 12 - k.x);
    if (_tog.teg === 'h' || _tog.teg === 'wh') k.h = klemma(k.h + cy, k.g === 'fyrirsogn' ? 1 : 2, 80);
    _tog.nidurstada = rada(afrit, _tog.id);
    setjaStadi(_tog.nidurstada);
  }
  function sleppa(e) {
    if (!_tog || (e && e.pointerId !== _tog.pid)) return;
    const t = _tog; _tog = null;
    window.removeEventListener('pointermove', hreyfa);
    window.removeEventListener('pointerup', sleppa);
    window.removeEventListener('pointercancel', sleppa);
    const s = sidan();
    if (!s || !t.grunnur) return;
    const breytt = e.type !== 'pointercancel' && (t.nidurstada || []).some(n => {
      const u = t.grunnur.find(x => x.id === n.id);
      return u && (u.x !== n.x || u.y !== n.y || u.w !== n.w || u.h !== n.h);
    });
    if (breytt) {
      for (const n of t.nidurstada) {
        const k = s.kubbar.find(x => x.id === n.id);
        if (k) Object.assign(k, { x: n.x, y: n.y, w: n.w, h: n.h });
      }
      raduSidu(s, t.id);
      vista();
    } else if (t.nyGrind) delete s.grind;          // óvart snerting: síðan flæðir áfram eins og áður
    teikna();
  }
  document.addEventListener('pointerdown', e => {
    const v = document.getElementById(VIEW_ID);
    if (!_breyta || mjor() || _tog || e.button !== 0 || !v || !e.target.closest || !v.contains(e.target)) return;
    const hand = e.target.closest('._ms-tog');
    if (!hand && (!e.target.closest('._ms-haus') || e.target.closest('button,input,select,textarea,a'))) return;
    const el = e.target.closest('._ms-kubbur');
    if (!el) return;
    e.preventDefault();
    _tog = { id: el.dataset.id, teg: hand ? hand.dataset.teg : 'f', x0: e.clientX, y0: e.clientY, pid: e.pointerId, grunnur: null };
    window.addEventListener('pointermove', hreyfa);
    window.addEventListener('pointerup', sleppa);
    window.addEventListener('pointercancel', sleppa);
  });

  // ── Síðan sjálf + hnappur í hliðarstiku (sama aðferð og patch 175) ────────
  function viewEl() { return document.getElementById(VIEW_ID); }
  function synaOkkar(btn) {
    document.querySelectorAll('[id^=view-]').forEach(v => { v.style.display = 'none'; v.classList.remove('active'); });
    let v = viewEl();
    if (!v) {
      v = document.createElement('div');
      v.id = VIEW_ID; v.className = 'view'; v.style.cssText = 'padding:0';
      const ref = document.getElementById('view-settings') || document.getElementById('view-counter');
      if (ref && ref.parentNode) ref.parentNode.insertBefore(v, ref.nextSibling); else document.body.appendChild(v);
    }
    v.style.display = ''; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    // Sækja ferskt af servernum þegar síðan er opnuð — nema vistun sé í bið.
    if (!_vistT) lesa(true);
    teikna();
  }

  function setjaHnapp() {
    const btns = [...document.querySelectorAll('.vnav-btn')];
    const anchor = btns.find(b => b.dataset.view === 'settings') || btns[btns.length - 1];
    if (!anchor || !anchor.parentElement) return;
    if (document.querySelector('[data-view="minar-sidur"]')) return;

    const btn = anchor.cloneNode(true);
    btn.dataset.view = 'minar-sidur';
    btn.classList.remove('active');
    btn.removeAttribute('onclick');
    btn.querySelectorAll('.badge,.count,[class*="badge"],[class*="count"]').forEach(n => n.remove());
    const span = btn.querySelector('span');
    if (span) span.textContent = 'Mínar síður'; else btn.textContent = 'Mínar síður';
    const svg = btn.querySelector('svg');
    if (svg && window.UIIcons) svg.outerHTML = UIIcons.svg('layers', { size: 18 });
    btn.onclick = () => synaOkkar(btn);
    anchor.parentNode.insertBefore(btn, anchor);

    document.querySelectorAll('.vnav-btn').forEach(b => {
      if (b === btn) return;
      b.addEventListener('click', () => {
        const v = viewEl();
        if (v) { v.style.display = 'none'; v.classList.remove('active'); }
        btn.classList.remove('active');
      });
    });
  }
  // 13.10.2026 (afköst í kyrrstöðu): umferð sleppt ef DOM-ið hefur ekkert breyst síðan síðast (252 DomKynslod).
  setInterval(() => { if (window.DomKynslod && !DomKynslod.breytt('302:hnappur')) return; setjaHnapp(); }, 1200);
  setTimeout(setjaHnapp, 700);

  window.MinarSidur = {
    rada,
    teikna,
    opna: () => { const b = document.querySelector('[data-view="minar-sidur"]'); if (b) b.click(); },
    // Djúptenging á EINA tiltekna síðu (t.d. úr Öpp-þjónustuborði) — setur
    // _virk beint OG hash-ið svo endurhlaðin síða haldi sömu síðu.
    openPage: (id) => {
      _hashLest = true; _virk = id;
      try { location.hash = 'minar/' + id; } catch (_) {}
      const b = document.querySelector('[data-view="minar-sidur"]');
      if (b) b.click(); else teikna();
    }
  };
  console.log('[patch-302] Mínar síður — síðusmiður + tenglasafn');
})();
/* === END MÍNAR SÍÐUR === */
