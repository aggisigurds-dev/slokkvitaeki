/* === LÁGMARKSTILLÖGUR (574, 16.12.2026, verk d2c4430b) — lágmark út frá sölu 30/90 daga ===============================
 *
 * LagmarkTillaga.opna(vorur, vista) — listi yfir söluvörur sem seldust síðustu 90 daga: á lager, selt 30 d. / 90 d.,
 * núverandi lágmark og tillaga. Tillagan er um einn mánuður af sölu: hærri talan af sölu síðustu 30 daga og
 * þriðjungi 90 daga sölunnar, námundað upp. Ekkert vistast fyrr en „Vista valin" er smellt; þá fer lágmarkið í
 * app_settings.birgdir_meta (sama stað og ★), og 36 lætur ★ kvikna þegar magnið fer undir.
 * Salan er lesin úr lokuðum sölum með sömu pörunarreglu og v_vorur_selt (sql/vorur_selt_og_birgdahreyfing.sql).
 * ================================================================================================================== */
(() => {
  if (window.LagmarkTillaga) return;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m) => { try { window.Toast && Toast.show(m); } catch (_) {} };

  // ── Hrein rökfræði (prófuð í test/lagmark-tillaga.test.cjs) ─────────────────────────────────────────────────────
  // Sama regla og solulina_vara() í grunninum: product_id, annars nafnið úr lýsingunni án „Nýtt ·"/„Vara ·" og afsláttar.
  function seltSidan(solur, vorur, nuMs) {
    const eftirId = new Map(vorur.map((v) => [String(v.id), v]));
    const eftirNafni = new Map();
    [...vorur].sort((a, b) => (b.sala ? 1 : 0) - (a.sala ? 1 : 0) || a.id - b.id)
      .forEach((v) => { const k = String(v.nafn || '').trim().toLowerCase(); if (!eftirNafni.has(k)) eftirNafni.set(k, v); });
    const ut = new Map();
    for (const s of solur) {
      const aldur = (nuMs - new Date(s.created_at).getTime()) / 864e5;
      if (!(aldur <= 90)) continue;
      for (const l of (Array.isArray(s.linur) ? s.linur : [])) {
        const q = Number(l && l.qty);
        if (!Number.isFinite(q) || !q) continue;
        const pid = l.product_id == null ? '' : String(l.product_id);
        let v = /^\d+$/.test(pid) ? eftirId.get(pid) : null;
        if (!v && pid === '') {
          const nafn = String(l.desc || '').replace(/^\s*(Nýtt|Vara)\s*·\s*/i, '').replace(/\s*·\s*[−-]\s*\d+([.,]\d+)?\s*%.*$/, '').trim().toLowerCase();
          v = eftirNafni.get(nafn);
        }
        if (!v) continue;
        const x = ut.get(Number(v.id)) || { s30: 0, s90: 0 };
        x.s90 += q;
        if (aldur <= 30) x.s30 += q;
        ut.set(Number(v.id), x);
      }
    }
    return ut;
  }

  function tillaga(s30, s90) {
    const m = Math.max(s30 || 0, (s90 || 0) / 3);
    return m > 0 ? Math.ceil(m) : 0;
  }

  async function saekjaSolur() {
    const sb = window.DB && DB.sb;
    if (!sb) throw new Error('Ekki tengt gagnagrunni');
    const fra = new Date(Date.now() - 90 * 864e5).toISOString();
    const allar = [];
    for (let i = 0; i < 30000; i += 1000) {
      const r = await sb.from('solur').select('linur,created_at').eq('status', 'final').gte('created_at', fra).order('created_at', { ascending: true }).order('id', { ascending: true }).range(i, i + 999);
      if (r.error) throw new Error(r.error.message);
      allar.push(...(r.data || []));
      if (!r.data || r.data.length < 1000) break;
    }
    return allar;
  }

  let _bak = null;
  function stilar() {
    if (document.getElementById('_lag-css')) return;
    const MONO = '"JetBrains Mono",ui-monospace,monospace', SANS = '"IBM Plex Sans",system-ui,sans-serif';
    const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    const B = '#_lag:not(#_l1):not(#_l2):not(#_l3):not(#_l4)';
    const s = document.createElement('style');
    s.id = '_lag-css';
    s.textContent = [
      `${B}{position:fixed;inset:0;z-index:2147481200;background:rgba(10,14,22,.62);display:flex;align-items:center;justify-content:center;padding:12px;font-family:${SANS};color:#141822}`,
      `${B} *{box-sizing:border-box}`,
      `${B} .lg-spj{width:min(860px,100%);max-height:calc(100vh - 24px);display:flex;flex-direction:column;background:#fff;border:1px solid #000;border-radius:14px;overflow:hidden;box-shadow:0 24px 60px -12px rgba(0,0,0,.7)}`,
      `${B} .lg-haus{display:flex;gap:12px;align-items:center;padding:10px 16px;background:${METAL};color:#fff}`,
      `${B} .lg-haus div{flex:1;min-width:0}${B} .lg-haus b{display:block;font-size:17px}`,
      `${B} .lg-haus small{display:block;font-size:12px;color:#e8ebf0!important}`,
      `${B} button{font-family:${SANS}!important;cursor:pointer}`,
      `${B} .lg-btn{height:44px!important;min-height:44px!important;padding:0 16px!important;border-radius:9px!important;font-size:14px!important;font-weight:700!important;background:${SILVER}!important;border:1px solid rgba(20,24,34,.2)!important;color:#141822!important;width:auto!important;white-space:nowrap}`,
      `${B} .lg-btn--malm{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;color:#fff!important;border-color:#000!important}`,
      `${B} .lg-btn[disabled]{opacity:.45}`,
      `${B} .lg-bukur{overflow:auto;padding:0 12px 12px;min-height:220px}`,
      `${B} .lg-rod{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:10px 2px;border-bottom:1px solid #e4e8ef}`,
      `${B} .lg-rod input[type=checkbox]{width:22px;height:22px}`,
      `${B} .lg-nafn{font-weight:700;overflow-wrap:anywhere}`,
      `${B} .lg-tolur{grid-column:2;font-family:${MONO};font-size:12.5px;color:#3a4250}`,
      `${B} .lg-inn{grid-row:1/3;grid-column:3;display:flex;flex-direction:column;align-items:flex-end;gap:2px;font-family:${MONO};font-size:11px;text-transform:uppercase;color:#3a4250}`,
      `${B} .lg-inn input{width:84px;height:44px;font-size:18px;font-weight:700;text-align:right;border:1px solid rgba(20,24,34,.2);border-radius:8px;padding:0 8px;background:#fff;color:#141822}`,
      `${B} .lg-fotur{display:flex;gap:10px;justify-content:flex-end;align-items:center;flex-wrap:wrap;padding:10px 14px;border-top:1px solid #cfd5df;background:#eef1f6}`,
      `${B} .lg-fotur span{margin-right:auto;font-size:13px}`,
      `${B} .lg-tomt{padding:24px 4px;color:#3a4250}`,
    ].join('\n');
    document.head.appendChild(s);
  }

  function talning() {
    const n = _bak.querySelectorAll('input[data-lg-val]:checked').length;
    const b = _bak.querySelector('[data-lg-vista]');
    b.disabled = !n;
    b.textContent = `Vista ${n} valin`;
  }

  function loka() { if (_bak) { _bak.remove(); _bak = null; } }

  async function opna(vorur, vista) {
    loka();
    stilar();
    _bak = document.createElement('div');
    _bak.id = '_lag';
    _bak.innerHTML = `<div class="lg-spj" role="dialog" aria-modal="true" aria-label="Lágmörk">
      <div class="lg-haus"><div><b>Lágmörk söluvara</b><small>Tillaga: um einn mánuður af sölu (30 daga eða þriðjungur 90 daga)</small></div><button type="button" class="lg-btn" data-lg-loka>Loka</button></div>
      <div class="lg-bukur"><div class="lg-tomt">Sæki söluna…</div></div>
      <div class="lg-fotur"><span>★ kviknar sjálft þegar magnið er við eða undir lágmarkinu.</span><button type="button" class="lg-btn lg-btn--malm" data-lg-vista disabled>Vista 0 valin</button></div>
    </div>`;
    _bak.addEventListener('click', async (e) => {
      if (e.target === _bak || e.target.closest('[data-lg-loka]')) { loka(); return; }
      const v = e.target.closest('[data-lg-vista]');
      if (!v || v.disabled) return;
      const breytingar = [..._bak.querySelectorAll('.lg-rod')].filter((r) => r.querySelector('[data-lg-val]').checked).map((r) => {
        const t = String(r.querySelector('[data-lg-gildi]').value || '').trim();
        return { id: Number(r.dataset.id), lagmark: t === '' ? null : Math.max(0, Math.round(Number(t))) };
      }).filter((b) => b.lagmark === null || Number.isFinite(b.lagmark));
      v.disabled = true;
      const ok = await vista(breytingar);
      if (ok) { toast(`✓ Lágmark vistað á ${breytingar.length} vörur`); loka(); } else v.disabled = false;
    });
    _bak.addEventListener('input', (e) => {
      if (e.target.matches('[data-lg-gildi]')) e.target.closest('.lg-rod').querySelector('[data-lg-val]').checked = true;
      talning();
    });
    _bak.addEventListener('change', talning);
    document.body.appendChild(_bak);

    const bukur = _bak.querySelector('.lg-bukur');
    let solur;
    try { solur = await saekjaSolur(); }
    catch (err) { if (_bak) bukur.innerHTML = `<div class="lg-tomt">Salan náðist ekki (${esc(err.message)}) — engin tillaga án hennar.</div>`; return; }
    if (!_bak) return;
    const selt = seltSidan(solur, vorur, Date.now());
    const radir = vorur.map((v) => ({ v, x: selt.get(Number(v.id)) })).filter((r) => r.x && r.x.s90 > 0)
      .sort((a, b) => b.x.s90 - a.x.s90);
    bukur.innerHTML = radir.length ? radir.map(({ v, x }) => {
      const till = tillaga(x.s30, x.s90);
      const gildi = v.lagmark != null ? v.lagmark : till;
      return `<label class="lg-rod" data-id="${v.id}">
        <input type="checkbox" data-lg-val${v.lagmark == null && till > 0 ? ' checked' : ''} aria-label="Velja ${esc(v.nafn)}">
        <span class="lg-nafn">${esc(v.nafn)}</span>
        <span class="lg-inn">lágmark<input type="number" min="0" step="1" inputmode="numeric" data-lg-gildi value="${gildi}"></span>
        <span class="lg-tolur">á lager ${v.magn == null ? 'ótalið' : v.magn} · selt 30 d. ${x.s30} · 90 d. ${x.s90} · tillaga ${till}${v.lagmark != null ? ' · nú ' + v.lagmark : ''}</span>
      </label>`;
    }).join('') : '<div class="lg-tomt">Engin söluvara hefur selst síðustu 90 daga.</div>';
    talning();
  }

  window.LagmarkTillaga = { opna, loka, seltSidan, tillaga };
})();
