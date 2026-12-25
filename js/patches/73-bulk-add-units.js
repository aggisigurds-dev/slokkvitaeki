/* === BULK ADD UNITS v1 === */
/* Adds a "+ Mörg tæki" button next to the existing "+ Bæta við tæki" on the
 * company detail page (Fyrirtækjaþjónusta) AND on the customer (Viðskiptavinir)
 * detail page (which patch 03-vidsk-revamp.js builds). Lets the user register
 * many tæki at once when a new contract is signed or a customer drops off
 * a batch. Each gets a placeholder TMP-XXXXXX serial that the technician
 * replaces on first service.
 */
(() => {
  if (window.__bulkAddUnitsInstalled) return;
  window.__bulkAddUnitsInstalled = true;

  const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/1/I/O ambiguity
  function tmpSerial() {
    let s = '';
    for (let i = 0; i < 6; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return 'TMP-' + s;
  }
  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // 2026-08-30 — sameiginleg auðkennis-uppfletting. Tæki sem er skrifað án
  // fyrirtaeki_id verður draugur: reikningurinn telur það (hann telur á nafni)
  // en tækjalistinn ekki (hann telur á auðkenni). Sama vél og bjó til
  // 152.880-reikninginn hjá Kirkjuvöllum og tvítalninguna hjá Metal.
  function _ownerIds(coId) {
    var fid = (coId != null && coId !== '') ? Number(coId) : null;
    var bid = null;
    if (fid != null) {
      try {
        var c = ((window.Companies && Companies.list) || []).find(function (x) { return +x.id === fid; });
        if (c && c.customer_base_id != null) bid = Number(c.customer_base_id);
      } catch (_) {}
    }
    return { fid: fid, bid: bid };
  }

  function openBulkModal(nafn, refreshFn, coId) {
    const existing = document.getElementById('_bulkadd_modal');
    if (existing) existing.remove();
    const today = new Date().toISOString().slice(0, 10);
    const nextYear = (parseInt(today.slice(0, 4)) + 1) + today.slice(4);
    const m = document.createElement('div');
    m.id = '_bulkadd_modal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;';
    m.innerHTML =
      '<div style="background:#fff;border-radius:14px;width:520px;max-width:95vw;max-height:90vh;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.3)">' +
        '<div style="padding:16px 20px;border-bottom:1px solid #e5e7eb;display:flex;justify-content:space-between;align-items:center">' +
          '<div><h2 style="margin:0;font-size:17px">Bæta við mörgum tækjum</h2>' +
          '<div style="font-size:12px;color:#6b7280;margin-top:2px">' + escHtml(nafn) + '</div></div>' +
          '<button id="_ba_x" style="background:none;border:none;font-size:20px;cursor:pointer;color:#6b7280">✕</button>' +
        '</div>' +
        '<div style="padding:20px;overflow-y:auto;flex:1">' +
          '<div id="_ba_inv" style="display:none"></div>' +
          '<div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:10px 12px;margin-bottom:16px;font-size:12px;color:#78350f">' +
            'Hvert tæki fær tímabundinn QR-kóða (TMP-XXXXXX). Skiptu honum út fyrir raunverulega serial-númerið þegar tækið er fyrst í skoðun.' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px">' +
            '<div><label style="display:block;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;margin-bottom:4px">Tegund</label>' +
              '<select id="_ba_type" style="width:100%;padding:9px 10px;border:1.5px solid #e5e7eb;border-radius:8px;font-size:14px;box-sizing:border-box">' +
                // 2026-07-14 (verkefni 0c3fd6ce): Vatn/Froðu/Blautt efni/Halon/
                // Hitaskynjari fjarlægð — ekki notaðar tegundir; eldri raðir með
                // þessum strengjum standa óbreyttar í grunni.
                '<option>ABC Duft</option><option>CO₂</option><option>Léttvatn</option><option>Brunaslanga</option><option>Slönguskápur</option><option>Reykskynjari</option>' +
              '</select></div>' +
            '<div><label style="display:block;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;margin-bottom:4px">Stærð</label>' +
              '<select id="_ba_size" style="width:100%;padding:9px 10px;border:1.5px solid #e5e7eb;border-radius:8px;font-size:14px;box-sizing:border-box">' +
                // 2026-06-10: must match patch 132 SIZE_OPTIONS + the tæki
                // dashboard dropdown so the saved size matches the verðlista
                // lookup. Was "6kg/9kg/3kg/9L" (no space) → never matched.
                '<option>2 kg</option><option>5 kg</option><option>6 kg</option><option>9 kg</option><option>12 kg</option><option>6 L</option><option>30 m</option>' +
              '</select></div>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px">' +
            '<div><label style="display:block;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;margin-bottom:4px">Magn</label>' +
              '<input id="_ba_qty" type="number" min="1" max="200" value="1" style="width:100%;padding:9px 10px;border:1.5px solid #e5e7eb;border-radius:8px;font-size:14px;box-sizing:border-box"></div>' +
            '<div><label style="display:block;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;margin-bottom:4px">Næsta skoðun</label>' +
              '<input id="_ba_next" type="date" value="' + nextYear + '" style="width:100%;padding:9px 10px;border:1.5px solid #e5e7eb;border-radius:8px;font-size:14px;box-sizing:border-box"></div>' +
          '</div>' +
          '<div><label style="display:block;font-size:11px;color:#6b7280;text-transform:uppercase;font-weight:700;margin-bottom:4px">Staðsetning (sameiginleg, valfrjáls)</label>' +
            '<input id="_ba_loc" placeholder="t.d. 1. hæð / Skrifstofa" style="width:100%;padding:9px 10px;border:1.5px solid #e5e7eb;border-radius:8px;font-size:14px;box-sizing:border-box"></div>' +
          '<div style="font-size:11px;color:#94a3b8;margin-top:6px">Þú getur breytt staðsetningu hvers tækis síðar í lista.</div>' +
        '</div>' +
        '<div style="padding:14px 20px;border-top:1px solid #e5e7eb;display:flex;gap:10px;justify-content:flex-end">' +
          '<button id="_ba_cancel" style="background:#f3f4f6;border:none;padding:10px 18px;border-radius:9px;cursor:pointer;font-size:14px;color:#374151">Hætta við</button>' +
          '<button id="_ba_save" style="background:#1a7f4b;color:#fff;border:none;padding:10px 22px;border-radius:9px;cursor:pointer;font-weight:700;font-size:14px">Skrá tæki</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    const close = () => m.remove();
    document.getElementById('_ba_x').onclick = close;
    document.getElementById('_ba_cancel').onclick = close;
    m.onclick = (e) => { if (e.target === m) close(); };
    document.getElementById('_ba_save').onclick = () => submitBulk(nafn, refreshFn, coId);
    invoiceBox(m, nafn, coId, close);

    // Type-aware Stærð — Brunaslanga uses metre lengths (30 m), skynjarar/skápur
    // have no size (—); the kg list only makes sense for handslökkvitæki.
    const typeSel = document.getElementById('_ba_type');
    const sizeSel = document.getElementById('_ba_size');
    // 24.09.2026: skráin taeki_tegundir (papp 410, window.TaekiTegundir) á listana.
    // Agnar bætir tegund/stærð við í „🧯 Slökkvit. verð" og hún birtist hér. Sé
    // skráin ekki komin (DB seint) standa gömlu listarnir hér fyrir neðan.
    const Skra = window.TaekiTegundir;
    if (Skra && Skra.klar() && Skra.tegundir().length && typeSel) {
      const fyrri = typeSel.value;
      typeSel.innerHTML = Skra.tegundir().map(t => '<option>' + t.replace(/</g, '&lt;') + '</option>').join('');
      if (Skra.tegundir().indexOf(fyrri) >= 0) typeSel.value = fyrri;
    } else if (Skra && Skra.hlada) {
      Skra.hlada().then(() => { if (document.body.contains(typeSel) && Skra.tegundir().length) {
        const fyrri = typeSel.value;
        typeSel.innerHTML = Skra.tegundir().map(t => '<option>' + t.replace(/</g, '&lt;') + '</option>').join('');
        if (Skra.tegundir().indexOf(fyrri) >= 0) typeSel.value = fyrri;
        syncSizes();
      } });
    }
    function sizesFor(t) {
      if (Skra && Skra.klar()) {
        const ur = Skra.staerdir(t);
        if (ur.length) return ur;
      }
      t = (t || '').toLowerCase();
      if (/duft|abc|pfc/.test(t)) return ['2 kg', '6 kg', '12 kg', '9 kg', '1 kg'];
      if (/co2|co₂|kolsýr|kolsyr/.test(t)) return ['2 kg', '5 kg'];
      if (/léttv|lettv|vatn|froð|frod|halon|blautt/.test(t)) return ['6 L', '9 L'];
      if (/brunaslang|brunaslöng|slanga/.test(t)) return ['30 m', '25 m', '20 m'];
      // 2026-07-31 (Agnar): reykskynjari-afbrigðin stýra Sölu-vörunni sem rukkast
      // (Batterís→Reykskynjari · Langlífis→Reykskynjari 2 · Samtengjanlegir→Reykskynjari 3).
      // Geymt í stærð-reitnum; patch 129/128 kortleggja það á vöruna.
      if (/reykskynj|smoke/.test(t)) return ['Batterís', 'Langlífis', 'Samtengjanlegir'];
      if (/skynjar|skáp|skap/.test(t)) return ['—'];
      return ['2 kg', '5 kg', '6 kg', '9 kg', '12 kg', '6 L', '30 m'];
    }
    function syncSizes() {
      if (!typeSel || !sizeSel) return;
      sizeSel.innerHTML = sizesFor(typeSel.value).map(s => '<option>' + s + '</option>').join('');
    }
    if (typeSel) { typeSel.addEventListener('change', syncSizes); syncSizes(); }
  }

  // 24.12.2026 (Verkefnalisti e91cb4d9): „Samræma, svo skýrsla, tæki, úttekt séu öll með sama tækjafjöldann.
  // Invoice-ið ræður." Eigi staðurinn úttektarreikning (app eða Stólpi) birtist hann efst og einn smellur skráir
  // tækin sem vantar upp í fjölda reikningsins (226 createFromLines: telur það sem er skráð, eyðir engu, spyr fyrst).
  // Aðeins reikningar ÞESSA staðar (fetchInvoices().own) — aldrei systurstaðar á sömu kennitölu.
  async function invoiceBox(m, nafn, coId, close) {
    const UR = window.UttektReader;
    const box = m.querySelector('#_ba_inv');
    if (!box || !UR || coId == null) return;
    const co = UR.getCo(coId);
    if (!co) return;
    let own = [];
    try { own = ((await UR.fetchInvoices(co)) || {}).own || []; } catch (_) { return; }
    if (!own.length || !document.body.contains(box)) return;
    const picker = own.length > 1
      ? '<select id="_ba_inv_sel" style="width:100%;margin:6px 0;padding:7px 8px;border:1.5px solid #bbf7d0;border-radius:8px;font-size:13px;box-sizing:border-box">' +
          own.map((iv, i) => '<option value="' + i + '">' + escHtml(UR.invOptLabel(iv)) + '</option>').join('') + '</select>'
      : '<div style="font-size:12px;color:#166534;margin-top:2px">' + escHtml(UR.invOptLabel(own[0])) + '</div>';
    box.style.cssText = 'background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:12px;color:#14532d';
    box.innerHTML =
      '<div style="font-weight:700">🧾 Úttektarreikningur staðarins</div>' +
      picker +
      '<div id="_ba_inv_sum" style="font-size:13px;font-weight:600;margin:4px 0 8px"></div>' +
      '<div id="_ba_inv_ath" style="display:none;color:#92400e;font-weight:600;margin:0 0 8px"></div>' +
      '<button id="_ba_inv_go" type="button" style="width:100%;min-height:44px;background:#15803d;color:#fff;border:none;padding:9px 12px;border-radius:8px;cursor:pointer;font-weight:700;font-size:14px">📥 Samræma tæki við reikninginn</button>';
    const sel = box.querySelector('#_ba_inv_sel');
    const cur = () => own[sel ? (parseInt(sel.value, 10) || 0) : 0] || own[0];
    const refresh = () => { const iv = cur(); box.querySelector('#_ba_inv_sum').textContent = UR.invSummary(iv); const a = box.querySelector('#_ba_inv_ath'); a.textContent = iv.ath ? '⚠ ' + iv.ath : ''; a.style.display = iv.ath ? 'block' : 'none'; };
    if (sel) sel.onchange = refresh;
    refresh();
    box.querySelector('#_ba_inv_go').onclick = () => {
      const iv = cur();
      close();
      UR.createFromLines(coId, nafn, iv.lines, { name: 'Reikningur ' + (iv.num || ''), year: iv.year, ts: Date.now() });
    };
  }

  async function submitBulk(nafn, refreshFn, coId) {
    const qty = parseInt(document.getElementById('_ba_qty').value, 10);
    if (!qty || qty < 1 || qty > 200) { alert('Magn verður að vera milli 1 og 200'); return; }
    const type = document.getElementById('_ba_type').value;
    let size = document.getElementById('_ba_size').value.trim();
    size = (!size || size === '—') ? null : size;   // skynjarar/skápur: no size
    const loc  = document.getElementById('_ba_loc').value.trim() || null;
    const nextInsp = document.getElementById('_ba_next').value || null;
    const today = new Date().toISOString().slice(0, 10);
    const btn = document.getElementById('_ba_save');
    btn.disabled = true; btn.textContent = 'Skrái ' + qty + ' tæki…';

    const rows = [], used = {};
    while (rows.length < qty) {
      const s = tmpSerial();
      if (used[s]) continue;
      used[s] = 1;
      const _o = _ownerIds(coId);
      const _row = {
        serial: s, type, size, client: nafn, location: loc,
        last_insp: today, next_insp: nextInsp,
        status: 'active', pressure: 14
      };
      if (_o.fid != null) _row.fyrirtaeki_id = _o.fid;
      if (_o.bid != null) _row.customer_base_id = _o.bid;
      rows.push(_row);
    }
    // Ekkert auðkenni -> tækin yrðu ótengd og teldust ekki með í tækjalistanum
    // þótt reikningurinn rukkaði þau. Það er spurt, ekki skrifað þegjandi.
    if (coId == null) {
      if (!confirm('Ekkert fyrirtækis-auðkenni fylgir þessum skjá.\n\n' + qty +
                   ' tæki yrðu skráð ÓTENGD — þau sjást þá ekki í tækjalistanum\n' +
                   'en gætu samt lent á reikningi. Halda samt áfram?')) {
        btn.disabled = false; btn.textContent = 'Skrá tæki'; return;
      }
    }

    try {
      const sb = (window.DB && window.DB.sb) || window.sb;
      if (!sb) throw new Error('Engin tenging við gagnagrunn');
      const r = await sb.from('uttaeki').insert(rows).select();
      if (r.error) throw r.error;
      // Update local cache so UI re-renders with the new units
      if (window.DB && DB.cache && DB.cache.units && r.data) {
        for (const row of r.data) DB.cache.units.push(row);
      }
      const modal = document.getElementById('_bulkadd_modal');
      if (modal) modal.remove();
      if (typeof refreshFn === 'function') {
        try { refreshFn(); } catch (_) {}
      }
      if (window.Toast && Toast.show) Toast.show('✓ ' + r.data.length + ' tæki skráð fyrir ' + nafn);
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Skrá tæki';
      alert('Villa: ' + (e.message || e));
    }
  }

  // -- Inject button into a container that has the existing "+ Bæta við tæki" button --
  function findAddButton(scope) {
    const buttons = (scope || document).querySelectorAll('button');
    for (const b of buttons) {
      // Skip our own injected button — since 2026-06-12 it carries the
      // "+ Bæta við tæki" name itself (the original is hidden).
      if (b.classList && b.classList.contains('_bulkadd_btn')) continue;
      const t = (b.textContent || '').trim();
      if (/^\+\s*Bæta við tæki\b/i.test(t)) return b;
    }
    return null;
  }

  function inject(scope) {
    const addBtn = findAddButton(scope);
    if (addBtn) injectVid(addBtn);
  }

  function injectVid(addBtn) {
    if (!addBtn.parentNode || addBtn.parentNode.querySelector('._bulkadd_btn')) return;

    // Determine if button is on vidsk-main or companies-main, then look up
    // the customer/company name from the right place. Two channels:
    //   (a) Companies — onclick has  ".addUnit(NUM, 'NAME')"  → parse out
    //   (b) Vidskiptavinir — button has id="vk-add-tæki" and the customer
    //       name is rendered in the .company-name div on the same page
    const onclickStr = addBtn.getAttribute('onclick') || '';
    const isVidsk = addBtn.id === 'vk-add-tæki' ||
                    !!addBtn.closest('#vidsk-main, #view-vidskiptavinir');
    let nafn = '';
    let custId = null;

    // (a) Companies: parse onclick — the name is typically the last quoted arg
    const nameMatch = onclickStr.match(/['"]([^'"]+)['"]\s*\)/);
    const idMatch = onclickStr.match(/\.addUnit\((\d+)/);
    if (nameMatch) nafn = nameMatch[1].replace(/\\'/g, "'");
    if (idMatch) custId = parseInt(idMatch[1], 10);

    // (b) Vidskiptavinir: read from .company-name (vidsk-revamp's heading
    // for the customer's display name). Falls back to h2 only — NEVER h3,
    // which matches unrelated section headings like patch 116's "💎 Sérkjör".
    if (!nafn) {
      const root = addBtn.closest('#vidsk-main, [id$="-main"], .modal-box, body') || document.body;
      const titleEl = root.querySelector('.company-name, h2, [style*="font-size:21px"], [style*="font-size:19px"]');
      nafn = (titleEl && titleEl.textContent.trim()) || '';
    }
    if (!nafn) return;

    // 2026-06-12 (Todoist): gamli stak-tækis takkinn tvítók hlutverkið — bara
    // bulk-flæðið er notað. Okkar takki tekur nafnið „+ Bæta við tæki" og
    // verður blár; sá gamli er falinn hér að neðan.
    const btn = document.createElement('button');
    btn.className = '_bulkadd_btn btn btn-sm';
    btn.style.cssText = 'margin-right:6px;background:#2563eb;color:#fff;border:1px solid #2563eb';
    btn.textContent = '+ Bæta við tæki';
    btn.onclick = (e) => {
      e.stopPropagation();
      // Pick the right refresh callback for the surface we're on
      let refreshFn = null;
      if (isVidsk) {
        refreshFn = () => {
          // Re-open the vidsk detail to pick up the new units
          if (window.Vidskiptavinir && typeof Vidskiptavinir.refresh === 'function') {
            try { Vidskiptavinir.refresh(); } catch (_) {}
          }
        };
      } else if (window.Companies && Companies.openDetail && custId) {
        refreshFn = () => Companies.openDetail(custId);
      }
      openBulkModal(nafn, refreshFn, custId);
    };
    addBtn.parentNode.insertBefore(btn, addBtn);
    // Hide the original single-unit button — but ONLY on the company/customer
    // detail surfaces where we resolved a proper name from it. The Verkstæði
    // modal (patch 104) has its own "+ Bæta við tæki" that must stay.
    if (idMatch || isVidsk) addBtn.style.display = 'none';
  }

  // Watch the whole document for the "+ Bæta við tæki" button to appear (on company/customer detail open)
  // 13.10.2026 (afköst): findAddButton las textContent hvers einasta takka í skjalinu við hverja DOM-breytingu (63 ms
  // á umferð með ~100 þús. hnúta). Fyrsta lagfæring takmarkaði leitina við sýnileg svæði með getClientRects() — en það
  // þvingar útreikning á útliti í hverri umferð og kostaði 368 ms í ræsingu (CPU-prófíll, sama dag). Nú: aðeins takkar
  // í NÝJUM hnútum, og takki sem fær nýjan texta (textContent = … bætir við textahnút með takkann sem target).
  const ER_TAKKI = /^\+\s*Bæta við tæki\b/i;
  function nyirTakkar(skr) {
    const ut = new Set();
    for (const r of skr) {
      if (r.target && r.target.nodeType === 1 && r.target.closest) {
        const b = r.target.closest('button');
        if (b) ut.add(b);
      }
      for (const n of r.addedNodes || []) {
        if (n.nodeType !== 1) continue;
        if (n.tagName === 'BUTTON') ut.add(n);
        else if (n.firstElementChild) n.querySelectorAll('button').forEach(b => ut.add(b));
      }
    }
    return ut;
  }
  new MutationObserver((skr) => {
    if (!Array.isArray(skr)) { inject(document); return; }
    for (const b of nyirTakkar(skr)) {
      if (!b.isConnected || b.classList.contains('_bulkadd_btn')) continue;
      if (ER_TAKKI.test((b.textContent || '').trim())) injectVid(b);
    }
  }).observe(document.body, { childList: true, subtree: true });
  inject(document);

  console.log('[bulk-add-units] installed');
})();
/* === END BULK ADD UNITS v1 === */
