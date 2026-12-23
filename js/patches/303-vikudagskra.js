/* === VIKUDAGSKRÁ v1 — vikubanner efst á Verkborði ===
 *
 * Útfærir hönnunina „Verkborð með vikubanneri" (Claude Design verkefni
 * 12153b12 · „Vikudagskra banner.dc.html"): vikuræma sem situr milli
 * síðutitilsins og stjórnkortsins á Verkborði (#231).
 *
 *   • Dökkur haus: DAGSKRÁ · vikuheiti · vikunúmer  +  ‹ · Í dag ·
 *     Næsta vika › · „+ Skrá verk".
 *   • Mán–fös sem fimm reitir, lau/sun staflað í sjöttu súlunni (helgin er
 *     sjaldan bókuð, fær því hálfa hæð).
 *   • Dagurinn í dag fær rauðan pillu-dagsetningarstimpil og rauðan ramma,
 *     liðnir dagar daufan grábakgrunn.
 *   • Verk-flísar: litadepill eftir tegund, mono-tími, nafn viðskiptavinar og
 *     ✕ til að taka af dagskrá. Tómur dagur sýnir dauft „+".
 *   • Smellur á dag (eða „+ Skrá verk") opnar skráningarglugga:
 *     dagsetning · tími · fyrirtæki · tegund verks · athugasemd.
 *
 * GÖGN: `AppSettings.path('vikudagskra.jobs')` — þ.e. sama samstillta
 * app_settings-blobbið og Verkefni/Þjónustuverk nota. Hönnunar-frumgerðin
 * geymdi í localStorage; það hefði þýtt sér-dagskrá í hverju tæki, og Agnar
 * vinnur á síma + þremur tölvum. Vistun fer gegnum `AppSettings.save`, sem
 * merge-ar bara þennan eina lykil á servernum (sjá #85), svo dagskráin
 * treður ekki á öðrum stillingum.
 *
 * TÓM VIÐ FYRSTU OPNUN — frumgerðin sáði demo-færslum (Distica, Eimskip …);
 * þær eiga ekkert erindi í raunveruleg samstillt gögn.
 *
 * API: window.Vikudagskra = { mount, render, open }
 */
