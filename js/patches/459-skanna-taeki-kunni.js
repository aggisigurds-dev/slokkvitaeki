/* === 459 — SKANNAÐU TÆKI, FÁÐU VIÐSKIPTAVININN ===========================
 *
 * Agnar 12.10.2026, tvennt í sömu andrá:
 *   „ég get ekki neinstaðar leitað upp QR-tækjamerkingarnar eins og TMP-PZ22AK"
 *   „Ég held líka að þessi skannatakki hjá kennitölu sé bara að leita af
 *    vörunúmerum en ekki tækjum"
 *   „væri fínt að þegar við skönnum inn tæki sem hefur komið áður að
 *    viðskiptavinurinn komi upp og hvað tækið er"
 *
 * HVAÐ SKANNINN GERÐI ÁÐUR (js/pos.js, `scanQr`) — mælt þennan dag:
 *
 *     DB.sb.from('uttaeki').select('serial,type,size').eq('serial', code)
 *
 *   · Hann leitaði RÉTT að tækjum, ekki vörunúmerum — en AÐEINS í `uttaeki`
 *     og aðeins með NÁKVÆMU jafnt-og.
 *   · TMP-kóðar sem verða til á söluborðinu (142-sale-editor) lenda í
 *     `verklidur` og fá ENGA `uttaeki`-röð. MÆLT: 1.123 slíkir kóðar eru til,
 *     allir einkvæmir, og `eq` á `uttaeki` finnur ENGAN þeirra.
 *   · Fyndist kóðinn ekki bætti hann samt ÞEGJANDI við línu:
 *         { desc: 'Þjónusta', unit_price_ex_vat: 8900 }
 *     og fyndist hann, þá  { desc: 'Áfylling · <type> <size>', 8900 }.
 *     MÆLT: 8.900 er EKKI til sem verð í `vorur`. Raunverðin eru t.d.
 *     Léttvatn 6L hleðsla 6.782 · CO₂ 2 kg 3.400 · CO₂ 5 kg 6.900 ·
 *     Duft 12 kg 9.597. Skanninn bjó því til tölu og setti hana í körfuna.
 *
 * ÞESSI PATCH tekur yfir takkann `#pos-scan-top` og gerir skönnun að
 * UPPFLETTINGU, ekki sjálfvirkri verðlagningu:
 *
 *   1. Kóðinn er leitaður í BÁÐUM geymslum — `uttaeki` (skráð tæki) og
 *      `verklidur` + `verkbeidnir` (það sem kom inn á borðið). Nákvæm leit
 *      fyrst, svo hlutaleit, svo að miði sem les með aukastaf virki samt.
 *   2. Spjald opnast sem segir HVAÐ tækið er og HVER átti það síðast, með
 *      sögunni: verknúmer, innlagt, sótt, staða.
 *   3. (29.12.2026) „Opna verkið" sé það í gangi, annars „Skrá inn á verkstæði":
 *      Sala opnast með fyrirtækinu völdu og sömu þjónustu og síðast; verðið kemur ÚR VERÐSKRÁNNI. Finnist ekkert
 *      verð er línan ekki búin til; spjaldið segir það í stað þess að giska.
 *
 * Af hverju þetta er ekki breyting á `js/pos.js`: `scanQr` er lokuð fastafall
 * inni í IIFE-inu þar og verður ekki yfirskrifað. Takkinn er hins vegar
 * venjulegur hnappur — við klónum hann, sem hendir gamla hlustaranum, og
 * setjum okkar á. Gamla leiðin liggur óhreyfð eftir sem varaleið.
 */
