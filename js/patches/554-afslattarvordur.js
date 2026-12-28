/* === 554 — AFSLÁTTARVÖRÐUR: hópafsláttur félagsins sést og er sannreyndur ÁÐUR en reikningur verður til — 09.12.2026 ===
 *
 * Agnar 09.12.2026: „afslátturinn var ekki kominn inn á einhverja staði þegar við vorum að gera skýrslurnar, þetta má alls
 * ekki klikka nokkurn tímann" og „Það verður að setja held ég einhvern vörð, viðvörun áður en reikningur er gerður."
 *
 * HVERS VEGNA ÞETTA SLAPP ÞEGJANDI: afsláttarhópur (discount_tiers, settur á rekstrarfélag og erfist á hvern stað) er lesinn
 * af slökkvitækjaúttektinni (129), söluborðinu (296) og viðbótarreikningi (494). Skýrsluform hinna kerfanna — brunakerfi
 * (273/274/291), úðakerfi og stigleiðsla (546), Gera reikning (548) — lásu hann EKKI: línuafsláttur var handsleginn, og
 * gleymdist hann fór reikningurinn út á fullu verði og ekkert í viðmótinu sagði frá.
 *
 * HVAÐ VÖRÐURINN GERIR (hann breytir ALDREI verði sjálfur):
 *   1. LÍNA Í VERÐSPJALDINU (festa): segir hvaða hópi félagið er í, hvað hópurinn ber á þessu kerfi og hve margar línur
 *      bera það ekki. Takkinn „Setja N % á línurnar" fyllir AÐEINS auðan afsláttarreit á línum sem eiga að bera afsláttinn
 *      — skrifar aldrei yfir tölu sem einhver sló inn og snertir aldrei akstur eða vinnu.
 *   2. VIÐVÖRUN ÁÐUR EN REIKNINGUR VERÐUR TIL (vidvorun): atriði í sameiginlega gluggann (547) — „Laga fyrst" eða
 *      „Hunsa og halda áfram". Aldrei læsing (sala-reikningar: ALLTAF LEYFA VISTUN).
 *   3. BILUN ER SÖGÐ: náist félagið eða hópurinn ekki úr grunninum kemur „ekki sannreynt" — aldrei þögn.
 *
 * REGLAN — EIN: væntur afsláttur á línu = tier.extra[<kerfi>].pct (sérflokkar hópsins, 296). Heiti línu ræður EKKI
 * prósentunni (heitisflokkun setti „… fyrir úðakerfi" í rangan flokk og gaf slökkvitækjaprósentu á brunakerfislínur).
 * Vélin (DiscountEngine) er aðeins notuð til að þekkja línur sem bera ALDREI hópafslátt: fastir þjónustuliðir, akstur og
 * vinna. Vörulínur (teg 'vara') eru utan varðarins. Beri hópurinn ekkert á kerfinu segir línan það hlutlaust.
 * Almennur afsláttur félagsins (afslattur_pct) er ósnertur; beri félagið hann OG hóp segir vörðurinn frá því.
 *
 * API: window.AfslattarVordur = { meta, saekja, athuga, vidvorun, fylla, festa, lykillAf, version }
 *   meta({ viss, tier, coPct, kerfi, linur, teg?, E? }) → { stada, hopur, pct, vantar[], laegri[], undan[], taldar, medAfsl,
 *        tvofalt, lina, nanar }        — hreint fall, prófað í test/afslattarvordur.test.cjs
 *   stada: 'enginn' (enginn hópur) · 'ovist' (lestur brást) · 'an-kerfis' · 'fast-verd' · 'vantar' · 'i-lagi'
 * ================================================================================================================ */
