/* === COUNTER / WORKSHOP REDESIGN v1 === */
/* Replaces the long single-column work-order sidebar in Afgreiðsla
 * (view-counter) with a 3-column status layout: Móttekin / Í vinnslu / Tilbúin.
 * Replaces Verkstæði (view-workshop) with a 2-column layout: Móttekin / Í vinnslu.
 *
 * Within each column, when one customer has 2+ jobs they collapse into a
 * single expandable row (�-� Harpa · 3 verk · 20 tæki) that you click to expand
 * inline. Single-job customers show as a normal card.
 *
 * Click any card �?' opens the existing job-detail in a centered modal
 * (containing the original #counter-main and #print-aside elements, so the
 * existing renderDetail/renderPrintAside/Print.showJob/etc. all keep working).
 *
 * Legacy DOM IDs (#counter-sidebar, #job-list, #sidebar-ready, #workshop-queue,
 * #workshop-detail) are kept as hidden elements so editjobbutton.js,
 * searchbox.js and similar continue to find their anchors.
 *
 * Bug fixes folded in:
 *   - #counter-main sets data-job-id so editjobbutton.js's findCurrentJobId
 *     succeeds even when num doesn't match the YYYY-NNN regex
 *   - .info-grid in renderDetail is tagged data-_pm-info to prevent legacy
 *     "enhance company info" pollers from clobbering job phone with kennitala
 */
