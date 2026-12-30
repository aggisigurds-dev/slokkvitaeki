/* === 577 PARA REIKNINGA — brunakerfi og slökkvikerfi: velja reikning, sjá hann, bera saman við skýrslu, staðfesta (16.12.2026) ===
 *
 * Verk 465953a4: „Velja einhvern reikning, sjá hann, bera saman við skýrslu, kennitala, ár, fjöldi tækja, og síðan staðfesta, á öllum
 * fyrirtækjum í fyrirtækjaþjónustu sem það er ekki búið að gera."
 *
 * Ein síða yfir öll kerfi í þjónustu: hver lína er félag + ár sem á ekki staðfest par. Smellur opnar samanburðinn: skýrslan og
 * reikningurinn hlið við hlið, kennitala · staður · ár · fjöldi, og „Staðfesta".
 *
 * SKRIFAR aðeins við smell á „Staðfesta":
 *   brunakerfi   → document_pairs (service_type 'brunakerfi', status 'klarad', matched_by 'manual' — sama og „Tengja" í 199)
 *   slökkvikerfi → slokkvikerfi_skodanir.doc_id / sala_id (document_pairs leyfir ekki þá tegund)
 * og les röðina til baka áður en sagt er „staðfest". Enginn reikningur, skjal, kennitala eða verð breytist.
 *
 * View `view-para-reikninga`, slóð `#para-reikninga`. Public: window.ParaReikninga = { open, reload }.
 */