(() => {
  if (window.__skannaTaekiKunni) return;
  window.__skannaTaekiKunni = true;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Dagsetningar eru DD/MM/YYYY í birtingu (docs/DAGSETNINGAR.md). Geymt snið
  // er aldrei snert — þetta er aðeins það sem stendur á skjánum.
  const dd = v => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
    return m ? m[3] + '.' + m[2] + '.' + m[1] : '';
  };
  const kr = n => (Math.round(Number(n) || 0)).toLocaleString('is-IS') + ' kr';

  const VERK_STADA = {
    received: 'Móttekið', in_progress: 'Í vinnslu', inprogress: 'Í vinnslu',
    ready: 'Tilbúið til afhendingar', collected: 'Sótt', eytt: 'Eytt'
  };

  const sb = () => (window.DB && DB.sb) || null;
  const toast = m => { try { if (window.Toast && Toast.show) Toast.show(m); } catch (_) {} };

  /* ── Uppfletting ─────────────────────────────────────────────────────────
   * Skilar { uttaeki: [...], verklidur: [...] } eða null ef SAMBANDIÐ brást.
   * null og tómt mega aldrei líta eins út: tómt svar er ekki staðreynd
   * (docs/MAELINGAR.md §4) — sóknarvilla sem birtist sem „fannst ekki" lætur
   * mann stofna tækið upp á nýtt þótt það sé til. */
  async function fletta(kodi) {
    const SB = sb();
    if (!SB) return null;
    const hreint = String(kodi || '').trim().replace(/[%,]/g, '');
    if (!hreint) return null;
    try {
      const [u, v] = await Promise.all([
        SB.from('uttaeki')
          .select('id,serial,type,size,status,last_insp,next_insp,location,notes,fyrirtaeki_id,customer_base_id')
          .or('serial.eq.' + hreint + ',serial.ilike.%' + hreint + '%')
          .order('id', { ascending: false }).limit(6),
        SB.from('verklidur')
          .select('id,serial,type,size,service,status,created_at,uttaeki_id,job_id,verkbeidnir(id,num,customer,phone,status,dropoff,pickup,notes)')
          .or('serial.eq.' + hreint + ',serial.ilike.%' + hreint + '%')
          .order('id', { ascending: false }).limit(6)
      ]);
      if (u.error || v.error) return null;
      return { uttaeki: u.data || [], verklidur: v.data || [] };
    } catch (_) { return null; }
  }

  /* ── Verð úr VERÐSKRÁNNI, aldrei úr lausu lofti ──────────────────────────
   * 129 á `normalizeTypeFamily` sem leysir „Léttvatn 6 L" í fjölskylduheiti —
   * sami lykill og Verð-tengingar (410) nota. Sé hann ekki hlaðinn leitum við
   * með tegund+stærð í nafni þjónustunnar. Finnist ekkert skilum við null og
   * segjum það; við búum ALDREI til tölu (gamla 8.900-hegðunin). */
  async function verdFyrir(tegund, staerd) {
    const SB = sb();
    if (!SB) return null;
    const t = String(tegund || '').trim();
    const s = String(staerd || '').trim();
    if (!t) return null;
    try {
      const r = await SB.from('vorur')
        .select('id,nafn,verd_an_vsk,vsk_prosenta,virkt,flokkur,krefst_verkbeidni')
        .eq('virkt', true).limit(1000);
      if (r.error) return null;
      const linur = (r.data || []).filter(x => /þjón/i.test(String(x.flokkur || '')));
      const norm = x => String(x || '').toLowerCase()
        .replace(/₂/g, '2').replace(/\s+/g, ' ').trim();
      const nt = norm(t), ns = norm(s);
      // Tegund OG stærð verða báðar að standa í heiti þjónustunnar. Án stærðar
      // myndi „CO2" grípa 2 kg, 5 kg, 9 kg og 10 kg jafn vel — og fyrsta svarið
      // ræður þá verðinu. Það er nákvæmlega sú tegund ágiskunar sem á ekki að
      // enda í körfu.
      // MÆLT 12.10.2026: „Léttvatn 6 L" fann EKKERT af því að verðskráin skrifar
      // „Léttvatnstækis 6L. hleðsla" — bilið milli tölu og einingar er ekki samræmt.
      // Berum stærðina því líka saman bilalausa.
      const nsTheytt = ns.replace(/\s+/g, '');
      const passar = linur.filter(x => {
        const n = norm(x.nafn);
        const nTheytt = n.replace(/\s+/g, '');
        return n.includes(nt) && (!ns || n.includes(ns) || nTheytt.includes(nsTheytt));
      });
      if (passar.length === 1) return passar[0];
      // Fleiri en ein lína passar — t.d. „CO₂ 5 kg. hleðsla" OG „CO₂ 5 kg. yfirferd".
      // Við giskum ekki, en við látum Agnar velja: `val` ber línurnar sjálfar með
      // verðunum, svo hann sér muninn og smellir. Það er eina leiðin sem hvorki
      // giskar né skilur hann eftir með ekkert.
      return { oviss: passar.map(x => x.nafn).slice(0, 6), val: passar.slice(0, 6) };
    } catch (_) { return null; }
  }

  /* ── Spjaldið ────────────────────────────────────────────────────────── */
  function loka() {
    const el = document.getElementById('_skt-ov');
    if (el) el.remove();
  }

  function opna(innihald) {
    loka();
    const ov = document.createElement('div');
    ov.id = '_skt-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(10,12,18,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML =
      '<div style="background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,.34);width:min(560px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="padding:13px 18px;background:#172435;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:10px">' +
          '<b style="font-size:15px">Skannað tæki</b>' +
          '<button type="button" id="_skt-x" style="background:transparent;border:1px solid rgba(255,255,255,.3);color:#fff;font-size:18px;width:44px;height:44px;border-radius:9px;cursor:pointer;line-height:1">✕</button>' +
        '</div>' +
        '<div id="_skt-body" style="padding:16px 18px;overflow:auto;flex:1;font-size:13px;color:#334155;line-height:1.55">' + innihald + '</div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', e => { if (e.target === ov) loka(); });
    const x = document.getElementById('_skt-x');
    if (x) x.addEventListener('click', loka);
  }

  function settBody(html) {
    const b = document.getElementById('_skt-body');
    if (b) b.innerHTML = html;
  }

  const takki = (id, texti, adal) =>
    '<button type="button" id="' + id + '" style="min-height:46px;padding:0 16px;border-radius:9px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;border:1px solid ' +
      (adal ? '#a43c08;background:#a43c08;color:#fff' : '#aab4c0;background:#fff;color:#1f2530') + '">' + texti + '</button>';

  // Borðs-kúnni á sér oft enga kennitölu (staðgreitt verk). Þá fyllum við
  // lausasölu-reitina — nafn og síma — í stað þess að þykjast hafa kt.
  function veljaLausasolu(nafn, simi) {
    // 30.12.2026: um „Án kennitölu" í 114, sem hreinsar kennitölu og fyrirtæki fyrri kúnnans. Áður sat hvort tveggja eftir í sölunni.
    const ok = !!window.PosVeljaLausasolu && window.PosVeljaLausasolu(nafn, simi);
    if (ok) toast('✓ ' + (nafn || 'Viðskiptavinur') + ' settur (án kennitölu)');
    return ok;
  }

  function baetaThjonustu(vara, tegund, staerd, radnr) {
    if (!window.POS || typeof POS.getState !== 'function') return false;
    const st = POS.getState();
    if (!st || !Array.isArray(st.lines)) return false;
    st.lines.push({
      type: 'service',
      desc: vara.nafn,
      qty: 1,
      unit_price_ex_vat: Number(vara.verd_an_vsk) || 0,
      vsk_pct: Number(vara.vsk_prosenta) || 24,
      ref: radnr || '',
      product_id: vara.id,
      krefst_verkbeidni: !!vara.krefst_verkbeidni
    });
    if (typeof POS.rerenderDynamic === 'function') POS.rerenderDynamic();
    toast('✓ ' + vara.nafn + ' · ' + kr(vara.verd_an_vsk) + ' án vsk');
    return true;
  }

  /* ── Hver á tækið ───────────────────────────────────────────────────────
   * 29.12.2026 (Agnar: „hefði helst viljað skanna og fundið viðskiptavininn ef hann er skráður með kennitölu bæði úr
   * sölu og síðan úttektum"): verkbeiðni ber aðeins nafn og síma, en SALAN á bak við hana (R-NNN af R-NNN-Vn) ber
   * fyrirtækið sjálft (solur.customer_id → fyrirtaeki). Skráð tæki úr úttekt ber fyrirtaeki_id.
   * Skilar listanum með `f` (félag eða null). Kastar náist ekki í grunninn: „ekkert félag" má ekki vera ágiskun. */
  const DALKAR = 'id,nafn,kennitala,simi,heimilisfang,afslattur_pct,athugasemdir,er_i_thjonustu,stadur_nr,deleted_at';
  const tolur = x => String(x || '').replace(/\D/g, '');
  const gervi = kt => /^(999999|000000)/.test(kt);
  const VIRKT = ['received', 'inprogress', 'in_progress', 'ready'];
  const solunum = n => String(n || '').replace(/-V\d+$/i, '');
  async function eigendur(kodi, nidur) {
    const SB = sb(), k = String(kodi || '').trim().toLowerCase();
    let L = [].concat(
      (nidur.verklidur || []).filter(x => x.status !== 'eytt').map(x => ({ x, j: x.verkbeidnir || {}, ur: 'verk' })),
      (nidur.uttaeki || []).map(x => ({ x, j: null, ur: 'skra', fid: x.fyrirtaeki_id })));
    const nakv = L.filter(e => String(e.x.serial || '').toLowerCase() === k);
    if (nakv.length) L = nakv;   // hlutaleitin er aðeins til vara
    const num = [...new Set(L.filter(e => e.j && e.j.num).map(e => solunum(e.j.num)))];
    const adKt = [];
    if (num.length) {
      const r = await SB.from('solur').select('num,customer_id,customer_kt').in('num', num);
      if (r.error) throw r.error;
      L.forEach(e => {
        const s = e.j && (r.data || []).find(v => v.num === solunum(e.j.num));
        if (!s) return;
        e.fid = s.customer_id;
        const kt = tolur(s.customer_kt);
        if (kt.length === 10 && !gervi(kt)) { e.kt = kt; adKt.push(kt); }
      });
    }
    const ids = [...new Set(L.map(e => e.fid).filter(v => v != null))], F = [];
    if (ids.length) { const r = await SB.from('fyrirtaeki').select(DALKAR).in('id', ids); if (r.error) throw r.error; F.push(...(r.data || [])); }
    if (adKt.length) {
      const r = await SB.from('fyrirtaeki').select(DALKAR).is('deleted_at', null).in('kennitala', [...new Set(adKt)].flatMap(v => [v, v.slice(0, 6) + '-' + v.slice(6)]));
      if (r.error) throw r.error;
      F.push(...(r.data || []));
    }
    L.forEach(e => {
      // 30.12.2026: solur.customer_id ber stundum id úr eldri kúnnaskránni (11 sölur maí–ágúst) og vísar þá á annað félag en kennitala
      // sölunnar. Kennitalan ræður. „Staðgreitt" er ekki kúnni (þá stendur nafnið á verkinu) og fjarlægt félag er ekki valið.
      const f = e.fid == null ? null : F.find(v => v.id === e.fid) || null;
      if (f && !f.deleted_at && !gervi(tolur(f.kennitala)) && (!e.kt || tolur(f.kennitala) === e.kt)) e.f = f;
      else if (e.kt) { const m = [...new Map(F.filter(v => !v.deleted_at && tolur(v.kennitala) === e.kt).map(v => [v.id, v])).values()]; e.f = m.length === 1 ? m[0] : null; }   // margir staðir á sömu kt: ekki giskað
      else e.f = null;
      e.virkt = !!(e.j && e.j.id && VIRKT.includes(String(e.j.status || '')));
    });
    // verkið sem er í gangi fremst, svo nýjast
    return L.sort((a, b) => (b.virkt - a.virkt) || String(b.x.created_at || '').localeCompare(String(a.x.created_at || '')));
  }
  const alvoruKt = f => { const k = tolur(f && f.kennitala); return k.length === 10 && !/^(999999|000000)/.test(k); };
  const hvad = x => { const g = window.Kutar && Kutar.gramm(x); return g ? g.heiti + (g.vigtad ? ' · ' + Kutar.kgTexti(g.kg) : '') : ([x.type === '—' ? '' : x.type, x.size].filter(Boolean).join(' ') || x.service || ''); };

  /* ── Skrá inn á verkstæði ───────────────────────────────────────────────
   * Opnar Sölu með viðskiptavininum völdum (114, sama leið og leitin: réttur staður, afsláttur og minnismiði fylgja) og
   * sömu þjónustu og síðast í körfunni. Ekkert er vistað fyrr en ýtt er á ÁFRAM, þá verða verkið og miðinn til eins og alltaf. */
  async function thjonustaFyrir(x) {
    const heiti = String(x.service || '').replace(/ × \d+ \(samtals\)$/, '').trim();
    if (heiti) {
      const r = await sb().from('vorur').select('id,nafn,verd_an_vsk,vsk_prosenta,krefst_verkbeidni').eq('virkt', true).eq('nafn', heiti).limit(2);
      if (!r.error && (r.data || []).length === 1) return r.data[0];
    }
    return x.type && x.type !== '—' ? verdFyrir(x.type, x.size) : null;
  }
  async function salanTilbuin() {
    if (!document.getElementById('pos-kt') || !(document.getElementById('view-sala') || { classList: { contains: () => true } }).classList.contains('active')) { if (window.App && App.switchView) App.switchView('sala'); }
    for (let i = 0; i < 80; i++) {
      if (document.getElementById('pos-kt') && window.POS && (POS.getState().services || []).length && window.PosVeljaKunna) return true;
      await new Promise(r => setTimeout(r, 100));
    }
    return false;
  }
  async function skraInn(e) {
    settBody('<div>Opna Sölu…</div>');
    const v = await thjonustaFyrir(e.x).catch(() => null);
    if (!(await salanTilbuin())) { settBody('<div style="color:#8a3a08"><b>Sala opnaðist ekki.</b> Opnaðu Sölu og skannaðu aftur.</div>'); return; }
    const st = POS.getState(), nafn = (e.f && e.f.nafn) || (e.j && e.j.customer) || '';
    if (st.lines.length && st.customer && st.customer.nafn && st.customer.nafn !== nafn) {
      const m = 'Karfan er með vörur á ' + st.customer.nafn + '.\n\nSkipta yfir á ' + nafn + '? Vörurnar í körfunni haldast.';
      const ja = (window.Confirm && Confirm.show) ? await Confirm.show(m, { okText: 'Skipta', cancelText: 'Hætta við', varlega: true }) : window.confirm(m);
      if (!ja) { loka(); return; }
    }
    if (e.f) PosVeljaKunna(Object.assign({}, e.f, { simi: e.f.simi || (e.j && e.j.phone) || '' }), 'fyrirtaeki');
    else veljaLausasolu(nafn, (e.j && e.j.phone) || '');
    if (v && !v.oviss) { baetaThjonustu(v, e.x.type, e.x.size, e.x.serial); loka(); return; }
    if (v && (v.val || []).length) {
      settBody('<div><b>' + esc(nafn) + '</b> er valinn. Hvaða þjónusta?</div><div id="_skt-val" style="margin-top:8px"></div>');
      await baetaMedVerdi(e.x.type, e.x.size, e.x.serial, '_skt-val');
      return;
    }
    toast(nafn + ' valinn. Veldu þjónustuna í flísunum');
    loka();
  }

  /* ── Teikna niðurstöðuna ─────────────────────────────────────────────── */
  const aftur = '<div style="margin-top:12px">' + takki('_skt-aftur', 'Skanna aftur', true) + '</div>';
  const tengjaAftur = () => { const b = document.getElementById('_skt-aftur'); if (b) b.addEventListener('click', () => { loka(); skanna(); }); };
  const nadiEkki = kodi => { settBody('<div style="color:#8a3a08"><b>Náði ekki sambandi við grunninn.</b><br>Óvíst hvort <b>' + esc(kodi) + '</b> er til. Reyndu aftur áður en þú stofnar tækið.</div>' + aftur); tengjaAftur(); };
  async function teikna(kodi, nidur) {
    if (nidur === null) return nadiEkki(kodi);
    let L;
    try { L = await eigendur(kodi, nidur); } catch (e) { console.warn('[skanna] eigendur', e); return nadiEkki(kodi); }
    if (!L.length) {
      settBody('<div><b style="font-size:16px;color:#0f172a">' + esc(kodi) + '</b></div><div style="margin-top:6px">Ekkert tæki ber þetta númer, hvorki í verkum né tækjaskrá.</div>' + aftur);
      tengjaAftur();
      return;
    }
    settBody(L.map((e, i) => {
      const x = e.x, j = e.j, f = e.f, nafn = (f && f.nafn) || (j && j.customer) || '';
      const simi = (f && f.simi) || (j && j.phone) || '';
      const saga = j ? [j.num, dd(j.dropoff) && 'innlagt ' + dd(j.dropoff), VERK_STADA[String(j.status || '')] || j.status]
        : ['Skráð tæki', x.location, x.last_insp && 'skoðað ' + dd(x.last_insp)];
      return '<div style="padding:13px 14px;border:1px solid ' + (e.virkt ? '#172435' : '#c6d1dd') + ';border-radius:10px;margin-bottom:9px">' +
        '<div style="font-size:19px;font-weight:800;color:#0f172a;line-height:1.2;overflow-wrap:anywhere">' + esc(nafn || 'Enginn viðskiptavinur skráður') + '</div>' +
        '<div style="margin-top:3px;color:#334155;font-size:14px">' + esc([alvoruKt(f) ? f.kennitala : (nafn ? 'engin kennitala skráð' : ''), simi, f && f.heimilisfang].filter(Boolean).join(' · ')) + '</div>' +
        '<div style="margin-top:8px;font-weight:650;color:#0f172a">' + esc(hvad(x)) + ' <span style="font-weight:500;color:#475569">' + esc(x.serial || '') + '</span></div>' +
        '<div style="color:#475569">' + esc(saga.filter(Boolean).join(' · ')) + '</div>' +
        '<div style="margin-top:11px;display:flex;gap:8px;flex-wrap:wrap">' +
          (e.virkt ? takki('_skt-verk-' + i, 'Opna verkið', true) : '') +
          (nafn ? takki('_skt-inn-' + i, 'Skrá inn á verkstæði', !e.virkt) : '') +
          (f ? takki('_skt-fel-' + i, 'Opna fyrirtækið', false) : '') +
        '</div></div>';
    }).join('') + aftur.replace('#a43c08;background:#a43c08;color:#fff', '#aab4c0;background:#fff;color:#1f2530'));
    tengjaAftur();
    L.forEach((e, i) => {
      const a = (id, fn) => { const b = document.getElementById(id + i); if (b) b.addEventListener('click', fn); };
      a('_skt-verk-', () => { loka(); if (window.Verkspjald) Verkspjald.opna(e.j.id); });
      a('_skt-inn-', () => skraInn(e));
      a('_skt-fel-', () => { loka(); if (window._openCompanySafe) window._openCompanySafe(e.f.id); });
    });
  }
  async function syna(kodi) {
    const k = String(kodi || '').trim();
    if (!k) return;
    opna('<div><b>' + esc(k) + '</b> · fletti upp…</div>');
    await teikna(k, await fletta(k));
  }

  async function baetaMedVerdi(tegund, staerd, radnr, reitId) {
    const reitur = document.getElementById(reitId);
    if (reitur) reitur.innerHTML = 'Sæki verð úr verðskránni…';
    const v = await verdFyrir(tegund, staerd);
    if (!reitur) return;
    if (!v) {
      reitur.innerHTML = '<span style="color:#b45309">Náði ekki í verðskrána — engin lína búin til.</span>';
      return;
    }
    if (v.oviss) {
      const val = v.val || [];
      if (!val.length) {
        reitur.innerHTML = '<span style="color:#b45309">Verðskráin á enga þjónustu fyrir „' +
          esc([tegund, staerd].filter(Boolean).join(' ')) + '". Veldu hana í flísunum; ég giska ekki á verð.</span>';
        return;
      }
      reitur.innerHTML = '<div style="color:#475569;margin-bottom:5px">Fleiri en ein þjónusta passar — veldu:</div>' +
        val.map((x, i) => '<button type="button" data-val="' + i + '" style="display:block;width:100%;min-height:46px;text-align:left;margin-top:6px;padding:7px 12px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;font:inherit;font-size:12.5px;cursor:pointer">' +
          '<b>' + esc(x.nafn) + '</b> · ' + kr(x.verd_an_vsk) + ' án vsk</button>').join('');
      reitur.querySelectorAll('button[data-val]').forEach(b => b.addEventListener('click', () => {
        const x = val[Number(b.getAttribute('data-val'))];
        if (x && baetaThjonustu(x, tegund, staerd, radnr))
          reitur.innerHTML = '<span style="color:#15803d">✓ ' + esc(x.nafn) + ' · ' + kr(x.verd_an_vsk) + ' án vsk — komið í körfuna.</span>';
      }));
      return;
    }
    if (baetaThjonustu(v, tegund, staerd, radnr)) {
      reitur.innerHTML = '<span style="color:#15803d">✓ ' + esc(v.nafn) + ' · ' + kr(v.verd_an_vsk) + ' án vsk — komið í körfuna.</span>';
    } else {
      reitur.innerHTML = '<span style="color:#b45309">Karfan svaraði ekki — ekkert bætt við.</span>';
    }
  }

  /* ── Takkinn ─────────────────────────────────────────────────────────── */
  function skanna() {
    if (typeof window.openQRScanner === 'function') { window.openQRScanner(syna); return; }
    if (window.Scanner && typeof Scanner.open === 'function') { Scanner.open(syna); return; }
    opna('<div style="color:#8a3a08">QR-skanninn er ekki hlaðinn. Endurhladdu síðuna.</div>');
  }

  // Klóna takkann → gamli hlustarinn (pos.js `scanQr`) fylgir ekki með.
  function tengja() {
    const b = document.getElementById('pos-scan-top');
    if (!b || b.dataset._skt === '1') return;
    const nyr = b.cloneNode(true);
    nyr.dataset._skt = '1';
    nyr.title = 'Skanna tæki — sýnir viðskiptavin og hvað tækið er';
    b.parentNode.replaceChild(nyr, b);
    nyr.addEventListener('click', skanna);
  }

  // Sala-sýnin er teiknuð upp á nýtt (pos.js `boot`), svo takkinn kemur og fer.
  // Fylgjumst með í stað þess að tengja einu sinni og vona.
  function vakta() {
    tengja();
    tengjaVerkstaedi();
    try {
      new MutationObserver(() => { tengja(); tengjaVerkstaedi(); }).observe(document.body, { childList: true, subtree: true });
    } catch (_) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vakta);
  else vakta();

  /* ── Verkstæði / Tæki: „Skanna tæki" hefur SAMA blinda blettinn ──────────
   * `Field.openScan()` opnar textareit (`#scan-serial`) — handvirkur innsláttur
   * eða strikamerkjalesari, ekki myndavél — og `Field.doLookup()` flettir upp með
   * `DB.findBySerial()`, sem les AÐEINS `uttaeki` úr minni.
   *
   * MÆLT á lifandi síðunni 12.10.2026:
   *   FC260-co2_5-1 → „Armar · CO2 · 5 kg"     ✓
   *   TMP-PZ22AK    → „Ekkert tæki fannst"     ✗   (en verkið er til: R-001105-V2)
   *
   * Við vefjum fallið í stað þess að skipta því út: upprunalega leiðin keyrir
   * fyrst og óbreytt, og AÐEINS þegar hún finnur ekkert (engin `.scan-found`
   * í niðurstöðunni) spyrjum við sömu uppflettingu og skanninn á Sölu notar.
   * Þannig er ein uppfletting á bak við alla þrjá staðina. */
  function tengjaVerkstaedi() {
    if (!window.Field || typeof Field.doLookup !== 'function' || Field.__sktVafid) return;
    Field.__sktVafid = true;
    // 29.12.2026 (Agnar: „hef aldrei getað skannað þessa miða, kemur aldrei neitt"): „Skanna tæki" opnaði textareit sem
    // bað mann að beina myndavélinni að kóðanum, en engin myndavél var ræst. Innsláttur er áfram í skannanum sjálfum.
    if (typeof Field.openScan === 'function') Field.openScan = skanna;
    const upphaflegt = Field.doLookup.bind(Field);
    Field.doLookup = function() {
      upphaflegt();
      const inp = document.getElementById('scan-serial');
      const ut = document.getElementById('scan-result');
      const kodi = inp ? String(inp.value || '').trim() : '';
      if (!ut || !kodi) return;
      if (ut.querySelector('.scan-found')) return;   // uttaeki svaraði — ekkert að bæta við
      ut.insertAdjacentHTML('beforeend', '<div id="_skt-vs" style="margin-top:8px;color:#64748b;font-size:12.5px">🔎 Leita líka í verkbeiðnum…</div>');
      fletta(kodi).then(n => {
        const reitur = document.getElementById('_skt-vs');
        if (!reitur) return;
        if (n === null) {
          reitur.innerHTML = '<span style="color:#b45309">Náði ekki sambandi við grunninn — veit ekki hvort kóðinn er til.</span>';
          return;
        }
        const vl = n.verklidur || [];
        if (!vl.length) {
          reitur.innerHTML = 'Kóðinn er ekki heldur í neinni verkbeiðni.';
          return;
        }
        reitur.innerHTML = '<div style="color:#475569;margin-bottom:5px">🏷 Fannst í verkbeiðni:</div>' +
          vl.map(x => {
            const j = x.verkbeidnir || {};
            const heiti = [x.type, x.size].filter(Boolean).join(' ');
            const dags = [dd(j.dropoff) && 'innlagt ' + dd(j.dropoff), dd(j.pickup) && 'sækja ' + dd(j.pickup)].filter(Boolean).join(' · ');
            return '<div style="padding:8px 10px;border:1px solid #d7dbe3;border-radius:9px;background:#fff;margin-top:4px">' +
              '<div><b style="color:#0f172a">' + esc(x.serial) + '</b>' + (heiti ? ' · ' + esc(heiti) : '') + '</div>' +
              '<div style="margin-top:2px">' + (j.num ? '<b>' + esc(j.num) + '</b> · ' : '') + esc(j.customer || '') +
                (j.phone ? ' · ☎ ' + esc(j.phone) : '') + '</div>' +
              '<div style="margin-top:2px;color:#64748b">' + esc([dags, VERK_STADA[String(j.status || '')] || j.status || ''].filter(Boolean).join(' · ')) + '</div>' +
              '</div>';
          }).join('');
      });
    };
  }

  window.SkannaTaeki = { fletta, skanna, syna, eigendur, skraInn, verdFyrir, tengjaVerkstaedi };
})();
