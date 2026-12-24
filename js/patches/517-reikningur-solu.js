/* === 517 REIKNINGS-PDF FYLGIR SÖLU — ein regla (17.11.2026) ===
 *
 * Agnar 17.11.2026 (skjámynd): „það er ennþá vitlaus kennitala á bölv reikningnum“. Það sem opnaðist var PDF-afrit
 * GAMLA reikningsins (kreditfærður, gömul kt). Nýja salan átti sitt eigið, rétta PDF — en ekkert í appinu sagði að gamla
 * PDF-ið gilti ekki lengur: það stóð ómerkt við hlið þess nýja á fyrirtækjaspjaldinu og Afgreiðslan tengdi á það sem
 * „Reikningur R-… (PDF)“. Mælt 17.11: 32 kreditfærðir reikningar 2026 áttu ómerkt PDF-afrit.
 *
 * Sama regla og úttektarskýrslan (_skyrsla-solu.cjs / 516): reiknings-PDF ræðst af SÖLUNNI —
 *   velja(sale, vidhengi, skjol)  → PDF-afrit ÞESSARAR sölu: nákvæmlega sama R-númer (aldrei „fyrsta skjal ársins“,
 *                                   aldrei hlutstrengur), ekki leyst af hólmi; nýjast vinnur.
 *   bera(sale, pdf, { kredit, skjal }) → stemmir PDF-ið við söluna? R-númer og kt (stöðva), upphæð og nafn (vara),
 *                                   kreditfærð sala (stöðvar: PDF-ið er ekki gildandi reikningur).
 *   veljaSkyrslu(sale, skjol, por) → hvaða SKÝRSLA ársins fylgir þegar staðurinn á fleiri en eina gilda (24.12.2026).
 *   kreditMap(kreditnotur, solur) → { 'R-…': 'R-kredit' } — kreditfærsla er staðreynd í solur (credit_of / kredit_a),
 *                                   ekki merki sem þarf að muna að setja: gildir því líka aftur í tímann.
 * Engu eytt: eldra PDF fær `leyst_af` (111 supersede) þegar nýtt kemur í staðinn og kreditfært PDF er merkt, ekki falið
 * á spjaldi starfsfólks.
 *
 * Notendur: 233 (vistun — nýtt PDF þegar það gamla stemmir ekki), 254 (PDF í pósti — aldrei úrelt né kreditfært),
 * 199 (fyrirtækjaspjaldið + parið), 166 (sendiglugginn), 311/253 (pörin), afgreidsla.cjs + gatt.cjs (þjónn),
 * tools/audit-reikningur-solu.cjs (gagnavörður), tools/endurspilun-reikningur-pdf.cjs. Handbók: sala-reikningar.md.
 * UMD: sama skrá í vafranum (window.ReikningurSolu) og í node. ÞJÓNSAFRITIÐ netlify/functions/_reikningur-solu.cjs er
 * nákvæmlega þessi skrá (package.json er "type": "module", svo node les .js sem ESM; .cjs-afritið er það sem föllin og
 * tólin require-a). Eftir breytingu: cp js/patches/517-reikningur-solu.js netlify/functions/_reikningur-solu.cjs —
 * test/reikningur-pdf-fylgir-solu.test.cjs fellur annars.
 */
