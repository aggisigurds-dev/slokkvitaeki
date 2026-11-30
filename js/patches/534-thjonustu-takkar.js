/* === 534 — ÞJÓNUSTU-TAKKAR Á FYRIRTÆKJAPRÓFÍLNUM — 26.11.2026 =====================================================
 *
 * Agnar 26.11.2026: „vil bara helvítis takka bæta í þjónustu í brunakerfinu og slökkvikerfinu." Hann stóð á prófíl
 * Völuteigs 29 og fann enga leið til að setja eignina SJÁLFUR í Slökkvitækjaþjónustu eða Brunakerfisþjónustu — „+ Bæta
 * við þjónustu" opnaði bara kerfaskráninguna (450), sem er annað (hvaða kerfi eru til staðar), ekki þjónustuaðild.
 *
 * Þessi patch bætir EINNI rönd efst á prófílinn (beint undir hausnum) með tveimur hnöppum:
 *   ＋ Slökkvitækjaþjónusta   ·   ＋ Brunakerfisþjónusta
 * Smellur skráir/fjarlægir eignina úr þjónustunni — NÁKVÆMLEGA sama vistun og 157 `toggleService`:
 *   ars → AppSettings.arsskodun_customers  (equipment-hluturinn er það sem _hasArs les)
 *   bk  → AppSettings.brunakerfi_customers
 * Er eignin þegar í þjónustu sýnir hnappurinn „✓ … í þjónustu" og smellur fjarlægir hana (með staðfestingu).
 *
 * Sjálfstætt: engin breyting á 500. Röndin er beint barn #companies-main án `data-p2t`, svo hún sést á ÖLLUM flipum
 * (merkja() í 500 lætur óþekkt spjöld í friði). inline order:1 → undir haus, ofan við flipaefnið.
 * ================================================================================================================ */
