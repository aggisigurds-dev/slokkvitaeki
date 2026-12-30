/* === SLÖKKVIKERFIS SKOÐUN — skýrslublaðið sem 🍳-flipi á fyrirtækjaprófílnum (2026-09-21) ===
 *
 * Ósk Agnars: prófíllinn efst eins og í Ársskoðun, og skýrslan „þar sem slökkvitækjayfirlitið er".
 * Bannerinn, myndin, nótan, aðgerðastikan og Samskipti-kortið eru prófílsins sjálfs (features.js
 * Companies.openDetail + 223/363/111 …) og eru EKKI afrituð. Þessi pappi bætir við:
 *
 *   1. Þjónustuflipum undir Samskiptum: 🧯 Slökkvitæki · 🚨 Brunakerfi · 🍳 Slökkvikerfi. 🍳 aðeins á fyrirtækjum
 *      sem eiga röð í `slokkvikerfi`; 🚨 aðeins á þeim sem eru á áskriftarlista brunakerfa eða eiga
 *      brunakerfisskýrslu (hýsir vinnusíðu 274, sjá synaBru). Fyrirtæki sem er aðeins í 🧯 fær enga flipa. Flipinn skiptir AÐEINS um neðri helminginn: „Úttekt búin"-takkinn og
 *      `.uttekt-cols` (tækjalistinn) víkja fyrir blaðinu. Ekkert er fjarlægt úr DOM-inu, aðeins falið.
 *   2. Blaðinu: vinnuformið ER skýrslan (sama blað á skjá og á prenti), 1:1 við eyðublaðið
 *      slokkvikerfis-uttekt-tomt-eyoublad.pdf. Reitirnir eru óháðir eins og á pappírnum:
 *      Í lagi = fjöldi eða x · Ekki í lagi = fjöldi eða x · Sjá ath. = númer athugasemdar.
 *      Línur mega standa auðar. „Ekki í lagi" kveikir á athugasemd; ekki hægt að ljúka án texta.
 *   3. Kostnaðarlínum (Skoðun · Akstur · Skýrslugerð · Vinna · Annar kostnaður) — fara á reikning,
 *      ekki á skýrsluna. Tómt verð = „verð vantar", aldrei gisk.
 *
 * Geymsla: `slokkvikerfi_skodanir` (ein röð per kerfi, ár og umferð — tvær skoðanir á ári síðan 30.12.2026; data/kostnadur jsonb). Röðin verður til
 * við FYRSTU breytingu, ekki við að opna flipann. Sjálfvistun með updated_at-verði: uppfærslan
 * krefst þess að updated_at sé það sem síðast var lesið — hafi önnur vél skrifað á milli skilar
 * þjónninn engri röð og blaðið segir frá því í stað þess að yfirskrifa (galli E2 í 273).
 * „✓ Vistað" birtist AÐEINS eftir að þjónninn hefur skilað röðinni (skill heidarlegt-vidmot).
 *
 * „Ljúka skoðun" setur skrefið „Skoðað", uppfærir búnaðargrunnlínu kerfisins og vistar skýrsluna sem
 * vektor-PDF: bucket `samningar/slokkvikerfi-skyrslur/<fid>/` + customer_documents (doc_type og
 * vidskiptategund = 'slokkvikerfi') → skrefið „Skýrsla". auto_pair_customer_document hunsar tegundina,
 * svo skýrslan getur aldrei orðið falskt úttektarpar. HÚN FER EKKI í CompanyAttachments: 199 (attKind)
 * myndi lesa „skoðunarskýrsla" í skráarnafninu sem slökkvitækja-úttekt og lita ár 🧯 grænt — sama gildra
 * og brunakerfið lenti í 29.07.2026. Skjalaspjaldið fær sinn þriðja flokk í sér verki.
 * REIKNINGUR (05.10.2026, Agnar: „getum ekki útbúið reikninginn, bara skýrsluna — fyrir Varmaland … láta þetta virka
 * svipað og fyrirtæki í þjónustu ársskoðun … fari svo í kröfuyfirlit með skýrslunni og sendir hana með"):
 * „🧾 Búa til reikning" eftir að skoðun er lokið — sama ferill og 165 (Ársskoðun): forskoðun reikningsins
 * (SalaInvoice) → „Staðfesta" → sala í `solur` (status final, greitt_med reikningur, source 'slokkvikerfi',
 * customer_id/kt/base) → reikningur PDF í skjöl (233) → Kröfu yfirlit, sem sendir slökkvikerfisskýrsluna með (166).
 * Gagnagrunnurinn merkir söluna vidskiptategund 'slokkvikerfi' (sql/slokkvikerfi_reikningur.sql) svo hún litar
 * hvorki slökkvitækjaárið (187/190) né parast við úttektarskýrslu. Skoðunin er TEKIN (reikningur_at) áður en salan
 * verður til, svo tvær vélar geta ekki búið til tvo reikninga; sala_id tengir þær á eftir. Ógilt sala opnar aftur.
 *
 * Public: window.SlokkvikerfiSkyrsla = { mount, prenta, endurlesa(fid), veljaFlipa(flipi) }.
 */