(() => {
  if (window.__vikudagskraInstalled) return;
  window.__vikudagskraInstalled = true;

  const SLOT_ID = 'vb-dagskra';        // reiturinn sem #231 skilur eftir
  const HOST_ID = 'vd-modal-host';     // glugginn lifir utan borðsins
  const ACCENT  = '#c3271c';

  // Yfirborð dagareitanna (2026-08-06, ósk Agnars): SAMA áferð og vöruflísarnar
  // í Sölu (.pos-prod) — ljós grunnur með fínum skálínum og mjúkum ljóma ofan á.
  // Lesið beint af reiknuðum stíl flísanna svo þetta reki ekki í sundur.
  const HAIRLINE = 'repeating-linear-gradient(108deg,rgba(255,255,255,.5) 0,rgba(255,255,255,.5) 1px,rgba(0,0,0,0) 1px,rgba(0,0,0,0) 4px)';
  const SURFACE       = 'linear-gradient(rgba(255,255,255,.9),rgba(20,30,60,.05)),' + HAIRLINE + ',linear-gradient(#eef1f6,#eef1f6)';
  const SURFACE_TODAY = 'linear-gradient(rgba(255,255,255,.82),rgba(37,99,235,.12)),' + HAIRLINE + ',linear-gradient(#e9eeff,#e9eeff)';
  const SURFACE_SHADOW = '0 10px 28px -16px rgba(25,35,60,.18)';

  const TYPES = [
    ['Árskoðun',          '#1d4ed8'],  // Blue
    ['Brunakerfiskoðun',  '#c3271c'],  // Red
    ['Úðakerfisskoðun',   '#2d8ac6'],  // Ljósblátt — 29.11.2026: ársfjórðungsskoðun vatnsúðakerfis (539/540 setja hana á dagskrá)
    ['Fund',              '#7c3aed'],  // Purple
    ['Uppsetning',        '#d97706'],  // Orange
    ['Annað',             '#16a34a'],  // Green
  ];
  const COLOR  = TYPES.reduce((a, t) => { a[t[0]] = t[1]; return a; }, {});
  const NAMES  = ['mán', 'þri', 'mið', 'fim', 'fös', 'lau', 'sun'];
  const MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní',
                  'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function toast(m) { if (window.Toast && Toast.show) Toast.show(m); else console.log('[vikudagskra]', m); }

  const state = {
    offset: 0,
    jobs: [],
    modal: false,
    editingId: null,
    form: { date: '', time: '09:00', name: '', type: 'Árskoðun', note: '', allday: false }
  };

  // ── dagsetningar ─────────────────────────────────────────────────────────
  function fmt(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
           '-' + String(d.getDate()).padStart(2, '0');
  }
  function monday(base) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return d;
  }
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7 + 3);   // fimmtudagur vikunnar
    const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7 + 3);
    return 1 + Math.round((t - first) / (7 * 864e5));
  }
  function weekLabel(mon) {
    const sun = new Date(mon); sun.setDate(sun.getDate() + 6);
    if (mon.getMonth() === sun.getMonth())
      return mon.getDate() + '.–' + sun.getDate() + '. ' + MONTHS[mon.getMonth()] + ' ' + sun.getFullYear();
    return mon.getDate() + '. ' + MONTHS[mon.getMonth()] +
           (mon.getFullYear() !== sun.getFullYear() ? ' ' + mon.getFullYear() : '') +
           ' – ' + sun.getDate() + '. ' + MONTHS[sun.getMonth()] + ' ' + sun.getFullYear();
  }

  // ── gögn (samstillt gegnum AppSettings) ──────────────────────────────────
  // 2026-09-02: DAGSKRÁIN ER PER STARFSMANN (#350). Slóðin er
  // `vikudagskra.by_staff.<nafn>.jobs`; gamli `vikudagskra.jobs` stendur eftir
  // sem afrit og er lesinn ef nýja greinin er tóm (flutningur í #350).
  function lykill() {
    return (window.BordStarfsmadur && BordStarfsmadur.bordLykill)
      ? BordStarfsmadur.bordLykill('vikudagskra') + '.jobs'
      : 'vikudagskra.jobs';
  }
  function readJobs() {
    if (!window.AppSettings || !AppSettings.path) return [];
    const v = AppSettings.path(lykill());
    if (Array.isArray(v)) return v;
    // Fyrsta opnun þessa starfsmanns: engin grein til enn.
    const nafn = (window.BordStarfsmadur && BordStarfsmadur.get) ? BordStarfsmadur.get() : null;
    if (nafn === 'Agnar') { const g = AppSettings.path('vikudagskra.jobs'); if (Array.isArray(g)) return g; }
    return [];
  }
  // 10.09.2026: `next` er FALL (listi → nýr listi) í öllum köllum hér. Það er reiknað AFTUR á
  // nýjasta lista stillinganna eftir að þær hafa hlaðist, ekki bara á `state.jobs`. `state.jobs`
  // fyllist aðeins þegar reiturinn á Verkborðinu er teiknaður (mount). Glugginn er líka opnaður af
  // Þjónustuborði 5 (368) þar sem reiturinn er ekki til, og þá hefði „Vista á dagskrá" skrifað
  // `[] + nýja verkið` yfir öll verk starfsmannsins.
  // 21.09.2026 (úttekt): `jobs` er FYLKI og fer upp í heilu lagi. `readJobs()` les skyndiminni FLIPANS, svo sami
  // starfsmaður á tveimur tækjum (tölva + sími, eða tveir flipar á „Afgreiðsla") skrifaði sinn gamla lista yfir verk
  // sem hitt tækið hafði bætt við. Nú er grein starfsmannsins lesin FERSK af þjóni rétt fyrir vistun (JSON-slóð —
  // nokkur kB, ekki 1,6 MB blobbinn) og breytingunni (`next` er fall: listi → listi) beitt á ÞANN lista.
  // Bregðist lesturinn gildir fyrri hegðun (skyndiminnið). Skilar fylki, eða null ef ekkert ferskt fékkst.
  async function ferskJobs(nafn) {
    try {
      const sb = window.DB && DB.sb; if (!sb) return null;
      const r = await sb.from('app_settings').select('j:settings->vikudagskra->by_staff->' + nafn + '->jobs').eq('id', 1).maybeSingle();
      if (r.error || !r.data) return null;
      return Array.isArray(r.data.j) ? r.data.j : null;   // null = greinin ekki til enn → readJobs() ræður (erfðir Agnars)
    } catch (_) { return null; }
  }
  // 27.09.2026 (Agnar: „ein dagskrá fyrir alla"): Þjónustuborðið sýnir verk ALLRA starfsmanna. Verk í eigu annars
  // er vistað á grein EIGANDANS (ekki þess sem er við vélina) — annars færðist verkið á milli dagskráa við breytingu.
  async function persistEiganda(nafn, next) {
    if (!window.AppSettings || !AppSettings.save) { toast('Stillingar ekki tilbúnar — dagskráin vistaðist ekki'); return; }
    const ferskt = await ferskJobs(nafn);
    const grunnur = ferskt || (AppSettings.path && AppSettings.path('vikudagskra.by_staff.' + nafn + '.jobs')) || [];
    const ok = await AppSettings.save({ vikudagskra: { by_staff: { [nafn]: { jobs: next(Array.isArray(grunnur) ? grunnur : []) } } } });
    if (!ok) toast('Náði ekki að vista dagskrána');
    try { document.dispatchEvent(new CustomEvent('vikudagskra-breytt')); } catch (_) {}
  }
  async function persist(next) {
    const eig = state.eigandi; state.eigandi = null;
    const nuna = (window.BordStarfsmadur && BordStarfsmadur.get) ? BordStarfsmadur.get() : 'Agnar';
    if (eig && eig !== nuna && typeof next === 'function') return persistEiganda(eig, next);
    const reikna = typeof next === 'function' ? next : () => next;
    state.jobs = reikna(state.jobs);
    render();
    if (!window.AppSettings || !AppSettings.save) { toast('Stillingar ekki tilbúnar — dagskráin vistaðist ekki'); return; }
    // ── 2026-09-02: BÍÐA EFTIR AÐ STILLINGAR HAFI HLAÐIST. Þetta er rótin á
    // „dagskráin vistast stundum ekki". Listinn er skrifaður sem HEILT fylki;
    // sé skrifað áður en `load()` skilar les `readJobs()` úr localStorage-
    // skyndiminninu (eða tómu), og þá fer sú stutta staða á serverinn og étur
    // það sem hin vélin hafði vistað. Ekkert sést — skrifin heppnast.
    if (AppSettings.isLoaded && !AppSettings.isLoaded()) {
      for (let i = 0; i < 40 && !AppSettings.isLoaded(); i++) await new Promise(r => setTimeout(r, 150));
      if (!AppSettings.isLoaded()) { toast('Stillingar hlóðust ekki — dagskráin vistaðist ekki'); return; }
    }
    const nafn = (window.BordStarfsmadur && BordStarfsmadur.get) ? BordStarfsmadur.get() : 'Agnar';
    if (typeof next === 'function') {
      const ferskt = await ferskJobs(nafn);
      state.jobs = reikna(ferskt || readJobs()); render();
    }
    const patch = { vikudagskra: { by_staff: { [nafn]: { jobs: state.jobs } } } };
    const ok = await AppSettings.save(patch);
    if (!ok) toast('Náði ekki að vista dagskrána');
  }

  // ── stílar (hover/animation þarf alvöru CSS) ─────────────────────────────
  function injectCSS() {
    if (document.getElementById('vd-css')) return;
    const s = document.createElement('style');
    s.id = 'vd-css';
    s.textContent = `
      #${SLOT_ID} .vd-cell { transition: box-shadow .12s ease; }
      #${SLOT_ID} .vd-cell:hover { box-shadow: 0 3px 10px rgba(0,0,0,.12); }
      #${SLOT_ID} .vd-nav:hover { background: #2a2c33 !important; }
      #${SLOT_ID} .vd-cta:hover, #${HOST_ID} .vd-cta:hover { filter: brightness(1.14); }
      #${HOST_ID} .vd-nav:hover { background: #2a2c33 !important; }
      .vd-x { opacity: .4; transition: opacity .1s ease, color .1s ease; }
      .vd-x:hover { opacity: 1; color: ${ACCENT} !important; }
      #${HOST_ID} input:focus, #${HOST_ID} select:focus { border-color: ${ACCENT} !important; background: #fff !important; }
      @keyframes vdDim { from { opacity: 0; } to { opacity: 1; } }
      @keyframes vdPop { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
      @media (max-width: 640px) {
        #${SLOT_ID} .vd-grid { grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)) !important; }
      }
      html[data-viewmode="mobile"] #${SLOT_ID} .vd-grid,
      html.slokk-phone-nav #${SLOT_ID} .vd-grid {
        grid-template-columns: repeat(auto-fit, minmax(132px, 1fr)) !important;
      }
    `;
    document.head.appendChild(s);
  }

  // ── vikuræman ────────────────────────────────────────────────────────────
  function dayModel(mon, i, todayStr) {
    const d = new Date(mon); d.setDate(d.getDate() + i);
    const ds = fmt(d);
    const isToday = ds === todayStr, isPast = ds < todayStr;
    const jobs = state.jobs
      .filter(j => j && j.date === ds)
      .sort((a, b) => (String(a.time || '') < String(b.time || '') ? -1 : 1));
    return {
      // Ræman byrjar á DEGINUM Í DAG, svo vikudagsnafnið verður að koma úr
      // dagsetningunni sjálfri — ekki úr sætinu í röðinni. Sama á við um helgina:
      // lau/sun geta lent hvar sem er í ræmunni og þekkjast á vikudeginum.
      ds, name: NAMES[(d.getDay() + 6) % 7], num: d.getDate(), jobs,
      isWeekend: (d.getDay() + 6) % 7 >= 5,
      bg:     isToday ? SURFACE_TODAY : SURFACE,
      border: isToday ? '#2563eb' : '#e5e7eb',
      head:   (isPast && !isToday) ? '#9aa3b2' : '#6b7280',
      numStyle: isToday
        ? 'min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:linear-gradient(180deg,#3b82f6,#1d4ed8);' +
          'color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;box-sizing:border-box'
        : 'font-size:13px;font-weight:800;color:' + (isPast ? '#9aa3b2' : '#16181d')
    };
  }

  function jobHTML(j, small) {
    const tf = small ? 10 : 11, nf = small ? 11 : 12;
    return '<div title="' + esc(j.note || 'Smella til að breyta · draga á Skipulagsbord') + '" data-vd="job" data-vd-id="' + esc(j.id) + '" data-vd-stop="1" draggable="true" ' +
      'style="display:flex;align-items:center;gap:' + (small ? 5 : 6) + 'px;background:#fff;border:1px solid #e5e7eb;' +
      'border-radius:' + (small ? 8 : 9) + 'px;padding:' + (small ? '3px 5px' : '5px 6px') + ';' +
      'box-shadow:0 1px 2px rgba(0,0,0,.06);cursor:pointer">' +
        '<span style="width:4px;align-self:stretch;min-height:' + (small ? 12 : 16) + 'px;border-radius:3px;background:' +
          (COLOR[j.type] || '#8a8f98') + ';flex:none"></span>' +
        (j.allday ? '' :
          '<span style="font-family:ui-monospace,\'Cascadia Mono\',Consolas,monospace;font-size:' + tf +
          'px;font-weight:700;color:#6b7280;flex:none">' + esc(j.time || '') + '</span>') +
        '<span style="font-size:' + nf + 'px;font-weight:700;flex:1;min-width:0;overflow:hidden;' +
          'text-overflow:ellipsis;white-space:nowrap">' + esc(j.name) + '</span>' +
        '<button class="vd-x" data-vd="del" data-vd-id="' + esc(j.id) + '" title="Eyða af dagskrá" ' +
          'style="border:none;background:none;cursor:pointer;padding:0 2px;font-size:' + (small ? 11 : 12) +
          'px;color:#9aa0aa;line-height:1;font-family:inherit">✕</button>' +
      '</div>';
  }

  function cellHTML(m, small) {
    return '<div class="vd-cell" data-vd="day" data-vd-date="' + m.ds + '" title="Smelltu til að skrá verk á þennan dag" ' +
      'style="cursor:pointer;border:1px solid ' + m.border + ';border-radius:12px;background:' + m.bg + ';' +
      'box-shadow:' + SURFACE_SHADOW + ';' +
      'padding:' + (small ? '4px 6px 5px' : '6px 6px 8px') + ';' +
      (small ? 'flex:1;min-height:40px' : 'min-height:86px') + ';box-sizing:border-box;display:flex;flex-direction:column">' +
        '<div style="display:flex;align-items:center;gap:6px;padding:' + (small ? '1px 2px 0' : '2px 2px 0') + '">' +
          '<span style="font-size:' + (small ? 11 : 12) + 'px;font-weight:700;text-transform:uppercase;' +
            'letter-spacing:.5px;color:' + m.head + '">' + m.name + '</span>' +
          '<span style="' + m.numStyle + '">' + m.num + '</span>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:' + (small ? 4 : 5) + 'px;' +
          'margin-top:' + (small ? 3 : 6) + 'px;flex:1">' +
          m.jobs.map(j => jobHTML(j, small)).join('') +
          (!small && !m.jobs.length
            ? '<div style="flex:1;display:flex;align-items:center;justify-content:center;color:#d3d6db;font-size:16px;font-weight:300;padding:4px 0">+</div>'
            : '') +
        '</div>' +
      '</div>';
  }

  function render() {
    const el = document.getElementById(SLOT_ID);
    if (!el) return;
    injectCSS();

    const todayStr = fmt(new Date());
    // Ræman byrjar á DEGINUM Í DAG og telur fram á við (ósk Agnars 6.8.) í stað
    // fastrar mánudagsviku — helgin getur því lent hvar sem er í röðinni.
    const start = new Date(); start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + state.offset * 7);
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => dayModel(start, i, todayStr));

    // Lau/sun eru áfram hálfir reitir hvor ofan á öðrum — lokað um helgar, svo
    // þeir þurfa ekki fulla hæð. Munurinn frá gömlu vikuræmunni er að parið
    // situr núna á sínum rétta stað í röðinni í stað þess að vera alltaf aftast.
    // (Byrji ræman á sunnudegi slitnar parið í sundur — þá stendur hvor um sig
    // einn í hálfum reit á sínum stað.)
    const cols = [];
    for (let i = 0; i < days.length; i++) {
      const m = days[i], nx = days[i + 1];
      if (m.isWeekend && nx && nx.isWeekend) { cols.push([m, nx]); i++; }
      else if (m.isWeekend) cols.push([m]);
      else cols.push(m);
    }

    const navBtn = (act, label, title, extra) =>
      '<button class="vd-nav" data-vd="' + act + '"' + (title ? ' title="' + title + '"' : '') + ' ' +
      'style="height:30px;' + (extra || 'padding:0 12px') + ';border:1px solid #3a3d45;border-radius:10px;' +
      'background:#23252c;color:#fff;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;' +
      'display:inline-flex;align-items:center;justify-content:center;gap:6px">' + label + '</button>';

    el.innerHTML =
      '<div style="background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.4);overflow:hidden;color:#16181d">' +
        // dökki hausinn
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;' +
          'background:linear-gradient(180deg,#2e3037 0%,#17181c 55%,#0c0d10 100%);padding:8px 12px;border-bottom:1px solid #2a2c33">' +
          '<div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap">' +
            '<span style="font-size:11px;font-weight:800;letter-spacing:1.6px;' +
              'background:linear-gradient(180deg,#96c2a4 0%,#4a8563 45%,#1e4631 100%);' +
              '-webkit-background-clip:text;background-clip:text;color:transparent">DAGSKRÁ</span>' +
            '<span style="font-size:16px;font-weight:800;color:#fff">' + esc(weekLabel(start)) + '</span>' +
            '<span style="font-family:ui-monospace,\'Cascadia Mono\',Consolas,monospace;font-size:12px;color:#9aa0aa">· ' +
              (state.offset === 0 ? 'næstu 7 dagar' : '7 daga ræma') + '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px">' +
            navBtn('prev', '‹', 'Fyrri 7 dagar', 'width:32px;padding:0;font-size:16px;line-height:1') +
            navBtn('today', 'Í dag', 'Byrja aftur á deginum í dag') +
            navBtn('next', 'Áfram <span style="font-size:15px;line-height:1">›</span>', 'Næstu 7 dagar') +
            '<div style="width:1px;height:22px;background:#3a3d45;margin:0 4px"></div>' +
            '<button class="vd-cta" data-vd="add" style="height:30px;padding:0 14px;border:1px solid rgba(59,130,246,.45);' +
              'border-radius:10px;background:linear-gradient(180deg,#2c3e5c,#0f1c2e);color:#fff;cursor:pointer;' +
              'font-family:inherit;font-size:13px;font-weight:800;box-shadow:0 2px 8px rgba(15,28,46,.45)">+ Skrá verk</button>' +
          '</div>' +
        '</div>' +
        // vikuræman
        '<div style="padding:10px 12px 12px">' +
          '<div class="vd-grid" style="display:grid;grid-template-columns:repeat(' + cols.length + ',minmax(0,1fr));gap:8px">' +
            cols.map(c => Array.isArray(c)
              ? '<div style="display:flex;flex-direction:column;gap:6px;min-width:0">' +
                  c.map(m => cellHTML(m, true)).join('') +
                '</div>'
              : cellHTML(c, false)).join('') +
          '</div>' +
          '<div style="display:flex;gap:14px;margin-top:10px;padding:0 2px;flex-wrap:wrap">' +
            TYPES.map(t =>
              '<span style="display:flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:#9aa0aa">' +
                '<span style="width:4px;height:12px;border-radius:2px;background:' + t[1] + '"></span>' + t[0] +
              '</span>').join('') +
          '</div>' +
        '</div>' +
      '</div>';
    wireDagskraDrag();
  }

  // ── Drag til Skipulagsbords ───────────────────────────────────────────────
  function wireDagskraDrag() {
    const el = document.getElementById(SLOT_ID);
    if (!el) return;
    el.querySelectorAll('[data-vd="job"]').forEach(div => {
      div.addEventListener('dragstart', e => {
        const id = div.getAttribute('data-vd-id');
        const job = state.jobs.find(j => j.id === id);
        if (!job) return;
        window._vdCalDrag = job;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'vd:' + id);
        div.style.opacity = '.35';
      });
      div.addEventListener('dragend', () => {
        window._vdCalDrag = null;
        div.style.opacity = '';
      });
    });
  }

  // ── skráningargluggi ─────────────────────────────────────────────────────
  function modalHost() {
    let h = document.getElementById(HOST_ID);
    if (!h) { h = document.createElement('div'); h.id = HOST_ID; document.body.appendChild(h); }
    return h;
  }

  function openModal(dateStr, editJob, eigandi) {
    state.modal = true;
    state.eigandiModal = eigandi || null;   // 27.09.2026: verk annars starfsmanns vistast á hans grein
    state.malId = null;   // st-skra-verk setur málið strax á eftir (853efc10)
    state.editingId = editJob ? editJob.id : null;
    state.form = editJob
      ? { date: editJob.date, time: editJob.time || '09:00', name: editJob.name, type: editJob.type || 'Árskoðun', note: editJob.note || '', allday: !!editJob.allday }
      : { date: dateStr || fmt(new Date()), time: '09:00', name: '', type: 'Árskoðun', note: '', allday: false };
    renderModal();
  }
  function closeModal() { state.modal = false; state.editingId = null; state.malId = null; state.eigandiModal = null; renderModal(); }

  function renderModal() {
    const h = modalHost();
    if (!state.modal) { h.innerHTML = ''; return; }
    injectCSS();
    const f = state.form;
    const fld = 'width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #e0e2e7;border-radius:10px;' +
                'background:#f6f7f9;outline:none;font-family:inherit;font-size:13px;color:#16181d';
    const lbl = 'font-size:12px;font-weight:700;color:#6b7280;margin-bottom:4px';

    const isEdit = !!state.editingId;
    h.innerHTML =
      '<div data-vd="close" style="position:fixed;inset:0;background:rgba(10,10,12,.6);display:flex;align-items:center;' +
        'justify-content:center;z-index:4000;animation:vdDim .12s ease;padding:20px">' +
        '<div data-vd-stop="1" style="width:400px;max-width:100%;background:#fff;border-radius:16px;' +
          'box-shadow:0 24px 70px rgba(0,0,0,.5);padding:18px 20px 20px;box-sizing:border-box;' +
          'animation:vdPop .16s ease;color:#16181d">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">' +
            '<h2 style="margin:0;font-size:17px;font-weight:800">' + (isEdit ? 'Breyta verk á dagskrá' : 'Skrá verk á dagskrá') + '</h2>' +
            '<button data-vd="close" style="border:none;background:none;cursor:pointer;font-size:16px;color:#9aa0aa;padding:2px 4px;font-family:inherit">✕</button>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:12px">' +
            // NB `data-original`: #177 (modal dirty-guard) telur <select> ALLTAF
            // breyttan — `defaultValue` er undefined á select, svo ósnert form
            // hefði spurt „óvistaðar breytingar?" við hvern bakgrunnssmell.
            // data-original er þeirra eigin undanþága: ósnert = hreint, en um
            // leið og Agnar skrifar nafn heldur vörnin sér.
            '<div style="display:flex;gap:8px;align-items:flex-end">' +
              '<div style="flex:1"><div style="' + lbl + '">Dagsetning</div>' +
                '<input type="date" id="vd-date" value="' + esc(f.date) + '" data-original="' + esc(f.date) + '" style="' + fld + '"></div>' +
              '<div id="vd-time-wrap" style="width:110px' + (f.allday ? ';display:none' : '') + '">' +
                '<div style="' + lbl + '">Tími</div>' +
                '<input type="time" id="vd-time" value="' + esc(f.time) + '" data-original="' + esc(f.time) + '" style="' + fld + '"></div>' +
              '<label style="display:flex;align-items:center;gap:5px;padding-bottom:9px;cursor:pointer;font-size:12px;font-weight:700;color:#6b7280;white-space:nowrap;flex-shrink:0">' +
                '<input type="checkbox" id="vd-allday"' + (f.allday ? ' checked' : '') + ' style="width:14px;height:14px;cursor:pointer" ' +
                  'onchange="(function(cb){var w=document.getElementById(\'vd-time-wrap\');if(w)w.style.display=cb.checked?\'none\':\'\';})(this)"> Þennan Dag</label>' +
            '</div>' +
            '<div><div style="' + lbl + '">Fyrirtæki / viðskiptavinur</div>' +
              '<div style="display:flex;gap:4px">' +
                // sami fyrirtækjalisti og hraðlínan á Verkborði notar (#231)
                '<input type="text" id="vd-name" list="vb-companies" autocomplete="off" value="' + esc(f.name) + '" ' +
                  'data-original="' + esc(f.name) + '" placeholder="t.d. Distica" style="' + fld + ';flex:1">' +
                '<button data-vd="openco" title="Opna fyrirtækjaspjald" style="height:36px;padding:0 10px;border:1px solid #e0e2e7;border-radius:10px;' +
                  'background:#f6f7f9;cursor:pointer;font-size:15px;flex-shrink:0;font-family:inherit">🏢</button>' +
              '</div>' +
              '<div id="vd-err" style="display:none;font-size:11px;font-weight:600;color:' + ACCENT + ';margin-top:4px">Vantar nafn viðskiptavinar</div></div>' +
            '<div><div style="' + lbl + '">Tegund verks (litur í dagskrá)</div>' +
              '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:6px">' +
                TYPES.map(t => {
                  const on = f.type === t[0];
                  return '<button type="button" data-vd="pick-type" data-vd-type="' + esc(t[0]) + '" aria-pressed="' + (on ? 'true' : 'false') + '" ' +
                    'style="position:relative;display:flex;align-items:center;padding:7px 9px 7px 14px;border:1px solid ' + (on ? t[1] : '#dce4ef') + ';' +
                    'border-radius:8px;background:' + (on ? '#f8fafc' : '#fff') + ';box-shadow:' + (on ? '0 0 0 1px ' + t[1] : '0 1px 2px rgba(2,25,60,.04)') + ';' +
                    'cursor:pointer;font-family:inherit;font-size:12.5px;font-weight:' + (on ? '700' : '600') + ';color:#101e43;text-align:left">' +
                    '<span style="position:absolute;left:4px;top:5px;bottom:5px;width:4px;border-radius:4px;background:' + t[1] + '"></span>' +
                    esc(t[0]) + '</button>';
                }).join('') +
              '</div>' +
              '<select id="vd-type" data-original="' + esc(f.type) + '" style="' + fld + ';cursor:pointer;' +
                'border-left:4px solid ' + (COLOR[f.type] || '#888') + ';padding-left:8px" ' +
                'onchange="(function(s){if(window._vdSyncType)window._vdSyncType(s.value);else{var c=window._vdTC;if(c)s.style.borderLeftColor=c[s.value]||\'#888\'}})(this)">' +
                TYPES.map(t => '<option value="' + t[0] + '"' + (f.type === t[0] ? ' selected' : '') +
                  ' style="background:' + t[1] + ';color:#fff;font-weight:700">' + t[0] + '</option>').join('') +
              '</select></div>' +
            '<div><div style="' + lbl + '">Athugasemd</div>' +
              '<textarea id="vd-note" data-original="' + esc(f.note) + '" placeholder="Valfrjálst" rows="6" ' +
                'style="' + fld + ';resize:vertical;min-height:110px;line-height:1.5">' + esc(f.note) + '</textarea></div>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;gap:8px;margin-top:18px">' +
            '<div>' +
              (isEdit
                ? '<button class="vd-cta" data-vd="del-edit" style="height:36px;padding:0 14px;border:1px solid rgba(195,39,28,.4);border-radius:10px;' +
                    'background:linear-gradient(180deg,#5c1a15,#2e0a08);color:#fff;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700">🗑 Eyða</button>'
                : '') +
            '</div>' +
            '<div style="display:flex;gap:8px">' +
              '<button class="vd-nav" data-vd="close" style="height:36px;padding:0 14px;border:1px solid #3a3d45;border-radius:10px;' +
                'background:#23252c;color:#fff;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700">Hætta við</button>' +
              '<button class="vd-cta" data-vd="save" style="height:36px;padding:0 16px;border:1px solid rgba(59,130,246,.45);border-radius:10px;' +
                'background:linear-gradient(180deg,#2c3e5c,#0f1c2e);color:#fff;cursor:pointer;font-family:inherit;font-size:13px;font-weight:800;' +
                'box-shadow:0 2px 8px rgba(15,28,46,.45)">' + (isEdit ? 'Vista breytingar' : 'Vista á dagskrá') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const name = document.getElementById('vd-name');
    if (name) {
      name.focus();
      // Villuboðin hverfa við innslátt — beint á DOM svo fókus haldist.
      name.addEventListener('input', () => {
        const e = document.getElementById('vd-err');
        if (e && e.style.display !== 'none') { e.style.display = 'none'; name.style.borderColor = '#e0e2e7'; }
      });
    }
  }

  function syncTypeUI(val) {
    const sel = document.getElementById('vd-type');
    if (sel) {
      if (sel.value !== val) sel.value = val;
      sel.style.borderLeftColor = COLOR[val] || '#888';
    }
    const host = document.getElementById(HOST_ID);
    if (!host) return;
    host.querySelectorAll('[data-vd="pick-type"]').forEach(btn => {
      const t = btn.getAttribute('data-vd-type') || '';
      const on = t === val, c = COLOR[t] || '#888';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.style.borderColor = on ? c : '#dce4ef';
      btn.style.background = on ? '#f8fafc' : '#fff';
      btn.style.boxShadow = on ? '0 0 0 1px ' + c : '0 1px 2px rgba(2,25,60,.04)';
      btn.style.fontWeight = on ? '700' : '600';
    });
  }
  window._vdTC = COLOR;   // color map for the select onchange handler above
  window._vdSyncType = syncTypeUI;

  function readForm() {
    const v = id => { const el = document.getElementById(id); return el ? el.value : ''; };
    const allday = !!(document.getElementById('vd-allday') && document.getElementById('vd-allday').checked);
    return { date: v('vd-date'), time: v('vd-time'), name: v('vd-name'), type: v('vd-type'), note: v('vd-note'), allday };
  }

  function saveJob() {
    const f = readForm();
    if (!f.name.trim()) {
      const e = document.getElementById('vd-err'), n = document.getElementById('vd-name');
      if (e) e.style.display = 'block';
      if (n) { n.style.borderColor = ACCENT; n.focus(); }
      return;
    }
    const date = f.date || fmt(new Date());
    const editId = state.editingId;
    const malId = state.malId;
    state.eigandi = editId ? state.eigandiModal : null; state.eigandiModal = null;   // ný verk fara á þann sem skráir
    state.modal = false;
    state.editingId = null;
    state.malId = null;
    renderModal();
    if (editId) {
      persist(jobs => jobs.map(j => j.id !== editId ? j : {
        ...j, date, time: f.time || '09:00', name: f.name.trim(), type: f.type || 'Annað', note: (f.note || '').trim(), allday: !!f.allday
      }));
    } else {
      const job = {
        id: 'vd' + Date.now() + Math.random().toString(36).slice(2, 6),
        date, time: f.time || '09:00', name: f.name.trim(), type: f.type || 'Annað', note: (f.note || '').trim(), allday: !!f.allday
      };
      // 853efc10: verk stofnað úr máli á Þjónustuborði ber númer málsins — borðið sýnir þá daginn og hoppar á hann.
      if (malId != null) job.mal_id = malId;
      persist(jobs => jobs.concat([job]));
    }
  }

  // ── atburðir ─────────────────────────────────────────────────────────────
  // NB: sér-nafnrými `data-vd` (EKKI `data-act`). Vikuræman situr inni í
  // #view-verkbord og #231 hlerar öll `[data-act]` þar — „add"/„del" hefðu
  // annars kveikt á hraðskráningu og eyðingu á máli í borðinu sjálfu.
  document.addEventListener('click', ev => {
    const hit = ev.target.closest('[data-vd]');
    if (!hit) return;
    const act = hit.getAttribute('data-vd');
    // Verk-flísin og gluggakassinn eru „gegnheilir" — smellur inni í þeim má
    // ekki falla í gegn á daginn undir eða á bakgrunn gluggans.
    const stop = ev.target.closest('[data-vd-stop]');
    const throughSolid = stop && hit.contains(stop);

    if (act === 'prev')     { state.offset--; render(); return; }
    if (act === 'next')     { state.offset++; render(); return; }
    if (act === 'today')    { state.offset = 0; render(); return; }
    if (act === 'add')      { ev.stopPropagation(); openModal(fmt(new Date())); return; }
    if (act === 'save')     { ev.preventDefault(); saveJob(); return; }
    if (act === 'del')      { ev.stopPropagation(); { const vid = hit.getAttribute('data-vd-id'); persist(jobs => jobs.filter(j => j && j.id !== vid)); } return; }
    if (act === 'del-edit') { ev.stopPropagation(); const delId = state.editingId; state.eigandi = state.eigandiModal; state.eigandiModal = null; state.modal = false; state.editingId = null; renderModal(); persist(jobs => jobs.filter(j => j && j.id !== delId)); return; }
    if (act === 'job')      { ev.stopPropagation(); const j = state.jobs.find(x => x && x.id === hit.getAttribute('data-vd-id')); if (j) openModal(j.date, j); return; }
    if (act === 'close')    { if (!throughSolid) closeModal(); return; }
    if (act === 'day')      { if (!throughSolid) openModal(hit.getAttribute('data-vd-date')); return; }
    if (act === 'pick-type'){ ev.stopPropagation(); syncTypeUI(hit.getAttribute('data-vd-type') || 'Árskoðun'); return; }
    if (act === 'openco') {
      ev.stopPropagation();
      const nameEl = document.getElementById('vd-name');
      const nafn = (nameEl ? nameEl.value : '').trim();
      if (!nafn) return;
      const go = coId => {
        closeModal();
        if (coId && window._openCompanySafe) { window._openCompanySafe(coId); return; }
        if (window.SalaCustomerHistory && SalaCustomerHistory.open) {
          SalaCustomerHistory.open({ id: '', source: '', kt: '', nafn });
        }
      };
      const SB = (window.DB && window.DB.sb) || null;
      if (SB) {
        SB.from('fyrirtaeki').select('id').ilike('nafn', nafn).is('deleted_at', null).limit(1)
          .then(res => go(res && res.data && res.data.length ? res.data[0].id : null))
          .catch(() => go(null));
      } else { go(null); }
      return;
    }
  });

  document.addEventListener('keydown', ev => {
    if (!state.modal) return;
    if (ev.key === 'Escape') { closeModal(); return; }
    if (ev.key === 'Enter' && document.activeElement.id !== 'vd-note' &&
        document.getElementById(HOST_ID) &&
        document.getElementById(HOST_ID).contains(document.activeElement)) {
      ev.preventDefault(); saveJob();
    }
  });

  // ── ræsing ───────────────────────────────────────────────────────────────
  function mount() {
    if (!document.getElementById(SLOT_ID)) return;
    state.jobs = readJobs();
    render();
  }

  // Stillingar hlaðast eftir á (og breytast þegar annað tæki vistar) → endurteikna.
  if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(mount);
  // Skipt um starfsmann → annad bord.
  // 2026-09-02: BIÐRÖÐ, ekki beint kall. #350 hleðst Á EFTIR þessari skrá, svo
  // `window.BordStarfsmadur` er EKKI til hér — beint `onChange` hvarf þegjandi
  // og borðið skipti aldrei um starfsmann. Biðröðin er óháð hleðsluröð.
  (window.__bordStarfsmadurAskrift = window.__bordStarfsmadurAskrift || []).push(mount);

  window.Vikudagskra = { mount, render, open: openModal, removeJob: id => persist(jobs => jobs.filter(j => j && j.id !== id)) };

  // Samningur við Verkborðið (#231, hönnun V3): „🗓 Á dagskrá" á röð — og
  // „Setja á dagskrá" í VALIÐ MÁL — senda st-skra-verk og bannerinn opnar
  // gluggann með nafn viðskiptavinarins forútfyllt á daginn í dag.
  window.addEventListener('st-skra-verk', ev => {
    const d = (ev && ev.detail) || {};
    const nafn = String(d.name || '').trim();
    const note = String(d.note || '').trim();
    openModal(fmt(new Date()));
    state.malId = d.id != null && d.id !== '' ? d.id : null;   // 853efc10: verkið man úr hvaða máli það kom
    // 2026-08-29 (Agnar): athugasemd málsins fylgir núna með. Gildin fara í
    // state.form — ekki bara í DOM — því renderModal les ALLTAF úr state.form;
    // væri þetta aðeins sett í reitinn hyrfi það við fyrstu endurteikningu
    // (t.d. þegar smellt er á „Þennan dag"). renderModal skrifar líka
    // data-original, svo #177 (dirty-guard) telji forútfylltan glugga óbreyttan.
    if (nafn) state.form.name = nafn;
    if (note) state.form.note = note;
    if (nafn || note) renderModal();
    const n = document.getElementById('vd-name');
    if (n && nafn) n.select();
  });

  // Borðið kann að vera teiknað ÁÐUR en þessi skrá er lesin: #231 og #303 eru
  // bæði `defer` og #231 situr ~50 script-tögum framar, svo `renderAll()` hafði
  // þegar keyrt og séð `window.Vikudagskra === undefined` — reiturinn stóð eftir
  // tómur og ekkert kveikti á honum aftur. Því mountum við okkur sjálf hér, og
  // aftur við `load` fyrir seinni teikningu borðsins.
  mount();
  window.addEventListener('load', mount);

  console.log('[vikudagskra] installed');
})();
