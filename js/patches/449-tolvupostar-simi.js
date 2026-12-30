/* === TÖLVUPÓSTAR — SÍMASÍÐA (449) — 09.10.2026 ================================
 *
 * Agnar: „útbúa líka sér öpp-útgáfu og setja í appið Þjónustuborð". Síða `tolvupostar` í öpp-valinu (261), sjálfgefin á
 * Þjónustuborðs-appinu. Sömu gögn, sömu hlutar og sömu aðgerðir og hamurinn á borðinu — allt úr window.Tolvupostar (448);
 * þessi skrá á aðeins símaútlitið (Brunastál, 375 px, eitt spjald á þráð, 48 px takkar). Ekkert hér skrifar sjálft.
 * Mynstur: 446-samthykkja-simi.js (view-<key>, App.switchView-umbúðir, _eftir-tenging, Stodugt.vernda).
 * ========================================================================== */
(() => {
  if (window.__tolvupostar449) return;
  window.__tolvupostar449 = true;

  const VIEW_ID = 'view-tolvupostar', NAV_KEY = 'tolvupostar';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif';
  const DISP = '"Playfair Display",Georgia,serif';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const API = () => window.Tolvupostar || null;
  const opin = new Set();          // opnuð spjöld — lifir milli teikninga, ekki í DOM
  let _poll = 0;
  let einnK = null;                // þráðurinn sem er á heilum skjá
  let einnSynt = false;            // var heili skjárinn teiknaður í þessari umferð?
  const venjulegt = new Set();     // „Fleiri": þessir sýnast sem venjulegt spjald
  const aSkja = k => einnK === k && !venjulegt.has(k);
  const loka = k => { opin.delete(k); einnK = null; };
  let tilk = null;                 // síðasta tilkynning („Svar sent til …", villur) — sést á skjánum sjálfum
  const tilkHtml = () => (tilk && Date.now() - tilk.kl < 20000 ? '<div class="tp-stada' + (tilk.w ? ' _villa' : '') + '" role="status">' + esc(tilk.m) + '</div>' : '');
  document.addEventListener('tp-tilkynning', e => {
    tilk = { m: e.detail.m, w: e.detail.w, kl: Date.now() };
    if (/^Svar sent/.test(tilk.m) && einnK) { opin.delete(einnK); einnK = null; }   // sent → aftur í listann, staðfestingin efst
    render();
  });

  function css() {
    const V = 'html body #' + VIEW_ID;
    return [
      V + '{display:none;min-height:100vh;background:#e2e6ec;background-image:repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%);font-family:' + SANS + ';color:#1f2530;padding-bottom:96px}',
      V + '.active{display:block}',
      V + ' .tp-haus{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:10px;padding:12px 14px;background:linear-gradient(180deg,#2b2e35 0%,#191b20 100%);border-bottom:1px solid #000;color:#fff}',
      V + ' .tp-haus>div{min-width:0;flex:1 1 auto}' + V + ' .tp-haus .tt{font-family:' + DISP + ';font-weight:800;font-size:20px;line-height:1}',
      V + ' .tp-haus .st{font-family:' + MONO + ';font-size:12px;color:#aab2c0;margin-top:4px;letter-spacing:.04em;white-space:normal;line-height:1.4}',
      V + ' .tp-haus .uppf{flex:none;width:40px;height:40px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#fff;font-size:17px;cursor:pointer}',
      V + ' .tp-rod{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:10px 12px 0;-webkit-overflow-scrolling:touch}' + V + ' .tp-rod::-webkit-scrollbar{display:none}',
      V + ' .tp-rod button{flex:none;height:34px;padding:0 12px;border-radius:8px;border:1px solid rgba(20,24,34,.2);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;font:700 12.5px ' + SANS + ';cursor:pointer;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.9)}',
      V + ' .tp-rod button[aria-pressed="true"]{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);color:#fff;border-color:#000}' + V + ' .tp-rod small{opacity:.7;font-weight:500;font-size:12px}',
      V + ' .tp-teljari{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px 12px 0}',
      V + ' .tp-teljari button{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid rgba(20,24,34,.22);background:linear-gradient(180deg,#fdfdfe,#e6e9ef);color:#1f2530;font:600 12px ' + SANS + ';text-align:left;cursor:pointer}',
      V + ' .tp-teljari button b{font-family:' + DISP + ';font-size:22px;line-height:1;min-width:28px;text-align:center}' + V + ' .tp-teljari button small{display:block;font:500 12px ' + MONO + ';color:#5b6577!important;margin-top:2px}',
      V + ' .tp-teljari button._gull{grid-column:1 / -1;background:linear-gradient(180deg,#e8cb7a,#c9a24a);border-color:#8a6218;color:#1c1608}' + V + ' .tp-teljari button._gull small{color:#5c4312!important}',
      V + ' .tp-teljari button._claude{background:linear-gradient(180deg,#1f6b3c,#145229);color:#fff;border-color:#0b3519}' + V + ' .tp-teljari button._claude small{color:#bfe3c9!important}',
      V + ' .tp-hluti{display:flex;align-items:center;gap:8px;margin:14px 12px 6px;font-family:' + MONO + ';font-size:12px;letter-spacing:.14em;color:#525b6b;text-transform:uppercase}',
      V + ' .tp-hluti b{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 6px;border-radius:5px;background:#1f2530;color:#fff;font-size:12px;letter-spacing:0}' + V + ' .tp-hluti._gull b{background:#c99a3a;color:#1c1608}' + V + ' .tp-hluti._claude b{background:#1f6b3c}' + V + ' .tp-hluti._ok b{background:#6b7280}',
      V + ' .tp-hluti button{margin-left:auto;background:none;border:0;font:600 12px ' + SANS + ';color:#2f6fb3;text-transform:none;letter-spacing:0;cursor:pointer;padding:6px}',
      V + ' .tp-mal{margin:0 12px 10px;border-radius:12px;background:#fff;border:1px solid rgba(20,24,34,.16);box-shadow:0 1px 2px rgba(0,0,0,.08);overflow:hidden}' + V + ' .tp-mal._buid{opacity:.72}',
      V + ' .tp-mal .opna{display:block;width:100%;padding:12px 14px;border:0;background:none;text-align:left;font:inherit;color:inherit;cursor:pointer}',
      V + ' .tp-l1{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;font-family:' + MONO + ';font-size:12px;color:#5b6577}' + V + ' .tp-fra{font:700 13px ' + SANS + ';color:#1f2530;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' + V + ' .tp-l1 time{margin-left:auto;white-space:nowrap}',
      V + ' .tp-holf{flex:none;padding:0 5px;border-radius:3px;border:1px solid rgba(20,24,34,.3);font-size:12px;letter-spacing:.06em;text-transform:uppercase}' + V + ' .tp-holf._bokhald{border-color:rgba(47,111,179,.5);color:#2f6fb3}',
      V + ' .tp-efni{display:block;font:700 15px/1.3 ' + SANS + ';margin:4px 0 3px;overflow-wrap:anywhere}' + V + ' .tp-snip{display:block;font-size:13px;line-height:1.45;color:#3a4250;overflow-wrap:anywhere}',
      V + ' .tp-merki{display:flex;flex-wrap:wrap;gap:3px 4px;margin-top:6px}' + V + ' .tp-m{font-family:' + MONO + ';font-size:12px;letter-spacing:.03em;padding:2px 6px;border-radius:3px;border:1px solid rgba(20,24,34,.22);color:#3a4250;background:#f4f6f9;white-space:nowrap;max-width:230px;overflow:hidden;text-overflow:ellipsis}',
      V + ' .tp-m._lokid{border-color:rgba(47,122,74,.5);color:#2f7a4a}' + V + ' .tp-m._beidni{border-color:#b8892e;color:#8a6218;background:#f6ebcc}' + V + ' .tp-m._claude{border-color:#145229;color:#fff;background:#1f6b3c}' + V + ' .tp-m._kunni{color:#1f2530;font-weight:700}' + V + ' .tp-m.tp-stj{border:0;background:none;font-size:14px;padding:0 2px;line-height:1}',
      V + ' .tp-inni{padding:0 14px 14px;border-top:1px solid rgba(20,24,34,.1)}',
      V + ' .tp-takkar{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}' + V + ' .tp-takkar button,' + V + ' .tp-takkar a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:6px 10px;border-radius:9px;border:1px solid rgba(20,24,34,.3);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;font:700 14px ' + SANS + ';cursor:pointer;text-decoration:none;box-shadow:inset 0 1px 0 rgba(255,255,255,.9)}',
      V + ' .tp-takkar ._gull{background:linear-gradient(180deg,#e8cb7a,#c9a24a);border-color:#8a6218;color:#1c1608}' + V + ' .tp-takkar ._graen{background:linear-gradient(180deg,#2d8a4e,#1f6b3c);border-color:#0b3519;color:#fff}' + V + ' .tp-takkar ._on{background:#1f2530;color:#fff;border-color:#000}' + V + ' .tp-takkar ._breid{grid-column:1 / -1}' + V + ' .tp-takkar button:disabled{opacity:.5}',
      V + ' .tp-einn{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147482000;display:flex;flex-direction:column;background:#e2e6ec;color:#1f2530;text-align:left}',
      V + ' .tp-einn>header{flex:none;display:flex;align-items:center;gap:10px;padding:6px 10px;background:linear-gradient(180deg,#2b2e35 0%,#191b20 100%);color:#fff}' + V + ' .tp-einn>header button{flex:none;min-height:42px;padding:0 12px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#fff;font:700 13px ' + SANS + '}' + V + ' .tp-einn>header span{min-width:0;display:block;font-size:13px;line-height:1.3}' + V + ' .tp-einn>header b,' + V + ' .tp-einn>header small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}' + V + ' .tp-einn>header small{font-size:12px;opacity:.85}',
      V + ' .tp-e-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;gap:7px;padding:8px 9px;overflow-y:auto}',
      V + ' .tp-e-h{flex:none;margin:2px 2px -3px;font:700 12px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;color:#3a4250}',
      V + ' .tp-e-q{flex:none;max-height:19%;overflow-y:auto;background:#fff;border:1px solid rgba(20,24,34,.16);border-radius:9px;padding:7px 10px;font-size:13px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}',
      V + ' .tp-stada{margin:0 0 7px;padding:8px 10px;border-radius:8px;background:#1f6b3c;color:#fff;font:700 13px ' + SANS + ';line-height:1.35}' + V + ' .tp-stada._villa{background:#7a1f14}',
      V + ' .tp-e-doc{flex:0 1 auto;min-height:110px;overflow-y:auto}' + V + ' .tp-e-doc .tp-kassi{margin:0}',
      V + ' .tp-einn .tp-e-ta{flex:1 0 150px;min-height:150px;margin:0;padding:7px 10px;font-size:13px;line-height:1.35;resize:none}',
      V + ' .tp-einn footer{flex:none;padding:7px 9px calc(8px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid rgba(20,24,34,.2)}' + V + ' .tp-einn footer button{border-radius:9px;border:1px solid rgba(20,24,34,.3);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;font:700 12.5px ' + SANS + ';min-height:40px}' + V + ' .tp-einn footer button.tp-e-senda{display:block;width:100%;min-height:48px;font-size:15px;background:linear-gradient(180deg,#2d8a4e,#1f6b3c);border-color:#0b3519;color:#fff}' + V + ' .tp-einn footer button:disabled{opacity:.5}' + V + ' .tp-einn>header span{flex:1 1 auto}',
      V + ' .tp-einn .tp-e-ta._lagur{flex:0 0 112px;min-height:112px}' + V + ' .tp-e-doc._listi{max-height:30%;overflow-y:auto}' + V + ' .tp-e-doc .tp-vidh-box{margin:0}',
      V + ' .tp-e-msg{flex:1 1 0;min-height:120px;overflow-y:auto;background:#fff;border:1px solid rgba(20,24,34,.16);border-radius:9px;padding:8px 10px}' + V + ' .tp-e-efni{display:block;font:700 14px/1.3 ' + SANS + ';overflow-wrap:anywhere}' + V + ' .tp-e-msg .tp-skeyti{margin-top:8px;padding:8px 0 0;border:0;border-top:1px solid rgba(20,24,34,.14);border-radius:0;background:none}' + V + ' .tp-e-msg .tp-skeyti._okkar{padding:8px;border-radius:8px;background:#fbf3dd}' + V + ' .tp-e-msg .tp-texti{font-size:13px;line-height:1.45}',
      V + ' .tp-e-rod{display:flex;gap:6px;margin-bottom:6px}' + V + ' .tp-einn footer .tp-e-rod button{flex:1 1 0;min-height:44px}' + V + ' .tp-e-note{margin:0 0 6px;font-size:13px;line-height:1.35;color:#3a4250}',
      V + ' .tp-takkar._sm{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}' + V + ' .tp-takkar._sm button,' + V + ' .tp-takkar._sm a{min-height:44px;padding:3px 4px;font-size:12.5px;line-height:1.15;white-space:nowrap}' + V + ' .tp-svarkassi .tp-ta,' + V + ' .tp-svarkassi .tp-inp{font-size:14px;line-height:1.4;padding:8px 10px;margin-top:6px}' + V + ' .tp-svarkassi .tp-takkar{margin-top:8px}',
      V + ' .tp-ta,' + V + ' .tp-inp{display:block;width:100%;box-sizing:border-box;margin:8px 0 0;padding:10px 12px;border:1px solid rgba(20,24,34,.3);border-radius:9px;background:#fff;color:#1f2530;font:15px/1.5 ' + SANS + '}' + V + ' .tp-vidh-box{margin:8px 0;padding:8px 10px;border:1px solid #d8d2c4;border-radius:4px;background:rgba(0,0,0,.03);font-size:14px}.tp-vidh-box>b{display:block;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#5b5648;margin-bottom:6px}.tp-vidh-box .s{color:#5b5648;font-size:12px}.tp-vidh-l{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 0}.tp-vidh-l input{width:20px;height:20px;margin:0}.tp-vidh-l._ekki{opacity:.6}.tp-vidh-l a{color:#1f6b3c;font-weight:600}.tp-vidh-vantar{margin-top:6px;padding:6px 8px;border-left:3px solid #c0392b;background:rgba(192,57,43,.08);color:#7a1f14;line-height:1.45}' + V + ' .tp-ta{min-height:120px;resize:vertical}',
      V + ' .tp-kassi{margin-top:12px;padding:10px 12px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:#f7f8fa}' + V + ' .tp-kassi b{display:block;font:700 12px ' + MONO + ';letter-spacing:.1em;text-transform:uppercase;color:#525b6b;margin-bottom:4px}' + V + ' .tp-kassi .s{font-size:12px;color:#5b6577}',
      V + ' .tp-uppk{border-left:3px solid #c9a24a;background:#fbf3dd}' + V + ' .tp-nota{white-space:pre-wrap;font-size:13px;line-height:1.5;color:#3a4250;max-height:220px;overflow:auto}',
      V + ' .tp-skeyti{margin-top:10px;padding:10px 12px;border-radius:9px;border:1px solid rgba(20,24,34,.14);background:#fff}' + V + ' .tp-skeyti._okkar{background:#fbf3dd;border-color:#d9c48a}' + V + ' .tp-skeyti header{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 8px;font-size:12.5px;margin-bottom:5px}' + V + ' .tp-skeyti header .s{color:#5b6577;font-size:12px}' + V + ' .tp-skeyti header time{margin-left:auto;font-family:' + MONO + ';font-size:12px;color:#5b6577}',
      V + ' .tp-texti{white-space:pre-wrap;font-size:14px;line-height:1.55;overflow-wrap:anywhere}' + V + ' .tp-vidh{margin-top:6px;font-family:' + MONO + ';font-size:12px;color:#3a4250}',
      V + ' .tp-tomt{margin:30px 20px;text-align:center;font-size:14px;color:#525b6b;line-height:1.6}' + V + ' .tp-villa{margin:12px;padding:12px;border-radius:9px;background:#f9e3e0;color:#7a1f14;font-size:13px}'
    ].join('\n');
  }
  function injectCss() { if (document.getElementById('_tp449-css')) return; const st = document.createElement('style'); st.id = '_tp449-css'; st.textContent = css(); document.head.appendChild(st); }
  function ensureView() {
    let v = document.getElementById(VIEW_ID);
    if (v) return v;
    v = document.createElement('div'); v.id = VIEW_ID; v.className = 'view';
    v.innerHTML = '<div id="_tp449-root"></div>';
    v.addEventListener('click', smellur);
    v.addEventListener('input', e => { const el = e.target; if (el && el.dataset && el.dataset.tpIn) { const A = API(); if (A) A.innslattur(el); } });
    document.body.appendChild(v);
    return v;
  }

  const chip = (a, v, on, texti) => '<button type="button" data-tp="' + a + '" data-v="' + esc(v) + '" aria-pressed="' + !!on + '">' + texti + '</button>';
  function skeytiHtml(x, A) {
    const okkar = x.folder === 'SENT';
    return '<article class="tp-skeyti' + (okkar ? ' _okkar' : '') + '"><header><b>' + (okkar ? 'Við · ' + esc(A.stuttHolf(x.account)) + '@' : esc(x.sender_name || x.sender_email || '')) + '</b><span class="s">' + esc(okkar ? 'til ' + String(x.to_addresses || '').slice(0, 60) : (x.sender_email || '')) + '</span><time>' + esc(A.dags(x.received_at)) + ' ' + esc(A.kl(x.received_at)) + '</time></header><div class="tp-texti">' + esc(x.body_preview || x.snippet || '(ekkert meginmál sótt — opna í Gmail)') + '</div>' + ((Array.isArray(x.attachment_names) && x.attachment_names.length) ? '<div class="tp-vidh">📎 ' + esc(x.attachment_names.join(' · ')) + '</div>' : '') + '</article>';
  }

  // Agnar 12.12.2026: „Þarf ad fitta a einn skja, spurningun, skjal og betra svar" — og um alla hina póstana: „ju endilega".
  // Hver opnaður póstur fyllir skjáinn: pósturinn, skjölin, svarið og „Senda svar". Aðrar aðgerðir eru á bak við „Fleiri".
  function einnSkjarHtml(t, A, b) {
    const R = window.SvarReikningur, gmail = A.erGmail(t.account), buid = t.hluti === 'buid';
    const reikn = !!(R && gmail && !buid && R.einnSkjar(t));   // spurt um reikning og hann finnst
    const rk = !!(R && R.tilbuid(t.k));
    const k = esc(t.k), dis = b ? ' disabled' : '';
    const hnappur = (a, texti, klasi) => '<button type="button"' + (klasi ? ' class="' + klasi + '"' : '') + ' data-tp="' + a + '" data-v="' + k + '"' + dis + '>' + texti + '</button>';
    const svar = String(A.svarTexti(t) || '');
    // Fylgiskjöl málsins sjást alltaf: hökuð skjöl fara með svarinu og mega ekki fara óséð.
    const skjol = gmail && !buid && t.mal && A.vidhHtml && (A.skjolMals(t).length || /\[\s*HENGJA/i.test(svar)) ? '<div class="tp-e-doc _listi">' + A.vidhHtml(t) + '</div>' : '';
    const reitur = (klasi, leidb) => '<h4 class="tp-e-h">' + (A.S.drog[t.k] == null && svar ? 'Svarið · uppkast frá Claude' : 'Svarið') + '</h4><textarea class="tp-ta tp-e-ta' + klasi + '" data-tp-in="drog" data-v="' + k + '" aria-label="Svarið" placeholder="' + leidb + '">' + esc(svar) + '</textarea>';

    let midja;
    if (reikn) {
      // Undirskrift sendandans sleppt í sýninni (nafnið stendur í hausnum) svo spurningin sjálf komist fyrir.
      const allur = String(t.sidastaInn.body_preview || t.sidastaInn.snippet || '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
      const spurning = allur.split(/\n(?=\s*(?:kv\.?|kveðja|með (?:bestu )?kveðju|bestu kveðjur|best regards|mvh)(?=[\s,]|$))/i)[0].trim() || allur;
      midja = '<h4 class="tp-e-h">Spurningin</h4><div class="tp-e-q">' + esc(spurning) + '</div>' +
        '<div class="tp-e-doc">' + (rk ? R.skjal(t) : R.blokk(t)) + '</div>' + skjol +
        reitur('', 'Svarið — veldu reikninginn hér að ofan eða skrifaðu.');
    } else {
      // Nýjasta skeytið efst; allur þráðurinn skrunar í sama reit svo skjárinn sjálfur standi kyrr.
      // Reikningalistinn á ekki heima á birgjareikningum til okkar, auglýsingum eða sjálfvirkum pósti.
      const rkListi = R && gmail && !buid && !['reikningar', 'auglysing', 'sjalfvirkt', 'innanhuss'].includes(t.hluti) ? R.blokk(t) : '';
      midja = '<div class="tp-e-msg" data-k="' + k + '"><strong class="tp-e-efni">' + esc(t.efni) + '</strong>' + t.msgs.slice().reverse().map(x => skeytiHtml(x, A)).join('') + '</div>' +
        (rkListi ? '<div class="tp-e-doc _listi">' + rkListi + '</div>' : '') + skjol +
        (gmail && !buid ? reitur(' _lagur', 'Skrifaðu svarið hér — eða ýttu á „Semja svar“.') : '');
    }

    const fela = hnappur(t.falid ? 'afhylja' : 'fela', t.falid ? 'Sýna aftur' : '✕ Fela');
    let fotur;
    if (buid) fotur = '<p class="tp-e-note">✓ Þessum þræði er lokið — ekkert að senda.</p><div class="tp-e-rod">' + fela + '</div>';
    else if (!gmail) fotur = '<p class="tp-e-note">Svaraðu þessum í Outlook — sending héðan er ekki tengd þessu hólfi.</p><div class="tp-e-rod">' + hnappur('svarad', '✓ Merkja svarað') + fela + '</div>';
    else fotur = (reikn ? '' : '<div class="tp-e-rod">' + hnappur('semja', b ? 'Augnablik…' : 'Semja svar') + hnappur('svarad', '✓ Svarað') + fela + '</div>') +
      hnappur('senda', rk ? 'Senda svar með reikningnum' : 'Senda svar', 'tp-e-senda');

    return '<div class="tp-einn" id="_tp-einn" role="dialog" aria-label="Svara pósti">' +
      '<header><button type="button" data-tp="til-baka" data-v="' + k + '">‹ Til baka</button><span><b>' + esc(t.nafn) + '</b><small>' + esc(t.netfang) + ' · ' + esc(A.dags(t.timi).slice(0, 5)) + '</small></span><button type="button" class="tp-e-fleiri" data-tp="meira" data-v="' + k + '">Fleiri</button></header>' +
      '<div class="tp-e-body">' + midja + '</div>' +
      '<footer>' + tilkHtml() + fotur + '</footer></div>';
  }
  function spjald(t, A) {
    const op = opin.has(t.k), b = !!A.S.busy[t.k], stj = t.tags.indexOf('undirbuid') >= 0;
    let inni = '';
    const einn = aSkja(t.k) && op;
    if (einn) { inni = einnSkjarHtml(t, A, b); einnSynt = true; }
    if (op && !einn) {
      // Reikningur festur við svarið (560) → svarið stendur opið strax (Agnar 12.12.2026: „vantar svar").
      const rk = !!(window.SvarReikningur && SvarReikningur.tilbuid(t.k));
      const svarOp = A.S.svarOpid === t.k || (rk && !A.S.svarLokad[t.k]), clOp = A.S.claudeOpid === t.k;
      // 560: reikningurinn sem spurt er um efst, svarið beint undir honum, aðrar aðgerðir þéttar þar fyrir neðan.
      inni = '<div class="tp-inni">' + (window.SvarReikningur && A.erGmail(t.account) ? SvarReikningur.blokk(t) : '');
      if (svarOp) inni += '<div class="tp-kassi tp-svarkassi"><b>↩ Svar · til ' + esc(t.netfang) + '</b>' +
        (rk ? '' : '<input class="tp-inp" data-tp-in="efni" data-v="' + esc(t.k) + '" value="' + esc(A.svarEfni(t)) + '" aria-label="Efni">') +
        '<textarea class="tp-ta" data-tp-in="drog" data-v="' + esc(t.k) + '" rows="' + (rk ? 6 : 8) + '" placeholder="Svarið — yfirfarðu áður en þú sendir. ✨ Semja sækir uppkast.">' + esc(A.svarTexti(t)) + '</textarea>' +
        (window.SvarReikningur ? SvarReikningur.valinHtml(t.k) : '') + (A.vidhHtml && (t.mal || !rk) ? A.vidhHtml(t) : '') +
        (rk ? '' : '<input class="tp-inp" data-tp-in="sky" data-v="' + esc(t.k) + '" value="' + esc(A.S.sky[t.k] || '') + '" placeholder="Stýring á uppkastið (valfrjálst)">') +
        '<div class="tp-takkar">' + (rk ? '' : '<button type="button" data-tp="semja" data-v="' + esc(t.k) + '"' + (b ? ' disabled' : '') + '>✨ Semja uppkast</button>') +
        '<button type="button" class="_graen' + (rk ? ' _breid' : '') + '" data-tp="senda" data-v="' + esc(t.k) + '"' + (b ? ' disabled' : '') + '>📤 Senda svar</button></div></div>';
      inni += '<div class="tp-takkar _sm">' +
        '<button type="button" data-tp="svara" data-v="' + esc(t.k) + '" class="' + (svarOp ? '_on' : '') + '">↩ Svara</button>' +
        '<button type="button" data-tp="claude-opna" data-v="' + esc(t.k) + '" class="' + (clOp ? '_on' : '') + '">🤖 Claude</button>' +
        '<button type="button" data-tp="stjarna" data-v="' + esc(t.k) + '" class="' + (stj ? '_gull' : '') + '"' + (b ? ' disabled' : '') + '>' + (stj ? '★ Tilbúið' : '☆ Tilbúið') + '</button>' +
        (t.mal ? '<button type="button" data-tp="bord" data-v="' + esc(t.k) + '">📋 Málið</button>' : (t.hluti === 'bidur' ? '<button type="button" data-tp="svarad" data-v="' + esc(t.k) + '"' + (b ? ' disabled' : '') + '>✓ Svarað</button>' : '')) +
        '<a href="' + esc(A.gmailSlod(t)) + '" target="_blank" rel="noopener">Gmail ↗</a>' +
        '<button type="button" data-tp="' + (t.falid ? 'afhylja' : 'fela') + '" data-v="' + esc(t.k) + '"' + (b ? ' disabled' : '') + '>' + (t.falid ? 'Sýna aftur' : '✕ Fela') + '</button></div>';
      if (clOp) inni += '<div class="tp-kassi"><b>Til Claude — hvað á að gera?</b><span class="s">Claude vinnur verkið, setur ★ þegar svarið er tilbúið, og þú sendir það héðan.</span>' +
        '<textarea class="tp-ta" data-tp-in="sky" data-v="' + esc(t.k) + '" rows="3" placeholder="T.d. „finna úttektarskýrsluna og semja svar“ — má vera autt">' + esc(A.S.sky[t.k] || '') + '</textarea>' +
        '<div class="tp-takkar"><button type="button" data-tp="claude" data-v="vinnsla" data-k="' + esc(t.k) + '"' + (b ? ' disabled' : '') + '>▶ Í vinnslu</button><button type="button" class="_gull" data-tp="claude" data-v="samthykkt" data-k="' + esc(t.k) + '"' + (b ? ' disabled' : '') + '>✓ Samþykkt</button></div></div>';
      if (t.mal) {
        const n = A.notaAnUppkasts(t.mal), u = A.uppkastUrNotu(t.mal);
        inni += '<div class="tp-kassi"><b>📋 Mál #' + t.mal.id + ' · ' + esc(t.mal.status || '') + (t.mal.assigned_to ? ' · ' + esc(t.mal.assigned_to) : '') + '</b>' + (n ? '<div class="tp-nota">' + esc(n.slice(0, 1200)) + '</div>' : '') + '</div>';
        if (u) inni += '<div class="tp-kassi tp-uppk"><b>★ Uppkast frá Claude — forfyllt í svarreitinn</b><div class="tp-nota">' + esc(u.slice(0, 400)) + (u.length > 400 ? '…' : '') + '</div></div>';
      }
      inni += t.msgs.slice().reverse().map(x => skeytiHtml(x, A)).join('');
      inni += '</div>';
    }
    // _buid dofnar spjaldið (opacity) — ekki þegar það ber allan skjáinn.
    return '<div class="tp-mal' + (t.hluti === 'buid' && !einn ? ' _buid' : '') + '" data-k="' + esc(t.k) + '"><button type="button" class="opna" data-tp="opna" data-v="' + esc(t.k) + '" aria-expanded="' + op + '">' +
      '<span class="tp-l1"><span class="tp-fra">' + esc(t.nafn) + '</span><span class="tp-holf _' + esc(A.stuttHolf(t.account)) + '">' + esc(A.stuttHolf(t.account)) + '</span><time>' + esc(A.dags(t.timi).slice(0, 5)) + ' · ' + A.dagarSidan(t.timi) + ' d.' + (t.fjoldi > 1 ? ' · ' + t.fjoldi + ' skeyti' : '') + '</time></span>' +
      '<span class="tp-efni">' + esc(t.efni) + '</span>' + (op ? '' : '<span class="tp-snip">' + esc(String(t.sidastaInn.snippet || '').slice(0, 140)) + '</span>') +
      '<span class="tp-merki">' + A.merkiHtml(t, op) + '</span></button>' + inni + '</div>';
  }
  function render() {
    const v = document.getElementById(VIEW_ID);
    if (!v || !v.classList.contains('active')) return;
    const root = document.getElementById('_tp449-root');
    const A = API();
    let body = '';
    let st = '';
    einnSynt = false;
    if (!A) { body = '<div class="tp-villa">Tölvupóstar (448) eru ekki hlaðnir.</div>'; }
    else {
      const s = A.S.sia, l = A.siad(), n = h => A.hlutaListi(l, h).length;
      st = A.loaded() ? [n('bidur') + ' bíða', n('claude') + ' hjá Claude', n('undirbuid') + ' ★'].join(' · ') : (A.villa() ? '⚠️ ' + A.villa() : 'sæki…');
      if (A.loadedAt()) st += ' · sótt kl. ' + A.kl(A.loadedAt());
      if (A.loading() && A.loaded()) st += ' · sæki…';
      body = '<div class="tp-rod">' + chip('holf', 'baedi', s.holf === 'baedi', 'Bæði') + chip('holf', 'eldklar', s.holf === 'eldklar', 'eldklar@') + chip('holf', 'bokhald', s.holf === 'bokhald', 'bokhald@') + chip('sia', 'osvarad', s.osvarad, 'Ósvarað') + chip('sia', 'beidnir', s.beidnir, '✉ Beiðnir') + chip('sia', 'vidhengi', s.vidhengi, '📎') + '</div>' +
        '<div class="tp-rod">' + chip('rod', 'nyjast', s.rodun === 'nyjast', 'Nýjast') + chip('rod', 'elst', s.rodun === 'elst', 'Elst') + chip('rod', 'mikilv', s.rodun === 'mikilv', 'Mikilvægast') + chip('rod', 'fjoldi', s.rodun === 'fjoldi', 'Flest skeyti') + '</div>' +
        '<div class="tp-rod">' + A.merkjaTalning().slice(0, 10).map(([m, c]) => chip('merki', m, s.merki === m, (m === '★' ? '<span style="color:#d4a017">★</span>' : esc(m)) + ' <small>' + c + '</small>')).join('') + (s.merki ? chip('merki', '', false, '✕ Hreinsa') : '') + '</div>';
      if (!A.loaded()) body += '<div class="tp-tomt">' + (A.villa() ? esc(A.villa()) : 'Sæki póstinn…') + '</div>';
      else {
        body += '<div class="tp-teljari"><button type="button" data-tp="hoppa" data-v="undirbuid" class="_gull"><b>' + n('undirbuid') + '</b><span>★ Tilbúið að svara<small>Claude undirbjó — þú sendir</small></span></button>' +
          '<button type="button" data-tp="hoppa" data-v="claude" class="_claude"><b>' + n('claude') + '</b><span>Hjá Claude<small>í vinnslu · samþykkt</small></span></button>' +
          '<button type="button" data-tp="hoppa" data-v="bidur"><b>' + n('bidur') + '</b><span>Bíður svars<small>enginn svarað</small></span></button></div>';
        if (!l.length) body += '<div class="tp-tomt">Enginn póstur passar við síuna.</div>';
        body += A.HLUTAR.map(h => { const m = A.hlutaListi(l, h[0]); if (!m.length) return ''; const fela = A.erFellt(h[0], s);
          return '<div class="tp-hluti ' + h[2] + '" id="_tp-h-' + h[0] + '"><b>' + m.length + '</b>' + esc(h[1]) + (h[0] in A.FELLT ? '<button type="button" data-tp="syna-lokid" data-v="' + h[0] + '">' + (fela ? 'sýna' : 'fela') + '</button>' : '') + '</div>' + (fela ? '' : m.map(t => spjald(t, A)).join(''));
        }).join('');
        const faldir = A.S.thraedir.filter(t => t.falid).length;
        body += '<div class="tp-hluti">' + (A.S.synaFalid ? '<button type="button" data-tp="syna-falid" data-v="0" style="margin-left:0">‹ aftur í póstinn</button>' : (faldir ? '<button type="button" data-tp="syna-falid" data-v="1" style="margin-left:0">' + faldir + ' faldir · sýna</button>' : '')) + '</div>';
      }
    }
    const html = '<div class="tp-haus"><div><div class="tt">Tölvupóstar</div><div class="st">' + esc(st) + '</div></div><button type="button" class="uppf" data-tp="uppf" title="Sækja nýjan póst">↻</button></div>' + (einnSynt ? '' : tilkHtml()) + body;
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(root) : null;
    // Skrunið í póstinum lifir endurteikningu (sóknin á tveggja mínútna fresti).
    const m0 = root.querySelector('.tp-e-msg'), skrun = m0 ? { k: m0.dataset.k, y: m0.scrollTop } : null;
    if (root._h !== html) { root.innerHTML = html; root._h = html; }
    if (aftur) aftur();
    const m1 = root.querySelector('.tp-e-msg');
    if (skrun && m1 && m1.dataset.k === skrun.k) m1.scrollTop = skrun.y;
  }
  function smellur(e) {
    const b = e.target && e.target.closest ? e.target.closest('[data-tp]') : null;
    if (!b) return;
    const A = API(); if (!A) return;
    const a = b.dataset.tp, v = b.dataset.v || '', k = b.dataset.k || v;
    const R = () => render();
    if (window.SvarReikningur && SvarReikningur.smellur(a, k, b.dataset.num)) return;
    switch (a) {
      case 'opna': if (opin.has(v)) { opin.delete(v); einnK = null; } else { opin.add(v); einnK = v; venjulegt.delete(v); } R(); return;
      case 'til-baka': opin.delete(v); einnK = null; R(); return;
      case 'meira': venjulegt.add(v); R(); return;
      case 'holf': A.S.sia.holf = v; A.vistaSiu(); R(); return;
      case 'rod': A.S.sia.rodun = v; A.vistaSiu(); R(); return;
      case 'sia': A.S.sia[v] = !A.S.sia[v]; R(); return;
      case 'merki': A.S.sia.merki = v; R(); return;
      case 'syna-lokid': A.FELLT[v] = !A.FELLT[v]; R(); return;
      case 'syna-falid': A.S.synaFalid = v === '1'; R(); return;
      case 'hoppa': { const h = document.getElementById('_tp-h-' + v); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      case 'uppf': A.saekjaNyjan().then(R, R); R(); return;
      case 'svara': {
        const opid = A.S.svarOpid === v || (!!(window.SvarReikningur && SvarReikningur.tilbuid(v)) && !A.S.svarLokad[v]);
        if (opid) { A.S.svarOpid = null; A.S.svarLokad[v] = 1; } else { A.S.svarOpid = v; delete A.S.svarLokad[v]; }
        A.S.claudeOpid = null; R(); return;
      }
      case 'claude-opna': A.S.claudeOpid = A.S.claudeOpid === v ? null : v; A.S.svarOpid = null; R(); return;
      case 'claude': A.tilClaude(k, v, A.S.sky[k] || '').then(() => { A.S.claudeOpid = null; render(); }); R(); return;
      case 'stjarna': A.stjarna(v); R(); return;
      // Af heila skjánum: aftur í listann, þar sem pósturinn færist eða hverfur.
      case 'svarad': if (aSkja(v)) loka(v); A.svarad(v); R(); return;
      case 'fela': if (aSkja(v)) loka(v); A.fela(v, false); R(); return;
      case 'afhylja': if (aSkja(v)) loka(v); A.fela(v, true); R(); return;
      case 'semja': A.semja(v).then(R, R); R(); return;
      case 'senda': A.senda(v).then(R, R); R(); return;
      case 'bord': { const t = A.finna(v); if (t && t.mal && window.Samthykkja && Samthykkja.velja) { Samthykkja.velja(t.mal.id); if (window.App && App.switchView) App.switchView('bord'); } return; }
    }
  }

  function open() {
    injectCss(); ensureView();
    document.querySelectorAll('.view,[id^="view-"]').forEach(x => { x.style.display = 'none'; x.classList.remove('active'); });
    const v = document.getElementById(VIEW_ID);
    v.style.display = 'block'; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-view') === NAV_KEY));
    try { localStorage.setItem('lastView', NAV_KEY); } catch (_) {}
    try { if ((location.hash || '').replace(/^#/, '') !== NAV_KEY) history.replaceState(null, '', '#' + NAV_KEY); } catch (_) {}
    render();
    const A = API();
    if (A && !A.loading()) A.load(true);
    clearInterval(_poll);
    _poll = setInterval(() => { const vv = document.getElementById(VIEW_ID); if (!vv || !vv.classList.contains('active') || document.hidden) return; const B = API(); if (B && !B.loading()) B.load(true); }, 120000);
    if (!window.__tp449Vakt) { window.__tp449Vakt = true; document.addEventListener('visibilitychange', () => { if (document.hidden) return; const vv = document.getElementById(VIEW_ID); if (vv && vv.classList.contains('active')) { const B = API(); if (B && !B.loading()) B.load(true); } }); }
  }
  function hide() { try { const v = document.getElementById(VIEW_ID); if (v) { v.style.display = 'none'; v.classList.remove('active'); } } catch (_) {} clearInterval(_poll); _poll = 0; }
  function patchSwitchView() {
    if (!window.App) { setTimeout(patchSwitchView, 150); return; }
    if (window.App._tolvupostarPatched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) { open(); return; }
      const r = orig ? orig.apply(this, arguments) : undefined;
      hide();
      return r;
    };
    for (const k in orig) { try { window.App.switchView[k] = orig[k]; } catch (_) {} }
    window.App._tolvupostarPatched = true;
  }
  function tengja() { const A = API(); if (!A) { setTimeout(tengja, 500); return; } if (A.S._eftir.indexOf(render) < 0) A.S._eftir.push(render); }
  function boot() {
    patchSwitchView(); tengja();
    if ((location.hash || '').replace(/^#/, '') === NAV_KEY) setTimeout(() => { if (window.App && App.switchView) App.switchView(NAV_KEY); else open(); }, 300);
    window.addEventListener('hashchange', () => { if ((location.hash || '').replace(/^#/, '') === NAV_KEY) open(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.TolvupostarSimi = { open, render, version: '449' };
  console.log('[449] Tölvupóstar — símasíða');
})();
