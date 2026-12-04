/* === TEIKNING: SAMANBROT Í TÆKI-FLIPANUM (542) ===================================================
 *
 * Agnar 29.11.2026 (skjámynd úr síma, rauðar útstrikanir yfir allt milli kortsins og tækjaspjaldanna): „Óþolandi mikið troðið á
 * skjáinn. Setja collapse á einhverja staði…".
 *
 * Þrír hlutar Tæki-flipans fá haus með ▾ / ▸ sem fellir þá saman:
 *   staerd  — „Stærð tækis" (sleðinn, #fp-stimpil-staerd-wrap · sést í öllum flipum)
 *   nytt    — „Nýtt óskráð og talning" (#fp-bunadur + #fp-pn-tolur · aðeins Tæki-flipi; Búnaður-flipinn er ósnertur)
 *   oskrad  — „Óskráð · N" (kassinn #fp-pn-oskrad, sem 483 teiknar; haus hans er smellanlegur)
 * Valið merki (#fp-merki-adgerd) og tækjaspjöldin fellast ALDREI — þau eru verkfærin.
 *
 * Sjálfgefið: á síma (fp-simi) eru allir þrír felldir, annars aðeins „Stærð". Valið er vistað á ÞJÓNINN (AppSettings
 * `teikning_samanbrot`, 1 = fellt) — engin stilling bara á einu tæki (15.10.2026) — og gildir því í síma, spjaldtölvu og tölvu.
 * Aðeins útlit: hlutirnir eru faldir með CSS-klasa á #modal-floorplan, engu er eytt og engin gögn skrifuð nema þetta val.
 * ================================================================================================= */
