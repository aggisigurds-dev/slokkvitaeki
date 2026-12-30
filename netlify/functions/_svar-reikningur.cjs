// _svar-reikningur.cjs — „hvaða reikning er pósturinn að spyrja um?" — ein regla fyrir póstspjaldið og sjálfvirku drögin.
//
// Agnar 12.12.2026: „Þad er ekkert sem hjalpar mer ad svara svona skilabodum. Þarf ad sja reikninginn og senda" — og
// yfir drög sem sögðu kúnnanum að reikningurinn fyndist ekki hjá okkur: „Aldrei". Drögin leituðu aðeins í sölukerfinu
// (solur); reikningar úr Stólpa og eldri skjöl eru í customer_documents. Hér er leitað í báðum.
// Les aðeins. Sendir ekkert.
'use strict';

const RS = require('./_reikningur-solu.cjs');

const OKKAR_KT = '6005080400';
const tolur = (s) => String(s == null ? '' : s).replace(/\D/g, '');
const strik = (k) => (k.length === 10 ? k.slice(0, 6) + '-' + k.slice(6) : k);
const krona = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dagsIs = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };

const spyrUmReikning = (t) => /reikning|kr[öa]fu|krafa|heimabank|grei[ðd]sl|innheimt|R-\d{6}/i.test(String(t || ''));

function ktIPosti(texti) {
  const ut = [];
  for (const m of String(texti || '').matchAll(/(?<!\d)(\d{6})[- ]?(\d{4})(?!\d)/g)) {
    const k = m[1] + m[2], dag = Number(m[1].slice(0, 2)), man = Number(m[1].slice(2, 4));
    // Kennitala byrjar á degi (41–71 hjá félögum) og mánuði — annað 10 stafa rugl (símanúmer, reikningsnúmer) dettur út.
    if (k !== OKKAR_KT && man >= 1 && man <= 12 && ((dag >= 1 && dag <= 31) || (dag >= 41 && dag <= 71)) && !ut.includes(k)) ut.push(k);
  }
  return ut.slice(0, 4);
}

function upphaedirIPosti(texti) {
  const t = String(texti || ''), ut = [];
  const T = '(\\d{1,3}(?:\\.\\d{3})+|\\d{3,7})';
  const reglur = [
    new RegExp(T + '\\s*[.,]?\\s*(?:kr\\b|krónur|isk\\b|,-)', 'gi'),
    new RegExp('(?:\\bkr\\.?|upph[æa][ðd](?:\\s+er|\\s+a[ðd])?\\s*:?)\\s*' + T, 'gi'),
  ];
  for (const r of reglur) for (const m of t.matchAll(r)) { const n = Number(m[1].replace(/\./g, '')); if (n >= 500 && !ut.includes(n)) ut.push(n); }
  return ut;
}