(function (root) {
  'use strict';

  var RNUM = /R-\d{6}/;
  var ktTolur = function (k) { return String(k == null ? '' : k).replace(/\D/g, ''); };
  var nafnNorm = function (s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFC')
      .replace(/\b(ehf|hf|sf|slf|ses|ohf|bs|svf)\b\.?/g, ' ').replace(/[^0-9a-záðéíóúýþæö]+/g, ' ').replace(/\s+/g, ' ').trim();
  };

  // Nákvæmt R-númer sem sjálfstætt tákn í texta (R-001307 ≠ R-0013070, ≠ „…R-001307" inni í lengri tölu).
  function rnumSama(texti, num) {
    var n = String(num || '').trim();
    if (!RNUM.test(n)) return false;
    var esc = n.replace(/[-]/g, '\\-');
    return new RegExp('(^|[^0-9A-Za-z])' + esc + '([^0-9]|$)').test(String(texti || ''));
  }

  // „Nafn - kt - ár - R-xxxxxx - #id.pdf" (233 docName). Skilar því sem þekkist; óþekkt snið → tómir reitir.
  function lysa(nafn) {
    var s = String(nafn || '').replace(/\.pdf$/i, '');
    var hlutar = s.split(/\s+-\s+/);
    var ut = { nafn: '', kt: '', ar: '', rnum: '', stadur: '' };
    var m = RNUM.exec(s); if (m) ut.rnum = m[0];
    hlutar.forEach(function (h, i) {
      var t = h.trim();
      if (/^#\d+$/.test(t)) ut.stadur = t.slice(1);
      else if (/^\d{6}-?\d{4}$/.test(t)) { if (!ut.kt) { ut.kt = ktTolur(t); if (i > 0 && !ut.nafn) ut.nafn = hlutar.slice(0, i).join(' - ').trim(); } }
      else if (/^20\d\d$/.test(t) && !ut.ar) ut.ar = t;
    });
    return ut;
  }

  var erReikningsVidhengi = function (a) {
    return !!(a && (a.kind === 'reikningur' || (!a.kind && /reikn|R-\d{6}/i.test(String(a.name || '')))));
  };
  var nyjast = function (a, b) {
    return String((b && (b.uploaded_at || b.created_at)) || '').localeCompare(String((a && (a.uploaded_at || a.created_at)) || ''));
  };

  // PDF-afrit ÞESSARAR sölu. vidhengi = company_attachments staðarins; skjol = customer_documents (doc_type reikningur).
  // Skilar { name, path|storage_path, uppruni:'vidhengi'|'skjal', skjal } eða null. ALDREI annað R-númer.
  function velja(sale, vidhengi, skjol) {
    var num = String((sale && sale.num) || '');
    if (!RNUM.test(num)) return null;
    var dlist = (Array.isArray(skjol) ? skjol : []).filter(function (d) {
      return d && (d.doc_type == null || d.doc_type === 'reikningur') && String(d.invoice_number || '') === num && !d.is_duplicate;
    });
    var skjalFyrir = function (slod) {
      var p = String(slod || '').replace(/^samningar\//, '');
      return dlist.find(function (d) { return String(d.storage_path || '').replace(/^samningar\//, '') === p; }) || null;
    };
    var alist = (Array.isArray(vidhengi) ? vidhengi : []).filter(function (a) {
      return erReikningsVidhengi(a) && !a.leyst_af && (a.path || a.storage_path) && rnumSama(a.name, num);
    }).sort(nyjast);
    if (alist[0]) return Object.assign({}, alist[0], { uppruni: 'vidhengi', skjal: skjalFyrir(alist[0].path || alist[0].storage_path) || dlist[0] || null });
    var d = dlist.filter(function (x) { return x.storage_path || x.drive_file_id; }).sort(function (a, b) { return Number(b.id || 0) - Number(a.id || 0); })[0];
    if (d) return { name: d.file_name || d.notes || ('Reikningur ' + num + '.pdf'), storage_path: d.storage_path || null, drive_file_id: d.drive_file_id || null, uppruni: 'skjal', skjal: d };
    return null;
  }

  // ── HVAÐA SKÝRSLUSKJAL ÁRSINS FYLGIR SÖLUNNI (24.12.2026, verkefni c77bd319) ────────────────────────────────────────
  // Staður getur átt tvær gildar skýrslur sama ár og sömu tegund (71 dæmi mæld). Áður réð röðin sem grunnurinn skilaði, og
  // sendiglugginn (166) gat nefnt aðra skýrslu en payday-push festi við kröfuna. Báðir spyrja nú hér:
  //   1. skýrslan sem er pöruð við ÞENNAN reikning (document_pairs: solur_id, eða R-númer reikningsins í parinu);
  //   2. nýjasta skoðunin: skodun_ar_man, annars doc_date. Í appskýrslum er doc_date VISTUNARDAGURINN (168), svo hann sker
  //      aðeins úr innan skoðunarmánaðarins. Ódagsett skýrsla raðast á daginn sem hún var skráð (created_at), sé það sama ár
  //      og skýrslan; annars víkur hún. Eldri dagsett skýrsla má ekki fella nýrri ódagsetta (óháð rýni 24.12.2026);
  //   3. hæsta id.
  // Skýrsla sem er aðeins á Drive víkur fyrir skýrslu í geymslunni: payday-push getur ekki fest hana.
  // skjol: customer_documents (sami staður, ár og tegund, tvítök síuð frá). por: document_pairs með reikn:{ invoice_number }.
  // Skilar { skjal, fjoldi (allar sem komu til greina), astaeda: 'ein'|'geymsla'|'par'|'dagsetning'|'id' }; skjal er null ef listinn er tómur.
  function skodunDags(d) {
    var man = /^20\d\d-\d\d$/.test(d.skodun_ar_man || '') ? d.skodun_ar_man : '', dags = String(d.doc_date || '').slice(0, 10);
    return !man || dags.slice(0, 7) === man ? dags : man + '-00';
  }
  function radDags(d) {
    var k = skodunDags(d), sk = String(d.created_at || '').slice(0, 10);
    return k || (sk && sk.slice(0, 4) === String(d.year || '') ? sk : '');
  }
  function veljaSkyrslu(sale, skjol, por) {
    var l = (Array.isArray(skjol) ? skjol : []).filter(Boolean), num = String((sale && sale.num) || '');
    var alls = l.length, iGeymslu = l.filter(function (d) { return d.storage_path; });
    if (iGeymslu.length) l = iGeymslu;
    var parad = {};
    (Array.isArray(por) ? por : []).forEach(function (p) {
      if (!p || p.status === 'urelt_endurgerd') return;
      var nr = String((p.reikn && p.reikn.invoice_number) || '');
      if ((p.solur_id != null && sale && String(p.solur_id) === String(sale.id)) || (RNUM.test(num) && nr === num)) parad[String(p.report_doc_id)] = 1;
    });
    l = l.slice().sort(function (a, b) {
      var da = radDags(a), db = radDags(b);
      return (parad[String(b.id)] || 0) - (parad[String(a.id)] || 0) || (da === db ? Number(b.id) - Number(a.id) : da < db ? 1 : -1);
    });
    return { skjal: l[0] || null, fjoldi: alls,
      astaeda: alls < 2 ? 'ein' : l.length < 2 ? 'geymsla' : parad[String(l[0].id)] ? 'par' : skodunDags(l[0]) && radDags(l[0]) !== radDags(l[1]) ? 'dagsetning' : 'id' };
  }

  // kreditnotur: solur-raðir með is_credit (credit_of, kredit_a, num, status). solur: [{id,num}] reikninganna sem spurt er um.
  // Óháð rýni 17.11.2026 (2): HLUTAKREDIT er ekki kreditfærsla. Reikningur telst kreditfærður AÐEINS þegar kreditnótur
  // hans ná yfir alla upphæðina (±2 kr). Mælt: af 57 kreditnótum voru 5 að hluta — t.d. R-000911 (8.432 kr, kreditað 1.426)
  // og R-001025 (29.047, kreditað 16.820) hurfu af kúnnavefnum og töldust 0 kr á árspjaldinu. Hlutakreditaður reikningur
  // gildir og er sýndur með athugasemd um kreditið.
  // kreditStada(kreditnotur, solur) → { 'R-…': { notur:['R-k',…], kreditad: kr, upphaed: kr|null, full: bool } }
  //   solur: reikningarnir sem spurt er um ({id, num, samtals}); kreditnotur: {num, credit_of, kredit_a, status, is_credit, samtals}.
  //   Vanti upphæð reikningsins (samtals) telst kreditið fullt — gamla hegðunin; allir kallarar sækja samtals (prófað).
  function kreditStada(kreditnotur, solur) {
    var numById = {}, upphById = {};
    (Array.isArray(solur) ? solur : []).forEach(function (s) {
      if (!s || !s.num) return;
      if (s.id != null) numById[String(s.id)] = String(s.num);
      upphById[String(s.num)] = (s.samtals == null || s.samtals === '') ? null : Number(s.samtals);
    });
    var ut = {}, sed = {};
    (Array.isArray(kreditnotur) ? kreditnotur : []).forEach(function (k) {
      if (!k || k.status === 'void' || (k.is_credit === false)) return;
      var knr = String(k.num || 'kreditreikningur');
      var a = (k.credit_of != null && numById[String(k.credit_of)]) || String(k.kredit_a || '');
      if (!RNUM.test(a) || sed[a + '|' + knr]) return;
      sed[a + '|' + knr] = 1;
      var e = ut[a] || (ut[a] = { notur: [], kreditad: 0, upphaed: (a in upphById) ? upphById[a] : null, full: false, upphaedOthekkt: false });
      e.notur.push(knr);
      if (k.samtals == null || k.samtals === '') e.upphaedOthekkt = true; else e.kreditad += Math.abs(Number(k.samtals) || 0);
    });
    Object.keys(ut).forEach(function (a) {
      var e = ut[a];
      e.full = (e.upphaed == null || e.upphaedOthekkt) ? true : (e.upphaed <= 0 || e.kreditad >= e.upphaed - 2);
      delete e.upphaedOthekkt;
    });
    return ut;
  }
  // Aðeins FULLT kreditfærðir reikningar: { 'R-…': 'R-k[, R-k2]' }.
  function kreditMap(kreditnotur, solur) {
    var st = kreditStada(kreditnotur, solur), ut = {};
    Object.keys(st).forEach(function (a) { if (st[a].full) ut[a] = st[a].notur.join(', '); });
    return ut;
  }

  // ── LEIÐRÉTTING Á SENDUM REIKNINGI (16.12.2026, verkefni 2aa4ef23 — Agnar, leið A „ég sendi") ──────────────────────
  // 142 „✏️ Leiðrétta" og 369 „Breyta úttektarreikningi" merkja nýju söluna krafa_note „Leiðrétting á R-xxxxxx …".
  // Nýja salan fer ALDREI út (Payday, póstur) fyrr en sú gamla er að FULLU kreditfærð, annars fær kúnninn tvo reikninga.
  // Dómurinn er hér einn: payday-push ræður (stöðvar), 166/254/369 segja frá. Skoðunarárið er ár gömlu sölunnar.
  var LEIDR = /Leiðrétting á (R-\d{6})/;
  function leidrettirNum(sale) {
    var m = LEIDR.exec(String((sale && sale.krafa_note) || ''));
    return m && !(sale && sale.is_credit) ? m[1] : '';
  }
  // Sú upprunalega meðal kandídata (solur með þetta númer): ekki kredit og ekki salan sjálf. Sé númerið á fleiri en einni
  // sölu ræður sami staður, svo sama kt, svo sú eldri.
  function upprunaleg(sale, num, kandidatar) {
    var kt = ktTolur(sale && sale.customer_kt), co = sale && sale.customer_id;
    var l = (Array.isArray(kandidatar) ? kandidatar : []).filter(function (o) {
      return o && !o.is_credit && String(o.num || '') === num && String(o.id) !== String(sale && sale.id);
    }).sort(function (a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); });
    var sami = l.filter(function (o) { return co != null && String(o.customer_id) === String(co); });
    if (!sami.length) sami = l.filter(function (o) { return kt.length === 10 && ktTolur(o.customer_kt) === kt; });
    return (sami.length ? sami : l)[0] || null;
  }
  // Kredit í OKKAR grunni fellir ekki kröfuna í Payday (afturköllun gat brugðist, eða kreditið kom í tveimur hlutum sem
  // afturkalla ekkert). Ber gamla salan enn Payday-kröfu (dk_invoice_id), ógreidd, þarf spegillinn að segja CANCELLED.
  var kravaOpin = function (orig, paydayStada) {
    return !!(orig && orig.dk_invoice_id && !orig.paid_at && String(paydayStada || '').toUpperCase() !== 'CANCELLED');
  };
  // { num, orig_id, kreditfaert, paydayOpin, greiddur, stodvar, ar, texti }. orig null eða kredit ólesin → stöðvar.
  // paydayStada: status gömlu kröfunnar í payday_invoices_slokk (null = engin röð í speglinum).
  function leidrettingDomur(num, orig, kreditnotur, paydayStada) {
    var full = !!(orig && kreditMap(kreditnotur, [orig])[String(orig.num)]);
    var opin = kravaOpin(orig, paydayStada), st = String(paydayStada || '').toUpperCase();
    var t = orig && orig.created_at ? Date.parse(orig.created_at) : NaN;
    return {
      num: num, orig_id: orig ? orig.id : null, kreditfaert: full, paydayOpin: opin, greiddur: !!(orig && orig.paid_at), stodvar: !full || opin,
      ar: isNaN(t) ? null : String(new Date(t).getFullYear()),
      texti: !orig
        ? 'Þetta er leiðrétting á ' + num + ' en sá reikningur fannst ekki, svo ekki er hægt að staðfesta að hann sé kreditfærður. Ekkert var sent.'
        : !full
          ? 'Þetta er leiðrétting á ' + num + ' sem er EKKI kreditfærður. Kreditfærðu ' + num + ' fyrst (Kröfu yfirlit → ⋯ → ↩ Bakfæra, allar línur). Ekkert var sent.'
          : !opin ? ''
            : num + ' er kreditfærður en Payday-krafan hans er ekki felld niður (' +
              (st === 'PAID' ? 'Payday segir hana GREIDDA en salan er ekki enn merkt greidd' : st ? 'Payday segir ' + st : 'Payday-spegillinn staðfestir ekki niðurfellingu') +
              '), svo kúnninn gæti greitt bæði gamla og nýja reikninginn. ' +
              (st === 'PAID' ? 'Bíddu næstu samstillingar.' : 'Felldu hana niður í Payday; spegillinn uppfærist kl. 10 og 15.') + ' Ekkert var sent.',
    };
  }
  // Vafri: dómur fyrir sölu, null ef hún er ekki leiðrétting. Lestrarvilla → stöðvar (óvíst = ekki senda).
  async function saekjaLeidrettingu(sb, sale) {
    var num = leidrettirNum(sale);
    if (!num) return null;
    var orig = null, kn = [], stada = null;
    try {
      var r = await sb.from('solur').select('id,num,samtals,customer_id,customer_kt,created_at,is_credit,dk_invoice_id,paid_at').eq('num', num);
      if (!r || r.error) throw (r && r.error) || new Error('lestur brást');
      orig = upprunaleg(sale, num, r.data);
      if (orig) {
        var rr = await Promise.all([
          sb.from('solur').select('num,credit_of,kredit_a,status,is_credit,samtals').eq('is_credit', true).eq('credit_of', orig.id),
          sb.from('solur').select('num,credit_of,kredit_a,status,is_credit,samtals').eq('is_credit', true).eq('kredit_a', num),
        ]);
        rr.forEach(function (x) { if (!x || x.error) throw (x && x.error) || new Error('lestur brást'); kn = kn.concat(x.data || []); });
        if (orig.dk_invoice_id && !orig.paid_at) {
          var p = await sb.from('payday_invoices_slokk').select('status').eq('payday_id', orig.dk_invoice_id).limit(1);
          if (!p || p.error) throw (p && p.error) || new Error('lestur brást');
          stada = (p.data && p.data[0] && p.data[0].status) || null;
        }
      }
    } catch (_) {
      var d = leidrettingDomur(num, null, []);
      d.texti = 'Ekki náðist að staðfesta að ' + num + ' sé kreditfærður og krafan felld niður. Ekkert var sent — reyndu aftur.';
      return d;
    }
    return leidrettingDomur(num, orig, kn, stada);
  }

  // Dómurinn. opts.kredit = R-númer kreditreikningsins (eða null). Skilar { stemmir, lysing, misraemi:[{svid,stodvar,texti}] }.
  function bera(sale, pdf, opts) {
    opts = opts || {};
    var num = String((sale && sale.num) || '');
    var mis = [];
    if (opts.kredit) {
      mis.push({ svid: 'kredit', stodvar: true, texti: 'Reikningurinn ' + num + ' var kreditfærður með ' + opts.kredit + ' — PDF-ið er EKKI gildandi reikningur.' });
    }
    if (!pdf) {
      return { stemmir: !opts.kredit, vantar: true, lysing: null, misraemi: mis.concat([{ svid: 'vantar', stodvar: false, texti: 'Ekkert PDF-afrit af ' + num + ' er vistað.' }]) };
    }
    var l = lysa(pdf.name || pdf.file_name || '');
    if (l.rnum && l.rnum !== num) mis.push({ svid: 'rnum', stodvar: true, texti: 'PDF-ið er reikningur ' + l.rnum + ', ekki ' + num + '.' });
    var sk = ktTolur(sale && sale.customer_kt);
    if (l.kt && sk.length === 10 && l.kt !== sk) {
      mis.push({ svid: 'kt', stodvar: true, texti: 'PDF-ið er á kt. ' + l.kt.slice(0, 6) + '-' + l.kt.slice(6) + ' en salan á kt. ' + sk.slice(0, 6) + '-' + sk.slice(6) + '.' });
    }
    var sn = nafnNorm(sale && sale.customer_nafn), pn = nafnNorm(l.nafn);
    if (sn && pn && sn.indexOf(pn) < 0 && pn.indexOf(sn) < 0) {
      mis.push({ svid: 'nafn', stodvar: false, texti: 'Nafnið á PDF-inu („' + l.nafn + '") er annað en á sölunni („' + String(sale.customer_nafn || '') + '").' });
    }
    var sj = opts.skjal || pdf.skjal || null;
    if (sj && sj.amount != null && sale && sale.samtals != null && Math.abs(Number(sj.amount) - Number(sale.samtals)) > 2) {
      mis.push({ svid: 'upphaed', stodvar: false, texti: 'Upphæð PDF-afritsins (' + Math.round(Number(sj.amount)) + ' kr) er önnur en sölunnar (' + Math.round(Number(sale.samtals)) + ' kr).' });
    }
    return { stemmir: !mis.some(function (m) { return m.stodvar; }), lysing: l, misraemi: mis };
  }

  // Þarf að gera nýtt PDF? (233/516): PDF-ið er til en kt eða R-númer stemmir ekki, eða upphæðin hefur breyst.
  function urelt(dom) {
    return !!(dom && !dom.vantar && dom.misraemi.some(function (m) { return m.svid === 'kt' || m.svid === 'rnum' || m.svid === 'upphaed'; }));
  }

  // Vafri: sækir kreditstöðu reikninganna nums (Supabase-biðlari sb). Skilar { 'R-…': 'R-kredit' }. Villa → {} (ekkert merkt).
  // opts.stada: skila kreditStada (full + hluti) í stað kreditMap (aðeins fullt).
  async function saekjaKredit(sb, nums, opts) {
    var n = (Array.isArray(nums) ? nums : []).map(String).filter(function (x) { return RNUM.test(x); });
    n = n.filter(function (x, i) { return n.indexOf(x) === i; });
    if (!sb || !n.length) return {};
    try {
      var s = await sb.from('solur').select('id,num,samtals').in('num', n);
      var solur = (s && s.data) || [];
      var ids = solur.map(function (x) { return x.id; });
      var qs = [sb.from('solur').select('num,credit_of,kredit_a,status,is_credit,samtals').eq('is_credit', true).in('kredit_a', n)];
      if (ids.length) qs.push(sb.from('solur').select('num,credit_of,kredit_a,status,is_credit,samtals').eq('is_credit', true).in('credit_of', ids));
      var rr = await Promise.all(qs);
      var kn = [];
      rr.forEach(function (r) { ((r && r.data) || []).forEach(function (x) { kn.push(x); }); });
      return (opts && opts.stada) ? kreditStada(kn, solur) : kreditMap(kn, solur);
    } catch (_) { return {}; }
  }

  // Vafri: eftir hverja breytingu á sölu (142 'sale-edited', aðrar leiðir 'sala-breytt') er PDF-afritið borið við söluna;
  // stemmi það ekki (kt leiðrétt, línur/afsláttur breyttust) gerir 233 nýtt og merkir það gamla „leyst af hólmi". Aðeins þar
  // sem afrit var til (adeinsEfTil) og aðeins á ósendri sölu (233 sleppir sendum). Enginn handskrifaður texti er í reikningi,
  // svo endurgerðin er sjálfvirk — öfugt við úttektarskýrsluna (516), sem spyr.
  var _iGangi = {};
  async function eftirBreytingu(saleId) {
    var w = root;
    if (!w || !saleId || _iGangi[saleId]) return null;
    var sb = w.DB && w.DB.sb;
    if (!sb || !(w.UttektInvoicePdf && w.UttektInvoicePdf.saveForSale)) return null;
    _iGangi[saleId] = 1;
    try {
      var r = await sb.from('solur').select('*').eq('id', saleId).maybeSingle();
      var s = r && r.data;
      if (!s || s.status !== 'final' || s.is_credit || !s.customer_id || s.krafa_sent_at || s.invoiced_at) return null;
      return await w.UttektInvoicePdf.saveForSale(s.customer_id, s, { adeinsEfTil: true });
    } catch (e) {
      try { if (w.logProblem) w.logProblem('reikningur_pdf_endurnyjun', String(saleId) + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      return null;
    } finally { setTimeout(function () { delete _iGangi[saleId]; }, 3000); }
  }

  var api = { lysa: lysa, rnumSama: rnumSama, velja: velja, veljaSkyrslu: veljaSkyrslu, skodunDags: skodunDags, bera: bera, urelt: urelt, kreditMap: kreditMap, kreditStada: kreditStada, saekjaKredit: saekjaKredit, ktTolur: ktTolur, nafnNorm: nafnNorm, eftirBreytingu: eftirBreytingu,
    leidrettirNum: leidrettirNum, upprunaleg: upprunaleg, leidrettingDomur: leidrettingDomur, saekjaLeidrettingu: saekjaLeidrettingu };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && !root.ReikningurSolu) {
    root.ReikningurSolu = api;
    if (root.document && root.document.addEventListener) {
      root.document.addEventListener('sale-edited', function (e) { var d = e && e.detail; if (d && d.id) eftirBreytingu(d.id); });
      root.document.addEventListener('sala-breytt', function (e) { var d = e && e.detail; if (d && d.id) eftirBreytingu(d.id); });
    }
  }
})(typeof window !== 'undefined' ? window : null);
