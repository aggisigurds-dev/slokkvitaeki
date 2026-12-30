/* === VÖRUTALNING (572, 16.12.2026, verk 6afa6df9) — talningarhamur á síma ===============================================
 *
 * „Telja lagerinn og talningarhamur á síma: velja flokk, leita, slá inn talið magn; kerfið sýnir mismun og skráir
 * leiðréttingu í hreyfingasöguna. Nýtist við áramótatalningu."
 *
 * Vorutalning.opna() — fullskjár ofan á Birgðir. Hver „Staðfesta" vistast STRAX (Birgdahreyfing, tegund 'talning'),
 * líka þegar talan stemmir, svo ekkert glatist þótt síminn lokist. Framvindan („talið X af Y") og CSV-skráin lesa
 * talningarnar af þjóni (GET /api/birgdir?talningar=<frá>) svo tvö tæki sem telja samtímis sjá hvort annað.
 * „Talið frá" (sjálfgefið í dag) leyfir talningu yfir fleiri en einn dag.
 * Vörurnar eru ekki með strikamerki, svo leitað er eftir nafni í stað skönnunar. Verkstæðisefni (birgdir-taflan) er
 * ekki með hér. Stöðugt viðmót: aðeins línan sem breyttist uppfærist; listinn endurteiknast ekki meðan slegið er inn.
 * ================================================================================================================== */
