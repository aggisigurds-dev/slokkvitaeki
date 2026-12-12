/* === SVAR MEÐ REIKNINGI (560) — 12.12.2026 =====================================
 *
 * Agnar (skjámyndir úr Þjónustuborðs-appinu): „Þad er ekkert sem hjalpar mer ad svara svona skilabodum. Þarf ad sja
 * reikninginn og senda". Póstur sem spyr um reikning sýnir nú reikninginn í sjálfu spjaldinu (Tölvupóstar, sími og borð):
 * númer, upphæð, fyrir hvað, „Skoða PDF" og „Svara með reikningnum" — sem fyllir svarið og hengir PDF-ið við.
 *
 * Leitin er á þjóninum (/api/svar-reikningar → _svar-reikningur.cjs, sama og sjálfvirku drögin). Hér er aðeins sýnin og
 * valið. SENDIR EKKERT SJÁLFT: sendingin er óbreytt leið 448 (athugar hvort búið sé að svara, spyr um staðfestingu).
 * ========================================================================== */
(() => {
  if (window.SvarReikningur) return;
  const sott = new Map();    // digest_id → { stada:'saeki'|'klar'|'villa', gogn, villa, kl }
  const valid = new Map();   // þráður → { num, att, slod, texti }
  const fleiri = new Set();  // þræðir þar sem „sýna fleiri" er opið
  const A = () => window.Tolvupostar;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const krona = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dags = d => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(d || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  const spyr = t => /reikning|kr[öa]fu|krafa|heimabank|grei[ðd]sl|innheimt|R-\d{6}/i.test([t.efni, t.sidastaInn && t.sidastaInn.snippet, t.sidastaInn && t.sidastaInn.body_preview].join(' '));
  const teikna = () => { const B = A(); if (B && B.teikna) B.teikna(); };

  function saekja(t) {
    const id = t.sidastaInn.id, fyrir = sott.get(id);
    if (fyrir && (fyrir.stada === 'saeki' || Date.now() - fyrir.kl < 300000)) return fyrir;
    const rec = { stada: 'saeki', gogn: fyrir && fyrir.gogn, kl: Date.now() };
    sott.set(id, rec);
    const co = t.kunni && t.kunni.coId ? '&fyrirtaeki_id=' + encodeURIComponent(t.kunni.coId) : '';
    fetch('/api/svar-reikningar?digest_id=' + encodeURIComponent(id) + co, { credentials: 'same-origin' })
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status)); rec.stada = 'klar'; rec.gogn = j; })
      .catch(e => { rec.stada = 'villa'; rec.villa = (e && e.message) || String(e); })
      .finally(() => { rec.kl = Date.now(); teikna(); });
    return rec;
  }

  const slodAf = r => r.pdf || (r.driveId ? 'https://drive.google.com/file/d/' + encodeURIComponent(r.driveId) + '/view' : '');
  // `bord` = hamurinn á tölvuborðinu (data-t5="tp-…"), annars símasíðan (data-tp).
  const takki = (bord, a, k, num, texti, klasi) => '<button type="button" ' + (bord ? 'data-t5="tp-' + a + '" class="btn iv sm' + (klasi ? ' tp-' + klasi.slice(1) : '') + '"' : 'data-tp="' + a + '" class="' + (klasi || '') + '"') +
    ' data-v="' + esc(k) + '" data-k="' + esc(k) + '" data-num="' + esc(num || '') + '">' + texti + '</button>';

  function rod(t, r, bord) {
    const merki = r.passar === 'numer' ? 'númerið er nefnt í póstinum' : r.passar === 'upphaed' ? 'sama upphæð' : r.passar === 'naerri' ? 'upphæðinni munar ' + r.munur + ' kr' : r.passar === 'laegri' ? r.munur + ' kr lægri en upphæðin í póstinum' : '';
    const slod = slodAf(r);
    return '<div class="rk-rod' + (r.passar ? ' _passar' : '') + '"><div class="rk-haus"><strong>' + esc(r.num) + '</strong><strong>' + krona(r.kr) + ' kr</strong></div>' +
      '<small>' + esc(dags(r.dags)) + (r.greitt ? ' · greitt' : '') + (merki ? ' · ' + esc(merki) : '') + '</small>' +
      (r.lysing ? '<small>' + esc(r.lysing) + '</small>' : '') +
      '<div class="tp-takkar">' +
        (slod ? '<a ' + (bord ? 'class="btn iv sm" ' : '') + 'href="' + esc(slod) + '" target="_blank" rel="noopener">Skoða PDF</a>' : takki(bord, 'rk-skoda', t.k, r.num, 'Skoða PDF')) +
        takki(bord, 'rk-svara', t.k, r.num, 'Svara með reikningnum', '_graen') +
      '</div></div>';
  }

  function blokk(t, bord) {
    if (!t || !t.sidastaInn || !t.sidastaInn.id || !spyr(t)) return '';
    const rec = saekja(t);
    const kassi = (haus, inni) => '<div class="tp-kassi rk"><b>' + haus + '</b>' + inni + '</div>';
    if (!rec.gogn) {
      if (rec.stada === 'villa') return kassi('Reikningar', '<small>' + esc(rec.villa) + '</small><div class="tp-takkar">' + takki(bord, 'rk-aftur', t.k, '', 'Reyna aftur') + '</div>');
      return kassi('Reikningar', '<small>Leita að reikningnum…</small>');
    }
    const allir = rec.gogn.reikningar || [];
    if (!allir.length) return kassi('Reikningar', '<small>Enginn reikningur fannst á ' + esc((rec.gogn.kts || []).join(', ') || 'þennan sendanda') + '.</small>');
    const passa = allir.filter(r => r.passar);
    const syna = fleiri.has(t.k) ? allir : (passa.length ? passa : allir.slice(0, 3));
    return kassi(passa.length ? 'Reikningurinn sem spurt er um' : 'Enginn passar við póstinn · nýjustu reikningar',
      syna.map(r => rod(t, r, bord)).join('') +
      (allir.length > syna.length ? '<div class="tp-takkar">' + takki(bord, 'rk-fleiri', t.k, '', 'Sýna fleiri (' + (allir.length - syna.length) + ')', '_breid') + '</div>' : ''));
  }

  function valinHtml(k, bord) {
    const v = valid.get(k);
    if (!v) return '';
    return '<div class="tp-vidh-box rk"><b>Reikningurinn fylgir svarinu</b><div class="rk-valinn"><span>' + esc(v.att.filename) + '</span>' +
      (v.slod ? '<a href="' + esc(v.slod) + '" target="_blank" rel="noopener">Skoða</a>' : '') +
      takki(bord, 'rk-taka', k, v.num, 'Taka út') + '</div></div>';
  }

  // Reikningur sem á ekkert vistað PDF: teiknaður úr sölunni (sama teiknari og sendiglugginn, 233).
  async function teiknaPdf(t, r) {
    const sb = window.DB && DB.sb;
    if (!sb || !r.saleId || !(window.UttektInvoicePdf && UttektInvoicePdf.buildInvoiceBlob)) throw new Error('PDF-ið af ' + r.num + ' er ekki til og ekki hægt að teikna það hér');
    const s = await sb.from('solur').select('*').eq('id', r.saleId).maybeSingle();
    if (s.error || !s.data) throw new Error('Salan ' + r.num + ' náðist ekki');
    let co = null;
    if (t.kunni && t.kunni.coId) co = (await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang').eq('id', t.kunni.coId).maybeSingle()).data;
    return UttektInvoicePdf.buildInvoiceBlob(s.data, co || { nafn: s.data.customer_nafn || '', kennitala: s.data.customer_kt || '', heimilisfang: '' });
  }
  const base64 = blob => new Promise((ok, nei) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.onerror = () => nei(f.error); f.readAsDataURL(blob); });

  const finnaRod = (t, num) => { const rec = sott.get(t.sidastaInn.id); return rec && rec.gogn && (rec.gogn.reikningar || []).find(r => r.num === num); };

  async function svara(t, num) {
    const B = A(), r = finnaRod(t, num);
    if (!B || !r) throw new Error('Reikningurinn fannst ekki — opnaðu póstinn aftur');
    // Staðlaða skjalanafnið (233 Skjalanafn): félag - kt - ár - R-númer - #staður.
    const k = t.kunni || {};
    const filename = window.Skjalanafn ? window.Skjalanafn.hreinsa(window.Skjalanafn.buaTil(k.nafn || 'Reikningur', k.kt || '', String(r.dags || '').slice(0, 4), r.num, k.coId)) : r.num + '.pdf';
    let att;
    if (r.pdf) att = { filename, url: r.pdf };
    else if (r.driveId) att = { filename, driveId: r.driveId };
    else {
      const content = await base64(await teiknaPdf(t, r));
      if (content.length < 256) throw new Error('PDF-ið teiknaðist tómt — ekkert hengt við');
      att = { filename, content };
    }
    const fyrri = valid.get(t.k), nu = String(B.S.drog[t.k] || '').trim();
    valid.set(t.k, { num: r.num, att, slod: slodAf(r), texti: r.texti });
    if (!nu || (fyrri && nu === String(fyrri.texti).trim())) B.S.drog[t.k] = r.texti;   // eigin texti er aldrei yfirskrifaður
    B.S.svarOpid = t.k; B.S.claudeOpid = null;
  }

  async function skoda(t, num) {
    const r = finnaRod(t, num);
    if (!r) return;
    const w = window.open('', '_blank');   // opnað í smellinum sjálfum, annars lokar vafrinn á það
    try { const u = URL.createObjectURL(await teiknaPdf(t, r)); if (w) w.location = u; else window.location = u; }
    catch (e) { if (w) w.close(); window.alert((e && e.message) || e); }
  }

  // Einn smellur-afgreiðari fyrir bæði viðmótin. Skilar true ef aðgerðin var hans.
  function smellur(a, k, num) {
    const B = A(), t = B && B.finna(k);
    if (!/^rk-/.test(a)) return false;
    if (!t) return true;
    if (a === 'rk-fleiri') fleiri.add(k);
    else if (a === 'rk-taka') valid.delete(k);
    else if (a === 'rk-aftur') sott.delete(t.sidastaInn.id);
    else if (a === 'rk-skoda') { skoda(t, num); return true; }
    else if (a === 'rk-svara') {
      svara(t, num).then(() => {
        teikna();
        // Niður að sendingartakkanum, svo næsta skref blasi við á síma.
        setTimeout(() => { const el = document.querySelector('#view-tolvupostar .tp-mal[data-k="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"] [data-tp="senda"]'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
      }).catch(e => window.alert((e && e.message) || e));
      return true;
    }
    teikna();
    return true;
  }

  const vidhengi = k => { const v = valid.get(k); return v ? [v.att] : []; };
  const hreinsa = k => { valid.delete(k); };
  const fyrirDrog = t => { const rec = t && t.sidastaInn && sott.get(t.sidastaInn.id); return ((rec && rec.gogn && rec.gogn.reikningar) || []).map(r => ({ num: r.num, date: dags(r.dags), samtals: r.kr, paid: r.greitt })); };

  function css() {
    if (document.getElementById('_rk560-css')) return;
    const st = document.createElement('style'); st.id = '_rk560-css';
    st.textContent = '.tp-kassi.rk .rk-rod{margin-top:8px;padding:9px 10px;border-radius:8px;border:1px solid rgba(20,24,34,.18);background:#fff;color:#1f2530}' +
      '.tp-kassi.rk .rk-rod._passar{border-color:#8a6218;background:#fbf3dd}' +
      '.tp-kassi.rk .rk-haus{display:flex;justify-content:space-between;gap:8px;font-size:16px}' +
      '.tp-kassi.rk small{display:block;font-size:12.5px;line-height:1.45;color:#3a4250;margin-top:2px}' +
      '.tp-kassi.rk .tp-takkar{margin-top:8px}' +
      '.tp-vidh-box.rk .rk-valinn{display:flex;flex-wrap:wrap;align-items:center;gap:8px}' +
      '.tp-vidh-box.rk .rk-valinn span{flex:1 1 100%;overflow-wrap:anywhere;font-weight:600}' +
      '.tp-vidh-box.rk a{color:#1f6b3c;font-weight:700;padding:10px 4px}' +
      '.tp-vidh-box.rk button{margin-left:auto;min-height:44px;padding:0 12px;border-radius:8px;border:1px solid rgba(20,24,34,.3);background:#fff;color:#1f2530;font-weight:700}';
    document.head.appendChild(st);
  }
  css();

  window.SvarReikningur = { blokk, valinHtml, vidhengi, hreinsa, fyrirDrog, smellur, spyr, version: '560' };
})();
