/* === HRÁTT STÓLPA-YFIRLIT Í HREYFINGARLISTA (582) — 20.12.2026, beiðni #192/#195/#202/#203 ===
   Agnar: "er hægt að segja þarna inn Hráa innsogs yfirlit..." → "bæti Stólpa-listanum 2025/2026 inn í
   Hreyfingarlistann fyrst?" → "Mátt nú alveg setja leitarglugga, og filtera... en teya er ekki komið þarna,,
   bara stólpi" → "og auðvitað sorter á alla coloms".
   Sjálfstæð, lesaðeins yfirlögn: hnappur í haus Hreyfingarlistans opnar modal sem sækir /api/stolpi-hratt
   (ADMIN-gáttað, GET-only, skrifar ekkert). Engin breyting á 167-hreyfingarlisti.js sjálfu — MutationObserver
   finnur hausinn og bætir hnappnum við, svo núverandi skjástöðugleiki (Stodugt.vernda) raskast ekki.
   ⚠️ ALDREI <table> hér: 00-legacy.js (línur ~2886-2950) grípur HVERT <table> með „Staða"-haus og setur
   tækja-stöðufellilista (Virkt/Í geymslu/Ónýtt, sem SKRIFAR í uttaeki) ofan í dálkinn — vörnin þar sleppir
   aðeins röðum þar sem dálkur 0 er R-tala, dagsetning eða tími; „108309" (bert reikningsnúmer) smýgur í
   gegn og kallaði fram „Virkt ▾" yfir allan listann (mælt 20.12.2026, beiðni #202). Þess vegna er taflan
   hér CSS-grid af <div>-um, nákvæmlega eins og 576-teya-banki.js gerir — sami lekinn, sama vörnin.
   Teya er EKKI hér: teya_faerslur (stakar kortafærslur) er enn tóm taflan, n8n-innflutningurinn er ekki
   kveiktur (sjá svar í spjalli 20.12.2026) — ekkert að birta fyrr en það er gert, ekki gleymska. */
