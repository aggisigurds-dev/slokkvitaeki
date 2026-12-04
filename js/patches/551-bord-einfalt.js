/* === 551 · EINFALT ÞJÓNUSTUBORÐ (Binni Firestarter, 04.12.2026) ===========================================
 *
 * Agnar 04.12.2026: „Hann þarf ekkert að hafa yfirsýn á sínu þjónustuborði.. bara dagatalið og punktarnir undir
 * því. Síðan checklist nr 3. Eða eitthvað checklisti sem virkar bara á hans account borði."
 *
 * GÖGN (engin ný tafla, ekkert skrifað héðan) — AppSettings, sett einu sinni fyrir Binna:
 *   thjonustubord5.by_staff.<nafn>.einfalt = true          ← kveikir á þessari sýn fyrir þetta borð
 *   thjonustubord5.by_staff.<nafn>.mode    = 'mitt'         ← persónulega vinnuborðið (engin mál, enginn Master)
 *   thjonustubord5.by_staff.<nafn>.mitt.first = ['dagskra','checklisti3']
 *   thjonustubord5.by_staff.<nafn>.flipi.mitt = 'dagskra+checklisti3'   ← Dagskráin yfir alla breiddina, listinn undir
 *   thjonustubord5.by_staff.<nafn>.dagskra_syn = 'Allir'   ← AÐALDAGATALIÐ: sameiginlegu reitirnir („punktarnir") og verk
 *                                                              allra. Agnar 04.12.2026: „fínt að dagatalið hans sé tengt við
 *                                                              aðal dagatalið svo allir sjá það" (var '<nafn>' = aðeins hans).
 *   skipulagsbord.by_staff.<nafn>.chk_opid.checklisti3 = true  ← Checklisti 3 er HANS listi (368 geymir hann per borð)
 *
 * HVENÆR: aðeins þegar borðið sem er opið (350 BordStarfsmadur) ber `einfalt` OG sá sem er innskráður heitir sama
 * fornafni. Agnar sem opnar borð Binna sér því allt borðið (og getur skipt um borð); Binni sjálfur sér bara sitt.
 * „Sýna allt borðið" neðst opnar fullt borð þar til appið er opnað aftur (aðeins í minni — enginn vafralykill, ekkert vistast).
 *
 * HVERNIG: eitt <style> inni í skuggarót 368 (stílar utan rótar ná ekki inn) og eigindið data-einfalt á hýslinum
 * #view-bord → :host([data-einfalt]) felur haus-tengla, „Ég er", flýtileiðir, hamastikuna, flipana og „Annað á
 * borðinu". Engin MutationObserver (regla 87): athugað við síðuskipti á borðið, borðaskipti og nýjar stillingar.
 * ============================================================================================================ */
