/* === HRÁTT STÓLPA-YFIRLIT Í HREYFINGARLISTA (582) — 20.12.2026, beiðni #192/#195 ===
   Agnar: "er hægt að segja þarna inn Hráa innsogs yfirlit, td stólpa reikningalistann í heild fyrir 2026 og 2025" →
   "bæti Stólpa-listanum 2025/2026 inn í Hreyfingarlistann fyrst?" (hann valdi þetta skref).
   Sjálfstæð, lesaðeins yfirlögn: hnappur í haus Hreyfingarlistans opnar modal sem sækir /api/stolpi-hratt
   (ADMIN-gáttað, GET-only, skrifar ekkert). Engin breyting á 167-hreyfingarlisti.js sjálfu — MutationObserver
   finnur hausinn og bætir hnappnum við, svo núverandi skjástöðugleiki (Stodugt.vernda) raskast ekki. */
(() => {
  if (window.StolpiHratt) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = n => Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr';
  const dm = iso => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '.' + m[2] + '.' + m[1] : '—'; };
  let _modal = null, _cache = new Map(), _arListi = null;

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
      <div style="background:#fff;border-radius:14px;max-width:980px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.35);font:14px/1.4 system-ui,sans-serif;color:#0f172a">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #e2e8f0">
          <div>
            <div style="font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#92400e">HRÁTT · BEINT ÚR STÓLPA</div>
            <h2 style="margin:2px 0 0;font-size:19px">Stólpa-reikningalisti</h2>
          </div>
          <button id="_sh-close" type="button" style="border:0;background:#f1f5f9;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:16px">✕</button>
        </div>
        <div style="padding:12px 20px;display:flex;gap:8px;align-items:center;border-bottom:1px solid #e2e8f0" id="_sh-ar-bar">Sæki ár…</div>
        <div id="_sh-body" style="padding:0 20px 20px;max-height:62vh;overflow:auto">Sæki…</div>
        <div style="padding:10px 20px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b">
          Lesið beint úr <code>stolpi_reikningar</code> — ekkert flokkað, ekkert skrifað. Ekki sama og Bókhald (#bokhalds-yfirlit).
        </div>
      </div>`;
    document.body.appendChild(_modal);
    _modal.addEventListener('click', e => { if (e.target === _modal) _modal.style.display = 'none'; });
    _modal.querySelector('#_sh-close').addEventListener('click', () => { _modal.style.display = 'none'; });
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
      if (!d.rodir.length) { body.innerHTML = '<div style="padding:24px;text-align:center;color:#64748b;font-style:italic">Engir reikningar fundust fyrir ' + ar + '.</div>'; return; }
      const TH = 'padding:7px 10px;text-align:left;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#64748b;border-bottom:2px solid #e2e8f0;position:sticky;top:0;background:#fff';
      const TD = 'padding:7px 10px;border-bottom:1px solid #f1f5f9;white-space:nowrap';
      const rows = d.rodir.map(r => `<tr>
          <td style="${TD}">${esc(r.reikn_nr)}</td><td style="${TD}">${dm(r.dags)}</td>
          <td style="${TD};max-width:260px;overflow:hidden;text-overflow:ellipsis">${esc(r.nafn)}</td>
          <td style="${TD}">${esc(r.kt || '—')}</td>
          <td style="${TD};text-align:right;font-variant-numeric:tabular-nums">${kr(r.upphaed)}</td>
          <td style="${TD}">${skrautStada(r.stada)}</td>
          <td style="${TD}">${dm(r.greitt_dags)}</td>
        </tr>`).join('');
      body.innerHTML = `<div style="padding:8px 0 10px;font-size:12.5px;color:#475569">${d.fjoldi} reikningar · samtals <b>${kr(d.samtals)}</b> · mælt ${new Date(d.maelt_at).toLocaleString('is-IS', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })}</div>
        <table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr>
          <th style="${TH}">Reikn.nr</th><th style="${TH}">Dags.</th><th style="${TH}">Nafn</th><th style="${TH}">Kt</th>
          <th style="${TH};text-align:right">Upphæð</th><th style="${TH}">Staða</th><th style="${TH}">Greitt</th>
        </tr></thead><tbody>${rows}</tbody></table>`;
    } catch (e) {
      body.innerHTML = '<div style="padding:24px;text-align:center;color:#991b1b">Náði ekki í ' + ar + ': ' + esc(e.message) + '</div>';
    }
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

  new MutationObserver(setjaHnapp).observe(document.body, { childList: true, subtree: true });
  setjaHnapp();
  window.StolpiHratt = { opnaModal };
})();
