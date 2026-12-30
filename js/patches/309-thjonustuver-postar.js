/* === ÞJÓNUSTUVER PÓSTAR — kúnnaþjónusta í gegnum póst v1 (2026-08-19) ==========
 *
 * Sjálfstæð síða (view `view-thjonustuver-postar`, slug `#thjonustuver-postar`)
 * fyrir þjónustu við viðskiptavini Í GEGNUM PÓST — aðskilin frá Þjónustuborðinu
 * (patch 231), sem verður áfram innra skipulagsborð.
 *
 * Bein svör við því sem vantaði á gamla borðið (ósk Agnars):
 *   1. „badly summarized"      → ✨ AI-yfirlit sem segir NÁKVÆMLEGA hvað kúnninn
 *                                 vill, með tölum (mode:'thjonustuver' á
 *                                 /api/postur-triage).
 *   2. „important data skipped" → structured „details" (magn, upphæð, staðsetning,
 *                                 frestur, tæki, reikningsnr., tengiliður) +
 *                                 ALLTAF fullur útdráttur, engin 3-lína stytting.
 *   3. „yfirfara hverju er í raun búið að svara" → raunveruleg ✅/⚠️ svarstaða.
 *
 * SVARSTAÐA — heiðarleg, ekki „cry wolf" (staðfest á lifandi gögnum 2026-08-19):
 *   • Grunnrök = patch 286 cutOf: kúnninn á opna spurningu ef hann sendi spurningu
 *     (is_question && !fra_okkur) NÝRRI en (síðasta svar OKKAR / handvirkt „svarað").
 *   • Sendur póstur (fra_okkur) er lesinn inn með töf → EIGIN aðgerðir haldast í
 *     localStorage (svar sent héðan EÐA „✓ Merkti svarað") svo þær lifa endurhleðslu
 *     óháð innsognstöf. Freskleiki sends pósts er sýndur heiðarlega efst.
 *   • is_question ofmetur stundum (t.d. „takk fyrir") → AI `needs_action` þaggar
 *     niður ekki-aðgerðir. Gamlar spurningar (> RECENCY_DAYS) og sjálfvirkir
 *     sendendur (payday/noreply) teljast ekki „vantar svar".
 *
 * ÖRYGGI: les EINGÖNGU vinnupósthólf (felag_samskipti ⇐ email_digest eldklar@/
 * bokhald@), aldrei einkapóst. AI skrifar aldrei sjálfkrafa; póstur er ALLTAF
 * yfirfarinn fyrir sendingu.
 *
 * Public API: window.ThjonustuverPostar = { open, reload }.
 * ========================================================================== */
