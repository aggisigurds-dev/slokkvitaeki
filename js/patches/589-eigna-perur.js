/* === EIGNAPERUR (589) ========================================================
 * Agnar 27.12.2026: „langar síðan nýtt box svipað og árskassarnir. Svona aðallega fyrir mig að fylgjast með. Með 4-6
 * perum í litla boxinu … sýnir hvort eignin sé með teikningar, búnaðarmerki á teikningu, búnaðargreiningu, ítarlegri greiningu."
 *
 * Lítill kassi með sex perum við nafn staðarins á Ársskoðun (Listi · Minispjöld · Spjöld). Perurnar lesa SÖMU dálka og
 * línurnar í „Heilleiki kúnnaskrár" á Þjónustuborðinu (v_heilleiki_kunnaskra_radir), svo tölurnar geta ekki rekið í sundur.
 * Kassinn er hluti af röðinni frá 153 (EignaPerur.html) og er alltaf jafn stór: aðeins litur perunnar breytist þegar
 * gögnin lenda — ekkert hoppar. Rauð pera = síðasta skýrsla nefnir ANNAÐ hús en skráða heimilisfangið. Les aðeins.
 * ============================================================================ */
(() => {
  'use strict';
  if (window.EignaPerur) return;
  const PERUR = [
    ['teikningar_haedir', 'Teikningar'],
    ['bunadur_merktur', 'Búnaður merktur á teikningu'],
    ['bunadargreining', 'Búnaðargreining'],
    ['byggingarupplysingar', 'Ítarleg greining fasteignar'],
    ['husmynd', 'Mynd af húsinu'],
    ['heimilisfang_passar', 'Heimilisfang passar við skýrslu'],
  ];
  const FERSKT = 5 * 60 * 1000;
  let kort = null, annad = {}, lofa = null, kl = 0;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const klasi = (r, k) => !r ? 'o' : r[k] ? 'g' : (k === 'heimilisfang_passar' && annad[r.id] ? 'r' : 'n');
  function lysing(r) {
    if (!r) return 'Staða eignar: sæki gögn';
    return PERUR.map(p => (r[p[0]] ? '✓ ' : '– ') + p[1]).join('\n') +
      (!r.heimilisfang_passar && annad[r.id] ? '\n⚠ ' + annad[r.id] : '');
  }
  const get = id => (kort && kort[String(id)]) || null;
  function html(id) {
    const r = get(id), t = esc(lysing(r));
    return '<span class="_ep6" data-ep="' + esc(id) + '" role="img" title="' + t + '" aria-label="' + t + '">' +
      PERUR.map(p => '<i class="' + klasi(r, p[0]) + '"></i>').join('') + '</span>';
  }
  // Uppfærir perurnar á sínum stað — sami hnútur, sama stærð.
  function mala() {
    document.querySelectorAll('#view-arsskodun ._ep6[data-ep]').forEach(el => {
      const r = get(el.dataset.ep), t = lysing(r);
      if (el.title !== t) { el.title = t; el.setAttribute('aria-label', t); }
      PERUR.forEach((p, i) => { const n = el.children[i], k = klasi(r, p[0]); if (n && n.className !== k) n.className = k; });
    });
  }
  function hlada() {
    if (lofa && Date.now() - kl < FERSKT) return lofa;
    const sb = window.DB && DB.sb;
    if (!sb) return Promise.resolve(null);
    kl = Date.now();
    lofa = Promise.all([
      sb.from('v_heilleiki_kunnaskra_radir').select('id,heimilisfang,' + PERUR.map(p => p[0]).join(',')).limit(1000),
      sb.from('heimilisfang_sannreynt').select('fyrirtaeki_id,heimilisfang_skrad,skyring').eq('nidurstada', 'misraemi').limit(1000),
    ]).then(([a, b]) => {
      if (!a || a.error || !a.data) throw new Error((a && a.error && a.error.message) || 'ekkert svar');
      const m = {}; a.data.forEach(r => { m[String(r.id)] = r; });
      const x = {}; ((b && b.data) || []).forEach(r => { const f = m[String(r.fyrirtaeki_id)]; if (f && f.heimilisfang === r.heimilisfang_skrad) x[f.id] = r.skyring || 'Skýrslan nefnir annað hús'; });
      kort = m; annad = x; mala(); return m;
    }).catch(e => { console.warn('[589] eignaperur:', e && e.message); lofa = null; return null; });
    return lofa;
  }

  const V = '#view-arsskodun ', P = ':not(#_ep_a):not(#_ep_b):not(#_ep_c):not(#_ep_d):not(#_ep_e):not(#_ep_f):not(#_ep_g):not(#_ep_h):not(#_ep_i):not(#_ep_j):not(#_ep_k)';
  const K = V + '._ep6' + P;
  const css = [
    K + '{float:right;display:inline-grid!important;grid-template-columns:repeat(6,6px);gap:3px;box-sizing:border-box;margin:1px 2px 0 4px;padding:4px;border-radius:5px;background:linear-gradient(180deg,#2a2e36,#14161b);border:1px solid #0b0c0f;box-shadow:inset 0 1px 0 rgba(255,255,255,.12);line-height:0;vertical-align:middle}',
    K + '>i{display:block;width:6px;height:6px;border-radius:50%;box-sizing:border-box;background:#4a505c;border:1px solid #6b7280}',
    K + '>i.o{background:transparent;border-color:#4a505c}',
    K + '>i.g{background:radial-gradient(circle at 35% 30%,#b6ffd6,#2fc973 55%,#0f7a3e);border-color:#0b5a2c;box-shadow:0 0 3px rgba(60,225,135,.85)}',
    K + '>i.r{background:radial-gradient(circle at 35% 30%,#ffd0c8,#ef4335 55%,#8f1710);border-color:#7a120c;box-shadow:0 0 3px rgba(255,90,70,.9)}',
    // Listi: kassinn stendur við hlið kennitölunnar (hún er display:block, svo hann er dreginn upp að henni)
    'html:not(.ars-spjold):not(.ars-mini-capable) body ' + V + '._kt+._ep6' + P + '{margin-top:-15px}',
    // Listi í síma: dálkurinn er mjór — tvær raðir af þremur, annars leggst kassinn á kennitöluna
    'html.ars-mini-capable:not(.ars-spjold) body ' + K + '{grid-template-columns:repeat(3,5px);gap:2px;padding:2px 3px;margin:-16px 0 0 2px}',
    'html.ars-mini-capable:not(.ars-spjold) body ' + K + '>i{width:5px;height:5px}',
    // Minispjöld: kassinn situr milli nafns og ÁÆTL, tvær raðir svo nafnið haldi plássinu
    'html.ars-mini.ars-mini-capable body ' + K + '{float:none;flex:none;align-self:center;grid-template-columns:repeat(3,7px);margin:0}',
    'html.ars-mini.ars-mini-capable body ' + K + '>i{width:7px;height:7px}',
  ].join('\n');
  const st = document.createElement('style'); st.id = '_ep-589-css'; st.textContent = css; document.head.appendChild(st);

  window.EignaPerur = { html, get, hlada, PERUR };
  document.addEventListener('ars:render', () => { hlada(); });
})();