(() => {
  if (window.__bordEinfalt551) return;
  window.__bordEinfalt551 = true;

  const VIEW_ID = 'view-bord', STYLE_ID = '_be551-css';
  let _fornafn = null;   // fornafn innskráðs notanda; null = ekki komið
  let _fullt = false;    // „Sýna allt borðið" smellt — gildir þar til appið er opnað aftur

  const P = (p) => { try { return window.AppSettings && AppSettings.path ? AppSettings.path(p) : null; } catch (_) { return null; } };
  const bordNafn = () => { try { return (window.BordStarfsmadur && BordStarfsmadur.get()) || ''; } catch (_) { return ''; } };
  const fullt = () => _fullt;

  function virkt() {
    const n = bordNafn();
    if (!n || !_fornafn || _fornafn !== n) return false;
    if (P('thjonustubord5.by_staff.' + n + '.einfalt') !== true) return false;
    // Aðeins í persónulega hamnum: sé haminum breytt (t.d. Agnar á borði Binna) birtist fullt borð með hamastikunni,
    // annars sæti Binni fastur í öðrum ham með stikuna falda.
    const m = P('thjonustubord5.by_staff.' + n + '.mode');
    if (m && m !== 'mitt') return false;
    return !fullt();
  }

  const CSS = [
    // Haus: aðeins titillinn og dagsetningin standa
    ':host([data-einfalt]) .head .t5-hl,:host([data-einfalt]) .head .meta,:host([data-einfalt]) .head .acts{display:none!important}',
    ':host([data-einfalt]) .head{min-height:0!important;padding-bottom:4px!important}',
    // Flýtileiðir, hamastikan (+ Hamur, Velja einingar), flipastikan og „Annað á borðinu"
    ':host([data-einfalt]) section.links,:host([data-einfalt]) .modes,:host([data-einfalt]) .flipar,:host([data-einfalt]) section.nedst,:host([data-einfalt]) .kpis{display:none!important}',
    // Snertifletir og letur (Joker 04.12, mælt í 412 px: „+" 16 dp, takkar 22 dp, letur 8,6–12 dp undir síðustærð 0,75).
    // Aðeins í einföldu sýninni — borð annarra eru ósnert. Reiturinn í dag-röðinni var grátt á gráu (~1,2:1).
    ':host([data-einfalt]) .dplus{width:34px;height:34px;font-size:19px}',
    ':host([data-einfalt]) .btn.sm{height:auto;min-height:40px;font-size:15px}',
    ':host([data-einfalt]) .dnota textarea{min-height:46px;font-size:15px;background:#fffdf7;border-color:rgba(58,55,50,.45)}',
    ':host([data-einfalt]) .dnota textarea::placeholder{opacity:.8;color:#5b5a55}',
    // Leiðin út — lítil og neðst
    '.be551-ut{display:none}',
    // Neðri spássían ber hnappinn upp fyrir botnstiku appsins (mælt 04.12 í 412 px: annars undir stikunni)
    ':host([data-einfalt]) .be551-ut{display:flex;justify-content:center;margin:18px 0 130px}',
    '.be551-ut button{min-height:44px;padding:8px 16px;border:1px solid #aab2c0;border-radius:10px;background:#fff;color:#3d4452;font:600 14px system-ui,sans-serif;cursor:pointer}'
  ].join('\n');

  function rot() { const v = document.getElementById(VIEW_ID); return v && v.shadowRoot ? v : null; }

  function setja() {
    const v = rot(); if (!v) return false;
    const r = v.shadowRoot;
    if (!r.getElementById(STYLE_ID)) {
      const st = document.createElement('style'); st.id = STYLE_ID; st.textContent = CSS;
      r.appendChild(st);
      const ut = document.createElement('div'); ut.className = 'be551-ut';
      ut.innerHTML = '<button type="button" data-be551="fullt">Sýna allt borðið</button>';
      r.appendChild(ut);
      r.addEventListener('click', (e) => {
        const b = e.target && e.target.closest && e.target.closest('[data-be551="fullt"]'); if (!b) return;
        _fullt = true;
        uppfaera();
      });
    }
    const a = virkt();
    if (a !== v.hasAttribute('data-einfalt')) v.toggleAttribute('data-einfalt', a);
    return true;
  }
  // Skuggarótin verður til við fyrstu opnun borðsins (kaldræsing á síma: 5–9 s) — reynt í allt að 20 s, svo hætt.
  // Ein keðja í einu: nýtt kall á meðan keðja bíður gerir ekkert (keðjan sem bíður sér nýjustu stöðuna).
  let _bidur = false;
  function uppfaera() {
    if (setja() || _bidur) return;
    _bidur = true;
    (function t(n) { if (setja() || n > 80) { _bidur = false; return; } setTimeout(() => t(n + 1), 250); })(0);
  }

  function notandi() {
    try {
      const p = window.__hubNotandiP;
      if (p && p.then) p.then((st) => { const nf = st && st.authed && st.user && String(st.user.nafn || '').trim(); _fornafn = nf ? nf.split(' ')[0] : ''; uppfaera(); }).catch(() => {});
      else setTimeout(notandi, 400);
    } catch (_) {}
  }

  function patchSwitchView() {
    if (!window.App || !App.switchView) { setTimeout(patchSwitchView, 200); return; }
    if (App._be551Patched) return;
    const orig = App.switchView;
    App.switchView = function (view) {
      const r = orig.apply(this, arguments);
      if (view === 'bord') uppfaera();
      return r;
    };
    for (const k in orig) { try { App.switchView[k] = orig[k]; } catch (_) {} }
    App._be551Patched = true;
  }

  function boot() {
    patchSwitchView();
    notandi();
    try { if (window.BordStarfsmadur && BordStarfsmadur.onChange) BordStarfsmadur.onChange(uppfaera); } catch (_) {}
    try { if (window.AppSettings && AppSettings.onChange) AppSettings.onChange(uppfaera); } catch (_) {}
    uppfaera();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.BordEinfalt = { virkt, uppfaera, version: '551' };
})();