(() => {
  if (window.__thjonustuverPostarInstalled) return;
  window.__thjonustuverPostarInstalled = true;

  const VIEW_ID = 'view-thjonustuver-postar';
  const NAV_KEY = 'thjonustuver-postar';           // === data-view === #slug === PAGES.k
  const NAV_LABEL = '📨 Þjónustuver póstar';
  const HKEY = 'tvp_handled_v1';                    // { base_id: iso } — skyndiminni „svarað"-merkja; sannleikurinn er í samskipti_stada (21.09.2026)
  const RECENCY_DAYS = 150;                         // eldri opnar spurningar teljast ekki
  const AUTO_RE = /payday|noreply|no-reply|donotreply|do-not-reply|delivery@|mailer-daemon|postmaster|notification/i;

  // ── helpers ───────────────────────────────────────────────────────────────
  const getSB = () => (window.DB && window.DB.sb) || null;
  // DB.sb er sett í DB.init() við ræsingu — á síma getur síðan opnast (deep-link/
  // nav) ÁÐUR en það gerist. Bíðum eftir að biðlarinn verði til í stað þess að
  // kasta strax „DB.sb vantar".
  function waitForSB(ms) {
    ms = ms || 15000;
    return new Promise((resolve) => {
      const first = getSB(); if (first) return resolve(first);
      const t0 = Date.now();
      const iv = setInterval(() => {
        const sb = getSB();
        if (sb || Date.now() - t0 > ms) { clearInterval(iv); resolve(sb || null); }
      }, 200);
    });
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const me = () => { try { return localStorage.getItem('bh_me') || localStorage.getItem('me') || localStorage.getItem('slokk_me') || 'Slökkvitæki'; } catch (_) { return 'Slökkvitæki'; } };
  const emailFrom = () => { try { return ((window.AppSettings && AppSettings.path && AppSettings.path('stillingar.postur.sendandi')) || localStorage.getItem('email_from') /* 15.10.2026: sendandinn býr í AppSettings stillingar.postur (29); gamli lykillinn aðeins varagildi */) || 'Brunahólf Slökkvitæki ehf <reikningar@eldklar.is>'; } catch (_) { return 'Brunahólf Slökkvitæki ehf <reikningar@eldklar.is>'; } };
  const nowIso = () => new Date().toISOString();
  const dt = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
  const dtime = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/); return m ? (m[3] + '/' + m[2] + ' ' + m[4] + ':' + m[5]) : dt(s); };
  const daysAgo = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return null; const then = Date.parse(m[1] + '-' + m[2] + '-' + m[3]); if (isNaN(then)) return null; return Math.floor((Date.now() - then) / 86400000); };
  const isAuto = (m) => AUTO_RE.test(m.sender_email || '');
  const loadHandled = () => { try { return JSON.parse(localStorage.getItem(HKEY) || '{}') || {}; } catch (_) { return {}; } };
  const saveHandled = (h) => { try { localStorage.setItem(HKEY, JSON.stringify(h)); } catch (_) {} };
  function toast(msg, bad) {
    let host = document.getElementById('tvp-toast');
    if (!host) { host = document.createElement('div'); host.id = 'tvp-toast'; document.body.appendChild(host); }
    host.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:100093;background:' + (bad ? '#7f1d1d' : '#0f172a') +
      ';color:#fff;padding:11px 18px;border-radius:11px;font:600 13px system-ui;box-shadow:0 14px 34px rgba(0,0,0,.4);max-width:min(460px,92vw)';
    host.textContent = msg;
    clearTimeout(host._t); host._t = setTimeout(() => { host.remove(); }, bad ? 6500 : 3400);
  }

  // Gróf-flokkar (spegla patch 231 / 308) — aðeins til að lita „flokkur"-merkið.
  const FLOKKAR = {
    tilbod:     { label: 'Tilboð',     emoji: '💰', color: '#1d4ed8' },
    thjonusta:  { label: 'Þjónusta',   emoji: '🔧', color: '#0d9488' },
    brunakerfi: { label: 'Brunakerfi', emoji: '🔥', color: '#ea580c' },
    rukkun:     { label: 'Rukkun',     emoji: '💸', color: '#be123c' },
    samskipti:  { label: 'Samskipti',  emoji: '📞', color: '#d97706' },
  };

  // ── state ─────────────────────────────────────────────────────────────────
  // groups: [{ base_id, nafn, mails:[Mail], last_in, last_out, cut, open:[Mail], needs_reply, _open }]
  // Mail (normalized): { id, subject, sender_name, sender_email, snippet, received_at, fra_okkur, is_question, via }
  const STATE = {
    groups: [],
    briefs: new Map(),    // mail id -> AI brief {summary,ask,details,contact,important,needs_action,urgency,reply_hint,flokkur}
    promoted: new Set(),  // channel_ref already on Þjónustuborð
    freshestOut: '',      // nýjasti fra_okkur póstur (til að meta innsognstöf)
    filter: 'need',       // 'need' | 'all'
    search: '',
    loading: false,
    loaded: false,
  };

  // ── CSS ─────────────────────────────────────────────────────────────────────
  function injectCSS() {
    if (document.getElementById('tvp-css')) return;
    const s = document.createElement('style');
    s.id = 'tvp-css';
    s.textContent = `
      #${VIEW_ID}{ --tvp-ink:#16181d; --tvp-mut:#64748b; }
      .tvp-wrap{ max-width:1100px; margin:0 auto; padding:16px 18px 90px; font:14px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; color:var(--tvp-ink); }
      .tvp-head{ display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:12px; }
      .tvp-title{ font-size:21px; font-weight:900; letter-spacing:-.01em; display:flex; align-items:center; gap:9px; }
      .tvp-sub{ color:var(--tvp-mut); font-size:12.5px; margin-top:1px; }
      .tvp-tools{ display:flex; gap:8px; align-items:center; margin-left:auto; flex-wrap:wrap; }
      .tvp-search{ border:1px solid #d7dde8; border-radius:9px; padding:8px 12px; font-size:13px; min-width:210px; background:#fff; }
      .tvp-seg{ display:inline-flex; background:#eef1f6; border-radius:9px; padding:3px; }
      .tvp-seg button{ border:0; background:transparent; padding:6px 13px; border-radius:7px; font:700 12.5px system-ui; color:#475569; cursor:pointer; }
      .tvp-seg button.on{ background:#fff; color:#0f172a; box-shadow:0 1px 3px rgba(15,23,42,.16); }
      .tvp-btn{ border:1px solid #d0d7e2; background:#fff; color:#1f2937; border-radius:9px; padding:8px 13px; font:700 12.5px system-ui; cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:6px; }
      .tvp-btn:hover{ background:#f6f8fc; }
      .tvp-btn.dark{ background:linear-gradient(180deg,#2f333b,#191b20); color:#f1f5f9; border-color:#0a0b0d; box-shadow:inset 0 1px 0 rgba(255,255,255,.1); }
      .tvp-btn.prim{ background:#1d4ed8; border-color:#1d4ed8; color:#fff; }
      .tvp-btn:disabled{ opacity:.5; cursor:default; }
      .tvp-note{ background:#fffbeb; border:1px solid #fde68a; color:#92400e; border-radius:10px; padding:8px 12px; font-size:12px; margin-bottom:12px; display:flex; gap:8px; align-items:flex-start; }
      .tvp-card{ background:#fff; border:1px solid #e6eaf1; border-radius:14px; margin-bottom:12px; box-shadow:0 2px 12px -6px rgba(15,23,42,.22); overflow:hidden; }
      .tvp-chead{ display:flex; align-items:center; gap:11px; padding:13px 15px; cursor:pointer; border-left:5px solid transparent; }
      .tvp-card.need .tvp-chead{ border-left-color:#f59e0b; }
      .tvp-card.done .tvp-chead{ border-left-color:#10b981; }
      .tvp-cbadge{ width:34px; height:34px; border-radius:9px; background:#eef2ff; color:#3730a3; font-weight:800; font-size:15px; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
      .tvp-cname{ font-weight:800; font-size:15.5px; }
      .tvp-cmeta{ color:var(--tvp-mut); font-size:11.5px; margin-top:1px; display:flex; gap:8px; flex-wrap:wrap; }
      .tvp-state{ margin-left:auto; font-weight:800; font-size:12px; padding:5px 11px; border-radius:99px; white-space:nowrap; flex:0 0 auto; }
      .tvp-state.need{ background:#fff7ed; color:#b45309; border:1px solid #fed7aa; }
      .tvp-state.done{ background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; }
      .tvp-caret{ color:#94a3b8; font-size:13px; transition:transform .15s; }
      .tvp-card.open .tvp-caret{ transform:rotate(90deg); }
      .tvp-body{ display:none; padding:2px 15px 14px; }
      .tvp-card.open .tvp-body{ display:block; }
      .tvp-mail{ border:1px solid #eef1f6; border-radius:11px; padding:10px 12px; margin-top:9px; background:#fcfdff; }
      .tvp-mail.out{ background:#f5f7fb; border-style:dashed; }
      .tvp-mrow{ display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; }
      .tvp-dir{ font-size:11px; font-weight:800; padding:1px 7px; border-radius:6px; }
      .tvp-dir.in{ background:#eff6ff; color:#1d4ed8; }
      .tvp-dir.out{ background:#f1f5f9; color:#475569; }
      .tvp-msubj{ font-weight:800; font-size:13.5px; }
      .tvp-when{ color:var(--tvp-mut); font-size:11.5px; margin-left:auto; white-space:nowrap; }
      .tvp-open{ font-size:10px; font-weight:800; color:#b45309; background:#fff7ed; border:1px solid #fed7aa; padding:1px 6px; border-radius:6px; }
      .tvp-snip{ white-space:pre-wrap; color:#334155; font-size:12.5px; margin:6px 0 0; background:#fff; border-left:3px solid #dbe2ec; padding:6px 10px; border-radius:0 7px 7px 0; }
      .tvp-brief{ border:1.5px solid #c7d2fe; background:linear-gradient(180deg,#f5f7ff,#eef2ff); border-radius:11px; padding:9px 11px; margin-top:8px; }
      .tvp-brief .lead{ font-size:10.5px; font-weight:900; color:#4338ca; letter-spacing:.05em; margin-bottom:4px; display:flex; align-items:center; gap:6px; flex-wrap:wrap; }
      .tvp-briefsum{ font-size:13.5px; font-weight:700; color:#1e293b; }
      .tvp-ask{ font-size:12.5px; color:#334155; margin-top:3px; }
      .tvp-details{ display:flex; flex-wrap:wrap; gap:6px; margin-top:7px; }
      .tvp-kv{ display:inline-flex; align-items:baseline; gap:5px; background:#fff; border:1px solid #dbe2f2; border-radius:8px; padding:3px 9px; font-size:11.5px; }
      .tvp-kv b{ color:#475569; font-weight:800; }
      .tvp-kv span{ color:#0f172a; font-weight:700; }
      .tvp-contact{ margin-top:7px; font-size:12px; color:#334155; display:flex; gap:12px; flex-wrap:wrap; }
      .tvp-contact a{ color:#0d9488; font-weight:700; text-decoration:none; }
      .tvp-hint{ font-size:12px; color:#3730a3; margin-top:6px; }
      .tvp-hint b{ font-weight:800; }
      .tvp-chip{ display:inline-flex; align-items:center; gap:4px; font-size:11px; font-weight:800; padding:2px 9px; border-radius:99px; white-space:nowrap; }
      .tvp-imp{ background:#fef2f2; color:#b91c1c; border:1px solid #fecaca; }
      .tvp-noact{ background:#f1f5f9; color:#64748b; border:1px solid #e2e8f0; }
      .tvp-acts{ display:flex; gap:8px; margin-top:12px; flex-wrap:wrap; }
      .tvp-empty{ text-align:center; color:#94a3b8; padding:52px 16px; font-size:14px; }
      .tvp-empty b{ color:#64748b; }
      .tvp-load{ text-align:center; color:#64748b; padding:44px 16px; }
      /* reply modal */
      #tvp-backdrop{ position:fixed; inset:0; background:rgba(10,12,18,.55); z-index:100086; }
      #tvp-modal{ position:fixed; top:4vh; left:50%; transform:translateX(-50%); width:min(680px,95vw); max-height:92vh; display:flex; flex-direction:column; z-index:100087; background:#fff; border-radius:14px; box-shadow:0 30px 80px rgba(0,0,0,.5); overflow:hidden; font:13px/1.5 system-ui; }
      #tvp-modal .mhead{ display:flex; align-items:center; gap:9px; background:linear-gradient(180deg,#2e3037,#17181c); color:#e2e8f0; padding:12px 15px; }
      #tvp-modal .mhead h3{ margin:0; font-size:14px; }
      #tvp-modal .mhead .sub{ color:#94a3b8; font-size:11.5px; }
      #tvp-modal .mbody{ padding:13px 15px; overflow-y:auto; }
      #tvp-modal label{ display:block; font-size:11px; font-weight:800; color:#475569; text-transform:uppercase; letter-spacing:.05em; margin:9px 0 4px; }
      #tvp-modal input, #tvp-modal textarea{ width:100%; border:1px solid #d7dde8; border-radius:9px; padding:9px 11px; font:13px system-ui; box-sizing:border-box; }
      #tvp-modal textarea{ min-height:190px; resize:vertical; line-height:1.55; }
      #tvp-modal .mfoot{ display:flex; align-items:center; gap:9px; padding:11px 15px; border-top:1px solid #eef1f6; flex-wrap:wrap; }
      #tvp-modal .mmsg{ font-size:12px; font-weight:700; }
      #tvp-modal .mmsg.ok{ color:#047857; } #tvp-modal .mmsg.bad{ color:#b91c1c; }
      #tvp-modal .mx{ margin-left:auto; }
      .tvp-fyr{ color:inherit; text-decoration:underline; text-decoration-color:rgba(15,23,42,.28); text-underline-offset:3px; }
      .tvp-fyr:hover{ text-decoration-color:currentColor; }
      .tvp-virkni{ margin:0 0 10px; padding:8px 11px; border:1px solid #e2e8f0; border-radius:8px; background:#f8fafc; font-size:12.5px; color:#334155; }
      .tvp-virkni.ok{ border-color:#86efac; background:#f0fdf4; color:#14532d; }
      @media (max-width:640px){ .tvp-wrap{ padding:12px 11px 90px; } .tvp-state{ margin-left:0; } #tvp-modal{ top:0; width:100vw; max-height:100vh; border-radius:0; } }
    `;
    document.head.appendChild(s);
  }

  // ── per-group compute (patch 286 cutOf + eigin merki + recency + auto-sendendur) ─
  function computeGroup(g, handled) {
    g.mails.sort((a, b) => String(b.received_at).localeCompare(String(a.received_at)));
    const realIn = g.mails.filter((m) => !m.fra_okkur && !isAuto(m));
    const outs = g.mails.filter((m) => m.fra_okkur);
    g.last_in = realIn.length ? realIn[0].received_at : '';
    g.last_out = outs.length ? outs[0].received_at : '';
    const hm = (handled && handled[g.base_id]) || '';
    const v = STATE.virkni ? STATE.virkni.get(String(g.base_id)) : null;
    const iso = (x) => { const t = Date.parse(x); return isNaN(t) ? '' : new Date(t).toISOString(); };
    g.virkni = v || null;
    g.virkni_dags = v ? [v.sidasti_reikningur, v.sidasta_sala, v.sidasta_skyrsla].filter(Boolean).map((x) => iso(x.dags)).filter(Boolean).sort().pop() || '' : '';
    // seinni af: svar okkar / handvirkt merki / reikningur, sala eða skýrsla (fyrirtaeki_virkni, 11.09.2026)
    g.cut = [g.last_out, hm, g.virkni_dags].filter(Boolean).map(iso).filter(Boolean).sort().pop() || '';
    g.afgreitt_med_virkni = !!(g.virkni_dags && g.virkni_dags === g.cut && g.virkni_dags > iso(g.last_in || 0));
    g.open = realIn.filter((m) => m.is_question && String(m.received_at) > String(g.cut) && (daysAgo(m.received_at) == null || daysAgo(m.received_at) <= RECENCY_DAYS));
    g.needs_reply = actionableOpen(g).length > 0;
  }
  // Opnar spurningar sem AI hefur EKKI merkt „þarf ekkert svar" (default: telst með).
  // ATH: briefs eru lyklaðar á STRENG (Object.keys úr /api), m.id er tala → String().
  const briefOf = (m) => STATE.briefs.get(String(m && m.id));
  function actionableOpen(g) { return (g.open || []).filter((m) => { const b = briefOf(m); return !b || b.needs_action !== false; }); }

  // ── 21.09.2026 (úttekt): geymd AI-yfirlit (public.postur_ai_yfirlit, PK mail_id text) ──────────
  // Lestur má ALDREI brjóta síðuna: bregðist hann er aðeins varað við og greint upp á nýtt eins og áður.
  async function loadBriefs(sb, payload) {
    try {
      const ids = [];
      ((payload && payload.customers) || []).forEach((c) => (c.mails || []).forEach((r) => { if (r && r.id != null && r.fra_okkur !== true) ids.push(String(r.id)); }));
      const uniq = Array.from(new Set(ids));
      const hlutar = [];
      for (let i = 0; i < uniq.length; i += 200) hlutar.push(uniq.slice(i, i + 200));
      const svor = await Promise.all(hlutar.map((hl) => sb.from('postur_ai_yfirlit').select('mail_id,yfirlit').in('mail_id', hl)));
      svor.forEach((r) => {
        if (r.error) { console.warn('[tvp] postur_ai_yfirlit lestur', r.error); return; }
        (r.data || []).forEach((x) => { if (x && x.yfirlit && typeof x.yfirlit === 'object') STATE.briefs.set(String(x.mail_id), x.yfirlit); });
      });
    } catch (e) { console.warn('[tvp] postur_ai_yfirlit lestur', e); }
  }
  // Vistun kastar aldrei — yfirlitin eru nothæf í minni þótt hún bregðist (þá er greint aftur næst).
  async function saveBriefs(results, model) {
    try {
      const sb = getSB(); if (!sb) throw new Error('DB.sb vantar');
      const rows = Object.keys(results || {}).filter((id) => results[id] && typeof results[id] === 'object')
        .map((id) => ({ mail_id: String(id), yfirlit: results[id], model: model || null }));
      if (!rows.length) return;
      const { error } = await sb.from('postur_ai_yfirlit').upsert(rows, { onConflict: 'mail_id' });
      if (error) throw error;
    } catch (e) {
      console.warn('[tvp] postur_ai_yfirlit vistun brást', e);
      try { if (window.logProblem) window.logProblem('postur_ai_yfirlit_save_failed', String((e && e.message) || e).slice(0, 160)); } catch (_) {}
    }
  }

  // ── 21.09.2026 (úttekt): „svarað"-merkið býr í samskipti_stada (PK fyrirtaeki_id — sama tafla og 286/287) ──
  // Merkið gildir fyrir ALLAR byggingar félagsins (sama regla og 286 markHandled / 287 tMark).
  // localStorage (HKEY) er áfram skyndiminni + varaleið svo ekkert glatist ef netkallið bregst.
  const hver = () => { try { return localStorage.getItem('ky_me') || localStorage.getItem('bs_employee') || (window.BordStarfsmadur && BordStarfsmadur.innskradur ? BordStarfsmadur.innskradur() : '') || me(); } catch (_) { return me(); } };
  const tms = (x) => { const t = Date.parse(x || ''); return isNaN(t) ? 0 : t; };
  async function saveHandledServer(sb, pairs) {   // pairs: [[base_id, iso]]
    const nu = nowIso(), who = hver(), rows = [];
    for (const p of pairs) {
      let ids = (STATE.sibs && STATE.sibs.get(String(p[0]))) || [];
      if (!ids.length) {
        const r = await sb.from('fyrirtaeki').select('id').eq('customer_base_id', p[0]).is('deleted_at', null);
        if (r.error) throw r.error;
        ids = (r.data || []).map((x) => x.id);
      }
      if (!ids.length) throw new Error('engin bygging (fyrirtaeki) fannst á base ' + p[0]);
      ids.forEach((id) => rows.push({ fyrirtaeki_id: id, handled_at: p[1], handled_by: who, updated_at: nu }));
    }
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from('samskipti_stada').upsert(rows.slice(i, i + 500), { onConflict: 'fyrirtaeki_id' });
      if (error) throw error;
    }
  }
  // Les stöðu þjónsins, sameinar við staðbundna kortið (nýrra merkið ræður) og flytur staðbundin merki
  // sem þjónninn á ekki upp — einu sinni: eftir flutning eru þau jöfn og ekkert er sent næst.
  // Bregðist lesturinn er EKKERT skrifað upp (eldra staðbundið merki mætti ekki yfirskrifa nýrra á þjóni).
  async function syncHandled(sb, local) {
    const h = local || {};
    try {
      const idToBase = new Map();
      STATE.sibs.forEach((ids, base) => ids.forEach((id) => idToBase.set(String(id), base)));
      const all = Array.from(idToBase.keys());
      const hlutar = [];
      for (let i = 0; i < all.length; i += 200) hlutar.push(all.slice(i, i + 200));
      const svor = await Promise.all(hlutar.map((hl) => sb.from('samskipti_stada').select('fyrirtaeki_id,handled_at').in('fyrirtaeki_id', hl)));
      const server = {};
      svor.forEach((r) => {
        if (r.error) throw r.error;
        (r.data || []).forEach((x) => { const b = idToBase.get(String(x.fyrirtaeki_id)); if (b && tms(x.handled_at) > tms(server[b])) server[b] = x.handled_at; });
      });
      Object.keys(server).forEach((b) => { if (tms(server[b]) > tms(h[b])) h[b] = new Date(tms(server[b])).toISOString(); });
      saveHandled(h);
      const upp = Object.keys(h).filter((b) => STATE.sibs.has(String(b)) && tms(h[b]) > tms(server[b])).map((b) => [b, h[b]]);
      if (upp.length) {
        try { await saveHandledServer(sb, upp); }
        catch (e) { console.warn('[tvp] flutningur „svarað"-merkja á þjón brást — reynt aftur næst', e); }
      }
    } catch (e) { console.warn('[tvp] samskipti_stada lestur brást — nota staðbundin merki', e); }
    return h;
  }

  // ── DATA LAYER ──────────────────────────────────────────────────────────────
  // felag_samskipti er DÝR view (lateral address-matching) — full scan fellur á
  // statement_timeout úr anon (mælt 2026-08-19: 500 statement timeout). Því er
  // hópunin gerð server-hlið í public.tv_postar_list() (SECURITY DEFINER, hækkað
  // timeout, sql/2026-08-19_tv_postar_list.sql). Svarstaða/AI/„svarað" áfram hér.
  async function loadData() {
    const sb = await waitForSB(); if (!sb) throw new Error('Gagnagrunnur (DB) varð ekki tilbúinn — reyndu að endurhlaða síðuna');
    STATE.loading = true;

    // 1) Efnisleg gögn (in-service kúnnar + póstar hópaðir) frá server-fallinu.
    let payload;
    try {
      const { data, error } = await sb.rpc('tv_postar_list');
      if (error) throw error;
      payload = data || {};
    } catch (e) { STATE.loading = false; throw e; }
    STATE.freshestOut = payload.freshest_outbound || '';
    // 28.09.2026 (Agnar: „ekki að syncast inn"): freshest_outbound er síðasti póstur OKKAR til kúnna í þjónustu — ekki
    // hvenær pósthólfið var lesið inn. Enginn póstur til kúnna í 3 daga lét borðann segja að innlestur væri stopp,
    // þótt gmail-ingest-background læsi SENT á 2 klst fresti. Borðinn mælir nú raunverulega innlesturinn.
    try {
      const { data: fi } = await sb.from('email_digest').select('fetched_at').eq('account', 'eldklar@eldklar.is')
        .order('fetched_at', { ascending: false }).limit(1);
      STATE.lesidInn = (fi && fi[0] && fi[0].fetched_at) || '';
    } catch (_) { STATE.lesidInn = ''; }

    // 2) Hvað er þegar á Þjónustuborðinu (channel_ref='email:<id>') → forðast tvítak.
    STATE.promoted = new Set();
    try {
      const data = await DB.fetchAll((from, to) => sb.from('thjonustubeidni').select('channel_ref').eq('source', 'email').is('deleted_at', null).order('id').range(from, to));
      (data || []).forEach((r) => { if (r.channel_ref) STATE.promoted.add(r.channel_ref); });
    } catch (_) {}

    // 2b) Saga fyrirtækja (fyrirtaeki_virkni — uppfærð á hverjum morgni og með „🔄 Uppfæra") og auðkenni
    //     fyrirtækis svo nafnið sé smellanlegt.
    STATE.virkni = new Map();
    STATE.fyrId = new Map();
    STATE.sibs = new Map();   // base_id (strengur) -> [fyrirtaeki.id] (21.09.2026)
    try {
      const ids = (payload.customers || []).map((c) => c.base_id).filter(Boolean);
      for (let i = 0; i < ids.length; i += 150) {
        const hluti = ids.slice(i, i + 150);
        const [rv, rf] = await Promise.all([
          sb.from('fyrirtaeki_virkni').select('customer_base_id,fyrirtaeki_id,sidasta_sala,sidasti_reikningur,sidasta_skyrsla,reiknad_at').in('customer_base_id', hluti),
          sb.from('fyrirtaeki').select('id,customer_base_id').in('customer_base_id', hluti).is('deleted_at', null).order('id')
        ]);
        (rv.data || []).forEach((x) => STATE.virkni.set(String(x.customer_base_id), x));
        (rf.data || []).forEach((x) => { if (!STATE.fyrId.has(String(x.customer_base_id))) STATE.fyrId.set(String(x.customer_base_id), x.id); });
        // 21.09.2026 (úttekt): allar byggingar félagsins — samskipti_stada er lykluð á fyrirtaeki_id.
        (rf.data || []).forEach((x) => { const k = String(x.customer_base_id); if (!STATE.sibs.has(k)) STATE.sibs.set(k, []); STATE.sibs.get(k).push(x.id); });
      }
    } catch (_) {}

    // 3) Byggja hópa + reikna svarstöðu client-hlið (handled-marks, needs_action, recency).
    // 21.09.2026 (úttekt): „svarað"-merkið er gagnastaða → lesið úr samskipti_stada (sama tafla og 286/287),
    // localStorage er aðeins skyndiminni/varaleið.
    const handled = await syncHandled(sb, loadHandled());
    // 21.09.2026 (úttekt): geymd AI-yfirlit sótt ÁÐUR en hópar eru reiknaðir (needs_action ræður „vantar svar")
    // og áður en autoAnalyze() keyrir — annars er greitt fyrir sömu Haiku-greininguna við hverja opnun.
    await loadBriefs(sb, payload);
    const groups = [];
    for (const c of (payload.customers || [])) {
      const g = {
        base_id: c.base_id,
        nafn: c.nafn || 'Óþekkt fyrirtæki',
        mails: (c.mails || []).map((r) => ({
          id: r.id, subject: r.subject || '(ekkert efni)',
          sender_name: r.sender_name || '', sender_email: r.sender_email || '',
          snippet: r.snippet || '', is_question: r.is_question === true,
          fra_okkur: r.fra_okkur === true, received_at: r.received_at || '', via: r.via || '',
        })),
        _open: false,
      };
      computeGroup(g, handled);
      groups.push(g);
    }
    groups.sort((a, b) => (Number(b.needs_reply) - Number(a.needs_reply)) || String(b.last_in).localeCompare(String(a.last_in)));
    STATE.groups = groups;
    STATE.loading = false; STATE.loaded = true;
  }

  const visibleGroups = () => {
    const q = STATE.search.trim().toLowerCase();
    return STATE.groups.filter((g) => {
      if (STATE.filter === 'need' && !g.needs_reply) return false;
      if (q) {
        const hay = (g.nafn + ' ' + g.mails.map((m) => m.subject + ' ' + m.snippet + ' ' + m.sender_email).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  };

  // ── AI-yfirlit (batch, mode:'thjonustuver') ──────────────────────────────────
  async function analyzeGroup(g, btn) {
    const targets = (g.open.length ? g.open : g.mails.filter((m) => !m.fra_okkur && !isAuto(m))).filter((m) => !STATE.briefs.has(String(m.id))).slice(0, 12);
    if (!targets.length) { render(); return; }
    if (btn) { btn.disabled = true; btn.textContent = '✨ Greini…'; }
    try {
      const r = await fetch('/api/postur-triage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'thjonustuver',
          items: targets.map((m) => ({ id: m.id, title: m.subject, notes: m.snippet, customer_nafn: g.nafn })),
        }),
      });
      const out = await r.json();
      if (!r.ok) { toast('AI-villa: ' + (out.error || r.status), true); return; }
      const results = out.results || {};
      Object.keys(results).forEach((id) => STATE.briefs.set(String(id), results[id]));
      // 21.09.2026 (úttekt): geyma yfirlitin á þjóni svo næsta opnun (og hinar vélarnar) greini ekki aftur.
      saveBriefs(results, out.model);   // kastar aldrei; ekki beðið eftir
      computeGroup(g, loadHandled());   // needs_action gæti hafa þaggað niður opna spurningu
    } catch (e) { toast('Netvilla: ' + (e.message || e), true); return; }
    finally { if (btn) btn.disabled = false; }
    render();
  }

  // ── Merkja svarað (eigin merki — lifir endurhleðslu, óháð innsognstöf) ────────
  function markHandled(g) {
    const at = nowIso();
    const h = loadHandled(); h[g.base_id] = at; saveHandled(h);
    computeGroup(g, h);
    toast('✓ Merkt svarað: ' + g.nafn);
    render();
    // 21.09.2026 (úttekt): merkið er gagnastaða → skrifað í samskipti_stada svo allar vélar sjái það.
    // Bregðist það lifir merkið í localStorage og syncHandled() flytur það upp við næstu hleðslu.
    (async () => { const sb = getSB(); if (!sb) throw new Error('DB.sb vantar'); await saveHandledServer(sb, [[g.base_id, at]]); })().catch((e) => {
      console.warn('[tvp] samskipti_stada vistun brást', e);
      try { if (window.logProblem) window.logProblem('samskipti_stada_save_failed', 'base ' + g.base_id + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      toast('⚠ „Svarað" vistaðist aðeins á þessari vél — ekki á þjóni (' + String((e && e.message) || e).slice(0, 80) + ')', true);
    });
  }

  // ── Flytja á Þjónustuborð ────────────────────────────────────────────────────
  async function promote(g) {
    const sb = getSB(); if (!sb) return;
    const m = g.open[0] || g.mails.filter((x) => !x.fra_okkur && !isAuto(x))[0] || g.mails[0];
    if (!m) return;
    const ref = 'email:' + m.id;
    if (STATE.promoted.has(ref)) { toast('Þegar á Þjónustuborði'); return; }
    const brief = briefOf(m) || {};
    const row = {
      title: m.subject || ('Póstur frá ' + g.nafn),
      notes: m.snippet || '',
      customer_base_id: g.base_id, customer_nafn: g.nafn,
      source: 'email', created_by: 'thjonustuver-postar', channel_ref: ref,
      status: 'nytt', created_at: nowIso(),
    };
    if (brief.summary) row.summary = brief.summary;
    if (brief.flokkur && FLOKKAR[brief.flokkur]) row.flokkur = brief.flokkur;
    if (brief.important === true) row.important = true;
    try {
      const r = await sb.from('thjonustubeidni').insert(row); if (r.error) throw r.error;
      STATE.promoted.add(ref);
      toast('→ Flutt á Þjónustuborð: ' + g.nafn);
    } catch (e) { toast('Villa: ' + (e.message || e), true); return; }
    render();
  }

  // ── Svara (uppkast → yfirferð → sending) ─────────────────────────────────────
  let MODAL = null;
  function closeModal() { ['tvp-backdrop', 'tvp-modal'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); }); MODAL = null; document.removeEventListener('keydown', onModalKey); }
  function onModalKey(e) { if (e.key === 'Escape') closeModal(); }
  function openReply(g) {
    const m = g.open[0] || g.mails.filter((x) => !x.fra_okkur && !isAuto(x))[0];
    if (!m) { toast('Enginn póstur frá kúnna til að svara'); return; }
    injectCSS(); closeModal();
    const bd = document.createElement('div'); bd.id = 'tvp-backdrop'; bd.addEventListener('click', closeModal);
    const md = document.createElement('div'); md.id = 'tvp-modal';
    md.innerHTML =
      '<div class="mhead"><div><h3>✍️ Svara — ' + esc(g.nafn) + (window.svKodi ? window.svKodi('SV-20') : '') + '</h3>' +
        '<div class="sub">Til: ' + esc(m.sender_email || m.sender_name || '—') + '</div></div>' +
        '<button class="tvp-btn mx" id="tvp-mx" style="background:#23252c;color:#e2e8f0;border-color:#3a3d45">✕</button></div>' +
      '<div class="mbody">' +
        '<div style="background:#f8fafc;border:1px solid #eef1f6;border-radius:9px;padding:8px 11px;font-size:12px;color:#334155">' +
          '<b>' + esc(m.subject || '') + '</b><div style="white-space:pre-wrap;margin-top:4px;max-height:120px;overflow:auto">' + esc(m.snippet || '') + '</div></div>' +
        '<label>Efni</label><input id="tvp-subj" value="' + esc('Re: ' + (m.subject || '')) + '">' +
        '<label>Leiðbeining til AI (valfrjálst)</label><input id="tvp-instr" placeholder="t.d. „staðfestu að við sendum reikning á morgun"">' +
        '<label>Svar</label><textarea id="tvp-reply" placeholder="Skrifaðu svar — eða ýttu á ✨ Semja uppkast"></textarea>' +
        '<label>Viðhengi</label><div id="tvp-vidh"></div>' +
      '</div>' +
      '<div class="mfoot">' +
        '<button class="tvp-btn dark" id="tvp-gen">✨ Semja uppkast</button>' +
        '<span class="mmsg" id="tvp-mmsg"></span>' +
        '<button class="tvp-btn mx" id="tvp-cancel">Hætta við</button>' +
        '<button class="tvp-btn prim" id="tvp-send">📤 Senda svar</button>' +
      '</div>';
    document.body.appendChild(bd); document.body.appendChild(md);
    const vidh = document.getElementById('tvp-vidh');
    MODAL = { g, m, eigin: vidh && window.EiginVidhengi ? EiginVidhengi.setja(vidh) : null };   // 30.12.2026: eigin viðhengi (601)
    document.addEventListener('keydown', onModalKey);
    document.getElementById('tvp-mx').addEventListener('click', closeModal);
    document.getElementById('tvp-cancel').addEventListener('click', closeModal);
    document.getElementById('tvp-gen').addEventListener('click', genReply);
    document.getElementById('tvp-send').addEventListener('click', sendReply);
  }
  const mSet = (t, cls) => { const el = document.getElementById('tvp-mmsg'); if (el) { el.textContent = t; el.className = 'mmsg ' + (cls || ''); } };
  async function genReply() {
    if (!MODAL) return;
    const { g, m } = MODAL;
    const gen = document.getElementById('tvp-gen'); const ta = document.getElementById('tvp-reply'); const subj = document.getElementById('tvp-subj');
    gen.disabled = true; mSet('Semur uppkast…');
    try {
      const r = await fetch('/api/postur-reply', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: { sender_name: m.sender_name, sender_email: m.sender_email, subject: m.subject, body: m.snippet || '' },
          customer: { name: g.nafn, kt: '' },
          instruction: (document.getElementById('tvp-instr').value || '').trim(),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
      if (d.body) ta.value = d.body;
      if (d.subject && subj) subj.value = d.subject;
      mSet('✓ Uppkast tilbúið — yfirfarðu það', 'ok');
    } catch (e) { mSet('Villa: ' + (e.message || e), 'bad'); }
    finally { gen.disabled = false; }
  }
  async function sendReply() {
    if (!MODAL) return;
    const minn = MODAL, { g, m, eigin } = minn;
    const to = (m.sender_email || '').trim();
    const subject = (document.getElementById('tvp-subj').value || '').trim() || ('Re: ' + (m.subject || ''));
    const bodyTxt = (document.getElementById('tvp-reply').value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { mSet('Netfang kúnnans er ógilt', 'bad'); return; }
    if (!bodyTxt) { mSet('Svarið er tómt', 'bad'); return; }
    if (!window.confirm('Senda svar á ' + to + '?')) return;
    const btn = document.getElementById('tvp-send'); btn.disabled = true; mSet('Sendi…');
    const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#0f172a;white-space:pre-wrap;line-height:1.6">' + esc(bodyTxt) + '</div>';
    try {
      const attachments = eigin ? await eigin.tilbuin() : [];
      if (MODAL !== minn) return;   // glugganum var lokað á meðan skráin var lesin
      const payload = Object.assign({ from: emailFrom(), to: [to], subject, html }, attachments.length ? { attachments } : {});
      // /api/email-send (Resend) er dautt fyrir eldklar.is — engin varaleið, sjá 240.
      if (!(window.AppMail && window.AppMail.send)) throw new Error('Póstleiðin (AppMail) hefur ekki hlaðist — endurhlaðið síðuna. Ekkert var sent.');
      const r = await window.AppMail.send(payload);
      if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.message || e.error || ('HTTP ' + r.status)); }
      mSet('✓ Svar sent á ' + to, 'ok');
      toast('✓ Svar sent á ' + to);
      markHandled(g);   // eigin merki → helst svarað þótt sendur póstur sé ólesinn inn
      setTimeout(() => { closeModal(); render(); }, 1000);
    } catch (e) { mSet('Villa: ' + (e.message || e), 'bad'); btn.disabled = false; }
  }

  // ── RENDER ────────────────────────────────────────────────────────────────
  function briefHtml(m) {
    const b = briefOf(m);
    if (!b) return '';
    const det = (b.details || []).map((d) => '<span class="tvp-kv"><b>' + esc(d.label) + '</b><span>' + esc(d.value) + '</span></span>').join('');
    const c = b.contact || null;
    const contact = c ? '<div class="tvp-contact">' +
      (c.name ? '<span>👤 ' + esc(c.name) + '</span>' : '') +
      (c.phone ? '<span>📞 <a href="tel:' + esc(c.phone) + '">' + esc(c.phone) + '</a></span>' : '') +
      (c.email ? '<span>✉️ <a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a></span>' : '') + '</div>' : '';
    const fl = (b.flokkur && FLOKKAR[b.flokkur]) ? '<span class="tvp-chip" style="background:' + FLOKKAR[b.flokkur].color + '18;color:' + FLOKKAR[b.flokkur].color + ';border:1px solid ' + FLOKKAR[b.flokkur].color + '44">' + FLOKKAR[b.flokkur].emoji + ' ' + esc(FLOKKAR[b.flokkur].label) + '</span>' : '';
    return '<div class="tvp-brief">' +
      '<div class="lead">✨ AI-YFIRLIT' + (b.important ? ' <span class="tvp-chip tvp-imp">❗ ÁRÍÐANDI</span>' : '') + (b.needs_action === false ? ' <span class="tvp-chip tvp-noact">✓ Þarf ekkert svar</span>' : '') + ' ' + fl + '</div>' +
      (b.summary ? '<div class="tvp-briefsum">' + esc(b.summary) + '</div>' : '') +
      (b.ask ? '<div class="tvp-ask">' + esc(b.ask) + '</div>' : '') +
      (det ? '<div class="tvp-details">' + det + '</div>' : '') +
      contact +
      (b.reply_hint ? '<div class="tvp-hint"><b>Næsta skref:</b> ' + esc(b.reply_hint) + '</div>' : '') +
    '</div>';
  }
  function mailHtml(g, m) {
    const isOpen = g.open.some((x) => x.id === m.id);
    return '<div class="tvp-mail' + (m.fra_okkur ? ' out' : '') + '">' +
      '<div class="tvp-mrow">' +
        '<span class="tvp-dir ' + (m.fra_okkur ? 'out' : 'in') + '">' + (m.fra_okkur ? '← Frá okkur' : '→ Frá kúnna') + '</span>' +
        '<span class="tvp-msubj">' + esc(m.subject) + '</span>' +
        (isOpen ? '<span class="tvp-open">OPIN SPURNING</span>' : '') +
        '<span class="tvp-when">' + dtime(m.received_at) + '</span>' +
      '</div>' +
      (m.snippet ? '<div class="tvp-snip">' + esc(m.snippet) + '</div>' : '') +
      (m.fra_okkur ? '' : briefHtml(m)) +
    '</div>';
  }
  function virkniHtml(g) {
    const v = g.virkni;
    if (!v) return '';
    const d = (s) => { const t = Date.parse(s); if (isNaN(t)) return ''; const x = new Date(t); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear(); };
    const rk = v.sidasti_reikningur, sk = v.sidasta_skyrsla, sl = v.sidasta_sala, parts = [];
    if (rk) parts.push('🧾 Reikningur ' + esc(rk.num || '') + ' ' + d(rk.dags) + (rk.paid_at ? ' · greiddur ' + d(rk.paid_at) : ' · ógreiddur'));
    else if (sl) parts.push('🛒 Sala ' + esc(sl.num || '') + ' ' + d(sl.dags));
    if (sk) parts.push('📄 ' + (sk.doc_type === 'brunakerfi' ? 'Brunakerfisskýrsla' : 'Úttektarskýrsla') + ' ' + d(sk.dags));
    if (!parts.length) return '';
    return '<div class="tvp-virkni' + (g.afgreitt_med_virkni ? ' ok' : '') + '">' +
      (g.afgreitt_med_virkni ? '<b>✓ Líklega afgreitt</b> — eftir síðasta póst kúnnans: ' : 'Síðast hjá fyrirtækinu: ') + parts.join(' · ') + '</div>';
  }
  function groupHtml(g) {
    const open = g._open === true;
    const initials = (g.nafn || '?').trim().slice(0, 2).toUpperCase();
    const dgo = daysAgo(g.last_in);
    const meta = [];
    if (g.last_in) meta.push('Síðast frá kúnna: ' + dt(g.last_in) + (dgo != null ? ' (' + (dgo === 0 ? 'í dag' : dgo + ' d.') + ')' : ''));
    meta.push(g.mails.length + ' póstar');
    const actN = actionableOpen(g).length;
    const shown = open ? g.mails : g.mails.slice(0, Math.max(g.open.length, 1));
    const promoteId = 'email:' + ((g.open[0] || g.mails[0] || {}).id);
    return '<div class="tvp-card ' + (g.needs_reply ? 'need' : 'done') + (open ? ' open' : '') + '" data-base="' + esc(g.base_id) + '">' +
      '<div class="tvp-chead" data-toggle="' + esc(g.base_id) + '">' +
        '<div class="tvp-cbadge">' + esc(initials) + '</div>' +
        '<div style="min-width:0"><div class="tvp-cname">🏢 ' + (STATE.fyrId && STATE.fyrId.get(String(g.base_id))
          ? '<a class="tvp-fyr" href="#company/' + STATE.fyrId.get(String(g.base_id)) + '" data-fyr="' + STATE.fyrId.get(String(g.base_id)) + '" title="Opna fyrirtækið">' + esc(g.nafn) + '</a>'
          : esc(g.nafn)) + '</div><div class="tvp-cmeta">' + esc(meta.join(' · ')) + '</div></div>' +
        '<span class="tvp-state ' + (g.needs_reply ? 'need' : 'done') + '">' + (g.needs_reply ? '⚠️ Vantar svar' + (actN > 1 ? ' (' + actN + ')' : '') : g.afgreitt_med_virkni ? '✅ Afgreitt' : '✅ Svarað') + '</span>' +
        '<span class="tvp-caret">▶</span>' +
      '</div>' +
      '<div class="tvp-body">' +
        virkniHtml(g) +
        shown.map((m) => mailHtml(g, m)).join('') +
        '<div class="tvp-acts">' +
          '<button class="tvp-btn prim" data-act="reply" data-base="' + esc(g.base_id) + '">✍️ Svara</button>' +
          '<button class="tvp-btn dark" data-act="ai" data-base="' + esc(g.base_id) + '">✨ AI-yfirlit</button>' +
          (g.needs_reply ? '<button class="tvp-btn" data-act="mark" data-base="' + esc(g.base_id) + '">✓ Merki svarað</button>' : '') +
          (STATE.promoted.has(promoteId) ?
            '<button class="tvp-btn" disabled>✓ Á Þjónustuborði</button>' :
            '<button class="tvp-btn" data-act="promote" data-base="' + esc(g.base_id) + '">→ Flytja á Þjónustuborð</button>') +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function freshnessNote() {
    const host = document.getElementById('tvp-note'); if (!host) return;
    // Innlestur keyrir á 2 klst fresti (netlify.toml, gmail-ingest-background :35) — viðvörun aðeins ef hann hefur
    // raunverulega fallið niður (> 5 klst). Óþekkt staða = enginn borði, frekar en borði sem segir ósatt.
    const t = Date.parse(STATE.lesidInn || '');
    const klst = isNaN(t) ? null : Math.floor((Date.now() - t) / 3600000);
    if (STATE.loaded && klst != null && klst >= 5) {
      const d = new Date(t), kl = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      host.style.display = 'flex';
      host.innerHTML = '<span>ℹ️</span><span>Pósthólfið eldklar@ var síðast lesið inn <b>' + esc(dt(STATE.lesidInn)) + ' kl. ' + kl + '</b> (' +
        (klst >= 48 ? Math.floor(klst / 24) + ' d.' : klst + ' klst.') + ' síðan) — innlesturinn á að keyra á 2 klst fresti. ' +
        'Svör sem send eru eftir það sjást ekki fyrr en hann keyrir aftur (Stjórnstöð → Samstilling gagna → Póstur — eldklar@ → Sækja). ' +
        'Svör send héðan og „✓ Merki svarað" haldast samt.</span>';
    } else { host.style.display = 'none'; }
  }
  function render() {
    const host = document.getElementById('tvp-list');
    if (!host) return;
    freshnessNote();
    const groups = visibleGroups();
    const needN = STATE.groups.filter((g) => g.needs_reply).length;
    const sub = document.getElementById('tvp-subline');
    if (sub) sub.textContent = STATE.loaded ? (STATE.groups.length + ' fyrirtæki í þjónustu með póstsamskipti · ' + needN + ' vantar svar') : '';
    const segNeed = document.getElementById('tvp-seg-need'), segAll = document.getElementById('tvp-seg-all');
    if (segNeed) { segNeed.textContent = '⚠️ Vantar svar (' + needN + ')'; segNeed.classList.toggle('on', STATE.filter === 'need'); }
    if (segAll) { segAll.textContent = 'Allir (' + STATE.groups.length + ')'; segAll.classList.toggle('on', STATE.filter === 'all'); }
    if (STATE.loading && !STATE.loaded) { host.innerHTML = '<div class="tvp-load">Sæki póstsamskipti…</div>'; return; }
    if (!groups.length) {
      host.innerHTML = '<div class="tvp-empty">' + (STATE.filter === 'need'
        ? '<b>✅ Öllum póstum svarað.</b><br>Engin fyrirtæki í þjónustu bíða eftir svari.'
        : (STATE.search ? 'Ekkert fannst fyrir „' + esc(STATE.search) + '".' : 'Engin póstsamskipti fundust.')) + '</div>';
      return;
    }
    host.innerHTML = groups.map(groupHtml).join('');
    const byBase = (el) => STATE.groups.find((x) => String(x.base_id) === el.getAttribute('data-base'));
    host.querySelectorAll('[data-toggle]').forEach((el) => el.addEventListener('click', () => { const g = STATE.groups.find((x) => String(x.base_id) === el.getAttribute('data-toggle')); if (g) { g._open = !g._open; render(); } }));
    host.querySelectorAll('[data-fyr]').forEach((a) => a.addEventListener('click', (e) => {
      e.stopPropagation();                                      // opnar ekki/lokar spjaldinu
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;         // nýr flipi: vafrinn sér um #company/<id>
      e.preventDefault();
      try {
        var fyr = +a.getAttribute('data-fyr');
        if (typeof window._openCompanySafe === 'function' && window.App && window.Companies) window._openCompanySafe(fyr);
        else if (window.App && App.switchView) { App.switchView('companies'); if (window.Companies && Companies.openDetail) Companies.openDetail(fyr); }
      }
      catch (_) { location.hash = '#company/' + a.getAttribute('data-fyr'); }
    }));
    host.querySelectorAll('[data-act="reply"]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const g = byBase(b); if (g) openReply(g); }));
    host.querySelectorAll('[data-act="ai"]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const g = byBase(b); if (g) analyzeGroup(g, b); }));
    host.querySelectorAll('[data-act="mark"]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const g = byBase(b); if (g) markHandled(g); }));
    host.querySelectorAll('[data-act="promote"]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const g = byBase(b); if (g) promote(g); }));
  }

  // ── page shell (Pattern A — sbr. patch 231) ──────────────────────────────────
  function ensureView() {
    if (document.getElementById(VIEW_ID)) return;
    const sample = document.getElementById('view-counter') || document.getElementById('view-sala') || document.querySelector('.view');
    if (!sample || !sample.parentElement) return;
    injectCSS();
    const v = document.createElement('div');
    v.id = VIEW_ID;
    v.className = (sample.className || 'view').replace(/\bactive\b/g, '').trim();
    v.innerHTML =
      '<div class="tvp-wrap">' +
        '<div class="tvp-head">' +
          '<div><div class="tvp-title">📨 Þjónustuver póstar</div><div class="tvp-sub" id="tvp-subline"></div></div>' +
          '<div class="tvp-tools">' +
            '<div class="tvp-seg"><button id="tvp-seg-need">⚠️ Vantar svar</button><button id="tvp-seg-all">Allir</button></div>' +
            '<input class="tvp-search" id="tvp-search" type="search" placeholder="Leita (kúnni · efni · netfang)…">' +
            '<button class="tvp-btn" id="tvp-refresh">🔄 Uppfæra</button>' +
          '</div>' +
        '</div>' +
        '<div class="tvp-note" id="tvp-note" style="display:none"></div>' +
        '<div id="tvp-list"><div class="tvp-load">Sæki póstsamskipti…</div></div>' +
      '</div>';
    sample.parentElement.appendChild(v);
    v.querySelector('#tvp-seg-need').addEventListener('click', () => { STATE.filter = 'need'; render(); });
    v.querySelector('#tvp-seg-all').addEventListener('click', () => { STATE.filter = 'all'; render(); });
    // Handvirkt: reikna sögu fyrirtækja upp á nýtt (morgunkeyrslan sér annars um það), svo sækja allt.
    v.querySelector('#tvp-refresh').addEventListener('click', async () => {
      try { if (window.DB && DB.sb) await DB.sb.rpc('bh_fyrirtaeki_virkni_uppfaera'); } catch (_) {}
      reload();
    });
    const si = v.querySelector('#tvp-search');
    si.addEventListener('input', () => { STATE.search = si.value; render(); });
  }
  function show() {
    ensureView();
    document.querySelectorAll('[id^="view-"]').forEach((v) => { v.style.display = 'none'; v.classList.remove('active'); });
    const v = document.getElementById(VIEW_ID);
    if (v) { v.style.display = 'block'; v.classList.add('active'); }
    document.querySelectorAll('.vnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === NAV_KEY));
    try { if (location.hash !== '#' + NAV_KEY) history.replaceState(null, '', '#' + NAV_KEY); } catch (_) {}
    render();
    if (!STATE.loaded && !STATE.loading) load();
  }
  async function load() {
    try { STATE.loading = true; render(); await loadData(); render(); autoAnalyze(); }
    catch (e) { const h = document.getElementById('tvp-list'); if (h) h.innerHTML = '<div class="tvp-empty" style="color:#b91c1c"><b>Villa við að sækja gögn:</b><br>' + esc(e.message || e) + '</div>'; STATE.loading = false; }
  }
  function reload() { STATE.loaded = false; STATE.loading = false; STATE.groups = []; STATE.briefs = new Map(); load(); }
  // Sjálfvirkt AI-yfirlit fyrir efstu „vantar svar" kúnnana svo góð samantekt
  // birtist strax þar sem hún skiptir máli (bundið til að spara kostnað).
  async function autoAnalyze() {
    const need = STATE.groups.filter((g) => g.needs_reply).slice(0, 6);
    for (const g of need) { try { await analyzeGroup(g, null); } catch (_) {} }
  }

  function injectNav() {
    const nav = document.querySelector('nav.view-nav, .view-nav');
    if (!nav) { setTimeout(injectNav, 600); return; }
    if (nav.querySelector('[data-view="' + NAV_KEY + '"]')) return;
    const tpl = nav.querySelector('.vnav-btn');
    if (!tpl) { setTimeout(injectNav, 600); return; }
    const btn = document.createElement('button');
    btn.className = (tpl.className || 'vnav-btn').replace(/\bactive\b/g, '').trim();
    btn.setAttribute('data-view', NAV_KEY);
    btn.innerHTML = NAV_LABEL;
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (window.App && App.switchView) App.switchView(NAV_KEY); else show(); });
    nav.appendChild(btn);
  }
  function patchSwitchView() {
    if (!window.App || window.App._tvpSwitchPatched) return;
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === NAV_KEY) { show(); return; }
      const mine = document.getElementById(VIEW_ID); if (mine) { mine.style.display = 'none'; mine.classList.remove('active'); }
      return orig.apply(this, arguments);
    };
    window.App._tvpSwitchPatched = true;
  }
  function openFromHash() {
    const slug = (location.hash || '').replace(/^#/, '');
    if (slug === NAV_KEY) { if (window.App && App.switchView) App.switchView(NAV_KEY); else show(); }
  }
  function boot() {
    injectNav();
    patchSwitchView();
    ensureView();               // svo patch 218 geti leyst #thjonustuver-postar strax
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    setTimeout(() => { injectNav(); patchSwitchView(); }, 1600);   // lifa af sidebar-endursmíði
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.ThjonustuverPostar = { open: show, reload };
  console.log('[patch-309] Þjónustuver póstar installed');
})();