(() => {
  if (window.__counterWorkshopRedesignInstalled) return;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  // 2026-08-23 (a11y audit): keyboard activation for role="button" divs. Enter or
  // Space fires the element's own click handler, so the existing onclick logic
  // runs unchanged. Attached to window because inline onkeydown= handlers execute
  // in global scope and must be able to reach it.
  window._cwKbAct = function (e) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      (e.currentTarget || e.target).click();
    }
  };
  // 2026-05-10 (#3): Strip -V1 suffix for display in cards.
  // Detail views still get the full num via DB.getJob(id).
  function dnum(n) { return esc(String(n == null ? '' : n).replace(/-V\d+$/, '')); }
  function fmtKr(n) { return Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr'; }
  // 2026-06-23: date shown on each Afgreiðsla card. Reuse U.fd if present,
  // else format YYYY-MM-DD → DD.MM.YYYY. jobDate uses the received (dropoff)
  // date, falling back to created_at; groupDate = earliest in a collapsed group.
  function fmtD(d) {
    if (!d) return '';
    if (window.U && typeof U.fd === 'function') { try { const s = U.fd(d); if (s) return s; } catch (_) {} }
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
    return m ? m[3] + '/' + m[2] + '/' + m[1] : String(d);
  }
  function jobDate(j) { return fmtD(j && (j.dropoff || j.created_at)); }
  function groupDate(jobs) {
    const ds = (jobs || []).map(j => j && (j.dropoff || j.created_at)).filter(Boolean).sort();
    return ds.length ? fmtD(ds[0]) : '';
  }

  // 2026-07-02 (critical): group verk by CUSTOMER IDENTITY, not by the name
  // string alone. Walk-ins have no kennitala, so three DIFFERENT people all
  // called "Arni" used to collapse into one "Arni · 3 verk" group — mixing
  // strangers' extinguishers together on both the Afgreiðsla and Verkstæði
  // boards. The phone number is the reliable discriminator we already store,
  // so: same name + same phone = same person; a different phone = a different
  // person (kept apart). Multi-tæki from ONE drop-off share the phone (or, if
  // no phone was entered, the R-number base R-000485 from R-000485-V1), so
  // they still group. Companies are phone-less but have a unique name, so they
  // keep merging by name exactly as before.
  function digitsOnly(s) { return String(s || '').replace(/\D/g, ''); }
  function baseNum(n) { return String(n || '').trim().replace(/-V\d+$/i, ''); }
  const urThjonustu = () => { try { return (window.VkLoaned && VkLoaned.hopar) ? VkLoaned.hopar() : []; } catch (_) { return []; } };
  function custKey(j) {
    if (j && j._thj) return j.id;   // sér miði, þótt fyrirtækið eigi líka verk
    const name = String(j && j.customer || '').trim().toLowerCase();
    const ph = digitsOnly(j && j.phone);
    // 2026-10-29 (ósk Agnars): „Staðgreitt" er sjálfgefið heiti á lausasölum án
    // kennitölu — ÓLÍKUR göngukúnni í hverri sölu. Áður runnu þær allar saman í
    // einn „Staðgreitt · N sölur" miða á Afgreiðslunni (svarta klessan í MÓTTEKIN).
    // Meðhöndlum lausasölu-sjálfgildið eins og nafnlausan dropoff: hver R-númera-
    // grunnur fær sinn miða, en -V afbrigði sömu sölu hópast áfram saman.
    if (name === 'staðgreitt' && !ph) return 'b|' + baseNum(j && j.num);
    if (ph) return 'p|' + name + '|' + ph;        // named walk-in / customer with a phone
    if (name) return 'n|' + name;                 // named, no phone → merge by name (companies)
    return 'b|' + baseNum(j && j.num);            // truly anonymous → keep each drop-off apart
  }
  // m. vsk line total for a stored spare part {qty,verd_an_vsk,vsk_prosenta}
  function partTotal(p) { return (+p.qty || 1) * (+p.verd_an_vsk || 0) * (1 + (+p.vsk_prosenta || 24) / 100); }

  // A tæki soft-deleted via "🗑 Eyða" gets status 'eytt'. Hide it from the
  // workshop everywhere (tiles, chips, counts); it lives only in the
  // "Eydd tæki" archive at the bottom of Verkstæði until restored.
  function live(units) { return (units || []).filter(u => u && u.status !== 'eytt'); }

  // ── Þjónustu-vörulisti (vorur, flokkur „Þjónusta") fyrir tæki-val ─────────
  // Notað í „✏️ Breyta tæki" + „➕ Bæta við tæki": veldu eina þjónustu-sölueiningu
  // (t.d. „Duft 6 kg. ABC yfirferð") í stað þess að slá inn tegund/stærð/þjónustu.
  let SVC_PRODUCTS = null;
  // 03.11.2026: verð hverrar þjónustu (nafn → vara) svo tæki sem bætt er við sölu-verk beri verðið sitt (saveNewUnit).
  let SVC_VARA = Object.create(null);
  async function ensureSvcProducts() {
    if (SVC_PRODUCTS) return SVC_PRODUCTS;
    try {
      const r = await DB.sb.from('vorur').select('id,nafn,flokkur,virkt,verd_an_vsk,vsk_prosenta').order('nafn');
      if (r.error) throw r.error;
      const virk = (r.data || []).filter(p => p.virkt !== false && /þjón/i.test(p.flokkur || '') && String(p.nafn || '').trim());
      SVC_PRODUCTS = virk.map(p => String(p.nafn).trim());
      virk.forEach(p => { SVC_VARA[String(p.nafn).trim()] = p; });
    } catch (e) { console.warn('[ensureSvcProducts]', e); return []; }   // ekki geymt — næsta opnun reynir aftur
    return SVC_PRODUCTS;
  }
  // Parse a service-product name into {type,size,service} so the tile/modal + billing
  // keep working. Handles „Duft 6 kg. ABC yfirferð", „CO₂ 2 kg. hleðsla",
  // „Léttvatnstæki 6L. yfirferð", „Froða 6 l. ABF hleðsla", „CO₂ 100 gr.", and the
  // legacy „Yfirferð Duft" order.
  function parseSvcName(name) {
    let s = String(name || '').replace(/\s+/g, ' ').trim();
    let service = '';
    const sm = s.match(/(hleðsla|yfirferð|skoðun|viðgerð|áfylling)/i);
    if (sm) { service = sm[0]; s = (s.slice(0, sm.index) + ' ' + s.slice(sm.index + sm[0].length)).trim(); }
    let size = '';
    const zm = s.match(/(\d+(?:[.,]\d+)?)\s*(kgr|kg|gr|g|ltr|l|ml)\b\.?/i);
    if (zm) { size = (zm[1] + ' ' + zm[2]).replace(/\.$/, '').trim(); s = (s.slice(0, zm.index) + ' ' + s.slice(zm.index + zm[0].length)).trim(); }
    const type = s.replace(/\./g, ' ').replace(/\s{2,}/g, ' ').trim();
    return { type, size, service };
  }
  // 2026-08-24: expose so pos.js / 142-sale-editor can label verklidur type+size
  // from the product name (var áður „—"/tómt á Verkstæði-borðinu).
  try { if (typeof window !== 'undefined' && !window.parseSvcName) window.parseSvcName = parseSvcName; } catch (_) {}
  function svcOptionsHtml(selected) {
    const cur = String(selected == null ? '' : selected);
    const opts = (SVC_PRODUCTS || []).map(n =>
      '<option value="' + esc(n) + '"' + (n === cur ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
    return opts;
  }

  // ----- Counter (Afgreiðsla) -----

  function counterRender() {
    const container = document.getElementById('view-counter');
    if (!container) return;
    const allActive = (window.DB && DB.getActiveJobs ? DB.getActiveJobs() : []).concat(urThjonustu());   // + tæki sem eru aðeins merkt á verkstæði (269)
    // 2026-06-20: search bar — find the customer that's picking up a tæki.
    const q = String(Counter.search || '').trim().toLowerCase();
    const all = q
      ? allActive.filter(j =>
          String(j.customer || '').toLowerCase().includes(q) ||
          String(j.num || '').toLowerCase().includes(q) ||
          /* 12.10.2026 — Agnar: „ég get ekki neinstaðar leitað upp QR-tækjamerkingarnar
           * eins og TMP-PZ22AK fyrir Armar". Sían leit AÐEINS á nafn kúnnans og
           * verknúmerið. Miðinn á kútnum ber raðnúmerið, ekki hvorugt hitt — svo
           * maðurinn stóð með tækið í höndunum og leitin sagði ekkert.
           * MÆLT þann dag: 1.123 TMP-kóðar eru til, allir EINKVÆMIR. 26 sátu á virku
           * verki (þessi sía), 1.097 á sóttu/eyddu — þeir finnast í `runLookup`. */
          live(j.units).some(u =>
            String(u.serial || '').toLowerCase().includes(q) ||
            [u.type, u.size, u.service].filter(Boolean).join(' ').toLowerCase().includes(q)))
      : allActive;
    const byStatus = { received: [], inprogress: [], ready: [] };
    all.forEach(j => {
      const s = j.status === 'in_progress' ? 'inprogress' : j.status;
      (byStatus[s] || byStatus.received).push(j);
    });
    // 2026-06-20: sort every column alphabetically by customer name (is_IS).
    const byName = (a, b) => String(a.customer || '').localeCompare(String(b.customer || ''), 'is', { sensitivity: 'base' });
    byStatus.received.sort(byName);
    byStatus.inprogress.sort(byName);
    // 2026-08-18 (ósk Agnars): Tilbúin raðast eftir dagsetningu, NÝJAST EFST —
    // nýjustu verkin eru þau sem kúnninn bíður eftir; jafnteflið brotið á nafni.
    const byDateDesc = (a, b) =>
      String((b.dropoff || b.created_at) || '').localeCompare(String((a.dropoff || a.created_at) || '')) || byName(a, b);
    byStatus.ready.sort(byDateDesc);
    Counter._readyJobs = byStatus.ready.filter(j => !j._thj);   // fyrir 🖨 Prenta-listann (sama röð)

    // 24.12.2026 (autt pláss): tómur dálkur tók þriðjung skjásins — tómu dálkarnir verða að einni mjórri línu
    // (389 TilbuinMidar.lina) ofan við borðið og hinir skipta breiddinni á milli sín. Miðað er við ÖLL virk verk,
    // ekki leitarsíuna, svo borðið hoppi ekki til á meðan skrifað er. Séu allir þrír með verk er borðið óbreytt.
    const { fullir, tomir } = dalkaskipting(allActive, !!(window.TilbuinMidar && typeof TilbuinMidar.lina === 'function'));
    const bordCols = fullir.length === 3 ? '1fr 1fr 1fr' : 'repeat(' + fullir.length + ',minmax(0,1fr))';

    const html =
      '<div id="counter-sidebar" style="padding:10px 16px;border-bottom:1px solid var(--brd,#e4e6ea);display:flex;align-items:center;gap:10px;background:#f8f9fb;flex-wrap:wrap">' +
        '<button class="btn btn-primary btn-sm" onclick="Counter.openNew()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:13px;height:13px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Ný verk</button>' +
        `<span style="font-size:12px;color:var(--ink3,#8891a0)">${q ? all.length + ' af ' + allActive.length : allActive.length} virk verk · ${byStatus.ready.length} tilbúin</span>` +
        '<div style="position:relative;flex:1;min-width:180px">' +
          '<span style="position:absolute;left:11px;top:50%;transform:translateY(-50%);font-size:13px;color:#525b6b;pointer-events:none">🔍</span>' +
          `<input id="counter-search" type="text" autocomplete="off" placeholder="Leita að viðskiptavin sem sækir…" value="${esc(Counter.search || '')}" oninput="Counter.setSearch(this.value)" style="width:100%;padding:8px 30px 8px 32px;border:1px solid var(--brd,#cbd5e1);border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box;background:#fff">` +
          (q ? '<button onclick="Counter.setSearch(\'\')" title="Hreinsa" style="position:absolute;right:7px;top:50%;transform:translateY(-50%);border:none;background:#e2e8f0;color:#475569;width:20px;height:20px;border-radius:50%;cursor:pointer;font-size:12px;line-height:1">✕</button>' : '') +
        '</div>' +
        // 2026-07-20: powerful lookup — when the query matches no active verk,
        // search our company DB (nafn/kt) and fall back to RSK kt-lookup, so the
        // customer can be found even if they have no verk on the board yet.
        (q && all.length === 0 ? '<div id="counter-lookup" style="flex-basis:100%;font-size:12.5px;color:#64748b;padding:2px 2px 0">🔎 Leita…</div>' : '') +
      '</div>' +
      // Legacy IDs kept alive (hidden) so editjobbutton.js, searchbox.js work
      '<div style="display:none"><div id="job-list"></div><div id="sidebar-ready"></div></div>' +
      // <section>, ekki <div>: vistaðar Stílstjóra-reglur (262) telja div:nth-of-type niður að dálkunum.
      (tomir.length ? '<section class="tbm-linur" aria-label="Tómir dálkar">' + tomir.map(k => TilbuinMidar.lina(k)).join('') + '</section>' : '') +
      (fullir.length
        ? '<div class="cw-bord cw-bord--' + fullir.length + '" style="display:grid;grid-template-columns:' + bordCols + ';gap:8px;padding:8px;height:calc(100vh - ' + (tomir.length ? 164 : 110) + 'px);overflow:hidden;box-sizing:border-box;min-width:0">' +
            fullir.map(k => statusColHtml(k, byStatus[k], q, allActive)).join('') +
          '</div>'
        : '') +
      // Detail modal: holds #counter-main + #print-aside so legacy renderDetail/renderPrintAside still work
      '<div id="counter-detail-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:8000;align-items:center;justify-content:center;padding:24px">' +
        '<div style="background:#fff;border-radius:16px;max-width:1100px;width:100%;max-height:90vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 28px 80px rgba(0,0,0,.35)">' +
          '<div style="padding:12px 16px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:flex-end">' +
            '<button onclick="Counter.closeJobModal()" style="border:none;background:#f3f4f6;border-radius:10px;padding:6px 14px;font-size:13px;cursor:pointer">✕ Loka</button>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 320px;gap:0;flex:1;overflow:hidden">' +
            '<div id="counter-main" style="overflow-y:auto;padding:24px"></div>' +
            '<aside id="print-aside" style="overflow-y:auto;padding:20px;border-left:1px solid #f1f5f9;background:#fafbfc"></aside>' +
          '</div>' +
        '</div>' +
      '</div>';
    container.innerHTML = html;

    if (q && all.length === 0 && Counter.runLookup) Counter.runLookup(q);

    const ab = document.getElementById('alert-badge');
    if (ab && DB.getOverdue && DB.getDue) ab.textContent = DB.getOverdue().length + DB.getDue().length;

    // 2026-05-10 (L2 fix): If a job was selected, re-render detail AND
    // re-show the modal �?" innerHTML replace destroyed the previous one.
    // Without this, clicking actions inside the detail modal that trigger
    // App.refreshAll() (e.g. updateUnitStatus) silently closed the modal.
    if (Counter.sel) {
      const job = DB.getJob(Counter.sel);
      if (job && Counter.renderDetail) Counter.renderDetail(job);
      if (job && Counter.renderPrintAside) Counter.renderPrintAside(job);
      if (job && Counter.openJobModal) Counter.openJobModal();
    }
    // Opin ⋯ valmynd á afhendingarmiða (389) flyst á nýja takkann eftir endurteikningu.
    if (window.TilbuinMidar && TilbuinMidar.afterRender) TilbuinMidar.afterRender();
  }

  // 2026-09-22 (Agnar: „This is awesome. Can you integrate that into our site"
  // → „perhaps make the other two windows in the same theme"): allir þrír
  // dálkarnir teiknast sem miðar úr patch 389. Sé 389 ekki hlaðið (eða bregðist
  // það) teiknast gömlu kortin hér óbreytt, dálkur fyrir dálk.
  const COL_OLD = {
    received:   ['Móttekin',  '#64748b', '#f8fafc'],
    inprogress: ['Í vinnslu', '#d97706', '#fef3c7'],
    ready:      ['Tilbúin',   '#059669', '#ecfdf5'],
  };
  function statusKindOf(j) {
    const s = j && j.status === 'in_progress' ? 'inprogress' : (j && j.status);
    return COL_OLD[s] ? s : 'received';     // sama skipting og byStatus í counterRender
  }
  // Hvaða dálkar eiga verk og hverjir eru tómir (sama röð og á borðinu). `lina` = 389 kann að teikna línuna;
  // án hennar standa allir þrír dálkarnir eins og áður.
  function dalkaskipting(jobs, lina) {
    const rod = ['received', 'inprogress', 'ready'];
    const a = {};
    (jobs || []).forEach(j => { a[statusKindOf(j)] = true; });
    return { fullir: rod.filter(k => a[k] || !lina), tomir: rod.filter(k => !a[k] && lina) };
  }
  function statusColHtml(kind, list, q, allActive) {
    if (window.TilbuinMidar && typeof TilbuinMidar.column === 'function') {
      try {
        return TilbuinMidar.column(list, {
          kind, live, digitsOnly, custKey, baseNum,
          expanded: Counter.expandedCos || {},
          total: allActive.filter(j => statusKindOf(j) === kind).length,
          searching: !!q
        });
      } catch (e) { console.warn('[78] miðar (389) brugðust — gömlu kortin teiknuð', kind, e); }
    list = list.filter(j => !j._thj);   // gömlu kortin eiga aðeins við verkbeiðnir
    }
    const o = COL_OLD[kind];
    return colHtml(o[0], list.length + ' verk', o[1], o[2],
      renderJobs(kind, list, kind === 'ready'),
      // 2026-08-18 (ósk Agnars): prentvænn listi af tilbúnu verkunum
      // með símanúmerum — til að hringja út „tækin þín eru tilbúin".
      kind === 'ready' ? '<button type="button" onclick="Counter.printReady()" title="Prenta lista yfir tilbúin verk (með símanúmerum)" style="flex:none;padding:5px 10px;border:1px solid #a7f3d0;background:#fff;color:#047857;border-radius:8px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">🖨 Prenta</button>' : '');
  }

  // 2026-08-18 (ósk Agnars): prentvænn A4-listi af Tilbúin-dálknum með síma-
  // númerum — til að hringja út og haka við. Röð: stafrófsröð (sama og dálkurinn).
  // Counter er legacy-hnöttur sem er ekki endilega til við hleðslu þessa patch
  // (sbr. vörðinn neðar) — því fest með biðleið en ekki beinni úthlutun.
  function printReadyList() {
    const jobs = (window.Counter && Counter._readyJobs) || [];
    if (!jobs.length) { alert('Engin tilbúin verk á listanum.'); return; }
    const shelves = (window.AppSettings && AppSettings.path && AppSettings.path('job_shelves')) || {};
    const today = new Date();
    const dstr = String(today.getDate()).padStart(2, '0') + '/' + String(today.getMonth() + 1).padStart(2, '0') + '/' + today.getFullYear();
    const rows = jobs.map(j => {
      const phone = digitsOnly(j.phone);
      return '<tr>' +
        '<td class="mono">' + esc(dnum(j.num)) + '</td>' +
        '<td><b>' + esc(j.customer || '') + '</b></td>' +
        '<td class="mono">' + (phone ? esc(phone) : '—') + '</td>' +
        '<td class="mid">' + (j.units ? j.units.length : 0) + '</td>' +
        '<td class="mono">' + (jobDate(j) || '') + '</td>' +
        '<td class="mid mono">' + esc(shelves[String(j.id)] || '—') + '</td>' +
        '<td class="chk">☐</td><td class="chk">☐</td>' +
      '</tr>';
    }).join('');
    const w = window.open('', '_blank', 'width=900,height=1100');
    if (!w) { alert('Sprettigluggavörn stöðvaði prentgluggann — leyfðu sprettiglugga fyrir síðuna.'); return; }
    w.document.write('<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>Tilbúin verk ' + dstr + '</title><style>' +
      'body{font-family:system-ui,Segoe UI,Arial,sans-serif;font-size:12px;color:#111;margin:14mm}' +
      'h1{font-size:17px;margin:0 0 2px}' +
      '.sub{color:#555;font-size:11px;margin-bottom:12px}' +
      'table{width:100%;border-collapse:collapse}' +
      'th{font-size:9.5px;text-transform:uppercase;letter-spacing:.05em;text-align:left;color:#333;border-bottom:2px solid #111;padding:4px 6px}' +
      'td{padding:5px 6px;border-bottom:1px solid #ccc;vertical-align:middle}' +
      '.mono{font-family:Consolas,Menlo,monospace;font-size:11px;white-space:nowrap}' +
      '.mid{text-align:center}.chk{text-align:center;font-size:14px;width:34px}' +
      'tr{page-break-inside:avoid}' +
      '@media print{body{margin:8mm}}' +
      '</style></head><body onload="setTimeout(function(){window.print()},300)">' +
      '<h1>Tilbúin verk — sótt/hringt</h1>' +
      '<div class="sub">' + jobs.length + ' verk · prentað ' + dstr + ' · Slökkvitæki ehf</div>' +
      '<table><thead><tr><th>Nr</th><th>Viðskiptavinur</th><th>☎ Sími</th><th>Tæki</th><th>Dags</th><th>Hilla</th><th>Hringt</th><th>Sótt</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></body></html>');
    w.document.close();
  }
  (function attachPrintReady() {
    if (window.Counter) { Counter.printReady = printReadyList; return; }
    setTimeout(attachPrintReady, 500);
  })();

  function colHtml(title, sub, titleCol, bgGrad, body, extra) {
    return '<div class="cw-col" style="display:flex;flex-direction:column;background:#fff;border-radius:14px;border:1px solid #e5e7eb;overflow:hidden;min-height:0;min-width:0">' +
      `<div class="cw-col-head" style="padding:8px 12px;border-bottom:1px solid #f1f5f9;background:linear-gradient(180deg,${bgGrad} 0%,#fff 100%);flex-shrink:0;display:flex;align-items:center;justify-content:space-between;gap:8px">` +
        '<div style="min-width:0">' +
          `<div class="cw-col-title" style="font-size:11px;font-weight:700;color:${titleCol};text-transform:uppercase;letter-spacing:.06em">${esc(title)}</div>` +
          `<div class="cw-col-sub" style="font-size:12px;color:#525b6b;margin-top:1px">${esc(sub)}</div>` +
        '</div>' +
        (extra || '') +
      '</div>' +
      `<div class="cw-col-scroll" style="overflow-y:auto;padding:6px;flex:1;min-height:0">${body}</div>` +
    '</div>';
  }

  function renderJobs(statusKey, jobs, isReady) {
    if (!jobs.length) return '<div style="padding:20px;color:#525b6b;font-size:12px;text-align:center">Engin verk</div>';
    const byCust = {};
    jobs.forEach(j => { const k = custKey(j); (byCust[k] = byCust[k] || []).push(j); });
    const rendered = {};
    let html = '';
    jobs.forEach(j => {
      const k = custKey(j);
      if (rendered[k]) return;
      const list = byCust[k];
      if (list.length === 1) {
        html += isReady ? readyCard(j) : jobCard(j);
      } else {
        const totalUnits = list.reduce((s, jj) => s + (jj.units ? jj.units.length : 0), 0);
        html += customerGroup(statusKey, { name: j.customer, key: k, jobs: list, totalUnits }, isReady);
      }
      rendered[k] = true;
    });
    return html;
  }

  // 2026-08-17 (Agnar: „add the type color indicator part border on everything
  // in Afgreiðsla"): tegundar-litakantur vinstra megin á öll verk-kort — sami
  // litur og Sala/Vörur/Verkstæðis-flísarnar (SlokkTypeColor úr vorur.js).
  // Kanturinn er inset box-shadow (ekki border) svo hover-handler kortanna
  // (sem yfirskrifa borderColor/background) slökkvi ekki á honum. Fyrsti
  // fundni liturinn ræður kantinum; blandað verk fær auka-depla í meta-línuna.
  function jobTypeColors(jobs) {
    const cols = [];
    if (typeof window.SlokkTypeColor !== 'function') return cols;
    (Array.isArray(jobs) ? jobs : [jobs]).forEach(j => {
      live(j && j.units).forEach(u => {
        const c = window.SlokkTypeColor({ nafn: [u.type, u.size, u.service].filter(Boolean).join(' ') });
        if (c && cols.indexOf(c) === -1) cols.push(c);
      });
    });
    return cols;
  }
  function typeFrame(cols) { return cols.length ? 'box-shadow:inset 4px 0 0 ' + cols[0] + ';' : ''; }
  function typeDots(cols) {
    if (cols.length < 2) return '';
    return ' <span style="display:inline-flex;gap:3px;margin-left:2px;vertical-align:middle">' +
      cols.map(c => '<span style="width:6px;height:6px;border-radius:50%;background:' + c + ';display:inline-block"></span>').join('') + '</span>';
  }

  function jobCard(j) {
    const dot = (window.U && U.dc) ? U.dc(j.status) : '';
    const badge = (window.U && U.badge) ? U.badge(j.status) : '';
    const tcols = jobTypeColors(j);
    return '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="Counter.select(' + j.id + ')" style="' + typeFrame(tcols) + 'display:flex;gap:10px;padding:10px;border-radius:10px;cursor:pointer;margin-bottom:6px;background:#fff;border:1px solid #f1f5f9;transition:all .12s" onmouseover="this.style.background=\'#f8fafc\';this.style.borderColor=\'#e2e8f0\'" onmouseout="this.style.background=\'#fff\';this.style.borderColor=\'#f1f5f9\'">' +
      `<div class="jli-dot ${dot}" style="flex-shrink:0;margin-top:4px"></div>` +
      '<div style="min-width:0;flex:1">' +
        `<div style="font-family:var(--mono,monospace);font-size:11px;color:#525b6b;font-weight:600">${dnum(j.num)}</div>` +
        `<div style="font-size:13px;font-weight:600;color:#0f172a;margin:1px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.customer)}</div>` +
        `<div style="font-size:11px;color:#64748b">${j.units ? j.units.length : 0} slökkvitæki${digitsOnly(j.phone) ? ' · ☎ ' + esc(digitsOnly(j.phone)) : ''}${jobDate(j) ? ' · ' + jobDate(j) : ''} ${badge}${typeDots(tcols)}</div>` +
      '</div>' +
    '</div>';
  }

  function readyCard(j) {
    // 2026-07-14: compacted to a 2-line info block + centred controls so every
    // ready card is roughly the same (short) height as a collapsed group card,
    // and a small 🗑 Eyða (soft-delete via patch 234) sits before the actions.
    const tcols = jobTypeColors(j);
    return '<div class="cw-rcard" style="' + typeFrame(tcols) + 'display:flex;align-items:center;gap:7px;padding:7px 10px;border-radius:10px;margin-bottom:5px;background:#ecfdf5;border:1px solid #a7f3d0">' +
      '<div class="cw-rcard-info" role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="Counter.select(' + j.id + ')" style="min-width:0;flex:1;cursor:pointer;line-height:1.25">' +
        '<div style="display:flex;align-items:baseline;gap:6px;min-width:0">' +
          `<span style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:#047857;font-weight:700;flex:none">${dnum(j.num)}</span>` +
          `<span class="cw-rcard-name" style="font-size:13px;font-weight:600;color:#11141c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.customer)}</span>` +
        '</div>' +
        `<div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12px;color:#047857;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${live(j.units).length} slökkvitæki${digitsOnly(j.phone) ? ' · ☎ ' + esc(digitsOnly(j.phone)) : ''}${jobDate(j) ? ' · ' + jobDate(j) : ''}${typeDots(tcols)}</div>` +
      '</div>' +
      `<button type="button" class="_cw-del" onclick="event.stopPropagation();window.Workshop&&Workshop.deleteVerkGroup&&Workshop.deleteVerkGroup([${j.id}])" title="Eyða verki (fer í Eydd verk)" style="flex:none;align-self:center;border:0;background:transparent;color:#b91c1c;font-size:13px;line-height:1;padding:2px 4px;cursor:pointer;opacity:.55">🗑</button>` +
      `<button type="button" class="_sbw-inline" onclick="event.stopPropagation();window.Counter&&Counter.sendBackToWorkshop&&Counter.sendBackToWorkshop(${j.id})" title="Senda aftur til verkstæðis" style="flex-shrink:0;align-self:center;padding:4px 8px;background:#fffbeb;border:1px solid #fde68a;color:#b45309;border-radius:8px;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap">← Verkstæði</button>` +
      `<button class="btn btn-sm btn-success" onclick="event.stopPropagation();Counter.markCollected(${j.id})" style="flex-shrink:0;align-self:center;height:32px;padding:0 12px;border-radius:9px;border:1px solid #156e3a;background:linear-gradient(150deg,#2bbf6c,#0f6e3a);color:#fff;font-weight:700;font-size:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.25);cursor:pointer">Sótt ✓</button>` +
    '</div>';
  }

  function customerGroup(statusKey, co, isReady) {
    const key = statusKey + ':' + (co.key || co.name);
    const expanded = Counter.expandedCos[key] === true;
    const caret = expanded ? '▼' : '▶';
    let inner = '';
    if (expanded) {
      inner = '<div style="padding:4px 4px 8px 18px">' + co.jobs.map(j => {
        const badge = (window.U && U.badge) ? U.badge(j.status) : '';
        const dot = (window.U && U.dc) ? U.dc(j.status) : '';
        const jtc = jobTypeColors(j);
        if (isReady) {
          return '<div class="cw-rcard" style="' + typeFrame(jtc) + 'display:flex;gap:8px;padding:7px 8px;border-radius:8px;margin-bottom:3px;background:#f0fdf4;border:1px solid #bbf7d0">' +
            '<div class="cw-rcard-info" role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="event.stopPropagation();Counter.select(' + j.id + ')" style="min-width:0;flex:1;cursor:pointer">' +
              `<div style="font-family:var(--mono,monospace);font-size:12px;color:#059669;font-weight:600">${dnum(j.num)}</div>` +
              `<div style="font-size:12px;color:#0f172a;margin:1px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${live(j.units).length} slökkvitæki${typeDots(jtc)}</div>` +
            '</div>' +
            `<button type="button" class="_sbw-inline" onclick="event.stopPropagation();window.Counter&&Counter.sendBackToWorkshop&&Counter.sendBackToWorkshop(${j.id})" title="Senda aftur til verkstæðis" style="flex-shrink:0;align-self:center;margin-right:5px;padding:3px 8px;background:#fff;border:1px solid #fbbf24;color:#92400e;border-radius:99px;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap">← Verkstæði</button>` +
            `<button class="btn btn-sm btn-success" onclick="event.stopPropagation();Counter.markCollected(${j.id})" style="flex-shrink:0;align-self:center">Sótt ✓</button>` +
          '</div>';
        }
        return '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="event.stopPropagation();Counter.select(' + j.id + ')" style="' + typeFrame(jtc) + 'display:flex;gap:8px;padding:7px 8px;border-radius:8px;cursor:pointer;margin-bottom:3px;background:#f8fafc;border:1px solid #f1f5f9" onmouseover="this.style.background=\'#eef2f7\'" onmouseout="this.style.background=\'#f8fafc\'">' +
          `<div class="jli-dot ${dot}" style="flex-shrink:0;margin-top:3px"></div>` +
          '<div style="min-width:0;flex:1">' +
            `<div style="font-family:var(--mono,monospace);font-size:12px;color:#525b6b">${dnum(j.num)}</div>` +
            `<div style="font-size:12px;color:#0f172a;margin:1px 0">${j.units ? j.units.length : 0} slökkvitæki ${badge}${typeDots(jtc)}</div>` +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    }
    const safeKey = key.replace(/'/g, "\\'");
    const bg = isReady ? '#f0fdf4' : '#fff';
    const border = isReady ? '#bbf7d0' : '#e5e7eb';
    const nameCol = isReady ? '#065f46' : '#111';
    // 2026-06-23: collapsed Tilbúin groups get a "Sótt ✓" button too (matches
    // the single readyCard). Reuses Counter.markCollected, which opens the
    // pickup-checkout for the whole sale (all -V units), so one click on a
    // multi-tæki single-sale group collects them all. stopPropagation so the
    // button doesn't also toggle the expander.
    const groupCollect = isReady
      ? `<button class="btn btn-sm btn-success" onclick="event.stopPropagation();Counter.markCollected(${co.jobs[0].id})" style="flex-shrink:0;align-self:center" title="Sækja — opnar afgreiðslu">Sótt ✓</button>`
      : '';
    const gtc = jobTypeColors(co.jobs);
    return `<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="Counter.toggleCo('${safeKey}')" style="${typeFrame(gtc)}margin-bottom:6px;background:${bg};border:1px solid ${border};border-radius:10px;cursor:pointer">` +
      '<div style="padding:10px 12px;display:flex;align-items:center;gap:8px">' +
        `<span style="color:#64748b;font-size:13px;width:14px">${caret}</span>` +
        '<div style="min-width:0;flex:1">' +
          `<div style="font-size:13px;font-weight:600;color:${nameCol};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(co.name)}</div>` +
          `<div style="font-size:11px;color:#64748b">${co.jobs.length} verk · ${co.totalUnits} tæki${co.jobs[0] && digitsOnly(co.jobs[0].phone) ? ' · ☎ ' + esc(digitsOnly(co.jobs[0].phone)) : ''}${groupDate(co.jobs) ? ' · ' + groupDate(co.jobs) : ''}${typeDots(gtc)}</div>` +
        '</div>' +
        groupCollect +
      '</div>' +
      inner +
    '</div>';
  }

  // ----- Workshop (Verkstæði) -----

  // 2026-06-18: "Eydd tæki" — soft-deleted units (verklidur.status='eytt')
  // collapsed into a bottom bar so the office can review/restore later.
  function archiveBar() {
    const jobs = (window.DB && DB.getWorkshopJobs ? DB.getWorkshopJobs() : []);
    const all  = (window.DB && DB.cache && DB.cache.jobs) ? DB.cache.jobs : jobs;
    const items = [];
    all.forEach(j => (j.units || []).forEach(u => {
      if (u && u.status === 'eytt') items.push({ job: j, unit: u });
    }));
    const open = Workshop._archiveOpen === true;
    let list;
    if (!items.length) {
      list = '<div style="padding:14px 16px;color:#525b6b;font-size:12px;text-align:center">Engin eydd tæki.</div>';
    } else {
      // 15.10.2026 (Agnar): „hvenær stofnað, hvenær eytt — nýjast eytt efst". verklidur.eytt_at er til frá 15.10.2026;
      // eldri eyðingar bera enga dagsetningu og raðast aftast (eftir stofndegi tækisins).
      const ts = v => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.getTime() : 0; };
      const dags = v => { const d = v ? new Date(v) : null; if (!d || isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear(); };
      const klukk = v => { const d = v ? new Date(v) : null; if (!d || isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return dags(d) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); };
      items.sort((a, b) => (ts(b.unit.eytt_at) - ts(a.unit.eytt_at)) || (ts(b.unit.created_at || b.job.created_at) - ts(a.unit.created_at || a.job.created_at)) || ((+b.unit.id || 0) - (+a.unit.id || 0)));
      list = items.map(({ job, unit }) => {
        const t = [unit.type, unit.size].filter(Boolean).join(' · ');
        const cust = job.customer || job.num || '';
        const stofnad = dags(unit.created_at || job.created_at || job.dropoff), eytt = klukk(unit.eytt_at);
        return '<div style="display:flex;align-items:center;gap:10px;padding:9px 14px;border-top:1px solid #f1f5f9">' +
            '<span style="font-size:13px;color:#475569;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' +
              '<span style="font-weight:600;color:#0f172a">' + esc(t || 'Tæki') + '</span>' +
              '<span style="color:#525b6b"> — ' + esc(cust) + '</span>' +
              (unit.serial ? '<span style="color:#94a3b8;font-family:var(--mono,monospace);font-size:11px"> · ' + esc(unit.serial) + '</span>' : '') +
            '</span>' +
            '<span style="font-size:11px;color:#64748b;font-family:var(--mono,monospace);white-space:nowrap">' +
              (stofnad ? 'stofnað ' + stofnad : '') + (eytt ? ' · <b style="color:#b91c1c;font-weight:600">eytt ' + eytt + '</b>' : ' · eytt —') +
            '</span>' +
            '<button onclick="Workshop.restoreUnit(' + job.id + ',' + jsv(unit.id) + ')" ' +
              'style="border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:5px 11px;font-size:12px;cursor:pointer;white-space:nowrap;color:#0f172a">↩ Endurheimta</button>' +
          '</div>';
      }).join('');
    }
    // left:var(--sidebar-w) so the fixed bar starts at the content edge, not
    // under the 220/60px sidebar (which was hiding each row's device-info text).
    return '<div class="cw-archive" style="position:fixed;left:var(--sidebar-w,220px);right:0;bottom:0;z-index:60;background:#fff;border-top:1px solid #e5e7eb;box-shadow:0 -6px 20px rgba(0,0,0,.08)">' +
        '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="Workshop.toggleArchive()" style="padding:11px 16px;cursor:pointer;display:flex;align-items:center;gap:9px;user-select:none">' +
          '<span>🗑️</span>' +
          '<span style="font-weight:700;flex:1;font-size:13px;color:#0f172a">Eydd tæki (' + items.length + ')</span>' +
          '<span style="font-size:12px;color:#64748b">' + (open ? 'Loka ▾' : 'Sjá ▴') + '</span>' +
        '</div>' +
        (open ? '<div style="max-height:48vh;overflow-y:auto;border-top:1px solid #f1f5f9">' + list + '</div>' : '') +
      '</div>';
  }

  // serialize a unit id for inline onclick (numeric → bare, else quoted string)
  function jsv(v) {
    return (typeof v === 'number') ? v : "'" + String(v).replace(/'/g, "\\'") + "'";
  }

  function workshopRender() {
    const container = document.getElementById('view-workshop');
    if (!container) return;
    const jobs = window.DB && DB.getWorkshopJobs ? DB.getWorkshopJobs() : [];
    // 30.12.2026 (Agnar: „það sem ég tók inn úr fyrirtæki … á bara að vera hægra megin, ekki fara á báða staðina"): sala sem á
    // tæki úr tækjaskrá (122 „Sækja inn") er hægra megin, öll hin vinstra megin. Hvert verk á EINUM stað.
    const urFyrirtaeki = new Set();
    ((window.DB && DB.cache && DB.cache.jobs) || jobs).forEach(j => { if ((j.units || []).some(u => u && u.uttaeki_id)) urFyrirtaeki.add(baseNum(j.num) || j.id); });
    const erFyrirtaeki = j => urFyrirtaeki.has(baseNum(j.num) || j.id);
    const contractJobs = jobs.filter(erFyrirtaeki), vinstri = jobs.filter(j => !erFyrirtaeki(j));
    const nLifandi = l => l.filter(j => live(j.units).length).length, nVinstri = nLifandi(vinstri), nHaegri = nLifandi(contractJobs);

    // 2026-07-24 (ósk Agnars: „84 tæki" var ekki rétt): teldu EINS og borðið
    // birtir — grúppa per kúnna, telja AÐEINS lifandi tæki (live, ekki „eytt")
    // og sleppa kúnnum þar sem öll tæki eru eydd (tot===0, dettur af borðinu).
    let _hdrVerk = 0, _hdrTaeki = 0;
    (() => {
      const byC = {};
      jobs.forEach(j => { const k = custKey(j); (byC[k] = byC[k] || []).push(j); });
      Object.keys(byC).forEach(k => {
        const list = byC[k];
        const t = list.reduce((s, jj) => s + live(jj.units).length, 0);
        if (t === 0) return;          // kúnni með öll tæki eydd → ekki á borðinu
        _hdrVerk += list.filter(jj => live(jj.units).length).length;   // 05.11.2026: verk þar sem eina tækið var eytt (R-001262-V1) telst ekki
        _hdrTaeki += t;
      });
    })();

    // 2026-06-20: single-column VERK card + permanent Samningshafar panel
    // docked on the right (mockup verkstaedi-reorg.html + user screenshot).
    const html =
      '<div class="bw-page-hdr">' +
        '<div class="bw-page-titles">' +
          '<h1 class="bw-page-h1">Verkröð</h1>' +
          `<div class="bw-page-sub"><b>${_hdrVerk}</b> verk í vinnslu · <b>${_hdrTaeki}</b> tæki</div>` +
        '</div>' +
        '<div class="bw-hdr-actions">' +
          // 08.12.2026 (Agnar: „setja flettara svo ég geti séð sækja inn úr fyrirtæki"):
          // „Sækja inn úr fyrirtæki" (122) var AÐEINS í hausnum á Samningshafar-dálknum,
          // sem í síma stendur neðst — undir öllum verk-kortunum. Settum beinan takka í
          // síðuhausinn (opnar SamningshafarReceive-gluggann) svo hann sést og næst í efst.
          '<button class="bw-scan" onclick="window.SamningshafarReceive&&SamningshafarReceive.open()" title="Sækja tæki inn úr fyrirtæki á verkstæði"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/></svg> Sækja inn</button>' +
          '<button class="bw-scan" onclick="Field.openScan()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M4 6V4h2"/><path d="M4 18v2h2"/><path d="M20 6V4h-2"/><path d="M20 18v2h-2"/><line x1="4" y1="12" x2="20" y2="12"/></svg> Skanna tæki</button>' +
        '</div>' +
      '</div>' +
      '<div style="display:none"><div id="workshop-queue"></div></div>' +
      // 08.12.2026 (Agnar: „þarf líka að geta séð hvað er inni hjá fyrirtækjum" + skjámynd sem hringaði
      // Samningshafar-dálkinn): í síma-/öpp-ham (data-viewmode=mobile) staflast .bw-sh-col NEÐST, undir
      // öllum verk-kortunum, svo Samningshafar / Komið úr þjónustu / Sækja inn sést ekki. Flettari sýnir
      // einn dálk í einu; í skjá-ham (dálkar hlið við hlið) er hann falinn.
      '<div class="bw-shtabs" role="tablist">' +
        '<button type="button" class="bw-shtab" role="tab" data-shtab-btn="verk" onclick="Workshop.setShTab(\'verk\')">Verk</button>' +
        '<button type="button" class="bw-shtab" role="tab" data-shtab-btn="sh" onclick="Workshop.setShTab(\'sh\')">Samningshafar</button>' +
      '</div>' +
      // 24.12.2026 (autt pláss): ekkert verk → VERK er mjó lína (bw-flow--tomt) og Samningshafar fær alla breiddina.
      '<div class="bw-flow' + (nVinstri ? '' : ' bw-flow--tomt') + '">' +
        '<div class="bw-card">' +
          `<div class="bw-chd"><b>VERK</b><span class="bw-cnum">${nVinstri} verk</span></div>` +
          (nVinstri ? wRenderJobs('all', vinstri) : '') +
        '</div>' +
        '<div class="bw-sh-col">' +
          '<div class="bw-shd">' +
            '<div class="bw-shd-t" style="text-transform:uppercase">Samningshafar</div>' +
            `<span class="bw-shd-n">${nHaegri + urThjonustu().length} verk</span>` +
          '</div>' +
          `<div class="bw-sh-body">${nHaegri ? wRenderJobs('contract', contractJobs) : ''}</div>` +
        '</div>' +
      '</div>' +
      '<div id="workshop-detail-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:8000;align-items:center;justify-content:center;padding:24px">' +
        '<div style="background:#fff;border-radius:16px;max-width:780px;width:100%;max-height:90vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 28px 80px rgba(0,0,0,.35)">' +
          '<div style="padding:12px 16px;border-bottom:1px solid #f1f5f9;display:flex;justify-content:flex-end">' +
            '<button onclick="Workshop.closeDetail()" style="border:none;background:#f3f4f6;border-radius:10px;padding:6px 14px;font-size:13px;cursor:pointer">✕ Loka</button>' +
          '</div>' +
          '<div id="workshop-detail" style="overflow-y:auto;flex:1"></div>' +
        '</div>' +
      '</div>' +
      archiveBar();
    container.innerHTML = html;
    // flettari: sýna virka dálkinn í síma-ham (CSS felur hinn eftir data-shtab)
    try {
      const _tab = (Workshop.lesaShTab ? Workshop.lesaShTab() : Workshop.shTab) === 'sh' ? 'sh' : 'verk';
      container.dataset.shtab = _tab;
      container.querySelectorAll('.bw-shtab').forEach(b => b.classList.toggle('on', b.getAttribute('data-shtab-btn') === _tab));
    } catch (_) {}

    if (Workshop.sel) {
      const job = DB.getJob(Workshop.sel);
      if (job && Workshop.renderDetail) Workshop.renderDetail(job);
      // 2026-05-10 (L2 fix): innerHTML replace just rebuilt the modal element
      // so its `display:flex` state from openDetail() is gone. Re-show it
      // when there's a selected job �?" keeps the detail modal stable across
      // unit-toggle re-renders (clicking �o" on a unit no longer closes/jumps
      // the modal).
      if (Workshop.openDetail) Workshop.openDetail();
    }
  }

  function colHtmlW(title, sub, titleCol, body) {
    return '<div class="cw-col" style="display:flex;flex-direction:column;background:#fff;border-radius:14px;border:1px solid #e5e7eb;overflow:hidden;min-height:0;min-width:0">' +
      '<div class="cw-col-head" style="padding:12px 14px;border-bottom:1px solid #f1f5f9;background:linear-gradient(180deg,#f8fafc 0%,#fff 100%);flex-shrink:0">' +
        `<div class="cw-col-title" style="font-size:12px;font-weight:700;color:${titleCol};text-transform:uppercase;letter-spacing:.06em">${esc(title)}</div>` +
        `<div class="cw-col-sub" style="font-size:11px;color:#525b6b;margin-top:2px">${esc(sub)}</div>` +
      '</div>' +
      `<div class="cw-col-scroll" style="overflow-y:auto;padding:8px;flex:1;min-height:0">${body}</div>` +
    '</div>';
  }

  function wRenderJobs(statusKey, jobs) {
    if (!jobs.length) return '<div style="padding:20px;color:#525b6b;font-size:12px;text-align:center">Engin verk í vinnslu</div>';
    const byCust = {};
    jobs.forEach(j => { const k = custKey(j); (byCust[k] = byCust[k] || []).push(j); });
    const rendered = {};
    let html = '';
    // 2026-05-21: unified layout — every customer (1 verk or many) renders
    // as wCustomerGroup so the tile-strip + Tilbúið buttons look identical
    // for everyone. The old wJobCard branch for single-verk customers is
    // retired; users said the mixed layouts looked messy.
    jobs.forEach(j => {
      const k = custKey(j);
      if (rendered[k]) return;
      const list = byCust[k];
      const tot  = list.reduce((s, jj) => s + live(jj.units).length, 0);
      const done = list.reduce((s, jj) => s + live(jj.units).filter(u => u.status === 'done').length, 0);
      rendered[k] = true;
      if (tot === 0) return;   // every tæki deleted → drop the customer from the workshop
      html += wCustomerGroup(statusKey, { name: j.customer, key: k, jobs: list, totalUnits: tot, doneUnits: done });
    });
    return `<div style="display:flex;flex-direction:column;gap:5px">${html}</div>`;
  }

  function wJobCard(j) {
    const done = j.units ? j.units.filter(u => u.status === 'done').length : 0;
    const total = j.units ? j.units.length : 0;
    const pct = total ? Math.round(done / total * 100) : 0;
    const badge = (window.U && U.badge) ? U.badge(j.status) : '';
    const fd = (window.U && U.fd) ? U.fd(j.pickup) : (j.pickup || '');
    // Also show service desc + customer note on top-level job cards.
    const rawNotes = String(j.notes || '');
    const noteLines = rawNotes.split('\n').map(l => l.trim()).filter(Boolean);
    const svcDesc = noteLines[0] || '';
    const extraNote = noteLines.slice(1).map(l => l.replace(/^—\s*/, '').trim()).filter(Boolean).join(' · ');
    const svcHtml = svcDesc
      ? `<div style="display:inline-block;font-size:11px;font-weight:600;color:#1e3a8a;background:#eff6ff;border:1px solid #bfdbfe;padding:2px 8px;border-radius:99px;margin-top:4px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(svcDesc)}">🛠️ ${esc(svcDesc)}</div>`
      : '';
    const noteHtml = extraNote
      ? `<div style="font-size:11px;color:#1e3a8a;background:#dbeafe;border-left:3px solid #2563eb;padding:3px 6px;border-radius:4px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(extraNote)}">📝 ${esc(extraNote)}</div>`
      : '';
    return '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" onclick="Workshop.select(' + j.id + ')" style="padding:7px 8px;border-radius:9px;cursor:pointer;background:#fff;border:1px solid #f1f5f9;transition:all .12s" onmouseover="this.style.background=\'#f8fafc\';this.style.borderColor=\'#e2e8f0\'" onmouseout="this.style.background=\'#fff\';this.style.borderColor=\'#f1f5f9\'">' +
      '<div style="display:flex;justify-content:space-between;align-items:start;gap:6px">' +
        '<div style="min-width:0;flex:1">' +
          `<div style="display:flex;gap:6px;align-items:baseline">` +
            `<div style="font-family:var(--mono,monospace);font-size:12px;color:#525b6b;font-weight:600">${dnum(j.num)}</div>` +
            `<div style="font-size:12.5px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(j.customer)}</div>` +
          `</div>` +
          `<div style="font-size:12px;color:#64748b;margin-top:1px">${done}/${total} lokið · ${(window.U && U.fd) ? U.fd(j.dropoff) : (j.dropoff || '')}</div>` +
          (svcHtml || noteHtml ? '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:3px">' + svcHtml + noteHtml + '</div>' : '') +
        '</div>' + badge +
      '</div>' +
      renderUnitChips(j) +
      renderProgressAndReady(j, pct) +
    '</div>';
  }

  // ── Inline unit chip strip (mirrors Counter qcard-chips) ─────────────────
  // Click chip = toggle that unit's status. stopPropagation so we don't open
  // the detail modal underneath. Chips kept very tight so 8-10 fit on one row
  // in a narrow column.
  function renderUnitChips(j) {
    const us = live(j.units);
    if (!us.length) return '';
    const chips = us.map(u => {
      const isDone = u.status === 'done';
      const isBroken = u.status === 'broken';
      const tail = (String(u.serial || '').match(/[^-]+$/) || [u.serial || '?'])[0];
      const tp = (u.type || '') + (u.size ? ' ' + u.size : '');
      const extraStyle = isBroken
        ? ';background:#fef2f2;border-color:#fecaca;color:#991b1b'
        : '';
      const tick = isDone
        ? '<svg style="width:9px;height:9px;stroke:currentColor;fill:none;flex-shrink:0" viewBox="0 0 24 24" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>'
        : isBroken ? '<span style="font-size:9px">🚫</span>' : '';
      return `<div class="chip${isDone ? ' done' : ''}" style="cursor:pointer;padding:1px 6px;font-size:10px;gap:3px${extraStyle}" `
        + `onclick="event.stopPropagation();Workshop.toggleUnit(${j.id},${u.id})" `
        + `title="${esc((u.serial || '') + ' — ' + tp)}">`
        + tick
        + `<span class="chip-ser" style="font-size:10px">${esc(tail)}</span>`
        + '</div>';
    }).join('');
    return `<div class="qcard-chips" style="margin-top:4px;gap:3px">${chips}</div>`;
  }

  // ── Progress bar + Tilbúið button in one row to save vertical space ─────
  // Hidden once the job is already 'ready' (it's about to leave the workshop
  // column anyway). Always allowed even when not all units are done — Agnar
  // can decide; Workshop.markReady cascades units to done in db.js.
  function renderProgressAndReady(j, pct) {
    const bar = `<div style="flex:1;height:4px;background:#f1f5f9;border-radius:2px;overflow:hidden"><div style="height:100%;width:${pct}%;background:${pct === 100 ? '#10b981' : '#f59e0b'};transition:width .2s"></div></div>`;
    if (j.status === 'ready') {
      return `<div style="margin-top:6px">${bar}</div>`;
    }
    const btn = `<button onclick="event.stopPropagation();Workshop.markReady(${j.id})" type="button" `
      + 'style="padding:3px 9px;background:#16a34a;color:#fff;border:none;border-radius:99px;'
      + 'font:inherit;font-size:10.5px;font-weight:700;cursor:pointer;'
      + 'display:inline-flex;align-items:center;gap:3px;flex-shrink:0;line-height:1.4">'
      + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" style="width:9px;height:9px"><polyline points="20 6 9 17 4 12"/></svg>'
      + 'Tilbúið</button>';
    return `<div style="display:flex;gap:8px;align-items:center;margin-top:6px">${bar}${btn}</div>`;
  }

  // ── Customer group (Verkstæði) — 2026-06-20 reorg ───────────────────────
  // One card per customer (mockup verkstaedi-reorg.html). No click-to-expand
  // dropdown any more — every tæki shows as a tile (click upper part → Tæki
  // modal), and a "📤 Senda í afgreiðslu" button on the right marks the whole
  // customer's verk ready.
  // 2026-07-23 (Agnar): pull the STAFF note out of the group's verk. The POS
  // staff-note box (#pos-notes-staff) is stored on verkbeidnir.notes as the
  // line(s) AFTER the first (the first line is the service desc). Collect them
  // across the customer's verk, deduped, and show as a banner on the card so
  // the workshop sees what the counter wrote. Empty → no banner.
  // 2026-07-23 (Agnar): sjálfvirkar verð-nótur eru EKKI starfsmanna-athugasemdir
  // og eiga ekki heima á borðinu — t.d. „🚚 Byrjunargjald: 1.240 kr (innifalið)"
  // sem pos.js skeytir sjálfkrafa á CO₂-verkbeiðnina. Síum þær frá; ósviknar
  // starfsmanna-nótur standa eftir.
  const AUTO_NOTE_RX = /byrjunargjald/i;
  function groupStaffNote(co) {
    const out = [];
    (co.jobs || []).forEach(j => {
      String(j.notes || '').split('\n').map(l => l.trim()).filter(Boolean).slice(1).forEach(l => {
        const t = l.replace(/^—\s*/, '').trim();
        if (t && !AUTO_NOTE_RX.test(t) && out.indexOf(t) === -1) out.push(t);
      });
    });
    return out.join(' · ');
  }

  function wCustomerGroup(statusKey, co) {
    // 2026-09-22 (Agnar: „verkstæði … in a similar style"): miðaútlitið úr
    // patch 390 — sömu aðgerðir og hér að neðan. Án 390 teiknast gamla spjaldið.
    if (window.VerkMidar && typeof VerkMidar.group === 'function') {
      try {
        return VerkMidar.group(statusKey, co, { live, digitsOnly, baseNum, groupStaffNote, parseSvcName });
      } catch (e) { console.warn('[78] verkstæðismiðar (390) brugðust — gamla spjaldið teiknað', e); }
    }
    const pct = co.totalUnits ? Math.round(co.doneUnits / co.totalUnits * 100) : 0;
    const ready = pct === 100;
    const jobIds = co.jobs.map(j => j.id).join(',');
    const staffNote = groupStaffNote(co);
    const noteBanner = staffNote
      ? '<div class="bw-cnote" style="margin:6px 0 0;padding:8px 11px;background:#fffbeb;border:1px solid #fde68a;border-left:4px solid #f59e0b;border-radius:8px;font-size:12.5px;color:#78350f;line-height:1.45;white-space:pre-wrap;word-break:break-word">📝 <span style="font-weight:600">Athugasemd:</span> ' + esc(staffNote) + '</div>'
      : '';
    return '<div class="bw-row">' +
        '<div class="bw-row-top">' +
          '<div class="bw-cinfo">' +
            '<div class="bw-cname-row">' +
              `<div class="bw-cname">${esc(co.name)}</div>` +
              `<button class="bw-edit-verk" title="Breyta verki (nafn / sími)" onclick="event.stopPropagation();Workshop.editVerk('${jobIds}')">✏️</button>` +
              `<button class="bw-edit-verk" title="Bæta við tæki" onclick="event.stopPropagation();Workshop.addUnit(${co.jobs[0] ? co.jobs[0].id : 0})">➕</button>` +
              `<button class="bw-edit-verk" title="Opna Drög (breyta / eyða reikningi)" onclick="event.stopPropagation();Workshop.openDrog('${co.jobs[0] ? co.jobs[0].num : ''}')">📝</button>` +
            '</div>' +
            `<div class="bw-cmeta">${co.jobs.length} verk · ${co.doneUnits}/${co.totalUnits} lokið${co.jobs[0] && digitsOnly(co.jobs[0].phone) ? ' · ☎ ' + esc(digitsOnly(co.jobs[0].phone)) : ''}</div>` +
          '</div>' +
          renderUnitTiles(co.jobs) +
        '</div>' +
        noteBanner +
        '<div class="bw-prow">' +
          `<div class="bw-prog${ready ? ' full' : ''}"><div style="width:${pct}%"></div></div>` +
          `<button class="bw-send${ready ? ' ready' : ''}" onclick="event.stopPropagation();Workshop.sendGroupToAfgreidsla([${jobIds}])">📤 Senda í afgreiðslu</button>` +
        '</div>' +
      '</div>';
  }

  // ── Per-tæki tile strip ─────────────────────────────────────────────────
  // Flattens every unit across the customer's verk into a grid of tiles.
  // Each tile:
  //   • upper body (type + serial + "🔧 N hlutir" if spare parts added) is
  //     CLICKABLE → opens the Tæki modal (✓ Tilbúið · 🚫 Ónýtt · 🔧 Laga · 🗑)
  //   • bottom = one-tap quick toggle ☐/✓ Tilbúið (Workshop.toggleUnit)
  //   • ✕ top-right soft-deletes the tæki (→ Eydd tæki)
  function renderUnitTiles(jobs) {
    if (!jobs || !jobs.length) return '';
    const items = [];
    jobs.forEach(j => {
      live(j.units).forEach(u => items.push({ jobId: j.id, unit: u }));
    });
    if (!items.length) return '';
    const tiles = items.map(({ jobId, unit }) => {
      const isDone = unit.status === 'done';
      const isBroken = unit.status === 'broken';
      const cls = isDone ? 'yes' : (isBroken ? 'broken' : 'no');
      const txt = isDone ? '✓ Tilbúið' : (isBroken ? '🚫 Ónýtt' : '☐ Tilbúið');
      // 2026-08-17 (Agnar: „show what type and size each verk contains"):
      // móttöku-tæki (TMP-…) bera oft hvorki type né size — flísin sýndi bara
      // „—" þótt þjónustulínan segði t.d. „Duft 2 kg. ABC hleðsla". Leiðum
      // tegund+stærð úr unit.service með parseSvcName þegar tækið sjálft er
      // ómerkt; „× 20" og svigar síast burt („CO₂ 100 gr. × 20 (samtals)" → CO₂).
      let typeSrc = String(unit.type || '').replace(/^—$/, '').trim();
      let sizeSrc = unit.size ? String(unit.size) : '';
      if (!typeSrc && unit.service) {
        const ps = parseSvcName(String(unit.service).replace(/[×x]\s*\d+/gi, '').replace(/\([^)]*\)/g, ''));
        if (ps.type) typeSrc = ps.type;
        if (!sizeSrc && ps.size) sizeSrc = ps.size;
      }
      const typeRaw = (typeSrc || '—').split(/\s+/).slice(0, 2).join(' ');
      const sizeRaw = sizeSrc;
      const label   = typeRaw + (sizeRaw ? ' ' + sizeRaw : '');
      // Tegundar-litakantur vinstra megin — sami litur og vöru-/sölu-spjöldin
      // (window.SlokkTypeColor, deilt úr vorur.js — Duft blátt · CO₂ rautt ·
      // Léttvatn himinblátt · Froða/ABF blágrænt).
      const tileColor = (typeof window.SlokkTypeColor === 'function')
        ? window.SlokkTypeColor({ nafn: typeSrc + ' ' + sizeSrc + ' ' + String(unit.service || '') })
        : null;
      const tileFrame = tileColor ? ' style="border-left:3px solid ' + tileColor + ';box-sizing:border-box"' : '';
      const serialShort = String(unit.serial || '').replace(/^.*-/, '').slice(0, 8);
      const parts = Array.isArray(unit.parts) ? unit.parts : [];
      const partCount = parts.reduce((s, p) => s + (+p.qty || 1), 0);
      const partInd = partCount
        ? `<div class="bw-tile-parts">🔧 ${partCount} ${partCount === 1 ? 'hlutur' : 'hlutir'}</div>`
        : '<div class="bw-tile-parts"></div>';
      // broken tile's quick button reopens the modal (deliberate un-break);
      // done/not-done quick-toggle directly.
      const chkClick = isBroken
        ? `Workshop.openUnitModal(${jobId},${unit.id})`
        : `Workshop.toggleUnit(${jobId},${unit.id})`;
      return '<div class="bw-tile"' + tileFrame + ' title="' + esc((unit.serial || '') + ' — ' + label + (unit.service ? ' · ' + unit.service : '')) + '">' +
          `<button class="bw-tile-x" onclick="event.stopPropagation();Workshop.deleteUnit(${jobId},${unit.id})" title="Eyða tæki (fer í Eydd tæki)">✕</button>` +
          `<div class="bw-tile-body" onclick="event.stopPropagation();Workshop.openUnitModal(${jobId},${unit.id})">` +
            `<div class="bw-tile-ty">${esc(label)}</div>` +
            (serialShort ? `<div class="bw-tile-ser">${esc(serialShort)}</div>` : '') +
            partInd +
          '</div>' +
          `<button class="bw-chk ${cls}" onclick="event.stopPropagation();${chkClick}">${txt}</button>` +
        '</div>';
    }).join('');
    return '<div class="bw-tiles">' + tiles + '</div>';
  }

  // Inject CSS override: app.css forces #view-counter.active and #view-workshop.active
  // to display:flex with default row direction. That squishes our 3-col / 2-col grid
  // (which is one of several sibling children) into a single column on the left.
  // Force flex-direction:column so our children stack toolbar�?'grid�?'modal vertically.
  // Also: at �?�900px (mobile), columns get too narrow to read, so stack them too.
  // Spec-aligned theme overrides for the Afgreiðsla (Counter) board — matches
  // THEME-SPEC.md surface cards, mono numbers, status chips. Verkstæði (Workshop)
  // is already styled by the .bw-* block further down which mirrors the spec.
  if (!document.getElementById('_cw_theme_overrides')) {
    const t = document.createElement('style');
    t.id = '_cw_theme_overrides';
    t.textContent =
      // Column container — spec surface card
      '#view-counter .cw-col, #view-workshop .cw-col{' +
      '  background:#fff!important;border:1px solid rgba(20,24,34,.08)!important;' +
      '  border-radius:16px!important;box-shadow:0 10px 28px -16px rgba(25,35,60,.16)!important;' +
      '}' +
      '#view-counter .cw-col-head, #view-workshop .cw-col-head{padding:14px 16px!important;border-bottom:1px solid rgba(20,24,34,.06)!important}' +
      '#view-counter .cw-col-title, #view-workshop .cw-col-title{font-size:11px!important;letter-spacing:.12em!important;color:#8a93a5!important}' +
      '#view-counter .cw-col-sub, #view-workshop .cw-col-sub{font-family:"JetBrains Mono",ui-monospace,monospace!important;color:#9098a6!important;font-size:11px!important;margin-top:2px!important}' +
      // Job card — soft surface
      '#view-counter .cw-col [onclick^="Counter.select"]{border:1px solid rgba(20,24,34,.08)!important;background:#fff!important;border-radius:11px!important;padding:11px 12px!important;transition:background .12s ease!important}' +
      '#view-counter .cw-col [onclick^="Counter.select"]:hover{background:#f3f6fc!important}' +
      // Search input — spec input style
      '#counter-search{height:38px!important;padding:0 30px 0 32px!important;border:1px solid rgba(20,24,34,.12)!important;border-radius:11px!important;background:#fff!important;color:#141822!important;font-size:13.5px!important}' +
      '#counter-search:focus{border-color:#2f5fe0!important;box-shadow:0 0 0 3px rgba(47,95,224,.12)!important;outline:none!important}' +
      // Counter sidebar toolbar — clean white surface
      '#counter-sidebar{background:#fff!important;border-bottom:1px solid rgba(20,24,34,.08)!important}' +
      // Numbers in mono
      '#view-counter [style*="font-family:var(--mono"], #view-workshop [style*="font-family:var(--mono"]{font-family:"JetBrains Mono",ui-monospace,monospace!important}' +
      // Modal — spec surface
      '#counter-detail-modal>div, #workshop-detail-modal>div{border-radius:16px!important;box-shadow:0 28px 80px rgba(8,10,14,.4)!important}' +
      // "✕ Loka" buttons
      '#counter-detail-modal button[onclick="Counter.closeJobModal()"], #workshop-detail-modal button[onclick="Workshop.closeDetail()"]{' +
      '  border:1px solid rgba(20,24,34,.14)!important;background:#f1f5f9!important;color:#3a4250!important;' +
      '  border-radius:10px!important;padding:7px 14px!important;font-weight:600!important;font-size:12.5px!important;' +
      '}';
    document.head.appendChild(t);
  }
  if (!document.getElementById('_cw_redesign_css')) {
    const css = document.createElement('style');
    css.id = '_cw_redesign_css';
    css.textContent =
      '#view-counter.active, #view-workshop.active {' +
      '  flex-direction: column !important;' +
      '  align-items: stretch !important;' +
      '  overflow: hidden !important;' +
      '}' +
      // 2026-05-20: Make the per-unit ✓ checkmark inside the workshop detail
      // modal a clearly-labeled "Tilbúið" pill button. The default ws-chk in
      // app.css is just a tiny circle which Agnar found too easy to miss.
      '.ws-chk {' +
      '  width: auto !important;' +
      '  height: 32px !important;' +
      '  min-width: 96px !important;' +
      '  padding: 0 14px !important;' +
      '  border-radius: 99px !important;' +
      '  border: 1.5px solid #16a34a !important;' +
      '  background: #f0fdf4 !important;' +
      '  color: #166534 !important;' +
      '  font-weight: 700 !important;' +
      '  font-size: 12px !important;' +
      '  letter-spacing: .02em !important;' +
      '  gap: 6px !important;' +
      '  transition: transform .08s, background .15s !important;' +
      '}' +
      '.ws-chk:hover { background: #dcfce7 !important; transform: translateY(-1px) !important; }' +
      '.ws-chk:active { transform: translateY(0) !important; }' +
      '.ws-chk::after { content: "Tilbúið" !important; }' +
      '.ws-chk svg { width: 14px !important; height: 14px !important; stroke: #16a34a !important; stroke-width: 3 !important; }' +
      '.ws-chk.done { background: #16a34a !important; border-color: #15803d !important; color: #fff !important; box-shadow: 0 1px 3px rgba(22,163,74,.3) !important; }' +
      '.ws-chk.done::after { content: "✓ Tilbúið" !important; }' +
      '.ws-chk.done svg { display: none !important; }' +
      // 2026-07-07: the app-wide 📱 Sími viewmode (html[data-viewmode="mobile"])
      // sets the mode WITHOUT narrowing the viewport, so the max-width:900px
      // stack below never fired on the phone — the 3 columns stayed side-by-side
      // and each card wrapped one character per line ("R / 0 / 0 / 0 / 4 …").
      // Stack the board whenever Sími is chosen, same as the max-width rule.
      'html[data-viewmode="mobile"] #view-counter > div[style*="grid-template-columns:1fr 1fr 1fr"],' +
      'html[data-viewmode="mobile"] #view-workshop > div[style*="grid-template-columns:2fr 1fr"] {' +
      '  grid-template-columns: 1fr !important;' +
      '  height: auto !important;' +
      '  overflow: auto !important;' +
      '  padding-bottom: 80px !important;' +
      '}' +
      '@media (max-width: 900px) {' +
      '  #view-counter > div[style*="grid-template-columns:1fr 1fr 1fr"],' +
      '  #view-workshop > div[style*="grid-template-columns:2fr 1fr"] {' +
      '    grid-template-columns: 1fr !important;' +
      '    height: auto !important;' +
      '    overflow: auto !important;' +
      '  }' +
      // clearance so the fixed "Eydd tæki" bar doesn't hide the last card
      '  #view-workshop > div[style*="grid-template-columns:2fr 1fr"] { padding-bottom: 70px !important; }' +
      '  #counter-detail-modal > div, #workshop-detail-modal > div {' +
      '    max-width: 96vw !important;' +
      '  }' +
      '  #counter-detail-modal [style*="grid-template-columns:1fr 320px"] {' +
      '    grid-template-columns: 1fr !important;' +
      '  }' +
      '  #counter-detail-modal aside { display: none !important; }' +
      '}' +
      // 2026-06-18: phone view — the Tilbúin cards crammed customer name +
      // 3 action buttons (← Verkstæði · Hilla · Sótt ✓) onto one row, so
      // names truncated to "Kal…" and the Hilla select clipped off-screen.
      // On ≤640px, let the info take a full first row (name wraps, R-nr on one
      // line) and the buttons flow onto a second row sharing the width.
      '@media (max-width: 640px) {' +
      '  .cw-rcard { flex-wrap: wrap !important; gap: 8px 6px !important; align-items: center !important; }' +
      '  .cw-rcard-info { flex: 1 1 100% !important; }' +
      '  .cw-rcard-name { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; }' +
      '  .cw-rcard > button { flex: 1 1 auto !important; min-height: 40px !important; font-size: 13px !important; }' +
      '  .cw-rcard > select[data-shelf-dd] { min-height: 40px !important; }' +
      // Verkstæði customer-group header: let the name use the full first row and
      // the per-tæki tile strip wrap onto its own full-width row below it (the
      // fixed 140px name + squeezed tiles looked cramped on a phone).
      '  .cw-wgroup-head { flex-wrap: wrap !important; }' +
      '  .cw-wgroup-name { width: auto !important; flex: 1 1 auto !important; }' +
      '  .cw-wtiles { flex-basis: 100% !important; margin-top: 4px !important; }' +
      '}' +
      // 2026-07-10 (verkefnalisti 39b29080): tablet — in ▦ Tafla viewmode (and
      // mid-width desktop windows) the 3-column board leaves each Tilbúin card
      // ~330-530px, and the tablet browser's font scaling makes the 3 actions
      // (← Verkstæði · Hilla · Sótt ✓) eat the whole row: the info column
      // collapsed to a sliver so "R-000494" wrapped one character per line and
      // the buttons spilled past the card edge. Same treatment as the ≤640px
      // phone rule above: info takes the full first row, buttons flow onto
      // their own row (44px targets). Keyed off html[data-viewmode="table"]
      // (the toggle doesn't narrow the viewport, so a media query alone never
      // fires on the tablet) + a plain width fallback for un-toggled windows.
      'html[data-viewmode="table"] .cw-rcard { flex-wrap: wrap !important; gap: 8px 6px !important; align-items: center !important; }' +
      'html[data-viewmode="table"] .cw-rcard-info { flex: 1 1 100% !important; }' +
      'html[data-viewmode="table"] .cw-rcard-name { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; }' +
      'html[data-viewmode="table"] .cw-rcard > button { flex: 1 1 auto !important; min-height: 44px !important; font-size: 13px !important; margin-right: 0 !important; }' +
      'html[data-viewmode="table"] .cw-rcard > select[data-shelf-dd] { flex: 1 1 auto !important; min-height: 44px !important; }' +
      '@media (min-width: 641px) and (max-width: 1400px) {' +
      '  .cw-rcard { flex-wrap: wrap !important; gap: 8px 6px !important; align-items: center !important; }' +
      '  .cw-rcard-info { flex: 1 1 100% !important; }' +
      '  .cw-rcard-name { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; }' +
      '  .cw-rcard > button { flex: 1 1 auto !important; min-height: 40px !important; font-size: 13px !important; margin-right: 0 !important; }' +
      '  .cw-rcard > select[data-shelf-dd] { flex: 1 1 auto !important; min-height: 40px !important; }' +
      '}';
    document.head.appendChild(css);
  }

  // ── 2026-06-20 Verkstæði reorg styles (from mockups/verkstaedi-reorg.html) ──
  if (!document.getElementById('_bw_css')) {
    const bw = document.createElement('style');
    bw.id = '_bw_css';
    bw.textContent =
      // customer row card
      '.bw-row{border:1px solid rgba(20,24,34,.10);border-left:3px solid #2f5fe0;border-radius:12px;padding:11px 13px;margin-bottom:9px;background:linear-gradient(180deg,#fff,#eef1f6);box-shadow:0 2px 6px -4px rgba(25,35,60,.12)}' +
      '.bw-row-top{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}' +
      '.bw-cinfo{width:150px;flex:1 1 150px;min-width:0}' +
      '.bw-cname{font-size:14px;font-weight:600;color:#11141c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;min-width:0}' +
      '.bw-cmeta{font-size:11.5px;color:#9098a6;margin-top:2px}' +
      '.bw-tiles{flex:2 1 60%;min-width:0;display:flex;flex-wrap:wrap;gap:7px}' +
      // device tile
      '.bw-tile{width:92px;flex:none;border:1px solid rgba(20,24,34,.12);border-radius:9px;overflow:hidden;background:linear-gradient(180deg,#eef1f6,#dde1e9);transition:transform .12s,box-shadow .12s,border-color .12s;position:relative}' +
      '.bw-tile:hover{transform:translateY(-2px);box-shadow:0 8px 18px -8px rgba(20,30,60,.4);border-color:#9bb0e6}' +
      '.bw-tile-x{position:absolute;top:0;right:0;width:28px;height:28px;line-height:1;padding:0;border:none;border-radius:0 0 0 7px;background:rgba(15,23,42,.06);color:#475569;font-size:13px;font-weight:700;cursor:pointer;z-index:2;display:flex;align-items:center;justify-content:center}' +
      '.bw-tile-x:hover{background:rgba(220,38,38,.18);color:#b91c1c}' +
      '.bw-tile-body{padding:7px 14px 4px 6px;text-align:center;cursor:pointer}' +
      '.bw-tile-ty{font-size:10px;font-weight:600;color:#11141c;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.bw-tile-ser{font-family:"JetBrains Mono",var(--mono,monospace);font-size:9.5px;color:#7a8493;margin-top:2px}' +
      '.bw-tile-parts{font-size:9px;color:#16a34a;font-weight:700;margin-top:2px;min-height:11px}' +
      '.bw-chk{display:block;width:100%;border:none;border-top:1px solid #e2e8f0;cursor:pointer;font-weight:700;font-size:10px;padding:4px;line-height:1.1}' +
      '.bw-chk.no{background:#fff;color:#64748b}' +
      '.bw-chk.yes{background:linear-gradient(160deg,#1f9d57,#0a4a26);color:#fff}' +
      '.bw-chk.broken{background:linear-gradient(150deg,#e25555,#a01818);color:#fff}' +
      // progress + send
      '.bw-prow{display:flex;align-items:center;gap:11px;margin-top:10px}' +
      '.bw-prog{flex:1;height:5px;border-radius:3px;background:#e6e9ef;overflow:hidden}' +
      '.bw-prog>div{height:100%;background:linear-gradient(90deg,#e0a020,#c77a16)}' +
      '.bw-prog.full>div{background:linear-gradient(90deg,#7aa0ff,#2f5fe0)}' +
      '.bw-send{flex:none;height:32px;padding:0 13px;border-radius:9px;border:1px solid rgba(255,255,255,.12);cursor:pointer;font-weight:700;font-size:12px;color:#fff;white-space:nowrap;background:linear-gradient(180deg,#161b28,#0b0e15)}' +
      '.bw-send.ready{background:linear-gradient(145deg,#0d0102,#380506 20%,#6c0d10 43%,#971515 53%,#420607 74%,#100102);border-color:#971515;box-shadow:0 0 14px -4px rgba(160,16,16,.55)}' +
      // Tæki modal
      '.bw-ov{position:fixed;inset:0;background:rgba(8,10,14,.55);display:flex;align-items:center;justify-content:center;padding:20px;z-index:9000}' +
      '.bw-modal{width:520px;max-width:100%;max-height:92vh;overflow:auto;background:#fff;border-radius:16px;box-shadow:0 30px 80px -20px #000}' +
      '.bw-mh{background:radial-gradient(90% 80% at 12% 0%,rgba(148,163,184,.16) 0%,rgba(15,23,42,0) 60%),linear-gradient(180deg,#121621 0%,#0b0e15 58%,#080a0f 100%);color:#fff;padding:15px 20px;display:flex;align-items:center;gap:12px;border-bottom:1px solid rgba(255,255,255,.08)}' +
      '.bw-mh .ser{font-family:"JetBrains Mono",var(--mono,monospace);font-size:15px;font-weight:700}' +
      '.bw-mh .ty{font-size:12px;color:rgba(255,255,255,.6);margin-top:2px}' +
      '.bw-mh .x{margin-left:auto;background:rgba(255,255,255,.1);border:none;color:#fff;width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:16px}' +
      '.bw-mb{padding:18px 20px 22px}' +
      '.bw-lab{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8a93a5;margin:0 0 8px}' +
      '.bw-acts{display:grid;grid-template-columns:1fr 1fr;gap:9px}' +
      '.bw-act{display:flex;align-items:center;justify-content:center;gap:7px;height:46px;border-radius:11px;cursor:pointer;font-weight:700;font-size:14px;border:1px solid transparent;text-align:center}' +
      '.bw-act.ok{background:#fff;color:#166534;border-color:#bbf7d0}' +
      '.bw-act.ok.on{background:linear-gradient(160deg,#1f9d57,#0a4a26);color:#fff;border-color:transparent}' +
      '.bw-act.broken{background:#fff;color:#a01818;border:1px solid #fecaca}' +
      '.bw-act.broken.on{background:linear-gradient(150deg,#e25555,#a01818);color:#fff;border-color:transparent}' +
      '.bw-act.laga{background:linear-gradient(145deg,#0d0102,#6c0d10 50%,#971515 60%,#100102);color:#fff;grid-column:1/-1;height:48px;font-size:13.5px}' +
      '.bw-act.edit{background:#fff;color:#1e40af;border:1px solid #bfdbfe;grid-column:1/-1;height:42px;font-size:13px}' +
      '.bw-act.print{background:#fff;color:#6d28d9;border:1px solid #ddd6fe;grid-column:1/-1;height:44px;font-size:13.5px}' +
      '.bw-act.del{background:#fff;color:#64748b;border:1px solid #e2e8f0;grid-column:1/-1;height:40px;font-size:12.5px}' +
      '.bw-ta{width:100%;min-height:56px;margin-top:6px;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#f6f8fb;font:inherit;font-size:13px;resize:vertical;box-sizing:border-box}' +
      // edit-form inputs + Vista/Hætta row (Breyta tæki / Breyta verki)
      '.bw-inp{width:100%;padding:11px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#f6f8fb;font:inherit;font-size:14px;box-sizing:border-box}' +
      '.bw-inp:focus{outline:none;border-color:#2f5fe0;background:#fff}' +
      '.bw-erow{display:flex;gap:10px;margin-top:18px}' +
      '.bw-ebtn{flex:1;height:46px;border-radius:11px;font:inherit;font-weight:700;font-size:14px;cursor:pointer;border:1px solid transparent}' +
      '.bw-ebtn.cancel{background:#fff;color:#64748b;border:1px solid #e2e8f0}' +
      '.bw-ebtn.save{background:linear-gradient(160deg,#2f6fe0,#173a86);color:#fff}' +
      // ✏️ pencil beside a Verk (customer) name
      '.bw-cname-row{display:flex;align-items:center;gap:6px;min-width:0}' +
      '.bw-edit-verk{flex:none;background:none;border:none;cursor:pointer;font-size:13px;line-height:1;padding:2px 3px;opacity:.5;border-radius:6px}' +
      '.bw-edit-verk:hover{opacity:1;background:rgba(47,95,224,.1)}' +
      '.bw-arow{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:13px}' +
      '.bw-arow .rm{background:none;border:none;color:#525b6b;cursor:pointer;font-size:16px}' +
      '.bw-atot{display:flex;justify-content:space-between;font-weight:800;font-size:14px;margin-top:8px;padding-top:8px;border-top:2px solid #0f172a}' +
      /* ── single-column page layout (mockup verkstaedi-reorg.html) ── */
      '.bw-page-hdr{display:flex;align-items:center;gap:14px;padding:8px 22px 12px;position:relative;flex-shrink:0}' +
      '.bw-page-titles{min-width:0}' +
      '.bw-page-h1{font-size:26px;font-weight:700;margin:0;line-height:1.1;color:#11141c}' +
      '.bw-page-sub{font-family:"JetBrains Mono",var(--mono,monospace);font-size:13px;color:#6b7280;margin-top:3px}' +
      '.bw-page-sub b{color:#2f5fe0}' +
      '.bw-hdr-actions{margin-left:auto;display:flex;align-items:center;gap:10px}' +
      '.bw-scan{display:flex;align-items:center;gap:7px;height:40px;padding:0 16px;border-radius:11px;border:1px solid #cbd5e1;background:#fff;color:#11141c;cursor:pointer;font:600 13px/1 inherit;white-space:nowrap}' +
      '.bw-scan:hover{background:#f1f5f9}' +
      /* Samningshafar-flettari (workshopRender) — aðeins í síma-/öpp-ham þar sem dálkarnir stafla */
      '.bw-shtabs{display:none;gap:6px;padding:6px 14px 2px}' +
      '.bw-shtab{flex:1;height:44px;border-radius:10px;border:1px solid rgba(20,24,34,.16);background:#fff;color:#2b313c;font:600 13.5px/1 inherit;cursor:pointer}' +
      '.bw-shtab.on{background:#8f1414;border-color:#5c0b0b;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.18)}' +
      'html[data-viewmode="mobile"] #view-workshop .bw-shtabs{display:flex}' +
      'html[data-viewmode="mobile"] #view-workshop[data-shtab="verk"] .bw-sh-col{display:none}' +
      'html[data-viewmode="mobile"] #view-workshop[data-shtab="sh"] .bw-card{display:none}' +
      // 314 setur .bw-sh-col{width:auto!important} í síma-ham → dálkurinn hrynur í ~2px þegar hann er einn eftir
      // (.bw-flow er column + align-items:flex-start). Þvingum fulla breidd á virka dálkinn (hærri sértækni en 314).
      'html[data-viewmode="mobile"] #view-workshop[data-shtab="sh"] .bw-sh-col{width:100%!important;align-self:stretch!important}' +
      'html[data-viewmode="mobile"] #view-workshop[data-shtab="verk"] .bw-card{width:100%!important;align-self:stretch!important}' +
      // Ekkert verk: línan ein og sér skildi eftir auðan skjá — Samningshafar sjást þá beint undir henni.
      'html[data-viewmode="mobile"] #view-workshop[data-shtab="verk"] .bw-flow--tomt>.bw-sh-col{display:flex}' +
      /* VERK card + Samningshafar panel side by side (panel docked right) */
      '.bw-flow{flex:1;overflow-y:auto;padding:2px 22px 76px;min-height:0;display:flex;align-items:flex-start;gap:14px}' +
      '.bw-card{flex:2 1 0;min-width:0;background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:16px;box-shadow:0 10px 28px -16px rgba(25,35,60,.18);padding:16px 18px 18px}' +
      /* Samningshafar = 1/3 (VERK = 2/3) — flex:1 vs .bw-card flex:2; same card chrome as VERK */
      '.bw-sh-col{flex:1 1 0;min-width:0;flex-shrink:1;align-self:flex-start;position:sticky;top:0;display:flex;flex-direction:column;max-height:calc(100vh - 168px);background:#fff;border:1px solid rgba(20,24,34,.08);border-radius:16px;overflow:hidden;box-shadow:0 10px 28px -16px rgba(25,35,60,.18)}' +
      /* header matches .bw-chd — flex row, no separator, same font/padding */
      '.bw-shd{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:16px 18px 12px;flex-shrink:0}' +
      '.bw-shd-t{font-size:14px;font-weight:700;letter-spacing:.12em;color:#3a4250}' +
      '.bw-shd-n{margin-left:auto;font-family:"JetBrains Mono",var(--mono,monospace);font-size:12px;color:#9098a6}' +
      '.bw-sh-body{padding:0 18px 18px;overflow-y:auto;flex:1;min-height:0}' +
      '.bw-sh-body .bw-row:last-child{margin-bottom:0}' +
      '.bw-sh-body .empty,.bw-sh-body>div[style*="text-align:center"]{padding:18px 8px}' +
      '.bw-chd{display:flex;align-items:center;gap:10px;margin-bottom:12px}' +
      '.bw-chd b{font-size:14px;font-weight:700;letter-spacing:.12em;color:#3a4250}' +
      '.bw-cnum{margin-left:auto;font-family:"JetBrains Mono",var(--mono,monospace);font-size:12px;color:#9098a6}' +
      '@media (max-width:900px){.bw-flow{flex-direction:column;align-items:stretch}.bw-card{flex:none}' +
        // align-self:flex-start (grunnreglan) + container-type (390) gaf 2 px breiðan dálk á spjaldtölvu — Samningshafar sáust ekki.
        '.bw-sh-col{width:auto;align-self:stretch;position:static;max-height:none}}' +
      '@media (max-width:640px){.bw-cinfo{flex:1 1 100%}.bw-tiles{flex:1 1 100%}' +
        '.bw-page-hdr{flex-wrap:wrap;padding:8px 14px}.bw-hdr-actions{width:100%}.bw-scan{flex:1}.bw-flow{padding:2px 12px 76px}}';
    document.head.appendChild(bw);
  }

  // Persist a tæki's spare-parts list to verklidur.parts (draft — billed at Sókn).
  async function persistParts(unitId, parts) {
    try { if (window.DB && DB.online && DB.sb) { const r = await DB.sb.from('verklidur').update({ parts }).eq('id', unitId); if (r.error) throw r.error; } }
    catch (e) { console.warn('[persistParts]', e); alert('Varahlutirnir vistuðust ekki: ' + ((e && e.message) || e) + '\nEndurhladdu síðuna og reyndu aftur.'); }
  }

  // Build the Tæki modal body for a (job, unit).
  function unitModalHtml(job, u) {
    const parts = Array.isArray(u.parts) ? u.parts : [];
    const tot = parts.reduce((s, p) => s + partTotal(p), 0);
    const svc = [u.type, u.size, u.service].filter(Boolean).join(' · ') || '—';
    const isDone = u.status === 'done', isBroken = u.status === 'broken';
    let partsHtml;
    if (parts.length) {
      partsHtml = parts.map((p, i) =>
        '<div class="bw-arow"><span>🔧 ' + esc(p.nafn) + ((+p.qty || 1) > 1 ? ' ×' + (+p.qty) : '') + '</span>' +
          '<span><b style="font-variant-numeric:tabular-nums">' + esc(fmtKr(partTotal(p))) + '</b> ' +
          '<button class="rm" title="Eyða" onclick="Workshop.removePartFromUnit(' + job.id + ',' + u.id + ',' + i + ')">×</button></span></div>'
      ).join('') +
      '<div class="bw-atot"><span>Varahlutir samtals m. vsk</span><span style="font-variant-numeric:tabular-nums">' + esc(fmtKr(tot)) + '</span></div>';
    } else {
      partsHtml = '<div style="color:#9098a6;font-size:12px;padding:6px 0">Engir varahlutir skráðir enn — smelltu „🔧 Laga".</div>';
    }
    return '<div class="bw-modal">' +
        '<div class="bw-mh"><div><div class="ser">' + esc(u.serial || '—') + '</div>' +
          '<div class="ty">' + esc([u.type, u.size].filter(Boolean).join(' · ') || 'Tæki') + '</div></div>' +
          '<button class="x" onclick="Workshop.closeUnitModal()">✕</button></div>' +
        '<div class="bw-mb">' +
          '<p class="bw-lab">Þjónusta</p>' +
          '<div style="font-size:14px;font-weight:600;color:#11141c;margin-bottom:14px">' + esc(svc) + '</div>' +
          '<p class="bw-lab">Staða tækis</p>' +
          '<div class="bw-acts">' +
            '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" class="bw-act ok' + (isDone ? ' on' : '') + '" onclick="Workshop.setUnitStatusToggle(' + job.id + ',' + u.id + ',\'done\')">✓ Tilbúið</div>' +
            '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" class="bw-act broken' + (isBroken ? ' on' : '') + '" onclick="Workshop.setUnitStatusToggle(' + job.id + ',' + u.id + ',\'broken\')">🚫 Ónýtt</div>' +
            '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" class="bw-act laga" onclick="Workshop.addPartToUnit(' + job.id + ',' + u.id + ')">🔧 Laga — bæta við varahlut / þjónustu</div>' +
            '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" class="bw-act edit" onclick="Workshop.editUnit(' + job.id + ',' + u.id + ')">✏️ Breyta tæki (tegund / stærð / raðnr.)</div>' +
            '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" class="bw-act print" onclick="Workshop.printUnit(' + job.id + ',' + u.id + ')">🖨 Prenta miða</div>' +
            '<div role="button" tabindex="0" onkeydown="_cwKbAct(event)" class="bw-act del" onclick="Workshop.deleteUnitFromModal(' + job.id + ',' + u.id + ')">🗑 Eyða tæki</div>' +
          '</div>' +
          '<div style="margin-top:14px">' +
            '<p class="bw-lab">Varahlutir / þjónusta á þetta tæki</p>' +
            '<div id="bw-parts">' + partsHtml + '</div>' +
          '</div>' +
          '<p class="bw-lab" style="margin-top:16px">Athugasemd</p>' +
          '<textarea class="bw-ta" id="bw-note" placeholder="t.d. skipti um ventil, þrýstiprófað…">' + esc(u.notes || '') + '</textarea>' +
        '</div>' +
      '</div>';
  }

  // Edit form for a tæki (verklidur type/size/serial). Swapped into the same
  // modal overlay by Workshop.editUnit; Vista writes the three columns.
  function unitEditHtml(job, u) {
    return '<div class="bw-modal">' +
        '<div class="bw-mh"><div><div class="ser">✏️ Breyta tæki</div>' +
          '<div class="ty">' + esc(u.serial || 'Tæki') + '</div></div>' +
          '<button class="x" onclick="Workshop.closeUnitModal()">✕</button></div>' +
        '<div class="bw-mb">' +
          '<p class="bw-lab">Þjónusta / tæki</p>' +
          '<select class="bw-inp" id="bw-e-svc">' +
            '<option value="">— óbreytt (' + esc([u.type, u.size, u.service].filter(Boolean).join(' ') || '—') + ') —</option>' +
            svcOptionsHtml('') +
          '</select>' +
          '<p class="bw-lab" style="margin-top:12px">Raðnúmer</p>' +
          '<input class="bw-inp" id="bw-e-serial" value="' + esc(u.serial || '') + '" placeholder="raðnúmer">' +
          '<div class="bw-erow">' +
            '<button class="bw-ebtn cancel" onclick="Workshop.editUnitCancel()">Hætta við</button>' +
            '<button class="bw-ebtn save" onclick="Workshop.saveUnitEdit(' + job.id + ',' + u.id + ')">💾 Vista</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function install() {
    if (!window.Counter || !window.Workshop || typeof Counter.render !== 'function' || typeof Workshop.render !== 'function') {
      setTimeout(install, 300);
      return;
    }
    if (window.__counterWorkshopRedesignInstalled) return;
    window.__counterWorkshopRedesignInstalled = true;

    Counter.expandedCos = Counter.expandedCos || {};
    Counter.search = Counter.search || '';
    // 2026-08-17 (Agnar: „If I try to open a bundle client with many tæki I
    // jump upp the list and have to go back down"): innerHTML-endurteiknunin
    // núllstillti scroll-stöðu dálkanna svo listinn stökk efst við að opna hóp,
    // refresh o.fl. Geymum scrollTop hvers dálks (eftir röð) yfir hverja render.
    // 08.12.2026 (Agnar: „láta skjáinn haldast þó ég ýti á tilbúið — núna hoppar
    // alltaf beint upp skjáinn"): Verkröð (view-workshop) skrunar á .bw-flow, EKKI
    // .cw-col-scroll (sem er aðeins í Afgreiðslu). workshopRender byggir allt
    // #view-workshop upp á nýtt (innerHTML) svo .bw-flow verður nýr hnútur og
    // scrollTop núllast við hvert Tilbúið-tapp (Workshop.toggleUnit → render).
    // Bætum .bw-flow við selectorinn svo skrunið haldist í báðum borðum.
    function preserveColScroll(viewId, renderFn) {
      return function () {
        const sel = '#' + viewId + ' .cw-col .cw-col-scroll, #' + viewId + ' .bw-flow';
        // 24.12.2026: lykillinn er dálkurinn sjálfur (data-dalkur, 389), ekki röðin — tómir dálkar detta nú út
        // úr röðinni og staða Tilbúinna hefði annars lent á öðrum dálki um leið og verk kom í Móttekin.
        const lykill = (el, i) => { const d = el.closest('[data-dalkur]'); return d ? d.getAttribute('data-dalkur') : '#' + i; };
        const pos = {};
        document.querySelectorAll(sel).forEach((el, i) => { pos[lykill(el, i)] = el.scrollTop || 0; });
        const r = renderFn.apply(this, arguments);
        document.querySelectorAll(sel).forEach((el, i) => { const t = pos[lykill(el, i)]; if (t) el.scrollTop = t; });
        return r;
      };
    }
    Counter.render = preserveColScroll('view-counter', counterRender);
    Counter.toggleCo = function(key) { Counter.expandedCos[key] = !Counter.expandedCos[key]; Counter.render(); };
    // 2026-06-20: Afgreiðsla customer search. Re-render then restore focus +
    // caret so typing isn't interrupted by the innerHTML rebuild.
    Counter.setSearch = function(val) {
      Counter.search = val;
      Counter.render();
      const inp = document.getElementById('counter-search');
      if (inp) { inp.focus(); const n = inp.value.length; try { inp.setSelectionRange(n, n); } catch (_) {} }
    };
    // 2026-07-20: „öflug leit" — finna viðskiptavin þótt hann eigi ekkert verk á
    // borðinu. Leitar fyrst INNAN KERFIS (fyrirtæki+viðskiptavinir+base, nafn/kt)
    // eins og sölusíðan, annars RSK-uppfletting (/api/kt-lookup). Niðurstaðan
    // býður „➕ Ný verk" með nafni/kt forfylltu.
    Counter._companies = null;
    Counter.loadCompanies = async function() {
      if (Counter._companies) return Counter._companies;
      const SB = (window.DB && DB.sb) || (window.supabase && window.SUPABASE_URL && window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY));
      if (!SB) { Counter._companies = []; return []; }
      try {
        // 2026-09-10 — `.range(0, 2999)` þýðir EKKI 3000 raðir. PostgREST sker í
        // db-max-rows (1000) og skilar HTTP 200 án nokkurrar vísbendingar. Mælt
        // beint á lifandi grunni sama dag: Range 0-2999 á `fyrirtaeki` skilaði
        // nákvæmlega 1000 raðir af 1.311 óeyddum (1.460 alls); næsta síða skilaði
        // afganginn. Þessi uppfletting er sú sem „➕ Ný verk" notar til að forfylla
        // nafn og kennitölu — 311 fyrirtæki og 142 customers_base-raðir voru því
        // ófinnanlegar þótt þær séu til. Kúnninn „finnst ekki" og maður stofnar
        // afrit. Síðuskiptum því alltaf; fetchAll kostar ekkert aukakall þegar
        // taflan rúmast í einni síðu.
        // `.order('id')` er nauðsyn, ekki snyrtimennska: án einkvæmrar röðunar má
        // PostgREST sleppa röð eða skila henni tvisvar milli síðna. Röðin skiptir
        // engu hér — niðurstaðan fer í Map sem lyklar á nafn.
        const sida = (tafla, dalkar, sia) => (a, b) => {
          let q = SB.from(tafla).select(dalkar);
          if (sia) q = sia(q);
          return q.order('id').range(a, b);
        };
        const allar = async (tafla, dalkar, sia) => {
          const mk = sida(tafla, dalkar, sia);
          if (window.DB && DB.fetchAll) return { data: await DB.fetchAll(mk) };
          return await mk(0, 999);
        };
        const [fy, vk, cb] = await Promise.all([
          allar('fyrirtaeki', 'nafn,kennitala,simi,heimilisfang', q => q.is('deleted_at', null)),
          allar('vidskiptavinir', 'nafn,kennitala,simi,heimilisfang'),
          allar('customers_base', 'nafn,kennitala')
        ]);
        const seen = new Map();
        const push = c => {
          if (!c || !c.nafn) return;
          const k = String(c.nafn).trim().toLowerCase();
          const ex = seen.get(k);
          if (!ex || (!ex.kennitala && c.kennitala) || (!ex.simi && c.simi)) {
            seen.set(k, { nafn: c.nafn, kennitala: c.kennitala || (ex && ex.kennitala) || '', simi: c.simi || (ex && ex.simi) || '', heimilisfang: c.heimilisfang || (ex && ex.heimilisfang) || '' });
          }
        };
        (fy.data || []).forEach(push); (vk.data || []).forEach(push); (cb.data || []).forEach(push);
        Counter._companies = Array.from(seen.values());
      } catch (_) { Counter._companies = []; }
      return Counter._companies;
    };
    /* Raðnúmera-uppfletting (12.10.2026). Kóðinn á miðanum lifir í `verklidur`,
     * og 1.097 af 1.123 hanga á verki sem er SÓTT eða EYTT — þau eru ekki í
     * `DB.getActiveJobs()` og sáust því hvergi í appinu, þótt röðin væri til.
     * Hér er spurt beint í grunninn með verkbeiðnina í eftirdragi. */
    Counter.ERU_RADNR = q => {
      const s = String(q || '').trim();
      if (/^tmp-/i.test(s)) return true;
      // Ekkert bil, bæði bókstafur og tala, a.m.k. 5 stafir — sleppur hjá kennitölu
      // (eintómar tölur) og nöfnum (engar tölur).
      return s.length >= 5 && !/\s/.test(s) && /[A-Za-zÁÉÍÓÚÝÐÞÆÖáéíóúýðþæö]/.test(s) && /\d/.test(s);
    };
    Counter.VERK_STADA = {
      received: 'Móttekið', in_progress: 'Í vinnslu', inprogress: 'Í vinnslu',
      ready: 'Tilbúið til afhendingar', collected: 'Sótt', eytt: 'Eytt'
    };
    Counter.leitaRadnumer = async function(q) {
      const SB = (window.DB && DB.sb) || null;
      if (!SB) return null;
      const hreint = String(q || '').trim().replace(/[%,]/g, '');
      if (!hreint) return null;
      try {
        const r = await SB.from('verklidur')
          .select('id,serial,type,size,service,status,created_at,uttaeki_id,job_id,verkbeidnir(id,num,customer,phone,status,dropoff,pickup,notes)')
          .ilike('serial', '%' + hreint + '%')
          .order('id', { ascending: false })
          .limit(8);
        // Tómt svar er ekki staðreynd: villa skilar null (óvíst), ekki [] (ekkert til).
        if (r.error) return null;
        return r.data || [];
      } catch (_) { return null; }
    };
    Counter.radnrKort = function(radir) {
      const e = s => esc(String(s == null ? '' : s));
      const dd = v => { const s = String(v || ''); const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; };
      return radir.map(x => {
        const j = x.verkbeidnir || {};
        const virkt = !!(window.DB && DB.getJob && DB.getJob(j.id));
        const heiti = [x.type, x.size].filter(Boolean).join(' ');
        const dags = [dd(j.dropoff) && 'innlagt ' + dd(j.dropoff), dd(j.pickup) && 'sækja ' + dd(j.pickup)].filter(Boolean).join(' · ');
        const stada = Counter.VERK_STADA[String(j.status || '')] || j.status || '';
        return '<div style="margin-top:5px;padding:8px 10px;border:1px solid #d7dbe3;border-radius:9px;background:#fff;font-size:12.5px">' +
          '<div><b style="color:#0f172a">🏷 ' + e(x.serial) + '</b>' + (heiti ? ' <span style="color:#525b6b">· ' + e(heiti) + '</span>' : '') + '</div>' +
          '<div style="color:#475569;margin-top:2px">' + (j.num ? '<b>' + e(j.num) + '</b> · ' : '') + e(j.customer || '') +
            (j.phone ? ' · ☎ ' + e(j.phone) : '') + '</div>' +
          '<div style="color:#525b6b;margin-top:2px">' + e([dags, stada].filter(Boolean).join(' · ')) + '</div>' +
          (x.service ? '<div style="color:#525b6b;margin-top:2px">' + e(x.service) + '</div>' : '') +
          (virkt
            ? '<button type="button" data-skt-opna="' + Number(j.id) + '" style="margin-top:6px;padding:5px 10px;border:1px solid #2563eb;border-radius:8px;background:#fff;color:#2563eb;font:inherit;font-size:12px;font-weight:700;cursor:pointer">Opna verkið</button>'
            : '<div style="color:#94a3b8;margin-top:4px;font-size:11.5px">Verkið er ekki lengur á borðinu — þetta er sagan af miðanum.</div>') +
          '</div>';
      }).join('');
    };
    Counter.runLookup = async function(rawQ) {
      const q = String(rawQ || '').trim();
      const box = document.getElementById('counter-lookup');
      if (!box || !q) return;
      // Raðnúmer fyrst: miðinn á kútnum er nákvæmari lykill en nafn eða kt.
      if (Counter.ERU_RADNR(q)) {
        box.innerHTML = '<span style="color:#d97706">🔎 Leita að raðnúmeri…</span>';
        const radir = await Counter.leitaRadnumer(q);
        if (String(Counter.search || '').trim().toLowerCase() !== q.toLowerCase()) return;
        if (radir && radir.length) {
          box.innerHTML = '<div style="margin-top:2px;color:#475569">🏷 Raðnúmer — fannst í verkbeiðni:</div>' + Counter.radnrKort(radir);
          box.querySelectorAll('button[data-skt-opna]').forEach(b => b.addEventListener('click', () => {
            const id = Number(b.getAttribute('data-skt-opna'));
            if (id && Counter.select) Counter.select(id);
          }));
          return;
        }
        if (radir === null) {
          box.innerHTML = '<span style="color:#b45309">Náði ekki sambandi við grunninn — veit ekki hvort raðnúmerið er til.</span>';
          return;
        }
        // radir === [] → raðnúmerið er sannanlega ekki til; höldum áfram í nafna-/kt-leitina.
      }
      const digits = q.replace(/\D/g, '');
      const cos = await Counter.loadCompanies();
      // Guard against a newer query having replaced this one mid-await.
      // NB counterRender passes a lower-cased q, so compare case-insensitively.
      if (String(Counter.search || '').trim().toLowerCase() !== q.toLowerCase()) return;
      const ql = q.toLowerCase();
      let hits = cos.filter(c =>
        String(c.nafn || '').toLowerCase().includes(ql) ||
        (digits.length >= 6 && String(c.kennitala || '').replace(/\D/g, '').includes(digits)));
      hits = hits.slice(0, 6);
      const esc2 = s => esc(String(s == null ? '' : s));
      const btn = (nafn, simi, kt, tag) =>
        '<button type="button" onclick="' +
          esc('Counter.newVerkFor(' + JSON.stringify(nafn) + ',' + JSON.stringify(simi || '') + ',' + JSON.stringify(kt || '') + ')') + '" ' +
          'style="display:flex;align-items:center;gap:8px;width:100%;text-align:left;margin-top:4px;padding:7px 10px;border:1px solid #d7dbe3;border-radius:9px;background:#fff;cursor:pointer;font:inherit;font-size:12.5px">' +
          '<span style="flex:none">' + tag + '</span>' +
          '<span style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b style="color:#0f172a">' + esc2(nafn) + '</b>' +
            (kt ? ' <span style="color:#525b6b">· ' + esc2(kt) + '</span>' : '') +
            (simi ? ' <span style="color:#525b6b">· ☎ ' + esc2(simi) + '</span>' : '') + '</span>' +
          '<span style="flex:none;color:#2563eb;font-weight:700">➕ Ný verk</span>' +
        '</button>';
      if (hits.length) {
        box.innerHTML = '<div style="margin-top:2px;color:#475569">🏢 Í kerfinu — ekkert verk á borðinu:</div>' +
          hits.map(c => btn(c.nafn, c.simi, c.kennitala, '🏢')).join('');
        return;
      }
      // Ekki í kerfinu → RSK-uppfletting ef kennitala (10 tölustafir)
      if (digits.length === 10) {
        box.innerHTML = '<span style="color:#d97706">🔎 Fletti upp í RSK…</span>';
        fetch('/.netlify/functions/kt-lookup?kt=' + digits)
          .then(r => r.ok ? r.json() : Promise.reject(new Error('x')))
          .then(d => {
            if (String(Counter.search || '').replace(/\D/g, '') !== digits) return;
            if (!d || !d.nafn) throw new Error('x');
            const addr = [d.heimilisfang, d.postnumer, d.stadur].filter(Boolean).join(' ');
            box.innerHTML = '<div style="margin-top:2px;color:#475569">🔎 RSK fyrirtækjaskrá:</div>' +
              btn(d.nafn, '', digits, '🆕') +
              (addr ? '<div style="color:#525b6b;font-size:11.5px;padding:2px 2px 0">' + esc2(addr) + '</div>' : '');
          })
          .catch(() => { if (document.getElementById('counter-lookup')) box.innerHTML = '<span style="color:#525b6b">Fannst hvorki í verkum, kerfi né RSK.</span>'; });
        return;
      }
      box.innerHTML = '<span style="color:#525b6b">Fannst ekki í verkum né í kerfinu.' +
        (digits.length >= 1 && digits.length < 10 ? ' Sláðu inn 10 stafa kennitölu fyrir RSK-uppflettingu.' : '') + '</span>';
    };
    // Opna „Ný verk" með nafni/síma/kt forfylltu (kt fer í nótur verksins).
    Counter.newVerkFor = function(nafn, simi, kt) {
      if (!Counter.openNew) return;
      Counter.openNew();
      setTimeout(() => {
        const nm = document.getElementById('nj-name'); if (nm) nm.value = nafn || '';
        const ph = document.getElementById('nj-phone'); if (ph && simi) ph.value = simi;
        const nt = document.getElementById('nj-notes'); if (nt && kt) nt.value = (nt.value ? nt.value + ' · ' : '') + 'kt ' + kt;
        if (nm) nm.focus();
      }, 60);
    };
    Counter.openJobModal  = function() { const m = document.getElementById('counter-detail-modal'); if (m) m.style.display = 'flex'; };
    Counter.closeJobModal = function() { const m = document.getElementById('counter-detail-modal'); if (m) m.style.display = 'none'; Counter.sel = null; };

    const origCSelect = Counter.select;
    Counter.select = function(id) {
      Counter.sel = id;
      const job = DB.getJob(id);
      if (!job) return;
      if (Counter.renderDetail)     Counter.renderDetail(job);
      if (Counter.renderPrintAside) Counter.renderPrintAside(job);
      Counter.openJobModal();
      const main = document.getElementById('counter-main');
      if (main) main.dataset.jobId = String(id);
    };

    const origCRD = Counter.renderDetail;
    Counter.renderDetail = function(job) {
      origCRD.call(this, job);
      // Tag .info-grid so legacy patch-master "enhance company info" pollers don't hijack it
      const grid = document.querySelector('#counter-main .info-grid');
      if (grid) grid.setAttribute('data-_pm-info', 'job-detail');
    };

    Counter.renderList = function() { /* legacy stub �?" render() now drives this */ };

    Workshop.expandedCos = Workshop.expandedCos || {};
    Workshop.render = preserveColScroll('view-workshop', workshopRender);
    // Samningshafar-flettari (08.12.2026): hvaða dálkur er sýndur í síma-ham. 24.12.2026 (regla Agnars 15.10.): valið býr í
    // Vidmot (472) — eins á öllum vélum. Lesið við teikningu, því 472 hleðst á eftir þessari skrá. Gamli lykillinn er aðeins upphafsgildi.
    const SHTAB_VAL = 'verkrod.dalkur';
    Workshop.lesaShTab = function () {
      if (Workshop.shTab) return Workshop.shTab;              // valið í þessari lotu
      let gamalt = 'verk';
      try { if (localStorage.getItem('slokk_workshop_shtab') === 'sh') gamalt = 'sh'; } catch (_) {}
      try { return (window.Vidmot ? Vidmot.lesa(SHTAB_VAL, gamalt) : gamalt) === 'sh' ? 'sh' : 'verk'; } catch (_) { return gamalt; }
    };
    Workshop.setShTab = function (tab) {
      tab = (tab === 'sh') ? 'sh' : 'verk';
      try { if (window.Vidmot && Workshop.lesaShTab() !== tab) Vidmot.setja(SHTAB_VAL, tab); } catch (_) {}
      Workshop.shTab = tab;
      const c = document.getElementById('view-workshop');
      if (!c) return;
      c.dataset.shtab = tab;                                  // CSS skiptir dálkunum — engin endurteikning
      c.querySelectorAll('.bw-shtab').forEach(b => b.classList.toggle('on', b.getAttribute('data-shtab-btn') === tab));
      const f = c.querySelector('.bw-flow'); if (f) f.scrollTop = 0;
    };
    Workshop.toggleCo   = function(key) { Workshop.expandedCos[key] = !Workshop.expandedCos[key]; Workshop.render(); };
    Workshop.openDetail = function() { const m = document.getElementById('workshop-detail-modal'); if (m) m.style.display = 'flex'; };
    Workshop.closeDetail= function() { const m = document.getElementById('workshop-detail-modal'); if (m) m.style.display = 'none'; Workshop.sel = null; };

    // 2026-06-18: soft-delete a workshop unit (verklidur.status='eytt') + the
    // "Eydd tæki" archive bar. Direct verklidur write (NOT DB.updateUnitStatus,
    // which auto-promotes the job to inprogress/ready — unwanted on delete).
    Workshop._archiveOpen = Workshop._archiveOpen || false;
    Workshop.toggleArchive = function() { Workshop._archiveOpen = !Workshop._archiveOpen; Workshop.render(); };
    // 2026-06-20: Samningshafar dropdown (replaces the 2nd column).
    Workshop._shOpen = Workshop._shOpen || false;
    Workshop.toggleSH = function() { Workshop._shOpen = !Workshop._shOpen; Workshop.render(); };
    Workshop.deleteUnit = async function(jobId, unitId) {
      // 30.12.2026: ✕ á flísinni skildi reikninginn eftir á fullri upphæð. Sama leið og í verkspjaldinu (430).
      if (window.Verkspjald && Verkspjald.eydaTaekjum) {
        const j = DB.getJob(jobId), u = j && (j.units || []).find(x => x.id === unitId);
        return u ? Verkspjald.eydaTaekjum([{ j, u }]) : false;
      }
      var wsDelMsg = 'Eyða þessu tæki af verkstæðinu?\n(fer í „Eydd tæki" — hægt að endurheimta síðar)';
      var wsDelOk = (window.Confirm && Confirm.show) ? await Confirm.show(wsDelMsg) : window.confirm(wsDelMsg);
      if (!wsDelOk) return false;
      // 15.10.2026 (Agnar): eytt_at skráð svo „Eydd tæki" sýni hvenær var eytt og raðist nýjast efst.
      const eyttAt = new Date().toISOString();
      try { if (DB.online && DB.sb) { const r = await DB.sb.from('verklidur').update({ status: 'eytt', eytt_at: eyttAt }).eq('id', unitId); if (r.error) throw r.error; } }
      catch (e) { console.warn('[deleteUnit]', e); alert('Eyðingin vistaðist ekki: ' + ((e && e.message) || e)); return false; }
      const job = DB.getJob(jobId);
      if (job && job.units) { const u = job.units.find(function(u){ return u.id === unitId; }); if (u) { u.status = 'eytt'; u.eytt_at = eyttAt; } }
      if (window.Toast && Toast.show) Toast.show('🗑 Tæki sett í „Eydd tæki"');
      Workshop.render();
      return true;
    };
    Workshop.restoreUnit = async function(jobId, unitId) {
      try { if (DB.online && DB.sb) { const r = await DB.sb.from('verklidur').update({ status: 'received', eytt_at: null }).eq('id', unitId); if (r.error) throw r.error; } }
      catch (e) { console.warn('[restoreUnit]', e); alert('Tækið endurheimtist ekki: ' + ((e && e.message) || e)); return; }
      const job = DB.getJob(jobId);
      if (job && job.units) { const u = job.units.find(function(u){ return u.id === unitId; }); if (u) { u.status = 'received'; u.eytt_at = null; } }
      if (window.Toast && Toast.show) Toast.show('↩ Tæki endurheimt');
      Workshop.render();
    };

    Workshop.select = function(id) {
      Workshop.sel = id;
      const job = DB.getJob(id);
      if (!job) return;
      if (Workshop.renderDetail) Workshop.renderDetail(job);
      Workshop.openDetail();
    };

    // ── 2026-06-20 Verkstæði reorg: per-tæki status + spare parts ──────────
    // Direct verklidur write, NO job auto-promote. The whole verk only moves
    // to Afgreiðslu when the user clicks "📤 Senda í afgreiðslu" (explicit),
    // which fixed the old "looks ready but isn't" confusion.
    Workshop.setUnitStatus = async function(jobId, unitId, status) {
      // 30.12.2026: hafnað skrif breytir ekki skjánum (✓ stóð þar til endurhlaðið var). DB._stadaVistud lætur vita.
      if (DB.online && DB.sb && !(await DB._stadaVistud('verklidur', unitId, status))) { if (Workshop._unitCtx) Workshop._renderUnitModal(); Workshop.render(); return false; }
      const job = DB.getJob(jobId);
      if (job && job.units) { const u = job.units.find(u => u.id === unitId); if (u) u.status = status; }
      // Bump received → inprogress (signal that work started) but NEVER
      // auto-promote to 'ready' — that's the explicit "📤 Senda í afgreiðslu".
      if (job && job.status === 'received' && (status === 'done' || status === 'broken')) {
        try { await DB.updateJobStatus(jobId, 'inprogress'); } catch (_) {}
      }
      if (Workshop._unitCtx) Workshop._renderUnitModal();
      Workshop.render();
    };
    // Quick tile toggle: done ↔ received (no auto-promote).
    Workshop.toggleUnit = function(jobId, unitId) {
      const job = DB.getJob(jobId); if (!job) return;
      const u = (job.units || []).find(u => u.id === unitId); if (!u) return;
      Workshop.setUnitStatus(jobId, unitId, u.status === 'done' ? 'received' : 'done');
    };
    // Modal status buttons: clicking the active status again clears it.
    Workshop.setUnitStatusToggle = function(jobId, unitId, status) {
      const job = DB.getJob(jobId); if (!job) return;
      const u = (job.units || []).find(u => u.id === unitId); if (!u) return;
      Workshop.setUnitStatus(jobId, unitId, u.status === status ? 'received' : status);
    };

    // ── Tæki modal (one window per device) ────────────────────────────────
    Workshop.openUnitModal = function(jobId, unitId) {
      Workshop._unitCtx = { jobId, unitId };
      Workshop._renderUnitModal();
    };
    Workshop.closeUnitModal = function() {
      const ov = document.getElementById('bw-unit-ov');
      if (ov) ov.remove();
      Workshop._unitCtx = null;
      Workshop.render();
    };
    // 🖨 Prenta miða — the Verkstæði board opens THIS modal (Workshop.openUnitModal),
    // not patch 101's UnitDetail, so #10's button never showed here. Wrap the one
    // verklidur tæki as a one-line job and hand it to Print.showJob (patch 139 →
    // QrLabelCustomer Brother 18×Nmm) — the exact checkout/patch-101 path. Works for
    // TMP-* móttöku-tæki too (QR text = serial; no uttaeki row needed).
    Workshop.printUnit = function(jobId, unitId) {
      const job = DB.getJob(jobId); if (!job) return;
      const u = (job.units || []).find(x => x.id === unitId); if (!u) return;
      if (window.Print && typeof Print.showJob === 'function') {
        Print.showJob({ units: [u], customer: job.customer || '', phone: job.phone || '' });
      } else if (window.Print && typeof Print.showQR === 'function') {
        Print.showQR(u);
      } else {
        alert('Prentvirknin er ekki hlaðin.');
      }
    };
    // Miðar fyrir öll tæki verks (áður „Prenta miða" á fyrirtækjaspjaldinu, 269).
    Workshop.printVerk = function(ids) {
      const jobs = ids.map(id => DB.getJob(id)).filter(Boolean), units = jobs.flatMap(j => live(j.units));
      if (!units.length) return;
      if (!(window.Print && typeof Print.showJob === 'function')) { alert('Prentvirknin er ekki hlaðin.'); return; }
      Print.showJob({ units, customer: jobs[0].customer || '', phone: jobs[0].phone || '' });
    };
    Workshop._renderUnitModal = function() {
      const ctx = Workshop._unitCtx; if (!ctx) return;
      const job = DB.getJob(ctx.jobId); if (!job) { Workshop.closeUnitModal(); return; }
      const u = (job.units || []).find(x => x.id === ctx.unitId);
      if (!u || u.status === 'eytt') { Workshop.closeUnitModal(); return; }
      let ov = document.getElementById('bw-unit-ov');
      if (!ov) {
        ov = document.createElement('div');
        ov.id = 'bw-unit-ov';
        ov.className = 'bw-ov';
        ov.addEventListener('click', e => { if (e.target === ov) Workshop.closeUnitModal(); });
        document.body.appendChild(ov);
      }
      ov.innerHTML = ctx.edit ? unitEditHtml(job, u) : unitModalHtml(job, u);
      if (ctx.edit) {
        const ti = ov.querySelector('#bw-e-svc'); if (ti) ti.focus();
        return;
      }
      const ta = ov.querySelector('#bw-note');
      if (ta) {
        const save = () => Workshop.saveUnitNote(ctx.jobId, ctx.unitId, ta.value);
        ta.addEventListener('change', save);
        ta.addEventListener('blur', save);
      }
    };
    // ── ✏️ Breyta tæki — pick a service product (or keep) + serial ─────────
    Workshop.editUnit = async function() {
      if (!Workshop._unitCtx) return;
      await ensureSvcProducts();
      Workshop._unitCtx.edit = true; Workshop._renderUnitModal();
    };
    Workshop.editUnitCancel = function() {
      if (Workshop._unitCtx) { Workshop._unitCtx.edit = false; Workshop._renderUnitModal(); }
    };
    Workshop.saveUnitEdit = async function(jobId, unitId) {
      const ov = document.getElementById('bw-unit-ov'); if (!ov) return;
      const val = id => { const el = ov.querySelector(id); return el ? String(el.value || '').trim() : ''; };
      const svc = val('#bw-e-svc');
      // 30.12.2026: ný tegund breytti aðeins tækinu; reikningurinn, verkverðið og Sókn stóðu á gömlu vörunni. 430 færir allt saman.
      const vara = svc && SVC_VARA[svc], VS = window.Verkspjald;
      if (vara && VS && VS.skiptaVoru) {
        const j = DB.getJob(jobId), u0 = j && (j.units || []).find(x => x.id === unitId), rnr = val('#bw-e-serial');
        if (!u0) return;
        const takki = ov.querySelector('.bw-ebtn.save'); if (takki) takki.disabled = true;
        try {
          if (rnr !== (u0.serial || '')) {
            const r = await DB.sb.from('verklidur').update({ serial: rnr }).eq('id', unitId);
            if (r.error) throw r.error;
            u0.serial = rnr;
          }
          const r = await VS.skiptaVoru([{ j, u: u0 }], vara);
          if (r.villa) throw new Error(r.villa);
          if (window.Toast && Toast.show) Toast.show('Tæki uppfært' + (r.sala ? ' · ' + r.sala.num + ': ' + fmtKr(r.sala.fyrir) + ' → ' + fmtKr(r.sala.eftir) : '') +
            (r.laest.length ? ' · reikningurinn ' + r.laestSala + ' er greiddur/sendur og breytist ekki' : '') +
            (r.olina.length ? ' · fann enga línu á reikningnum, hann stendur óbreyttur' : ''));
        } catch (e) { if (takki) takki.disabled = false; alert('Náði ekki að vista breytinguna.\n' + ((e && e.message) || e)); return; }
        if (Workshop._unitCtx) Workshop._unitCtx.edit = false;
        Workshop._renderUnitModal();
        Workshop.render();
        return;
      }
      // Empty select = „óbreytt" → keep type/size/service, only serial may change.
      const patch = svc
        ? Object.assign(parseSvcName(svc), { serial: val('#bw-e-serial') })
        : { serial: val('#bw-e-serial') };
      // 29.12.2026: þyngdin (× N) datt af grammakút þegar tegundin var valin aftur, og villa í vistun sást ekki.
      const gamli = ((DB.getJob(jobId) || {}).units || []).find(x => x.id === unitId), gk = svc && window.Kutar && Kutar.gramm(gamli);
      if (svc && window.Kutar && Kutar.grammVara(patch.service)) patch.service = gk && gk.heiti === patch.service ? gamli.service : patch.service + ' × 1 (samtals)';
      try { if (DB.online && DB.sb) { const r = await DB.sb.from('verklidur').update(patch).eq('id', unitId); if (r.error) throw r.error; } }
      catch (e) { console.warn('[saveUnitEdit]', e); alert('Náði ekki að vista breytinguna.'); return; }
      const job = DB.getJob(jobId);
      const u = job && (job.units || []).find(x => x.id === unitId);
      if (u) Object.assign(u, patch);
      if (window.Toast && Toast.show) Toast.show('✏️ Tæki uppfært');
      if (Workshop._unitCtx) Workshop._unitCtx.edit = false;
      Workshop._renderUnitModal();
    };
    Workshop.saveUnitNote = async function(jobId, unitId, note) {
      note = String(note || '');
      const job = DB.getJob(jobId);
      const u = job && (job.units || []).find(x => x.id === unitId);
      if (u && (u.notes || '') === note) return;
      try { if (DB.online && DB.sb) { const r = await DB.sb.from('verklidur').update({ notes: note }).eq('id', unitId); if (r.error) throw r.error; } }
      catch (e) { console.warn('[saveUnitNote]', e); if (window.Toast && Toast.show) Toast.show('Athugasemdin vistaðist ekki', 'err'); return; }
      if (u) u.notes = note;
    };
    Workshop.deleteUnitFromModal = async function(jobId, unitId) {
      const ok = await Workshop.deleteUnit(jobId, unitId);
      if (ok) Workshop.closeUnitModal();
    };

    // ── ✏️ Breyta verki — edit customer name + phone for a Verk group ───────
    // A group can hold several verkbeidnir under one customer; the edit applies
    // to every job in the group (verkbeidnir.customer + .phone).
    Workshop.editVerk = function(csv) {
      const ids = String(csv).split(',').map(s => parseInt(s, 10)).filter(Boolean);
      if (!ids.length) return;
      const job = DB.getJob(ids[0]); if (!job) return;
      let ov = document.getElementById('bw-verk-ov');
      if (!ov) {
        ov = document.createElement('div');
        ov.id = 'bw-verk-ov'; ov.className = 'bw-ov';
        ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
        document.body.appendChild(ov);
      }
      ov.innerHTML = '<div class="bw-modal" style="width:420px">' +
          '<div class="bw-mh"><div><div class="ser">✏️ Breyta verki</div>' +
            '<div class="ty">' + esc(job.customer || job.num || '') + '</div></div>' +
            '<button class="x" onclick="document.getElementById(\'bw-verk-ov\').remove()">✕</button></div>' +
          '<div class="bw-mb">' +
            '<p class="bw-lab">Viðskiptavinur</p>' +
            '<input class="bw-inp" id="bw-v-cust" value="' + esc(job.customer || '') + '" placeholder="Nafn viðskiptavinar">' +
            '<p class="bw-lab" style="margin-top:12px">Sími</p>' +
            '<input class="bw-inp" id="bw-v-phone" value="' + esc(job.phone || '') + '" placeholder="Símanúmer">' +
            (ids.length > 1 ? '<div style="font-size:11.5px;color:#9098a6;margin-top:8px">Breytist á öllum ' + ids.length + ' verkum þessa viðskiptavinar.</div>' : '') +
            '<div class="bw-erow">' +
              '<button class="bw-ebtn cancel" onclick="document.getElementById(\'bw-verk-ov\').remove()">Hætta við</button>' +
              '<button class="bw-ebtn save" onclick="Workshop.saveVerk(\'' + ids.join(',') + '\')">💾 Vista</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      const ci = ov.querySelector('#bw-v-cust'); if (ci) ci.focus();
    };
    Workshop.saveVerk = async function(csv) {
      const ids = String(csv).split(',').map(s => parseInt(s, 10)).filter(Boolean);
      const ov = document.getElementById('bw-verk-ov'); if (!ov || !ids.length) return;
      const val = id => { const el = ov.querySelector(id); return el ? String(el.value || '').trim() : ''; };
      const patch = { customer: val('#bw-v-cust'), phone: val('#bw-v-phone') };
      if (window.Verkspjald && Verkspjald.vistaKaupanda) {   // nafnið fylgir á ósendan reikning (430)
        if (!(await Verkspjald.vistaKaupanda(ids.map(id => DB.getJob(id)).filter(Boolean), patch))) return;
        ov.remove(); Workshop.render(); return;
      }
      try {
        if (DB.online && DB.sb) {
          for (const id of ids) { const r = await DB.sb.from('verkbeidnir').update(patch).eq('id', id); if (r.error) throw r.error; }
        }
      } catch (e) { console.warn('[saveVerk]', e); alert('Náði ekki að vista breytinguna.'); return; }
      ids.forEach(id => { const j = DB.getJob(id); if (j) { j.customer = patch.customer; j.phone = patch.phone; } });
      if (window.Toast && Toast.show) Toast.show('✏️ Verk uppfært');
      ov.remove();
      Workshop.render();
    };

    // ── ➕ Bæta við tæki — pick a service product → insert verklidur ────────
    Workshop.addUnit = async function(jobId) {
      const job = DB.getJob(jobId); if (!job) return;
      await ensureSvcProducts();
      let ov = document.getElementById('bw-add-ov');
      if (!ov) {
        ov = document.createElement('div');
        ov.id = 'bw-add-ov'; ov.className = 'bw-ov';
        ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
        document.body.appendChild(ov);
      }
      ov.innerHTML = '<div class="bw-modal" style="width:420px">' +
          '<div class="bw-mh"><div><div class="ser">➕ Bæta við tæki</div>' +
            '<div class="ty">' + esc(job.customer || job.num || '') + '</div></div>' +
            '<button class="x" onclick="document.getElementById(\'bw-add-ov\').remove()">✕</button></div>' +
          '<div class="bw-mb">' +
            '<p class="bw-lab">Þjónusta / tæki</p>' +
            '<select class="bw-inp" id="bw-a-svc"><option value="">— veldu þjónustu —</option>' + svcOptionsHtml('') + '</select>' +
            '<p class="bw-lab" style="margin-top:12px">Raðnúmer (valfrjálst)</p><input class="bw-inp" id="bw-a-serial" placeholder="sjálfvirkt ef tómt">' +
            '<div class="bw-erow">' +
              '<button class="bw-ebtn cancel" onclick="document.getElementById(\'bw-add-ov\').remove()">Hætta við</button>' +
              '<button class="bw-ebtn save" onclick="Workshop.saveNewUnit(' + jobId + ')">➕ Bæta við</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      const t = ov.querySelector('#bw-a-svc'); if (t) t.focus();
    };
    Workshop.saveNewUnit = async function(jobId) {
      const ov = document.getElementById('bw-add-ov'); if (!ov) return;
      const job = DB.getJob(jobId); if (!job) return;
      const val = id => { const el = ov.querySelector(id); return el ? String(el.value || '').trim() : ''; };
      const svc = val('#bw-a-svc');
      if (!svc) { alert('Veldu þjónustu.'); return; }
      const parsed = parseSvcName(svc);
      // 03.11.2026 (Agnar, R-001248): tæki sem bætt var við SÖLU-verk (R-NNN-Vn) lenti á síðustu
      // verkbeiðninni (tvö „V5", „5 verk · 6 tæki"), fékk raðnr. R-…-V5-XXXX í stað TMP- og var
      // hvergi á reikningnum — afhendingin (121) rukkar aðeins sölulínurnar + verklidur.parts.
      // Nú fær það eigin verkbeiðni -V(n+1) eins og pos.js/142 búa til, TMP-raðnúmer, og verð
      // þjónustunnar sem verklidur.parts svo 121 setji það á reikninginn sem „Ný tæki / aukalega".
      const sm = /^([RK]-\d+)(?:-V\d+)?$/i.exec(String(job.num || ''));   // bert númer: tæki úr fyrirtæki (122)
      if (sm && DB.online && DB.sb) return saveNewUnitOnSale(ov, job, sm[1].toUpperCase(), svc, parsed, val('#bw-a-serial'));
      const serial = val('#bw-a-serial') ||
        ((job.num ? String(job.num).replace('#', 'SÆ-') : 'SÆ') + '-' + Date.now().toString(36).slice(-4).toUpperCase());
      const row = { job_id: jobId, serial, type: parsed.type, size: parsed.size, service: parsed.service, status: 'received' };
      let inserted = null;
      try {
        if (DB.online && DB.sb) {
          const { data, error } = await DB.sb.from('verklidur').insert(row).select().single();
          if (error) throw error;
          inserted = data;
        }
      } catch (e) { console.warn('[saveNewUnit]', e); alert('Náði ekki að bæta við tæki.'); return; }
      const u = inserted || Object.assign({ id: Date.now() }, row);
      job.units = job.units || []; job.units.push(u);
      if (DB.cache && Array.isArray(DB.cache.units)) DB.cache.units.push(u);
      if (window.Toast && Toast.show) Toast.show('➕ Tæki bætt við');
      ov.remove();
      Workshop.render();
    };
    async function saveNewUnitOnSale(ov, job, salaNum, svc, parsed, slegid) {
      const SB = DB.sb;
      // Hæsta -Vn úr þjóninum (líka eydd/aflýst verk, svo númer endurnýtist aldrei). Lestrarvilla
      // stöðvar — annars yrði næsta númer ágiskun ofan í verk sem er til (sama gildra og 142, 17.09).
      // audit-pagination:ok — verkin einnar sölu (R-NNN-V%), fáein
      const ex = await SB.from('verkbeidnir').select('num').like('num', salaNum + '-V%');
      if (ex.error) { console.warn('[saveNewUnit] -Vn', ex.error); alert('Náði ekki að lesa verkin á ' + salaNum + ' — ekkert var skráð. Reyndu aftur.'); return; }
      let maxIdx = 0;
      (ex.data || []).forEach(r => { const m = /-V(\d+)$/.exec(r.num || ''); if (m) maxIdx = Math.max(maxIdx, +m[1]); });
      const vara = SVC_VARA[svc] || null;
      const vsk = vara && vara.vsk_prosenta != null ? +vara.vsk_prosenta : 24;
      const verdAnVsk = vara ? (+vara.verd_an_vsk || 0) : 0;
      const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      let tmp = 'TMP-'; for (let z = 0; z < 6; z++) tmp += A[Math.floor(Math.random() * A.length)];
      const nyttVerk = {
        num: salaNum + '-V' + (maxIdx + 1), status: 'received',
        customer: job.customer || null, phone: job.phone || null, pickup: job.pickup || null,
        dropoff: new Date().toISOString().slice(0, 10), notes: svc,
        verd: Math.round(verdAnVsk * (1 + vsk / 100))
      };
      const jr = await SB.from('verkbeidnir').insert(nyttVerk).select().single();
      if (jr.error || !jr.data) { console.warn('[saveNewUnit] verkbeidni', jr.error); alert('Náði ekki að stofna verkið ' + nyttVerk.num + ' — ekkert var skráð.\n\n' + ((jr.error && jr.error.message) || '')); return; }
      const parts = verdAnVsk > 0 ? [{ vara_id: vara.id, nafn: svc, verd_an_vsk: verdAnVsk, vsk_prosenta: vsk, qty: 1 }] : [];
      const row = { job_id: jr.data.id, serial: slegid || tmp, type: parsed.type || null, size: parsed.size || null, service: svc, status: 'received', parts };
      const ur = await SB.from('verklidur').insert(row).select().single();
      if (ur.error || !ur.data) {
        console.warn('[saveNewUnit] verklidur', ur.error);
        // Tómt verk má ekki standa eftir á Verkstæði — aflýsa því (eytt_at, ekkert harðeytt).
        const rc = await SB.from('verkbeidnir').update({ status: 'cancelled', eytt_at: new Date().toISOString() }).eq('id', jr.data.id);
        alert('Náði ekki að skrá tækið — ' + (rc && rc.error ? 'og tóma verkið ' + nyttVerk.num + ' stendur eftir á Verkstæði; eyddu því þar.' : 'ekkert var skráð.') +
          '\n\n' + ((ur.error && ur.error.message) || ''));
        return;
      }
      const j = Object.assign(jr.data, { units: [ur.data] });
      if (DB.cache && Array.isArray(DB.cache.jobs)) DB.cache.jobs.unshift(j);
      if (DB.cache && Array.isArray(DB.cache.units)) DB.cache.units.push(ur.data);
      if (window.Toast && Toast.show) Toast.show(parts.length ? '➕ ' + nyttVerk.num + ' · ' + svc + ' fer á reikninginn í afhendingu' : '➕ ' + nyttVerk.num + ' — ekkert verð á „' + svc + '“: bættu því við í afhendingu');
      ov.remove();
      Workshop.render();
    }

    // ── 📝 Opna Drög — drafts list (✏️ Breyta / 🗑 eyða) frá Verkröð ────────
    Workshop.openDrog = function(verkNum) {
      // Opna DRAGIÐ sem tengist þessu verki beint (breyta / eyða reikningi).
      // SaleEditor.openFromJob strippar -Vn og finnur móður-söluna (R-000XXX)
      // svo notandinn fer beint í rétta dragið í stað Drög-yfirlitsins.
      // Ósk Agnars 2026-08-19.
      if (verkNum && window.SaleEditor && typeof SaleEditor.openFromJob === 'function') {
        SaleEditor.openFromJob(verkNum); return;
      }
      // Fallback ef ekki tókst að leysa tiltekið drag: gamla hegðunin (listinn).
      if (window.DrogList && typeof DrogList.open === 'function') { DrogList.open(); return; }
      if (window.App && typeof App.switchView === 'function') App.switchView('sala');
    };

    // ── 🔧 Laga → spare part / þjónusta picker → verklidur.parts ───────────
    // Parts are stored on the tæki as a draft. They are NOT billed yet — at
    // Sókn (pickup) patch 121 pre-loads them as billable extras so the
    // operator confirms them onto the reikningur. "Draft until sótt".
    Workshop.addPartToUnit = function(jobId, unitId) {
      if (!window.VorurPicker || typeof VorurPicker.open !== 'function') {
        alert('Vörulisti ekki tilbúinn — endurhladdu síðuna og prófaðu aftur.');
        return;
      }
      // Merkið í hausnum á valglugganum: tækið sem varan fer á (heiti + raðnúmer), svo notandinn sér hvert hún fer.
      const u0 = (DB.getJob(jobId)?.units || []).find(x => x.id === unitId);
      const label = u0 ? [[u0.type, u0.size].filter(Boolean).join(' ') || u0.service, u0.serial].filter(Boolean).join(' · ') : '';
      VorurPicker.open(async p => {
        const job = DB.getJob(jobId);
        const u = job && (job.units || []).find(x => x.id === unitId);
        if (!u) throw new Error('Tækið fannst ekki á verkinu.');
        const parts = Array.isArray(u.parts) ? u.parts.map(x => ({ ...x })) : [];
        const ex = parts.find(x => String(x.vara_id) === String(p.id) && x.nafn === p.nafn);
        if (ex) ex.qty = (+ex.qty || 1) + 1;
        else parts.push({ vara_id: p.id, nafn: p.nafn, verd_an_vsk: +p.verd_an_vsk || 0, vsk_prosenta: p.vsk_prosenta == null ? 24 : +p.vsk_prosenta, qty: 1 });
        if (!DB.online || !DB.sb) throw new Error('Gagnatenging er ekki tiltæk.');
        const saved = await DB.sb.from('verklidur').update({ parts }).eq('id', unitId).select('id').maybeSingle();
        if (saved.error || !saved.data) throw saved.error || new Error('Vörulínan vistaðist ekki.');
        u.parts = parts;
        // Once saved, a render error must not leave the picker offering a second write.
        try {
          if (Workshop._unitCtx) Workshop._renderUnitModal();
          Workshop.render();
          if (window.Toast && Toast.show) Toast.show(p.nafn + ' bætt við tækið');
        } catch (e) {
          console.warn('[Workshop.addPartToUnit] saved; refresh failed', e);
        }
      }, { context: 'workshop', label });
    };
    Workshop.removePartFromUnit = async function(jobId, unitId, idx) {
      const job = DB.getJob(jobId);
      const u = job && (job.units || []).find(x => x.id === unitId); if (!u) return;
      const parts = Array.isArray(u.parts) ? u.parts.slice() : [];
      parts.splice(idx, 1);
      await persistParts(unitId, parts);
      u.parts = parts;
      if (Workshop._unitCtx) Workshop._renderUnitModal();
      Workshop.render();
    };

    // ── 📤 Senda í afgreiðslu (per customer group) ────────────────────────
    Workshop.sendGroupToAfgreidsla = async function(jobIds) {
      if (!Array.isArray(jobIds) || !jobIds.length) return;
      let total = 0, done = 0, name = '';
      jobIds.forEach(id => {
        const j = DB.getJob(id);
        if (j) { name = j.customer || name; live(j.units).forEach(u => { total++; if (u.status === 'done') done++; }); }
      });
      if (done < total) {
        const msg = name + ': ' + done + '/' + total + ' tilbúin. Senda samt í afgreiðslu?';
        const ok = (window.Confirm && Confirm.show)
          ? await Confirm.show(msg, { okText: 'Senda' })
          : window.confirm(msg);
        if (!ok) return;
      }
      let fellu = 0;
      for (const id of jobIds) {
        try { if (await DB.updateJobStatus(id, 'ready') === false) fellu++; } catch (e) { fellu++; console.warn('[sendGroup]', e); }
      }
      if (window.Toast && Toast.show) Toast.show(fellu ? '⚠ ' + fellu + ' af ' + jobIds.length + ' verkum fóru EKKI í afgreiðslu — reyndu aftur' : '📤 Sent í afgreiðslu');
      Workshop.render();
    };

    document.addEventListener('view-shown', e => {
      if (e && e.detail && e.detail.name === 'workshop') { try { Workshop.render(); } catch (_) {} }
    });

    // Force a re-render right away if those views are mounted
    try { Counter.render(); } catch (_) {}
    try { Workshop.render(); } catch (_) {}
    console.log('[counter-workshop-redesign] installed');
  }
  install();
})();
/* === END COUNTER / WORKSHOP REDESIGN v1 === */