(() => {
  if (window.__thjonustuTakkar534) return;
  window.__thjonustuTakkar534 = true;

  const ID = '_svc534';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const AS = () => window.AppSettings;

  const opidFid = () => {
    const n = parseInt(window._currentCompanyId != null ? window._currentCompanyId : (window.Companies && Companies.currentId), 10);
    return isFinite(n) && n > 0 ? n : null;
  };
  const company = (fid) => ((window.Companies && Companies.list) || []).find((c) => +c.id === +fid) || null;

  /* ── AÐILD (sama rök og 157 _hasArs / _hasBru) ──────────────────────────────────────────────────────────── */
  function inBk(fid) {
    const m = (AS() && AS().path && AS().path('brunakerfi_customers')) || {};
    return !!m[String(fid)];
  }
  function inArs(fid) {
    const c = company(fid);
    if (c && c.er_i_thjonustu === true) return true;
    const m = (AS() && AS().path && AS().path('arsskodun_customers')) || {};
    const a = m[String(fid)];
    if (!a) return false;
    if (a.removed_from_service_at || a.subscribed === false) return false;
    return a.subscribed === true || (!!a.equipment && typeof a.equipment === 'object');
  }

  /* ── VATNSÚÐAKERFI (28.11.2026, Agnar: „hafa í samræmi … í þjónustu") ─────────────────────────────────────────
   * Heimildin er stadur_kerfi (449a/450: til_stadar='ja' + þjónustuaðili 'okkar'), ekki AppSettings — sama röð og
   * „+ Skrá í þjónustu hjá okkur" í Kerfi og þjónusta skrifar. Lesið um Flokkun.stadur (skyndiminni 60 s), skrifað um
   * Flokkun.vistaKerfi. Breyting tilkynnt með 'ud539:uppfaert' svo prófíllinn (500) og vinnuformið (539) endurteiknist. */
  /* 30.11.2026 (Agnar: „skrá Center Hotels í stigleiðsluþjónustu … geturðu sett slíkt upp"): sama leið alhæfð — hvert kerfi
   * sem á ekki eigið blobb (vatnsúðakerfi, stigleiðsla, næstu tegundir) er EIN lína hér. Kóðinn er `kerfi.kodi`. */
  const KT = {
    ud: { kerfi: 'vatnsudakerfi', a: '✓ Í vatnsúðakerfisþjónustu', af: '＋ Vatnsúðakerfisþjónusta', merki: 'vatnsúðakerfisþjónustu' },
    st: { kerfi: 'stigleidsla', a: '✓ Í stigleiðsluþjónustu', af: '＋ Stigleiðsluþjónusta', merki: 'stigleiðsluþjónustu' },
  };
  const UD = KT.ud.kerfi;
  const _kt = new Map();   // 'svc:fid' → { okkar, t, bid }
  function ktStada(svc, fid) {
    const lyk = svc + ':' + fid, x = _kt.get(lyk);
    if (x && (x.bid || Date.now() - x.t < 60000)) return x;
    const bid = { okkar: !!(x && x.okkar), t: x ? x.t : 0, bid: true };
    _kt.set(lyk, bid);
    const F = window.Flokkun;
    if (!F || !F.stadur) { bid.bid = false; return bid; }
    F.stadur(fid).then((g) => {
      // ein sókn svarar öllum kerfunum — fyllum þau öll svo næsti takki spyrji ekki aftur
      Object.keys(KT).forEach((k) => {
        const r = ((g && g.kerfi) || []).find((q) => q.kerfi === KT[k].kerfi);
        _kt.set(k + ':' + fid, { okkar: !!(r && r.til_stadar === 'ja' && F.erOkkar(r.thjonustuadili)), t: Date.now() });
      });
      const bar = document.getElementById(ID); if (bar && +bar.dataset.fid === fid) fylla(bar, fid);
    }).catch(() => { _kt.set(lyk, { okkar: !!(x && x.okkar), t: Date.now() }); });
    return bid;
  }
  const udStada = (fid) => ktStada('ud', fid);
  document.addEventListener('ud539:uppfaert', (e) => { const fid = e && e.detail && +e.detail.fid; if (fid) Object.keys(KT).forEach((k) => _kt.delete(k + ':' + fid)); const bar = document.getElementById(ID); if (bar && bar.dataset.fid) fylla(bar, +bar.dataset.fid); });

  /* ── VISTUN — nákvæmlega eins og 158 toggleService ──────────────────────────────────────────────────────────
   * ars: AppSettings.arsskodun_customers (equipment-blobbið) OG per-röð skrif á fyrirtaeki.er_i_thjonustu — það er
   *      HIÐ raunverulega þjónustuflokks-merki (153:595), ónæmt fyrir stale settings-blobbi annarrar vélar.
   * bk:  AppSettings.brunakerfi_customers. null fjarlægir (deepMerge fjarlægir ekki lykil).
   * Þröngur patch: AÐEINS þetta félag fer í vistun. */
  async function toggle(fid, svc, add) {
    if (KT[svc]) {
      const F = window.Flokkun, kodi = KT[svc].kerfi;
      if (!F || !F.vistaKerfi) { alert('Kerfaskráin (449a) er ekki tilbúin — endurhlaðið síðuna'); return false; }
      try {
        const rod = await F.vistaKerfi(fid, kodi, add ? { til_stadar: 'ja', thjonustuadili: 'okkar' } : { thjonustuadili: null });
        _kt.set(svc + ':' + fid, { okkar: !!(rod && rod.til_stadar === 'ja' && F.erOkkar(rod.thjonustuadili)), t: Date.now() });
        // R7 (docs/GAGNALIKAN.md): þjónustuaðild skrifast LÍKA í `thjonusta` um thjonusta_setja (röð + atburður). Kerfaskráin er það
        // sem þessi rönd og 450 lesa; bregðist þetta kall stendur hún rétt, en misræmið er skráð svo það sjáist (ekki þagað).
        try {
          const sb = window.DB && window.DB.sb;
          const r = sb ? await sb.rpc('thjonusta_setja', { p_fid: +fid, p_kerfi: kodi, p_i_thjonustu: !!add, p_af: 'thjonustu-takkar (534)' }) : { error: { message: 'DB.sb vantar' } };
          if (r && r.error) throw r.error;
        } catch (e2) { try { if (window.logProblem) window.logProblem('thjonusta_setja_brast', kodi + ' fid ' + fid + ': ' + String((e2 && e2.message) || e2).slice(0, 120), { severity: 'warn' }); } catch (_) {} }
        try { document.dispatchEvent(new CustomEvent('ud539:uppfaert', { detail: { fid } })); } catch (_) {}
        return true;
      } catch (e) { console.warn('[534] ' + kodi, e); return false; }
    }
    if (!AS() || !AS().save) { alert('AppSettings ekki tilbúið'); return false; }
    const KEY = svc === 'ars' ? 'arsskodun_customers' : 'brunakerfi_customers';
    const map = Object.assign({}, (AS().path && AS().path(KEY)) || {});
    const cur = map[String(fid)] || {};
    if (add) {
      if (svc === 'ars') {
        map[String(fid)] = Object.assign({}, cur, {
          equipment: cur.equipment || {},
          inspect_month: cur.inspect_month || 0,
          last_year_inspected: cur.last_year_inspected || 0,
        });
      } else {
        map[String(fid)] = Object.assign({}, cur, {
          co_id: +fid,
          inspect_month: cur.inspect_month || 0,
          unit_count: cur.unit_count || 0,
        });
      }
    } else {
      map[String(fid)] = null;   // null = „ekki í þjónustu" (_hasArs krefst .equipment, _hasBru er !!gildi)
    }
    let ok;
    try { ok = (await AS().save({ [KEY]: map })) !== false; }
    catch (_) { ok = false; }
    if (!ok) return false;
    // Slökkvitækjaþjónusta lifir LÍKA á fyrirtaeki.er_i_thjonustu (158:470) — per-röð skrif sem stale blob annarrar
    // vélar getur ekki yfirskrifað. Án þessa stæði eignin áfram „í þjónustu" (flaggið satt) þótt blobbið væri hreinsað.
    if (svc === 'ars') {
      try {
        const sb = window.DB && window.DB.sb;
        if (sb) {
          const r = await sb.from('fyrirtaeki').update({ er_i_thjonustu: add }).eq('id', fid);
          if (r && r.error) throw r.error;
          const c = company(fid); if (c) c.er_i_thjonustu = add;   // speglað í minni → 157/153 listar sýna strax
          try { await sb.from('override_log').insert({ co_id: +fid, co_nafn: (company(fid) || {}).nafn || null, field: 'er_i_thjonustu', old_value: String(!add), new_value: String(add), page: 'thjonustu-takkar' }); } catch (_) {}
        }
      } catch (e) { console.warn('[534] er_i_thjonustu', e); return false; }
    }
    return true;
  }

  /* ── CSS ────────────────────────────────────────────────────────────────────────────────────────────────── */
  function injectCss() {
    if (document.getElementById(ID + '-css')) return;
    const st = document.createElement('style'); st.id = ID + '-css';
    st.textContent = [
      '#' + ID + '{order:1;display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:10px 0;padding:9px 13px;' +
        'background:linear-gradient(180deg,#f4f6f9,#e5e9ef);border-radius:11px;box-shadow:inset 0 1px 0 rgba(255,255,255,.8),inset 0 0 0 1px rgba(20,24,34,.12);font-family:' + SANS + '}',
      '#' + ID + ' .svc-lbl{font:600 11px ' + MONO + ';letter-spacing:.15em;text-transform:uppercase;color:#5a6472;margin-right:2px}',
      '#' + ID + ' .svc-b{cursor:pointer;border-radius:9px;padding:9px 15px;font:700 13.5px ' + SANS + ';border:1.5px solid;display:inline-flex;align-items:center;gap:7px;transition:filter .12s}',
      '#' + ID + ' .svc-b:hover{filter:brightness(1.05)}',
      '#' + ID + ' .svc-b:disabled{opacity:.6;cursor:default}',
      '#' + ID + ' .svc-b.off[data-svc="ars"]{background:#fff;color:#15733a;border-color:#bcd9c6}',
      '#' + ID + ' .svc-b.off[data-svc="bk"]{background:#fff;color:#9a1c1c;border-color:#e6c2c2}',
      '#' + ID + ' .svc-b.on{color:#fff;border-color:transparent;box-shadow:0 2px 5px rgba(10,14,22,.18)}',
      // 28.11.2026 (Agnar: „laga litinn í Slökkvitækjaþjónusta í svona dýpri dark metal lit"): flati græni liturinn varð dökkur
      // grænn málmur — SAMI 145° halli og Sækja/Búnaðargreining annars staðar í appinu (SAEKJA). Brunakerfið fær dökkrauðan málm
      // (BSTAL) svo parið haldist samstætt. Staðan stendur áfram í orðunum („✓ Í … þjónustu"), liturinn er aldrei eini burðarmaðurinn.
      '#' + ID + ' .svc-b.on[data-svc="ars"]{background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);border-color:rgba(52,168,98,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(22,140,72,.65),0 2px 5px rgba(0,0,0,.3);text-shadow:0 1px 1px rgba(0,0,0,.55)}',
      '#' + ID + ' .svc-b.on[data-svc="bk"]{background:linear-gradient(145deg,#0d0102 0%,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102 100%);border-color:rgba(190,32,28,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 0 14px -5px rgba(160,16,16,.55),0 2px 5px rgba(0,0,0,.3);text-shadow:0 1px 1px rgba(0,0,0,.55)}',
      // 28.11.2026 (Agnar: „gera vatnsúðakerfið, td ljósblátt"): þriðji takkinn, ljósblár málmur — sami halli og hinir tveir
      '#' + ID + ' .svc-b.off[data-svc="ud"]{background:#fff;color:#135a8a;border-color:#b9d9ee}',
      // 30.11.2026: fjórði takkinn, stigleiðsla — dökkur látúnsmálmur (tengi stigleiðslu), sami halli og hinir þrír
      '#' + ID + ' .svc-b.off[data-svc="st"]{background:#fff;color:#7a4a0c;border-color:#e3cda3}',
      '#' + ID + ' .svc-b.on[data-svc="st"]{background:linear-gradient(145deg,#120a01 0%,#3d2606 20%,#7a4d0e 43%,#a86a17 53%,#452b07 74%,#140b01 100%);border-color:rgba(214,150,52,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px rgba(168,106,23,.25)}',
      '#' + ID + ' .svc-b.on[data-svc="ud"]{background:linear-gradient(145deg,#04101c 0%,#0b3350 20%,#176a9e 43%,#2d8ac6 53%,#0b3350 74%,#04101c 100%);border-color:rgba(80,170,230,.55);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 14px -5px rgba(45,138,198,.65),0 2px 5px rgba(0,0,0,.3);text-shadow:0 1px 1px rgba(0,0,0,.55)}',
      // Búnaðargreining flutt hingað af myndinni (Agnar, skjáskot með ör) — hlutlaus dökkur málmur: þetta er AÐGERÐ, ekki þjónustustaða.
      '#' + ID + ' .svc-b.bgr{background:linear-gradient(180deg,#3d4048,#1c1e23);color:#eef1f4;border-color:#000;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 2px 6px rgba(0,0,0,.35)}',
      // Greining fasteignar (29.11.2026) — ljós, útlínaður aðgerðahnappur með stækkunargleri; aðgreindur frá dökku Búnaðargreiningunni.
      '#' + ID + ' .svc-b.gr{background:#fff;color:#2b4a6b;border-color:#c0d2e4;box-shadow:inset 0 1px 0 rgba(255,255,255,.85),0 1px 3px rgba(10,14,22,.12)}',
      '#' + ID + ' .svc-b.gr:hover{border-color:#2b4a6b;filter:none}',
      '#' + ID + ' .svc-b.gr svg{opacity:.85;flex:none}',
      '@media (max-width:560px){#' + ID + ' .svc-b{flex:1 1 100%;justify-content:center;padding:12px 15px}}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── TEIKNING ───────────────────────────────────────────────────────────────────────────────────────────── */
  function btnHtml(fid) {
    const a = inArs(fid), b = inBk(fid), u = udStada(fid).okkar, st = ktStada('st', fid).okkar;
    return '<span class="svc-lbl">Þjónusta</span>' +
      '<button type="button" class="svc-b ' + (a ? 'on' : 'off') + '" data-svc="ars" data-add="' + (a ? '0' : '1') + '">' +
        (a ? '✓ Í slökkvitækjaþjónustu' : '＋ Slökkvitækjaþjónusta') + '</button>' +
      '<button type="button" class="svc-b ' + (b ? 'on' : 'off') + '" data-svc="bk" data-add="' + (b ? '0' : '1') + '">' +
        (b ? '✓ Í brunakerfisþjónustu' : '＋ Brunakerfisþjónusta') + '</button>' +
      '<button type="button" class="svc-b ' + (u ? 'on' : 'off') + '" data-svc="ud" data-add="' + (u ? '0' : '1') + '">' +
        (u ? '✓ Í vatnsúðakerfisþjónustu' : '＋ Vatnsúðakerfisþjónusta') + '</button>' +
      '<button type="button" class="svc-b ' + (st ? 'on' : 'off') + '" data-svc="st" data-add="' + (st ? '0' : '1') + '">' +
        (st ? KT.st.a : KT.st.af) + '</button>' +
      // data-p2="bgr": 500 hlustar á smelli á #companies-main og opnar greininguna (umbod → #bgr-takki) — engin ný rök hér.
      '<button type="button" class="svc-b bgr" data-p2="bgr">Búnaðargreining</button>' +
      // 29.11.2026 (Agnar: „Greining flipann aðgengilegan á profile … sýnilegur hnappur í rönd"): Greining fasteignar hér í
      // röndinni, sýnileg á hverjum prófíl. Smellurinn fer um sömu delegeruðu hlustun og banner-hnappurinn (452: _greining-takki,
      // data-co) — engin ný skrifleið, GreiningFaera.opnaProfil fyllir aðeins tóma reiti. Falin á sýndarfyrirtækinu (fid ≤ 0).
      (+fid > 0 ? '<button type="button" class="svc-b gr _greining-takki" data-co="' + (+fid) + '" title="Greining fasteignar — sækir skráningartöflu, byggingarlýsingu, Staðfangaskrá og OpenStreetMap og fyllir tóma reiti á prófílnum">' +
        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.6 15.6 5 5"/></svg>Greining fasteignar</button>' : '');
  }
  function fylla(bar, fid) {
    const h = btnHtml(fid);
    if (bar._svc !== h) { bar._svc = h; bar.innerHTML = h; }
    bar.dataset.fid = String(fid);
  }

  function tengja(bar) {
    bar.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-svc]');
      if (!b || !bar.contains(b) || b.disabled) return;
      const fid = opidFid(); if (!fid) return;
      const svc = b.dataset.svc, add = b.dataset.add === '1';
      const label = svc === 'ars' ? 'slökkvitækjaþjónustu' : svc === 'bk' ? 'brunakerfisþjónustu' : (KT[svc] ? KT[svc].merki : 'þjónustu');
      const name = (company(fid) || {}).nafn || ('fyrirtæki ' + fid);
      if (!window.confirm((add ? 'Skrá „' + name + '" í ' : 'Fjarlægja „' + name + '" úr ') + label + '?' +
        (add ? '' : '\n\n(Gögn um búnað haldast — bara þjónustumerkið fer.)'))) return;
      const fyrriTexti = b.textContent;
      b.disabled = true; b.textContent = 'Vista…';
      const ok = await toggle(fid, svc, add);
      if (!ok) {
        b.disabled = false; b.textContent = fyrriTexti;
        alert('Vista mistókst — reyndu aftur.');
        return;
      }
      if (window.Toast && Toast.show) Toast.show((add ? '✓ Skráð í ' : 'Fjarlægt úr ') + label);
      fylla(bar, fid);   // les ferska aðild úr AppSettings → hnappur flettist
      // 30.11.2026 (Agnar, Hótel Laxnes): þjónustuhlutar 386 (🚨-vinnusíðan með „Ný skoðunarskýrsla") lásu aðildina aðeins við
      // opnun prófílsins — nýskráður staður fékk enga skýrslu fyrr en eftir endurhleðslu. Beint kall, engin bið eftir vakt.
      if (svc === 'bk') { try { const SK = window.SlokkvikerfiSkyrsla; if (SK && SK.endurlesa) SK.endurlesa(fid, true).catch((e) => console.warn('[534] endurlesa', e)); } catch (_) {} }
      // 30.11.2026: stigleiðsluflipinn (543) les aðildina úr v_thjonusta_stada — segja honum strax að lesa aftur
      if (svc === 'st') { try { document.dispatchEvent(new CustomEvent('st543:endurlesa', { detail: { fid } })); } catch (_) {} }
    });
  }

  /* ── FESTING Á PRÓFÍLINN (sama mynstur og 450) ──────────────────────────────────────────────────────────── */
  function festa() {
    const main = document.getElementById('companies-main');
    if (!main) return;
    const banner = main.querySelector(':scope > .co-banner');
    if (!banner) return;                       // ekki prófíll (listinn) — röndin á ekki heima þar
    const fid = opidFid();
    if (!fid) return;
    injectCss();
    let bar = document.getElementById(ID);
    if (!bar || bar.parentNode !== main) {
      if (bar) bar.remove();
      bar = document.createElement('div');
      bar.id = ID;
      tengja(bar);
    }
    // 500 raðar börnum #companies-main með `order` (haus=1, KPI=2 …) og regla þess ber hærri specificity en #id í
    // stílblaði — svo röðin verður að koma INLINE (vinnur alltaf). order:1 = með hausnum, strax ofan við KPI-spjöldin.
    if (bar.style.order !== '1') bar.style.order = '1';
    if (bar.parentNode !== main) main.appendChild(bar);
    fylla(bar, fid);
  }

  let _tilraunir = 0;
  function vakta() {
    const main = document.getElementById('companies-main');
    if (!main) { if (++_tilraunir < 60) setTimeout(vakta, 500); return; }
    const MO = window.__NativeMutationObserver || MutationObserver;
    new MO((ms) => {
      for (const m of ms) {
        const breytt = [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1 && n.id !== ID);
        if (breytt) { try { festa(); } catch (err) { console.warn('[534]', err); } return; }
      }
    }).observe(main, { childList: true });
    try { festa(); } catch (_) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta);
  else vakta();

  window.ThjonustuTakkar = { festa, version: '534' };
})();
/* === END ÞJÓNUSTU-TAKKAR === */