(() => {
  if (window.__slokkvikerfiSkyrslaInstalled) return;
  window.__slokkvikerfiSkyrslaInstalled = true;

  const FELAG = 'Brunahólf slökkvitæki ehf';
  const FOTUR_GAMALL = FELAG + ' · Hlíðasmári 10, 201 Kópavogur · sími 547-0100';
  // 03.12.2026 (prófun 2): fóturinn bar úrelt heimilisfang og síma á meðan úðakerfis- og stigleiðsluskýrslan lásu AppSettings.branding.
  // Sama heimild núna (541 tol.branding); gamli textinn stendur aðeins ef stillingin næst ekki.
  function fotur() {
    try {
      const br = window.UdaSkyrslaPdf && UdaSkyrslaPdf.tol && UdaSkyrslaPdf.tol.branding && UdaSkyrslaPdf.tol.branding();
      if (br && br.heimili) return [br.felag, br.heimili, br.simi ? 'sími ' + br.simi : '', br.netfang].filter(Boolean).join(' · ');
    } catch (_) {}
    return FOTUR_GAMALL;
  }
  const LOGO = '/img/brunaholf-logo.png';
  const BUNADUR = ['Slökkvimiðill / fj. kerfa', 'Hylki', 'Þrýstiprófunartími hylkja', 'Hylkjaþrýstingur', 'Hæðarmæling', 'Dreifilögn', 'Dreifistútar', 'Tengigrein', 'Festingar', 'Þrýstislöngur', 'Stýrislöngur', 'Deililokar', 'Afhleypivír', 'Afhleypihylki', 'Stjórnstöð', 'Handboðar f. afhl.', 'Bræðivör f. afhl.'];
  const VOKTUN = ['Þjónustubók í vasa', 'Þjónustusamningur', 'Handvirk afhleyping — neyðar', 'Sjálfvirk afhleyping', 'Fjarvöktun (boð um bruna og bilun)'];
  const KOSTN = [['skodun', 'Skoðun slökkvikerfis', 'magn'], ['akstur', 'Akstur', 'km / ferð'], ['skyrsla', 'Skýrslugerð', 'magn'], ['vinna', 'Vinna', 'klst']];
  const LS_MADUR = 'slokkvikerfi_skodunarmadur';   // þægindi eins vafra: síðasta nafn skoðunarmanns

  const S = { fid: null, kerfi: [], bru: false, k: null, rod: null, sala: null, data: null, kost: null, flipi: 'ars', timer: null, saving: false, dirty: false, stoppad: false };

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function toast(m) { if (window.Toast && Toast.show) Toast.show(m); else console.log('[slokkvikerfi-skyrsla]', m); }
  function dm(iso) { if (!iso) return ''; const p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function isoUr(s) {
    const m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(String(s).trim()); if (!m) return null;
    const d = +m[1], mo = +m[2], y = +m[3], t = new Date(y, mo - 1, d);
    if (t.getFullYear() !== y || t.getMonth() !== mo - 1 || t.getDate() !== d) return null;
    return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
  }
  function idag() { const d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function kr(n) { return Math.round(n).toLocaleString('is-IS') + ' kr'; }
  // 28.12.2026 (Agnar: skýrslan á að fylgja árinu sem skoðunin var gerð): ólokin skoðun frá fyrra ári sem er opnuð eftir áramót heldur sínu ári.
  // Umferð ársins (1. eða 2. skoðun): v_slokkvikerfi_yfirlit ræður hvenær sú næsta opnast. Heiti hennar er aðeins sýnt frá 2. umferð.
  const _umf = {};
  const umfNr = () => (S.rod && +S.rod.umferd) || (S.k && _umf[S.k.id]) || 1;
  const umf = () => (umfNr() > 1 ? ' · ' + umfNr() + '. skoðun' : '');
  function arNu() { const nu = new Date().getFullYear(); return S.rod && S.rod.id === S.arFyrra ? nu - 1 : nu; }
  function notandi() { try { return (window.CurrentUser && CurrentUser.name) || localStorage.getItem(LS_MADUR) || 'app'; } catch (_) { return 'app'; } }
  function lokad() { return !!(S.rod && S.rod.status === 'final'); }
  // Reikningur læsir kostnaðarlínunum — nema salan hafi verið ógilt (þá má gera nýjan reikning).
  function reiknLas() {
    if (S.sala && S.sala.status === 'void') return false;
    return !!(S.rod && (S.rod.reikningur_at || S.rod.sala_id));
  }
  function $(sel) { const h = document.getElementById('_sks-host'); return h ? h.querySelector(sel) : null; }

  // ── gögn ────────────────────────────────────────────────────────────────────
  function tomtBlad(k, co) {
    let madur = ''; try { madur = localStorage.getItem(LS_MADUR) || ''; } catch (_) {}
    const grunn = Array.isArray(k.bunadur) ? k.bunadur : [];
    return {
      haus: { samn: k.samn_nr || '', vidsk: co.nafn || '', tengil: [co['tengiliður'] || co.tengilidur || '', co.netfang || ''].filter(Boolean).join(' · '),
        heim: co.heimilisfang || '', postnr: co.postnumer || '', simi: co.simi || co.farsimi || '', dags: idag(), dagsurb: '', madur: madur,
        thjon: k.thjonustuadili || FELAG, fjarg: k.fjargaesluadili || '', upps: k.uppsetningaradili || '', stadur: 'Kópavogur' },
      // Tegund + stk. erfast úr grunnlínu kerfisins (síðasta skýrsla); niðurstöðurnar ekki.
      bun: BUNADUR.map((_, i) => ({ teg: (grunn[i] && grunn[i].teg) || '', stk: (grunn[i] && grunn[i].stk) || '' })),
      auk: [{}, {}], vok: VOKTUN.map(() => ({})), eld: [{}, {}, {}, {}], annad: ''
    };
  }
  function radir(d) {
    const ut = [];
    d.bun.forEach((r, i) => ut.push({ hop: 'bun', i, r, heiti: BUNADUR[i] }));
    d.auk.forEach((r, i) => ut.push({ hop: 'auk', i, r, heiti: r.heiti || '' }));
    d.vok.forEach((r, i) => ut.push({ hop: 'vok', i, r, heiti: VOKTUN[i] }));
    d.eld.forEach((r, i) => ut.push({ hop: 'eld', i, r, heiti: r.heiti || '' }));
    return ut;
  }
  function athNr(d) { let n = 0; const m = {}; radir(d).forEach(x => { if (x.r.ath) m[x.hop + ':' + x.i] = ++n; }); return m; }
  // Verðútreikningur að fyrirmynd Ársskoðunar (129): línur = fjöldi × per stk × (1 − afsl.%), svo
  // Skýrslugerð og Akstur, heildarafsláttur %, VSK 24%. Tómt verð telst EKKI sem 0 kr heldur „vantar".
  const VSK = 0.24;
  const LINUR = [['skodun', '🍳 Skoðun slökkvikerfis', 'stk'], ['vinna', '🛠 Vinna', 'klst']];
  // Íslenskt snið: „25.000“ = 25000 og „1,5“ = 1.5 — en „1.5“ klst má ekki verða 15. Punktur telst þúsundaskil AÐEINS
  // þegar nákvæmlega þrír tölustafir fylgja; annars er hann aukastafamerki.
  function tala(v) { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function linuSumma(r, sjalfgMagn) { const v = tala(r && r.verd); if (!v) return null; const m = tala(r.magn) || sjalfgMagn; return m * v * (1 - Math.min(100, Math.max(0, tala(r.afsl))) / 100); }
  function reikna(ko) {
    ko = ko || {};
    const hlutar = [];
    LINUR.forEach(x => hlutar.push(linuSumma(ko[x[0]] || {}, 1)));
    (ko.annad || []).forEach(r => hlutar.push(linuSumma(r, 1)));
    hlutar.push(linuSumma(ko.skyrsla || {}, 1)); hlutar.push(linuSumma(ko.akstur || {}, 1));
    const med = hlutar.filter(x => x != null);
    if (!med.length) return null;
    const brutto = med.reduce((a, b) => a + b, 0), afslPct = Math.min(100, Math.max(0, tala(ko.afslattur)));
    const afsl = brutto * afslPct / 100, anVsk = brutto - afsl, vsk = anVsk * VSK;
    return { brutto, afsl, afslPct, anVsk, vsk, medVsk: anVsk + vsk };
  }
  function summa(ko) { const r = reikna(ko); return r ? r.anVsk : null; }

  async function saekjaKerfi(fid) {
    const sb = SB(); if (!sb) return [];
    const { data, error } = await sb.from('slokkvikerfi').select('*').eq('fyrirtaeki_id', fid).order('id');
    if (error) { console.warn('[slokkvikerfi-skyrsla] kerfi', error); return []; }
    return data || [];
  }
  async function saekjaSkodun(k) {
    const sb = SB(); if (!sb) return null;
    const nu = new Date().getFullYear();
    const { data, error } = await sb.from('slokkvikerfi_skodanir').select('*').eq('kerfi_id', k.id).in('ar', [nu, nu - 1]).order('ar', { ascending: false }).order('umferd', { ascending: false }).limit(8);
    if (error) { console.warn('[slokkvikerfi-skyrsla] skodun', error); return null; }
    const l = data || [], arsins = l.filter((x) => +x.ar === nu);
    _umf[k.id] = 1;
    if (arsins.length) {
      // Skoðun er til á árinu: sýnin segir hvort hún er enn sú sem unnið er í eða hvort næsta umferð er komin að. Bregðist hún stendur nýjasta skoðunin.
      const y = await sb.from('v_slokkvikerfi_yfirlit').select('skodun_id,umferd').eq('kerfi_id', k.id).limit(1);
      const v = !y.error && y.data && y.data[0];
      _umf[k.id] = (v && +v.umferd) || +arsins[0].umferd || 1;
      if (v && !v.skodun_id) return null;
      return (v && arsins.find((x) => x.id === v.skodun_id)) || arsins[0];
    }
    // Engin skoðun á líðandi ári: ólokin skoðun frá fyrra ári. Lokin skoðun fyrra árs er ekki opnuð sem ný.
    const r = l.find((x) => x.status !== 'final' && Date.now() - Date.parse(x.dags_skodunar || x.created_at || x.updated_at) < 275 * 86400000) || null;   // 9 mánuðir, sama mörk og 129
    if (r && +r.ar < nu) S.arFyrra = r.id;   // heldur árinu sínu líka eftir að henni er lokið í þessari lotu
    return r;
  }

  // ── vistun ──────────────────────────────────────────────────────────────────
  // Kostnaðarlínur má laga eftir að skoðun er lokið (verð liggur oft ekki fyrir á staðnum) — aðeins reikningur læsir þeim.
  function merkjaBreytt() {
    if (S.stoppad || reiknLas()) return;
    S.dirty = true; stadaTexti('…', '');
    clearTimeout(S.timer); S.timer = setTimeout(vista, 1200);
  }
  function stadaTexti(t, cls, title) { const e = $('#_sks-saved'); if (e) { e.textContent = t; e.className = '_sks-saved ' + (cls || ''); e.title = title || ''; } }
  function dalkar() {
    const h = S.data.haus;
    return { data: S.data, kostnadur: S.kost, dags_skodunar: h.dags || null, dags_urbota: h.dagsurb || null, skodunarmadur: (h.madur || '').trim() || null, updated_by: notandi() };
  }
  async function vista() {
    if (S.saving) { S.dirty = true; return false; }
    const sb = SB(); if (!sb) { stadaTexti('⚠ Engin tenging — óvistað', 'villa'); return false; }
    S.saving = true; S.dirty = false;
    let ok = false, villa = '';
    try {
      if (!S.rod) {
        const ny = Object.assign({ kerfi_id: S.k.id, fyrirtaeki_id: S.fid, ar: arNu(), umferd: umfNr() }, dalkar());
        const { data, error } = await sb.from('slokkvikerfi_skodanir').insert(ny).select('*');
        if (error) {
          // unique(kerfi_id, ar, umferd): önnur vél stofnaði skoðunina á undan
          if (String(error.code) === '23505') { S.stoppad = true; villa = 'Önnur vél stofnaði skoðun ' + arNu() + ' á sama tíma — endurhlaða til að sjá hana'; }
          else villa = error.message || String(error);
        } else if (data && data[0]) { S.rod = data[0]; ok = true; }
        else villa = 'Þjónninn skilaði engri röð';
      } else {
        const { data, error } = await sb.from('slokkvikerfi_skodanir').update(dalkar()).eq('id', S.rod.id).eq('updated_at', S.rod.updated_at).select('id,updated_at,status');
        if (error) villa = error.message || String(error);
        else if (data && data[0]) { S.rod.updated_at = data[0].updated_at; ok = true; }
        else { S.stoppad = true; villa = 'Skoðuninni var breytt annars staðar á meðan — endurhlaða áður en haldið er áfram'; }
      }
    } catch (e) { villa = (e && e.message) || String(e); }
    S.saving = false;
    if (ok) stadaTexti('✓ Vistað ' + new Date().toLocaleTimeString('is-IS', { hour: '2-digit', minute: '2-digit' }), 'ok');
    else { stadaTexti('⚠ Vistaðist ekki', 'villa', villa); toast('⚠ Skoðunin vistaðist ekki: ' + villa); if (S.stoppad) syna(); }
    if (ok && S.dirty) { clearTimeout(S.timer); S.timer = setTimeout(vista, 400); }
    return ok;
  }

  // ── blaðið ──────────────────────────────────────────────────────────────────
  function reitir(hop, i, r, meta, ro) {
    const d = ' data-hop="' + hop + '" data-i="' + i + '"' + (ro ? ' disabled' : '');
    return (meta ? '<td><input class="ci" data-f="teg"' + d + ' value="' + esc(r.teg || '') + '"></td><td><input class="ci c" inputmode="numeric" data-f="stk"' + d + ' value="' + esc(r.stk || '') + '"></td>' : '') +
      '<td><input class="ci c" data-f="il"' + d + ' value="' + esc(r.il || '') + '"></td>' +
      '<td><input class="ci c bad" data-f="ek"' + d + ' value="' + esc(r.ek || '') + '"></td>' +
      '<td><button type="button" class="ath' + (r.ath ? ' on' : '') + '" data-ath="1"' + d + '></button></td>';
  }
  function bladHtml() {
    const d = S.data, h = d.haus, ro = lokad();
    const dis = ro ? ' disabled' : '';
    const hi = (key, ph, dags) => dags
      ? '<input class="ci" inputmode="numeric" data-dagur="' + key + '" placeholder="dd/mm/áááá" value="' + esc(dm(h[key])) + '"' + dis + '>'
      : '<input class="ci" data-haus="' + key + '" placeholder="' + (ph || '') + '" value="' + esc(h[key] || '') + '"' + dis + '>';
    const hd = (l, key, dags) => '<tr><th class="l" style="width:48%">' + l + '</th><td>' + hi(key, '', dags) + '</td></tr>';
    const col6 = '<colgroup><col style="width:34%"><col style="width:24%"><col style="width:10%"><col style="width:10%"><col style="width:11%"><col style="width:11%"></colgroup>';
    const col4 = '<colgroup><col style="width:58%"><col style="width:14%"><col style="width:14%"><col style="width:14%"></colgroup>';
    return '<div class="sh-top"><div class="samn">Samn. nr' + hi('samn') + '</div><h3>Skoðunarskýrsla<br>slökkvikerfis</h3><div class="logo"><img src="' + LOGO + '" alt="Brunahólf — Slökkvitæki ehf." onerror="this.style.display=\'none\'"></div></div>' +
      '<div class="sh-head"><div class="cust"><label>Viðskiptavinur</label>' + hi('vidsk') + '<label>Tengiliður / netfang</label>' + hi('tengil') + '<label>Heimilisfang</label>' + hi('heim') + '<label>Póstnúmer og staður</label>' + hi('postnr') + '<label>Sími</label>' + hi('simi') + '</div>' +
      '<table>' + hd('Dags. skoðunar', 'dags', true) + hd('Dags. viðgerða / úrbóta', 'dagsurb', true) + hd('Nafn skoðunarmanns', 'madur') + hd('Nafn þjónustuaðila', 'thjon') + hd('Nafn fjargæsluaðila', 'fjarg') + hd('Nafn uppsetningaraðila', 'upps') + '</table></div>' +
      '<div class="sh-cols"><div><div class="grp">Prófanir</div><table>' + col6 + '<tr><th class="l">Búnaður</th><th>Tegund</th><th>Stk.</th><th>Í lagi</th><th>Ekki í lagi</th><th>Sjá ath.</th></tr>' +
        d.bun.map((r, i) => '<tr><td class="l">' + BUNADUR[i] + '</td>' + reitir('bun', i, r, true, ro) + '</tr>').join('') +
        d.auk.map((r, i) => '<tr><td><input class="ci b" placeholder="Annar búnaður" data-f="heiti" data-hop="auk" data-i="' + i + '" value="' + esc(r.heiti || '') + '"' + dis + '></td>' + reitir('auk', i, r, true, ro) + '</tr>').join('') +
        '</table>' + (ro ? '' : '<button type="button" class="addrow" data-baeta="auk">＋ Bæta við búnaðarlínu</button>') + '</div>' +
      '<div><div class="grp">Prófanir</div><table>' + col4 + '<tr><th class="l">Vöktun og fl.</th><th>Í lagi</th><th>Ekki í lagi</th><th>Sjá ath.</th></tr>' +
        d.vok.map((r, i) => '<tr><td class="l">' + VOKTUN[i] + '</td>' + reitir('vok', i, r, false, ro) + '</tr>').join('') + '</table>' +
        '<div class="grp">Uppsetning eldhústækja miðað við dreifistúta</div><table>' + col4 + '<tr><th class="l">Eldhústæki</th><th>Í lagi</th><th>Ekki í lagi</th><th>Sjá ath.</th></tr>' +
        d.eld.map((r, i) => '<tr><td><input class="ci b" placeholder="Heiti tækis" data-f="heiti" data-hop="eld" data-i="' + i + '" value="' + esc(r.heiti || '') + '"' + dis + '></td>' + reitir('eld', i, r, false, ro) + '</tr>').join('') +
        '</table>' + (ro ? '' : '<button type="button" class="addrow" data-baeta="eld">＋ Bæta við eldhústæki</button>') + '</div></div>' +
      '<div class="grp">Athugasemdir / úrbætur</div><div class="athbox"><b>Athugasemdir:</b><div id="_sks-ath"></div><b>Annað:</b> <input class="ci annad" id="_sks-annad" value="' + esc(d.annad || '') + '"' + dis + '></div>' +
      '<div class="disc">Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.</div>' +
      '<div class="sig"><div>' + hi('stadur') + 'Staður</div><div><input class="ci" disabled id="_sks-sigdags" value="' + esc(dm(h.dags)) + '">Dagsetning</div><div><input class="ci" disabled id="_sks-sigmadur" value="' + esc(h.madur || '') + '">Nafn skoðunarmanns — starfsmannsnúmer<br><b>F.h. ' + esc(FELAG) + '</b></div></div>' +
      '<div class="ft">' + esc(fotur()) + '</div>';
  }
  function uppfaeraAth() {
    const d = S.data, nr = athNr(d), ro = lokad();
    const host = document.getElementById('_sks-host'); if (!host) return;
    host.querySelectorAll('button.ath').forEach(b => { const n = nr[b.dataset.hop + ':' + b.dataset.i]; b.textContent = n || ''; b.classList.toggle('on', !!n); });
    const l = radir(d).filter(x => x.r.ath);
    const e = host.querySelector('#_sks-ath'); if (!e) return;
    e.innerHTML = l.length ? '<ol>' + l.map(x => '<li><input class="ci" placeholder="' + esc(x.heiti || 'Lína') + ' — hvað er að og hvað þarf að gera?" data-athtxt="1" data-hop="' + x.hop + '" data-i="' + x.i + '" value="' + esc(x.r.athTxt || '') + '"' + (ro ? ' disabled' : '') + '></li>').join('') + '</ol>'
      : '<div class="hint">Smelltu á reit í „Sjá ath." til að fá númeraða athugasemd.</div>';
  }
  function kostHtml() {
    const ko = S.kost, ro = reiknLas(), dis = ro ? ' disabled' : '';
    const inn = (attr, kf, gildi, ph, cls) => '<input class="kf' + (cls ? ' ' + cls : '') + '" inputmode="decimal" placeholder="' + ph + '" data-kf="' + kf + '"' + attr + ' value="' + esc(gildi == null ? '' : gildi) + '"' + dis + '>';
    const lina = (attr, heitiHtml, r, ein) => '<div class="kline">' + heitiHtml + inn(attr, 'magn', r.magn, ein) + inn(attr, 'verd', r.verd, 'kr') + inn(attr, 'afsl', r.afsl, '%') + '<div class="ksum" data-ksum="1"' + attr + '></div></div>';
    const vegna = ko.vegna != null ? ko.vegna : 'Skoðun slökkvikerfis — ' + (S.k.heiti || '') + (S.data.haus.dags ? ', ' + dm(S.data.haus.dags) : '');
    return '<div class="kglosur"><div class="khd"><b>📝 MINNISPUNKTAR</b><span class="sp"></span><span class="hint">innanhúss — fer hvorki á skýrslu né reikning</span></div>' +
      '<textarea class="kgl" data-ktop="glosur" rows="5" placeholder="t.d. sækja bræðivör 182°C × 6 · vinna: skipt um afhleypivír · hringja í kokkinn fyrir komu"' + dis + '>' + esc(ko.glosur || '') + '</textarea></div>' +
      '<div class="khd"><b>🧾 REIKNINGUR</b><span class="sp"></span><span id="_sks-kvantar"></span></div>' +
      '<div class="kstada"><span class="' + (S.rod && S.rod.skyrsla_at ? 'ok' : 'bid') + '">📄 Skoðunarskýrsla ' + arNu() + umf() + ' — ' + (S.rod && S.rod.skyrsla_at ? 'PDF vistað ' + esc(dm(S.rod.skyrsla_at)) : lokad() ? 'skoðun lokið, PDF VANTAR' : 'í vinnslu') + '</span>' +
        '<span class="' + (ro ? 'ok' : 'bid') + '">🧾 Reikningur ' + arNu() + umf() + ' — ' + reiknStada() + '</span></div>' +
      '<div class="kskjol"><span class="hint">Vistaðar skýrslur:</span> <span id="_sks-skyrslur"><span class="hint">…</span></span></div>' +
      '<label class="klbl">🧾 Texti á reikning <small>sést sem „Vegna…" lína á reikningnum</small></label><input class="kf t" data-ktop="vegna" value="' + esc(vegna) + '"' + dis + '>' +
      '<div class="kline h"><div>Tegund</div><div>Fjöldi</div><div>Per stk</div><div>Afsl.</div><div>Samtals</div></div>' +
      LINUR.map(x => lina(' data-k="' + x[0] + '"', '<div>' + x[1] + '</div>', ko[x[0]] || {}, x[2])).join('') +
      (ko.annad || []).map((r, i) => lina(' data-ka="' + i + '"', '<div class="kfri"><input class="kf t" placeholder="Annar kostnaður — lýsing" data-kf="heiti" data-ka="' + i + '" value="' + esc(r.heiti || '') + '"' + dis + '>' + (ro ? '' : '<button type="button" class="kx" data-kx="' + i + '" title="Fjarlægja línu">✕</button>') + '</div>', r, 'stk')).join('') +
      (ro ? '' : '<button type="button" class="addrow" data-baeta="kost">＋ Bæta við vöru eða þjónustu</button>') +
      '<div class="kline sep">' + '<div>📋 Skýrslugerð</div><div></div>' + inn(' data-k="skyrsla"', 'verd', (ko.skyrsla || {}).verd, 'kr') + '<div></div><div class="ksum" data-ksum="1" data-k="skyrsla"></div></div>' +
      '<div class="kline">' + '<div>🚗 Akstur</div>' + inn(' data-k="akstur"', 'magn', (ko.akstur || {}).magn, '×') + inn(' data-k="akstur"', 'verd', (ko.akstur || {}).verd, 'kr') + '<div></div><div class="ksum" data-ksum="1" data-k="akstur"></div></div>' +
      '<div class="ktot"><div><span>Án vsk</span><b id="_sks-t-brutto"></b></div>' +
        '<div><span>Afsláttur <input class="kf mini" inputmode="decimal" placeholder="%" data-ktop="afslattur" value="' + esc(ko.afslattur == null ? '' : ko.afslattur) + '"' + dis + '> %</span><b id="_sks-t-afsl"></b></div>' +
        '<div><span>VSK 24%</span><b id="_sks-t-vsk"></b></div>' +
        '<div class="alls"><span>SAMTALS M. VSK</span><b id="_sks-t-alls"></b></div></div>' +
      reiknTakkar(ro);
  }
  // Summur uppfærðar Á STAÐNUM — engin endurteikning, svo Tab milli reita heldur fókus.
  function uppfaeraSummur() {
    const host = document.getElementById('_sks-host'); if (!host || !S.kost) return;
    const ko = S.kost;
    host.querySelectorAll('[data-ksum]').forEach(e => {
      const r = e.dataset.ka != null ? (ko.annad || [])[+e.dataset.ka] : ko[e.dataset.k];
      const su = linuSumma(r || {}, 1);
      e.textContent = su == null ? '—' : kr(su); e.classList.toggle('tom', su == null);
    });
    const t = reikna(ko), set = (id, v) => { const e = host.querySelector(id); if (e) e.textContent = v; };
    set('#_sks-t-brutto', t ? kr(t.brutto) : '—'); set('#_sks-t-afsl', t && t.afsl ? '− ' + kr(t.afsl) : '—');
    set('#_sks-t-vsk', t ? kr(t.vsk) : '—'); set('#_sks-t-alls', t ? kr(t.medVsk) : '—');
    const v = host.querySelector('#_sks-kvantar');
    if (v) v.innerHTML = tala((ko.skodun || {}).verd) ? '' : '<span class="vantar">⚠ Verð á skoðun vantar</span>';
  }
  function vantar() {
    const d = S.data, v = [], r = radir(d);
    if (!(d.haus.madur || '').trim()) v.push('nafn skoðunarmanns vantar');
    if (!d.haus.dags) v.push('dagsetning skoðunar vantar');
    if (!r.some(x => x.r.il || x.r.ek)) v.push('engin lína merkt');
    const oa = r.filter(x => x.r.ath && !(x.r.athTxt || '').trim()).length; if (oa) v.push(oa + ' athugasemd án texta');
    const oe = r.filter(x => x.r.ek && !x.r.ath).length; if (oe) v.push(oe + ' lína „Ekki í lagi" án athugasemdar');
    return v;
  }

  // 03.12.2026 (547): sömu atriði og vantar() — en sem viðvaranir með ramma um reitina og „Ljúka samt". Agnar: „engar læsingar",
  // „leyfa okkur að hunsa ef reglan er of ströng". Bætt við: mótsagnir (lína merkt bæði í lagi og ekki í lagi), dagsetning á
  // öðru ári en skýrslan, dagsetning fram í tímann, úrbótadagur á undan skoðunardegi.
  function athuga() {
    const d = S.data, L = [], r = radir(d);
    const H = () => document.getElementById('_sks-host');
    const q = (sel) => () => { const h = H(); return h && h.querySelector(sel); };
    const qa = (sel) => () => { const h = H(); return h ? h.querySelectorAll(sel) : []; };
    const rs = (x, f) => '[data-f="' + f + '"][data-hop="' + x.hop + '"][data-i="' + x.i + '"]';
    const n = new Date(), nu = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
    if (!(d.haus.madur || '').trim()) L.push({ t: 'Nafn skoðunarmanns vantar', el: q('[data-haus="madur"]') });
    if (!d.haus.dags) L.push({ t: 'Dagsetningu skoðunar vantar', el: q('[data-dagur="dags"]') });
    else {
      if (String(d.haus.dags) > nu) L.push({ t: 'Dagsetning skoðunar ' + dm(d.haus.dags) + ' er fram í tímann', el: q('[data-dagur="dags"]') });
      if (+String(d.haus.dags).slice(0, 4) !== arNu()) L.push({ t: 'Dagsetning skoðunar ' + dm(d.haus.dags) + ' er ekki á árinu ' + arNu(), nanar: 'Skýrslan er skráð á ' + arNu() + '.', el: q('[data-dagur="dags"]') });
      if (d.haus.dagsurb && String(d.haus.dagsurb) < String(d.haus.dags)) L.push({ t: 'Dagsetning úrbóta er á undan skoðunardegi', el: q('[data-dagur="dagsurb"]') });
    }
    if (!r.some(x => x.r.il || x.r.ek)) L.push({ t: 'Engin lína er merkt „Í lagi" eða „Ekki í lagi"', el: q('.sh-cols') });
    const baedi = r.filter(x => x.r.il && x.r.ek);
    if (baedi.length) L.push({ t: baedi.length + (baedi.length === 1 ? ' lína er merkt bæði „Í lagi" og „Ekki í lagi"' : ' línur eru merktar bæði „Í lagi" og „Ekki í lagi"'), el: qa(baedi.map(x => rs(x, 'il') + ',' + rs(x, 'ek')).join(',')) });
    const oa = r.filter(x => x.r.ath && !(x.r.athTxt || '').trim());
    if (oa.length) L.push({ t: oa.length + (oa.length === 1 ? ' athugasemd er án texta' : ' athugasemdir eru án texta'), el: () => { const h = H(); return h ? [...h.querySelectorAll('[data-athtxt]')].filter(i => !i.value.trim()) : []; } });
    const oe = r.filter(x => x.r.ek && !x.r.ath);
    if (oe.length) L.push({ t: oe.length + (oe.length === 1 ? ' lína „Ekki í lagi" er án athugasemdar' : ' línur „Ekki í lagi" eru án athugasemdar'), nanar: 'Smelltu á „Sjá ath." í línunni og skrifaðu hvað er að.', el: qa(oe.map(x => rs(x, 'ek')).join(',')) });
    const nafnlaus = r.filter(x => (x.hop === 'auk' || x.hop === 'eld') && (x.r.il || x.r.ek) && !String(x.r.heiti || '').trim());
    if (nafnlaus.length) L.push({ t: nafnlaus.length + (nafnlaus.length === 1 ? ' merkt lína er án heitis' : ' merktar línur eru án heitis'), el: qa(nafnlaus.map(x => rs(x, 'heiti')).join(',')) });
    return L;
  }

  function syna() {
    const host = document.getElementById('_sks-host'); if (!host) return;
    const k = S.k, ro = lokad();
    // Á tölvu stendur stikan neðst í hægri dálkinum (hann er límdur, svo vistunarstaðan sést alltaf);
    // á síma staflast dálkarnir og stikan límist neðst á skjáinn.
    const breidd = window.matchMedia('(min-width:1251px)').matches;
    const bar = '<div class="_sks-bar' + (breidd ? ' ipanel' : '') + '"><span id="_sks-saved" class="_sks-saved' + (S.stoppad ? ' villa' : '') + '">' + (S.stoppad ? '⚠ Síðasta breyting er ÓVISTUÐ — sjálfvistun stöðvuð' : S.rod ? 'Vistað á þjóni ' + esc(dm(S.rod.updated_at)) : 'Óvistað — skoðunin verður til við fyrstu breytingu') + '</span><span id="_sks-err" class="_sks-err"></span><span class="sp"></span>' +
      '<button type="button" class="_sks-btn" data-act="prenta">🖨 Prenta / PDF</button>' +
      (ro ? '<button type="button" class="_sks-btn' + (S.rod && !S.rod.skyrsla_at ? ' pri' : '') + '" data-act="pdf">📄 ' + (S.rod && S.rod.skyrsla_at ? 'Endurnýja PDF' : 'Vista PDF') + '</button><button type="button" class="_sks-btn" data-act="opna-aftur">✎ Opna aftur til breytinga</button>' : '<button type="button" class="_sks-btn pri" data-act="ljuka">Ljúka skoðun</button>') + '</div>';
    host.innerHTML =
      '<div class="_sks-hd"><h2>🍳 Slökkvikerfis skoðun ' + arNu() + umf() + ' · ' + esc(k.heiti) + (k.tegund ? ' <small>' + esc(k.tegund) + '</small>' : '') + '</h2>' +
        (S.kerfi.length > 1 ? '<span class="_sks-kerfi">' + S.kerfi.map(x => '<button type="button" class="_sks-kbtn' + (x.id === k.id ? ' on' : '') + '" data-kerfi="' + x.id + '">' + esc(x.heiti) + '</button>').join('') + '</span>' : '') +
        '<span class="sp"></span>' + (ro ? '<span class="_sks-lok">✓ Skoðun lokið ' + esc(dm(S.rod.dags_skodunar)) + '</span>' : (k.fyrri_skodun ? '<span class="hint">Síðast skoðað ' + esc(dm(k.fyrri_skodun)) + (k.fyrri_adili ? ' af ' + esc(k.fyrri_adili) : '') + ' — tegund og stk. erfast þaðan</span>' : '')) + '</div>' +
      (S.stoppad ? '<div class="_sks-villa">⚠ Sjálfvistun stöðvuð: skoðuninni var breytt annars staðar. <button type="button" class="_sks-btn" data-act="endurhlada">Endurhlaða skoðunina</button></div>' : '') +
      '<div class="_sks-cols"><div class="sheet' + (ro ? ' ro' : '') + '">' + bladHtml() + '</div>' +
      '<div class="kost"><div class="kost-in">' + kostHtml() + '</div>' + (breidd ? bar : '') + '</div></div>' + (breidd ? '' : bar);
    uppfaeraAth(); uppfaeraSummur(); teiknaSkyrslur();
  }

  // ── prentun: sama blað, gildin sem texti ────────────────────────────────────
  // Gamla prentblaðið, óbreytt síðan 03.12.2026 (aðeins fært í fall sem skilar strengnum): varaleið nýja útlitsins, sjá prenta() neðar.
  function gamlaPrentHtml(d) {
    const h = d.haus, nr = athNr(d);
    const c = v => '<td class="c">' + esc(v || '') + '</td>';
    const lina = (heiti, r, meta, key) => '<tr><td class="l">' + esc(heiti) + '</td>' + (meta ? '<td>' + esc(r.teg || '') + '</td>' + c(r.stk) : '') + c(r.il) + c(r.ek) + c(nr[key]) + '</tr>';
    const hd = (l, v) => '<tr><th class="l" style="width:48%">' + l + '</th><td>' + esc(v || '') + '</td></tr>';
    const ath = radir(d).filter(x => x.r.ath);
    return '<!doctype html><html lang="is"><head><meta charset="utf-8"><title>Skoðunarskýrsla slökkvikerfis — ' + esc(h.vidsk) + ' — ' + esc(dm(h.dags).replace(/\//g, '.')) + '</title><style>' +
      '*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:system-ui,Arial,sans-serif;color:#000;margin:0;padding:22px;font-size:12px}' +
      '.top{display:grid;grid-template-columns:110px 1fr 190px;align-items:center;gap:10px}.samn{border:1px solid #9aa3b0;padding:4px 6px;font-size:10px;min-height:38px}.samn b{display:block;font-size:13px}' +
      'h3{margin:0;text-align:center;font-size:20px;letter-spacing:.04em;text-transform:uppercase;line-height:1.15}.logo{text-align:right}.logo img{height:58px}' +
      '.head{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:14px}.cust{border:1px solid #9aa3b0;padding:8px 10px;line-height:1.5}' +
      'table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #9aa3b0;padding:3px 5px;font-size:11.5px;height:22px}th{background:#eef1f5;font-size:9.5px;text-transform:uppercase;text-align:center}' +
      'th.l,td.l{text-align:left}td.l{font-weight:600}td.c{text-align:center}.grp{font-style:italic;font-weight:700;text-decoration:underline;margin:14px 0 3px;font-size:13px}' +
      '.cols{display:grid;grid-template-columns:1.25fr 1fr;gap:18px}.athbox{border:1px solid #9aa3b0;padding:10px 14px;min-height:100px}ol{margin:6px 0 10px;padding-left:30px}' +
      '.disc{font-size:10px;color:#555;margin-top:6px;font-style:italic}.sig{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:20px;margin-top:34px;font-size:10.5px}.sig div{border-top:1px solid #000;padding-top:2px}.sig span{display:block;font-size:13px;text-align:center;margin-top:-22px;height:20px}' +
      '.ft{margin-top:14px;border-top:1px solid #9aa3b0;padding-top:5px;text-align:center;font-size:10px;color:#444}@page{size:A4;margin:12mm}</style></head><body>' +
      '<div class="top"><div class="samn">Samn. nr<b>' + esc(h.samn || '') + '</b></div><h3>Skoðunarskýrsla<br>slökkvikerfis</h3><div class="logo"><img src="' + location.origin + LOGO + '" alt=""></div></div>' +
      '<div class="head"><div class="cust"><b>' + esc(h.vidsk) + '</b><br>' + esc(h.tengil) + '<br>' + esc(h.heim) + '<br>' + esc(h.postnr) + '<br>' + esc(h.simi) + '</div><table>' + hd('Dags. skoðunar', dm(h.dags)) + hd('Dags. viðgerða / úrbóta', dm(h.dagsurb)) + hd('Nafn skoðunarmanns', h.madur) + hd('Nafn þjónustuaðila', h.thjon) + hd('Nafn fjargæsluaðila', h.fjarg) + hd('Nafn uppsetningaraðila', h.upps) + '</table></div>' +
      '<div class="cols"><div><div class="grp">Prófanir</div><table><colgroup><col style="width:34%"><col style="width:24%"><col style="width:10%"><col style="width:10%"><col style="width:11%"><col style="width:11%"></colgroup><tr><th class="l">Búnaður</th><th>Tegund</th><th>Stk.</th><th>Í lagi</th><th>Ekki í lagi</th><th>Sjá ath.</th></tr>' +
        d.bun.map((r, i) => lina(BUNADUR[i], r, true, 'bun:' + i)).join('') + d.auk.filter(r => r.heiti || r.il || r.ek).map(r => lina(r.heiti || '', r, true, 'auk:' + d.auk.indexOf(r))).join('') + '</table></div>' +
      '<div><div class="grp">Prófanir</div><table><colgroup><col style="width:58%"><col style="width:14%"><col style="width:14%"><col style="width:14%"></colgroup><tr><th class="l">Vöktun og fl.</th><th>Í lagi</th><th>Ekki í lagi</th><th>Sjá ath.</th></tr>' + d.vok.map((r, i) => lina(VOKTUN[i], r, false, 'vok:' + i)).join('') + '</table>' +
        '<div class="grp">Uppsetning eldhústækja miðað við dreifistúta</div><table><colgroup><col style="width:58%"><col style="width:14%"><col style="width:14%"><col style="width:14%"></colgroup><tr><th class="l">Eldhústæki</th><th>Í lagi</th><th>Ekki í lagi</th><th>Sjá ath.</th></tr>' + d.eld.map((r, i) => lina(r.heiti || '', r, false, 'eld:' + i)).join('') + '</table></div></div>' +
      '<div class="grp">Athugasemdir / úrbætur</div><div class="athbox"><b>Athugasemdir:</b>' + (ath.length ? '<ol>' + ath.map(x => '<li>' + esc(x.r.athTxt || '') + '</li>').join('') + '</ol>' : '<div style="margin:6px 0 10px">Engar.</div>') + '<b>Annað:</b> ' + esc(d.annad || '') + '</div>' +
      '<div class="disc">Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.</div>' +
      '<div class="sig"><div><span>' + esc(h.stadur || '') + '</span>Staður</div><div><span>' + esc(dm(h.dags)) + '</span>Dagsetning</div><div>' + (function () { var um = ''; try { um = (window.UttektUndirritun && UttektUndirritun.fyrir && UttektUndirritun.fyrir(h.madur)) || ''; } catch (_) {}
        return um ? '<span style="margin-top:-38px;height:36px"><img src="' + um + '" alt="" style="height:36px"></span>Skoðunarmaður: ' + esc(h.madur || '') : '<span>' + esc(h.madur || '') + '</span>Nafn skoðunarmanns — starfsmannsnúmer'; })() +
        '<br><b>F.h. ' + esc(FELAG) + '</b></div></div>' +
      '<div class="ft">' + esc(fotur()) + '</div><script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>';
  }

  /* ── NÝJA ÚTLITIÐ (604 Skjalasnið) — 30.12.2026 ─────────────────────────────────────────────────────────── */
  // Agnar 30.12.2026: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum" · „megi bara keyra í gegn að setja
  // þetta á allt". Skýrslan er sett upp sem HTML í sniðinu (604) úr SAMA blaði (S.data) og gamla prentblaðið og gamli PDF-smiðurinn nota:
  // sömu orð, tölur, línur og skilyrði. Gömlu leiðirnar tvær standa óbreyttar og taka við þegar sniðið vantar, neyðarrofinn
  // app_settings.skjalasnid.gamalt er á eða smíðin/teikningin bregst: prentun og vistun mega aldrei stoppa á útlitinu.
  const SNID = () => window.Skjalasnid || null;
  const nyttUtlit = () => { try { const N = SNID(); return !!(N && N.virkt && N.virkt()); } catch (_) { return false; } };
  const FYRIRVARI = 'Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.';
  // Það sem 604 á ekki enn (óskað eftir í skilum 30.12.2026): þéttar töflulínur, upplýsingalisti, dálkur sem staflar kortum,
  // númeruð athugasemdatafla og „F.h."-lína. Eigið forskeyti (sk-) svo ekkert rekist á stíla sniðsins.
  const SK_CSS = [
    '.tf.sk-tt tr:not(.fy) td{padding-top:calc(2.4px + 3px*var(--k));padding-bottom:calc(2.4px + 3px*var(--k))}',
    '.sk-il{padding:calc(5px + 3px*var(--k)) 16px calc(7px + 3px*var(--k))}.sk-il>div{padding:calc(3px + 2px*var(--k)) 0}.sk-il>div+div{border-top:1px solid #e3ebf6}',
    '.sk-il span{display:block;font-size:10.5px;color:#6b7a95}.sk-il b{display:block;font-weight:600;color:#0b1c3d;overflow-wrap:anywhere}',
    '.sk-st2{display:flex;flex-direction:column;gap:calc(7px + 7px*var(--k));min-width:0}.sk-st2>.kort:last-child{flex:1}',
    '.tf.sk-at{margin:calc(7px + 3px*var(--k)) 0 calc(9px + 3px*var(--k))}.tf.sk-at td{border:0;padding:1px 16px;color:#26385b;overflow-wrap:anywhere}',
    '.tf.sk-at .fy td{color:#0b1c3d;font-weight:600;font-size:inherit;letter-spacing:0;text-transform:none;border:0;padding-top:1px}.tf.sk-at b{color:#0b1c3d;font-weight:600}',
    '.tf.sk-at tr.sk-an td{padding-top:calc(5px + 2px*var(--k))}',
    '.sk-nr{display:flex;gap:6px}.sk-nr i{flex:0 0 20px;text-align:right;font-style:normal;font-weight:600;color:#ff6702}.sk-nr span{flex:1;min-width:0}',
    '.sk-fh{display:block;margin-top:3px;font-size:11.5px;font-weight:600;color:#0b1c3d}'
  ].join('');
  // Langur texti í bitum (mest um 600 stafir, brotið á setninga- eða orðaskilum; línubil notandans halda sér). Hver biti verður töflulína,
  // svo síðuskipti geta fallið á milli þeirra: eitt kort hærra en heil síða felldi annars alla teikninguna (mælt á úttektarskýrslunni 30.12.2026).
  function bitar(t, mest) {
    mest = mest || 600; const ut = [];
    String(t == null ? '' : t).split(/\r?\n/).forEach((mg) => {
      mg = mg.trim();
      while (mg.length > mest) {
        const s = mg.slice(0, mest + 1), re = /[.!?…]["”“)]*\s/g; let i = -1, m;
        while ((m = re.exec(s))) i = m.index + m[0].length;   // síðustu setningaskil innan marka
        if (i < mest * 0.4) i = s.lastIndexOf(' ') + 1;        // annars síðustu orðaskil
        if (i < 1) i = mest;                                   // eitt orð lengra en mörkin
        ut.push(mg.slice(0, i).trim()); mg = mg.slice(i).trim();
      }
      if (mg) ut.push(mg);
    });
    return ut;
  }
  // Undirskriftarmynd skoðunarmanns: sama uppfletting og gamla blaðið (168 UttektUndirritun.fyrir). Aðeins data:-mynd teiknast í PDF (602).
  function undirskriftMynd(nafn) { try { const u = window.UttektUndirritun, m = nafn && u && u.fyrir ? String(u.fyrir(nafn) || '') : ''; return /^data:image\//.test(m) ? m : ''; } catch (_) { return ''; } }
  // Staður og skoðun fyrir atvikaskrána; án opins staðar (próf) stendur nafn viðskiptavinar.
  function audkenni(d) { return S.fid ? 'fid ' + S.fid + (S.rod && S.rod.numer ? ' nr ' + S.rod.numer : '') : String(((d && d.haus) || {}).vidsk || '?').replace(/:/g, ' ').slice(0, 60); }
  function skraBrest(d, villa) { try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'slökkvikerfisskýrsla ' + audkenni(d) + ': ' + String(villa).slice(0, 160)); } catch (_) {} }

  // Skýrslan í sniðinu. Venjulegt efni fylgir prufusíðunni: búnaðartaflan við hlið upplýsinga og athugasemda, vöktun við hlið eldhústækja.
  // Langt efni (margar aukalínur, mörg eldhústæki, langar athugasemdir) fer í kort í fullri breidd með töfluna beint undir hausnum:
  // 604 skiptir aðeins slíkum kortum milli síðna, og kort hærra en heil síða felldi teikninguna.
  function skjalHtml(d0) {
    const N = SNID(); if (!N || !N.skjal) throw new Error('Skjalasnið (604) er ekki hlaðið');
    const d = d0 && d0.haus ? d0 : S.data, h = d.haus, nr = athNr(d);
    // „x" í „Í lagi" verður hak; x-ið stendur áfram í textalagi PDF-skjalsins. Tala (fjöldi í lagi) prentast sem tala eins og áður.
    const hakH = N.hak().h + N.les('x');
    const il = (v) => (/^x$/i.test(String(v == null ? '' : v).trim()) ? { h: hakH } : (v || ''));
    const ek = (v) => (v ? { h: '<span class="ek">' + esc(v) + '</span>' } : '');
    const sja = (n) => (n ? { h: '<b>' + n + '</b>' } : '');
    const heiti = (t) => (t ? t : { h: '&nbsp;' });   // nafnlaus lína heldur hæð sinni
    const MAT = [['Í lagi', 'c'], ['Ekki í lagi', 'c'], ['Sjá ath.', 'c']];
    // Aukalínur: aðeins útfylltar, sama skilyrði og í PDF-skjalinu (heiti, niðurstaða eða tegund).
    const bunR = d.bun.map((r, i) => [BUNADUR[i], r.teg || '', r.stk || '', il(r.il), ek(r.ek), sja(nr['bun:' + i])])
      .concat(d.auk.map((r, i) => ((r.heiti || r.il || r.ek || r.teg) ? [heiti(r.heiti), r.teg || '', r.stk || '', il(r.il), ek(r.ek), sja(nr['auk:' + i])] : null)).filter(Boolean));
    const vokR = d.vok.map((r, i) => [VOKTUN[i], il(r.il), ek(r.ek), sja(nr['vok:' + i])]);
    const eldR = d.eld.length ? d.eld.map((r, i) => [heiti(r.heiti), il(r.il), ek(r.ek), sja(nr['eld:' + i])]) : [[{ h: '&nbsp;' }, '', '', '']];
    // Athugasemdir sem tafla, ein lína á athugasemd og á hvern textabita. Athugasemd án texta heldur númerinu: þau vísa í „Sjá ath." í töflunum.
    const ath = radir(d).filter(x => x.r.ath), annad = bitar(d.annad || '');
    const nrLina = (n, t) => '<tr><td><div class="sk-nr"><i>' + n + '</i><span>' + esc(t) + '</span></div></td></tr>';
    const aR = ['<tr class="fy"><td>Athugasemdir:</td></tr>'];
    if (!ath.length) aR.push(nrLina('', 'Engar.'));
    ath.forEach((x, i) => { const b = bitar(x.r.athTxt || ''); (b.length ? b : ['']).forEach((t, j) => aR.push(nrLina(j ? '' : (i + 1) + '.', t))); });
    aR.push('<tr class="sk-an"><td><b>Annað:</b>' + (annad.length ? ' ' + esc(annad[0]) : '') + '</td></tr>');
    annad.slice(1).forEach(t => aR.push('<tr><td>' + esc(t) + '</td></tr>'));
    // Gróft mat á línufjölda athugasemdanna í mjóa dálkinum (um 32 stafir í línu) ræður röðuninni.
    const athL = ath.reduce((a, x) => a + Math.max(1, Math.ceil(String(x.r.athTxt || '').length / 30)), 0) + annad.reduce((a, b) => a + Math.ceil((b.length + 8) / 34), 0) + 2;
    const eldLangt = eldR.length > 10, langt = eldLangt || bunR.length - d.bun.length > 6 || athL > 16;
    N.nytt();
    const kProf = N.kort('Prófanir', N.tafla(['Búnaður', 'Tegund', ['Stk.', 'c']].concat(MAT), bunR, { kl: 'tt sk-tt', breiddir: langt ? ['', '150px', '60px', '70px', '90px', '80px'] : ['', '58px', '40px', '48px', '76px', '68px'] }));
    const br4 = eldLangt ? ['', '70px', '90px', '80px'] : ['', '50px', '76px', '70px'];
    const kVok = N.kort('Prófanir', N.tafla(['Vöktun og fl.'].concat(MAT), vokR, { kl: 'tt sk-tt', breiddir: br4 }));
    const kEld = N.kort('Uppsetning eldhústækja miðað við dreifistúta', N.tafla(['Eldhústæki'].concat(MAT), eldR, { kl: 'tt sk-tt', breiddir: br4 }));
    const kAth = N.kort('Athugasemdir / úrbætur', '<table class="tf sk-at"><tbody>' + aR.join('') + '</tbody></table>');
    const info = [['Dags. skoðunar', dm(h.dags)], ['Dags. viðgerða / úrbóta', dm(h.dagsurb)], ['Nafn skoðunarmanns', h.madur], ['Nafn þjónustuaðila', h.thjon], ['Nafn fjargæsluaðila', h.fjarg], ['Nafn uppsetningaraðila', h.upps]].map(p => [p[0], p[1] || '—']);
    // Þjónustuaðilinn: það sem stóð í fæti gamla blaðsins (sama heimild, fotur()). Viðskiptavinurinn: línurnar úr gamla kassanum, auðar felldar út.
    const ft = fotur().split(' · ').map(x => x.trim()).filter(Boolean);
    const adilar = N.adilar({ eb: 'Þjónustuaðili', nafn: ft[0] || FELAG, linur: ft.slice(1).map(x => x.replace(/^sími /, 'Sími ')) },
      { eb: 'Viðskiptavinur', nafn: h.vidsk || '', linur: [h.tengil, h.heim, h.postnr, h.simi ? 'Sími ' + h.simi : ''] });
    // Undirskrift: með mynd stendur „Skoðunarmaður:" undir línunni og reiturinn fær loft fyrir myndina (54 px); annars þétta útgáfan (th2).
    const mynd = undirskriftMynd(h.madur);
    const undir = '<div class="un' + (mynd ? '' : ' th2') + ' v"><div class="l"><div>Staður <b>' + (esc(h.stadur || '') || '&nbsp;') + '</b></div><div>Dagsetning <b>' + (esc(dm(h.dags)) || '&nbsp;') + '</b></div>' +
      '<div class="' + (mynd ? 'us ' : '') + 'e">' + (mynd ? '<img src="' + mynd + '" alt="Undirskrift">Skoðunarmaður:' : 'Nafn skoðunarmanns — starfsmannsnúmer') + ' <b>' + (esc(h.madur || '') || '&nbsp;') + '</b><span class="sk-fh">F.h. ' + esc(FELAG) + '</span></div></div></div>';
    const efni = adilar + (langt
      ? '<div class="kort">' + N.reitir(info) + '</div>' + kProf + (eldLangt ? kVok + kEld : '<div class="tvo">' + kVok + kEld + '</div>') + kAth
      : '<div class="tvo" style="grid-template-columns:432px 1fr;align-items:stretch">' + kProf + '<div class="sk-st2"><div class="kort"><div class="sk-il">' + info.map(p => '<div><span>' + esc(p[0]) + '</span><b>' + esc(p[1]) + '</b></div>').join('') + '</div></div>' + kAth + '</div></div>' +
        '<div class="tvo">' + kVok + kEld + '</div>') + undir + N.athugasemd(FYRIRVARI);
    return N.skjal({ titill: 'Skoðunarskýrsla slökkvikerfis — ' + (h.vidsk || '') + ' — ' + dm(h.dags).replace(/\//g, '.'), css: SK_CSS,
      sidur: [N.sida({ heiti: 'Skoðunarskýrsla slökkvikerfis', pilla: dm(h.dags), eb: 'Skoðunarskýrsla', titill: 'Slökkvikerfi', haegri: 'Samn. nr <b>' + esc(h.samn || '—') + '</b>', efni: efni })] });
  }
  // Prentútgáfan: sama skjal og fer í PDF, auk skriftu sem ræsir prentun þegar letrið er komið og síðunum hefur verið skipt (eins og gamla
  // blaðið ræsti hana sjálft). Kæmist efnið ekki á blaðið (kort hærra en heil síða) skrifar glugginn gamla blaðið í staðinn, svo ekkert
  // klippist af í prentun. Þessi skrifta fer ALDREI í skjalið sem 602 teiknar í PDF: þar má aðeins vera sniðskriftan ein.
  function prentHtml(d) {
    const skjal = skjalHtml(d), i = skjal.lastIndexOf('</body></html>');
    if (i < 0) throw new Error('skjalið endar ekki á </body>');
    const bod = JSON.stringify('slökkvikerfisskýrsla ' + audkenni(d) + ': prentun: efnið kemst ekki á blaðið').replace(/</g, '\\u003c');
    // prentað einu sinni: þegar síðan og letrið er hlaðið, eða eftir 4 sek. ef hleðslan (letur af neti) stendur á sér, svo prentun bíði aldrei endalaust
    const sk = '<script>(function(){var b=0;function p(){if(b)return;b=1;setTimeout(function(){var g=window.__skGamla;window.__skGamla=null;' +
      'if(g&&document.querySelector(".sida[data-of]")){try{opener&&opener.logProblem&&opener.logProblem("skjalasnid_pdf_brast",' + bod + ')}catch(e){}document.open();document.write(g);document.close();return}' +
      'window.print()},350)}addEventListener("load",function(){try{document.fonts.ready.then(p,p)}catch(e){p()}});setTimeout(p,4000)})()<\/script>';
    return skjal.slice(0, i) + sk + skjal.slice(i);
  }
  // Prenta: glugginn opnast eins og áður (sama tilkynning ef sprettigluggi er bannaður). Nýja útlitið þegar það er virkt; annars, eða
  // bregðist smíðin, gamla blaðið óbreytt. d0 er aðeins fyrir próf; takkinn kallar án viðfangs og þá er opna blaðið (S.data) prentað.
  function prenta(d0) {
    const d = d0 && d0.haus ? d0 : S.data;
    const win = window.open('', '_blank'); if (!win) { toast('Leyfðu sprettiglugga til að prenta.'); return; }
    const gamla = gamlaPrentHtml(d);
    let nytt = '';
    if (nyttUtlit()) {
      try { nytt = prentHtml(d); }
      catch (err) { console.warn('[386] nýja útlitið smíðaðist ekki, gamla blaðið prentað', err); skraBrest(d, 'prentun: ' + String((err && err.message) || err)); }
    }
    try { win.__skGamla = nytt ? gamla : null; } catch (_) {}
    win.document.write(nytt || gamla);
    win.document.close();
  }

  // ── PDF (jsPDF vektor, sama leið og 273/168 — EKKI html2canvas) ───────────────
  const BUCKET = 'samningar', FOLDER = 'slokkvikerfi-skyrslur';
  let _logo = null;
  function ensureJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    return new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      sc.onload = () => (window.jspdf && window.jspdf.jsPDF) ? res() : rej(new Error('jsPDF hlóðst ekki.'));
      sc.onerror = () => rej(new Error('jsPDF hlóðst ekki.'));
      document.head.appendChild(sc);
    });
  }
  function logoData() {
    if (_logo) return Promise.resolve(_logo);
    return fetch(LOGO).then(r => { if (!r.ok) throw new Error('logo'); return r.blob(); })
      .then(b => new Promise((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => { const im = new Image(); im.onload = () => {
          try {
            const bw = 420, bh = Math.round(bw * im.height / im.width), cv = document.createElement('canvas'); cv.width = bw; cv.height = bh;
            const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, bw, bh); cx.drawImage(im, 0, 0, bw, bh);
            _logo = { url: cv.toDataURL('image/jpeg', 0.88), w: bw, h: bh, snid: 'JPEG' };
          } catch (_) { _logo = { url: fr.result, w: im.width, h: im.height, snid: 'PNG' }; }
          res(_logo); }; im.onerror = rej; im.src = fr.result; };
        fr.onerror = rej; fr.readAsDataURL(b);
      })).catch(() => null);
  }
  // Gamli PDF-smiðurinn (jsPDF, vektor), óbreyttur nema að hann tekur blaðið sem viðfang: varaleið nýja útlitsins (buildPdfBlob neðar).
  async function gamlaPdfBlob(d0) {
    await ensureJsPdf();
    const logo = await logoData();
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    const W = 595.28, H = 841.89, M = 34, GAP = 14, LINE = [154, 163, 176], GRAY = [85, 85, 85];
    const d = d0 || S.data, h = d.haus, nr = athNr(d);
    const f = (st, sz, col) => { doc.setFont('helvetica', st || 'normal'); doc.setFontSize(sz || 9); doc.setTextColor.apply(doc, col || [0, 0, 0]); };
    const kassi = (x, y, w, hh, fill) => { doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.6); if (fill) { doc.setFillColor.apply(doc, fill); doc.rect(x, y, w, hh, 'FD'); } else doc.rect(x, y, w, hh, 'S'); };
    const passa = (t, w) => { t = String(t == null ? '' : t); if (doc.getTextWidth(t) <= w) return t; while (t.length > 1 && doc.getTextWidth(t + '…') > w) t = t.slice(0, -1); return t + '…'; };
    // tafla: cols = [{w, align}], rows = [[texti…]], haus = [texti…]
    const tafla = (x, y, cols, haus, rows, rh) => {
      const hh = 20; let cx = x;
      cols.forEach((c, i) => { kassi(cx, y, c.w, hh, [238, 241, 245]); f('bold', 6.3); const t = String(haus[i]).toUpperCase().split('\n'); t.forEach((ln, k) => doc.text(ln, i === 0 ? cx + 4 : cx + c.w / 2, y + (t.length > 1 ? 8.5 : 12.5) + k * 7, { align: i === 0 ? 'left' : 'center' })); cx += c.w; });
      y += hh;
      rows.forEach(r => { cx = x; cols.forEach((c, i) => { kassi(cx, y, c.w, rh); let sz = i === 0 ? 8.2 : 8.5; f(i === 0 ? 'bold' : 'normal', sz, c.rautt && r[i] ? [168, 48, 24] : null);
        while (sz > 6.2 && doc.getTextWidth(String(r[i] == null ? '' : r[i])) > c.w - 6) { sz -= 0.3; doc.setFontSize(sz); }
        const t = passa(r[i], c.w - 6); if (t) doc.text(t, c.align === 'c' ? cx + c.w / 2 : cx + 3.5, y + rh / 2 + 3, { align: c.align === 'c' ? 'center' : 'left' }); cx += c.w; }); y += rh; });
      return y;
    };
    const hopur = (t, x, y) => { f('bolditalic', 10); doc.text(t, x, y); doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.line(x, y + 1.5, x + doc.getTextWidth(t), y + 1.5); };

    // haus
    let y = M;
    kassi(M, y, 80, 36); f('normal', 6.5, GRAY); doc.text('Samn. nr', M + 4, y + 9); f('bold', 10); doc.text(passa(h.samn, 72), M + 4, y + 25);
    f('bold', 15); doc.text('SKOÐUNARSKÝRSLA', W / 2, y + 15, { align: 'center' }); doc.text('SLÖKKVIKERFIS', W / 2, y + 32, { align: 'center' });
    if (logo) { const lh = 44, lw = Math.min(130, lh * logo.w / logo.h); try { doc.addImage(logo.url, logo.snid || 'PNG', W - M - lw, y - 3, lw, lw * logo.h / logo.w); } catch (_) {} }
    else { f('bold', 11); doc.text(FELAG, W - M, y + 20, { align: 'right' }); }
    y += 50;
    const hw = (W - 2 * M - GAP) / 2;
    kassi(M, y, hw, 102);
    [['VIÐSKIPTAVINUR', h.vidsk], ['TENGILIÐUR / NETFANG', h.tengil], ['HEIMILISFANG', h.heim], ['PÓSTNÚMER OG STAÐUR', h.postnr], ['SÍMI', h.simi]].forEach((r, i) => {
      f('normal', 6, GRAY); doc.text(r[0], M + 6, y + 10 + i * 19.5); f('normal', 9); doc.text(passa(r[1], hw - 14), M + 8, y + 19.5 + i * 19.5);
    });
    const hx = M + hw + GAP;
    [['Dags. skoðunar', dm(h.dags)], ['Dags. viðgerða / úrbóta', dm(h.dagsurb)], ['Nafn skoðunarmanns', h.madur], ['Nafn þjónustuaðila', h.thjon], ['Nafn fjargæsluaðila', h.fjarg], ['Nafn uppsetningaraðila', h.upps]].forEach((r, i) => {
      const ry = y + i * 17; kassi(hx, ry, hw * 0.48, 17, [238, 241, 245]); kassi(hx + hw * 0.48, ry, hw * 0.52, 17);
      f('bold', 6.6); doc.text(r[0].toUpperCase(), hx + 4, ry + 11); f('normal', 8.8); doc.text(passa(r[1], hw * 0.52 - 8), hx + hw * 0.48 + 4, ry + 11.5);
    });
    y += 102 + 18;

    // töflurnar tvær
    const lw = (W - 2 * M - GAP) * 0.555, rw = (W - 2 * M - GAP) - lw, rx = M + lw + GAP, RH = 14.6;
    hopur('Prófanir', M, y); hopur('Prófanir', rx, y); y += 6;
    const c6 = [{ w: lw * 0.34 }, { w: lw * 0.24 }, { w: lw * 0.10, align: 'c' }, { w: lw * 0.10, align: 'c' }, { w: lw * 0.11, align: 'c', rautt: 1 }, { w: lw * 0.11, align: 'c' }];
    const c4 = [{ w: rw * 0.58 }, { w: rw * 0.14, align: 'c' }, { w: rw * 0.14, align: 'c', rautt: 1 }, { w: rw * 0.14, align: 'c' }];
    const bunRows = d.bun.map((r, i) => [BUNADUR[i], r.teg, r.stk, r.il, r.ek, nr['bun:' + i] || ''])
      .concat(d.auk.map((r, i) => (r.heiti || r.il || r.ek || r.teg) ? [r.heiti || '', r.teg, r.stk, r.il, r.ek, nr['auk:' + i] || ''] : null).filter(Boolean));
    const yL = tafla(M, y, c6, ['Búnaður', 'Tegund', 'Stk.', 'Í lagi', 'Ekki\ní lagi', 'Sjá\nath.'], bunRows, RH);
    let yR = tafla(rx, y, c4, ['Vöktun og fl.', 'Í lagi', 'Ekki\ní lagi', 'Sjá\nath.'], d.vok.map((r, i) => [VOKTUN[i], r.il, r.ek, nr['vok:' + i] || '']), RH);
    yR += 16; hopur('Uppsetning eldhústækja miðað við dreifistúta', rx, yR); yR += 6;
    const eldRows = d.eld.map((r, i) => [r.heiti || '', r.il, r.ek, nr['eld:' + i] || '']);
    yR = tafla(rx, yR, c4, ['Eldhústæki', 'Í lagi', 'Ekki\ní lagi', 'Sjá\nath.'], eldRows.length ? eldRows : [['', '', '', '']], RH);
    y = Math.max(yL, yR) + 18;

    // athugasemdir
    const ath = radir(d).filter(x => x.r.ath), aw = W - 2 * M - 40;
    f('normal', 9);
    const athLinur = ath.map((x, i) => doc.splitTextToSize((i + 1) + '.  ' + (x.r.athTxt || ''), aw));
    const annadL = d.annad ? doc.splitTextToSize('Annað: ' + d.annad, W - 2 * M - 24) : ['Annað:'];
    const bh = Math.max(84, 30 + athLinur.reduce((a, l) => a + l.length * 11.5 + 2, 0) + annadL.length * 11.5 + 12);
    if (y + bh + 110 > H) { doc.addPage(); y = M; }
    hopur('Athugasemdir / úrbætur', M, y); y += 6;
    kassi(M, y, W - 2 * M, bh);
    f('bold', 9.5); doc.text('Athugasemdir:', M + 12, y + 15);
    let ay = y + 29; f('normal', 9);
    if (!ath.length) { doc.text('Engar.', M + 28, ay); ay += 13; }
    athLinur.forEach(l => { doc.text(l, M + 28, ay); ay += l.length * 11.5 + 2; });
    ay += 4; f('bold', 9.5); doc.text('Annað:', M + 12, ay); f('normal', 9);
    if (d.annad) doc.text(doc.splitTextToSize(d.annad, W - 2 * M - 70), M + 50, ay);
    y += bh + 10;
    f('italic', 7.3, GRAY); doc.text('Afrit af skoðunarskýrslunni verður sent eldvarnareftirliti slökkviliðs ef kallað er eftir því.', M, y);

    // undirskrift + fótur (neðst á síðustu síðu)
    const sy = Math.max(y + 46, H - 78), sw = (W - 2 * M - 40) / 3.4;
    [[M, sw, h.stadur, 'Staður'], [M + sw + 20, sw, dm(h.dags), 'Dagsetning'], [M + 2 * sw + 40, W - M - (M + 2 * sw + 40), h.madur, 'Nafn skoðunarmanns — starfsmannsnúmer']].forEach((r, i) => {
      // 03.12.2026: undirskriftarmynd skoðunarmanns (168 UttektUndirritun, sama mynd og úttektarskýrslan) situr á línunni; nafnið fer þá undir hana
      let mynd = false;
      if (i === 2) { try { const u = window.UttektUndirritun; mynd = !!(u && u.teiknaPdf && u.teiknaPdf(doc, r[2], r[0], r[1], sy, 34)); } catch (_) {} }
      if (!mynd) { f('normal', 10); doc.text(passa(r[2], r[1]), r[0] + r[1] / 2, sy - 4, { align: 'center' }); }
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.7); doc.line(r[0], sy, r[0] + r[1], sy);
      if (mynd) { f('normal', 7.2, GRAY); doc.text('Skoðunarmaður:', r[0], sy + 9); const lw = doc.getTextWidth('Skoðunarmaður:') + 4; f('normal', 8.2); doc.text(passa(r[2], r[1] - lw), r[0] + lw, sy + 9); }
      else { f('normal', 7.2, GRAY); doc.text(r[3], r[0], sy + 9); }
    });
    f('bold', 7.8); doc.text('F.h. ' + FELAG, M + 2 * sw + 40, sy + 19);
    doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.6); doc.line(M, H - 30, W - M, H - 30);
    f('normal', 7.2, GRAY); doc.text(fotur(), W / 2, H - 20, { align: 'center' });
    return doc.output('blob');
  }
  // PDF skýrslunnar (30.12.2026): nýja útlitið (604 setur upp, 602 teiknar), gamli jsPDF-smiðurinn til vara, sama mynstur og 168
  // buildReportPdfBlob. Skilar Blob eins og áður, svo vistaPdf() er óbreytt. Bregðist smíðin eða teikningin er atvikið skráð
  // (app_problems) og gamla skjalið fer út. d0 er aðeins fyrir próf; án þess er opna blaðið (S.data) teiknað.
  async function buildPdfBlob(d0) {
    const d = d0 && d0.haus ? d0 : S.data;
    if (nyttUtlit()) {
      try { return await SNID().pdfBlob(skjalHtml(d)); }
      catch (err) {
        console.warn('[386] nýja útlitið teiknaðist ekki, gamla notað', err);
        skraBrest(d, String((err && err.message) || err));
      }
    }
    return gamlaPdfBlob(d);
  }
  function skraarnafn() {
    const co = ((window.Companies && Companies.list) || []).find(x => x.id === S.fid) || {};
    const kt = String(co.kennitala || '').replace(/\D/g, '');
    // Skráarnafn má ekki bera skástrik (audit-skraarnofn-dags) — aðeins ár, ekki dagsetning.
    return [S.data.haus.vidsk || co.nafn, kt, arNu(), 'slökkvikerfi-skoðunarskýrsla' + (umfNr() > 1 ? ' ' + umfNr() : '') + (S.kerfi.length > 1 ? ' ' + S.k.heiti : '')].filter(Boolean).join(' - ').replace(/[\/\\:*?"<>|]+/g, ' ') + '.pdf';
  }
  // Skýrslan í 📁: PDF → bucket → customer_documents (doc_type 'slokkvikerfi') → doc_id + skyrsla_at á skoðuninni.
  // Hvert skref er LESIÐ; mistakist eitthvað stendur skoðunin sem „Skoðað" án „Skýrsla" og takkinn býðst aftur.
  async function vistaPdf() {
    const sb = SB(); if (!sb || !S.rod) return { ok: false, villa: 'Engin tenging' };
    try {
      const pdf = await buildPdfBlob();
      const path = FOLDER + '/' + S.fid + '/' + arNu() + '_' + S.rod.numer + '_' + Date.now() + '.pdf';
      const up = await sb.storage.from(BUCKET).upload(path, pdf, { contentType: 'application/pdf', upsert: true });
      if (up.error) throw up.error;
      const co = ((window.Companies && Companies.list) || []).find(x => x.id === S.fid) || {};
      const rec = { doc_type: 'slokkvikerfi', vidskiptategund: 'slokkvikerfi', fyrirtaeki_id: S.fid, year: arNu(), storage_path: BUCKET + '/' + path,
        doc_date: S.data.haus.dags || null, customer_name: co.nafn || S.data.haus.vidsk || null, source: 'app', found_by: 'slokkvikerfi-skyrsla',
        notes: skraarnafn().replace(/\.pdf$/, '') + ' · skoðun nr. ' + S.rod.numer };
      let docId = S.rod.doc_id;
      if (docId) { const r = await sb.from('customer_documents').update(rec).eq('id', docId).select('id'); if (r.error) throw r.error; if (!r.data || !r.data[0]) docId = null; }
      if (!docId) { const r = await sb.from('customer_documents').insert(rec).select('id'); if (r.error) throw r.error; if (!r.data || !r.data[0]) throw new Error('Skjalaröðin skilaði sér ekki'); docId = r.data[0].id; }
      const nu = new Date().toISOString();
      const l = await sb.from('slokkvikerfi_skodanir').update({ doc_id: docId, skyrsla_at: nu, updated_by: notandi() }).eq('id', S.rod.id).eq('updated_at', S.rod.updated_at).select('*');
      if (l.error) throw l.error;
      if (!l.data || !l.data[0]) throw new Error('PDF vistaðist (skjal ' + docId + ') en skoðuninni var breytt annars staðar — skrefið „Skýrsla" merktist ekki');
      S.rod = l.data[0]; S.pdfPath = BUCKET + '/' + path;
      try { document.dispatchEvent(new CustomEvent('customer-doc-written')); } catch (_) {}
      return { ok: true };
    } catch (e) { console.warn('[slokkvikerfi-skyrsla] pdf', e); return { ok: false, villa: (e && e.message) || String(e) }; }
  }
  function pdfSlod(storagePath) {
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''), sp = String(storagePath || '').replace(/^\/+/, ''), i = sp.indexOf('/');
    if (!base || i < 1) return '';
    return base + '/storage/v1/object/public/' + sp.slice(0, i) + '/' + sp.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }
  async function saekjaSkyrslur() {
    const sb = SB(); if (!sb) return [];
    const { data, error } = await sb.from('customer_documents').select('id,year,doc_date,storage_path,notes').eq('fyrirtaeki_id', S.fid).eq('doc_type', 'slokkvikerfi').order('year', { ascending: false });
    if (error) { console.warn('[slokkvikerfi-skyrsla] skýrslulisti', error); return []; }
    return data || [];
  }
  async function teiknaSkyrslur() {
    const e = $('#_sks-skyrslur'); if (!e) return;
    const l = await saekjaSkyrslur(); const e2 = $('#_sks-skyrslur'); if (!e2) return;
    e2.innerHTML = l.length ? l.map(x => { const u = pdfSlod(x.storage_path); return u ? '<a class="kskj" href="' + esc(u) + '" target="_blank" rel="noopener" title="' + esc(x.notes || '') + '">📄 ' + x.year + ' · ' + esc(dm(x.doc_date)) + '</a>' : ''; }).join('') : '<span class="hint">Engin vistuð skýrsla enn.</span>';
  }

  // ── ljúka / opna aftur ──────────────────────────────────────────────────────
  async function ljuka() {
    if (S.lykur) return;                                // tvísmellur: önnur lok bíða ekki í röð
    const err = $('#_sks-err'); const v = vantar();
    if (window.Vidvaranir) {
      const vv = athuga();
      if (vv.length) {
        const afram = await Vidvaranir.spyrja('sks:' + S.fid, vv, { titill: 'Áður en skoðun er lokið', afram: 'Ljúka samt' });
        if (!afram) { if (err) err.textContent = vv.length + (vv.length === 1 ? ' atriði óklárað — merkt með ramma' : ' atriði ókláruð — merkt með ramma'); return; }
      }
    } else if (v.length) { if (err) err.textContent = 'Ekki hægt að ljúka: ' + v.join(' · '); const h = document.getElementById('_sks-host'); if (h) h.querySelectorAll('[data-athtxt]').forEach(i => i.classList.toggle('miss', !i.value.trim())); return; }
    if (err) err.textContent = '';
    S.lykur = true;
    try { await ljukaNu(); } finally { S.lykur = false; }
  }
  async function ljukaNu() {
    clearTimeout(S.timer);
    if (!(await vista())) return;                       // allt verður að vera komið á þjón fyrst
    const sb = SB(); if (!sb) return;
    const nu = new Date().toISOString();
    const { data, error } = await sb.from('slokkvikerfi_skodanir').update({ status: 'final', skodad_at: nu, updated_by: notandi() }).eq('id', S.rod.id).eq('updated_at', S.rod.updated_at).select('*');
    if (error || !data || !data[0]) { toast('⚠ Tókst ekki að ljúka: ' + ((error && error.message) || 'skoðuninni var breytt annars staðar')); if (!error) { S.stoppad = true; syna(); } return; }
    S.rod = data[0];
    // Búnaðargrunnlína kerfisins erfist í næstu skoðun; næsta skoðunarmánuð (skoðunardagur + tíðni) setur grunnurinn sjálfur (slokkvikerfi_naesti_manudur).
    const patch = { bunadur: S.data.bun.map(r => ({ teg: r.teg || '', stk: r.stk || '' })), updated_by: notandi() };
    const g = await sb.from('slokkvikerfi').update(patch).eq('id', S.k.id).select('id,bunadur,skodunarmanudur');
    if (g.error || !g.data || !g.data[0]) toast('⚠ Skoðun lokið, en búnaðargrunnlínan uppfærðist ekki: ' + ((g.error && g.error.message) || 'engin röð'));
    else { S.k.bunadur = g.data[0].bunadur; S.k.skodunarmanudur = g.data[0].skodunarmanudur; }
    syna(); stadaTexti('⏳ Bý til PDF…', '');
    const pv = await vistaPdf();
    syna();
    if (pv.ok) toast('✓ Skoðun lokið — skýrslan er vistuð sem PDF (skref Skoðað + Skýrsla)');
    else toast('⚠ Skoðun lokið, en PDF vistaðist ekki: ' + pv.villa + ' — notaðu „📄 Vista PDF" til að reyna aftur');
  }
  async function opnaAftur() {
    const sb = SB(); if (!sb || !S.rod) return;
    if (reiknLas()) { toast('Reikningur er kominn á þessa skoðun — hún verður ekki opnuð aftur héðan.'); return; }
    const { data, error } = await sb.from('slokkvikerfi_skodanir').update({ status: 'draft', skodad_at: null, skyrsla_at: null, updated_by: notandi() }).eq('id', S.rod.id).eq('updated_at', S.rod.updated_at).select('*');
    if (error || !data || !data[0]) { toast('⚠ Tókst ekki að opna aftur: ' + ((error && error.message) || 'skoðuninni var breytt annars staðar')); return; }
    S.rod = data[0]; syna(); toast('Skoðunin er opin aftur — skrefin „Skoðað" og „Skýrsla" voru tekin af; PDF-ið uppfærist við næstu lok');
  }

  let _velNr = 0;
  async function veljaKerfi(k) {
    clearTimeout(S.timer); if (S.dirty && !S.stoppad) await vista();
    S.k = k; S.stoppad = false; S.dirty = false;
    const co = ((window.Companies && Companies.list) || []).find(x => x.id === S.fid) || {};
    // Sé skipt um kerfi eða fyrirtæki á meðan beðið er má seint svar ekki lenda á blaði hins kerfisins (28.12.2026)
    const nr = ++_velNr;
    const rod = await saekjaSkodun(k), sala = await saekjaSolu(rod);
    if (nr !== _velNr || S.k !== k) return;
    S.rod = rod; S.sala = sala;
    const d = S.rod && S.rod.data && S.rod.data.haus ? S.rod.data : tomtBlad(k, co);
    ['bun', 'auk', 'vok', 'eld'].forEach(h => { if (!Array.isArray(d[h])) d[h] = tomtBlad(k, co)[h]; });
    S.data = d; S.kost = Object.assign({ annad: [] }, (S.rod && S.rod.kostnadur) || {}); if (!Array.isArray(S.kost.annad)) S.kost.annad = [];
    if (!S.rod && S.kost.afslattur == null && +co.afslattur_pct > 0) S.kost.afslattur = String(+co.afslattur_pct);   // sami afsláttur og prófíllinn ber; breytanlegt
    syna();
  }

  // ── reikningur (sama ferill og 165 Ársskoðun) ──────────────────────────────
  async function saekjaSolu(rod) {
    const sb = SB(); if (!sb || !rod || !rod.sala_id) return null;
    try {
      const r = await sb.from('solur').select('id,num,status,samtals,created_at,krafa_sent_at,paid_at,dk_invoice_id').eq('id', rod.sala_id).limit(1);
      return (r.data && r.data[0]) || null;
    } catch (_) { return null; }
  }
  function reiknStada() {
    const sa = S.sala;
    if (sa && sa.status === 'void') return esc(sa.num || '') + ' ógiltur — má búa til nýjan';
    if (sa) return esc(sa.num || '') + ' · ' + (sa.paid_at ? 'greiddur' : (sa.krafa_sent_at || sa.dk_invoice_id) ? 'krafa send' : 'í Kröfu yfirliti') + ' · ' + esc(dm(sa.created_at));
    if (S.rod && S.rod.reikningur_at) return 'í vinnslu ' + esc(dm(S.rod.reikningur_at));
    return 'enginn';
  }
  // Tak sem tengdist aldrei sölu (vafri lokaðist milli skrefa) — eftir 2 mín má klára það; stofnaReikning leitar þá
  // fyrst að sölunni sem gæti hafa orðið til, svo enginn reikningur tvítekst.
  function takStrand() {
    const r = S.rod; if (!r || !r.reikningur_at || r.sala_id) return false;
    return Date.now() - Date.parse(r.reikningur_at) > 120000;
  }
  function reiknTakkar(ro) {
    const st = 'margin-top:12px;width:100%;padding:11px 14px;border-radius:9px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;';
    if (ro && S.sala) return '<button type="button" data-act="skoda-reikning" style="' + st + 'background:#fff;color:#1e293b;border:1px solid #cbd5e1">🖨 Skoða reikning ' + esc(S.sala.num || '') + '</button>' +
      '<div class="hint" style="margin-top:6px">Reikningurinn er í Kröfu yfirliti og sendist þaðan — slökkvikerfisskýrslan fylgir með. Línurnar eru læstar.</div>';
    if (ro && takStrand()) return '<button type="button" data-act="reikningur" style="' + st + 'background:#b45309;color:#fff;border:0">🧾 Ljúka reikningsgerð</button>' +
      '<div class="hint" style="margin-top:6px">Reikningsgerð hófst ' + esc(dm(S.rod.reikningur_at)) + ' en tengdist ekki skoðuninni. Kerfið leitar fyrst að reikningnum sem gæti hafa orðið til — enginn tvítekst.</div>';
    if (ro) return '<div class="hint" style="margin-top:8px">Reikningur er í vinnslu á annarri vél — endurhlaðið eftir smástund.</div>';
    if (!lokad()) return '<button type="button" disabled style="' + st + 'background:#e2e8f0;color:#64748b;border:0;cursor:not-allowed">🧾 Búa til reikning</button><div class="hint" style="margin-top:6px">Ljúktu skoðuninni fyrst — reikningurinn fylgir skýrslunni.</div>';
    if (!reikna(S.kost)) return '<button type="button" disabled style="' + st + 'background:#e2e8f0;color:#64748b;border:0;cursor:not-allowed">🧾 Búa til reikning</button><div class="hint" style="margin-top:6px">Settu verð á línurnar fyrst.</div>';
    return '<button type="button" data-act="reikningur" style="' + st + 'background:#166534;color:#fff;border:0;box-shadow:0 1px 3px rgba(22,101,52,.3)">🧾 Búa til reikning — ' + kr(reikna(S.kost).medVsk) + '</button>' +
      '<div class="hint" style="margin-top:6px">Forskoðun fyrst; staðfest reikningur fer í Kröfu yfirlit og slökkvikerfisskýrslan sendist með.</div>';
  }
  // Línur: sama röð og reikna() (Skoðun · Vinna · annað · Skýrslugerð · Akstur). Línuafsláttur BAKAÐUR í einingaverðið og
  // merktur „· −N% afsl." (165/273-venjan — patch 10 sýnir Afsl.%-dálkinn); heildarafsláttur í `afslattur` (kr m. vsk).
  function reikningsLinur(ko) {
    const ut = [];
    const lina = (heiti, r) => {
      const v = tala(r && r.verd); if (!v) return;
      const m = tala(r.magn) || 1, a = Math.min(100, Math.max(0, tala(r.afsl)));
      ut.push({ type: 'service', desc: heiti + (a ? ' · −' + String(a).replace('.', ',') + '% afsl.' : ''), qty: m,
        unit_price_ex_vat: Math.round(v * (1 - a / 100) * 100) / 100, vsk_pct: 24, ref: '' });
    };
    lina('Skoðun slökkvikerfis', ko.skodun); lina('Vinna', ko.vinna);
    (ko.annad || []).forEach(r => lina(String(r.heiti || '').trim() || 'Annar kostnaður', r));
    lina('Skýrslugerð', ko.skyrsla); lina('Akstur', ko.akstur);
    return ut;
  }
  // Sama stærðfræði og 165 totalsFromLinur — sú sem SalaInvoice prentar (VSK tekur afgangs-aurinn).
  function reikningsSummur(linur, afslPct) {
    let subEx = 0, vsk = 0;
    linur.forEach(l => { const e = (Number(l.qty) || 0) * (Number(l.unit_price_ex_vat) || 0); subEx += e; vsk += e * (l.vsk_pct == null ? 24 : Number(l.vsk_pct)) / 100; });
    const g = Math.max(0, Math.min(100, Number(afslPct) || 0)), gross = subEx + vsk;
    const afsl = g > 0 ? Math.round(gross * g / 100) : 0, total = Math.round(gross) - afsl, ex = Math.round(subEx * (1 - g / 100));
    return { subEx: ex, vsk: total - ex, total, afslattur: afsl };
  }
  function vegnaTexti() {
    const ko = S.kost || {};
    return String(ko.vegna != null ? ko.vegna : 'Skoðun slökkvikerfis — ' + (S.k.heiti || '') + (S.data.haus.dags ? ', ' + dm(S.data.haus.dags) : '')).trim();
  }
  async function vidskiptavinur() {
    const sb = SB(); let c = null;
    try { const r = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,simi,customer_base_id').eq('id', S.fid).maybeSingle(); c = r.data || null; } catch (_) {}
    return c || { id: S.fid, nafn: S.data.haus.vidsk || '' };
  }
  async function reikningurForskodun() {
    if (!lokad() || (reiknLas() && !takStrand())) return;
    clearTimeout(S.timer);
    if (S.dirty && !(await vista())) return;                // línurnar verða að vera komnar á þjón fyrst
    const linur = reikningsLinur(S.kost), tot = reikningsSummur(linur, tala(S.kost.afslattur));
    if (!linur.length) { toast('Settu verð á línurnar fyrst.'); return; }
    const co = await vidskiptavinur();
    const syndi = reikna(S.kost), lofad = syndi ? Math.round(syndi.medVsk) : null;
    const sala = { num: '(Forskoðun — óvistað)', customer_nafn: co.nafn || '', customer_id: S.fid, starfsmadur: (S.data.haus.madur || '').trim() || 'Kassi',
      linur, upphaed_an_vsk: tot.subEx, vsk_upphaed: tot.vsk, samtals: tot.total, afslattur: tot.afslattur, greitt_med: 'reikningur',
      athugasemdir: vegnaTexti(), created_at: new Date().toISOString() };
    syna_forskodun(sala, co, lofad, tot);
  }
  function syna_forskodun(sala, co, lofad, tot) {
    const fyrri = document.getElementById('_sksr-forskodun'); if (fyrri) fyrri.remove();
    const misraemi = lofad != null && Math.abs(lofad - tot.total) > 2;
    const dlg = document.createElement('div'); dlg.id = '_sksr-forskodun';
    dlg.style.cssText = 'position:fixed;inset:0;z-index:100050;background:rgba(15,23,42,.7);display:flex;align-items:center;justify-content:center;padding:18px';
    dlg.innerHTML = '<div style="background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.4);width:min(960px,calc(100vw - 32px));height:calc(100vh - 60px);display:flex;flex-direction:column;overflow:hidden">' +
      '<div style="padding:12px 18px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;background:#fef3c7"><div>' +
      '<div style="font-size:14px;font-weight:800;color:#92400e">📄 Forskoðun reiknings — slökkvikerfi · ekki vistað enn</div>' +
      '<div style="font-size:11px;color:#78350f;margin-top:2px">Svona mun reikningurinn líta út. „Aftur" til að breyta — „Staðfesta" býr hann til og setur í Kröfu yfirlit.</div></div>' +
      '<button type="button" data-x="loka" style="background:transparent;border:none;font-size:22px;cursor:pointer;color:#78350f;padding:6px">✕</button></div>' +
      (misraemi ? '<div style="padding:10px 18px;background:#fee2e2;border-bottom:2px solid #dc2626;color:#991b1b;font-size:13px;font-weight:700">⚠ MISRÆMI: blaðið sýndi ' + kr(lofad) + ' en reikningurinn segir ' + kr(tot.total) + '. Farðu „Aftur" og athugaðu línurnar.</div>' : '') +
      '<iframe style="flex:1;border:none;background:#fff"></iframe>' +
      '<div style="padding:14px 18px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
      '<button type="button" data-x="loka" style="padding:10px 18px;background:#fff;color:#475569;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:600">← Aftur — breyta enn</button>' +
      '<button type="button" data-x="stadfesta" style="padding:10px 22px;background:#166534;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:800">✓ Staðfesta — búa til reikning</button></div></div>';
    document.body.appendChild(dlg);
    const fr = dlg.querySelector('iframe');
    setTimeout(() => {
      try {
        if (window.SalaInvoice && SalaInvoice.renderFromSale) SalaInvoice.renderFromSale(fr.contentWindow, sala, co, {});
        else { const d = fr.contentDocument; d.open(); d.write('<div style="padding:30px;font-family:Arial;color:#dc2626">Reikningsmótið er ekki tiltækt — get ekki sýnt forskoðun.</div>'); d.close(); }
      } catch (e) { try { const d = fr.contentDocument; d.open(); d.write('<div style="padding:30px;font-family:Arial;color:#dc2626">Villa: ' + esc((e && e.message) || e) + '</div>'); d.close(); } catch (_) {} }
    }, 40);
    const loka = () => { dlg.remove(); document.removeEventListener('keydown', esc_); };
    const esc_ = e => { if (e.key === 'Escape') loka(); };
    document.addEventListener('keydown', esc_);
    dlg.addEventListener('click', async e => {
      if (e.target === dlg) return loka();
      const b = e.target.closest('[data-x]'); if (!b) return;
      if (b.dataset.x === 'loka') return loka();
      if (misraemi && !confirm('⚠ Reikningurinn (' + kr(tot.total) + ') stemmir EKKI við blaðið (' + kr(lofad) + ').\n\nBúa hann til SAMT?')) return;
      b.disabled = true; b.textContent = 'Vinn úr…';
      const ok = await stofnaReikning(sala, co, tot);
      if (ok) loka(); else { b.disabled = false; b.textContent = '✓ Staðfesta — búa til reikning'; }
    });
  }
  async function stofnaReikning(sala, co, tot) {
    const sb = SB(); if (!sb || !S.rod) return false;
    const vandi = (kind, msg) => { try { if (window.logProblem) logProblem(kind, 'slökkvikerfi skoðun ' + S.rod.id + ': ' + msg); } catch (_) {} };
    // 1) ferskt: er reikningur þegar kominn (önnur vél)?
    const f = await sb.from('slokkvikerfi_skodanir').select('*').eq('id', S.rod.id).limit(1);
    const fersk = f.data && f.data[0];
    if (!fersk) { toast('⚠ Náði ekki í skoðunina — reyndu aftur'); return false; }
    if (fersk.sala_id) {
      // brostinn lestur má ALDREI lesast sem „engin sala" — þá yrði reikningurinn tvítekinn
      const tr = await sb.from('solur').select('id,num,status,samtals,created_at,krafa_sent_at,paid_at,dk_invoice_id').eq('id', fersk.sala_id).limit(1);
      if (tr.error) { toast('⚠ Gat ekki lesið reikninginn sem skoðunin vísar á — reyndu aftur'); return false; }
      const til = tr.data && tr.data[0];
      if (til && til.status !== 'void') { S.rod = fersk; S.sala = til; syna(); toast('Reikningur ' + (til.num || '') + ' er þegar til fyrir þessa skoðun — enginn nýr búinn til.'); return true; }
    } else if (fersk.reikningur_at) {
      // önnur vél tók skoðunina: nýtt tak = hún er að vinna; gamalt tak = leita að sölunni sem gæti hafa orðið til
      if (Date.now() - Date.parse(fersk.reikningur_at) <= 120000) { S.rod = fersk; syna(); toast('Reikningur er í vinnslu á annarri vél — bíddu smástund og endurhlaðið.'); return false; }
      const fra = new Date(Date.parse(fersk.reikningur_at) - 5000).toISOString();
      const m = await sb.from('solur').select('*').eq('source', 'slokkvikerfi').eq('customer_id', S.fid).neq('status', 'void').gte('created_at', fra).order('created_at').limit(1);
      if (m.error) { toast('⚠ Gat ekki leitað að reikningi sem gæti hafa orðið til — reyndu aftur'); return false; }
      const munadarlaus = m.data && m.data[0];
      if (munadarlaus) {
        const l = await sb.from('slokkvikerfi_skodanir').update({ sala_id: munadarlaus.id, updated_by: notandi() }).eq('id', fersk.id).eq('updated_at', fersk.updated_at).select('*');
        if (l.data && l.data[0]) S.rod = l.data[0];
        S.sala = munadarlaus; syna();
        toast('Fann reikning ' + (munadarlaus.num || '') + ' sem varð til ' + dm(munadarlaus.created_at) + ' — tengdur skoðuninni, enginn nýr búinn til.');
        return true;
      }
    }
    // 2) taka skoðunina (reikningur_at) — skilyrt á updated_at svo aðeins ein vél kemst í gegn
    const nu = new Date().toISOString();
    const t = await sb.from('slokkvikerfi_skodanir').update({ reikningur_at: nu, updated_by: notandi() }).eq('id', fersk.id).eq('updated_at', fersk.updated_at).select('*');
    if (t.error || !t.data || !t.data[0]) { toast('⚠ Skoðuninni var breytt annars staðar á meðan — endurhlaðið og reynið aftur'); return false; }
    const tekin = t.data[0];
    // 3) salan
    const ktd = String(co.kennitala || '').replace(/\D/g, '');
    const ins = await sb.from('solur').insert({
      customer_nafn: co.nafn || sala.customer_nafn || '', customer_id: S.fid, customer_kt: ktd || null, customer_base_id: co.customer_base_id || null,
      starfsmadur: sala.starfsmadur, linur: sala.linur, upphaed_an_vsk: tot.subEx, vsk_upphaed: tot.vsk, samtals: tot.total, afslattur: tot.afslattur,
      greitt_med: 'reikningur', source: 'slokkvikerfi', athugasemdir: sala.athugasemdir
    }).select('*').single();
    if (ins.error || !ins.data) {
      const sl = await sb.from('slokkvikerfi_skodanir').update({ reikningur_at: null }).eq('id', tekin.id).eq('updated_at', tekin.updated_at).select('id');   // sleppa takinu
      if (sl.error || !sl.data || !sl.data[0]) vandi('slokkvikerfi_reikningur_tak', 'takinu var ekki sleppt — „Ljúka reikningsgerð" birtist eftir 2 mín');
      toast('⚠ Reikningurinn vistaðist ekki: ' + ((ins.error && ins.error.message) || 'engin röð'));
      vandi('slokkvikerfi_reikningur_failed', (ins.error && ins.error.message) || 'engin röð');
      S.rod = (await saekjaSkodun(S.k)) || S.rod; syna(); return false;
    }
    const nySala = ins.data;
    // 4) tengja söluna við skoðunina
    const l = await sb.from('slokkvikerfi_skodanir').update({ sala_id: nySala.id, reikningur_at: nu, updated_by: notandi() }).eq('id', tekin.id).eq('updated_at', tekin.updated_at).select('*');
    if (l.error || !l.data || !l.data[0]) {
      toast('⚠ Reikningur ' + nySala.num + ' er til, en tengingin við skoðunina vistaðist ekki — láttu vita');
      vandi('slokkvikerfi_reikningur_tenging', nySala.num + ' ' + ((l.error && l.error.message) || 'engin röð'));
    } else S.rod = l.data[0];
    S.sala = nySala;
    syna();
    // 5) PDF reikningsins í skjöl (233) + prentgluggi — sama og Ársskoðun
    try { if (window.UttektInvoicePdf && UttektInvoicePdf.saveForSale) await UttektInvoicePdf.saveForSale(S.fid, nySala); } catch (e) { console.warn('[slokkvikerfi-skyrsla] reikn-pdf', e); }
    try { if (window.SalaInvoice && SalaInvoice.renderFromSale) { const w = window.open('', '_blank', 'width=900,height=1100'); if (w) SalaInvoice.renderFromSale(w, nySala, co, {}); } } catch (_) {}
    toast('🧾 Reikningur ' + nySala.num + ' búinn til — kominn í Kröfu yfirlit; slökkvikerfisskýrslan sendist með ✓');
    return true;
  }
  async function skodaReikning() {
    const sb = SB(); if (!sb || !S.sala) return;
    const r = await sb.from('solur').select('*').eq('id', S.sala.id).maybeSingle();
    if (!r.data) { toast('⚠ Náði ekki í reikninginn'); return; }
    const co = await vidskiptavinur();
    const w = window.open('', '_blank', 'width=900,height=1100');
    if (w && window.SalaInvoice && SalaInvoice.renderFromSale) SalaInvoice.renderFromSale(w, r.data, co, {});
  }

  // ── atburðir á hýslinum ─────────────────────────────────────────────────────
  function rad(t) { return S.data[t.dataset.hop][+t.dataset.i]; }
  function wire(host) {
    host.addEventListener('click', e => {
      const t = e.target;
      const kb = t.closest('[data-kerfi]'); if (kb) { const k = S.kerfi.find(x => x.id === +kb.dataset.kerfi); if (k) veljaKerfi(k); return; }
      const act = t.closest('[data-act]');
      if (act) { const a = act.dataset.act; if (a === 'prenta') return prenta(); if (a === 'ljuka') return ljuka(); if (a === 'opna-aftur') return opnaAftur(); if (a === 'pdf') { act.disabled = true; stadaTexti('⏳ Bý til PDF…', ''); return vistaPdf().then(r => { syna(); toast(r.ok ? '✓ PDF vistað í skjöl fyrirtækisins' : '⚠ PDF vistaðist ekki: ' + r.villa); }); } if (a === 'endurhlada') return veljaKerfi(S.k); if (a === 'reikningur') return reikningurForskodun(); if (a === 'skoda-reikning') return skodaReikning(); }
      if (S.stoppad) return;
      const kb2 = t.closest('[data-baeta="kost"]'), kx2 = t.dataset.kx != null;
      if (lokad() && !kb2 && !kx2) return;
      if (t.dataset.ath) { const r = rad(t); r.ath = !r.ath; uppfaeraAth(); return merkjaBreytt(); }
      const b = t.closest('[data-baeta]');
      if (b) { if (b.dataset.baeta === 'kost') { S.kost.annad.push({}); $('.kost-in').innerHTML = kostHtml(); uppfaeraSummur(); } else { S.data[b.dataset.baeta].push({}); const s = $('.sheet'); s.innerHTML = bladHtml(); uppfaeraAth(); } return merkjaBreytt(); }
      if (t.dataset.kx != null) { S.kost.annad.splice(+t.dataset.kx, 1); $('.kost-in').innerHTML = kostHtml(); uppfaeraSummur(); return merkjaBreytt(); }
    });
    // Smellur í tóman reit fyllir eins og á pappírnum: Í lagi = Stk. (eða x), Ekki í lagi = x + athugasemd.
    // AÐEINS smellur/snerting fyllir. Tab eða „Næsta" á símalyklaborði færir fókusinn úr „Í lagi" yfir í „Ekki í lagi" og merkti
    // þá línuna báðum megin (mælt 03.12.2026) — fókus sem kemur af lyklaborði fyllir því ekkert.
    let _bendill = null, _bendillT = 0;
    host.addEventListener('pointerdown', e => { _bendill = e.target; _bendillT = Date.now(); }, true);
    host.addEventListener('focusin', e => {
      const t = e.target, f = t.dataset && t.dataset.f;
      if ((f !== 'il' && f !== 'ek') || t.value || t.disabled || S.stoppad) return;
      if (_bendill !== t || Date.now() - _bendillT > 1500) return;
      const r = rad(t);
      if (f === 'il') { t.value = r.stk || 'x'; r.il = t.value; }
      else { t.value = 'x'; r.ek = 'x'; if (!r.ath) { r.ath = true; uppfaeraAth(); } }
      const err = $('#_sks-err'); if (err) err.textContent = '';
      try { t.select(); } catch (_) {}
      merkjaBreytt();
    });
    host.addEventListener('input', e => {
      const t = e.target, d = t.dataset; if (!S.data || t.disabled || S.stoppad) return;
      if (d.dagur) {
        const iso = t.value.trim() === '' ? '' : isoUr(t.value);
        t.classList.toggle('bad', iso === null); if (iso === null) return;
        S.data.haus[d.dagur] = iso; if (d.dagur === 'dags') { const s = $('#_sks-sigdags'); if (s) s.value = dm(iso); }
      } else if (d.haus) {
        S.data.haus[d.haus] = t.value;
        if (d.haus === 'madur') { const s = $('#_sks-sigmadur'); if (s) s.value = t.value; try { localStorage.setItem(LS_MADUR, t.value.trim()); } catch (_) {} }
      } else if (d.athtxt) { rad(t).athTxt = t.value; t.classList.remove('miss'); }
      else if (d.f) { rad(t)[d.f] = t.value; }
      else if (d.kf && d.k) { (S.kost[d.k] = S.kost[d.k] || {})[d.kf] = t.value; uppfaeraSummur(); }
      else if (d.kf && d.ka != null) { S.kost.annad[+d.ka][d.kf] = t.value; uppfaeraSummur(); }
      else if (d.ktop) { S.kost[d.ktop] = t.value; uppfaeraSummur(); }
      else if (t.id === '_sks-annad') { S.data.annad = t.value; }
      else return;
      merkjaBreytt();
    });
    // Útskolun við lokun. `visibilitychange` grípur flipaskipti og heimaskjá; `pagehide` grípur það sem hann missir af:
    // bakk/áfram í bfcache og lokun flipans. Án hins síðara gat 1,2 sek töfin á `vista()` tapað síðustu breytingu
    // (vörður: tools/audit-vistun-utskolun.cjs, rautt 23.09.2026 — hann þekkir `pagehide`, ekki `document.hidden`).
    const skola = () => { if (S.dirty && !S.stoppad && document.getElementById('_sks-host')) { clearTimeout(S.timer); vista(); } };
    document.addEventListener('visibilitychange', () => { if (document.hidden) skola(); });
    window.addEventListener('pagehide', skola);
  }

  // ── flipar á prófílnum ──────────────────────────────────────────────────────
  // Neðri helmingur Ársskoðunar: tækjalistinn (.uttekt-cols) og „Úttekt búin / í Vinnslu“-takkinn. Takkinn er
  // sprautaður af öðrum pappa og stendur ekki alltaf næst á undan listanum (mælt á síma 21.09) — því er leitað
  // meðal beinna barna, ekki treyst á systkinaröð.
  function arsHlutar(main) {
    const cols = main.querySelector(':scope > .uttekt-cols'); if (!cols) return [];
    const ut = [];
    [...main.children].forEach(el => {
      if (el === cols || el.id === '_sks-host' || el.id === '_sks-tabs') return;
      const t = (el.textContent || '').trim();
      // 02.10.2026: takkinn heitir nú „Í vinnslu" (165) — þekktur af klasanum, textinn aðeins til vara
      if (t.length < 80 && (/Úttekt búin/i.test(t) || (el.querySelector && el.querySelector('._vw-topbtn')))) ut.push(el);
    });
    ut.push(cols);
    // Agnar 21.09 (strikaði yfir á skjámynd): „Samningar & útfyllt skjöl" (._ufs-section) og „Samræma
    // tækjalista úr skýrslu / reikningi" (.rdr-box) eiga ekki heima undir 🍳. Falin þar, óbreytt undir 🧯.
    main.querySelectorAll(':scope > ._ufs-section, :scope > .rdr-box').forEach(el => ut.push(el));
    return ut;
  }
  // ── 🚨 Brunakerfi-flipinn: vinnusíða 274 HÝST, ekki endurskrifuð ────────────────────────────────────
  // 274 teiknar allt inn í eitt stak (#_bkc-overlay, position:fixed) með útlitið bundið við auðkennið. Þegar
  // 🚨 er valið er stakið flutt inn í prófílinn og gert flæðandi; þegar vinnusíðan er opnuð annars staðar
  // (272, 388, „Þjónustusíða →" í 199) er það flutt aftur út ÁÐUR en hún opnast, svo þær leiðir eru óbreyttar.
  // 274 læsir skruni síðunnar (body overflow:hidden) í hvert sinn sem hún hleður sig — líka í reload() eftir
  // að skýrsluformi er lokað — og því er læsingin tekin af á meðan stakið er hýst og ekkert form er ofan á.
  async function erIBrunakerfi(fid) {
    try {
      const AS = window.AppSettings; let m = AS && AS.path ? AS.path('brunakerfi_customers') : null;
      // 25.09.2026: krafan um hlut felldi út eldra `true`-sniðið (188, 585) — sama
      // villa og í 388. Hér bjargaði skjala-uppflettingin neðar þeim sem ÁTTU skýrslu;
      // félag á listanum án skýrslu hefði samt misst 🚨-flipann. Tilvist er nóg.
      if (m && m[fid]) return true;
      const sb = SB(); if (!sb) return false;
      const r = await sb.from('customer_documents').select('id').eq('fyrirtaeki_id', fid).eq('doc_type', 'brunakerfi').limit(1);
      return !!(r && r.data && r.data.length);
    } catch (_) { return false; }
  }
  function bkcHyst() { const ov = document.getElementById('_bkc-overlay'); return !!(ov && ov.classList.contains('_sks-inni')); }
  function bkcUt() {
    const ov = document.getElementById('_bkc-overlay'); if (!ov || !ov.classList.contains('_sks-inni')) return;
    const bak = ov.querySelector('[data-a="back"]'); if (bak) bak.click();          // close() í 274: vistar nótu, felur, losar skrun
    ov.classList.remove('_sks-inni'); document.body.appendChild(ov); ov.style.display = 'none';
  }
  // 272 (og 274 sjálf í reload) kalla á INNRA open() vinnusíðunnar, fram hjá window.BrunakerfiFyrirtaeki.open —
  // vafningurinn hér að neðan sér þau köll aldrei (mælt 21.09: opnað úr gamla yfirlitinu sat stakið áfram inni í
  // földum prófílnum og ekkert sást). Þess vegna er fylgst með STAKINU: verði það sýnilegt án þess að þessi
  // pappi hafi beðið um það OG hýsillinn sést ekki, er því sleppt lausu aftur út á body sem venjulegt yfirlag.
  function bkcLosa() {
    const ov = document.getElementById('_bkc-overlay'); if (!ov || !ov.classList.contains('_sks-inni')) return;
    ov.classList.remove('_sks-inni'); document.body.appendChild(ov); S._bkcFid = null;
  }
  function bkcVakta(ov) {
    if (!ov || ov.__sksVaktad) return; ov.__sksVaktad = true;
    new MutationObserver(() => {
      if (S._bkcInnan || ov.style.display !== 'block' || !ov.classList.contains('_sks-inni')) return;
      const host = document.getElementById('_sks-bru');
      const sest = !!(host && host.contains(ov) && host.offsetParent !== null && S.flipi === 'bru');
      if (!sest) bkcLosa();
    }).observe(ov, { attributes: true, attributeFilter: ['style'] });
  }
  function vefjaBkc() {
    const B = window.BrunakerfiFyrirtaeki; if (!B || B.__sksVafid) return !!B;
    const orig = B.open;
    B.open = function () { if (!S._bkcInnan) bkcUt(); return orig.apply(this, arguments); };
    B.__sksVafid = true;
    new MutationObserver(() => {
      if (!bkcHyst() || document.body.style.overflow !== 'hidden') return;
      // 274 læsir skruninu í HVERT sinn sem hún opnast — áreiðanlegasta merkið um að hún hafi verið opnuð. Sé hún
      // hýst en hýsillinn sést ekki (opnað úr 272 / annarri síðu) er henni sleppt út sem yfirlagi og læsingin
      // látin standa. (display-vöktunin ein dugði ekki: stakið var þegar 'block', svo engin breyting mældist.)
      const hys = document.getElementById('_sks-bru'), ov1 = document.getElementById('_bkc-overlay');
      const sest = !!(hys && ov1 && hys.contains(ov1) && hys.offsetParent !== null && S.flipi === 'bru');
      if (!sest && !S._bkcInnan) { bkcLosa(); return; }
      const form = document.getElementById('_bks-overlay');
      if (form && form.style.display !== 'none' && form.offsetParent !== null) return;   // skýrsluformið (273) er ofan á — það á læsinguna
      document.body.style.overflow = '';
    }).observe(document.body, { attributes: true, attributeFilter: ['style'] });
    return true;
  }
  async function synaBru() {
    const host = document.getElementById('_sks-bru'); if (!host) return;
    if (!vefjaBkc()) { host.innerHTML = '<div class="_sks-villa">Brunakerfis-vinnusíðan (274) hlóðst ekki — endurhladdu síðuna.</div>'; return; }
    const ov0 = document.getElementById('_bkc-overlay');
    if (ov0 && ov0.classList.contains('_sks-inni') && ov0.parentNode === host && S._bkcFid === S.fid) { S._bkcInnan = true; ov0.style.display = 'block'; S._bkcInnan = false; return; }
    S._bkcInnan = true;
    try {
      const pr = window.BrunakerfiFyrirtaeki.open(S.fid);
      const ov = document.getElementById('_bkc-overlay');
      if (ov) { ov.classList.add('_sks-inni'); host.appendChild(ov); bkcVakta(ov); }
      document.body.style.overflow = '';
      await pr; S._bkcFid = S.fid;
    } finally { S._bkcInnan = false; document.body.style.overflow = ''; }
  }

  function setjaFlipa(f) {
    if (f === 'bru' && !S.bru) f = 'ars';
    if (f === 'slokk' && !S.kerfi.length) f = 'ars';
    S.flipi = f;
    const main = document.getElementById('companies-main'); if (!main) return;
    const slokk = f === 'slokk', bru = f === 'bru', fela = slokk || bru;
    arsHlutar(main).forEach(el => { if (fela) { el.dataset.sksFalid = '1'; el.style.setProperty('display', 'none', 'important'); } else if (el.dataset.sksFalid) { delete el.dataset.sksFalid; el.style.removeProperty('display'); } });
    const host = document.getElementById('_sks-host'); if (host) host.style.display = slokk ? '' : 'none';
    const bruHost = document.getElementById('_sks-bru'); if (bruHost) bruHost.style.display = bru ? '' : 'none';
    if (bru) synaBru(); else if (bkcHyst()) { const ov = document.getElementById('_bkc-overlay'); if (ov) ov.style.display = 'none'; }
    main.querySelectorAll('#_sks-tabs ._sks-tab').forEach(b => { const on = b.dataset.flipi === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    // Hýsillinn er nýr í hvert sinn sem prófíllinn er endurteiknaður — líka þegar SAMA fyrirtæki er
    // opnað aftur (mælt 21.09: blaðið stóð tómt í annarri opnun). Tómur hýsill → sækja upp á nýtt.
    if (slokk && S.kerfi.length && host && !host.firstChild) {
      const k = (S.k && S.k.fyrirtaeki_id === S.fid && S.kerfi.find(x => x.id === S.k.id)) || S.kerfi[0];
      veljaKerfi(k);
    }
  }
  // 30.11.2026 (Agnar, Hótel Laxnes – Völuteig: „af hverju get ég aldrei stofnað í brunakerfisþjónustu … bara opnað bölvuðu
  // skýrsluna"): mount() les aðildina (S.bru, S.kerfi) EINU SINNI þegar skipt er um fyrirtæki. Staður sem var skráður í
  // brunakerfisþjónustu Á OPNUM prófíl (534) fékk því aldrei 🚨-vinnusíðuna fyrr en síðan var endurhlaðin — flipinn
  // Brunakerfisþjónusta sýndi aðeins „Kerfi og þjónusta". endurlesa() les aðildina aftur fyrir opna fyrirtækið og endurbyggir
  // þjónustuhlutana ef hún breyttist; sé prófílflipinn (500) þegar á Brunakerfisþjónustu opnast vinnusíðan strax.
  // MERKIÐ ER GÖGNIN, ekki takkinn: skráningarleiðirnar eru margar (534-röndin, „+ Skrá í brunakerfisþjónustu" í 450 — sú sem
  // Agnar notaði — yfirlitin 147/272, önnur vél) og allar skrifa brunakerfi_customers um AppSettings. vidStillingar() hlustar á
  // AppSettings.onChange og les aðildina aftur þegar hún SNÝST fyrir opna fyrirtækið. 500 kallar auk þess beint þegar smellt er
  // á flipann og vinnusíðan er ekki til (aðild sem byggir á eldri skýrslu, ekki áskriftarlistanum).
  let _endurT = 0, _bkSed = null;   // _bkSed = { fid, v } — áskriftin eins og hún stóð síðast fyrir opna fyrirtækið
  function bkAskrift(fid) { try { const AS = window.AppSettings, m = AS && AS.path ? AS.path('brunakerfi_customers') : null; return !!(m && m[fid]); } catch (_) { return false; } }
  function vidStillingar() {
    const fid = S.fid; if (!fid) return;
    const v = bkAskrift(fid);
    if (!_bkSed || _bkSed.fid !== fid) { _bkSed = { fid, v }; return; }
    if (_bkSed.v === v) return;                                           // stillingar breytast oft — aðeins viðsnúningur aðildar telur
    _bkSed.v = v;
    endurlesa(fid, true).catch(e => console.warn('[slokkvikerfi-skyrsla] endurlesa', e));
  }
  async function endurlesa(fid, thvinga) {
    fid = +fid; if (!fid) return false;
    const main = document.getElementById('companies-main'); if (!main) return false;
    if (S.fid !== fid) { await mount(); return true; }                    // annað fyrirtæki en það opna → mount les allt sjálft
    if (!thvinga && Date.now() - _endurT < 3000) return false;            // smellur á flipann má ekki verða að runu fyrirspurna
    _endurT = Date.now();
    const tv = await Promise.all([saekjaKerfi(fid), erIBrunakerfi(fid)]);
    if (S.fid !== fid) return false;                                      // skipt um fyrirtæki á meðan
    const breytt = tv[1] !== S.bru || tv[0].length !== S.kerfi.length;
    const vil = main.getAttribute('data-p2tab') === 'bk' && tv[1] ? 'bru' : null;
    if (!breytt && (main.querySelector('#_sks-tabs') || (!tv[1] && !tv[0].length))) { if (vil && S.flipi !== 'bru') setjaFlipa('bru'); return false; }
    if (S.flipi === 'bru' && !tv[1]) setjaFlipa('ars');                   // tekið úr þjónustu með vinnusíðuna opna → ársskoðunarhlutarnir aftur fram
    clearTimeout(S.timer); if (S.dirty && !S.stoppad && S.k) await vista();
    S.kerfi = tv[0]; S.bru = tv[1];
    if (vil) S.flipi = 'bru';
    const gomul = main.querySelector('#_sks-tabs'); if (gomul) gomul.remove();   // mount endurbyggir aðeins þegar flísarnar vantar
    await mount();
    return true;
  }
  let _mounting = false, _reyna = 0;
  // Prófíllinn er stundum endurteiknaður Á MEÐAN kerfin eru sótt: þá er `cols` frá því fyrir biðina dottinn úr
  // DOM-inu og insertBefore kastar. Áður björguðu síðbúnar sprautur annarra pappa (226/265) þessu með því að
  // vekja mount aftur; þegar þeir voru faldir 21.09 hurfu fliparnir af Varmalandi. Nú reynir mount sjálft aftur.
  function reynaAftur() { if (_reyna++ < 10) setTimeout(() => { mount().catch(() => {}); }, 450); }
  async function mount() {
    const main = document.getElementById('companies-main'); if (!main || _mounting) return;
    const coEl = main.querySelector('[data-co-id]'); const cols0 = main.querySelector(':scope > .uttekt-cols');
    if (!coEl || !cols0) return;
    const fid = +coEl.getAttribute('data-co-id'); if (!fid) return;
    if (main.querySelector('#_sks-tabs') && S.fid === fid) { if (S.flipi === 'slokk') setjaFlipa('slokk'); else if (S.flipi === 'bru' && !document.querySelector('#_sks-bru #_bkc-overlay')) setjaFlipa('bru'); else if (S.flipi === 'bru') arsHlutar(main).forEach(el => { el.dataset.sksFalid = '1'; el.style.setProperty('display', 'none', 'important'); }); return; }   // þegar komið — endurbeita felun (takkinn kemur stundum á eftir)
    _mounting = true;
    try {
      if (S.fid !== fid) { clearTimeout(S.timer); if (S.dirty && !S.stoppad && S.k) await vista(); S.fid = fid; S.k = null; S.rod = null; S.data = null; S.flipi = 'ars'; bkcUt(); _bkSed = { fid, v: bkAskrift(fid) }; const tv = await Promise.all([saekjaKerfi(fid), erIBrunakerfi(fid)]); S.kerfi = tv[0]; S.bru = tv[1]; }
      const gomul = main.querySelector('#_sks-tabs'); if (gomul) gomul.remove();
      const gamall = main.querySelector('#_sks-host'); if (gamall) gamall.remove();
      const gBru = main.querySelector('#_sks-bru'); if (gBru) { if (gBru.querySelector('#_bkc-overlay')) bkcUt(); gBru.remove(); }
      if (!S.kerfi.length && !S.bru) { _reyna = 0; return; }                         // aðeins 🧯 → engir flipar, prófíllinn óbreyttur                                  // fyrirtækið á ekkert slökkvikerfi → engir flipar
      // Eftir biðina: lesa DOM-ið UPP Á NÝTT — ekki treysta tilvísunum frá því áður.
      const coNu = main.querySelector('[data-co-id]'); const colsNu = main.querySelector(':scope > .uttekt-cols');
      if (!coNu || !colsNu || +coNu.getAttribute('data-co-id') !== fid) { reynaAftur(); return; }
      const cols = colsNu;
      const taeki = (cols.textContent.match(/Slökkvitæki\s*\((\d+)\)/) || [])[1];
      const tabs = document.createElement('div'); tabs.id = '_sks-tabs';
      // 02.10.2026 (Agnar: „make the switch button more noticable, that you can change the views" — hönnunin samþykkt á
      // striganum https://claude.ai/artifact/9frzxk9JbTbojriNh25DjQ, Þjónustuskiptir): stórar flísar með tákni, heiti og
      // undirlínu; valin flís í málmi þjónustunnar (402). ._sks-tab, data-flipi og .on halda sér — 199:1719 smellir á þær.
      // Enginn texti byrjar á bili (405 klippir bil framan af textahnútum) — bilin eru í CSS.
      const ARNU = new Date().getFullYear();
      const bk = S.bru ? (((window.AppSettings && AppSettings.path && AppSettings.path('brunakerfi_customers')) || {})[fid]) : null;
      const ein = bk && typeof bk === 'object' && +bk.unit_count > 0 ? +bk.unit_count : 0;
      const sidBru = bk && typeof bk === 'object' && /^\d{4}-\d\d-\d\d/.test(String(bk.last_inspected || '')) ? String(bk.last_inspected).slice(0, 10).split('-').reverse().join('/') : '';
      const TAKN = {
        ars: 'M9 3h6M12 3v3M8 9a4 4 0 0 1 8 0v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1zM16 6l3-1',
        bru: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 3',
        slokk: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z'
      };
      const flis = (k, heiti, undir) => '<button type="button" class="_sks-tab" data-flipi="' + k + '" aria-pressed="false">' +
        '<span class="_sks-ti" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + TAKN[k] + '"/></svg></span>' +
        '<span class="_sks-tt"><span class="_sks-th">' + heiti + '</span>' + (undir ? '<span class="_sks-tu">' + esc(undir) + '</span>' : '') + '</span>' +
        '<span class="_sks-tl" aria-hidden="true"></span></button>';
      tabs.innerHTML = '<span class="_sks-tlbl" aria-hidden="true"><span>Þjónusta</span><span>á staðnum</span></span>' +
        flis('ars', 'Slökkvitæki', (taeki ? taeki + ' tæki · ' : '') + 'ársskoðun ' + ARNU) +
        (S.bru ? flis('bru', 'Brunakerfi', [ein ? ein + (ein === 1 ? ' eining' : ' einingar') : 'Brunaviðvörunarkerfi', sidBru ? 'skoðað ' + sidBru : ''].filter(Boolean).join(' · ')) : '') +
        (S.kerfi.length ? flis('slokk', 'Slökkvikerfi', S.kerfi.length + (S.kerfi.length === 1 ? ' kerfi' : ' kerfi')) : '');
      tabs.addEventListener('click', e => { const b = e.target.closest('._sks-tab'); if (b) setjaFlipa(b.dataset.flipi); });
      const host = document.createElement('div'); host.id = '_sks-host'; host.style.display = 'none'; wire(host);
      const hl = arsHlutar(main); const akkeri = hl.find(el => el.parentNode === main && (el.compareDocumentPosition(cols) & Node.DOCUMENT_POSITION_FOLLOWING)) || cols;
      const bruHost = document.createElement('div'); bruHost.id = '_sks-bru'; bruHost.style.display = 'none';
      main.insertBefore(tabs, akkeri); main.insertBefore(host, akkeri); main.insertBefore(bruHost, akkeri);
      // 385 skilur eftir ósk um að opna 🍳 beint þegar komið er af Slökkvikerfis-síðunni
      const o = window.__slokkvikerfiOpna; const beint = o && o.fid === fid && (Date.now() - o.at) < 15000;
      if (beint) window.__slokkvikerfiOpna = null;
      setjaFlipa(beint ? (o.flipi || 'slokk') : S.flipi);   // 388 biður um flipi:'bru'
      if (beint) { try { document.dispatchEvent(new CustomEvent('sks:beint', { detail: { fid, flipi: S.flipi } })); } catch (_) {} }   // 03.12.2026: prófíllinn (500) fylgir á réttan flipa
      _reyna = 0;
    } catch (e) { console.warn('[slokkvikerfi-skyrsla] mount — reyni aftur', e); reynaAftur(); }
    finally { _mounting = false; }
  }

  function ensureCss() {
    if (document.getElementById('_sks-css')) return;
    const s = document.createElement('style'); s.id = '_sks-css';
    const H = '#_sks-host ';
    s.textContent = [
      '#_sks-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0 12px;border-bottom:2px solid #d8dde6}',
      '#_sks-tabs ._sks-tab{border:1px solid #d8dde6;border-bottom:0;background:#f4f6f9;border-radius:10px 10px 0 0;padding:10px 16px;font:700 13px var(--ui,system-ui);cursor:pointer;color:#3a4250;margin-bottom:-2px}',
      '#_bkc-overlay._sks-inni{position:static!important;inset:auto!important;z-index:auto!important;overflow:visible!important;background:transparent!important;height:auto!important}',
      '#_bkc-overlay._sks-inni ._bkc-top{display:none!important}',
      '#_bkc-overlay._sks-inni ._bkc-wrap{max-width:none!important;padding:0 0 10px!important}',
      '#_sks-tabs ._sks-tab.on{background:#fff;border-color:#b0201b;border-bottom:2px solid #fff;color:#0f172a}',
      // innviðir flísarinnar (02.10.2026) — grunnur; Brunastáls-útlitið er í 402
      '#_sks-tabs ._sks-tab{display:inline-flex;align-items:center;gap:8px;text-align:left}',
      '#_sks-tabs ._sks-ti{display:inline-flex}#_sks-tabs ._sks-ti svg{width:18px;height:18px}',
      '#_sks-tabs ._sks-tt{display:flex;flex-direction:column;gap:2px}',
      '#_sks-tabs ._sks-tu{font:500 11px var(--mono,monospace);color:#5b6472}',
      '#_sks-tabs ._sks-tl,#_sks-tabs ._sks-tlbl{display:none}',
      H + '{font-family:var(--ui,system-ui,sans-serif);color:#0f172a;margin-bottom:18px}',
      H + '.sp{flex:1}' + H + '.hint{font-size:12px;color:#64748b}',
      H + '._sks-hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px;background:#fff;border:1px solid #d8dde6;border-radius:10px;padding:9px 14px}' + H + '._sks-hd h2{margin:0;font-size:17px;font-weight:800;color:#0f172a}' + H + '._sks-hd small{font-weight:500;color:#64748b;font-size:12.5px;margin-left:6px}',
      H + '._sks-kbtn{border:1px solid #d8dde6;background:#fff;border-radius:99px;padding:4px 11px;font:600 12px var(--ui,system-ui);cursor:pointer;margin-right:4px}' + H + '._sks-kbtn.on{background:#1b1d22;color:#fff;border-color:#000}',
      H + '._sks-lok{font-size:12.5px;font-weight:700;color:#fff;background:linear-gradient(145deg,#1c7a45,#0c3f22);border-radius:7px;padding:4px 10px}',
      H + '._sks-villa{background:#fff0ed;border:1px solid #fca5a5;color:#8a1d12;border-radius:8px;padding:9px 12px;margin-bottom:10px;font-size:13px}',
      H + '.sheet{background:#fff;color:#000;border:1px solid #d8dde6;border-radius:6px;padding:22px;max-width:920px;margin:0 auto;box-shadow:0 6px 24px rgba(20,30,45,.08)}',
      H + '.sheet.ro{background:#fbfcfd}',
      H + '.sh-top{display:grid;grid-template-columns:110px 1fr 190px;align-items:center;gap:10px}',
      H + '.samn{border:1px solid #9aa3b0;padding:4px 6px;font-size:10px;color:#444}',
      H + '.sh-top h3{font-family:var(--ui,system-ui,sans-serif)!important;font-weight:800;margin:0;text-align:center;font-size:20px;letter-spacing:.04em;text-transform:uppercase;line-height:1.15;color:#000}',
      H + '.logo{text-align:right}' + H + '.logo img{max-width:100%;height:58px;object-fit:contain}',
      H + '.sh-head{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:14px}',
      H + '.cust{border:1px solid #9aa3b0;padding:8px 10px;display:grid;gap:2px;align-content:start}' + H + '.cust label{font-size:9.5px;text-transform:uppercase;letter-spacing:.06em;color:#555;margin:0}',
      // 245/mobile.css mála `.view table` — sama vopn og 153 þarf: display + !important
      H + '.sheet table{display:table!important;width:100%;min-width:0!important;border-collapse:collapse;table-layout:fixed;margin:0}',
      H + '.sheet tbody{display:table-row-group!important}' + H + '.sheet tr{display:table-row!important;background:transparent!important}',
      H + '.sheet th,' + H + '.sheet td{display:table-cell!important;border:1px solid #9aa3b0!important;padding:0!important;font-size:12px;height:26px;color:#000!important;background:#fff!important;text-transform:none;letter-spacing:0;white-space:normal}',
      H + '.sheet th{background:#eef1f5!important;font-size:10px!important;font-weight:700;text-transform:uppercase!important;letter-spacing:.03em;padding:3px 4px!important;text-align:center;line-height:1.1;text-shadow:none!important}',
      H + '.sheet td.l{padding:2px 6px!important;font-weight:600;text-align:left}' + H + '.sheet th.l{text-align:left}',
      H + '.grp{font-style:italic;font-weight:700;text-decoration:underline;margin:14px 0 3px;font-size:13px;color:#000}',
      H + 'input.ci{display:block;width:100%;height:100%;min-height:26px;border:0!important;background:transparent!important;box-shadow:none!important;font:12px var(--ui,system-ui)!important;padding:2px 5px!important;color:#000!important;border-radius:0!important;margin:0!important;box-sizing:border-box}',
      H + 'input.ci.c{text-align:center;padding:2px 1px!important}' + H + 'input.ci.b{font-weight:600!important}',
      H + 'input.ci:focus{outline:2px solid #b0201b;outline-offset:-2px;background:#fffdf6!important}',
      H + 'input.ci.bad{color:#a83018!important;font-weight:700!important}' + H + 'input.ci:disabled{opacity:1;-webkit-text-fill-color:#000}',
      H + 'button.ath{display:block;width:100%;height:100%;min-height:26px;border:0;background:transparent;cursor:pointer;font:700 12px var(--ui,system-ui);color:#000;padding:0;border-radius:0}' + H + 'button.ath.on{background:#ffe680}' + H + 'button.ath:disabled{cursor:default}',
      H + '.sh-cols{display:grid;grid-template-columns:1.25fr 1fr;gap:18px}',
      H + '.athbox{border:1px solid #9aa3b0;padding:10px 14px;min-height:110px;color:#000}' + H + '.athbox ol{margin:6px 0 10px;padding-left:34px}' + H + '.athbox li{margin-bottom:3px}',
      H + '.athbox input.ci{border-bottom:1px dotted #9aa3b0!important}' + H + '.athbox input.ci.miss{background:#fff0ed!important}' + H + '.athbox input.ci.annad{display:inline-block;width:calc(100% - 64px)}' + H + '.athbox .hint{margin:4px 0 10px}',
      H + '.disc{font-size:10px;color:#555;margin-top:6px;font-style:italic}',
      H + '.sig{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:20px;margin-top:26px;font-size:10.5px;color:#000}' + H + '.sig>div{border-top:1px solid #000;padding-top:2px}' + H + '.sig input.ci{font-size:13px!important;text-align:center}',
      H + '.ft{margin-top:14px;border-top:1px solid #9aa3b0;padding-top:5px;text-align:center;font-size:10px;color:#444}',
      H + '.addrow{font:600 11.5px var(--ui,system-ui);color:#a83018;background:transparent;border:0;cursor:pointer;padding:5px 0}',
      H + '._sks-cols{display:flex;gap:16px;align-items:flex-start}',
      H + '._sks-cols .sheet{flex:1 1 0;min-width:0;max-width:920px;margin:0}',
      H + '.kost{flex:0 0 470px;position:sticky;top:12px;background:#fff;border:1px solid #d8dde6;border-radius:12px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,.04)}',
      H + '.khd{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}' + H + '.khd b{font-size:12.5px;letter-spacing:.05em;color:#3a4250}',
      H + '.vantar{font-size:11.5px;font-weight:600;color:#8a5c04;background:#fbeac6;border:1px solid rgba(217,146,6,.5);border-radius:6px;padding:2px 8px}',
      H + '.kstada{display:grid;gap:4px;margin-bottom:10px}' + H + '.kstada span{font-size:12.5px;border-radius:7px;padding:5px 9px;border:1px solid #e7eaf0;background:#f4f6f9;color:#3a4250}' + H + '.kstada span.ok{background:#e8f5ec;border-color:#b9dfc6;color:#0f5e3f;font-weight:600}',
      H + '.kglosur{margin:-14px -16px 12px;padding:14px 16px 12px;background:#fffdf3;border-bottom:1px solid #eee3b8;border-radius:12px 12px 0 0}' + H + 'textarea.kgl{display:block;width:100%;box-sizing:border-box;border:1px solid #e3d9a8!important;border-radius:8px!important;background:#fffef8!important;color:#0f172a!important;font:13px/1.45 var(--ui,system-ui)!important;padding:8px 10px!important;resize:vertical;min-height:96px;margin:0!important}',
      H + '.kskjol{margin:-4px 0 10px;font-size:12px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}' + H + 'a.kskj{font-size:12px;font-weight:600;color:#0f5e3f;background:#e8f5ec;border:1px solid #b9dfc6;border-radius:6px;padding:2px 8px;text-decoration:none}',
      H + '.klbl{display:block;font-size:11.5px;font-weight:700;color:#3a4250;margin:4px 0 3px}' + H + '.klbl small{font-weight:400;color:#64748b;margin-left:4px}',
      H + '.kline{display:grid;grid-template-columns:minmax(0,1fr) 58px 86px 52px 92px;gap:6px;align-items:center;padding:5px 0;border-top:1px solid #eceff4;font-size:13px}',
      H + '.kline.h{border-top:0;margin-top:10px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.06em}' + H + '.kline.h div:not(:first-child),' + H + '.ksum{text-align:right}' + H + '.ksum{font-family:var(--mono,ui-monospace,monospace);font-size:12.5px}' + H + '.ksum.tom{color:#94a3b8}',
      H + '.kline.sep{border-top:2px solid #d8dde6;margin-top:4px}',
      H + 'input.kf{width:100%;border:1px solid #d8dde6!important;border-radius:7px!important;padding:6px 7px!important;font:13px var(--ui,system-ui)!important;text-align:right;background:#fff!important;color:#0f172a!important;box-sizing:border-box;margin:0!important;min-height:0!important;height:auto!important}' + H + 'input.kf.t{text-align:left}' + H + 'input.kf.mini{display:inline-block;width:54px;padding:3px 6px!important}' + H + 'input.kf:disabled{background:#f4f6f9!important;color:#64748b!important}',
      H + '.kfri{display:flex;gap:4px;min-width:0}' + H + '.kx{border:0;background:transparent;color:#94a3b8;cursor:pointer;font-size:12px;padding:0 2px}',
      H + '.ktot{margin-top:10px;border-top:2px solid #1b1d22;padding-top:8px;display:grid;gap:5px}' + H + '.ktot>div{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#3a4250}' + H + '.ktot b{font-family:var(--mono,ui-monospace,monospace);color:#0f172a}',
      H + '.ktot .alls{margin-top:4px;padding:9px 11px;border-radius:9px;color:#fff;background:linear-gradient(180deg,#3a3d45 0%,#1b1d22 100%);font-weight:700;letter-spacing:.04em}' + H + '.ktot .alls span{color:#f0f2f5}' + H + '.ktot .alls b{color:#fff;font-size:16px}',
      '@media (max-width:1250px){' + H + '._sks-cols{flex-direction:column}' + H + '._sks-cols .sheet{max-width:none;width:100%}' + H + '.kost{flex:1 1 auto;width:100%;position:static;box-sizing:border-box}}',
      H + '._sks-bar.ipanel{position:static;margin:12px 0 0;padding:10px 0 0;border:0;border-top:1px solid #eceff4;border-radius:0;box-shadow:none}' + H + '._sks-bar.ipanel ._sks-err{flex-basis:100%}',
      H + '._sks-bar{position:sticky;bottom:0;z-index:30;display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:14px 0 0;background:#fff;border:1px solid #d8dde6;border-radius:10px;padding:10px 14px;box-shadow:0 -4px 16px rgba(20,30,45,.08)}',
      H + '._sks-saved{font-size:12px;color:#64748b}' + H + '._sks-saved.ok{color:#1c7a45;font-weight:600}' + H + '._sks-saved.villa{color:#b0201b;font-weight:700}' + H + '._sks-err{font-size:12.5px;color:#b0201b;font-weight:600}',
      H + '._sks-btn{border:1px solid #d8dde6;background:#fff;color:#0f172a;border-radius:8px;padding:8px 13px;font:600 12.5px var(--ui,system-ui);cursor:pointer}',
      H + '._sks-btn.pri{color:#fff;background:linear-gradient(145deg,#d84f4a 0%,#b0201b 42%,#6e100d 72%,#9c1d18 100%);border-color:#4d0a08}',
      '@media (max-width:760px){' + H + '.sheet{padding:12px}' + H + '.sh-top{grid-template-columns:80px 1fr}' + H + '.logo{grid-column:1/-1;text-align:center}' + H + '.sh-top h3{font-size:16px}' + H + '.sh-head,' + H + '.sh-cols{grid-template-columns:1fr}' +
        H + '.sheet th,' + H + '.sheet td{height:36px}' + H + 'input.ci,' + H + 'button.ath{min-height:36px;font-size:14px!important}' + H + '.kline{grid-template-columns:minmax(0,1fr) 48px 72px 44px 80px}' + '#_sks-tabs ._sks-tab{flex:1;padding:11px 8px}}'
    ].join('');
    document.head.appendChild(s);
  }

  // Prófíllinn er endurteiknaður með innerHTML (Companies.openDetail) og pappar sprauta sér inn á eftir.
  // Fylgst er AÐEINS með beinum börnum #companies-main, með töf, svo þetta verði ekki lykkja.
  function boot() {
    ensureCss();
    let t = null;
    const kikja = () => { clearTimeout(t); t = setTimeout(() => { mount().catch(e => console.warn('[slokkvikerfi-skyrsla] mount', e)); }, 250); };
    const festa = () => {
      const main = document.getElementById('companies-main');
      if (!main) { setTimeout(festa, 800); return; }
      new MutationObserver(kikja).observe(main, { childList: true });
      kikja();
      try { if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(vidStillingar); } catch (_) {}   // aðild breytt hvar sem er → lesa aftur
    };
    festa();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.SlokkvikerfiSkyrsla = { mount, prenta, html: skjalHtml, summa, reikna, buildPdfBlob, endurlesa, veljaFlipa: setjaFlipa };
  console.log('[patch-386] Slökkvikerfis skýrsla installed');
})();
/* === END SLÖKKVIKERFIS SKÝRSLA === */