(() => {
  if (window.Vorutalning) return;

  const ENGAR_BIRGDIR = ['Þjónusta', 'Vinna og akstur', 'Leiga'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const thus = (n) => { const s = String(Math.abs(Math.round(n))); return (n < 0 ? '−' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const medMerki = (n) => (n > 0 ? '+' : '') + thus(n);
  const iDag = () => new Date().toISOString().slice(0, 10);
  const toast = (m) => { try { window.Toast && Toast.show(m); } catch (_) {} };

  // ── Hrein rökfræði (prófuð í test/vorutalning.test.cjs) ─────────────────────────────────────────────────────────
  // Nýjasta talning hverrar vöru, og staðan á skrá ÁÐUR en talið var fyrst í tímabilinu (mismunurinn miðast við hana).
  function samantekt(vorur, talningar) {
    const eftirVoru = new Map();
    const radad = [...(talningar || [])].sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')) || (a.id || 0) - (b.id || 0));
    for (const t of radad) {
      const x = eftirVoru.get(Number(t.vara_id));
      const talid = t.birgdir_eftir == null ? null : Number(t.birgdir_eftir);
      if (!x) eftirVoru.set(Number(t.vara_id), { fyrir: t.birgdir_fyrir == null ? null : Number(t.birgdir_fyrir), talid, hvenaer: t.created_at, hver: t.skrad_af || '' });
      else { x.talid = talid; x.hvenaer = t.created_at; x.hver = t.skrad_af || ''; }
    }
    let talid = 0, stk = 0, virdi = 0, anVerds = 0;
    for (const v of vorur) {
      const x = eftirVoru.get(Number(v.id));
      if (!x) continue;
      talid++;
      if (x.fyrir == null || x.talid == null) continue;
      const d = x.talid - x.fyrir;
      stk += d;
      const kv = Number(v.kostnadarverd);
      if (d && !(kv > 0)) anVerds++;
      else virdi += d * (kv || 0);
    }
    return { eftirVoru, talid, alls: vorur.length, stk, virdi, anVerds };
  }

  // Íslenskt Excel: BOM, semíkomma, aukastafir með kommu.
  function csv(vorur, s) {
    const reitur = (x) => String(x == null ? '' : x).replace(/[;\r\n]+/g, ' ');
    const tala = (n) => (n == null ? '' : String(n).replace('.', ','));
    const haus = ['Vara', 'Flokkur', 'Á skrá fyrir talningu', 'Talið', 'Mismunur', 'Kaupverð án VSK', 'Virði talið', 'Virði mismunar', 'Talið af', 'Hvenær'];
    const radir = vorur.map((v) => {
      const x = s.eftirVoru.get(Number(v.id));
      const kv = Number(v.kostnadarverd) > 0 ? Number(v.kostnadarverd) : null;
      const d = x && x.fyrir != null && x.talid != null ? x.talid - x.fyrir : null;
      return [v.nafn, v.flokkur, x ? tala(x.fyrir) : tala(v.birgdir), x ? tala(x.talid) : 'ótalið', tala(d), tala(kv),
        x && kv != null && x.talid != null ? tala(Math.round(x.talid * kv)) : '', d != null && kv != null ? tala(Math.round(d * kv)) : '',
        x ? x.hver : '', x && x.hvenaer ? String(x.hvenaer).slice(0, 16).replace('T', ' ') : ''].map(reitur).join(';');
    });
    return '﻿' + haus.join(';') + '\r\n' + radir.join('\r\n');
  }

  // ── Ástand ─────────────────────────────────────────────────────────────────────────────────────────────────────
  let _bak = null, _vorur = [], _talningar = [], _fra = iDag(), _flokkur = '', _leit = '', _otalid = false, _villa = '';

  const flokkurHeiti = (v) => v.flokkur || 'Annað';
  const synilegar = () => {
    const q = _leit.trim().toLowerCase();
    const s = samantekt(_vorur, _talningar);
    return _vorur.filter((v) => (!_flokkur || flokkurHeiti(v) === _flokkur) && (!q || v.nafn.toLowerCase().includes(q)) && (!_otalid || !s.eftirVoru.has(Number(v.id))));
  };

  function stilar() {
    if (document.getElementById('_vtal-css')) return;
    const MONO = '"JetBrains Mono",ui-monospace,monospace', SANS = '"IBM Plex Sans",system-ui,sans-serif';
    const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    const STAL = 'repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)';
    const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    const B = '#_vtal:not(#_vt1):not(#_vt2):not(#_vt3):not(#_vt4)';
    const s = document.createElement('style');
    s.id = '_vtal-css';
    s.textContent = [
      // Yfir hamborgaratakkanum (9999) og botnstiku appsins, undir tilkynningum (#toast 2147481500).
      `${B}{position:fixed;inset:0;z-index:2147481200;display:flex;flex-direction:column;background-color:#e2e6ec;background-image:${STAL};font-family:${SANS};color:#141822}`,
      `${B} *{box-sizing:border-box}`,
      `${B} .vt-haus{position:relative;display:flex;align-items:center;gap:12px;padding:8px 14px 8px 20px;background:${METAL};color:#fff;border-bottom:1px solid #000;min-height:56px}`,
      `${B} .vt-haus::before,${B} .vt-haus::after{content:"";position:absolute;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%)}`,
      `${B} .vt-haus::before{left:7px}${B} .vt-haus::after{right:7px}`,
      `${B} .vt-haus b{font-size:17px;font-weight:600;display:block}`,
      `${B} .vt-haus small{display:block;font-family:${MONO};font-size:12px;color:#e8ebf0!important;margin-top:2px;min-height:16px}`,
      `${B} .vt-titill{flex:1;min-width:0}`,
      `${B} button{font-family:${SANS}!important;cursor:pointer;touch-action:manipulation}`,
      `${B} .vt-btn{height:44px!important;min-height:44px!important;padding:0 16px!important;border-radius:9px!important;font-size:14px!important;font-weight:700!important;background:${SILVER}!important;border:1px solid rgba(20,24,34,.2)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.18)!important;color:#141822!important;white-space:nowrap;width:auto!important}`,
      `${B} .vt-btn--malm{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;color:#fff!important;border-color:#000!important}`,
      `${B} .vt-siur{display:flex;gap:8px;flex-wrap:wrap;padding:10px 12px;max-width:760px;width:100%;margin:0 auto}`,
      `${B} .vt-inn{height:44px!important;min-height:44px!important;border-radius:8px!important;border:1px solid rgba(20,24,34,.2)!important;background:#fff!important;font-size:16px!important;padding:0 10px!important;color:#141822!important;width:auto}`,
      `${B} input.vt-leit{flex:1 1 200px;min-width:0}`,
      `${B} .vt-hak{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:14px;font-weight:600}`,
      `${B} .vt-hak input{width:20px;height:20px}`,
      `${B} .vt-fra{display:inline-flex;align-items:center;gap:6px;font-family:${MONO};font-size:12px;font-weight:700;text-transform:uppercase;color:#3a4250}`,
      `${B} .vt-listi{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:0 12px 16px}`,
      `${B} .vt-midja{max-width:760px;margin:0 auto;display:grid;gap:8px}`,
      `${B} .vt-flokkur{background:${METAL};color:#fff;border-radius:8px;padding:6px 12px;font-family:${MONO};font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;margin-top:6px}`,
      `${B} .vt-vara{background:#fff;border:1px solid #000;border-radius:12px;padding:10px 12px;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px 8px;align-items:center;box-shadow:0 2px 6px rgba(10,14,22,.12)}`,
      `${B} .vt-vara--talid{border-color:#16783f;box-shadow:inset 4px 0 0 #16783f,0 2px 6px rgba(10,14,22,.12)}`,
      `${B} .vt-nafn{font-weight:700;font-size:15px;line-height:1.25;overflow-wrap:anywhere;grid-column:1/-1}`,
      `${B} .vt-skra{font-family:${MONO};font-size:13px;color:#3a4250;min-width:0}`,
      `${B} .vt-skra b{color:#141822;font-size:16px}`,
      `${B} input.vt-talid{width:104px!important;font-size:22px!important;font-weight:700;text-align:right;height:48px!important;min-height:48px!important}`,
      `${B} .vt-vara .vt-btn{height:48px!important;min-height:48px!important}`,
      `${B} .vt-nidur{grid-column:1/-1;font-size:13px;min-height:18px;color:#3a4250}`,
      `${B} .vt-plus{color:#16783f;font-weight:700}${B} .vt-minus{color:#b42318;font-weight:700}`,
      `${B} .vt-fotur{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:${METAL};color:#fff;border-top:1px solid #000;font-size:13px}`,
      `${B} .vt-fotur span{min-width:0;flex:1 1 220px}`,
      `${B} .vt-villa{background:#fff;border:1px solid #b42318;color:#b42318;border-radius:10px;padding:10px 12px;font-weight:600}`,
      `${B} .vt-tomt{padding:24px 4px;text-align:center;color:#3a4250}`,
      `${B} .dd-date-wrap input.dd-date-text{height:44px!important;min-height:44px!important;font-size:16px!important}${B} .dd-date-wrap .dd-date-btn{min-height:44px!important;height:44px!important;min-width:44px}`,
    ].join('\n');
    document.head.appendChild(s);
  }

  function nidurHtml(v, x, innslatt) {
    if (innslatt != null && innslatt !== '') {
      const n = Number(innslatt);
      if (!Number.isInteger(n) || n < 0) return '<span class="vt-minus">Heil tala, 0 eða hærri</span>';
      if (v.birgdir == null) return 'Fyrsta talning (var ótalið)';
      const d = n - Number(v.birgdir);
      return d ? `Mismunur: <span class="${d > 0 ? 'vt-plus' : 'vt-minus'}">${medMerki(d)} stk</span>` : 'Stemmir við skrána';
    }
    if (!x) return '';
    const d = x.fyrir != null && x.talid != null ? x.talid - x.fyrir : null;
    const hv = x.hvenaer ? String(x.hvenaer).slice(11, 16) : '';
    return `✓ Talið ${x.talid == null ? '—' : thus(x.talid)}` + (d == null ? '' : d ? ` · <span class="${d > 0 ? 'vt-plus' : 'vt-minus'}">${medMerki(d)}</span>` : ' · stemmdi')
      + (hv ? ` · kl. ${esc(hv)}` : '') + (x.hver ? ` · ${esc(x.hver)}` : '');
  }

  function varaHtml(v, x) {
    return `<div class="vt-vara${x ? ' vt-vara--talid' : ''}" data-vt="${v.id}">
      <div class="vt-nafn">${esc(v.nafn)}</div>
      <div class="vt-skra">Á skrá: <b>${v.birgdir == null ? 'ótalið' : thus(Number(v.birgdir))}</b></div>
      <input class="vt-inn vt-talid" type="number" min="0" step="1" inputmode="numeric" enterkeyhint="next" placeholder="talið" aria-label="Talið magn: ${esc(v.nafn)}">
      <button type="button" class="vt-btn vt-btn--malm" data-vt-stadfesta="${v.id}">Staðfesta</button>
      <div class="vt-nidur">${nidurHtml(v, x)}</div>
    </div>`;
  }

  function teiknaLista() {
    if (!_bak) return;
    const listi = _bak.querySelector('.vt-midja');
    const s = samantekt(_vorur, _talningar);
    const l = synilegar();
    let h = _villa ? `<div class="vt-villa">${esc(_villa)}</div>` : '';
    let fl = null;
    for (const v of l) {
      if (flokkurHeiti(v) !== fl) { fl = flokkurHeiti(v); h += `<div class="vt-flokkur">${esc(fl)}</div>`; }
      h += varaHtml(v, s.eftirVoru.get(Number(v.id)));
    }
    if (!l.length) h += `<div class="vt-tomt">${_vorur.length ? (_otalid ? 'Allt talið í þessari síu.' : 'Ekkert fannst.') : 'Sæki vörurnar…'}</div>`;
    listi.innerHTML = h;
    teiknaTolur();
  }

  function teiknaTolur() {
    if (!_bak) return;
    const hluti = _flokkur ? _vorur.filter((v) => flokkurHeiti(v) === _flokkur) : _vorur;
    const s = samantekt(hluti, _talningar);
    _bak.querySelector('[data-vt-framvinda]').textContent = _vorur.length ? `Talið ${s.talid} af ${s.alls}${_flokkur ? ' · ' + _flokkur : ''}` : '';
    const allt = samantekt(_vorur, _talningar);
    _bak.querySelector('[data-vt-samtals]').innerHTML = `${allt.talid} vörur taldar · mismunur ${medMerki(allt.stk)} stk · ${medMerki(Math.round(allt.virdi))} kr á kaupverði`
      + (allt.anVerds ? ` (${allt.anVerds} án kaupverðs ekki í krónutölunni)` : '');
  }

  async function saekja() {
    const sb = window.DB && DB.sb;
    if (!sb) { _villa = 'Ekki tengt gagnagrunni'; teiknaLista(); return; }
    const r = await sb.from('vorur').select('id,nafn,flokkur,birgdir,kostnadarverd,virkt').order('nafn');
    if (r.error) { _villa = 'Náði ekki í vörurnar: ' + r.error.message; teiknaLista(); return; }
    _vorur = (r.data || []).filter((v) => (v.virkt || v.flokkur === 'Brunakerfi') && ENGAR_BIRGDIR.indexOf(v.flokkur || '') < 0)
      .sort((a, b) => flokkurHeiti(a).localeCompare(flokkurHeiti(b), 'is') || String(a.nafn).localeCompare(String(b.nafn), 'is'));
    await saekjaTalningar();
    const sel = _bak && _bak.querySelector('[data-vt-flokkur]');
    if (sel) sel.innerHTML = '<option value="">Allir flokkar</option>' + [...new Set(_vorur.map(flokkurHeiti))].map((f) => `<option value="${esc(f)}"${f === _flokkur ? ' selected' : ''}>${esc(f)}</option>`).join('');
    teiknaLista();
  }
  async function saekjaTalningar() {
    try {
      const r = await fetch('/api/birgdir?talningar=' + encodeURIComponent(_fra), { credentials: 'same-origin' });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d || !Array.isArray(d.talningar)) throw new Error((d && d.error) || 'HTTP ' + r.status);
      _talningar = d.talningar;
      _villa = '';
    } catch (e) {
      _talningar = [];
      _villa = 'Fyrri talningar náðust ekki (' + (e.message || e) + '). Talningin vistast samt.';
    }
  }

  async function stadfesta(id) {
    const v = _vorur.find((x) => Number(x.id) === Number(id));
    const kort = _bak && _bak.querySelector(`[data-vt="${Number(id)}"]`);
    if (!v || !kort) return;
    const inp = kort.querySelector('input.vt-talid');
    const txt = String(inp.value || '').trim();
    const n = Number(txt);
    if (txt === '' || !Number.isInteger(n) || n < 0) { toast('Sláðu inn talið magn'); inp.focus(); return; }
    const btn = kort.querySelector('[data-vt-stadfesta]');
    if (btn.disabled) return;
    btn.disabled = true;
    const fyrir = v.birgdir == null ? null : Number(v.birgdir);
    const r = window.Birgdahreyfing
      ? await Birgdahreyfing.magn({ vara_id: v.id, nytt: n, fyrir, stada: fyrir, tegund: 'talning', skyring: 'Vörutalning' })
      : { ok: false, villa: 'Birgðahreyfing vantar — endurhlaðið síðuna' };
    btn.disabled = false;
    if (!r.ok) {
      if (r.arekstur) { v.birgdir = r.birgdir == null ? null : r.birgdir; kort.querySelector('.vt-skra b').textContent = v.birgdir == null ? 'ótalið' : thus(v.birgdir); }
      kort.querySelector('.vt-nidur').innerHTML = `<span class="vt-minus">${esc(r.villa)}</span>`;
      return;
    }
    v.birgdir = r.birgdir;
    _talningar.unshift(r.hreyfing || { vara_id: v.id, birgdir_fyrir: fyrir, birgdir_eftir: r.birgdir, created_at: new Date().toISOString(), skrad_af: '' });
    try { if (window.POS && typeof POS.invalidateVorur === 'function') POS.invalidateVorur(); } catch (_) {}
    if (!r.saga) toast('Vistað, en talningin skráðist ekki í söguna');
    // Aðeins þessi lína og tölurnar uppfærast (Stöðugt viðmót).
    inp.value = '';
    kort.classList.add('vt-vara--talid');
    kort.querySelector('.vt-skra b').textContent = v.birgdir == null ? 'ótalið' : thus(v.birgdir);
    kort.querySelector('.vt-nidur').innerHTML = nidurHtml(v, samantekt([v], _talningar).eftirVoru.get(Number(v.id)));
    teiknaTolur();
    const reitir = [..._bak.querySelectorAll('.vt-vara:not(.vt-vara--talid) input.vt-talid')];
    const eftir = reitir.find((e) => kort.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (eftir) { eftir.focus({ preventScroll: true }); eftir.closest('.vt-vara').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }

  function saekjaCsv() {
    const hluti = _flokkur ? _vorur.filter((v) => flokkurHeiti(v) === _flokkur) : _vorur;
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv(hluti, samantekt(hluti, _talningar)));
    a.download = 'vorutalning_' + _fra + '.csv';
    a.click();
  }

  function loka() {
    if (!_bak) return;
    // Óstaðfestar tölur glatast ekki þegjandi: fyrsti smellur varar við, sá næsti lokar.
    const ovistad = [..._bak.querySelectorAll('input.vt-talid')].filter((i) => i.value !== '').length;
    const takki = _bak.querySelector('[data-vt-loka]');
    if (ovistad && !takki.dataset.vidvorun) {
      takki.dataset.vidvorun = '1';
      takki.textContent = `Henda ${ovistad} óstaðfestum?`;
      setTimeout(() => { delete takki.dataset.vidvorun; takki.textContent = 'Loka'; }, 4000);
      return;
    }
    _bak.remove(); _bak = null;
    if (window.Stock && Stock.load) Stock.load();
  }

  function opna() {
    if (_bak) return;
    stilar();
    let geymt = null;
    try { geymt = window.Vidmot ? Vidmot.lesa('birgdir.talning.fra', null) : null; } catch (_) {}
    const mork = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
    _fra = geymt && geymt >= mork && geymt <= iDag() ? geymt : iDag();
    _vorur = []; _talningar = []; _villa = ''; _leit = '';
    _bak = document.createElement('div');
    _bak.id = '_vtal';
    _bak.setAttribute('role', 'dialog');
    _bak.setAttribute('aria-label', 'Vörutalning');
    _bak.innerHTML = `<div class="vt-haus"><div class="vt-titill"><b>Vörutalning</b><small data-vt-framvinda></small></div><button type="button" class="vt-btn" data-vt-loka>Loka</button></div>
      <div class="vt-siur">
        <select class="vt-inn" data-vt-flokkur aria-label="Flokkur"><option value="">Allir flokkar</option></select>
        <input class="vt-inn vt-leit" type="search" placeholder="Leita að vöru…" aria-label="Leita að vöru">
        <label class="vt-hak"><input type="checkbox" data-vt-otalid${_otalid ? ' checked' : ''}> Aðeins ótalið</label>
        <label class="vt-fra">Talið frá <input class="vt-inn" type="date" data-vt-fra value="${_fra}" max="${iDag()}"></label>
      </div>
      <div class="vt-listi"><div class="vt-midja"></div></div>
      <div class="vt-fotur"><span data-vt-samtals></span><button type="button" class="vt-btn" data-vt-csv>CSV</button></div>`;
    _bak.addEventListener('click', (e) => {
      if (e.target.closest('[data-vt-loka]')) { loka(); return; }
      if (e.target.closest('[data-vt-csv]')) { saekjaCsv(); return; }
      const s = e.target.closest('[data-vt-stadfesta]');
      if (s) stadfesta(s.dataset.vtStadfesta);
    });
    _bak.addEventListener('input', (e) => {
      if (e.target.classList.contains('vt-talid')) {
        const kort = e.target.closest('.vt-vara');
        const v = _vorur.find((x) => String(x.id) === kort.dataset.vt);
        kort.querySelector('.vt-nidur').innerHTML = nidurHtml(v, samantekt([v], _talningar).eftirVoru.get(Number(v.id)), e.target.value);
      } else if (e.target.classList.contains('vt-leit')) { _leit = e.target.value; teiknaLista(); }
    });
    _bak.addEventListener('change', async (e) => {
      if (e.target.matches('[data-vt-flokkur]')) { _flokkur = e.target.value; teiknaLista(); }
      else if (e.target.matches('[data-vt-otalid]')) { _otalid = e.target.checked; teiknaLista(); }
      else if (e.target.matches('[data-vt-fra]') && e.target.value) {
        _fra = e.target.value;
        try { window.Vidmot && Vidmot.setja('birgdir.talning.fra', _fra); } catch (_) {}
        await saekjaTalningar(); teiknaLista();
      }
    });
    _bak.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('vt-talid')) { e.preventDefault(); stadfesta(e.target.closest('.vt-vara').dataset.vt); }
      if (e.key === 'Escape') loka();
    });
    document.body.appendChild(_bak);
    teiknaLista();
    saekja();
  }

  window.Vorutalning = { opna, loka, _samantekt: samantekt, _csv: csv };
})();