function numerIPosti(texti) {
  const t = String(texti || ''), ut = [];
  const baeta = (n) => { if (!ut.includes(n)) ut.push(n); };
  for (const m of t.matchAll(/R-?\s?(\d{6})(?!\d)/gi)) baeta('R-' + m[1]);
  for (const m of t.matchAll(/reikning(?:ur|i|s|inn|num)?(?:\s+(?:nr|n[úu]mer|no)\.?)?\s*[:#]?\s*(\d{6})(?![\d-])/gi)) baeta('R-' + m[1]);
  return ut;
}

// Raðar: nefnt númer > sama upphæð > nær sama upphæð (±50 kr, innsláttarvilla) > nýjast.
function rada(reikningar, { upphaedir = [], numer = [] } = {}) {
  const med = (reikningar || []).map((r) => {
    let passar = '', stig = 0, munur = 0;
    if (numer.includes(r.num)) { passar = 'numer'; stig = 4; }
    else {
      for (const u of upphaedir) {
        const d = Math.abs(Number(r.kr) - u);
        if (d <= 1 && stig < 3) { passar = 'upphaed'; stig = 3; munur = 0; }
        else if (d <= 50 && stig < 2) { passar = 'naerri'; stig = 2; munur = Math.round(d); }
        // Greiðsla = reikningur + kröfugjald: reikningurinn er þá fáum hundruðum lægri en upphæðin í póstinum (Vélrás: 60.134 á móti 59.839).
        else if (stig < 1 && u - Number(r.kr) > 50 && u - Number(r.kr) <= 600) { passar = 'laegri'; stig = 1; munur = Math.round(u - Number(r.kr)); }
      }
    }
    return Object.assign({}, r, { passar, munur, stig });
  });
  return med.sort((a, b) => b.stig - a.stig || String(b.dags || '').localeCompare(String(a.dags || '')) || String(b.num).localeCompare(String(a.num)));
}

function lysing(linur) {
  const hlutar = (Array.isArray(linur) ? linur : []).map((l) => {
    const desc = String((l && l.desc) || '').replace(/\s*·\s*[−-]\s?\d+\s?%\s*afsl\.?/gi, '').trim(), qty = Number((l && l.qty) || 0);
    if (!desc) return '';
    const laegri = (s) => (/^.[a-záðéíóúýþæö]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);   // „CO₂“ heldur hástafnum
    const y = /^yfirfer[ðd]\s*·\s*(.+?)(?:\.?\s*yfirfer[ðd])?$/i.exec(desc);
    if (y) return 'yfirferð ' + (qty || 1) + ' × ' + laegri(y[1].replace(/\.$/, ''));
    return (qty > 1 ? qty + ' × ' : '') + laegri(desc);
  }).filter(Boolean).slice(0, 6);
  if (!hlutar.length) return '';
  return hlutar.length === 1 ? hlutar[0] : hlutar.slice(0, -1).join(', ') + ' og ' + hlutar[hlutar.length - 1];
}

// Línur reikningsins eins og þær sjást í spjaldinu. Upphæð per línu aðeins þegar summan stemmir við söluna (afslættir o.fl.).
function skjalLinur(linur, samtals) {
  const l = (Array.isArray(linur) ? linur : []).map((x) => ({
    texti: String((x && x.desc) || '').replace(/\s*·\s*[−-]\s?\d+\s?%\s*afsl\.?/gi, '').replace(/\.\s*yfirfer[ðd]$/i, '').trim(),
    qty: Number((x && x.qty) || 0),
    kr: Math.round(Number((x && x.qty) || 0) * Number((x && x.unit_price_ex_vat) || 0) * (1 + Number(x && x.vsk_pct != null ? x.vsk_pct : 24) / 100)),
  })).filter((x) => x.texti);
  const stemmir = Math.abs(l.reduce((a, x) => a + x.kr, 0) - Number(samtals || 0)) <= 2;
  return stemmir ? l : l.map((x) => Object.assign(x, { kr: null }));
}

// Ársþjónusta = yfirferð tækja ásamt akstri eða skýrslugerð. Þá segir svarið það berum orðum (Agnar 12.12.2026).
function arsthjonusta(linur) {
  const l = (Array.isArray(linur) ? linur : []).map((x) => ({ d: String((x && x.desc) || '').trim(), qty: Number((x && x.qty) || 0) }));
  const yf = l.filter((x) => /^yfirfer[ðd]\s*·/i.test(x.d));
  if (!yf.length || !l.some((x) => /^(akstur|sk[ýy]rsluger[ðd])/i.test(x.d))) return [];
  const laegri = (s) => (/^.[a-záðéíóúýþæö]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  const taeki = yf.map((x) => 'yfirferð, ' + (x.qty || 1) + ' × ' + laegri(x.d.replace(/^yfirfer[ðd]\s*·\s*/i, '').replace(/\.?\s*yfirfer[ðd]$/i, '').replace(/\.$/, '')));
  const hitt = l.filter((x) => !yf.some((y) => y.d === x.d)).map((x) => (x.qty > 1 ? x.qty + ' × ' : '') + laegri(x.d.replace(/\s*·\s*[−-]\s?\d+\s?%\s*afsl\.?/gi, '')));
  return taeki.concat(hitt).slice(0, 8);   // einn punktur á línu reikningsins
}

const UNDIRSKRIFT = 'Kveðja,\nSlökkvitæki ehf\nslokkvitaeki@brunaholf.is';
// Skýrt sett upp (Agnar 12.12.2026): hvað þetta er, einn punktur á hvern lið, svo reikningurinn sem fylgir.
function drogTexti(r) {
  const punktar = Array.isArray(r.arsthjonusta) && r.arsthjonusta.length ? r.arsthjonusta : null;
  const vegna = punktar ? 'Reikningurinn er fyrir árlega þjónustu slökkvitækjanna hjá ykkur:\n' + punktar.map((p) => '• ' + p).join('\n')
    : r.lysing ? 'Reikningurinn er vegna: ' + r.lysing + '.' : '';
  return 'Góðan daginn,\n\n' + (vegna
    ? vegna + '\n\nReikningurinn ' + r.num + ' (' + krona(r.kr) + ' kr) fylgir hér með.'
    : 'Meðfylgjandi er reikningur ' + r.num + (r.dags ? ' frá ' + dagsIs(r.dags) : '') + ', ' + krona(r.kr) + ' kr.') + '\n\n' + UNDIRSKRIFT;
}

// Reikningurinn sem má velja ÁN manns (sjálfvirk drög): nákvæmlega ein upphæðar-samsvörun, eða nefnt númer þegar engin upphæð
// er nefnd — og PDF-ið þarf að vera til (annars stæði „meðfylgjandi" án viðhengis). Í öllum vafa: null, maðurinn velur.
function sjalfvalinn(svar) {
  const r = (svar && svar.reikningar) || [], leit = (svar && svar.leit) || { upphaedir: [], numer: [] };
  if (!svar || !svar.spyr) return null;
  let k = [];
  if (!leit.numer.length) k = r.filter((x) => x.passar === 'upphaed' || x.passar === 'naerri');
  else if (leit.numer.length === 1 && !leit.upphaedir.length) k = r.filter((x) => x.passar === 'numer');
  return k.length === 1 && (k[0].pdf || k[0].driveId) ? k[0] : null;
}
const vidhengiFyrir = (r, nafn) => {
  const filename = ((nafn ? String(nafn).replace(/[\\/:*?"<>|]/g, '-') + ' - ' : '') + r.num + '.pdf');
  return r.pdf ? { filename, url: r.pdf } : r.driveId ? { filename, driveId: r.driveId } : null;
};

// Drög sem neita eigin reikningi eða biðja kúnnann um sönnun fara ALDREI fram (Agnar 12.12.2026).
function afneitar(texti) {
  const t = String(texti || '').replace(/\s+/g, ' ');
  return [
    /(finnum|fundum|sj[áa]um|sé ekki|finn ekki)[^.!?]{0,40}\bekki\b[^.!?]{0,60}reikning/i,
    /(finnum|fundum|sj[áa]um)( hins vegar| því miður| þó)? ekki( neinn)? reikning/i,
    /reikning[^.!?]{0,80}(finnst|fannst)( hins vegar| því miður| þó)? ekki/i,
    /(finnst|fannst)[^.!?]{0,40}reikning[^.!?]{0,40}\bekki\b/i,
    /reikning[^.!?]{0,60}(frá|hjá) öðrum a[ðd]ila/i,
    /könnumst( \S+)? ekki/i,
    /(senda|sent|sendir)( \S+){0,3} (afrit|mynd|skj[áa]skot) af (grei[ðd]slu|se[ðd]l|kvittun|reikning)/i,
  ].some((r) => r.test(t));
}

/* ── GÖGN ── lesa(qs) skilar fylki úr PostgREST (kallarinn ræður auðkenningu). */
const q = (s) => encodeURIComponent(String(s));
const listi = (a) => '(' + a.map((x) => q(x)).join(',') + ')';

async function finnaFelog(lesa, { kts, netfang, fyrirtaekiId }) {
  const ktSett = new Set(kts), ids = new Set(), basar = new Set();
  const taka = (rodir) => (rodir || []).forEach((f) => {
    if (f.id != null) ids.add(Number(f.id));
    if (f.customer_base_id != null) basar.add(Number(f.customer_base_id));
    const k = tolur(f.kennitala); if (k.length === 10 && k !== OKKAR_KT && !/^9{6}/.test(k)) ktSett.add(k);
  });
  const VAL = 'fyrirtaeki?select=id,nafn,kennitala,customer_base_id&deleted_at=is.null&';
  if (fyrirtaekiId) taka(await lesa(VAL + 'id=eq.' + Number(fyrirtaekiId)));
  const post = String(netfang || '').trim().toLowerCase();
  if (/^[^@\s*,()]+@[^@\s*,()]+\.[a-z]{2,}$/.test(post)) {
    taka(await lesa(VAL + 'netfang=ilike.' + q(post) + '&limit=5'));
    try {
      (await lesa('charlize_contacts?select=kennitala&netfang=ilike.' + q(post) + '&status=eq.approved&kennitala=not.is.null&limit=3'))
        .forEach((c) => { const k = tolur(c.kennitala); if (k.length === 10) ktSett.add(k); });
    } catch (_) { /* án tengiliða */ }
  }
  if (ktSett.size) taka(await lesa(VAL + 'kennitala=in.' + listi([...ktSett].map(strik).concat([...ktSett])) + '&limit=40'));
  return { kts: [...ktSett], ids: [...ids], basar: [...basar] };
}

async function saekjaReikninga(lesa, felog, grunnslod) {
  const { kts, ids, basar } = felog;
  const eda = [];
  if (kts.length) eda.push('customer_kt.in.' + listi(kts.map(strik).concat(kts)));
  if (ids.length) eda.push('customer_id.in.' + listi(ids));
  if (!eda.length) return [];
  const SVID = 'id,num,samtals,created_at,paid_at,is_credit,status,customer_nafn,customer_kt,credit_of,kredit_a,linur';
  const solur = await lesa(`solur?select=${SVID}&or=(${eda.join(',')})&status=eq.final&order=created_at.desc&limit=60`);
  const nums = solur.filter((s) => !s.is_credit && s.num).map((s) => s.num);
  // Kreditnóta úr appinu vísar á söluna með credit_of (kredit_a tómt) og getur verið á annarri kennitölu: sótt eftir báðum (Charlize C#3779).
  const solIds = solur.filter((s) => !s.is_credit && s.id != null).map((s) => s.id);
  const kEda = [nums.length ? 'kredit_a.in.' + listi(nums) : '', solIds.length ? 'credit_of.in.(' + solIds.join(',') + ')' : ''].filter(Boolean);
  const kredit = kEda.length ? await lesa(`solur?select=num,credit_of,kredit_a,status,is_credit,samtals&is_credit=eq.true&or=(${kEda.join(',')})`) : [];
  const kreditfaerdir = RS.kreditMap(kredit.concat(solur.filter((s) => s.is_credit)), solur.filter((s) => !s.is_credit));
  const dEda = [];
  if (ids.length) dEda.push('fyrirtaeki_id.in.' + listi(ids));
  if (basar.length) dEda.push('customer_base_id.in.' + listi(basar));
  const skjol = dEda.length ? await lesa('customer_documents?select=id,doc_type,invoice_number,amount,doc_date,storage_path,drive_file_id,file_name,is_duplicate' +
    `&doc_type=eq.reikningur&or=(${dEda.join(',')})&order=doc_date.desc.nullslast&limit=300`) : [];
  const slod = (p) => String(grunnslod || '').replace(/\/+$/, '') + '/storage/v1/object/public/samningar/' + encodeURI(String(p).replace(/^samningar\//, ''));
  const ut = new Map();
  const baeta = (num, gogn, sala) => {
    if (!num || kreditfaerdir[num]) return;
    const pdf = RS.velja(sala || { num }, null, skjol);
    ut.set(num, Object.assign({ num, pdf: pdf && pdf.storage_path ? slod(pdf.storage_path) : null, driveId: (pdf && !pdf.storage_path && pdf.drive_file_id) || null }, gogn));
  };
  solur.filter((s) => !s.is_credit && Number(s.samtals) > 0).forEach((s) => baeta(s.num, {
    kr: Math.round(Number(s.samtals)), dags: String(s.created_at || '').slice(0, 10), greitt: !!s.paid_at, saleId: s.id, lysing: lysing(s.linur),
    linur: skjalLinur(s.linur, s.samtals), arsthjonusta: arsthjonusta(s.linur),
  }, s));
  // Reikningar sem eru aðeins til sem skjal (Stólpi og eldri). Númer sölu sem er kreditfærð eða ógild fær ekki far hingað.
  const solNum = new Set(solur.map((s) => s.num));
  skjol.forEach((d) => {
    const num = String(d.invoice_number || '');
    if (!/^R-\d{6}$/.test(num) || d.is_duplicate || solNum.has(num) || ut.has(num) || !(Number(d.amount) > 0)) return;
    baeta(num, { kr: Math.round(Number(d.amount)), dags: String(d.doc_date || '').slice(0, 10), greitt: false, saleId: null, lysing: '' });
  });
  return [...ut.values()];
}

// Allt í einu: póstur inn → raðaðir reikningar út (samsvörun fremst, svo nýjustu), hver með tilbúnu svari.
async function finnaFyrirPost(lesa, post, { fyrirtaekiId, grunnslod, mest = 6 } = {}) {
  const texti = [post.subject, post.body_preview, post.snippet].filter(Boolean).join('\n');
  const felog = await finnaFelog(lesa, { kts: ktIPosti(texti), netfang: post.sender_email, fyrirtaekiId });
  const leit = { upphaedir: upphaedirIPosti(texti), numer: numerIPosti(texti) };
  const radad = rada(await saekjaReikninga(lesa, felog, grunnslod), leit);
  const passa = radad.filter((r) => r.stig > 0);
  const valid = passa.concat(radad.filter((r) => !r.stig)).slice(0, Math.max(mest, passa.length));
  return { spyr: spyrUmReikning(texti), leit, kts: felog.kts.map(strik), ids: felog.ids, basar: felog.basar, reikningar: valid.map((r) => { const { stig, ...x } = r; return Object.assign(x, { texti: drogTexti(x) }); }) };
}

module.exports = { skjalLinur, arsthjonusta, sjalfvalinn, vidhengiFyrir, spyrUmReikning, ktIPosti, upphaedirIPosti, numerIPosti, rada, lysing, drogTexti, afneitar, finnaFelog, saekjaReikninga, finnaFyrirPost, krona };
