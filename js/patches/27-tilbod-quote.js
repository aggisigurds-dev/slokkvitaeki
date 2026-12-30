/* === TILBOÐ / QUOTE WORKFLOW v1 === */
/* Creates and manages sales quotes (tilboð). A quote can be:
 *  draft → sent → accepted (→ creates a Verkdagbok job) or rejected / expired.
 *
 * SQL required (run once in Supabase):
 *   CREATE TABLE IF NOT EXISTS tilbod (
 *     id BIGSERIAL PRIMARY KEY,
 *     num TEXT,
 *     company_id BIGINT,
 *     company_nafn TEXT,
 *     linur JSONB DEFAULT '[]'::jsonb,
 *     upphaed_an_vsk NUMERIC DEFAULT 0,
 *     vsk_upphaed NUMERIC DEFAULT 0,
 *     samtals NUMERIC DEFAULT 0,
 *     valid_until DATE,
 *     status TEXT DEFAULT 'draft',
 *     notes TEXT,
 *     created_at TIMESTAMPTZ DEFAULT NOW(),
 *     created_by TEXT
 *   );
 *
 * Features:
 *  • Nav button "Tilboð" under Sala
 *  • List of all quotes with status, customer, amount
 *  • New quote: select customer, add lines (same items as POS), set validity
 *  • Actions per quote: Send (email link), Accept (creates counter job), Reject
 *  • Print/email quote as A4 PDF (uses SalaInvoice renderer)
 */
(() => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__tilbodInstalled) return;
  window.__tilbodInstalled = true;

  const VIEW_ID = 'view-tilbod';

  function getSB() { return (window.DB && window.DB.sb) || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmtKr(n) { return Math.round(n).toLocaleString('is-IS') + ' kr'; }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
  }
  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function daysUntil(dateStr) {
    if (!dateStr) return null;
    return Math.ceil((new Date(dateStr) - new Date()) / 86400000);
  }

  const STATUS_META = {
    draft:    { label: 'Drög',     color: '#64748b', bg: '#f1f5f9' },
    sent:     { label: 'Sent',     color: '#2563eb', bg: '#eff6ff' },
    accepted: { label: 'Samþykkt', color: '#16a34a', bg: '#f0fdf4' },
    rejected: { label: 'Hafnað',   color: '#dc2626', bg: '#fef2f2' },
    expired:  { label: 'Útrunnið', color: '#94a3b8', bg: '#f8fafc' }
  };

  // ── CSS ───────────────────────────────────────────────────────────────────
  if (!document.getElementById('tb-style')) {
    const s = document.createElement('style');
    s.id = 'tb-style';
    s.textContent = `
      #${VIEW_ID} { padding: 0; overflow-y: auto; }
      #${VIEW_ID} .tb-wrap { max-width: 1100px; margin: 0 auto; padding: 20px 16px 40px; }
      #${VIEW_ID} .tb-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 12px; }
      #${VIEW_ID} .tb-header h1 { margin: 0; font-size: 22px; font-weight: 800; }
      #${VIEW_ID} .tb-new-btn { padding: 9px 16px; background: #2563eb; color: #fff; border: none; border-radius: 8px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
      #${VIEW_ID} .tb-new-btn:hover { background: #1d4ed8; }
      #${VIEW_ID} .tb-filters { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
      #${VIEW_ID} .tb-filter-btn { padding: 5px 12px; border: 1px solid #cbd5e1; border-radius: 99px; background: #fff; cursor: pointer; font: inherit; font-size: 12px; color: #475569; }
      #${VIEW_ID} .tb-filter-btn:hover { background: #f1f5f9; }
      #${VIEW_ID} .tb-filter-btn.active { background: #0f172a; color: #fff; border-color: #0f172a; }
      #${VIEW_ID} .tb-table-wrap { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; }
      #${VIEW_ID} table.tb-table { width: 100%; border-collapse: collapse; font-size: 13px; }
      #${VIEW_ID} .tb-table th { background: #f8fafc; padding: 9px 12px; text-align: left; font-size: 10px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: .04em; border-bottom: 1px solid #e2e8f0; }
      #${VIEW_ID} .tb-table td { padding: 9px 12px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
      #${VIEW_ID} .tb-table tr:last-child td { border-bottom: none; }
      #${VIEW_ID} .tb-table tr:hover td { background: #f8fafc; }
      #${VIEW_ID} .tb-status { display: inline-block; padding: 2px 9px; border-radius: 99px; font-size: 11px; font-weight: 700; }
      #${VIEW_ID} .tb-expiry-warn { color: #d97706; font-size: 11px; font-weight: 600; }
      #${VIEW_ID} .tb-expiry-expired { color: #dc2626; font-size: 11px; font-weight: 600; }
      #${VIEW_ID} .tb-action-btns { display: flex; gap: 5px; flex-wrap: wrap; }
      #${VIEW_ID} .tb-action-btn { padding: 3px 9px; border: 1px solid #e2e8f0; border-radius: 6px; background: #fff; font: inherit; font-size: 11px; font-weight: 500; cursor: pointer; color: #334155; white-space: nowrap; }
      #${VIEW_ID} .tb-action-btn:hover { background: #f8fafc; border-color: #94a3b8; }
      #${VIEW_ID} .tb-action-btn.green { border-color: #86efac; color: #16a34a; background: #f0fdf4; }
      #${VIEW_ID} .tb-action-btn.green:hover { background: #dcfce7; }
      #${VIEW_ID} .tb-action-btn.red { border-color: #fca5a5; color: #dc2626; background: #fef2f2; }
      #${VIEW_ID} .tb-action-btn.red:hover { background: #fee2e2; }
      #${VIEW_ID} .tb-empty { padding: 60px; text-align: center; color: #94a3b8; font-style: italic; }

      /* New quote modal */
      #tb-modal {
        position: fixed; inset: 0; z-index: 100010;
        display: flex; align-items: flex-start; justify-content: center;
        padding-top: 5vh; font-family: inherit;
      }
      #tb-modal .tb-back { position: absolute; inset: 0; background: rgba(15,23,42,.55); }
      #tb-modal .tb-card {
        position: relative; background: #fff; border-radius: 14px;
        box-shadow: 0 20px 60px rgba(0,0,0,.3);
        width: min(680px,calc(100vw - 24px)); max-height: 90vh; overflow-y: auto;
      }
      #tb-modal .tb-mhd { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #e2e8f0; }
      #tb-modal .tb-mhd h3 { margin: 0; font-size: 17px; font-weight: 700; }
      #tb-modal .tb-mx { background: none; border: none; font-size: 20px; color: #94a3b8; cursor: pointer; padding: 2px 8px; border-radius: 6px; }
      #tb-modal .tb-mx:hover { background: #f1f5f9; }
      #tb-modal .tb-mbody { padding: 20px; }
      #tb-modal .tb-mrow { margin-bottom: 14px; }
      #tb-modal .tb-mrow label { display: block; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: .05em; margin-bottom: 5px; }
      #tb-modal .tb-minput { width: 100%; padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; font-size: 13px; box-sizing: border-box; }
      #tb-modal .tb-minput:focus { outline: none; border-color: #2563eb; }
      #tb-modal .tb-lines-hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
      #tb-modal .tb-add-line-btn { padding: 5px 12px; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 6px; font: inherit; font-size: 12px; cursor: pointer; color: #334155; }
      #tb-modal .tb-add-line-btn:hover { background: #e2e8f0; }
      #tb-modal .tb-line-row { display: grid; grid-template-columns: 1fr 60px 90px 70px 26px; gap: 6px; margin-bottom: 6px; align-items: center; }
      #tb-modal .tb-line-row input { padding: 6px 8px; border: 1px solid #e2e8f0; border-radius: 6px; font: inherit; font-size: 12px; }
      #tb-modal .tb-line-row input:focus { outline: none; border-color: #2563eb; }
      #tb-modal .tb-del-line { background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 16px; line-height: 1; padding: 4px; }
      #tb-modal .tb-del-line:hover { color: #dc2626; }
      #tb-modal .tb-total-row { background: #f8fafc; border-radius: 8px; padding: 10px 12px; font-size: 13px; margin-top: 8px; display: flex; gap: 20px; flex-wrap: wrap; }
      #tb-modal .tb-total-row strong { font-weight: 700; }
      #tb-modal .tb-mfoot { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 20px; border-top: 1px solid #e2e8f0; }
      #tb-modal .tb-mcancel { padding: 9px 18px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; cursor: pointer; font: inherit; font-size: 13px; color: #475569; }
      #tb-modal .tb-msave { padding: 9px 18px; background: #2563eb; color: #fff; border: none; border-radius: 8px; cursor: pointer; font: inherit; font-size: 13px; font-weight: 600; }
      #tb-modal .tb-msave:hover { background: #1d4ed8; }
      #tb-modal .tb-msave:disabled { opacity: .5; cursor: not-allowed; }
      #tb-modal .tb-co-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 12px; }
      #tb-modal .tb-co-grid > div { min-width: 0; }
      #tb-modal .tb-mtextarea { min-height: 180px; resize: vertical; line-height: 1.55; font-family: inherit; white-space: pre-wrap; }
    `;
    document.head.appendChild(s);
  }

  // ── State ─────────────────────────────────────────────────────────────────
  let quotes = [];
  let filterStatus = 'all';
  let editingId = null;
  let editLines = [];
  let tbProducts = [];   // vörur fyrir línur (datalist + verð/VSK autofill)

  // ── Data ──────────────────────────────────────────────────────────────────
  async function load() {
    const SB = getSB();
    if (!SB) return;
    const { data, error } = await SB
      .from('tilbod')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      if (/relation.*does not exist/i.test(error.message)) {
        quotes = [];
        return;
      }
      console.warn('[tilbod]', error.message); return;
    }
    quotes = data || [];
    // Auto-expire
    const now = today();
    quotes = quotes.map(q => {
      if (q.status === 'sent' && q.valid_until && q.valid_until < now) return { ...q, status: 'expired' };
      return q;
    });
  }

  async function saveQuote(q) {
    const SB = getSB();
    if (!SB) throw new Error('Engin tenging');
    if (q.id) {
      const { error } = await SB.from('tilbod').update(q).eq('id', q.id);
      if (error) throw error;
    } else {
      const { data, error } = await SB.from('tilbod').insert(q).select().single();
      if (error) throw error;
      return data;
    }
    return q;
  }

  async function updateStatus(id, status) {
    const SB = getSB();
    if (!SB) throw new Error('Engin tenging');
    const { error } = await SB.from('tilbod').update({ status }).eq('id', id);
    if (error) throw error;
    const q = quotes.find(q => q.id === id);
    if (q) q.status = status;
  }

  // ── Get next quote number ─────────────────────────────────────────────────
  async function nextNum() {
    const SB = getSB();
    if (!SB) return 'T001';
    const year = new Date().getFullYear().toString().slice(-2);
    const prefix = 'T' + year;
    // 21.09.2026 (úttekt): tvennt var að. (1) /(\d+)$/ las ALLAN talnahalann, líka ártalið: T26005 → 26005 → +1 →
    // „T26"+"26006" — þess vegna eru til tilboð T2626002, T262626003 og T26262626004. (2) „hæsta + 1" í vafranum er
    // ekki atómískt. Nú: grunnfallið next_forskeyti_num (teljari per forskeyti, hali mest 4 stafir); gamla leiðin er
    // aðeins varaleið og les halann á eftir forskeytinu.
    try {
      const rn = await SB.rpc('next_forskeyti_num', { p_tafla: 'tilbod', p_forskeyti: prefix, p_breidd: 3 });
      if (!rn.error && typeof rn.data === 'string' && rn.data.indexOf(prefix) === 0) return rn.data;
      if (rn.error) console.warn('[patch-27] next_forskeyti_num', rn.error.message);
    } catch (e) { console.warn('[patch-27] next_forskeyti_num', e); }
    const { data } = await SB.from('tilbod').select('num').like('num', prefix + '%').order('num', { ascending: false }).limit(200);
    let haest = 0;
    (data || []).forEach((x) => { const hali = String(x.num || '').slice(prefix.length); if (/^\d{1,4}$/.test(hali)) haest = Math.max(haest, parseInt(hali, 10)); });
    return prefix + String(haest + 1).padStart(3, '0');
  }

  // Per-row status changer — lets the user set any status directly.
  function statusSelect(q) {
    const sm = STATUS_META[q.status] || STATUS_META.draft;
    const opts = Object.keys(STATUS_META).map(k =>
      `<option value="${k}" ${q.status === k ? 'selected' : ''}>${esc(STATUS_META[k].label)}</option>`).join('');
    return `<select class="tb-status-sel" data-tb-id="${q.id}" title="Breyta stöðu"
      style="background:${sm.bg};color:${sm.color};border:1px solid ${sm.color};border-radius:99px;font:inherit;font-size:11px;font-weight:700;padding:3px 8px;cursor:pointer;outline:none">${opts}</select>`;
  }

  // ── Render list ───────────────────────────────────────────────────────────
  function render() {
    const view = document.getElementById(VIEW_ID);
    if (!view || !view.classList.contains('active')) return;
    const tbody = document.getElementById('tb-tbody');
    if (!tbody) return;

    let visible = quotes;
    if (filterStatus !== 'all') visible = visible.filter(q => q.status === filterStatus);
    document.querySelectorAll('#'+VIEW_ID+' .tb-filter-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.tbFilter === filterStatus));

    if (!visible.length) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="tb-empty">Engin tilboð ${filterStatus !== 'all' ? 'með stöðuna "' + (STATUS_META[filterStatus]?.label || filterStatus) + '"' : ''}</div></td></tr>`;
      return;
    }

    tbody.innerHTML = visible.map(q => {
      let actions = '';
      if (q.status === 'draft') {
        actions = `<button class="tb-action-btn" data-tb-print="${q.id}">🖨 Prenta</button>
          <button class="tb-action-btn green" data-tb-status="${q.id}" data-tb-new-status="sent">✉ Merkja sent</button>
          <button class="tb-action-btn" data-tb-edit="${q.id}">✏ Breyta</button>
          <button class="tb-action-btn red" data-tb-del="${q.id}">✕</button>`;
      } else if (q.status === 'sent') {
        actions = `<button class="tb-action-btn" data-tb-print="${q.id}">🖨 Prenta</button>
          <button class="tb-action-btn green" data-tb-accept="${q.id}">✓ Samþykkja</button>
          <button class="tb-action-btn red" data-tb-status="${q.id}" data-tb-new-status="rejected">✕ Hafna</button>`;
      } else if (q.status === 'accepted') {
        actions = `<button class="tb-action-btn" data-tb-print="${q.id}">🖨 Prenta</button>`;
      } else {
        actions = `<button class="tb-action-btn" data-tb-print="${q.id}">🖨 Prenta</button>`;
      }
      const linkIco = q.link_url
        ? ` <a href="${esc(q.link_url)}" target="_blank" rel="noopener" title="Opna tengdan hlekk" style="text-decoration:none">🔗</a>` : '';
      const kindTag = q.kind === 'serverd'
        ? '<span style="display:inline-block;margin-left:5px;padding:0 6px;border-radius:99px;font-size:9px;font-weight:700;background:#ccfbf1;color:#0f766e;vertical-align:middle">SÉRVERÐ</span>'
        : '';
      return `<tr>
        <td style="font-family:monospace;font-size:12px;">${esc(q.num || '')}${kindTag}</td>
        <td>${esc(q.company_nafn || '—')}</td>
        <td>${esc(fmtDate(q.created_at))}</td>
        <td style="max-width:280px">${q.lysing
          ? `<span title="${esc(q.lysing)}" style="display:inline-block;max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom">${esc(q.lysing)}</span>`
          : '<span style="color:#cbd5e1">—</span>'}${linkIco}</td>
        <td style="text-align:right;font-weight:700;">${esc(fmtKr(+q.samtals||0))}</td>
        <td>${statusSelect(q)}</td>
        <td><div class="tb-action-btns">${actions}</div></td>
      </tr>`;
    }).join('');

    // Wire actions
    tbody.querySelectorAll('[data-tb-print]').forEach(btn => {
      btn.addEventListener('click', () => { const q = quotes.find(q => q.id == btn.dataset.tbPrint); if (q) (q.kind === 'serverd' ? printServerd : printQuote)(q); });
    });
    tbody.querySelectorAll('[data-tb-status]').forEach(btn => {
      btn.addEventListener('click', async () => {
        // 17.09.2026: updateStatus kastar rétt, en hér var ekkert gripið — villan
        // varð að ómeðhöndlaðri promise-höfnun og staðan leit út fyrir að breytast.
        try { await updateStatus(parseInt(btn.dataset.tbStatus), btn.dataset.tbNewStatus); }
        catch (e) { if (window.Toast && Toast.show) Toast.show('Staða tilboðsins breyttist EKKI: ' + (e.message || e)); }
        render();
      });
    });
    tbody.querySelectorAll('[data-tb-accept]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const q = quotes.find(q => q.id == btn.dataset.tbAccept);
        if (q) await acceptQuote(q);
        render();
      });
    });
    tbody.querySelectorAll('[data-tb-del]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!await Confirm.show('Eyða þessu tilboði?')) return;
        const SB = getSB(); if (!SB) return;
        // 17.09.2026: .delete() kastar ekki — villan kom í .error og var aldrei
        // lesin. Tilboðið hvarf aðeins af skjánum og kom aftur við næstu hleðslu.
        let rDel = null;
        try { rDel = await SB.from('tilbod').delete().eq('id', btn.dataset.tbDel); }
        catch (e) { rDel = { error: e }; }
        if (rDel && rDel.error) {
          if (window.Toast && Toast.show) Toast.show('Tilboðinu var EKKI eytt: ' + ((rDel.error && rDel.error.message) || rDel.error));
          return;
        }
        quotes = quotes.filter(q => q.id != btn.dataset.tbDel);
        render();
      });
    });
    tbody.querySelectorAll('[data-tb-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = quotes.find(q => q.id == btn.dataset.tbEdit);
        if (q) (q.kind === 'serverd' ? openServerdModal : openQuoteModal)(q);
      });
    });
    tbody.querySelectorAll('.tb-status-sel').forEach(sel => {
      sel.addEventListener('change', async () => {
        try { await updateStatus(parseInt(sel.dataset.tbId, 10), sel.value); }
        catch (e) { if (window.Toast && Toast.show) Toast.show('Villa: ' + (e.message || e)); }
        render();
      });
    });
  }

  // ── Accept quote → create counter job ────────────────────────────────────
  async function acceptQuote(q) {
    await updateStatus(q.id, 'accepted');
    // Create a job in verk (counter) if window.Counter.openNew exists
    if (window.Counter && typeof Counter.openNew === 'function') {
      Counter.openNew({ title: 'Tilboð ' + q.num, customer_nafn: q.company_nafn, notes: q.notes || '' });
    } else {
      if (window.Toast && Toast.show) Toast.show('Tilboð samþykkt ✓ — búðu til verk handvirkt í Afgreiðslu');
    }
  }

  // ── Print quote ───────────────────────────────────────────────────────────
  // `win` may be a window opened *synchronously* by the caller (so the browser's
  // popup blocker doesn't kill it after an await). If not supplied we open one
  // here — fine for the list "Prenta" buttons that call this straight off a click.
  function printQuote(q, win) {
    if (!window.SalaInvoice || !SalaInvoice.render) {
      if (window.Toast && Toast.show) Toast.show('Prentun ekki tilbúin');
      if (win) win.close();
      return;
    }
    const linur = Array.isArray(q.linur) ? q.linur : [];
    if (!win) win = window.open('', 'tilbod-print', 'width=900,height=1100');
    if (!win) {
      if (window.Toast && Toast.show) Toast.show('Leyfðu sprettiglugga (popups) til að prenta');
      else alert('Vafrinn lokaði á prentgluggann — leyfðu sprettiglugga (popups) fyrir þessa síðu.');
      return;
    }
    // 2026-06-12: kr-afsláttur á nýjum tilboðum er m. vsk (af lokaverði);
    // eldri tilboð geymdu án-vsk upphæð. Vistaða `samtals` sker úr um hvora
    // merkinguna þetta tilboð notar (sama aðferð og renderFromSale á sölum).
    const _pct = +(q.afslattur_pct || 0), _abs = +(q.afslattur || 0);
    let discGross = true;
    if (_abs > 0) {
      let _rawEx = 0, _rawVsk = 0;
      linur.forEach(l => {
        const le = (Number(l.qty) || 0) * (Number(l.unit_price_ex_vat) || 0);
        _rawEx += le;
        _rawVsk += le * ((Number(l.vsk_pct) || 0) / 100);
      });
      const _f1 = _rawEx > 0 ? Math.max(0, _rawEx - _rawEx * _pct / 100) / _rawEx : 1;
      const _gAfterPct = (_rawEx + _rawVsk) * _f1;
      const grossTotal = Math.max(0, _gAfterPct - _abs);
      const _discExLegacy = Math.min(_rawEx, _rawEx * _pct / 100 + _abs);
      const exTotal = (_rawEx + _rawVsk) * (_rawEx > 0 ? (_rawEx - _discExLegacy) / _rawEx : 1);
      const saved = Number(q.samtals);
      if (isFinite(saved) && saved > 0) {
        discGross = Math.abs(grossTotal - saved) <= Math.abs(exTotal - saved);
      }
    }
    SalaInvoice.render(win, {
      isTilbod: true,
      invoiceNum: q.num || '',
      customer: q.company_nafn || '',
      customerName: q.company_nafn || '',
      customerKt: q.kennitala || '',
      customerHeimilisfang: q.heimilisfang || '',
      lines: linur,
      discount_pct: _pct, discount: _abs, discount_gross: discGross,
      notes: q.notes || '',
      validUntil: q.valid_until ? fmtDate(q.valid_until) : ''
    });
  }

  // ── Quote modal ───────────────────────────────────────────────────────────
  function buildModal() {
    if (document.getElementById('tb-modal')) return;
    const el = document.createElement('div');
    el.id = 'tb-modal';
    el.style.display = 'none';
    el.innerHTML = `
      <div class="tb-back"></div>
      <div class="tb-card">
        <div class="tb-mhd">
          <h3 id="tb-modal-title">Nýtt tilboð</h3>
          <button class="tb-mx" id="tb-mx">✕</button>
        </div>
        <div class="tb-mbody" id="tb-mbody"></div>
        <div class="tb-mfoot">
          <button class="tb-mcancel" id="tb-mcancel">Hætta við</button>
          <button class="tb-msave" id="tb-mprint" style="background:#0f766e">🖨 Vista og prenta</button>
          <button class="tb-msave" id="tb-msave">Vista tilboð</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    // Backdrop no longer closes the modal — clicking the dark area was the #1 way
    // people lost a half-filled tilboð. Close only via ✕ / Hætta við (and even
    // then we confirm if anything's been typed).
    el.querySelector('.tb-back').onclick = (e) => { e.stopPropagation(); };
    el.querySelector('#tb-mx').onclick = maybeCloseTbModal;
    el.querySelector('#tb-mcancel').onclick = maybeCloseTbModal;
  }

  function closeTbModal() {
    const el = document.getElementById('tb-modal');
    if (el) el.style.display = 'none';
    editingId = null; editLines = [];
  }

  // Confirm before closing only when something has actually been typed, so a
  // stray click never silently throws away a half-filled tilboð.
  function tbModalDirty() {
    const v = id => (document.getElementById(id)?.value || '').trim();
    if (v('tb-co-name') || v('tb-co-kt') || v('tb-co-simi') || v('tb-co-netfang') ||
        v('tb-co-heim') || v('tb-lysing') || v('tb-link') || v('tb-notes')) return true;
    if (Array.isArray(editLines) && editLines.some(l => (l.desc||'').trim() || +l.unit_price_ex_vat > 0)) return true;
    return false;
  }
  function maybeCloseTbModal() {
    if (!tbModalDirty()) { closeTbModal(); return; }
    if (window.Confirm && Confirm.show) {
      Confirm.show('Loka tilboðinu og henda því sem þú slóst inn?',
        { okText: 'Henda', cancelText: 'Halda áfram', danger: true })
        .then(ok => { if (ok) closeTbModal(); });
    } else if (confirm('Loka tilboðinu og henda því sem þú slóst inn?')) {
      closeTbModal();
    }
  }

  function calcTotals(lines) {
    const ex = lines.reduce((a, l) => a + ((+l.qty||0) * (+l.unit_price_ex_vat||0)), 0);
    const vsk = lines.reduce((a, l) => {
      const lineEx = (+l.qty||0) * (+l.unit_price_ex_vat||0);
      return a + lineEx * ((+l.vsk_pct||0)/100);
    }, 0);
    return { ex, vsk, total: ex + vsk };
  }

  // Totals incl. afsláttur (% first, then kr — matches SalaInvoice). VSK scales
  // proportionally with the post-discount subtotal.
  // 2026-06-12: kr-afslátturinn dregst af LOKAVERÐINU m. vsk (sama hegðun og
  // POS karfan) svo tilboðsupphæðin endi á sléttri tölu: 5.200 − 200 = 5.000.
  function tbComputeTotals() {
    const { ex: rawEx, vsk: rawVsk } = calcTotals(editLines);
    const pct = Math.max(0, Math.min(100, parseFloat(document.getElementById('tb-afsl-pct')?.value) || 0));
    const abs = Math.max(0, parseFloat(document.getElementById('tb-afsl-kr')?.value) || 0);
    const f1 = rawEx > 0 ? Math.max(0, rawEx - rawEx * pct / 100) / rawEx : 1;
    const grossAfterPct = (rawEx + rawVsk) * f1;
    const f2 = grossAfterPct > 0 ? Math.max(0, grossAfterPct - abs) / grossAfterPct : 1;
    const factor = f1 * f2;
    const ex = rawEx * factor;
    const vsk = rawVsk * factor;
    return {
      rawEx, rawVsk, discEx: rawEx - ex,
      discGross: (rawEx + rawVsk) - (ex + vsk),  // kr m. vsk sem kúnninn sparar
      ex, vsk, total: ex + vsk, pct, abs
    };
  }
  function tbTotalRowHtml() {
    const t = tbComputeTotals();
    return `<span>Án VSK: <strong>${fmtKr(t.rawEx)}</strong></span>`
      + (t.discGross > 0.005 ? `<span>Afsláttur (m. vsk): <strong>−${fmtKr(t.discGross)}</strong></span>` : '')
      + `<span>VSK: <strong>${fmtKr(t.vsk)}</strong></span>`
      + `<span>Samtals: <strong>${fmtKr(t.total)}</strong></span>`;
  }
  function tbUpdateTotalRow() {
    const el = document.querySelector('#tb-lines-wrap .tb-total-row');
    if (el) el.innerHTML = tbTotalRowHtml();
  }

  function renderModalLines() {
    const wrap = document.getElementById('tb-lines-wrap');
    if (!wrap) return;
    const { ex, vsk, total } = calcTotals(editLines);
    let html = editLines.map((l, i) => `
      <div class="tb-line-row" data-line="${i}">
        <input type="text" class="tb-line-desc" list="tb-vorur-list" value="${esc(l.desc||'')}" placeholder="Lýsing vöru/þjónustu — eða veldu úr vörulista">
        <input type="number" class="tb-line-qty" value="${l.qty||1}" min="0.01" step="1" style="text-align:right;">
        <input type="number" class="tb-line-price" value="${+l.unit_price_ex_vat||0}" min="0" step="100" style="text-align:right;" placeholder="Verð án VSK">
        <select class="tb-line-vsk">
          <option value="24" ${+l.vsk_pct===24?'selected':''}>24%</option>
          <option value="11" ${+l.vsk_pct===11?'selected':''}>11%</option>
          <option value="0" ${+l.vsk_pct===0?'selected':''}>0%</option>
        </select>
        <button class="tb-del-line" data-del-line="${i}">✕</button>
      </div>`).join('');
    html += `<div class="tb-total-row">${tbTotalRowHtml()}</div>`;
    wrap.innerHTML = html;

    wrap.querySelectorAll('[data-del-line]').forEach(b => {
      b.addEventListener('click', () => { editLines.splice(parseInt(b.dataset.delLine),1); renderModalLines(); });
    });
    wrap.querySelectorAll('.tb-line-desc,.tb-line-qty,.tb-line-price,.tb-line-vsk').forEach(inp => {
      inp.addEventListener('input', () => {
        const row = inp.closest('[data-line]');
        if (!row) return;
        const i = parseInt(row.dataset.line, 10);
        // Vörulisti: ef lýsing passar nákvæmlega við skráða vöru → fylltu verð + VSK.
        if (inp.classList.contains('tb-line-desc') && tbProducts.length) {
          const want = inp.value.trim().toLowerCase();
          const prod = tbProducts.find(p => String(p.nafn || '').trim().toLowerCase() === want);
          if (prod) {
            const pe = row.querySelector('.tb-line-price'); if (pe) pe.value = +prod.verd_an_vsk || 0;
            const ve = row.querySelector('.tb-line-vsk'); if (ve && prod.vsk_prosenta != null) ve.value = String(+prod.vsk_prosenta);
          }
        }
        editLines[i] = {
          desc: row.querySelector('.tb-line-desc')?.value || '',
          qty: parseFloat(row.querySelector('.tb-line-qty')?.value) || 1,
          unit_price_ex_vat: parseFloat(row.querySelector('.tb-line-price')?.value) || 0,
          vsk_pct: parseFloat(row.querySelector('.tb-line-vsk')?.value) || 0
        };
        // Recalc total display only (incl. afsláttur)
        tbUpdateTotalRow();
      });
    });
  }

  async function openQuoteModal(existingQ) {
    buildModal();
    editingId = (existingQ && existingQ.id) ? existingQ.id : null;
    // Expose to other patches (e.g. 71-tilbod-photos.js needs to know which
    // quote we're editing so it can list/upload attachments under the
    // correct tilbod_id).
    window.__tilbodEditingId = editingId;
    editLines = existingQ ? JSON.parse(JSON.stringify(Array.isArray(existingQ.linur) ? existingQ.linur : [])) : [{ desc: '', qty: 1, unit_price_ex_vat: 0, vsk_pct: 24 }];
    document.getElementById('tb-modal-title').textContent = (existingQ && existingQ.id) ? 'Breyta tilboði' : 'Nýtt tilboð';

    // Load companies for the typeahead (name → optional link + autofill).
    // A tilboð is usually for a prospect who is NOT a registered customer, so
    // the company link is optional — free-form names/contacts are kept as-is.
    let cos = [];
    try {
      const SB = getSB();
      if (SB) {
        // 14.09.2026: .limit(2000) skilaði samt 1000 af 1.250 (PostgREST-þakið) — allt
        // frá „S&H Invest" í stafrófinu vantaði í listann og sjálfvirku útfyllinguna.
        cos = await DB.fetchAll((from, to) => SB.from('fyrirtaeki')
          .select('id,nafn,kennitala,netfang,simi,heimilisfang').order('nafn').order('id').range(from, to));
      }
    } catch (_) {}
    if (!cos.length && window.Companies && Companies.list) cos = Companies.list;
    // Vörur fyrir línur — datalist + sjálfvirkt verð/VSK þegar vara er valin.
    try { const SB2 = getSB(); if (SB2) { const { data: vd } = await SB2.from('vorur').select('nafn,verd_an_vsk,vsk_prosenta').eq('virkt', true).order('nafn'); tbProducts = vd || []; } } catch (_) {}

    const foldName = s => String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
    const coByName = {};
    cos.forEach(c => { if (c && c.nafn) coByName[foldName(c.nafn)] = c; });
    let selectedCompanyId = (existingQ && existingQ.company_id) || null;
    const coOpts = cos.map(c => `<option value="${esc(c.nafn||'')}"></option>`).join('');

    const defValidUntil = (() => { const d = new Date(); d.setDate(d.getDate()+30); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })();

    document.getElementById('tb-mbody').innerHTML = `
      <div class="tb-mrow">
        <label>Viðskiptavinur / nafn *</label>
        <input type="text" id="tb-co-name" class="tb-minput" list="tb-co-list" autocomplete="off"
          value="${esc(existingQ?.company_nafn||'')}" placeholder="Nafn, fyrirtæki eða hver sem er — þarf ekki að vera skráður">
        <datalist id="tb-co-list">${coOpts}</datalist>
        <div id="tb-co-hint" style="font-size:11px;color:#94a3b8;margin-top:5px;min-height:14px"></div>
      </div>
      <div class="tb-mrow tb-co-grid">
        <div><label>Kennitala</label><input type="text" id="tb-co-kt" class="tb-minput" value="${esc(existingQ?.kennitala||'')}" placeholder="000000-0000"></div>
        <div><label>Sími</label><input type="text" id="tb-co-simi" class="tb-minput" value="${esc(existingQ?.simi||'')}" placeholder="000 0000"></div>
        <div><label>Netfang</label><input type="text" id="tb-co-netfang" class="tb-minput" value="${esc(existingQ?.netfang||'')}" placeholder="netfang@daemi.is"></div>
        <div><label>Heimilisfang</label><input type="text" id="tb-co-heim" class="tb-minput" value="${esc(existingQ?.heimilisfang||'')}" placeholder="Gata 1, 101 Reykjavík"></div>
      </div>
      <div class="tb-mrow">
        <label>Lýsing — stutt fyrirsögn (hvað er beðið um)</label>
        <input type="text" id="tb-lysing" class="tb-minput" value="${esc(existingQ?.lysing||'')}" placeholder="t.d. 20× Duft 6kg endurfylling + skoðun">
      </div>
      <div class="tb-mrow tb-co-grid">
        <div><label>Gildistími til</label><input type="date" id="tb-valid" class="tb-minput" value="${existingQ?.valid_until || defValidUntil}"></div>
        <div><label>Tengill (hlekkur)</label><input type="text" id="tb-link" class="tb-minput" value="${esc(existingQ?.link_url||'')}" placeholder="https://… tilboðsform eða samningur"></div>
      </div>
      <div class="tb-mrow">
        <label>Athugasemd</label>
        <textarea id="tb-notes" class="tb-minput tb-mtextarea" rows="8" placeholder="Frjáls texti — límdu inn fyrirspurn, lýsingu eða aðrar upplýsingar. Boxið er stórt og resizanlegt.">${esc(existingQ?.notes||'')}</textarea>
      </div>
      <div class="tb-mrow tb-co-grid">
        <div><label>Afsláttur %</label><input type="number" id="tb-afsl-pct" class="tb-minput" min="0" max="100" step="1" value="${existingQ?.afslattur_pct!=null?+existingQ.afslattur_pct:''}" placeholder="0"></div>
        <div><label>Afsláttur kr (af lokaverði m. vsk)</label><input type="number" id="tb-afsl-kr" class="tb-minput" min="0" step="100" value="${existingQ?.afslattur!=null?+existingQ.afslattur:''}" placeholder="0"></div>
      </div>
      <div class="tb-lines-hd">
        <label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em;">Línur</label>
        <button class="tb-add-line-btn" id="tb-add-line">+ Bæta við línu</button>
      </div>
      <div id="tb-lines-wrap"></div>
      <datalist id="tb-vorur-list">${tbProducts.map(p => `<option value="${esc(p.nafn||'')}"></option>`).join('')}</datalist>`;

    renderModalLines();
    document.getElementById('tb-add-line').addEventListener('click', () => {
      editLines.push({ desc: '', qty: 1, unit_price_ex_vat: 0, vsk_pct: 24 });
      renderModalLines();
    });
    // Afsláttur → live-update the total row.
    ['tb-afsl-pct', 'tb-afsl-kr'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', tbUpdateTotalRow);
    });

    // Typeahead: when the typed name matches a registered company, link it and
    // offer to autofill empty contact fields. Otherwise it's a free-form prospect.
    const nameEl = document.getElementById('tb-co-name');
    const hintEl = document.getElementById('tb-co-hint');
    function applyCompanyMatch(autofill) {
      const c = coByName[foldName(nameEl.value)] || null;
      selectedCompanyId = c ? c.id : null;
      if (c) {
        hintEl.textContent = '✓ Tengt skráðum viðskiptavin';
        hintEl.style.color = '#16a34a';
        if (autofill) {
          const set = (id, val) => { const el = document.getElementById(id); if (el && !el.value && val) el.value = val; };
          set('tb-co-kt', c.kennitala); set('tb-co-simi', c.simi);
          set('tb-co-netfang', c.netfang); set('tb-co-heim', c.heimilisfang);
        }
      } else {
        hintEl.textContent = nameEl.value.trim() ? 'Nýr / óskráður — vistast sem frjáls texti' : '';
        hintEl.style.color = '#94a3b8';
      }
    }
    if (nameEl) {
      nameEl.addEventListener('input', () => applyCompanyMatch(false));
      nameEl.addEventListener('change', () => applyCompanyMatch(true));
      applyCompanyMatch(false);
    }

    async function doSave() {
      const coNafn = (document.getElementById('tb-co-name')?.value || '').trim();
      // Re-resolve link from the current name (covers paste / no-event cases).
      const matched = coByName[foldName(coNafn)] || null;
      const coId = matched ? matched.id : (selectedCompanyId || null);
      const kennitala    = document.getElementById('tb-co-kt')?.value.trim() || '';
      const simi         = document.getElementById('tb-co-simi')?.value.trim() || '';
      const netfang      = document.getElementById('tb-co-netfang')?.value.trim() || '';
      const heimilisfang = document.getElementById('tb-co-heim')?.value.trim() || '';
      const validUntil = document.getElementById('tb-valid')?.value || null;
      const lysing = document.getElementById('tb-lysing')?.value.trim() || '';
      const linkUrl = document.getElementById('tb-link')?.value.trim() || '';
      const notes = document.getElementById('tb-notes')?.value.trim() || '';

      if (!coNafn) { if (window.Toast && Toast.show) Toast.show('Sláðu inn nafn eða fyrirtæki'); return null; }
      if (!editLines.length) { if (window.Toast && Toast.show) Toast.show('Bættu við línum'); return null; }

      const t = tbComputeTotals();   // totals AFTER afsláttur
      const afslPct = t.pct || null, afslKr = t.abs || null;
      const num = editingId ? (quotes.find(q=>q.id===editingId)?.num||'') : await nextNum();
      const q = {
        num, company_id: coId, company_nafn: coNafn,
        kennitala, netfang, heimilisfang, simi,
        lysing, link_url: linkUrl,
        linur: editLines, afslattur_pct: afslPct, afslattur: afslKr,
        upphaed_an_vsk: Math.round(t.ex), vsk_upphaed: Math.round(t.vsk), samtals: Math.round(t.total),
        valid_until: validUntil, notes, status: existingQ?.status || 'draft'
      };
      if (editingId) q.id = editingId;
      const saved = await saveQuote(q);
      const out = saved || q;
      if (!editingId) { quotes.unshift(out); }
      else { const idx = quotes.findIndex(x => x.id === editingId); if (idx >= 0) quotes[idx] = { ...quotes[idx], ...q }; }
      return out;
    }

    document.getElementById('tb-msave').onclick = async () => {
      const btn = document.getElementById('tb-msave'); btn.disabled = true;
      try {
        const out = await doSave();
        if (!out) { btn.disabled = false; return; }
        closeTbModal(); render();
        if (window.Toast && Toast.show) Toast.show('✓ Tilboð ' + (out.num||'') + ' vistað');
      } catch (e) { if (window.Toast && Toast.show) Toast.show('Villa: ' + (e.message || e)); btn.disabled = false; }
    };

    const tbPrintBtn = document.getElementById('tb-mprint');
    if (tbPrintBtn) tbPrintBtn.onclick = async () => {
      tbPrintBtn.disabled = true;
      // Open the print window NOW, inside the click gesture, so the popup blocker
      // doesn't kill it after the async save. We fill it in once the save returns.
      const win = window.open('', 'tilbod-print', 'width=900,height=1100');
      if (!win && window.Toast && Toast.show) Toast.show('Leyfðu sprettiglugga (popups) til að prenta');
      try {
        const out = await doSave();
        if (!out) { if (win) win.close(); tbPrintBtn.disabled = false; return; }
        closeTbModal(); render();
        if (window.Toast && Toast.show) Toast.show('✓ Tilboð ' + (out.num||'') + ' vistað — prenta…');
        printQuote(out, win || undefined);
      } catch (e) { if (win) win.close(); if (window.Toast && Toast.show) Toast.show('Villa: ' + (e.message || e)); tbPrintBtn.disabled = false; }
    };

    document.getElementById('tb-modal').style.display = 'flex';
  }

  // ── Sérverð (afsláttarverðlisti) ───────────────────────────────────────────
  // Like a tilboð but a discount price list: each line is a vara with its
  // listaverð (m/vsk) and a per-line afsláttur % (default 20). Stored as a
  // tilbod row with kind='serverd'; printed with its own column layout.
  let svProducts = [];          // vörur fyrir Sérverð línur
  let svLines = [];
  let svEditingId = null;

  function svFmtKr(n) { return Math.round(n || 0).toLocaleString('is-IS') + ' kr'; }
  function svComputeLine(l) {
    const list = +l.list_m_vsk || 0;
    const pct = Math.max(0, Math.min(100, l.disc_pct == null ? 20 : +l.disc_pct));
    const discAmt = list * pct / 100;
    const after = list - discAmt;
    return { list, pct, discAmt, after, afterEx: after / 1.24 };
  }
  function svTotals() {
    let m = 0, ex = 0;
    svLines.forEach(l => { const c = svComputeLine(l); m += c.after; ex += c.afterEx; });
    return { samtals: m, ex, vsk: m - ex };
  }
  function svTotalHtml() {
    const t = svTotals();
    return `<span>Samtals án vsk: <strong>${svFmtKr(t.ex)}</strong></span>`
      + `<span>VSK: <strong>${svFmtKr(t.vsk)}</strong></span>`
      + `<span>Samtals m. VSK: <strong>${svFmtKr(t.samtals)}</strong></span>`;
  }
  function svRenderLines() {
    const wrap = document.getElementById('sv-lines');
    if (!wrap) return;
    wrap.innerHTML = svLines.map((l, i) => {
      const c = svComputeLine(l);
      return `<div class="sv-row" data-i="${i}" style="display:grid;grid-template-columns:1fr 110px 64px 110px 120px 24px;gap:6px;align-items:center;margin-bottom:6px">
        <input class="sv-desc" list="sv-vorur-list" value="${esc(l.desc||'')}" placeholder="Vara — veldu úr lista" style="padding:6px 8px;border:1px solid #e2e8f0;border-radius:6px;font:inherit;font-size:12px">
        <input class="sv-list" type="number" min="0" step="100" value="${l.list_m_vsk||''}" placeholder="Listaverð" style="padding:6px 8px;border:1px solid #e2e8f0;border-radius:6px;font:inherit;font-size:12px;text-align:right">
        <input class="sv-disc" type="number" min="0" max="100" step="1" value="${l.disc_pct==null?20:l.disc_pct}" title="Afsláttur %" style="padding:6px 8px;border:1px solid #e2e8f0;border-radius:6px;font:inherit;font-size:12px;text-align:right">
        <div class="sv-after" style="text-align:right;font-size:12px;font-weight:600">${svFmtKr(c.after)}</div>
        <div class="sv-afterex" style="text-align:right;font-size:11px;color:#64748b">${svFmtKr(c.afterEx)} án vsk</div>
        <button class="sv-del" data-i="${i}" style="background:none;border:none;color:#94a3b8;cursor:pointer;font-size:15px">✕</button>
      </div>`;
    }).join('')
      + `<div style="display:grid;grid-template-columns:1fr 110px 64px 110px 120px 24px;gap:6px;font-size:9px;color:#94a3b8;text-transform:uppercase;letter-spacing:.04em;margin-top:2px">
           <div>Vara</div><div style="text-align:right">Listaverð</div><div style="text-align:right">Afsl%</div><div style="text-align:right">Eftir afslátt</div><div style="text-align:right">Án vsk</div><div></div>
         </div>`
      + `<div class="sv-total" style="background:#f8fafc;border-radius:8px;padding:10px 12px;font-size:13px;margin-top:8px;display:flex;gap:20px;flex-wrap:wrap">${svTotalHtml()}</div>`;

    wrap.querySelectorAll('.sv-del').forEach(b => b.addEventListener('click', () => { svLines.splice(+b.dataset.i, 1); svRenderLines(); }));
    wrap.querySelectorAll('.sv-row').forEach(row => {
      const i = +row.dataset.i;
      row.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => {
        if (inp.classList.contains('sv-desc') && svProducts.length) {
          const want = inp.value.trim().toLowerCase();
          const p = svProducts.find(p => String(p.nafn||'').trim().toLowerCase() === want);
          if (p) {
            const mv = Math.round((+p.verd_an_vsk||0) * (1 + ((p.vsk_prosenta!=null?+p.vsk_prosenta:24)/100)));
            const le = row.querySelector('.sv-list'); if (le && !+le.value) le.value = mv;
          }
        }
        svLines[i] = {
          desc: row.querySelector('.sv-desc').value,
          list_m_vsk: parseFloat(row.querySelector('.sv-list').value) || 0,
          disc_pct: row.querySelector('.sv-disc').value === '' ? 20 : parseFloat(row.querySelector('.sv-disc').value)
        };
        const c = svComputeLine(svLines[i]);
        row.querySelector('.sv-after').textContent = svFmtKr(c.after);
        row.querySelector('.sv-afterex').textContent = svFmtKr(c.afterEx) + ' án vsk';
        const tot = wrap.querySelector('.sv-total'); if (tot) tot.innerHTML = svTotalHtml();
      }));
    });
  }

  function svBuildModal() {
    if (document.getElementById('sv-modal')) return;
    const el = document.createElement('div');
    el.id = 'sv-modal';
    el.style.cssText = 'position:fixed;inset:0;z-index:100010;display:none;align-items:flex-start;justify-content:center;padding-top:5vh;font-family:inherit';
    el.innerHTML = `
      <div style="position:absolute;inset:0;background:rgba(15,23,42,.55)"></div>
      <div style="position:relative;background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.3);width:min(720px,calc(100vw - 24px));max-height:90vh;overflow-y:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid #e2e8f0">
          <h3 id="sv-title" style="margin:0;font-size:17px;font-weight:700">Nýtt sérverð</h3>
          <button id="sv-x" style="background:none;border:none;font-size:20px;color:#94a3b8;cursor:pointer">✕</button>
        </div>
        <div style="padding:20px" id="sv-body"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;padding:12px 20px;border-top:1px solid #e2e8f0">
          <button id="sv-cancel" style="padding:9px 18px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;font:inherit;font-size:13px;color:#475569">Hætta við</button>
          <button id="sv-print" style="padding:9px 18px;background:#0f766e;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:600">🖨 Vista og prenta</button>
          <button id="sv-save" style="padding:9px 18px;background:#2563eb;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:600">Vista sérverð</button>
        </div>
      </div>`;
    document.body.appendChild(el);
    el.querySelector('#sv-x').onclick = svClose;
    el.querySelector('#sv-cancel').onclick = svClose;
  }
  function svClose() { const el = document.getElementById('sv-modal'); if (el) el.style.display = 'none'; svEditingId = null; svLines = []; }

  async function openServerdModal(existingQ) {
    svBuildModal();
    svEditingId = (existingQ && existingQ.id) ? existingQ.id : null;
    svLines = existingQ ? JSON.parse(JSON.stringify(Array.isArray(existingQ.linur) ? existingQ.linur : []))
                        : [{ desc: '', list_m_vsk: 0, disc_pct: 20 }];
    document.getElementById('sv-title').textContent = svEditingId ? 'Breyta sérverði' : 'Nýtt sérverð';

    // Vörur + fyrirtæki fyrir datalist
    try { const SB = getSB(); if (SB) { const { data } = await SB.from('vorur').select('nafn,verd_an_vsk,vsk_prosenta').eq('virkt', true).order('nafn'); svProducts = data || []; } } catch (_) {}
    let cos = [];
    // 14.09.2026: .limit(2000) skilaði samt 1000 af 1.180 — nöfn frá „Sléttahraun" til „Þ" vantaði.
    try { const SB = getSB(); if (SB) { cos = await DB.fetchAll((from, to) => SB.from('fyrirtaeki').select('nafn').is('deleted_at', null).order('nafn').order('id').range(from, to)); } } catch (_) {}

    document.getElementById('sv-body').innerHTML = `
      <div style="margin-bottom:12px">
        <label style="display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em;margin-bottom:5px">Viðskiptavinur / nafn *</label>
        <input id="sv-co-name" list="sv-co-list" autocomplete="off" value="${esc(existingQ?.company_nafn||'')}" placeholder="Veldu úr lista eða sláðu inn" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box">
        <datalist id="sv-co-list">${cos.map(c=>`<option value="${esc(c.nafn||'')}"></option>`).join('')}</datalist>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px">
        <div><label style="font-size:11px;font-weight:700;color:#64748b">Kennitala</label><input id="sv-co-kt" value="${esc(existingQ?.kennitala||'')}" placeholder="000000-0000" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box"></div>
        <div><label style="font-size:11px;font-weight:700;color:#64748b">Sími</label><input id="sv-co-simi" value="${esc(existingQ?.simi||'')}" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box"></div>
        <div><label style="font-size:11px;font-weight:700;color:#64748b">Netfang</label><input id="sv-co-netfang" value="${esc(existingQ?.netfang||'')}" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box"></div>
        <div><label style="font-size:11px;font-weight:700;color:#64748b">Heimilisfang</label><input id="sv-co-heim" value="${esc(existingQ?.heimilisfang||'')}" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box"></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em">Línur (afsláttur per línu)</label>
        <button id="sv-add-line" style="padding:5px 12px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:6px;font:inherit;font-size:12px;cursor:pointer;color:#334155">+ Bæta við línu</button>
      </div>
      <div id="sv-lines"></div>
      <datalist id="sv-vorur-list">${svProducts.map(p=>`<option value="${esc(p.nafn||'')}"></option>`).join('')}</datalist>`;

    svRenderLines();
    document.getElementById('sv-add-line').addEventListener('click', () => { svLines.push({ desc: '', list_m_vsk: 0, disc_pct: 20 }); svRenderLines(); });

    document.getElementById('sv-save').onclick = async () => {
      const btn = document.getElementById('sv-save'); btn.disabled = true;
      try { const out = await svDoSave(); if (!out) { btn.disabled = false; return; } svClose(); render(); if (window.Toast && Toast.show) Toast.show('✓ Sérverð ' + (out.num||'') + ' vistað'); }
      catch (e) { if (window.Toast && Toast.show) Toast.show('Villa: ' + (e.message||e)); btn.disabled = false; }
    };
    const sp = document.getElementById('sv-print');
    sp.onclick = async () => {
      sp.disabled = true;
      const win = window.open('', 'serverd-print', 'width=900,height=1100');
      try { const out = await svDoSave(); if (!out) { if (win) win.close(); sp.disabled = false; return; } svClose(); render(); printServerd(out, win || undefined); }
      catch (e) { if (win) win.close(); if (window.Toast && Toast.show) Toast.show('Villa: ' + (e.message||e)); sp.disabled = false; }
    };

    document.getElementById('sv-modal').style.display = 'flex';
  }

  async function svDoSave() {
    const v = id => (document.getElementById(id)?.value || '').trim();
    const coNafn = v('sv-co-name');
    if (!coNafn) { if (window.Toast && Toast.show) Toast.show('Sláðu inn nafn'); return null; }
    svLines = svLines.filter(l => (l.desc||'').trim() || +l.list_m_vsk > 0);
    if (!svLines.length) { if (window.Toast && Toast.show) Toast.show('Bættu við línum'); return null; }
    const t = svTotals();
    const num = svEditingId ? (quotes.find(q => q.id === svEditingId)?.num || '') : await nextNum();
    const q = {
      num, kind: 'serverd', company_id: null, company_nafn: coNafn,
      kennitala: v('sv-co-kt'), simi: v('sv-co-simi'), netfang: v('sv-co-netfang'), heimilisfang: v('sv-co-heim'),
      lysing: 'Sérverð', linur: svLines,
      upphaed_an_vsk: Math.round(t.ex), vsk_upphaed: Math.round(t.vsk), samtals: Math.round(t.samtals),
      status: 'draft'
    };
    if (svEditingId) q.id = svEditingId;
    const saved = await saveQuote(q);
    const out = saved || q;
    if (!svEditingId) quotes.unshift(out);
    else { const idx = quotes.findIndex(x => x.id === svEditingId); if (idx >= 0) quotes[idx] = { ...quotes[idx], ...q }; }
    return out;
  }

  function printServerd(q, win) {
    const linur = Array.isArray(q.linur) ? q.linur : [];
    if (!win) win = window.open('', 'serverd-print', 'width=900,height=1100');
    if (!win) { if (window.Toast && Toast.show) Toast.show('Leyfðu sprettiglugga (popups) til að prenta'); return; }
    // 30.12.2026 — nýtt útlit (604 Skjalasnið). Agnar: „megi bara keyra í gegn að setja þetta á allt."
    // Sama efni og gamla skjalið hér fyrir neðan: sömu línur, sömu upphæðir (svComputeLine), sömu samtölur og sömu orð.
    // Gamla skjalið stendur óbreytt og er skrifað í gluggann þegar sniðið er ekki hlaðið, neyðarrofinn er á
    // (app_settings.skjalasnid.gamalt) eða smíðin bregst: prentun stoppar aldrei á útlitinu.
    const S = window.Skjalasnid;
    let nytt = '';
    if (S && S.virkt && S.virkt()) {
      try {
        // Chrome og Edge bera engin íslensk staðfærslugögn (mælt 30.12.2026): toLocaleString('is-IS') skrifar þar „3,000 kr" og
        // toLocaleDateString('is-IS') „12/30/2026". Nýja skjalið sníður því sjálft, eins og is-IS gerir þar sem það er til:
        // „3.000 kr" og „30.12.2026". Upphæðirnar sjálfar eru þær sömu og svFmtKr fær.
        const kr = n => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr';
        const nu = new Date(), dags = nu.getDate() + '.' + (nu.getMonth() + 1) + '.' + nu.getFullYear();
        let sM = 0, sEx = 0;
        const radir = linur.map(l => {
          const c = svComputeLine(l); sM += c.after; sEx += c.afterEx;
          return [l.desc || '', kr(c.list), { h: S.esc(kr(c.discAmt)) + ' <small>(' + S.esc(c.pct) + '%)</small>' }, { h: '<b>' + S.esc(kr(c.after)) + '</b>' }, kr(c.afterEx)];
        });
        radir.push({ kl: 'al', c: ['Samtals', '', '', kr(sM), kr(sEx)] });
        // Glugginn er sprettigluggi án eigin takka: Prenta og Loka fylgja skjalinu eins og áður og prentast ekki.
        // Forskeytið sv- er þessa skjals. „Kær kveðja" ber klasann at svo sniðið skilji hana aldrei eina eftir á síðu.
        const css = '.sv-tk{width:210mm;max-width:100%;margin:0 auto;padding:10px 0;display:flex;justify-content:flex-end;gap:8px}' +
          '.sv-tk button{font:600 13px Poppins,system-ui,sans-serif;padding:8px 18px;border-radius:7px;cursor:pointer;border:1px solid #b9c8de;background:#fff;color:#0b1c3d}' +
          '.sv-tk button:first-child{color:#fff;border-color:#0b2851;background:linear-gradient(180deg,#12396c,#092248)}' +
          '.at.sv-kv{text-align:left;font-size:13px;font-weight:600;color:#0b1c3d;padding:calc(4px + 4px*var(--k)) 4px 0}.buid main>.at.sv-kv{margin-top:0}' +
          '@media print{.sv-tk{display:none}}';
        const efni = '<div class="ad"><div><div class="eb">Viðskiptavinur</div><b>' + S.esc(q.company_nafn || '') + '</b><span>' +
            [q.kennitala ? 'kt. ' + q.kennitala : '', q.heimilisfang || ''].filter(Boolean).map(S.esc).join('<br>') + '</span></div></div>' +
          S.kort('Sérverð', S.tafla(['Vara', ['Listaverð', 'r'], ['Afsláttur', 'r'], ['Verð eftir afslátt', 'r'], ['Án vsk', 'r']], radir,
            { breiddir: ['', '96px', '124px', '142px', '100px'] }), { nr: false }) +
          '<div class="at sv-kv">Kær kveðja</div>';
        nytt = S.skjal({ titill: 'Sérverð ' + (q.num || ''), css,
          sidur: ['<div class="sv-tk"><button type="button" onclick="window.print()">Prenta</button><button type="button" onclick="window.close()">Loka</button></div>',
            S.sida({ heiti: 'Sérverð', pilla: dags, eb: 'Nr. ' + (q.num || ''), titill: 'Sérverð', k: 1, efni })] });
      } catch (e) {
        nytt = '';
        console.warn('[27] nýja útlitið brást, gamla sérverðsskjalið tekur við:', e);
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'sérverð ' + (q.num || q.id || '?') + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }
    }
    if (nytt) { win.document.open(); win.document.write(nytt); win.document.close(); return; }
    const logo = (window.SlokkLogo && SlokkLogo.imgHtml)
      ? SlokkLogo.imgHtml({ heightPx: 70, alt: 'Slökkvitæki ehf', absoluteUrl: true })
      : `<img src="${window.location.origin}/img/logo.png" alt="Slökkvitæki" style="height:70px">`;
    let totM = 0, totEx = 0;
    const rows = linur.map(l => {
      const c = svComputeLine(l); totM += c.after; totEx += c.afterEx;
      return `<tr>
        <td>${esc(l.desc||'')}</td>
        <td style="text-align:right">${svFmtKr(c.list)}</td>
        <td style="text-align:right">${svFmtKr(c.discAmt)} <small>(${c.pct}%)</small></td>
        <td style="text-align:right">${svFmtKr(c.after)}</td>
        <td style="text-align:right">${svFmtKr(c.afterEx)}</td>
      </tr>`;
    }).join('');
    const html = `<!doctype html><html lang="is"><head><meta charset="utf-8"><title>Sérverð ${esc(q.num||'')}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:760px;margin:0 auto;padding:32px}
  .hd{text-align:center;line-height:0;margin-bottom:8px}
  h1{font-size:24px;font-weight:800;text-align:center;margin:6px 0 2px}
  .meta{font-size:13px;margin:10px 0 4px}
  table{width:100%;border-collapse:collapse;margin-top:14px;font-size:13px}
  th{background:#f1f5f9;text-align:left;padding:8px;border-bottom:2px solid #0f172a;font-size:11px;text-transform:uppercase;letter-spacing:.03em}
  td{padding:7px 8px;border-bottom:1px solid #e2e8f0}
  tfoot td{border-top:2px solid #0f172a;font-weight:700}
  .foot{margin-top:26px;font-size:14px;font-weight:600}
  .no-print{margin-bottom:14px}
  @media print{.no-print{display:none}}
</style></head><body>
<div class="no-print"><button onclick="window.print()" style="padding:8px 16px;background:#0f766e;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:600">🖨 Prenta</button> <button onclick="window.close()" style="padding:8px 16px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;cursor:pointer">Loka</button></div>
<div class="hd">${logo}</div>
<h1>Sérverð</h1>
<div class="meta"><strong>${esc(q.company_nafn||'')}</strong>${q.kennitala?` · kt. ${esc(q.kennitala)}`:''}</div>
${q.heimilisfang?`<div class="meta">${esc(q.heimilisfang)}</div>`:''}
<div class="meta" style="color:#64748b">Nr. ${esc(q.num||'')} · ${new Date().toLocaleDateString('is-IS')}</div>
<table>
  <thead><tr><th>Vara</th><th style="text-align:right">Listaverð</th><th style="text-align:right">Afsláttur</th><th style="text-align:right">Verð eftir afslátt</th><th style="text-align:right">Án vsk</th></tr></thead>
  <tbody>${rows}</tbody>
  <tfoot><tr><td colspan="3">Samtals</td><td style="text-align:right">${svFmtKr(totM)}</td><td style="text-align:right">${svFmtKr(totEx)}</td></tr></tfoot>
</table>
<div class="foot">Kær kveðja</div>
</body></html>`;
    win.document.open(); win.document.write(html); win.document.close();
  }

  // ── Links bar (above the table) ─────────────────────────────────────────────
  // A fixed link to the public Brunahólf tilboð form + a jump to Samningar,
  // plus any extra tilboð-form links the user adds (stored in AppSettings so
  // the user can manage them without code changes).
  const FIXED_LINKS = [
    { label: '🌐 Brunahólf tilboðsform', url: 'https://brunaholf-tilbod.netlify.app/', fixed: true },
  ];
  function getFormLinks() {
    try { const v = window.AppSettings && AppSettings.path && AppSettings.path('tilbod_form_links'); return Array.isArray(v) ? v : []; }
    catch (_) { return []; }
  }
  async function saveFormLinks(arr) {
    if (!window.AppSettings || !AppSettings.save) { alert('AppSettings ekki tilbúið'); return false; }
    return await AppSettings.save({ tilbod_form_links: arr });
  }
  // 21.09.2026 (úttekt): tilbod_form_links er FYLKI og fer upp í heilu lagi. Listinn var
  // byggður úr skyndiminni flipans (og splice breytti skyndiminninu sjálfu) — hlekkur sem
  // önnur vél bætti við á meðan þurrkaðist út. Nú: ætlunin (bæta við / fjarlægja ÞENNAN
  // hlekk) er lögð ofan á ferskan lista af þjóni. Fjarlægt eftir slóð+nafni, ekki sæti,
  // því sætin geta hafa hliðrast á ferska listanum.
  async function breytaFormLinks(breyta) {
    if (!window.AppSettings || !AppSettings.save) { alert('AppSettings ekki tilbúið'); return false; }
    if (typeof AppSettings.load === 'function') {
      try { await AppSettings.load(); } catch (_) {}
    }
    const ok = await saveFormLinks(breyta(getFormLinks().slice()));
    if (ok !== true && window.Toast && Toast.show) Toast.show('⏳ í biðröð — ekki staðfest enn');
    return ok;
  }
  function linkChip(label, url, removable, idx) {
    return `<a href="${esc(url)}" target="_blank" rel="noopener" title="${esc(url)}"
      style="display:inline-flex;align-items:center;gap:6px;padding:7px 13px;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;border-radius:8px;font:inherit;font-size:12.5px;font-weight:600;text-decoration:none">${esc(label)}${
      removable ? `<span class="tb-link-del" data-idx="${idx}" title="Fjarlægja" style="margin-left:3px;color:#94a3b8;cursor:pointer;font-weight:700">✕</span>` : ''}</a>`;
  }
  function renderLinksBar() {
    const bar = document.getElementById('tb-links');
    if (!bar) return;
    const extra = getFormLinks();
    bar.innerHTML =
      FIXED_LINKS.map(l => linkChip(l.label, l.url, false)).join('') +
      extra.map((l, i) => linkChip(l.label || l.url, l.url, true, i)).join('') +
      `<button id="tb-samningar" type="button" style="display:inline-flex;align-items:center;gap:6px;padding:7px 13px;background:#fff;border:1px solid #cbd5e1;color:#334155;border-radius:8px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer">📑 Samningar →</button>` +
      `<button id="tb-add-link" type="button" style="padding:7px 12px;background:#fff;border:1px dashed #cbd5e1;color:#64748b;border-radius:8px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer">＋ Bæta við hlekk</button>`;

    bar.querySelector('#tb-samningar')?.addEventListener('click', () => {
      if (window.App && App.switchView) App.switchView('samningar');
    });
    bar.querySelector('#tb-add-link')?.addEventListener('click', async () => {
      const url = prompt('Slóð á tilboðsform eða samning (https://…):');
      if (!url || !url.trim()) return;
      const label = (prompt('Nafn á hlekk (valfrjálst):', '') || '').trim();
      const nyr = { label: label || url.trim(), url: url.trim() };
      await breytaFormLinks(arr => arr.concat([nyr]));
      renderLinksBar(); // alltaf — ferski listinn getur borið hlekki frá annarri vél
    });
    bar.querySelectorAll('.tb-link-del').forEach(x => x.addEventListener('click', async e => {
      e.preventDefault(); e.stopPropagation();
      const i = parseInt(x.dataset.idx, 10);
      const burt = getFormLinks()[i]; // hlekkurinn sem notandinn SÁ og smellti á
      if (!burt) return;
      await breytaFormLinks(arr => {
        const j = arr.findIndex(l => l && l.url === burt.url && (l.label || '') === (burt.label || ''));
        if (j >= 0) arr.splice(j, 1);
        return arr;
      });
      renderLinksBar();
    }));
  }

  // ── View HTML ─────────────────────────────────────────────────────────────
  function buildViewHTML() {
    return `
      <main class="main-panel" style="overflow-y:auto;">
      <div class="tb-wrap">
        <div class="tb-header">
          <h1>📄 Tilboð</h1>
          <div style="display:flex;gap:6px">
            <button class="tb-new-btn" id="tb-new-serverd" style="background:#0f766e">+ Sérverð</button>
            <button class="tb-new-btn" id="tb-new-btn">+ Nýtt tilboð</button>
          </div>
        </div>
        <div id="tb-links" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px"></div>
        <div class="tb-filters">
          <button class="tb-filter-btn active" data-tb-filter="all">Öll</button>
          <button class="tb-filter-btn" data-tb-filter="draft">Drög</button>
          <button class="tb-filter-btn" data-tb-filter="sent">Sent</button>
          <button class="tb-filter-btn" data-tb-filter="accepted">Samþykkt</button>
          <button class="tb-filter-btn" data-tb-filter="rejected">Hafnað</button>
          <button class="tb-filter-btn" data-tb-filter="expired">Útrunnið</button>
        </div>
        <div class="tb-table-wrap">
          <table class="tb-table">
            <thead><tr>
              <th>Númer</th><th>Viðskiptavinur</th><th>Dagsetning</th>
              <th>Lýsing</th><th style="text-align:right;">Upphæð</th>
              <th>Staða</th><th>Aðgerðir</th>
            </tr></thead>
            <tbody id="tb-tbody">
              <tr><td colspan="7"><div class="tb-empty">Hleður tilboð…</div></td></tr>
            </tbody>
          </table>
        </div>
      </div>
      </main>`;
  }

  // ── View injection ────────────────────────────────────────────────────────
  function ensureView() {
    if (document.getElementById(VIEW_ID)) return;
    const views = document.querySelectorAll('.view');
    if (!views.length) return;
    const last = views[views.length - 1];
    const view = document.createElement('section');
    view.id = VIEW_ID; view.className = 'view';
    view.innerHTML = buildViewHTML();
    last.parentNode.insertBefore(view, last.nextSibling);

    document.getElementById('tb-new-btn').addEventListener('click', () => openQuoteModal(null));
    document.getElementById('tb-new-serverd')?.addEventListener('click', () => openServerdModal(null));
    document.querySelectorAll('#'+VIEW_ID+' .tb-filter-btn').forEach(b => {
      b.addEventListener('click', () => { filterStatus = b.dataset.tbFilter; render(); });
    });
    renderLinksBar();
  }

  function ensureNavButton() {
    if (document.querySelector('[data-tilbod-nav]')) return;
    const salaBtn = Array.from(document.querySelectorAll('.vnav-btn')).find(b => /Afgreiðsla|Sala|sala/i.test(b.textContent));
    if (!salaBtn || !salaBtn.parentElement) return;
    const btn = document.createElement('button');
    btn.className = 'vnav-btn';
    btn.setAttribute('data-tilbod-nav', '1');
    btn.setAttribute('data-view', 'tilbod');
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>Tilboð`;
    btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); switchToView(); });
    salaBtn.parentElement.insertBefore(btn, salaBtn.nextSibling);
  }

  async function switchToView() {
    ensureView();
    document.querySelectorAll('.view.active').forEach(v => v.classList.remove('active'));
    document.querySelectorAll('.vnav-btn.active').forEach(b => b.classList.remove('active'));
    const view = document.getElementById(VIEW_ID);
    if (view) view.classList.add('active');
    const btn = document.querySelector('[data-tilbod-nav]');
    if (btn) btn.classList.add('active');
    await load(); render();
  }

  ensureView();
  ensureNavButton();
  setTimeout(() => { ensureView(); ensureNavButton(); }, 700);
  setTimeout(() => { ensureView(); ensureNavButton(); }, 2200);
  const obs = new MutationObserver(() => { ensureView(); ensureNavButton(); });
  obs.observe(document.body, { childList: true, subtree: true });

  // 17.12.2026 (mælt 390/1600 px): sá sem opnar Tilboð með ÖÐRU en að smella á hnappinn sem ensureNavButton()
  // býr til (t.d. slóð „#tilbod", App.switchView('tilbod') úr öðrum pappa, eða endurhlaðin síða á flipanum)
  // kallar aldrei switchToView() — load()/render() keyra því ekki og taflan stendur föst á kyrrstæðu
  // upphafsmerki sínu „Hleður tilboð…" að eilífu (línan í sniðmátinu, aldrei skipt út). Patch 16 sendir
  // 'view-shown' á öll view-skipti óháð leið — sama lækning og 16 notar sjálft fyrir Verkdagbók/Viðskiptavini.
  document.addEventListener('view-shown', (e) => {
    if (!e || !e.detail || e.detail.name !== 'tilbod') return;
    load().then(render).catch(() => {});
  });

  window.Tilbod = { open: switchToView, openQuote: openQuoteModal };
  console.log('[tilbod-quote] installed');
})();
/* === END TILBOÐ QUOTE === */
