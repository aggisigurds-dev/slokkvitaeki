/* === TEYA Á MÓTI BANKANUM (576) — 16.12.2026, Verkefnalisti 12ba9ff2 ===
   Kort í Kröfu yfirliti: hver söludagur posans á móti því sem Teya lagði inn á bankareikninginn.
   Gögnin og stemmingin koma frá Brunahólfi (/api/teya-banki, lesaðeins; bankataflan er ekki lesin úr vafranum — 514 bætir
   innskráningartókanum á kallið). 166 kallar TeyaBanki.setja(main) eftir hverja teikningu; svarið er geymt í 5 mín. */
(() => {
  if (window.TeyaBanki) return;
  const SLOD = 'https://brunaholf.netlify.app/api/teya-banki';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = n => (n < 0 ? '−' : '') + String(Math.abs(Math.round(+n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr';
  const dm = d => d ? d.slice(8, 10) + '.' + d.slice(5, 7) : '—';
  let _gogn = null, _sott = 0, _bid = null, _opid = false;

  function stutt(y) {
    if (!y) return 'sæki…';
    if (y.villa) return 'náðist ekki í bankastöðuna';
    if (y.vantar > 0) return '⚠ vantar ' + kr(y.vantar) + ' í banka';
    return '✓ stemmir, bankagögn til ' + dm(y.bankTil) + (y.bidur ? ' · ' + kr(y.bidur) + ' bíða' : '');
  }
  function stada(r) {
    if (r.stada === 'greitt') return '<span style="color:#14532d">✓ ' + dm(r.greitt_dags) + '</span>';
    if (r.stada === 'bidur') return '<span style="color:#475569">bíður banka</span>';
    return '<b style="color:#991b1b">vantar ' + kr(r.vantar) + '</b>';
  }
  function efni() {
    const g = _gogn;
    if (!g) return '<div style="padding:10px 0;color:#475569">Sæki…</div>';
    if (g.villa) return '<div style="padding:10px 0;color:#991b1b">Náði ekki í bankastöðuna (' + esc(g.villa) + '). Endurhlaðið síðuna og reynið aftur.</div>';
    const y = g.yfirlit;
    const lina = (heiti, v) => '<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;border-bottom:1px solid #e2e8f0"><span style="color:#475569">' + heiti + '</span><b style="white-space:nowrap">' + v + '</b></div>';
    // Engin <table>: 00-legacy bætir tækja-stöðuvali (sem SKRIFAR í uttaeki) á hverja töflu með „Staða“-dálk.
    const rod = (a, b, c, d, haus) => '<div style="display:grid;grid-template-columns:54px 1fr 1fr 1fr;gap:6px;padding:5px 0;border-bottom:1px solid #e2e8f0;text-align:right' + (haus ? ';font-size:11px;font-weight:700;color:#475569' : '') + '"><span style="text-align:left">' + a + '</span><span>' + b + '</span><span>' + c + '</span><span>' + d + '</span></div>';
    const radir = rod('Dagur', 'Posi', 'Í banka', 'Greitt', true) + g.dagar.map(r => rod(dm(r.d), kr(r.sala), kr(r.lagt), stada(r))).join('');
    return '<div style="max-width:420px;margin:8px 0 12px">' +
        lina('Sala á posa ' + dm(y.fra) + ' – ' + dm(y.til), kr(y.sala)) + lina('Þóknun Teya', kr(-y.thoknun)) + lina('Posaleiga dregin af uppgjöri', kr(-y.posaleiga)) +
        (y.endurgreitt ? lina('Endurgreiðslur', kr(-y.endurgreitt)) : '') + lina('Komið inn á bankareikning', kr(y.lagt - y.umfram)) + lina('Bíður (bankagögn ná til ' + dm(y.bankTil) + ')', kr(y.bidur)) +
        lina('Vantar', kr(y.vantar)) + (y.umfram ? lina('Lagt inn umfram söluna', kr(y.umfram)) : '') +
      '</div>' +
      '<div style="max-width:520px;font-size:12.5px;font-variant-numeric:tabular-nums">' + radir + '</div>';
  }
  function teikna() {
    document.querySelectorAll('._teya-banki').forEach(el => {
      el.querySelector('._teya-stutt').textContent = stutt(_gogn && (_gogn.villa ? _gogn : _gogn.yfirlit));
      el.querySelector('._teya-efni').innerHTML = efni();
    });
  }
  function saekja() {
    if (_bid) return _bid;
    if (_gogn && !_gogn.villa && Date.now() - _sott < 300000) return Promise.resolve(_gogn);
    _bid = fetch(SLOD, { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(e => ({ villa: String((e && e.message) || e) }))
      .then(j => { _gogn = j; _sott = Date.now(); _bid = null; teikna(); return j; });
    return _bid;
  }
  function setja(main) {
    const host = main && (main.querySelector('.app-main') || main);
    if (!host || host.querySelector('._teya-banki')) return;
    const el = document.createElement('details');
    el.className = '_teya-banki';
    el.open = _opid;
    el.style.cssText = 'margin:14px 0;padding:0 14px;background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:9px';
    el.innerHTML = '<summary style="cursor:pointer;padding:12px 0;min-height:20px;font-weight:700;font-size:14px;color:#0f172a">💳 Teya: posinn á móti bankanum — <span class="_teya-stutt" style="font-weight:600;color:#334155"></span></summary><div class="_teya-efni" style="padding-bottom:12px;overflow-x:auto"></div>';
    el.addEventListener('toggle', () => { _opid = el.open; });
    host.appendChild(el);
    teikna();
    saekja();
  }
  window.TeyaBanki = { setja };
})();