(() => {
  if (window.StolpiHratt) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = n => Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr';
  const dm = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1] : '—'; };
  let _modal = null, _cache = new Map(), _arListi = null, _ar = null;
  let _sort = { key: 'dags', dir: -1 }, _q = '';

  const COLS = [
    { key: 'reikn_nr', label: 'Reikn.nr', w: '90px', get: r => r.reikn_nr, cmp: (a, b) => Number(a.reikn_nr) - Number(b.reikn_nr) },
    { key: 'dags', label: 'Dags.', w: '90px', get: r => dm(r.dags), cmp: (a, b) => String(a.dags || '').localeCompare(String(b.dags || '')) },
    { key: 'nafn', label: 'Nafn', w: 'minmax(140px,1fr)', get: r => esc(r.nafn), cmp: (a, b) => String(a.nafn || '').localeCompare(String(b.nafn || ''), 'is') },
    { key: 'kt', label: 'Kt', w: '110px', get: r => esc(r.kt || '—'), cmp: (a, b) => String(a.kt || '').localeCompare(String(b.kt || '')) },
    { key: 'upphaed', label: 'Upphæð', w: '100px', align: 'right', get: r => kr(r.upphaed), cmp: (a, b) => (Number(a.upphaed) || 0) - (Number(b.upphaed) || 0) },
    { key: 'stada', label: 'Staða', w: '120px', get: r => skrautStada(r.stada), cmp: (a, b) => String(a.stada || '').localeCompare(String(b.stada || '')) },
    { key: 'greitt_dags', label: 'Greitt', w: '90px', get: r => dm(r.greitt_dags), cmp: (a, b) => String(a.greitt_dags || '').localeCompare(String(b.greitt_dags || '')) },
  ];
  const GRID = COLS.map(c => c.w).join(' ');

  function skrautStada(s) {
    const t = String(s || '').toLowerCase();
    if (t.includes('greitt')) return '<span style="color:#14532d;font-weight:600">' + esc(s) + '</span>';
    if (t.includes('cancel') || t.includes('ógilt')) return '<span style="color:#64748b">' + esc(s) + '</span>';
    return '<span style="color:#991b1b;font-weight:600">' + esc(s || '—') + '</span>';
  }

  function opnaModal() {
    if (_modal) { _modal.style.display = 'flex'; return; }
    _modal = document.createElement('div');
    _modal.id = '_stolpi-hratt-modal';
    _modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:flex-start;justify-content:center;padding:4vh 16px;overflow:auto';
    _modal.innerHTML = `
      <div style="background:#fff;border-radius:14px;max-width:1020px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.35);font:14px/1.4 system-ui,sans-serif;color:#0f172a">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #e2e8f0;flex-wrap:wrap">
          <div>
            <div style="font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#92400e">HRÁTT · BEINT ÚR STÓLPA</div>
            <h2 style="margin:2px 0 0;font-size:19px">Stólpa-reikningalisti</h2>
          </div>
          <button id="_sh-close" type="button" style="border:0;background:#f1f5f9;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:16px">✕</button>
        </div>
        <div style="padding:12px 20px;display:flex;gap:10px;align-items:center;border-bottom:1px solid #e2e8f0;flex-wrap:wrap">
          <div id="_sh-ar-bar">Sæki ár…</div>
          <input id="_sh-q" type="text" placeholder="Leita — nafn, kt, reikn.nr …" style="flex:1;min-width:160px;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;font:inherit">
        </div>
        <div id="_sh-body" style="padding:0 20px 20px;max-height:62vh;overflow:auto">Sæki…</div>
        <div style="padding:10px 20px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b">
          Lesið beint úr <code>stolpi_reikningar</code> — ekkert flokkað, ekkert skrifað. Ekki sama og Bókhald (#bokhalds-yfirlit). Teya (stakar kortafærslur) er ekki tengt enn.
        </div>
      </div>`;
    document.body.appendChild(_modal);
    _modal.addEventListener('click', e => { if (e.target === _modal) _modal.style.display = 'none'; });
    _modal.querySelector('#_sh-close').addEventListener('click', () => { _modal.style.display = 'none'; });
    _modal.querySelector('#_sh-q').addEventListener('input', e => { _q = e.target.value.trim().toLowerCase(); teikna(); });
    saekjaAr();
  }

  async function saekjaAr() {
    const bar = _modal.querySelector('#_sh-ar-bar');
    try {
      const r = await fetch('/api/stolpi-hratt', { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok || d.error) throw new Error(d.error || ('HTTP ' + r.status));
      _arListi = d.ar_til_boda || [];
      if (!_arListi.length) { bar.innerHTML = '<span style="color:#64748b">Engin ár fundust.</span>'; return; }
      bar.innerHTML = 'Ár: ' + _arListi.map((a, i) => `<button class="_sh-ar-btn" data-ar="${a}" type="button" style="border:1px solid #cbd5e1;background:${i === 0 ? '#0f172a' : '#fff'};color:${i === 0 ? '#fff' : '#0f172a'};border-radius:8px;padding:5px 12px;margin-right:6px;cursor:pointer;font-weight:600">${a}</button>`).join('');
      bar.querySelectorAll('._sh-ar-btn').forEach(b => b.addEventListener('click', () => veljaAr(Number(b.dataset.ar), bar)));
      veljaAr(_arListi[0], bar);
    } catch (e) {
      bar.innerHTML = '<span style="color:#991b1b">Náði ekki í árslistann: ' + esc(e.message) + '</span>';
    }
  }

  function veljaAr(ar, bar) {
    _ar = ar; _q = '';
    const q = _modal.querySelector('#_sh-q'); if (q) q.value = '';
    bar.querySelectorAll('._sh-ar-btn').forEach(b => {
      const on = Number(b.dataset.ar) === ar;
      b.style.background = on ? '#0f172a' : '#fff'; b.style.color = on ? '#fff' : '#0f172a';
    });
    saekjaAr_fyrir(ar);
  }

  async function saekjaAr_fyrir(ar) {
    const body = _modal.querySelector('#_sh-body');
    body.innerHTML = '<div style="padding:24px;text-align:center;color:#64748b">Sæki ' + ar + '…</div>';
    try {
      let d = _cache.get(ar);
      if (!d) {
        const r = await fetch('/api/stolpi-hratt?ar=' + ar, { cache: 'no-store' });
        d = await r.json();
        if (!r.ok || d.error) throw new Error(d.error || ('HTTP ' + r.status));
        _cache.set(ar, d);
      }
      teikna();
    } catch (e) {
      body.innerHTML = '<div style="padding:24px;text-align:center;color:#991b1b">Náði ekki í ' + ar + ': ' + esc(e.message) + '</div>';
    }
  }

  function sortArrow(key) {
    if (_sort.key !== key) return '<span style="opacity:.25">↕</span>';
    return _sort.dir === 1 ? '↑' : '↓';
  }

  function teikna() {
    const body = _modal.querySelector('#_sh-body');
    const d = _cache.get(_ar);
    if (!d) return;
    let rodir = d.rodir;
    if (_q) {
      rodir = rodir.filter(r =>
        String(r.nafn || '').toLowerCase().includes(_q) ||
        String(r.kt || '').toLowerCase().includes(_q) ||
        String(r.reikn_nr || '').toLowerCase().includes(_q)
      );
    }
    const col = COLS.find(c => c.key === _sort.key);
    rodir = rodir.slice().sort((a, b) => _sort.dir * col.cmp(a, b));

    if (!rodir.length) {
      body.innerHTML = `<div style="padding:8px 0 10px;font-size:12.5px;color:#475569">${d.fjoldi} reikningar · samtals <b>${kr(d.samtals)}</b> · mælt ${new Date(d.maelt_at).toLocaleString('is-IS', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}</div>
        <div style="padding:24px;text-align:center;color:#64748b;font-style:italic">${_q ? 'Ekkert fannst fyrir „' + esc(_q) + '".' : 'Engir reikningar fundust fyrir ' + _ar + '.'}</div>`;
      return;
    }

    const head = '<div style="display:grid;grid-template-columns:' + GRID + ';gap:6px;position:sticky;top:0;background:#fff;border-bottom:2px solid #e2e8f0;padding-bottom:6px">' +
      COLS.map(c => `<button type="button" class="_sh-th" data-key="${c.key}" style="all:unset;cursor:pointer;text-align:${c.align === 'right' ? 'right' : 'left'};font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b;display:flex;gap:4px;align-items:center;${c.align === 'right' ? 'justify-content:flex-end' : ''}">${c.label} ${sortArrow(c.key)}</button>`).join('') +
      '</div>';
    const rows = rodir.map(r =>
      '<div style="display:grid;grid-template-columns:' + GRID + ';gap:6px;padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px">' +
      COLS.map(c => `<div style="${c.align === 'right' ? 'text-align:right;font-variant-numeric:tabular-nums' : 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap'}">${c.get(r)}</div>`).join('') +
      '</div>'
    ).join('');

    body.innerHTML = `<div style="padding:8px 0 10px;font-size:12.5px;color:#475569">${rodir.length === d.fjoldi ? d.fjoldi : rodir.length + ' af ' + d.fjoldi} reikningar${_q ? ' (síað)' : ''} · samtals <b>${kr(d.samtals)}</b> · mælt ${new Date(d.maelt_at).toLocaleString('is-IS', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}</div>${head}${rows}`;
    body.querySelectorAll('._sh-th').forEach(b => b.addEventListener('click', () => {
      const key = b.dataset.key;
      _sort = _sort.key === key ? { key, dir: -_sort.dir } : { key, dir: 1 };
      teikna();
    }));
  }

  function setjaHnapp() {
    const tol = document.querySelector('.hl2-tol');
    if (!tol || tol.querySelector('._sh-open')) return;
    const btn = document.createElement('button');
    btn.className = '_sh-open hl2-malm'; btn.type = 'button';
    btn.title = 'Hrátt yfirlit beint úr Stólpa (2025, 2026, …) — lesaðeins';
    btn.textContent = 'Hrátt Stólpi';
    btn.addEventListener('click', opnaModal);
    const csv = tol.querySelector('._hr-csv');
    if (csv) tol.insertBefore(btn, csv); else tol.appendChild(btn);
  }

  // 24.12.2026: aðeins sýnin sem ber takkastikuna (167) er vöktuð, ekki öll síðan. 167 býr sýnina til við ræsingu og skiptir sjálf yfir í
  // hana (view-shown berst ekki þaðan), svo beðið er stutt eftir hnútnum í stað þess að treysta á atburðinn.
  let _vaktad = null, _leit = 0;
  function vakta() {
    const v = document.getElementById('view-hreyfingarlisti');
    if (!v) { if (_leit++ < 60) setTimeout(vakta, 500); return; }
    if (v === _vaktad) return;
    _vaktad = v;
    new MutationObserver(setjaHnapp).observe(v, { childList: true, subtree: true });
    setjaHnapp();
  }
  vakta();
  window.StolpiHratt = { opnaModal };
})();