(() => {
  'use strict';
  if (typeof window !== 'undefined' && window.AfslattarVordur) return;
  const VERSION = '20261209c';
  const GEYMT_MS = 60000;
  const THAK_MS = 4000;     // lestur sem hangir lengur telst „ekki sannreynt" — takkinn sem bíður má aldrei standa dauður
  const BRAST_MS = 5000;    // brostinn lestur er ekki endursóttur við hvern áslátt

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // sama talnalestur og 273/274/291: 16.670 = 16670 (þúsundapunktur), 1,5 = 1.5
  function num(v) { const s = String(v == null ? '' : v).replace(/\s/g, '').replace(/\.(?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; }
  const pctTxt = (p) => String(Math.round(p * 100) / 100).replace('.', ',') + ' %';

  // ── kerfi → lykill sérflokksins í tier.extra ────────────────────────────────
  const HEITI = { brunakerfi: 'brunakerfisþjónustu', sprinkler: 'úðakerfisþjónustu', stigleidsla: 'stigleiðsluþjónustu', neydarlysing: 'neyðarlýsingarþjónustu', slokkvikerfi: 'slökkvikerfisþjónustu' };
  function lykillAf(kerfi) {
    const k = String(kerfi || '').toLowerCase();
    if (/brunak|brunavi/.test(k)) return 'brunakerfi';
    if (/sprink|udak|úðak|vatnsud|vatnsúð/.test(k)) return 'sprinkler';
    if (/stigl/.test(k)) return 'stigleidsla';
    if (/slokkvik|slökkvik|hafak|havak|háfak/.test(k)) return 'slokkvikerfi';
    return k;
  }

  // Línur sem bera aldrei hópafslátt kerfisins: fastir þjónustuliðir, akstur og vinna.
  const RE_UNDAN = /(akstur|uppsetning|rafvirkjavinn|tímavinn|timavinn|dagvinn|yfirvinn|skýrslugerð|skyrslugerd|vottun|\bvinna\b|útkall|utkall)/i;
  function erUndan(nafn, teg, E) {
    if (teg === 'vinna') return true;
    try {
      if (E && E.classifyItem) {
        const c = E.classifyItem({ nafn: nafn, type: 'service' }, {});
        if (c === 'fast_service' || c === 'akstur_vinna' || c === 'vinna') return true;
      }
    } catch (_) {}
    return RE_UNDAN.test(String(nafn || ''));
  }

  // ── hreina fallið ───────────────────────────────────────────────────────────
  function meta(inn) {
    inn = inn || {};
    const kerfi = lykillAf(inn.kerfi);
    const heiti = HEITI[kerfi] || 'þessari þjónustu';
    const ut = { stada: 'enginn', kerfi: kerfi, hopur: '', pct: 0, vantar: [], laegri: [], undan: [], taldar: 0, medAfsl: 0, tvofalt: false, lina: '', nanar: '' };
    if (!inn.viss) {
      ut.stada = 'ovist';
      ut.lina = 'Afsláttarhópur félagsins var ekki sannreyndur — náði ekki að lesa hann úr grunninum.';
      ut.nanar = 'Athugaðu afsláttinn á línunum sjálf(ur) áður en reikningur verður til.';
      return ut;
    }
    const tier = inn.tier;
    if (!tier || tier.virkt === false) return ut;
    ut.hopur = String(tier.tier_name || ('hópur ' + tier.id));
    const ex = (tier.extra && typeof tier.extra === 'object') ? tier.extra[kerfi] : null;
    const pct = ex ? num(ex.pct) : null;
    const fast = ex ? num(ex.verd) : null;
    const linur = Array.isArray(inn.linur) ? inn.linur : [];
    // 16.12.2026: línusérverð úr Sérverð-flipa rekstrarfélagsins (tier.extra._serverd, 578) gengur framar sérflokknum.
    // Aðeins brunakerfi á skoðunarlínur verðlistans (lykill b:<heiti>); sé ekkert sérverð skráð er hegðunin óbreytt.
    const E0 = inn.E;
    const lo = (l) => (kerfi === 'brunakerfi' && E0 && E0.lineOverride) ? E0.lineOverride(tier, { nafn: l.name, kerfi: 'brunakerfi' }) : null;
    ut.linuPct = {}; ut.linuVerd = {}; ut.verdAnnad = []; ut.serverd = 0;
    linur.forEach((l, i) => {
      if (!l) return;
      const verd = num(l.price), magn = num(l.qty);
      if (!(verd > 0) || !(magn > 0)) return;                       // lína án verðs eða magns fer ekki á reikning
      const teg = inn.teg ? inn.teg(l) : l.teg;
      if (teg === 'vara' || teg === 'efni') return;                  // vörur og varahlutir eru utan varðarins
      if (erUndan(l.name, teg, inn.E)) { ut.undan.push(i); return; }
      const o = lo(l);
      if (o) ut.serverd++;
      ut.taldar++;
      const a = num(l.afsl) || 0;
      if (a > 0) ut.medAfsl++;
      if (o && o.verd !== null) {                                    // sérverð sem fast verð á línu: verðið sjálft er mælt
        ut.linuVerd[i] = o.verd;
        if (Math.abs(verd - o.verd) > 0.5) ut.verdAnnad.push(i);
        return;
      }
      const vaentPct = (o && o.pct !== null) ? o.pct : pct;
      if (vaentPct > 0) {
        ut.linuPct[i] = vaentPct;
        if (!(a > 0)) ut.vantar.push(i);
        else if (a < vaentPct - 0.001) ut.laegri.push(i);
      }
    });
    const co = num(inn.coPct) || 0;
    if (!(pct > 0) && !ut.serverd) {
      ut.stada = fast != null && fast > 0 ? 'fast-verd' : 'an-kerfis';
      ut.lina = ut.stada === 'fast-verd'
        ? 'Félagið er í afsláttarhópnum „' + ut.hopur + '“, sem ber fast verð á ' + heiti + ' — það er ekki sett sjálfkrafa hér.'
        : 'Félagið er í afsláttarhópnum „' + ut.hopur + '“. Hópurinn ber engan afslátt á ' + heiti + '.';
      return ut;
    }
    ut.pct = pct > 0 ? pct : 0;
    ut.tvofalt = co > 0;
    const tvo = ut.tvofalt ? ' Félagið ber líka almennan afslátt ' + pctTxt(co) + ' sem leggst á heildina.' : '';
    const sv = ut.serverd ? ' ' + (ut.serverd === 1 ? '1 lína ber' : ut.serverd + ' línur bera') + ' sérverð úr Sérverð-flipa félagsins.' : '';
    const pctTexti = pct > 0 ? pctTxt(pct) : '0 %';
    if (ut.vantar.length || ut.laegri.length || ut.verdAnnad.length) {
      ut.stada = 'vantar';
      const hl = [];
      if (ut.vantar.length) hl.push(ut.vantar.length === 1 ? '1 lína er án afsláttar' : ut.vantar.length + ' línur eru án afsláttar');
      if (ut.laegri.length) hl.push(ut.laegri.length === 1 ? '1 lína ber lægri afslátt' : ut.laegri.length + ' línur bera lægri afslátt');
      if (ut.verdAnnad.length) hl.push(ut.verdAnnad.length === 1 ? '1 lína ber annað verð en sérverðið' : ut.verdAnnad.length + ' línur bera annað verð en sérverðið');
      ut.lina = 'Afsláttarhópurinn „' + ut.hopur + '“ ber ' + pctTexti + ' á ' + heiti + ', en ' + hl.join(' og ') + '.';
      ut.nanar = ('Akstur og vinna bera ekki hópafslátt.' + sv + tvo).trim();
    } else {
      ut.stada = 'i-lagi';
      ut.lina = ut.taldar
        ? 'Afsláttarhópurinn „' + ut.hopur + '“: ' + pctTexti + ' er á öllum ' + ut.taldar + ' línum sem eiga að bera hann.'
        : 'Afsláttarhópurinn „' + ut.hopur + '“ ber ' + pctTexti + ' á ' + heiti + '. Engin lína enn sem á að bera hann.';
      ut.nanar = (sv + tvo).trim();
    }
    return ut;
  }

  // Fyllir AÐEINS auðan afsláttarreit á línunum sem meta() merkti „vantar". Skilar fjölda lína sem fengu afslátt.
  function fylla(linur, m) {
    if (!m || m.stada !== 'vantar' || !Array.isArray(linur)) return 0;
    const lp = m.linuPct || {}, lv = m.linuVerd || {};
    if (!(m.pct > 0) && !Object.keys(lp).length && !(m.verdAnnad || []).length) return 0;
    let n = 0;
    m.vantar.forEach((i) => {
      const l = linur[i]; if (!l) return;
      if ((num(l.afsl) || 0) > 0) return;                            // tala sem einhver sló inn stendur
      l.afsl = String(lp[i] != null ? lp[i] : m.pct); n++;
    });
    // 16.12.2026: lína með sérverð sem FAST verð fær verðið úr Sérverð-flipanum þegar notandinn smellir á takkann
    (m.verdAnnad || []).forEach((i) => {
      const l = linur[i]; if (!l || lv[i] == null) return;
      l.price = String(lv[i]); l.afsl = ''; n++;
    });
    return n;
  }

  // ── lestur úr grunni (60 s minni, ein sókn í einu á hvert félag) ─────────────
  const SB = () => (typeof window !== 'undefined' && window.DB && window.DB.sb) || null;
  const _geymt = new Map();   // fid → { t, v }
  const _iGangi = new Map();  // fid → Promise
  function ferskt(fid) { const g = _geymt.get(String(fid)); return g && (Date.now() - g.t) < GEYMT_MS ? g.v : null; }
  const _brast = new Map();   // fid → tími síðasta brostna lesturs
  // 16.12.2026 (Agnar: „samt appelsínugulur á alla reitina, úr Center Hotels"): EINN lestur fór yfir þakið (4000 ms, fyrirtæki 196, 15:26)
  // og varðan merkti ALLA afsláttarreiti appelsínugula þótt hópurinn hefði sést fimm mínútum fyrr. Nú er síðasti GÓÐI lesturinn
  // geymdur (minni + sessionStorage, skyndiminni sem þjónninn endurhleður) og notaður í allt að 12 klst. þegar nýr lestur brestur.
  const GAMALT_MS = 12 * 3600 * 1000;
  const _sidastGott = new Map();   // fid → { t, v }
  function geymaGott(fid, v) {
    const g = { t: Date.now(), v: v };
    _sidastGott.set(String(fid), g);
    try { sessionStorage.setItem('av554:' + fid, JSON.stringify(g)); } catch (_) {}
  }
  function gamalt(fid) {
    let g = _sidastGott.get(String(fid)) || null;
    if (!g) { try { g = JSON.parse(sessionStorage.getItem('av554:' + fid) || 'null'); } catch (_) { g = null; } }
    return g && g.v && g.v.viss && (Date.now() - g.t) < GAMALT_MS ? g : null;
  }
  async function lesa(fid) {
    let v = { viss: false, tier: null, coPct: 0 };
    try {
      const sb = SB();
      if (sb && fid != null && fid !== '') {
        const cr = await sb.from('fyrirtaeki').select('id,afslattur_pct,discount_tier_id').eq('id', fid).maybeSingle();
        if (cr && !cr.error && cr.data) {
          const coPct = Math.max(0, Math.min(100, +(cr.data.afslattur_pct) || 0));
          if (cr.data.discount_tier_id == null) v = { viss: true, tier: null, coPct: coPct };
          else {
            const tr = await sb.from('discount_tiers').select('*').eq('id', cr.data.discount_tier_id).maybeSingle();
            if (tr && !tr.error && tr.data) v = { viss: true, tier: tr.data.virkt === false ? null : tr.data, coPct: coPct };
          }
        }
      }
    } catch (e) { try { console.warn('[554] afsláttarhópur', e); } catch (_) {} }
    if (v.viss) { _geymt.set(String(fid), { t: Date.now(), v: v }); geymaGott(fid, v); }   // svar sem berst eftir þakið nýtist næsta kalli
    return v;
  }
  async function saekja(fid, opts) {
    const k = String(fid);
    if (!(opts && opts.nytt)) { const g = ferskt(k); if (g) return g; }
    if (_iGangi.has(k)) return _iGangi.get(k);
    const OVIST = { viss: false, tier: null, coPct: 0 };
    if (!(opts && (opts.nytt || opts.reynaAftur))) { const bt = _brast.get(k); if (bt && (Date.now() - bt) < BRAST_MS) return OVIST; }
    // Kapphlaup við þak: _iGangi geymir KAPPHLAUPIÐ, ekki lesturinn — annars biði hver sem kemur á eftir á hangandi lestri.
    const p = (async () => {
      let timi = null;
      const thak = new Promise((res) => { timi = setTimeout(() => res(null), THAK_MS); });
      let v = null;
      try { v = await Promise.race([lesa(fid), thak]); } catch (_) { v = null; }
      if (timi) clearTimeout(timi);
      _iGangi.delete(k);
      if (v && v.viss) { _brast.delete(k); return v; }
      _brast.set(k, Date.now());
      try { if (window.logProblem) window.logProblem('afslattarvordur-lestur-brast', 'fyrirtaeki ' + fid + ': afsláttarhópur náðist ekki' + (v ? '' : ' (yfir ' + THAK_MS + ' ms)')); } catch (_) {}
      const g = gamalt(k);   // síðasti góði lestur dugar frekar en „óvíst" á hvern reit
      if (g) return Object.assign({}, g.v, { gamalt: true });
      return OVIST;
    })();
    _iGangi.set(k, p);
    return p;
  }
  const velin = () => (typeof window !== 'undefined' && window.DiscountEngine) || null;
  async function athuga(fid, kerfi, linur, opts) {
    const s = await saekja(fid, opts);
    return meta({ viss: s.viss, tier: s.tier, coPct: s.coPct, kerfi: kerfi, linur: linur, teg: opts && opts.teg, E: velin() });
  }
  // Atriði í sameiginlega viðvörunargluggann (547). Tómt fylki = ekkert að.
  async function vidvorun(fid, kerfi, linur, opts) {
    // Rétt áður en reikningur verður til er lesturinn reyndur aftur þótt hann hafi brostið rétt áðan.
    const m = await athuga(fid, kerfi, linur, Object.assign({}, opts || {}, { reynaAftur: true }));
    if (m.stada !== 'vantar' && m.stada !== 'ovist') return [];
    if (m.stada === 'ovist') return [{ t: m.lina, nanar: m.nanar }];   // 16.12.2026: ekkert er VITAÐ rangt — engir reitir merktir appelsínugulir
    // Takkinn í verðspjaldinu fyllir aðeins AUÐA reiti — hann er ekki til þar sem allar línurnar bera þegar (lægri) afslátt.
    const leid = (opts && opts.anTakka) || !m.vantar.length
      ? (m.vantar.length ? 'Settu afsláttinn á línurnar eða haltu áfram án hans. ' : 'Hækkaðu afsláttinn á línunum eða haltu áfram óbreytt. ')
      : 'Settu afsláttinn á línurnar (takkinn í verðspjaldinu) eða haltu áfram án hans. ';
    // Aðeins línurnar sem vantar afslátt eru merktar: opts.el fær númer þeirra (í röð línanna sem voru sendar inn).
    const numer = m.vantar.concat(m.laegri).concat(m.verdAnnad || []);
    return [{ t: m.lina, nanar: (leid + m.nanar).trim(), el: opts && opts.el ? (typeof opts.el === 'function' ? () => opts.el(numer) : opts.el) : undefined, linur: numer }];
  }

  // ── línan í verðspjaldinu ───────────────────────────────────────────────────
  function css() {
    if (document.getElementById('_av554-css')) return;
    const s = document.createElement('style'); s.id = '_av554-css';
    s.textContent = [
      '.av554{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-height:44px;box-sizing:border-box;margin:0 0 10px;padding:8px 12px;border-radius:6px;border:1px solid #d5dae2;border-left:4px solid #8b93a1;background:#f4f6f9;color:#1f2530;font:600 13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}',
      '.av554:empty{display:none}',
      '.av554 small{display:block;font:400 12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:#3a4250;margin-top:2px}',
      '.av554 span{flex:1 1 220px;min-width:0}',
      '.av554[data-av="vantar"],.av554[data-av="ovist"]{background:#fff7ea;border-color:#f0cf96;border-left-color:#d9822b;color:#4a2f00}',
      '.av554[data-av="vantar"] small,.av554[data-av="ovist"] small{color:#6a4a12}',
      '.av554[data-av="i-lagi"]{background:#edf7f0;border-color:#b9dcc5;border-left-color:#1f8a4c;color:#123d22}',
      '.av554 button{flex:none;min-height:44px;padding:0 14px;border-radius:5px;cursor:pointer;font:700 13px system-ui,-apple-system,"Segoe UI",sans-serif;background:linear-gradient(180deg,#3d4048,#1c1e23);border:1px solid #000;color:#f4f6f8;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}',
      '@media (max-width:520px){.av554 button{flex:1 1 100%}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }
  function teikna(node, m) {
    node.dataset.av = m.stada;
    if (m.stada === 'enginn') { node.innerHTML = ''; return; }
    node.innerHTML = '<span>' + esc(m.lina) + (m.nanar ? '<small>' + esc(m.nanar) + '</small>' : '') + '</span>' +
      (m.stada === 'vantar' && (m.vantar.length || (m.verdAnnad || []).length)
        ? '<button type="button" data-av-fylla>' + ((m.verdAnnad || []).length
          ? 'Setja sérverð á ' + (m.vantar.length + m.verdAnnad.length) + (m.vantar.length + m.verdAnnad.length === 1 ? ' línu' : ' línur')
          : 'Setja ' + esc(pctTxt(m.pct)) + ' á ' + (m.vantar.length === 1 ? 'línuna' : m.vantar.length + ' línur')) + '</button>' : '');
  }
  // cfg: { fid, kerfi, linur: () => fylki (línurnar sjálfar, ekki afrit), teg?: (l) => tegund, eftirFyllingu?: (n) => … }
  function festa(node, cfg) {
    if (!node || !cfg || cfg.fid == null) return;
    css();
    node.classList.add('av554');
    node.__av = cfg;
    if (!node.__avHlustar) {
      node.__avHlustar = true;
      node.addEventListener('click', async (e) => {
        const b = e.target && e.target.closest && e.target.closest('[data-av-fylla]');
        if (!b) return;
        const c = node.__av; if (!c) return;
        const linur = c.linur();
        const m = await athuga(c.fid, c.kerfi, linur, { teg: c.teg });
        const n = fylla(linur, m);
        if (n && c.eftirFyllingu) { try { c.eftirFyllingu(n, m); } catch (err) { console.warn('[554] eftirFyllingu', err); } }
        else festa(node, c);
      });
    }
    const g = ferskt(cfg.fid);
    if (g) { teikna(node, meta({ viss: g.viss, tier: g.tier, coPct: g.coPct, kerfi: cfg.kerfi, linur: cfg.linur(), teg: cfg.teg, E: velin() })); return; }
    if (!node.innerHTML) { node.dataset.av = 'saeki'; node.innerHTML = '<span>Sæki afsláttarhóp félagsins…</span>'; }
    athuga(cfg.fid, cfg.kerfi, cfg.linur(), { teg: cfg.teg }).then((m) => { if (node.isConnected && node.__av === cfg) teikna(node, m); });
  }

  const api = { meta: meta, fylla: fylla, saekja: saekja, athuga: athuga, vidvorun: vidvorun, festa: festa, lykillAf: lykillAf, version: VERSION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') { window.AfslattarVordur = api; try { console.log('[patch-554] Afsláttarvörður installed'); } catch (_) {} }
})();
/* === END 554 === */
