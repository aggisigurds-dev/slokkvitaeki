/* === TEIKNING: BÆTA VIÐ HÆÐ (565) ===========================================
 *
 * Tæknimaður gat ekki bætt við hæð sjálfur á teikningaborðinu. „+ Hæð“ (484) bauð
 * „Tóma hæð“ án nafns og án teikningar, og hún vistaðist ekki fyrr en ýtt var á
 * Vista. Á síma (564) var takkinn falinn nema í Verkfæra-ham.
 *
 * Nú: „Bæta við hæð“ í + valmyndinni. Notandinn gefur heiti (t.d. „3. hæð“,
 * „Kjallari“, „Ris“) og festir teikningu — blað úr skjalasafninu (374, teikn-listi
 * / teikn-mynd) eða mynd/PDF eins og „Hlaða upp“ (480). Hæðin bætist aftast í
 * teikning_bord.haedir og vistast um TeiknVistun.skrifa. Merki, veggir og
 * teikningar hinna hæðanna eru skrifuð aftur óbreytt ef samstilling snerti þau.
 * Sama valmynd: endurnefna og færa upp/niður.
 * ========================================================================== */
(() => {
  if (window.TeiknNyHaed) return;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const segja = (t, villa) => { try { if (window.showToast) showToast(t, !!villa); else if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };
  const modal = () => document.getElementById('modal-floorplan');

  function tillagaNafns(nofn) {
    const listi = Array.isArray(nofn) ? nofn : [];
    let haest = 0;
    listi.forEach(n => {
      const m = String(n || '').trim().match(/^(\d{1,2})\s*\.?\s*hæð$/i);
      if (m) haest = Math.max(haest, +m[1]);
    });
    if (!haest) return (listi.length + 1) + '. hæð';
    return (haest + 1) + '. hæð';
  }

  function nyHaedHluti(nafn, id) {
    const n = String(nafn || '').trim().slice(0, 40) || 'Ný hæð';
    return {
      id: id || ('h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)),
      nafn: n,
      image_url: null,
      markers: [],
      skurdur: null,
      veggir: [],
      pdfVeggir: []
    };
  }

  // Nýtt fylki, sömu hlutir. Nýja hæðin er afrit aftast — hinar standa.
  function baetaVid(haedir, haed) {
    const ut = (Array.isArray(haedir) ? haedir : []).slice();
    ut.push(haed);
    return ut;
  }

  // Sömu hlutir, ný röð. Vísirinn fylgir hæðinni sem færðist.
  function faera(haedir, index, delta) {
    const ut = (Array.isArray(haedir) ? haedir : []).slice();
    const i = index | 0;
    const j = i + (delta < 0 ? -1 : 1);
    if (i < 0 || i >= ut.length || j < 0 || j >= ut.length) return { haedir: ut, index: i < 0 ? 0 : i };
    const h = ut[i];
    ut.splice(i, 1);
    ut.splice(j, 0, h);
    return { haedir: ut, index: j };
  }

  const SNERTI = ['nafn', 'image_url', 'markers', 'skurdur', 'veggir', 'pdfVeggir', 'veggjaLinur', 'vinnumynd', 'leidrett', 'eldVal', 'uppruni', 'frum', 'syn', 'sjalf', 'thett', 'pdfFlokkar'];
  function fingrafar(h) {
    const o = {};
    SNERTI.forEach(k => { if (h && h[k] !== undefined) o[k] = h[k]; });
    try { return JSON.stringify(o); } catch (_) { return ''; }
  }

  function still() {
    if (document.getElementById('t565-css')) return;
    const st = document.createElement('style'); st.id = 't565-css';
    st.textContent = '' +
      // + takkinn á síma: sýnilegur í öllum hömum og festur hægra megin í flipalínunni
      '#modal-floorplan.fp-simi #fp-main > #fp-haedir > button[data-h="ny"]{display:inline-flex!important;position:sticky;right:0;z-index:2}' +
      '#fp-nyh{position:absolute;inset:0;z-index:96;background:rgba(0,0,0,.62);display:flex;align-items:flex-end;justify-content:center;padding:12px}' +
      '@media (min-width:720px){#fp-nyh{align-items:center}}' +
      '#fp-nyh .k{width:min(480px,100%);max-height:min(92vh,640px);overflow:auto;padding:16px 16px 14px;border-radius:14px;background:#1b1916;border:1px solid rgba(255,255,255,.22);color:#f1ede4;font:500 14px/1.45 system-ui,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,.6)}' +
      '#fp-nyh h3{margin:0 0 6px;font:700 18px "Playfair Display",Georgia,serif;color:#fff}' +
      '#fp-nyh p{margin:0 0 12px;color:#c9c3b3;font-size:13px}' +
      '#fp-nyh label{display:block;font:700 12px system-ui;letter-spacing:.04em;text-transform:uppercase;color:#c9c3b3;margin:0 0 10px}' +
      '#fp-nyh input{display:block;width:100%;box-sizing:border-box;height:46px;margin-top:6px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:#fff;font:600 16px system-ui,sans-serif}' +
      '#fp-nyh .chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}' +
      '#fp-nyh .chips button{height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.06);color:#f1ede4;font:700 13px system-ui;cursor:pointer}' +
      '#fp-nyh .b{display:flex;flex-direction:column;gap:8px}' +
      '#fp-nyh .b button{min-height:46px;width:100%;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);color:#f1ede4;font:700 14px system-ui;cursor:pointer}' +
      '#fp-nyh .b button.ok{background:#c9a54a;border-color:#c9a54a;color:#14120f}' +
      '#fp-nyh .b button.haetta{background:transparent;color:#c9c3b3}' +
      '@media (min-width:720px){#fp-nyh .b{flex-direction:row;flex-wrap:wrap;justify-content:flex-end}#fp-nyh .b button,#fp-nyh .b label.ok{width:auto}}';
    (document.head || document.documentElement).appendChild(st);
  }

  function nofnNu() {
    try { return ((window.TeiknBord && TeiknBord.haedir && TeiknBord.haedir()) || []).map(h => h && h.nafn); }
    catch (_) { return []; }
  }

  function loka() {
    const d = document.getElementById('fp-nyh');
    if (d) d.remove();
    document.removeEventListener('keydown', aEsc, true);
  }
  function aEsc(ev) { if (ev.key === 'Escape') { ev.stopPropagation(); loka(); } }

  function gluggi(html) {
    const m = modal(); if (!m) return null;
    still(); loka();
    const d = document.createElement('div'); d.id = 'fp-nyh';
    d.innerHTML = '<div class="k" role="dialog" aria-modal="true">' + html + '</div>';
    d.addEventListener('click', ev => { if (ev.target === d) loka(); });
    ['pointerdown', 'mousedown'].forEach(ev => d.addEventListener(ev, e => e.stopPropagation()));
    m.appendChild(d);
    document.addEventListener('keydown', aEsc, true);
    const inp = d.querySelector('input');
    if (inp) { setTimeout(() => { try { inp.focus(); inp.select(); } catch (_) {} }, 30); }
    return d;
  }

  function nafnIReit(d, fallback) {
    const inp = d && d.querySelector('#fp-nyh-nafn');
    const n = inp && String(inp.value || '').trim();
    return (n || fallback || 'Ný hæð').slice(0, 40);
  }

  // Skrifar hæðirnar eins og þær standa. Hæðir aðrar en sú virka eru settar aftur
  // ef samstillingin breytti merkjum þeirra, teikningu eða veggjum.
  async function vista() {
    const TB = window.TeiknBord, TV = window.TeiknVistun, FP = window.FloorPlan;
    if (!TB || !TB.haedir || !TB.samstilla || !TV || !TV.skrifa || !FP || !FP.companyId) return { error: new Error('teikningaborðið er ekki tilbúið') };
    const hs0 = TB.haedir();
    const virk = typeof TB.virk === 'function' ? TB.virk() : 0;
    const virkId = hs0[virk] && hs0[virk].id;
    const adrir = hs0.filter(h => h && h.id !== virkId).map(h => ({ h, fp: fingrafar(h) }));
    try { TB.samstilla(); } catch (_) {}
    adrir.forEach(({ h, fp }) => {
      if (!fp || fingrafar(h) === fp) return;
      let back;
      try { back = JSON.parse(fp); } catch (_) { return; }
      SNERTI.forEach(k => { if (Object.prototype.hasOwnProperty.call(back, k)) h[k] = back[k]; else delete h[k]; });
    });
    const hs = TB.haedir();
    let gogn;
    try { gogn = JSON.parse(JSON.stringify(hs, (k, v) => (k === 'pdfReynt' ? undefined : v))); }
    catch (_) { return { error: new Error('náði ekki að lesa hæðirnar') }; }
    if (gogn.some(h => h && /^(blob|data):/i.test(String(h.image_url || '')))) {
      return { error: new Error('teikningin er enn aðeins í þessum vafra — hladdu henni upp eða sæktu hana úr skjalasafninu') };
    }
    const r = await TV.skrifa(FP.companyId, {
      company_id: FP.companyId,
      markers: (gogn[0] && gogn[0].markers) || [],
      image_url: (gogn[0] && gogn[0].image_url) || null,
      haedir: gogn,
      updated_at: new Date().toISOString()
    });
    return r || { error: null };
  }

  function stofna(nafn) {
    const TB = window.TeiknBord;
    if (!TB || typeof TB.nyHaed !== 'function') { segja('Teikningaborðið er ekki tilbúið — lokaðu glugganum og opnaðu hann aftur.', true); return null; }
    const h = TB.nyHaed(nafn);
    if (h && nafn && h.nafn !== nafn && typeof TB.setjaNafn === 'function') TB.setjaNafn(nafn);
    return h;
  }

  function haedMedId(id) {
    try { return ((window.TeiknBord && TeiknBord.haedir && TeiknBord.haedir()) || []).find(x => x && x.id === id) || null; }
    catch (_) { return null; }
  }
  function myndKominn(h) {
    const u = h && h.image_url;
    return !!(u && !/^(blob|data):/i.test(String(u)));
  }
  // Eitt skrif, eftir að teikningin er komin eða glugginn lokast. Tvö skrif í einu gátu
  // látið tómu hæðina skrifa yfir teikninguna sem var að lenda.
  function vaktaOgVista(id, nafn) {
    const t0 = Date.now();
    let sedd = false;
    const tick = async () => {
      const h = haedMedId(id);
      if (!h) return;
      const yfir = document.getElementById('fp-teikn-yfir');
      const opin = !!(yfir && getComputedStyle(yfir).display !== 'none');
      if (opin) sedd = true;
      if (myndKominn(h)) {
        await vistaHaed(h, '✓ Teikning fest á „' + (h.nafn || nafn) + '“.');
        return;
      }
      if (sedd && !opin) {
        await vistaHaed(h, '✓ „' + (h.nafn || nafn) + '“ bætt við. Engin teikning valin — þú getur fest hana síðar.');
        return;
      }
      if (!sedd && Date.now() - t0 > 8000) {
        await vistaHaed(h, '✓ „' + (h.nafn || nafn) + '“ bætt við.');
        return;
      }
      if (Date.now() - t0 > 120000) {
        await vistaHaed(h, '✓ „' + (h.nafn || nafn) + '“ bætt við.');
        return;
      }
      setTimeout(tick, 400);
    };
    setTimeout(tick, 400);
  }

  async function vistaHaed(h, texti) {
    const r = await vista();
    if (r && r.error) segja('⚠ ' + (h && h.nafn ? '„' + h.nafn + '“ ' : '') + 'vistaðist ekki: ' + (r.error.message || r.error), true);
    else segja(texti || ('✓ „' + ((h && h.nafn) || 'Hæð') + '“ vistuð.'));
    return r;
  }

  function opnaSafn(h) {
    const b = document.querySelector('#modal-floorplan .fp-saekja-btn');
    if (!b) { segja('Sækja úr skjalasafni er ekki tiltækt — hladdu upp mynd eða PDF.', true); return false; }
    b.click();
    if (h && h.id) vaktaOgVista(h.id, h.nafn);
    return true;
  }

  function opnaUpp(h, fileInput) {
    if (window.TeiknHladaUpp && typeof TeiknHladaUpp.hladaUpp === 'function' && fileInput && fileInput.files && fileInput.files[0]) {
      const p = TeiknHladaUpp.hladaUpp(fileInput, () => segja('Gat ekki lesið skrána.', true));
      Promise.resolve(p).then(() => {
        const cur = haedMedId(h && h.id);
        if (myndKominn(cur)) return;
        return vistaHaed(h, '✓ „' + ((cur && cur.nafn) || (h && h.nafn) || 'Hæð') + '“ bætt við. Teikningin náðist ekki — reyndu aftur.');
      }, () => vistaHaed(h, '✓ „' + (h && h.nafn) + '“ bætt við. Teikningin náðist ekki — reyndu aftur.'));
      return;
    }
    const lab = [...document.querySelectorAll('#modal-floorplan label.btn')].find(l => /Hlaða upp/.test(l.textContent || ''));
    const inn = lab && lab.querySelector('input[type=file]');
    if (inn) { if (h && h.id) vaktaOgVista(h.id, h.nafn); inn.click(); return; }
    segja('Hlaða upp er ekki tiltækt í þessum glugga.', true);
    if (h) vistaHaed(h);
  }

  function opna() {
    if (!modal()) { segja('Opnaðu teikningu fyrst.', true); return; }
    const tillaga = tillagaNafns(nofnNu());
    const chips = ['Kjallari', '1. hæð', '2. hæð', '3. hæð', 'Ris'].filter((x, i, a) => a.indexOf(x) === i);
    if (chips.indexOf(tillaga) < 0) chips.unshift(tillaga);
    const d = gluggi(
      '<h3>Bæta við hæð</h3>' +
      '<p>Hæðin bætist aftast og vistast strax. Merki og teikningar hinna hæðanna standa.</p>' +
      '<label>Heiti<input id="fp-nyh-nafn" maxlength="40" autocomplete="off" enterkeyhint="done" value="' + esc(tillaga) + '" placeholder="t.d. 3. hæð, Kjallari, Ris"></label>' +
      '<div class="chips">' + chips.map(c => '<button type="button" data-chip="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>' +
      '<div class="b">' +
        '<button type="button" class="ok" data-a="safn">Velja úr skjalasafni</button>' +
        '<label class="ok" style="display:flex;align-items:center;justify-content:center;min-height:46px;margin:0;padding:0 14px;border-radius:10px;background:#c9a54a;border:1px solid #c9a54a;color:#14120f;font:700 14px system-ui;text-transform:none;letter-spacing:0;cursor:pointer">Hlaða upp mynd eða PDF<input id="fp-nyh-file" type="file" accept="image/*,application/pdf" style="display:none"></label>' +
        '<button type="button" data-a="tom">Vista án teikningar</button>' +
        '<button type="button" class="haetta" data-a="haetta">Hætta við</button>' +
      '</div>'
    );
    if (!d) return;
    d.addEventListener('click', ev => {
      const chip = ev.target.closest('[data-chip]');
      if (chip) {
        const inp = d.querySelector('#fp-nyh-nafn');
        if (inp) { inp.value = chip.getAttribute('data-chip') || ''; inp.focus(); }
        return;
      }
      const b = ev.target.closest('button[data-a]'); if (!b) return;
      const a = b.getAttribute('data-a');
      if (a === 'haetta') { loka(); return; }
      const nafn = nafnIReit(d, tillaga);
      if (a === 'tom') {
        loka();
        const h = stofna(nafn);
        if (h) vistaHaed(h, '✓ „' + h.nafn + '“ bætt við. Þú getur fest teikningu á hana síðar.');
        return;
      }
      if (a === 'safn') {
        if (!document.querySelector('#modal-floorplan .fp-saekja-btn')) { segja('Sækja úr skjalasafni er ekki tiltækt — hladdu upp mynd eða PDF.', true); return; }
        loka();
        const h = stofna(nafn);
        if (!h) return;
        segja('✓ „' + h.nafn + '“ — veldu blað úr skjalasafninu. Hún vistast þegar þú velur eða lokar.');
        opnaSafn(h);
      }
    });
    const file = d.querySelector('#fp-nyh-file');
    if (file) file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      const nafn = nafnIReit(d, tillaga);
      const stub = { files: [f], value: '' };
      loka();
      const h = stofna(nafn);
      if (!h) return;
      opnaUpp(h, stub);
    });
  }

  function endurnefna() {
    const TB = window.TeiknBord;
    if (!TB || !TB.haedir) { segja('Teikningaborðið er ekki tilbúið.', true); return; }
    const hs = TB.haedir();
    const h = hs[typeof TB.virk === 'function' ? TB.virk() : 0];
    if (!h) return;
    const d = gluggi(
      '<h3>Endurnefna hæð</h3>' +
      '<p>Teikning og merki standa. Aðeins heitið breytist.</p>' +
      '<label>Heiti<input id="fp-nyh-nafn" maxlength="40" autocomplete="off" value="' + esc(h.nafn || '') + '"></label>' +
      '<div class="b"><button type="button" class="ok" data-a="vista">Vista heiti</button><button type="button" class="haetta" data-a="haetta">Hætta við</button></div>'
    );
    if (!d) return;
    d.addEventListener('click', async ev => {
      const b = ev.target.closest('button[data-a]'); if (!b) return;
      if (b.getAttribute('data-a') === 'haetta') { loka(); return; }
      const nafn = nafnIReit(d, h.nafn);
      loka();
      let breytt = false;
      if (typeof TB.setjaNafn === 'function') breytt = TB.setjaNafn(nafn);
      else if (nafn && nafn !== h.nafn) { h.nafn = nafn; breytt = true; }
      if (!breytt) return;
      await vistaHaed(h, '✓ Hæðin heitir nú „' + nafn + '“.');
    });
  }

  async function faeraHaedUi(delta) {
    const TB = window.TeiknBord;
    if (!TB || typeof TB.faeraHaed !== 'function') { segja('Ekki hægt að færa hæðina — endurhladdu síðuna.', true); return; }
    const ok = TB.faeraHaed(delta);
    if (!ok) { segja(delta < 0 ? 'Hæðin er þegar efst.' : 'Hæðin er þegar neðst.'); return; }
    await vistaHaed(null, delta < 0 ? '✓ Hæð færð upp.' : '✓ Hæð færð niður.');
  }

  window.TeiknNyHaed = {
    tillagaNafns,
    nyHaedHluti,
    baetaVid,
    faeraRod: faera,
    fingrafar,
    vista,
    opna,
    endurnefna,
    faera: faeraHaedUi
  };
})();