(() => {
  if (window.ParaReikninga) return;

  const KEY = 'para-reikninga';
  const VIEW_ID = 'view-' + KEY;
  const UPPHAFS_HASH = (location.hash || '').replace(/^#/, '');
  const SANS = '"IBM Plex Sans",system-ui,-apple-system,sans-serif';
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  const DISPLAY = '"Playfair Display",Georgia,serif';
  const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
  const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
  const GRAENN = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
  const HEITI = { brunakerfi: 'Brunakerfi', slokkvikerfi: 'Slökkvikerfi' };
  const STODUR = { stadfesta: 'Til að staðfesta', vantar_reikning: 'Vantar reikning', vantar_skyrslu: 'Vantar skýrslu', stadfest: 'Staðfest' };

  const state = { kerfi: 'allt', stada: 'stadfesta', leit: '', valin: null, rep: null, inv: null, armur: null };
  let _d = null, _hled = false, _villa = '';

  const CD_DALKAR = 'id,doc_type,year,doc_date,fyrirtaeki_id,invoice_number,amount,vidskiptategund,is_duplicate,storage_path,drive_file_id,customer_name';
  const SB = () => (window.DB && DB.sb) || null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tolur = s => String(s == null ? '' : s).replace(/\D/g, '');
  const ktSnid = k => { const d = tolur(k); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : (d || '—'); };
  const kr = n => (n == null || n === '' ? '—' : String(Math.round(+n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr');
  const dags = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(s || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : '—'; };
  const notandi = () => { try { return (window.Flokkun && Flokkun.notandi && Flokkun.notandi()) || (window.Auth && Auth.user && Auth.user.name) || 'Slökkvitæki'; } catch (_) { return 'Slökkvitæki'; } };

  function storageUrl(p) {
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, '');
    const s = String(p || '').replace(/^\/+/, ''); const i = s.indexOf('/');
    if (!base || i < 1) return '';
    return base + '/storage/v1/object/public/' + encodeURIComponent(s.slice(0, i)) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }
  const driveUrl = id => (id && String(id).indexOf('sb:') !== 0 ? 'https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(id) : '');

  async function allt(mk) {
    const ut = []; let fra = 0;
    for (;;) {
      const r = await mk().range(fra, fra + 999);
      if (r.error) throw r.error;
      const d = r.data || []; ut.push(...d);
      if (d.length < 1000) return ut;
      fra += 1000;
    }
  }
  async function iBunkum(listi, mk) {
    const ut = [];
    for (let i = 0; i < listi.length; i += 80) ut.push(...await allt(() => mk(listi.slice(i, i + 80))));
    return ut;
  }

  /* ── fjöldi búnaðar ───────────────────────────────────────────────────────── */
  function fjoldiSkyrslu(bunadur) {
    if (!Array.isArray(bunadur)) return null;
    const summa = re => bunadur.filter(b => re.test(String((b && b.label) || '')) && !(b && b.custom))
      .reduce((t, b) => t + (+b.iLagi || 0) + (+b.ekki || 0), 0);
    return { skynj: summa(/^(Reyk|Hita)skynj/i), hand: summa(/^Handboð/i), bjoll: summa(/^Bjöll/i) };
  }
  function fjoldiSolu(linur) {
    if (!Array.isArray(linur)) return null;
    const summa = re => linur.filter(l => re.test(String((l && l.desc) || ''))).reduce((t, l) => t + (+l.qty || 0), 0);
    const f = { skynj: summa(/^Skoðun á (reyk|hita)/i), hand: summa(/^Skoðun á handboð/i), bjoll: summa(/^Skoðun á bjöll/i) };
    return (f.skynj || f.hand || f.bjoll) ? f : null;
  }

  // Stólpi-númer (R-1…): kreditfærsla stendur í stolpi_reikningar (stada 'kreditfaert' eða kreditnóta sem vísar á númerið).
  async function stolpiKredit(sb, nrListi) {
    const t = [...new Set(nrListi.filter(n => /^R-1\d{5}$/.test(n)).map(n => n.slice(2)))], ut = new Set();
    if (!t.length) return ut;
    const SD = 'reikn_nr,tegund,stada,kredit_tengsl';
    const [a, b] = await Promise.all([
      iBunkum(t, h => sb.from('stolpi_reikningar').select(SD).in('reikn_nr', h).order('reikn_nr')),
      iBunkum(t, h => sb.from('stolpi_reikningar').select(SD).in('kredit_tengsl', h).order('reikn_nr'))]);
    a.forEach(x => { if (x.stada === 'kreditfaert' || x.tegund === 'kredit') ut.add('R-' + x.reikn_nr); });
    b.forEach(x => { if (x.tegund === 'kredit') ut.add('R-' + x.kredit_tengsl); });
    return ut;
  }

  /* ── gögn ─────────────────────────────────────────────────────────────────── */
  async function saekja() {
    if (!SB() && window.DB && DB.tilbuin) await DB.tilbuin();   // kaldræsing
    const sb = SB(); if (!sb) throw new Error('Engin tenging við gagnagrunn');
    const [thj, st, slk] = await Promise.all([
      allt(() => sb.from('thjonusta').select('fyrirtaeki_id').eq('kerfi', 'brunavidvorunarkerfi').eq('i_thjonustu', true).order('id')),
      sb.from('app_settings').select('bk:settings->brunakerfi_customers').eq('id', 1).maybeSingle(),
      allt(() => sb.from('slokkvikerfi').select('fyrirtaeki_id,i_thjonustu').order('id')),
    ]);
    if (st.error) throw st.error;
    const kerfi = { brunakerfi: new Set(thj.map(x => +x.fyrirtaeki_id)), slokkvikerfi: new Set(slk.filter(x => x.i_thjonustu).map(x => +x.fyrirtaeki_id)) };
    const kort = (st.data && st.data.bk) || {};
    Object.keys(kort).forEach(k => { if (/^\d+$/.test(k) && !(kort[k] && kort[k].removed)) kerfi.brunakerfi.add(+k); });
    const ids = [...new Set([...kerfi.brunakerfi, ...kerfi.slokkvikerfi])];
    if (!ids.length) return { radir: [], reikn: new Map(), felog: new Map() };

    const FD = 'id,nafn,kennitala,heimilisfang,customer_base_id,deleted_at';
    const thjon = await iBunkum(ids, h => sb.from('fyrirtaeki').select(FD).in('id', h).order('id'));
    // systkini á sömu kennitölu: reikningur getur hafa verið skráður á annan stað greiðandans
    const kts = [...new Set(thjon.map(f => f.kennitala).filter(k => tolur(k).length === 10 && tolur(k) !== '9999999999'))];
    const syst = kts.length ? await iBunkum(kts, h => sb.from('fyrirtaeki').select(FD).in('kennitala', h).order('id')) : [];
    const felog = new Map(); [...thjon, ...syst].forEach(f => { if (!f.deleted_at) felog.set(f.id, f); });
    const allIds = [...felog.keys()];

    const CD = CD_DALKAR;
    const [docs, solur, skyrslur, por, skodanir, linur] = await Promise.all([
      iBunkum(allIds, h => sb.from('customer_documents').select(CD).in('fyrirtaeki_id', h).in('doc_type', ['brunakerfi', 'slokkvikerfi', 'reikningur']).order('id')),
      iBunkum(allIds, h => sb.from('solur').select('id,num,status,source,customer_id,customer_nafn,customer_kt,samtals,linur,created_at,is_credit,credit_of,kredit_a').in('customer_id', h).order('id')),
      iBunkum(ids, h => sb.from('brunakerfi_skyrslur').select('id,fyrirtaeki_id,year,status,doc_id,bunadur:data->bunadur').in('fyrirtaeki_id', h).order('id')),
      iBunkum(ids, h => sb.from('document_pairs').select('id,fyrirtaeki_id,year,status,report_doc_id,invoice_doc_id,solur_id').eq('service_type', 'brunakerfi').in('fyrirtaeki_id', h).order('id')),
      iBunkum(ids, h => sb.from('slokkvikerfi_skodanir').select('id,fyrirtaeki_id,ar,status,doc_id,sala_id').in('fyrirtaeki_id', h).order('id')),
      allt(() => sb.from('reikningslinur').select('reikningur_nr,magn,lysing').or('lysing.ilike.%brunakerf%,lysing.ilike.%brunaviðv%').order('id')),
    ]);
    const einingar = {}; linur.forEach(l => { einingar[l.reikningur_nr] = (einingar[l.reikningur_nr] || 0) + (+l.magn || 0); });

    // reikningsafrit sem vantar (tvítök án staðar bera oft skrána sjálfa)
    const nrAllir = [...new Set(docs.filter(d => d.doc_type === 'reikningur' && d.invoice_number && (d.vidskiptategund === 'brunakerfi' || d.vidskiptategund === 'slokkvikerfi' || einingar[d.invoice_number])).map(d => d.invoice_number))];
    const [afrit, lestur] = await Promise.all([
      nrAllir.length ? iBunkum(nrAllir, h => sb.from('customer_documents').select(CD).eq('doc_type', 'reikningur').in('invoice_number', h).order('id')) : [],
      nrAllir.length ? iBunkum(nrAllir, h => sb.from('reikningslestur').select('reikningur_nr,kennitala,vegna,dags,kredit,vidskiptavinur').in('reikningur_nr', h).order('reikningur_nr')) : [],
    ]);
    const lest = new Map(lestur.map(r => [r.reikningur_nr, r]));
    const skred = await stolpiKredit(sb, nrAllir).catch(e => { try { console.warn('[577] stolpi_reikningar', e); } catch (_) {} return new Set(); });

    /* reikningar: einn á númer */
    const reikn = new Map();
    const fa = nr => { let r = reikn.get(nr); if (!r) { r = { nr, docs: [], sala: null, kerfi: null }; reikn.set(nr, r); } return r; };
    const sedd = new Set();
    [...docs.filter(d => d.doc_type === 'reikningur'), ...afrit].forEach(d => {
      if (!d.invoice_number || sedd.has(d.id)) return; sedd.add(d.id);
      fa(d.invoice_number).docs.push(d);
    });
    const kreditad = new Set(); solur.forEach(s => { if (s.status !== 'void') { if (s.credit_of) kreditad.add('id' + s.credit_of); if (s.kredit_a) kreditad.add(s.kredit_a); } });
    solur.forEach(s => {
      if (!s.num || s.status === 'void' || s.status === 'drog') return;
      if (s.source !== 'brunakerfi' && s.source !== 'slokkvikerfi' && !reikn.has(s.num)) return;
      const r = fa(s.num);
      r.sala = s;
      r.kredit = !!s.is_credit || kreditad.has('id' + s.id) || kreditad.has(s.num);
      if (s.source === 'slokkvikerfi' || s.source === 'brunakerfi') r.kerfi = s.source;
    });
    reikn.forEach(r => {
      const l = lest.get(r.nr) || null;
      const rod = r.docs.slice().sort((a, b) => (a.is_duplicate ? 1 : 0) - (b.is_duplicate ? 1 : 0)
        || (a.fyrirtaeki_id ? 0 : 1) - (b.fyrirtaeki_id ? 0 : 1)
        || (a.vidskiptategund === 'brunakerfi' || a.vidskiptategund === 'slokkvikerfi' ? 0 : 1) - (b.vidskiptategund === 'brunakerfi' || b.vidskiptategund === 'slokkvikerfi' ? 0 : 1) || a.id - b.id);
      const d = rod[0] || null;
      const med = rod.find(x => x.storage_path);
      r.doc = d;
      if (!r.kerfi) r.kerfi = rod.some(x => x.vidskiptategund === 'slokkvikerfi') ? 'slokkvikerfi' : (rod.some(x => x.vidskiptategund === 'brunakerfi') || einingar[r.nr] ? 'brunakerfi' : null);
      r.fid = r.sala ? +r.sala.customer_id : (d && d.fyrirtaeki_id ? +d.fyrirtaeki_id : null);
      r.dags = (l && l.dags) || (r.sala && r.sala.created_at) || (d && d.doc_date) || '';
      r.ar = +String(r.dags).slice(0, 4) || (d && +d.year) || null;
      r.upphaed = r.sala ? r.sala.samtals : (d ? d.amount : null);
      r.kt = (r.sala && r.sala.customer_kt) || (l && l.kennitala) || '';
      r.nafn = (r.sala && r.sala.customer_nafn) || (l && l.vidskiptavinur) || (d && d.customer_name) || '';
      r.vegna = (l && l.vegna) || '';
      r.einingar = einingar[r.nr] || null;
      r.fjoldi = r.sala ? fjoldiSolu(r.sala.linur) : null;
      r.skjalUpphaed = d && d.amount != null ? +d.amount : null;
      r.pdf = med ? storageUrl(med.storage_path) : '';
      r.drive = r.pdf ? '' : driveUrl((rod.find(x => x.drive_file_id) || {}).drive_file_id);
      if ((l && l.kredit) || skred.has(r.nr)) r.kredit = true;
    });

    /* skýrslur */
    const skj = new Map(docs.filter(d => d.doc_type !== 'reikningur').map(d => [d.id, d]));
    const appAf = new Map(); skyrslur.forEach(s => { if (s.doc_id) appAf.set(+s.doc_id, s); });
    const skyrslaLysing = d => {
      const a = appAf.get(d.id);
      return { id: d.id, ar: +d.year || (a && +a.year) || null, dags: d.doc_date, url: storageUrl(d.storage_path), drive: d.storage_path ? '' : driveUrl(d.drive_file_id), app: !!a, fjoldi: a ? fjoldiSkyrslu(a.bunadur) : null };
    };

    /* línur: félag + kerfi + ár */
    const radir = new Map();
    const rod = (k, fid, ar) => {
      const lykill = k + '|' + fid + '|' + ar;
      let r = radir.get(lykill);
      if (!r) { r = { lykill, kerfi: k, fid, ar, skyrslur: [], reikn: [], par: null }; radir.set(lykill, r); }
      return r;
    };
    ['brunakerfi', 'slokkvikerfi'].forEach(k => {
      kerfi[k].forEach(fid => {
        if (!felog.has(fid)) return;
        docs.forEach(d => { if (d.doc_type === k && !d.is_duplicate && +d.fyrirtaeki_id === fid && d.year) rod(k, fid, +d.year).skyrslur.push(skyrslaLysing(d)); });
        reikn.forEach(x => { if (x.kerfi === k && x.fid === fid && x.ar && !x.kredit) rod(k, fid, x.ar).reikn.push(x); });
      });
    });
    const bundnir = new Map();   // reikningur → hvar hann er þegar staðfestur
    const merkja = (k, fid, ar, docId, salaId) => {
      reikn.forEach(x => {
        if ((salaId && x.sala && x.sala.id === salaId) || (docId && x.docs.some(d => d.id === docId))) bundnir.set(k + '|' + x.nr, { fid, ar });
      });
    };
    por.forEach(p => {
      if (p.status !== 'klarad' || !(p.invoice_doc_id || p.solur_id)) return;
      merkja('brunakerfi', +p.fyrirtaeki_id, +p.year, p.invoice_doc_id, p.solur_id);
      if (!kerfi.brunakerfi.has(+p.fyrirtaeki_id) || !felog.has(+p.fyrirtaeki_id)) return;
      const r = rod('brunakerfi', +p.fyrirtaeki_id, +p.year);
      r.par = p;
    });
    skodanir.forEach(s => {
      if (!s.ar) return;
      const fid = +s.fyrirtaeki_id;
      if (s.sala_id) merkja('slokkvikerfi', fid, +s.ar, null, s.sala_id);
      if (!kerfi.slokkvikerfi.has(fid) || !felog.has(fid)) return;
      const r = radir.get('slokkvikerfi|' + fid + '|' + s.ar);
      if (!r) return;
      r.skodun = s;
      if (s.doc_id && s.sala_id) r.par = { status: 'klarad', report_doc_id: s.doc_id, solur_id: s.sala_id };
    });
    return { radir: [...radir.values()], reikn, felog, bundnir, skj };
  }

  const stadfest = r => !!(r.par && r.par.status === 'klarad' && r.par.report_doc_id && (r.par.invoice_doc_id || r.par.solur_id));

  // Kandídatar: sami staður eða sama kennitala, árið ± 1. Fremstir: sami staður og sama ár.
  function kandidatar(r) {
    const f = _d.felog.get(r.fid); const kt = tolur(f && f.kennitala);
    const ut = [];
    _d.reikn.forEach(x => {
      if (x.kredit || x.kerfi !== r.kerfi || !x.ar || Math.abs(x.ar - r.ar) > 1) return;
      const sami = x.fid === r.fid;
      const x_f = x.fid != null ? _d.felog.get(x.fid) : null;
      const samaKt = kt.length === 10 && (tolur(x.kt) === kt || tolur(x_f && x_f.kennitala) === kt);
      if (sami || samaKt) ut.push({ x, rod: (sami ? 0 : 2) + (x.ar === r.ar ? 0 : 1) });
    });
    return ut.sort((a, b) => a.rod - b.rod || String(b.x.dags).localeCompare(String(a.x.dags))).map(o => o.x);
  }
  const bundinnAnnad = (r, x) => { const b = _d.bundnir.get(r.kerfi + '|' + x.nr); return b && !(b.fid === r.fid && b.ar === r.ar) ? b : null; };

  function stada(r) {
    if (stadfest(r)) return 'stadfest';
    if (!r.skyrslur.length) return 'vantar_skyrslu';
    return kandidatar(r).some(x => x.ar === r.ar && !bundinnAnnad(r, x)) ? 'stadfesta' : 'vantar_reikning';
  }

  /* ── útlit ────────────────────────────────────────────────────────────────── */
  const V = '#' + VIEW_ID;
  const CSS = [
    V + '{min-height:100vh;background:#eef1f5;min-width:0;max-width:100%;box-sizing:border-box;padding:14px 14px 80px;font-family:' + SANS + ';color:#14161c}',
    V + ' .pr-rot{max-width:min(1500px,100%);margin:0 auto}',
    // þemareglan fyrir app-ham neglir width:100vw!important með þremur auðkennum (sjá 385) — auðkennið er því endurtekið
    'html.app-page-zoomed body.appmode ' + V + V + V + V + '.view.active,html.app-page-zoomed[data-viewmode="mobile"] ' + V + V + V + V + '.view.active{width:calc(100vw / var(--app-page-zoom))!important;max-width:calc(100vw / var(--app-page-zoom))!important}',
    V + ' .pr-haus{background:' + METAL + ';border-radius:14px;padding:16px 18px;color:#fff;display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end;justify-content:space-between}',
    V + ' .pr-haus h2{margin:0;font-family:' + DISPLAY + ';font-size:24px;color:#fff}',
    V + ' .pr-haus small{display:block;color:#fff;font:600 11px ' + MONO + ';letter-spacing:.12em;text-transform:uppercase;margin-bottom:4px}',
    V + ' .pr-tolur{display:flex;gap:8px;flex-wrap:wrap}',
    V + ' .pr-tala{background:' + SILVER + ';color:#14161c;border:1px solid #b9c0cc;border-radius:10px;padding:8px 14px;cursor:pointer;min-width:112px;text-align:left;min-height:44px}',
    V + ' .pr-tala b{display:block;font-family:' + DISPLAY + ';font-size:22px;line-height:1.1}',
    V + ' .pr-tala span{font-size:11.5px;font-weight:600}',
    V + ' .pr-tala.on{outline:2px solid #e2b64a;outline-offset:1px}',
    V + ' .pr-sia{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}',
    V + ' .pr-sia input,' + V + ' .pr-sia select,' + V + ' select.pr-val{min-height:44px;border:1px solid #b9c0cc;border-radius:9px;background:#fff;color:#14161c;font:500 14px ' + SANS + ';padding:0 10px;max-width:100%}',
    V + ' .pr-sia input{flex:1;min-width:190px}',
    V + ' .pr-lina{border:1px solid #cfd5df;border-radius:11px;background:#fff;margin-bottom:8px;overflow:hidden}',
    V + ' .pr-opna{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:12px;align-items:center;padding:11px 14px;background:none;border:0;cursor:pointer;text-align:left;font:inherit;color:#14161c;min-height:52px}',
    V + ' .pr-opna b{display:block;font-size:14.5px;overflow-wrap:anywhere}',
    V + ' .pr-opna em{display:block;font:500 12px ' + MONO + ';font-style:normal;color:#3d4453}',
    V + ' .pr-ar{font-family:' + DISPLAY + ';font-size:22px;font-weight:700}',
    V + ' .pr-merki{font:700 11px ' + SANS + ';border-radius:999px;padding:4px 10px;border:1px solid #b9c0cc;background:' + SILVER + ';white-space:nowrap}',
    V + ' .pr-merki.m-stadfesta{background:#fff3d1;border-color:#c99a2e}',
    V + ' .pr-merki.m-vantar_reikning,' + V + ' .pr-merki.m-vantar_skyrslu{background:#fde3e1;border-color:#b3443c}',
    V + ' .pr-merki.m-stadfest{background:#dcf2e3;border-color:#16783f}',
    V + ' .pr-inni{border-top:1px solid #cfd5df;padding:12px 14px;background:#f4f6f9}',
    V + ' .pr-tveir{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}',
    V + ' .pr-tveir h4{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between;gap:8px;align-items:center}',
    V + ' .pr-tveir h4 a{font-weight:700;color:#14161c;min-height:32px;display:inline-flex;align-items:center}',
    V + ' .pr-blad{width:100%;height:520px;border:1px solid #b9c0cc;border-radius:9px;background:#fff}',
    V + ' .pr-tomt{border:1px dashed #9aa3b2;border-radius:9px;padding:16px;background:#fff;font-size:13px;line-height:1.5}',
    V + ' table{width:100%!important;min-width:0!important;table-layout:fixed;border-collapse:collapse;font-size:13px;margin-top:10px;background:#fff}',
    V + ' th:first-child{width:26%}',
    V + ' .pr-r th:first-child,' + V + ' .pr-r th:last-child{width:auto}', V + ' .pr-r th:last-child{width:64px}',
    V + ' th,' + V + ' td{border:1px solid #d5dae3;padding:6px 8px;text-align:left;vertical-align:top;overflow-wrap:anywhere;white-space:normal!important;min-width:0!important;text-transform:none;letter-spacing:0}',
    V + ' th{background:#e9ecf2;font-weight:700}',
    V + ' td.ok{background:#dcf2e3}', V + ' td.nei{background:#fde3e1;font-weight:700}',
    V + ' .pr-takki{min-height:48px;border:0;border-radius:10px;background:' + GRAENN + ';color:#fff;font:700 15px ' + SANS + ';padding:0 22px;cursor:pointer;margin-top:12px}',
    V + ' .pr-takki[disabled]{opacity:.5;cursor:default}',
    V + ' .pr-athugid{margin:10px 0 0;padding:9px 12px;border-radius:9px;background:#fff3d1;border:1px solid #c99a2e;font-size:13px;line-height:1.5}',
    '@media (max-width:900px){' + V + ' .pr-tveir{grid-template-columns:minmax(0,1fr)}' + V + ' .pr-blad{height:420px}' + V + ' .pr-opna{grid-template-columns:minmax(0,1fr) auto}' + V + ' .pr-merki{grid-column:1/-1;justify-self:start}}'
  ].join('');

  function ensureView() {
    let v = document.getElementById(VIEW_ID);
    if (v) return v;
    v = document.createElement('div');
    v.id = VIEW_ID; v.className = 'view';
    v.innerHTML = '<style>' + CSS + '</style><div class="pr-rot"></div>';
    document.body.appendChild(v);
    v.addEventListener('click', smellur);
    v.addEventListener('change', breyting);
    v.addEventListener('input', e => { if (e.target.matches('[data-leit]')) { state.leit = e.target.value; teiknaLista(); } });
    return v;
  }

  function synilegar() {
    const q = state.leit.trim().toLowerCase(), qd = tolur(q);
    return _d.radir.filter(r => {
      if (state.kerfi !== 'allt' && r.kerfi !== state.kerfi) return false;
      if (r.lykill === state.valin) return true;          // opin lína hverfur ekki þótt staðan breytist
      if (r._stada !== state.stada) return false;
      if (!q) return true;
      const f = _d.felog.get(r.fid) || {};
      return String(f.nafn || '').toLowerCase().includes(q) || String(r.ar).includes(q) || (qd.length >= 4 && tolur(f.kennitala).includes(qd));
    }).sort((a, b) => String((_d.felog.get(a.fid) || {}).nafn).localeCompare(String((_d.felog.get(b.fid) || {}).nafn), 'is') || b.ar - a.ar);
  }

  function teikna() {
    const rot = ensureView().querySelector('.pr-rot');
    if (!_d) {
      rot.innerHTML = '<div class="pr-haus"><div><small>Brunakerfi og slökkvikerfi</small><h2>Para reikninga</h2></div></div>' +
        '<div class="pr-tomt" style="margin-top:12px">' + (_villa ? 'Náði ekki í gögnin: ' + esc(_villa) : 'Sæki skýrslur og reikninga…') + '</div>';
      return;
    }
    _d.radir.forEach(r => { r._stada = stada(r); });
    const iKerfi = _d.radir.filter(r => state.kerfi === 'allt' || r.kerfi === state.kerfi);
    const tala = s => iKerfi.filter(r => r._stada === s).length;
    rot.innerHTML =
      '<div class="pr-haus"><div><small>Brunakerfi og slökkvikerfi</small><h2>Para reikninga</h2></div><div class="pr-tolur">' +
      Object.keys(STODUR).map(s => '<button type="button" class="pr-tala' + (state.stada === s ? ' on' : '') + '" data-stada="' + s + '"><b>' + tala(s) + '</b><span>' + STODUR[s] + '</span></button>').join('') +
      '</div></div>' +
      '<div class="pr-sia"><input type="search" data-leit placeholder="Leita að félagi, kennitölu eða ári" value="' + esc(state.leit) + '">' +
      '<select data-kerfi aria-label="Kerfi"><option value="allt">Öll kerfi</option>' + Object.keys(HEITI).map(k => '<option value="' + k + '"' + (state.kerfi === k ? ' selected' : '') + '>' + HEITI[k] + '</option>').join('') + '</select></div>' +
      '<div class="pr-listi"></div>';
    teiknaLista();
  }

  function teiknaLista() {
    const l = ensureView().querySelector('.pr-listi'); if (!l || !_d) return;
    const radir = synilegar();
    l.innerHTML = radir.length ? radir.map(r => {
      const f = _d.felog.get(r.fid) || {};
      const opin = r.lykill === state.valin;
      return '<div class="pr-lina" data-lina="' + esc(r.lykill) + '"><button type="button" class="pr-opna" data-opna="' + esc(r.lykill) + '" aria-expanded="' + opin + '">' +
        '<span><b>' + esc(f.nafn || ('#' + r.fid)) + '</b><em>' + ktSnid(f.kennitala) + ' · ' + HEITI[r.kerfi] + ' · ' + r.skyrslur.length + ' skýrsla · ' + r.reikn.length + ' reikningur</em></span>' +
        '<span class="pr-ar">' + r.ar + '</span><span class="pr-merki m-' + r._stada + '">' + STODUR[r._stada] + '</span></button>' +
        (opin ? '<div class="pr-inni"></div>' : '') + '</div>';
    }).join('') : '<div class="pr-tomt">Ekkert í þessum flokki.</div>';
    if (state.valin) teiknaInni();
  }

  const valinRod = () => _d && _d.radir.find(r => r.lykill === state.valin);

  function samanburdur(r, s, x) {
    const f = _d.felog.get(r.fid) || {};
    const radir = [], athuga = [];
    const sella = (v, ok) => '<td' + (ok === true ? ' class="ok"' : ok === false ? ' class="nei"' : '') + '>' + v + '</td>';
    const lina = (heiti, a, b, ok) => radir.push('<tr><th>' + heiti + '</th><td>' + a + '</td>' + sella(b, ok) + '</tr>');
    const ktOk = x && tolur(x.kt).length === 10 ? tolur(x.kt) === tolur(f.kennitala) : null;
    lina('Kennitala', ktSnid(f.kennitala), x ? ktSnid(x.kt) : '—', ktOk);
    if (ktOk === false) athuga.push('Kennitalan á reikningnum er önnur en félagsins.');
    const x_f = x && x.fid != null ? _d.felog.get(x.fid) : null;
    const stadurOk = x ? (x.fid == null ? null : x.fid === r.fid) : null;
    lina('Staður', esc(f.nafn || '') + (f.heimilisfang ? '<br>' + esc(f.heimilisfang) : ''),
      x ? esc((x_f && x_f.nafn) || x.nafn || '—') + (x.vegna ? '<br>Vegna: ' + esc(x.vegna) : '') : '—', stadurOk);
    if (stadurOk === false) athuga.push('Reikningurinn er skráður á annan stað.');
    if (x && x.fid == null) athuga.push('Reikningurinn er ekki skráður á neinn stað' + (x.nafn ? '; á skjalinu stendur „' + esc(x.nafn) + '"' : '') + '. Athugaðu að hann tilheyri þessu félagi.');
    if (x && x.kredit) athuga.push('Reikningurinn er kreditfærður (eða er sjálfur kreditreikningur).');
    lina('Ár', String(s && s.ar || r.ar), x ? String(x.ar) + ' (' + dags(x.dags) + ')' : '—', x ? x.ar === (s && s.ar || r.ar) : null);
    if (x && x.ar !== r.ar) athuga.push('Reikningurinn er frá öðru ári en skýrslan.');
    const sf = s && s.fjoldi, xf = x && x.fjoldi;
    const enginn = 'ekki tölur í skjalinu — berðu saman hér að neðan';
    if (sf && xf) {
      [['skynj', 'Reyk- og hitaskynjarar'], ['hand', 'Handboðar'], ['bjoll', 'Bjöllur og sírenur']].forEach(k => {
        lina(k[1], String(sf[k[0]]), String(xf[k[0]]), sf[k[0]] === xf[k[0]]);
        if (sf[k[0]] !== xf[k[0]]) athuga.push(k[1] + ': skýrslan telur ' + sf[k[0]] + ', reikningurinn ' + xf[k[0]] + '.');
      });
    } else {
      lina('Fjöldi búnaðar', sf ? (sf.skynj + ' skynjarar · ' + sf.hand + ' handboðar · ' + sf.bjoll + ' bjöllur') : enginn,
        xf ? (xf.skynj + ' skynjarar · ' + xf.hand + ' handboðar · ' + xf.bjoll + ' bjöllur') : (x && x.einingar > 1 ? x.einingar + ' einingar' : (x ? enginn : '—')), null);
    }
    lina('Upphæð', '—', x ? kr(x.upphaed) : '—', null);
    if (x && x.sala && x.skjalUpphaed != null && Math.abs(x.skjalUpphaed - x.sala.samtals) > 2) athuga.push('Skjalið segir ' + kr(x.skjalUpphaed) + ' en salan í kerfinu ' + kr(x.sala.samtals) + '.');
    const b = x && bundinnAnnad(r, x);
    if (b) athuga.push('Reikningurinn er þegar staðfestur á ' + esc(((_d.felog.get(b.fid) || {}).nafn) || ('#' + b.fid)) + ' ' + b.ar + '.');
    return { html: '<table><thead><tr><th></th><th>Skýrsla / félag</th><th>Reikningur</th></tr></thead><tbody>' + radir.join('') + '</tbody></table>', athuga };
  }

  function skyrslaBlad(s) {
    if (!s) return '<div class="pr-tomt">Engin skýrsla er skráð fyrir þetta ár.</div>';
    const slod = s.url || s.drive;
    return '<h4><span>Skýrsla ' + (s.ar || '') + (s.dags ? ' · ' + dags(s.dags) : '') + '</span>' + (slod ? '<a href="' + esc(slod) + '" target="_blank" rel="noopener">Opna</a>' : '') + '</h4>' +
      (slod ? '<iframe class="pr-blad" title="Skýrsla" src="' + esc(slod) + '#view=FitH"></iframe>' : '<div class="pr-tomt">Engin skrá fylgir skráningunni.</div>');
  }
  function reikningsBlad(x) {
    if (!x) return '<div class="pr-tomt">Veldu reikning í listanum, eða sláðu inn númer.</div>';
    const slod = x.pdf || x.drive;
    const haus = '<h4><span>' + esc(x.nr) + ' · ' + dags(x.dags) + '</span>' + (slod ? '<a href="' + esc(slod) + '" target="_blank" rel="noopener">Opna</a>' : '') + '</h4>';
    if (slod) return haus + '<iframe class="pr-blad" title="Reikningur" src="' + esc(slod) + '#view=FitH"></iframe>';
    const l = x.sala && Array.isArray(x.sala.linur) ? x.sala.linur : null;
    if (l) return haus + '<table><thead><tr><th>Lýsing</th><th>Magn</th></tr></thead><tbody>' + l.map(z => '<tr><td>' + esc(z.desc) + '</td><td>' + esc(z.qty) + '</td></tr>').join('') + '</tbody></table>';
    return haus + '<div class="pr-tomt">Engin skrá fylgir reikningnum.</div>';
  }

  function teiknaInni() {
    const r = valinRod(); if (!r) return;
    const inni = ensureView().querySelector('.pr-lina[data-lina="' + r.lykill + '"] .pr-inni'); if (!inni) return;
    const kand = kandidatar(r);
    const valkost = x => {
      const b = bundinnAnnad(r, x), x_f = x.fid != null ? _d.felog.get(x.fid) : null;
      return '<option value="' + esc(x.nr) + '"' + (state.inv === x.nr ? ' selected' : '') + '>' + esc(x.nr) + ' · ' + dags(x.dags) + ' · ' + kr(x.upphaed) +
        (x.fid !== r.fid ? ' · ' + esc((x_f && x_f.nafn) || 'enginn staður') : '') + (b ? ' · þegar tengdur ' + b.ar : '') + '</option>';
    };
    const annar = state.inv && !kand.some(x => x.nr === state.inv) ? _d.reikn.get(state.inv) : null;
    inni.innerHTML =
      '<div class="pr-sia" style="margin:0">' +
      (r.skyrslur.length > 1 ? '<select class="pr-val" data-rep aria-label="Skýrsla">' + r.skyrslur.map(s => '<option value="' + s.id + '"' + (state.rep === s.id ? ' selected' : '') + '>Skýrsla ' + dags(s.dags) + (s.app ? ' (úr kerfinu)' : '') + '</option>').join('') + '</select>' : '') +
      '<select class="pr-val" data-inv aria-label="Reikningur"><option value="">Veldu reikning…</option>' + kand.map(valkost).join('') + (annar ? valkost(annar) : '') + '</select>' +
      '<input type="search" data-numer placeholder="Annað reikningsnúmer, t.d. R-001234" style="flex:0 1 250px"><button type="button" class="pr-tala" data-finna style="min-width:80px"><span>Finna</span></button></div>' +
      '<div class="pr-breytilegt"></div>';
    uppfaeraSamanburd(true);
  }

  // Skýrslan hleðst ekki aftur þótt annar reikningur sé valinn.
  function uppfaeraSamanburd(allur) {
    const r = valinRod(); if (!r) return;
    const b = ensureView().querySelector('.pr-lina[data-lina="' + r.lykill + '"] .pr-breytilegt'); if (!b) return;
    const s = r.skyrslur.find(z => z.id === state.rep) || r.skyrslur[0] || null;
    const x = state.inv ? _d.reikn.get(state.inv) : null;
    if (allur || !b.querySelector('.pr-tveir')) b.innerHTML = '<div class="pr-nidur"></div><div class="pr-tveir"><div class="pr-s">' + skyrslaBlad(s) + '</div><div class="pr-r"></div></div>';
    b.querySelector('.pr-r').innerHTML = reikningsBlad(x);
    const c = samanburdur(r, s, x);
    const buid = stadfest(r);
    let takki = '';
    if (r.kerfi === 'slokkvikerfi' && !r.skodun) takki = '<div class="pr-athugid">Engin skoðun er skráð á þetta ár í Slökkvikerfis skoðun. Skráðu hana fyrst, þá er hægt að staðfesta hér.</div>';
    else if (r.kerfi === 'slokkvikerfi' && x && !x.sala) takki = '<div class="pr-athugid">Slökkvikerfisskoðun tengist sölu úr kerfinu. Þessi reikningur er aðeins skjal.</div>';
    else if (s && x) takki = '<button type="button" class="pr-takki" data-stadfesta>' + (state.armur ? 'Smelltu aftur til að staðfesta' : (c.athuga.length ? 'Staðfesta þrátt fyrir frávik' : 'Staðfesta')) + '</button>';
    else takki = '<button type="button" class="pr-takki" disabled>Staðfesta</button>';
    b.querySelector('.pr-nidur').innerHTML = (buid ? '<div class="pr-athugid">Þetta ár er þegar staðfest.</div>' : '') + c.html +
      (c.athuga.length ? '<div class="pr-athugid">' + c.athuga.join('<br>') + '</div>' : '') + takki;
  }

  function sjalfval(r) {
    state.rep = r.skyrslur.length ? r.skyrslur[r.skyrslur.length - 1].id : null;
    state.armur = null; state.inv = null;
    if (stadfest(r)) {
      _d.reikn.forEach(x => { if ((r.par.solur_id && x.sala && x.sala.id === r.par.solur_id) || (r.par.invoice_doc_id && x.docs.some(d => d.id === r.par.invoice_doc_id))) state.inv = x.nr; });
      if (r.par.report_doc_id) state.rep = r.par.report_doc_id;
      return;
    }
    const eig = kandidatar(r).filter(x => x.fid === r.fid && x.ar === r.ar && !bundinnAnnad(r, x));
    if (eig.length === 1) state.inv = eig[0].nr;    // aðeins forval — ekkert skrifað fyrr en „Staðfesta"
  }

  async function finnaNumer(hnappur) {
    const reitur = hnappur.parentNode.querySelector('[data-numer]');
    let n = String((reitur && reitur.value) || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!n) return;
    if (/^\d{1,6}$/.test(n)) n = 'R-' + n.padStart(6, '0');
    else if (/^R\d{6}$/.test(n)) n = 'R-' + n.slice(1);
    const r = valinRod(); if (!r) return;
    let x = _d.reikn.get(n);
    if (!x) {
      const sb = SB();
      const [cd, so] = await Promise.all([
        sb.from('customer_documents').select(CD_DALKAR).eq('doc_type', 'reikningur').eq('invoice_number', n),
        sb.from('solur').select('id,num,status,customer_id,customer_nafn,customer_kt,samtals,linur,created_at,is_credit').eq('num', n).neq('status', 'void').maybeSingle()]);
      if (cd.error || so.error) { reitur.value = ''; reitur.placeholder = 'Leitin mistókst, reyndu aftur'; return; }
      const docs = (cd.data || []).slice().sort((a, b) => (a.is_duplicate ? 1 : 0) - (b.is_duplicate ? 1 : 0));
      if (!docs.length && !so.data) { reitur.value = ''; reitur.placeholder = n + ' fannst ekki'; return; }
      const d = docs[0] || null, s = so.data || null, med = docs.find(z => z.storage_path);
      const [le, kn, st] = await Promise.all([
        sb.from('reikningslestur').select('reikningur_nr,kennitala,vegna,dags,kredit,vidskiptavinur').eq('reikningur_nr', n),
        sb.from('solur').select('id,status,kredit_a,credit_of').or('kredit_a.eq.' + n + (s ? ',credit_of.eq.' + s.id : '')).neq('status', 'void'),
        stolpiKredit(sb, [n]).then(m => ({ data: m }), error => ({ error }))]);
      // án þessara svara er ekki hægt að segja hvort reikningurinn sé kreditfærður eða hver greiðir
      if (le.error || kn.error || st.error) { reitur.value = ''; reitur.placeholder = 'Leitin mistókst, reyndu aftur'; return; }
      const l = (le.data || [])[0] || null, fid = s ? +s.customer_id : (d && d.fyrirtaeki_id ? +d.fyrirtaeki_id : null);
      if (fid != null && !_d.felog.has(fid)) {
        const fe = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,customer_base_id').eq('id', fid).maybeSingle();
        if (fe.data) _d.felog.set(fid, fe.data);
      }
      x = { nr: n, docs, doc: d, sala: s, kerfi: r.kerfi, fid, dags: (l && l.dags) || (s && s.created_at) || (d && d.doc_date) || '',
        upphaed: s ? s.samtals : (d && d.amount), kt: (s && s.customer_kt) || (l && l.kennitala) || '', nafn: (s && s.customer_nafn) || (l && l.vidskiptavinur) || (d && d.customer_name) || '',
        vegna: (l && l.vegna) || '', einingar: null, fjoldi: s ? fjoldiSolu(s.linur) : null, skjalUpphaed: d && d.amount != null ? +d.amount : null,
        pdf: med ? storageUrl(med.storage_path) : '', drive: med ? '' : driveUrl((docs.find(z => z.drive_file_id) || {}).drive_file_id),
        kredit: !!(s && s.is_credit) || !!(l && l.kredit) || (kn.data || []).length > 0 || st.data.has(n) };
      x.ar = +String(x.dags).slice(0, 4) || (d && +d.year) || null;
      _d.reikn.set(n, x);
    }
    state.inv = n; state.armur = null;
    teiknaInni();
  }

  async function vista(r, s, x) {
    const sb = SB(); if (!sb) throw new Error('Engin tenging við gagnagrunn');
    const nu = new Date().toISOString();
    const salaId = x.sala ? x.sala.id : null, docId = x.doc ? x.doc.id : null;
    if (r.kerfi === 'slokkvikerfi') {
      const w = await sb.from('slokkvikerfi_skodanir').update({ doc_id: s.id, sala_id: salaId, updated_at: nu }).eq('id', r.skodun.id).select('id,doc_id,sala_id');
      if (w.error) throw w.error;
      const t = w.data && w.data[0];
      if (!t || +t.sala_id !== +salaId || +t.doc_id !== +s.id) throw new Error('tengingin las ekki til baka');
      r.skodun = Object.assign({}, r.skodun, t);
      r.par = { status: 'klarad', report_doc_id: t.doc_id, solur_id: t.sala_id };
    } else {
      // lesið ferskt: annar notandi eða vakt getur hafa skrifað parið eftir að síðan hlóðst
      const e = await sb.from('document_pairs').select('id,invoice_doc_id,solur_id,notes').eq('service_type', 'brunakerfi').eq('fyrirtaeki_id', r.fid).eq('year', r.ar).order('id').limit(1);
      if (e.error) throw e.error;
      const til = e.data && e.data[0];
      const f = _d.felog.get(r.fid) || {};
      const nota = 'Staðfest í Para reikninga ' + dags(nu) + ' · ' + notandi() + ' · ' + x.nr +
        (til && (til.invoice_doc_id || til.solur_id) ? ' (áður tengt: skjal ' + (til.invoice_doc_id || '—') + ', sala ' + (til.solur_id || '—') + ')' : '');
      const gildi = { report_doc_id: s.id, invoice_doc_id: docId, solur_id: salaId, status: 'klarad', matched_by: 'manual', updated_at: nu, notes: [til && til.notes, nota].filter(Boolean).join(' · ') };
      const w = til
        ? await sb.from('document_pairs').update(gildi).eq('id', til.id).select('id,report_doc_id,invoice_doc_id,solur_id,status')
        : await sb.from('document_pairs').insert(Object.assign({ customer_base_id: f.customer_base_id || null, fyrirtaeki_id: r.fid, year: r.ar, service_type: 'brunakerfi' }, gildi)).select('id,report_doc_id,invoice_doc_id,solur_id,status');
      if (w.error) throw w.error;
      const t = w.data && w.data[0];
      if (!t || t.status !== 'klarad' || (t.invoice_doc_id || null) !== docId || (t.solur_id || null) !== salaId) throw new Error('parið las ekki til baka');
      r.par = Object.assign({ fyrirtaeki_id: r.fid, year: r.ar }, t);
    }
    _d.bundnir.set(r.kerfi + '|' + x.nr, { fid: r.fid, ar: r.ar });
  }

  async function smellur(e) {
    const t = e.target.closest('[data-stada],[data-opna],[data-finna],[data-stadfesta]'); if (!t || !_d) return;
    if (t.hasAttribute('data-stada')) { state.stada = t.getAttribute('data-stada'); state.valin = null; teikna(); return; }
    if (t.hasAttribute('data-opna')) {
      const k = t.getAttribute('data-opna');
      state.valin = state.valin === k ? null : k;
      const r = valinRod(); if (r) sjalfval(r);
      teiknaLista(); return;
    }
    if (t.hasAttribute('data-finna')) { await finnaNumer(t); return; }
    // Seinni smellur tvísmells staðfestir ekkert: fyrri smellurinn sýnir frávikin, þau þarf að ná að lesa.
    if (e.detail > 1) return;
    const r = valinRod(); if (!r) return;
    const s = r.skyrslur.find(z => z.id === state.rep) || r.skyrslur[0], x = _d.reikn.get(state.inv);
    if (!s || !x) return;
    // frávik eða yfirskrift á staðfestu pari krefst seinni smells — vistun er alltaf leyfð
    if (!state.armur && (samanburdur(r, s, x).athuga.length || stadfest(r))) { state.armur = true; uppfaeraSamanburd(false); return; }
    t.disabled = true; t.textContent = 'Vista…';
    try {
      await vista(r, s, x);
      state.armur = null; r._stada = 'stadfest';
      const lina = ensureView().querySelector('.pr-lina[data-lina="' + r.lykill + '"] .pr-merki');
      if (lina) { lina.className = 'pr-merki m-stadfest'; lina.textContent = STODUR.stadfest; }
      uppfaeraSamanburd(false);
      if (window.showToast) showToast('Staðfest: ' + x.nr + ' ' + r.ar);
    } catch (err) {
      t.disabled = false; t.textContent = 'Staðfesta';
      const n = t.parentNode;
      const v = document.createElement('div'); v.className = 'pr-athugid'; v.textContent = 'Tengingin vistaðist ekki: ' + ((err && err.message) || err);
      n.appendChild(v);
      try { console.warn('[577] vistun', err); } catch (_) {}
    }
  }

  function breyting(e) {
    if (!_d) return;
    if (e.target.matches('[data-kerfi]')) { state.kerfi = e.target.value; state.valin = null; teikna(); return; }
    if (e.target.matches('[data-inv]')) { state.inv = e.target.value || null; state.armur = null; uppfaeraSamanburd(false); return; }
    if (e.target.matches('[data-rep]')) { state.rep = +e.target.value; state.armur = null; uppfaeraSamanburd(true); }
  }

  async function reload() {
    if (_hled) return; _hled = true; _villa = '';
    try { _d = await saekja(); }
    catch (e) { _villa = (e && e.message) || String(e); try { console.warn('[577] sókn', e); } catch (_) {} }
    _hled = false;
    state.valin = null;
    teikna();
  }

  function open() {
    ensureView();
    document.querySelectorAll('.view,[id^="view-"]').forEach(x => { x.classList.remove('active'); if (x.id !== VIEW_ID && x.style.display === 'block') x.style.display = 'none'; });
    const v = document.getElementById(VIEW_ID); v.style.display = ''; v.classList.add('active');
    document.querySelectorAll('.vnav-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-view') === KEY));
    try { localStorage.setItem('lastView', KEY); } catch (_) {}
    try { if ((location.hash || '').replace(/^#/, '') !== KEY) history.replaceState(null, '', '#' + KEY); } catch (_) {}
    if (!_d) { teikna(); reload(); }
  }

  function injectSidebar() {
    const nav = document.querySelector('.view-nav');
    if (!nav) { setTimeout(injectSidebar, 600); return; }
    if (nav.querySelector('[data-view="' + KEY + '"]')) return;
    const ref = nav.querySelector('[data-view="slokkvikerfi"]') || nav.querySelector('[data-view="brunaskra"]');
    if (!ref) { setTimeout(injectSidebar, 600); return; }
    const btn = ref.cloneNode(true);
    btn.setAttribute('data-view', KEY);
    btn.classList.remove('active');
    btn.removeAttribute('style');
    const tn = [...btn.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (tn) tn.textContent = ' Para reikninga';
    else { const s = [...btn.querySelectorAll('span')].reverse().find(x => x.textContent.trim()); if (s) s.textContent = 'Para reikninga'; else btn.textContent = 'Para reikninga'; }
    btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (window.App && App.switchView) App.switchView(KEY); else open(); });
    ref.parentNode.insertBefore(btn, ref.nextSibling);
  }
  function patchSwitchView() {
    if (!window.App || !window.App.switchView) { setTimeout(patchSwitchView, 150); return; }
    const orig = window.App.switchView;
    window.App.switchView = function (view) {
      if (view === KEY) { open(); return; }
      const r = orig.apply(this, arguments);
      try { const v = document.getElementById(VIEW_ID); if (v) v.classList.remove('active'); } catch (_) {}
      return r;
    };
    for (const k in orig) { try { window.App.switchView[k] = orig[k]; } catch (_) {} }
  }
  function boot() {
    ensureView();   // sýnin er til strax svo 218 þekki slóðina #para-reikninga við kalda hleðslu
    injectSidebar(); setTimeout(injectSidebar, 1800); patchSwitchView();
    // köld djúptenging: appið velur sína upphafssíðu eftir að þessi skrá ræsist (sama gildra og í 385)
    if (UPPHAFS_HASH === KEY) {
      let n = 0, sed = false;
      const elta = () => {
        const h = (location.hash || '').replace(/^#/, '');
        if (h !== KEY && h !== '' && h !== 'sala') return;
        const v = document.getElementById(VIEW_ID);
        const virk = !!(v && v.classList.contains('active'));
        if (virk) sed = true;
        else if (sed && n > 8) return;
        else if (window.App && App.switchView) App.switchView(KEY); else open();
        if (++n < 20) setTimeout(elta, 600);
      };
      setTimeout(elta, 300);
    }
    window.addEventListener('hashchange', () => {
      if ((location.hash || '').replace(/^#/, '') !== KEY) return;
      const v = document.getElementById(VIEW_ID);
      if (v && v.classList.contains('active') && _d) return;
      open();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.ParaReikninga = { open, reload };
  console.log('[patch-577] para reikninga installed');
})();
/* === END 577 PARA REIKNINGA === */