(() => {
  if (window.__teiknSamanbrot542) return;
  window.__teiknSamanbrot542 = true;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'teikning_samanbrot';
  const HLUTAR = [
    { k: 'staerd', id: '_sb-staerd', nafn: 'Stærð tækis', fyrir: 'fp-stimpil-staerd-wrap', adeinsTaeki: false },
    { k: 'nytt', id: '_sb-nytt', nafn: 'Nýtt óskráð og talning', fyrir: 'fp-bunadur', adeinsTaeki: true }
  ];
  const stada = {};   // val sem er á leiðinni til þjónsins: { staerd: 1, … }

  const modal = () => document.getElementById('modal-floorplan');
  function vistad() { try { const s = window.AppSettings && AppSettings.get(KEY); return (s && typeof s === 'object') ? s : {}; } catch (_) { return {}; } }
  function lokad(k, simi) {
    if (k in stada) return !!stada[k];
    const v = vistad()[k];
    if (v === 0 || v === 1) return v === 1;
    return k === 'staerd' ? true : !!simi;      // sjálfgefið: stærðarsleðinn alltaf felldur, hitt aðeins á síma
  }
  function vista(k, fellt) {
    stada[k] = fellt ? 1 : 0;
    ensure();
    try {
      const p = window.AppSettings && AppSettings.save && AppSettings.save({ [KEY]: { [k]: fellt ? 1 : 0 } });
      if (p && p.then) p.then(ok => { if (ok) delete stada[k]; }, () => {});
    } catch (_) {}
  }

  function still() {
    if (document.getElementById('_sb-css')) return;
    const st = document.createElement('style'); st.id = '_sb-css';
    st.textContent = ''
      + '.sb-hd{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;height:34px;margin:0 0 6px;padding:0 10px;border-radius:8px;'
      + 'border:1px solid rgba(255,255,255,.14)!important;background:rgba(255,255,255,.05)!important;color:#d9b762!important;cursor:pointer;text-align:left;'
      + 'font:700 10.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace!important;letter-spacing:.14em;text-transform:uppercase;-webkit-tap-highlight-color:transparent}'
      + '.sb-hd i{font-style:normal;font-size:12px;width:12px;flex:none}'
      + '.sb-hd small{margin-left:auto;font:600 11px/1 system-ui,sans-serif;letter-spacing:0;text-transform:none;color:#b9bfc9}'
      + '#modal-floorplan.fp-simi .sb-hd{height:40px}'
      + '#modal-floorplan:not(.fp-pn-taeki) #_sb-nytt{display:none!important}'
      + '#modal-floorplan.sb-l-staerd #fp-stimpil-staerd-wrap{display:none!important}'
      + '#modal-floorplan.fp-pn-taeki.sb-l-nytt #fp-bunadur,#modal-floorplan.fp-pn-taeki.sb-l-nytt #fp-pn-tolur{display:none!important}'
      + '#modal-floorplan.sb-l-oskrad #fp-pn-oskrad .r{display:none!important}'
      + '#fp-pn-oskrad .hd{cursor:pointer;-webkit-tap-highlight-color:transparent}'
      + '#fp-pn-oskrad .hd>span::before{content:"\\25BE\\2002";color:#d9b762}'
      + '#modal-floorplan.sb-l-oskrad #fp-pn-oskrad .hd>span::before{content:"\\25B8\\2002"}'
      + '#modal-floorplan.fp-simi #fp-pn-oskrad .hd{min-height:38px}';
    (document.head || document.documentElement).appendChild(st);
  }

  function ensure() {
    const m = modal();
    if (!m || !m.classList.contains('open')) return;
    still();
    const simi = m.classList.contains('fp-simi');
    HLUTAR.forEach(h => {
      const mark = document.getElementById(h.fyrir);
      if (!mark || !mark.parentNode) return;
      let hd = document.getElementById(h.id);
      if (!hd) {
        hd = document.createElement('button');
        hd.type = 'button'; hd.id = h.id; hd.className = 'sb-hd'; hd.dataset.sb = h.k;
        hd.innerHTML = '<i></i><span>' + esc(h.nafn) + '</span><small></small>';
      }
      if (hd.nextElementSibling !== mark) mark.parentNode.insertBefore(hd, mark);
      const f = lokad(h.k, simi);
      const ar = hd.firstChild; const t = f ? '▸' : '▾';
      if (ar.textContent !== t) ar.textContent = t;
      if (hd.getAttribute('aria-expanded') !== String(!f)) hd.setAttribute('aria-expanded', String(!f));
      if (h.k === 'staerd') {
        const v = document.getElementById('fp-stimpil-staerd-val'); const sm = hd.lastChild;
        const tx = v ? v.textContent : '';
        if (sm.textContent !== tx) sm.textContent = tx;
      }
    });
    ['staerd', 'nytt', 'oskrad'].forEach(k => {
      const f = lokad(k, simi);
      if (m.classList.contains('sb-l-' + k) !== f) m.classList.toggle('sb-l-' + k, f);
    });
  }

  document.addEventListener('click', e => {
    const t = e.target; if (!t || !t.closest) return;
    const hd = t.closest('.sb-hd');
    const m = modal(); if (!m) return;
    const simi = m.classList.contains('fp-simi');
    if (hd && m.contains(hd)) { e.preventDefault(); const k = hd.dataset.sb; vista(k, !lokad(k, simi)); return; }
    const oh = t.closest('#fp-pn-oskrad .hd');
    if (oh && !t.closest('button')) { e.preventDefault(); vista('oskrad', !lokad('oskrad', simi)); }
  }, true);

  let _q = 0;
  const obs = new MutationObserver(() => { if (_q) return; _q = requestAnimationFrame(() => { _q = 0; ensure(); }); });
  function start() {
    const m = modal();
    if (!m) { setTimeout(start, 1500); return; }
    obs.observe(m, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    ensure();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  try { if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(() => ensure()); } catch (_) {}

  window.TeiknSamanbrot = { ensure, lokad: k => { const m = modal(); return lokad(k, !!(m && m.classList.contains('fp-simi'))); }, version: '542' };
})();
