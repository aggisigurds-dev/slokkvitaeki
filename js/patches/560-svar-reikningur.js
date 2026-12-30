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
      .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status)); rec.stada = 'klar'; rec.gogn = j; undirbua(t, j); })
      .catch(e => { rec.stada = 'villa'; rec.villa = (e && e.message) || String(e); })
      .finally(() => { rec.kl = Date.now(); teikna(); });
    return rec;
  }

  const slodAf = r => r.pdf || (r.driveId ? 'https://drive.google.com/file/d/' + encodeURIComponent(r.driveId) + '/view' : '');
  // `bord` = hamurinn á tölvuborðinu (data-t5="tp-…"), annars símasíðan (data-tp).
  const takki = (bord, a, k, num, texti, klasi) => '<button type="button" class="' + (bord ? 'btn iv sm ' : '') + (klasi || '') + '" data-' + (bord ? 't5="tp-' : 'tp="') + a + '"' +
    ' data-v="' + esc(k) + '" data-k="' + esc(k) + '" data-num="' + esc(num || '') + '">' + texti + '</button>';
  const pdfTakki = (t, r, bord) => { const slod = slodAf(r); return slod ? '<a class="' + (bord ? 'btn iv sm' : '') + '" href="' + esc(slod) + '" target="_blank" rel="noopener">PDF</a>' : takki(bord, 'rk-skoda', t.k, r.num, 'PDF'); };

  // Ein lína á reikning (Agnar 12.12.2026: „Of stort"): númer · upphæð, takkarnir til hliðar, skýringin undir.
  function rod(t, r, bord) {
    const merki = r.passar === 'naerri' ? 'munar ' + r.munur + ' kr' : r.passar === 'laegri' ? r.munur + ' kr lægri en í póstinum' : '';
    const v = valid.get(t.k), fylgir = !!v && v.num === r.num;
    const undir = [dags(r.dags), r.greitt ? 'greitt' : '', merki, r.lysing].filter(Boolean).join(' · ');
    return '<div class="rk-rod' + (r.passar ? ' _passar' : '') + '"><div class="rk-l1"><span><strong>' + esc(r.num) + '</strong> ' + krona(r.kr) + ' kr</span>' +
      '<span class="rk-tk">' + pdfTakki(t, r, bord) + (fylgir ? '' : takki(bord, 'rk-svara', t.k, r.num, 'Velja', '_graen')) + '</span></div>' +
      (undir ? '<small>' + esc(undir) + (fylgir ? ' · fylgir svarinu' : '') + '</small>' : '') + '</div>';
  }

  function blokk(t, bord) {
    if (!t || !t.sidastaInn || !t.sidastaInn.id || !spyr(t)) return '';
    const rec = saekja(t);
    const kassi = (haus, inni) => '<div class="tp-kassi rk"><b>' + haus + '</b>' + inni + '</div>';
    if (!rec.gogn) {
      if (rec.stada === 'villa') return kassi('Reikningar', '<small>' + esc(rec.villa) + '</small> ' + takki(bord, 'rk-aftur', t.k, '', 'Reyna aftur', 'rk-meira'));
      return kassi('Reikningar', '<small>Leita að reikningnum…</small>');
    }
    const allir = rec.gogn.reikningar || [];
    if (!allir.length) return kassi('Reikningar', '<small>Enginn reikningur fannst á ' + esc((rec.gogn.kts || []).join(', ') || 'þennan sendanda') + '.</small>');
    const passa = allir.filter(r => r.passar);
    const fremst = passa.length ? passa : allir.slice(0, 3);
    const hinir = allir.filter(r => fremst.indexOf(r) < 0);
    const opid = fleiri.has(t.k);
    return kassi(passa.length ? 'Reikningurinn sem spurt er um' : 'Enginn passar · nýjustu reikningar',
      fremst.map(r => rod(t, r, bord)).join('') +
      (hinir.length ? takki(bord, 'rk-fleiri', t.k, '', (opid ? 'Fela aðra' : 'Aðrir reikningar (' + hinir.length + ')'), 'rk-meira') + (opid ? hinir.map(r => rod(t, r, bord)).join('') : '') : ''));
  }

  // Reikningurinn sem skjal: línur og samtala, svo sjá megi hvað var rukkað án þess að opna PDF-ið.
  function skjal(t) {
    const v = valid.get(t.k), r = v && finnaRod(t, v.num);
    if (!r) return '';
    const l = (r.linur || []).map(x => '<div class="rk-s-l"><span>' + (x.qty > 1 ? x.qty + ' × ' : '') + esc(x.texti) + '</span><span>' + (x.kr == null ? '' : krona(x.kr) + ' kr') + '</span></div>').join('');
    return '<div class="rk-skjal"><div class="rk-s-haus"><span><strong>Reikningur ' + esc(r.num) + '</strong><small>' + esc(dags(r.dags)) + (r.greitt ? ' · greitt' : '') + '</small></span>' +
      '<span class="rk-tk">' + pdfTakki(t, r, false) + takki(false, 'rk-taka', t.k, r.num, 'Taka út') + '</span></div>' + l +
      '<div class="rk-s-l rk-s-samt"><span>Samtals með vsk</span><span>' + krona(r.kr) + ' kr</span></div>' +
      (r.passar === 'naerri' ? '<small>Upphæðinni í póstinum munar ' + r.munur + ' kr.</small>' : '') + '</div>';
  }
  // Á pósturinn heima á einum heilum skjá? Já þegar hann spyr um reikning og einhver finnst (eða er enn verið að leita).
  function einnSkjar(t) {
    if (!t || !t.sidastaInn || !t.sidastaInn.id || !spyr(t)) return false;
    if (valid.has(t.k)) return true;
    const rec = saekja(t);
    return !rec.gogn ? rec.stada === 'saeki' : (rec.gogn.reikningar || []).some(r => r.passar);
  }

  function valinHtml(k, bord) {
    const v = valid.get(k);
    if (!v) return '';
    return '<div class="tp-vidh-box rk"><div class="rk-valinn"><span>📎 ' + esc(v.num) + '.pdf fylgir</span>' +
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

  // Staðlaða skjalanafnið (233 Skjalanafn): félag - kt - ár - R-númer - #staður.
  function skjalNafn(t, r) {
    const k = t.kunni || {};
    return window.Skjalanafn ? window.Skjalanafn.hreinsa(window.Skjalanafn.buaTil(k.nafn || 'Reikningur', k.kt || '', String(r.dags || '').slice(0, 4), r.num, k.coId)) : r.num + '.pdf';
  }
  // Festir reikninginn við svarið og fyllir textann. Eigin texti er aldrei yfirskrifaður.
  function festa(t, r, att) {
    const B = A(), fyrri = valid.get(t.k), nu = String(B.S.drog[t.k] || '').trim();
    valid.set(t.k, { num: r.num, att, slod: slodAf(r), texti: r.texti });
    if (!nu || (fyrri && nu === String(fyrri.texti).trim())) B.S.drog[t.k] = r.texti;
  }
  // Agnar 12.12.2026: „vantar svar" — sé reikningurinn ótvíræður stendur svarið tilbúið um leið og pósturinn er opnaður.
  function undirbua(t, gogn) {
    const B = A();
    if (!B || !gogn.sjalfval || t.svarad || !B.erGmail(t.account) || valid.has(t.k) || B.S.svarLokad[t.k] || String(B.S.drog[t.k] || '').trim()) return;
    const r = (gogn.reikningar || []).find(x => x.num === gogn.sjalfval);
    if (!r || (!r.pdf && !r.driveId)) return;
    const filename = skjalNafn(t, r);
    festa(t, r, r.pdf ? { filename, url: r.pdf } : { filename, driveId: r.driveId });
  }

  async function svara(t, num) {
    const B = A(), r = finnaRod(t, num);
    if (!B || !r) throw new Error('Reikningurinn fannst ekki — opnaðu póstinn aftur');
    const filename = skjalNafn(t, r);
    let att;
    if (r.pdf) att = { filename, url: r.pdf };
    else if (r.driveId) att = { filename, driveId: r.driveId };
    else {
      const content = await base64(await teiknaPdf(t, r));
      if (content.length < 256) throw new Error('PDF-ið teiknaðist tómt — ekkert hengt við');
      att = { filename, content };
    }
    festa(t, r, att);
    B.S.svarOpid = t.k; B.S.claudeOpid = null; delete B.S.svarLokad[t.k];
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
    if (a === 'rk-fleiri') { if (fleiri.has(k)) fleiri.delete(k); else fleiri.add(k); }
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
    st.textContent = '.tp-kassi.rk{padding:8px 9px}' +
      '.tp-kassi.rk .rk-rod{margin-top:6px;padding:6px 8px;border-radius:7px;border:1px solid rgba(20,24,34,.18);background:#fff;color:#1f2530}' +
      '.tp-kassi.rk .rk-rod._passar{border-color:#8a6218;background:#fbf3dd}' +
      '.tp-kassi.rk .rk-l1{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:14px;line-height:1.3}' +
      '.tp-kassi.rk .rk-l1 strong{display:inline-block}' +
      '.tp-kassi.rk .rk-tk{display:flex;gap:6px;margin-left:auto}' +
      '.tp-kassi.rk .rk-tk a,.tp-kassi.rk .rk-tk button,.tp-kassi.rk .rk-meira{display:inline-flex;align-items:center;justify-content:center;min-height:40px;min-width:56px;padding:0 10px;border-radius:7px;border:1px solid rgba(20,24,34,.3);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;font-size:13px;font-weight:700;line-height:1;text-decoration:none;cursor:pointer;white-space:nowrap}' +
      '.tp-kassi.rk .rk-tk button._graen{background:linear-gradient(180deg,#2d8a4e,#1f6b3c);border-color:#0b3519;color:#fff}' +
      '.tp-kassi.rk .rk-meira{margin-top:6px}' +
      '.tp-kassi.rk small{display:block;font-size:12px;line-height:1.35;color:#3a4250;margin-top:3px}' +
      '#view-tolvupostar .rk-skjal{background:#fff;border:1px solid #8a6218;border-radius:9px;padding:6px 10px;color:#1f2530}' +
      '#view-tolvupostar .rk-s-haus{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px}' +
      '#view-tolvupostar .rk-s-haus strong{display:block}#view-tolvupostar .rk-skjal small{display:block;font-size:11.5px;line-height:1.35;color:#3a4250}' +
      '#view-tolvupostar .rk-skjal .rk-tk{display:flex;gap:6px}' +
      '#view-tolvupostar .rk-skjal .rk-tk a,#view-tolvupostar .rk-skjal .rk-tk button{display:inline-flex;align-items:center;justify-content:center;min-height:40px;min-width:52px;padding:0 10px;border-radius:7px;border:1px solid rgba(20,24,34,.3);background:linear-gradient(180deg,#fdfdfe,#e3e7ee);color:#1f2530;font-size:12.5px;font-weight:700;text-decoration:none;white-space:nowrap}' +
      '#view-tolvupostar .rk-s-l{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;line-height:1.35;padding:2px 0;border-top:1px solid rgba(20,24,34,.08)}' +
      '#view-tolvupostar .rk-s-l span:last-child{white-space:nowrap}' +
      '#view-tolvupostar .rk-s-samt{font-weight:700;font-size:14px;border-top:1px solid rgba(20,24,34,.35)}' +
      '.tp-vidh-box.rk{margin:6px 0 0;padding:4px 8px}' +
      '.tp-vidh-box.rk .rk-valinn{display:flex;align-items:center;gap:10px}' +
      '.tp-vidh-box.rk .rk-valinn span{flex:1 1 auto;min-width:0;font-size:13px;font-weight:600;overflow-wrap:anywhere}' +
      '.tp-vidh-box.rk a{color:#1f6b3c;font-weight:700;font-size:13px;padding:11px 2px}' +
      '.tp-vidh-box.rk button{min-height:40px;padding:0 10px;border-radius:7px;border:1px solid rgba(20,24,34,.3);background:#fff;color:#1f2530;font-size:13px;font-weight:700;white-space:nowrap}';
    document.head.appendChild(st);
  }
  css();

  window.SvarReikningur = { tilbuid: k => valid.has(k), skjal, einnSkjar, blokk, valinHtml, vidhengi, hreinsa, fyrirDrog, smellur, spyr, version: '560' };
})();
