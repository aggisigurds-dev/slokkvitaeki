// anastasia.cjs — ANASTASIA (12.12.2026): póstsvör til viðskiptavina Slökkvitækis (þrjú hólf).
//
// Agnar 12.12.2026: „setja upp póstsvör út frá póstum sem berast okkur úr öllum pósthólfunum, lærir að þekkja hvað liggur
// á að svara, að ég geti kennt hvernig eigi að svara, hvaða verkferli fari í gang við hvern flokk … einbeitir sér aðeins
// að svörum til viðskiptavina."
//
//   GET  /api/anastasia                                   → { postar[], flokkar[], kennsla[], taln, sleppt }
//   POST /api/anastasia { adgerd:'kenna', regla, flokkur?, digest_id? }   → regla Agnars, orðrétt (flokkur tómur = öll svör)
//   POST /api/anastasia { adgerd:'kennsla_af', id }                       → regla tekin úr notkun (ekki eytt)
//   POST /api/anastasia { adgerd:'flokka', digest_id, flokkur }           → Agnar leiðréttir flokkinn
//   POST /api/anastasia { adgerd:'stada', digest_id, stada }              → 'svarad' | 'sleppt' | 'bidur'
//   POST /api/anastasia { adgerd:'ekki_kunni', digest_id, len? }          → sendandinn (eða lénið) er ekki viðskiptavinur
//   POST /api/anastasia { adgerd:'semja', digest_id }                     → drög: í Afgreiðslu (eldklar-hólfin) eða texti á spjaldið
//   POST /api/anastasia { adgerd:'skjal', digest_id, texti, skjal:{ filename, content }, skradur?, vidvorun?, yfirskrifa? }
//        → drög með PDF sem lota bjó til (hreyfingarlisti o.fl., skill svara-posti). Aðeins eldklar-hólfin; ekkert er sent.
//          Án skradur:true er viðtakandinn ágiskun sem Agnar staðfestir á spjaldinu. Drög sem eru til standa nema yfirskrifa:true.
//
// HÉR ER EKKERT SENT. Drög eldklar@ / bokhald@eldklar verða röð í `afgreidsla` (sama vél og Tilbúin verk: Agnar sendir
// þaðan, með athugunum þjónsins). Hin hólfin þrjú sendast ekki úr þessu kerfi: drögin standa á spjaldinu til afritunar.
// HLIÐ: innskráður stjórnandi (sama og Afgreiðslan) — spjöldin bera póst viðskiptavina úr hólfum sem RLS appsins sýnir ekki.
'use strict';

const P = require('./_portal.cjs');
const H = require('./_radgjafinn-hlid.cjs');
const HUB = require('./hub-adgangar.cjs');
const A = require('./_anastasia.cjs');
const PSV = require('./_postsvar-rod.cjs');
const SV = require('./_svar-reikningur.cjs');

const DAGAR = 21;
const STODUR = ['bidur', 'svarad', 'sleppt'];
const ALMENN_LEN = /^(gmail\.com|simnet\.is|hotmail\.com|outlook\.com|yahoo\.com|internet\.is|icloud\.com|live\.com|visir\.is|mi\.is|vortex\.is)$/i;
const q = (s) => encodeURIComponent(String(s));
const lesa = (qs) => A.lesa(P, qs);
const grunnur = () => String(process.env.URL || 'https://slokkvitaeki.netlify.app').replace(/\/+$/, '');

async function notandi(event) {
  try {
    const h = (event && event.headers) || {};
    const r = await HUB.handler({ httpMethod: 'GET', queryStringParameters: {}, headers: { host: 'slokkvitaeki.netlify.app', cookie: h.cookie || h.Cookie || '' } });
    const s = JSON.parse(r.body);
    return (s && s.user && (s.user.nn || s.user.nafn)) || 'óþekkt';
  } catch (_) { return 'óþekkt'; }
}

// Upsert á anastasia_postar (digest_id er lykillinn).
async function postarSetja(digestId, svid, hver) {
  const r = await fetch(process.env.SUPABASE_URL + '/rest/v1/anastasia_postar?on_conflict=digest_id', {
    method: 'POST',
    headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify(Object.assign({ digest_id: Number(digestId), updated_by: hver, updated_at: new Date().toISOString() }, svid)),
  });
  if (!r.ok) throw new Error('anastasia_postar ' + r.status + ': ' + (await r.text()).slice(0, 160));
  return (await r.json())[0];
}

async function yfirlit(nu = Date.now()) {
  const fra = new Date(nu - DAGAR * 86400000).toISOString();
  const holf = 'account=in.(' + A.HOLF.map((h) => '"' + h + '"').join(',') + ')';
  const [flokkar, kennsla, ekki, yfir, inn, sent, afg] = await Promise.all([
    lesa('anastasia_flokkar?select=*&virkur=is.true&order=rod'),
    lesa('anastasia_kennsla?select=id,flokkur,regla,daemi_digest_id,kennt_af,kennt_at&virk=is.true&order=kennt_at.desc'),
    lesa('anastasia_ekki_kunnar?select=lykill'),
    lesa('anastasia_postar?select=digest_id,flokkur,liggur_a,stada,drog,athugasemd&updated_at=gte.' + q(new Date(nu - 60 * 86400000).toISOString())),
    lesa('email_digest?select=id,account,sender_name,sender_email,subject,body_preview,snippet,received_at,thread_id,message_id,has_attachment&' + holf + '&folder=eq.INBOX&received_at=gte.' + q(fra) + '&order=received_at.desc&limit=1500'),
    lesa('email_digest?select=account,to_addresses,subject,received_at,thread_id&' + holf + '&folder=eq.SENT&received_at=gte.' + q(fra) + '&order=received_at.desc&limit=1500'),
    lesa('afgreidsla?select=id,lykill,stada&lykill=like.svar:*&created_at=gte.' + q(new Date(nu - 45 * 86400000).toISOString()) + '&limit=2000'),
  ]);
  const ekkiSet = new Set(ekki.map((x) => A.lag(x.lykill)));
  const yfirKort = new Map(yfir.map((x) => [Number(x.digest_id), x]));
  const afgKort = new Map(afg.map((x) => [x.lykill, x]));
  const fKort = new Map(flokkar.map((f) => [f.lykill, f]));
  const sleppt = { alls: inn.length, ekki_kunni: {}, svarad: 0, eldra_i_thraedi: 0, afgreitt: 0 };

  // 1) Aðeins erindi frá viðskiptavinum, ósvöruð, og aðeins nýjasta skeytið í hverjum þræði.
  const hopar = new Map();
  for (const e of inn) {
    const y = yfirKort.get(Number(e.id));
    if (y && y.stada === 'ekki_kunni') { sleppt.ekki_kunni['kennt: ekki kúnni'] = (sleppt.ekki_kunni['kennt: ekki kúnni'] || 0) + 1; continue; }
    const ast = A.ekkiKunni(e, ekkiSet);
    if (ast) { sleppt.ekki_kunni[ast] = (sleppt.ekki_kunni[ast] || 0) + 1; continue; }
    if (A.svarad(e, sent)) { sleppt.svarad++; continue; }
    const k = A.netfang(e.sender_email) + '|' + A.efniKjarni(e.subject);
    const h = hopar.get(k);
    if (!h) hopar.set(k, { e, fjoldi: 1, ids: [Number(e.id)] });        // inn er raðað nýjast fyrst
    else { h.fjoldi++; h.ids.push(Number(e.id)); sleppt.eldra_i_thraedi++; }
  }

  // 2) Þekktur kúnni? (netfang, svo lén — almenn lén sanna ekkert)
  const lyklar = new Set();
  for (const h of hopar.values()) { const nf = A.netfang(h.e.sender_email), l = A.len(nf); lyklar.add(nf); if (l && !ALMENN_LEN.test(l)) lyklar.add(l); }
  const kunnar = new Map();
  if (lyklar.size) {
    try {
      const l = [...lyklar].slice(0, 300);
      const vk = await lesa('v_kunni_netfong?select=lykill,via,customer_base_id&lykill=in.(' + l.map((x) => '"' + x.replace(/"/g, '') + '"').map(q).join(',') + ')');
      const ids = [...new Set(vk.map((x) => x.customer_base_id).filter(Boolean))].slice(0, 300);
      const cb = ids.length ? await lesa('customers_base?select=id,nafn,kennitala&id=in.(' + ids.join(',') + ')') : [];
      const cbKort = new Map(cb.map((c) => [c.id, c]));
      const perLykil = new Map();
      for (const x of vk) { const a = perLykil.get(A.lag(x.lykill)) || []; a.push(x); perLykil.set(A.lag(x.lykill), a); }
      // Aðeins ótvíræð tenging: lykill sem bendir á nákvæmlega EINN kúnna.
      for (const [lyk, arr] of perLykil) { const u = [...new Set(arr.map((x) => x.customer_base_id))]; if (u.length === 1 && cbKort.get(u[0])) kunnar.set(lyk, cbKort.get(u[0])); }
    } catch (_) { /* án tengingar: spjöldin sýna „óþekktur sendandi" */ }
  }

  // 3) Flokkur, hvað liggur á, staða draga.
  const postar = [];
  for (const h of hopar.values()) {
    const e = h.e, y = yfirKort.get(Number(e.id)) || null;
    if (y && (y.stada === 'svarad' || y.stada === 'sleppt')) { sleppt.afgreitt++; continue; }
    const nf = A.netfang(e.sender_email), l = A.len(nf);
    const aNetfangi = kunnar.get(nf) || null, kunni = aNetfangi || kunnar.get(l) || null;
    const sjalf = A.flokka(e, flokkar);
    const lyk = (y && y.flokkur && fKort.has(y.flokkur)) ? y.flokkur : sjalf.flokkur;
    const f = fKort.get(lyk) || fKort.get('annad') || { lykill: 'annad', heiti: 'Annað', verkferli: [] };
    const la = A.liggurA(e, f, { fjoldi: h.fjoldi, kunni: !!kunni, nu, handvirkt: y && y.liggur_a });
    const a = e.message_id ? afgKort.get('svar:' + e.message_id) : null;
    if (a && (a.stada === 'framkvaemt' || a.stada === 'sleppt')) { sleppt.afgreitt++; continue; }   // sent eða sleppt í Afgreiðslu: ákvörðun stendur
    const sendist = PSV.POSTHOLF.test(String(e.account || ''));
    postar.push({
      digest_id: Number(e.id), holf: e.account, fra: String(e.sender_name || '').replace(/[<"].*$/, '').trim() || nf, netfang: nf,
      efni: e.subject || '(efnislaust)', texti: A.nyrTexti(e.body_preview || e.snippet || '').slice(0, 900), barst: e.received_at,
      vidhengi: !!e.has_attachment, fjoldi: h.fjoldi,
      flokkur: f.lykill, flokkad_af: (y && y.flokkur) ? 'agnar' : 'regla', flokk_ord: sjalf.flokkur === f.lykill ? sjalf.ord : [],
      svara: f.svara !== false, liggur: la,
      kunni: kunni ? { nafn: kunni.nafn, kt: kunni.kennitala, id: kunni.id, via: aNetfangi ? 'netfang' : 'len' } : null,
      ids: h.ids, sendist,
      drog: a ? { hvar: 'afgreidsla', stada: a.stada, id: a.id } : (y && y.drog ? { hvar: 'spjald', texti: y.drog } : null),
    });
  }
  postar.sort((x, z) => z.liggur.stig - x.liggur.stig || new Date(x.barst) - new Date(z.barst));
  const taln = { alls: postar.length, strax: 0, i_dag: 0, venjulegt: 0, ma_bida: 0, flokkar: {} };
  for (const p of postar) { taln[p.liggur.merki]++; taln.flokkar[p.flokkur] = (taln.flokkar[p.flokkur] || 0) + 1; }
  return {
    ok: true, sott: new Date(nu).toISOString(), dagar: DAGAR, holf: A.HOLF, postar, taln, sleppt,
    flokkar: flokkar.map((f) => ({ lykill: f.lykill, heiti: f.heiti, lysing: f.lysing, liggur_a: f.liggur_a, svara: f.svara !== false, verkferli: f.verkferli || [], svarsnid: f.svarsnid || '', agent: f.agent || '' })),
    kennsla,
  };
}

async function semja(digestId, hver) {
  const e = (await lesa('email_digest?select=id,account,folder,sender_name,sender_email,subject,body_preview,snippet,received_at,thread_id,message_id&id=eq.' + Number(digestId) + '&limit=1'))[0];
  if (!e || A.HOLF.indexOf(e.account) < 0 || /sent/i.test(String(e.folder || ''))) return P.json(404, { error: 'Pósturinn fannst ekki í hólfum Slökkvitækis' });
  const k = await A.kennslaFyrirPost(e);
  const afh = [
    { texti: 'Anastasia samdi drögin' + (k.heiti ? ' (flokkur: ' + k.heiti + ')' : '') + '. Lestu og lagaðu áður en þú sendir.', heimild: 'anastasia · ' + hver },
    { texti: 'Pósturinn: „' + (e.subject || '(efnislaust)') + '“ frá ' + (e.sender_name || e.sender_email || '?'), heimild: 'email_digest #' + e.id, opna: { tegund: 'post', id: e.id } },
  ];
  if (PSV.POSTHOLF.test(String(e.account || ''))) {
    // Sama vél og jafnóðum-drögin (finnur reikninginn og hengir hann við) — röðin fer í Tilbúin verk, Agnar sendir þaðan.
    const BG = require('./postur-jafnodum-background.cjs');
    const d = await BG._semjaDrog(e);
    if (d.hafnad || !String(d.body || '').trim()) return P.json(200, { ok: false, astaeda: d.summary || 'Drögin urðu ekki til' });
    try {
      const rod = await PSV.bua({ tegund: 'tolvupostur', texti: d.body, vidhengi: d.vidhengi, post: { digest_id: e.id } }, afh.concat(d.summary ? [{ texti: 'Erindi: ' + d.summary, heimild: 'Claude' }] : []), 'anastasia');
      return P.json(200, { ok: true, hvar: 'afgreidsla', id: rod && rod.id });
    } catch (err) {
      if (err && err.kodi === 409) return P.json(200, { ok: false, astaeda: err.message });
      throw err;
    }
  }
  // Hólf sem sendast ekki héðan: textinn stendur á spjaldinu.
  const r = await fetch(grunnur() + '/api/postur-reply', {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, await HUB.innriHausar()), signal: AbortSignal.timeout(24000),
    body: JSON.stringify({
      email: { sender_name: e.sender_name || '', sender_email: e.sender_email || '', subject: e.subject || '', body: e.body_preview || e.snippet || '' },
      customer: null, invoices: [], kennsla: k.kennsla, svarsnid: k.svarsnid,
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !String((j && j.body) || '').trim()) return P.json(200, { ok: false, astaeda: (j && (j.error || j.detail)) || ('Drögin urðu ekki til (HTTP ' + r.status + ')') });
  const texti = A.svarSnid(j.body).slice(0, 6000);
  await postarSetja(e.id, { drog: texti }, hver);
  return P.json(200, { ok: true, hvar: 'spjald', texti });
}

const POSTUR_SVID = 'id,account,folder,sender_name,sender_email,subject,body_preview,snippet,received_at,thread_id,message_id';
async function posturinn(digestId) {
  const e = (await lesa('email_digest?select=' + POSTUR_SVID + '&id=eq.' + Number(digestId) + '&limit=1'))[0];
  return e && A.HOLF.indexOf(e.account) >= 0 && !/sent/i.test(String(e.folder || '')) ? e : null;
}
const drogRod = async (e) => (e.message_id ? (await lesa('afgreidsla?select=id,stada,tegund,gogn,astaeda&lykill=eq.' + q('svar:' + e.message_id) + '&limit=1'))[0] : null) || null;
// Úttektarskýrslan sem á heima með reikningnum (Agnar 13.12.2026: „ef einhver býður um reikning, hafa skýrsluna til taks líka“).
// Valreglan er `veljaSkyrslu` í _anastasia.cjs (par í document_pairs, annars eina skýrslan á staðnum það ár, annars engin).
async function skyrslurFyrir(svar) {
  const rl = (svar.reikningar || []).filter((r) => r.num && r.dags);
  if (!rl.length) return {};
  const nums = rl.map((r) => '"' + String(r.num).replace(/"/g, '') + '"');
  const saleIds = rl.map((r) => r.saleId).filter(Boolean);
  // Hver reikningur tilheyrir stað: solur.customer_id er fyrirtaeki_id.
  const sol = saleIds.length ? await lesa('solur?select=id,customer_id,customer_kt&id=in.(' + saleIds.join(',') + ')') : [];
  // customer_id er ekki alltaf fyrirtaeki_id (POS-raðir maí–ágúst 2026): staðurinn gildir aðeins ef kt hans passar við kt sölunnar.
  const cids = [...new Set(sol.map((x) => x.customer_id).filter(Boolean))];
  const fyrirt = cids.length ? await lesa('fyrirtaeki?select=id,kennitala&id=in.(' + cids.join(',') + ')') : [];
  const fyrirtAfId = new Map(fyrirt.map((x) => [Number(x.id), x]));
  const fidAfSolu = new Map(sol.map((x) => [x.id, A.stadurSolu(x, fyrirtAfId.get(Number(x.customer_id)))]));
  const rskj = await lesa('customer_documents?select=id,invoice_number&doc_type=eq.reikningur&invoice_number=in.(' + nums.join(',') + ')');
  const docIdAfNum = {}; rskj.forEach((d) => { (docIdAfNum[d.invoice_number] = docIdAfNum[d.invoice_number] || []).push(d.id); });
  const pr = rskj.length ? await lesa('document_pairs?select=invoice_doc_id,report_doc_id&report_doc_id=not.is.null&invoice_doc_id=in.(' + rskj.map((d) => d.id).join(',') + ')') : [];
  const fids = [...new Set(rl.map((r) => fidAfSolu.get(r.saleId)).filter(Boolean))];
  const SVID = 'id,year,doc_date,file_name,storage_path,drive_file_id,is_duplicate,fyrirtaeki_id';
  const [parSkjol, stadSkjol] = await Promise.all([
    pr.length ? lesa('customer_documents?select=' + SVID + '&id=in.(' + [...new Set(pr.map((x) => x.report_doc_id))].join(',') + ')') : [],
    fids.length ? lesa('customer_documents?select=' + SVID + '&doc_type=eq.uttektarskyrsla&is_duplicate=not.is.true&fyrirtaeki_id=in.(' + fids.join(',') + ')&limit=200') : [],
  ]);
  const parAfDoc = new Map(pr.map((x) => [x.invoice_doc_id, x.report_doc_id])), skjalAfId = new Map(parSkjol.map((x) => [x.id, x]));
  const grunn = String(P.SUPABASE_URL || '').replace(/\/+$/, '');
  const ut = {};
  for (const r of rl) {
    const fid = fidAfSolu.get(r.saleId) || null;
    const parDoc = (docIdAfNum[r.num] || []).map((id) => skjalAfId.get(parAfDoc.get(id))).find(Boolean) || null;
    const v = A.veljaSkyrslu({ par: parDoc, skyrslur: stadSkjol, fid, ar: String(r.dags).slice(0, 4) });
    if (!v) continue;
    const best = v.skjal, ar = best.year || String(best.doc_date || r.dags).slice(0, 4);
    const skjalnafn = (/\.pdf$/i.test(String(best.file_name || '')) ? String(best.file_name) : 'Úttektarskýrsla ' + ar + '.pdf').replace(/[\\/:*?"<>|]/g, '-');
    const slod = best.storage_path ? grunn + '/storage/v1/object/public/samningar/' + encodeURI(String(best.storage_path).replace(/^samningar\//, '')) : 'https://drive.google.com/file/d/' + encodeURIComponent(best.drive_file_id) + '/view';
    ut[r.num] = { id: best.id, ar, dags: best.doc_date || null, adferd: v.adferd, skjalnafn, slod,
      vidhengi: best.storage_path ? { filename: skjalnafn, url: slod } : { filename: skjalnafn, driveId: best.drive_file_id } };
  }
  return ut;
}
const slodAf = (r) => r.pdf || (r.driveId ? 'https://drive.google.com/file/d/' + encodeURIComponent(r.driveId) + '/view' : '');

// Einn skjár (fyrirmynd Agnars 13.12.2026): skjalið sem svarið byggir á og svarið sjálft, fyrir einn póst. Les aðeins.
async function einn(digestId) {
  const e = await posturinn(digestId);
  if (!e) return P.json(404, { error: 'Pósturinn fannst ekki í hólfum Slökkvitækis' });
  let skjal;
  try {
    // Aðeins nýi textinn ræður hvort spurt er um reikning: tilvitnaður þráður („Meðfylgjandi er reikningur nr. …“) gerir það ekki.
    const nyr = Object.assign({}, e, { body_preview: A.nyrTexti(e.body_preview || e.snippet || ''), snippet: '' });
    const s = await SV.finnaFyrirPost(lesa, nyr, { grunnslod: P.SUPABASE_URL });
    const sj = SV.sjalfvalinn(s);
    const sky = await skyrslurFyrir(s).catch(() => ({}));
    skjal = { spyr: !!s.spyr, kts: s.kts || [], sjalfval: sj ? sj.num : null, reikningar: (s.reikningar || []).map((r) => ({
      num: r.num, kr: r.kr, dags: r.dags, greitt: !!r.greitt, passar: r.passar || null, munur: r.munur == null ? null : r.munur,
      lysing: r.lysing || '', linur: r.linur || [], slod: slodAf(r), sendanlegt: !!(r.pdf || r.driveId),
      skyrsla: sky[r.num] ? { ar: sky[r.num].ar, dags: sky[r.num].dags, skjalnafn: sky[r.num].skjalnafn, slod: sky[r.num].slod } : null })) };
  } catch (err) { skjal = { villa: String((err && err.message) || err).slice(0, 160), reikningar: [] }; }
  const a = await drogRod(e);
  let svar = null;
  if (a) {
    const g = a.gogn || {};
    svar = { hvar: 'afgreidsla', id: a.id, stada: a.stada, texti: g.texti || '', vidhengi: (g.vidhengi || []).filter(Boolean).map((v) => v.filename),
      til: g.to || [], fra: g.account || '', ostadfest: A.ostadfest(g), sidasta_tilraun: /^Tilraun kl\./.test(String(a.astaeda || '')) ? a.astaeda : null };
  } else {
    const y = (await lesa('anastasia_postar?select=drog&digest_id=eq.' + Number(e.id) + '&limit=1'))[0];
    if (y && y.drog) svar = { hvar: 'spjald', texti: y.drog, vidhengi: [] };
  }
  return P.json(200, { ok: true, digest_id: Number(e.id), sendist: PSV.POSTHOLF.test(String(e.account || '')), skjal, svar });
}

// Velja reikninginn sem fylgir svarinu (eða taka hann út með num = null). Breytir aðeins drögunum; sendir ekkert.
async function velja(digestId, num, hver, medSkyrslu) {
  const e = await posturinn(digestId);
  if (!e) return P.json(404, { error: 'Pósturinn fannst ekki í hólfum Slökkvitækis' });
  const a = await drogRod(e);
  if (a && a.stada !== 'tilbuid') return P.json(409, { error: 'Svarið er ekki lengur opið (' + a.stada + ')' });
  let texti = null, vidhengi = [];
  if (num) {
    const s = await SV.finnaFyrirPost(lesa, Object.assign({}, e, { body_preview: A.nyrTexti(e.body_preview || e.snippet || ''), snippet: '' }), { grunnslod: P.SUPABASE_URL });
    const r = (s.reikningar || []).find((x) => x.num === String(num));
    if (!r) return P.json(404, { error: 'Reikningurinn ' + num + ' fannst ekki á þennan sendanda' });
    const att = SV.vidhengiFyrir(r);
    if (!att) return P.json(409, { error: 'PDF-ið af ' + r.num + ' er ekki vistað. Opnaðu póstinn í Póstur-flipanum og veldu reikninginn þar.' });
    vidhengi = [att];
    if (medSkyrslu) {
      const sk = (await skyrslurFyrir(s).catch(() => ({})))[r.num];
      if (!sk) return P.json(409, { error: 'Úttektarskýrsla fannst ekki með ' + r.num });
      vidhengi.push(sk.vidhengi);
    }
    // Sami reikningur og þegar fylgir: textinn sem Agnar hefur breytt stendur, aðeins setningin um viðhengin breytist.
    const sami = a && (((a.gogn || {}).vidhengi) || []).some((v) => v && String(v.filename || '').indexOf(r.num) >= 0);
    texti = sami ? String((a.gogn || {}).texti || r.texti) : r.texti;
    texti = medSkyrslu
      ? texti.replace(/(\(\d[\d.]* kr\)) fylgir hér með\./, '$1 og skýrslan fylgja hér með.')
      : texti.replace(/(\(\d[\d.]* kr\)) og skýrslan fylgja hér með\./, '$1 fylgir hér með.');
  }
  if (!PSV.POSTHOLF.test(String(e.account || ''))) {
    if (texti) await postarSetja(e.id, { drog: texti }, hver);
    return P.json(200, { ok: true, hvar: 'spjald' });
  }
  if (!a) {
    if (!texti) return P.json(200, { ok: true });
    try {
      const rod = await PSV.bua({ tegund: 'tolvupostur', texti, vidhengi, post: { digest_id: e.id } },
        [{ texti: 'Reikningurinn ' + num + ' valinn í Anastasiu.', heimild: 'anastasia · ' + hver }], 'anastasia');
      return P.json(200, { ok: true, hvar: 'afgreidsla', id: rod && rod.id });
    } catch (err) { if (err && err.kodi === 409) return P.json(409, { error: err.message }); throw err; }
  }
  const g = Object.assign({}, a.gogn);
  if (texti) g.texti = texti;
  if (vidhengi.length) g.vidhengi = vidhengi; else delete g.vidhengi;
  const hvad = 'Svar fer frá ' + g.account + ' til ' + (g.to || [])[0] + ', í sama þræði („' + g.subject + '“)' + (g.vidhengi ? ', með viðhenginu ' + g.vidhengi.map((v) => v.filename).join(' og ') : '') + '.';
  const r = await P.sbPatch('afgreidsla?id=eq.' + Number(a.id) + '&stada=eq.tilbuid', { gogn: g, hvad_gerist: hvad });
  if (!r.ok) throw new Error('afgreidsla ' + r.status);
  return P.json(200, { ok: true, hvar: 'afgreidsla', id: a.id });
}

// Drög með skjali sem lota teiknaði (01.01.2027, tools/svara-posti.cjs). PDF-ið fer sem base64 í röðina, aldrei í opna geymslu: yfirlit
// viðskiptavinar má ekki eiga slóð. Opin drög við sama pósti standa nema lotan biðji um að skipta þeim út (Agnar gæti hafa breytt þeim);
// sé svarið sent eða sleppt stendur sú ákvörðun (409).
const SKJAL_MEST = 4 * 1024 * 1024;   // Netlify-fall tekur 6 MB í heild, base64 er 4/3
function yfirfaraSkjal(skjal) {
  const nafn = String((skjal && skjal.filename) || '').replace(/[\\/:*?"<>|\r\n]/g, '-').trim().slice(0, 160), content = String((skjal && skjal.content) || '');
  if (!/\.pdf$/i.test(nafn)) return { villa: 'Skjalið þarf að vera PDF með heiti' };
  if (!/^[A-Za-z0-9+/]+=*$/.test(content) || Buffer.from(content.slice(0, 8), 'base64').toString('latin1').slice(0, 5) !== '%PDF-') return { villa: 'Innihaldið er ekki PDF' };
  if (content.length * 0.75 > SKJAL_MEST) return { villa: 'Skjalið er stærra en 4 MB' };
  return { vidhengi: { filename: nafn, content } };
}
async function medSkjali(digestId, b, hver) {
  const s = yfirfaraSkjal(b.skjal), texti = String(b.texti || '').replace(/\r\n/g, '\n').trim();
  if (s.villa) return P.json(400, { error: s.villa });
  if (texti.length < 30 || texti.length > 6000) return P.json(400, { error: 'Svartextann vantar eða hann er of langur' });
  const e = await posturinn(digestId);
  if (!e) return P.json(404, { error: 'Pósturinn fannst ekki í hólfum Slökkvitækis' });
  if (!PSV.POSTHOLF.test(String(e.account || ''))) return P.json(409, { error: e.account + ' sendist ekki úr kerfinu' });
  const a = await drogRod(e);
  // Hverjir fá skjalið? Drög sem eru til halda sínum viðtakendum, og þeir geta verið aðrir eða fleiri en sendandi póstsins.
  const sendandi = String(e.sender_email || '').toLowerCase(), g1 = (a && a.gogn) || null;
  const fa = g1 ? [...new Set([].concat(g1.to || [], g1.cc || []).map((x) => A.netfang(x)).filter(Boolean))] : [A.netfang(sendandi)];
  const einn = fa.length === 1 && fa[0] === A.netfang(sendandi);
  // Óstaðfestur nema annað sé sagt berum orðum, og það á aðeins við sendandann. Viðvörunin er FYRST: síminn sýnir aðeins fyrstu ástæðuna (515).
  const skradur = b.skradur === true && einn;
  const vidvorun = skradur ? '' : [einn ? '' : 'Drögin sem voru til fara á ' + (fa.join(', ') || 'engan') + ', ekki aðeins á sendanda póstsins.', String(b.vidvorun || '').slice(0, 400) || (einn ? 'Viðtakandinn er óstaðfestur.' : '')].filter(Boolean).join(' ');
  const afh = (vidvorun ? [{ texti: '⚠ ' + vidvorun, heimild: 'svara-posti' }] : [])
    .concat([{ texti: 'Lota undirbjó svarið og hengdi ' + s.vidhengi.filename + ' við. Opnaðu skjalið í samtalinu og lestu textann áður en þú sendir.', heimild: 'svara-posti · ' + hver }]);
  if (a && a.tegund !== 'tolvupostur') return P.json(409, { error: 'Við þennan póst er annað verk í Afgreiðslu (' + a.tegund + '), ekki svar. Afgreiddu það fyrst.' });
  if (a && a.stada !== 'tilbuid') return P.json(409, { error: 'Svarið er ekki lengur opið (' + a.stada + ')' });
  if (a && b.yfirskrifa !== true) {
    const g0 = a.gogn || {}, vh = (g0.vidhengi || []).filter(Boolean).map((v) => v.filename);
    return P.json(409, { error: 'Drög eru þegar til við þessum pósti' + (vh.length ? ' með viðhenginu ' + vh.join(', ') : ' án viðhengis') + '. Lestu þau og sendu aftur með --yfirskrifa ef á að skipta þeim út.',
      drog: { id: a.id, texti: g0.texti || '', vidhengi: vh } });
  }
  if (a) {
    const g = Object.assign({}, a.gogn, { texti, vidhengi: [s.vidhengi] });
    // Ný drög, nýtt skjal: eldri staðfesting á netfangi átti við annað skjal og fellur niður.
    delete g.agiskun_stadfest; if (skradur) delete g.agiskun; else g.agiskun = [].concat(g.to || [], g.cc || []);   // orðrétt: „+merki“ í netfangi má ekki falla út, þá passar lásinn ekki
    const r = await P.sbPatch('afgreidsla?id=eq.' + Number(a.id) + '&stada=eq.tilbuid', { gogn: g, af_hverju: afh,
      hvad_gerist: 'Svar fer frá ' + g.account + ' til ' + (g.to || [])[0] + ', í sama þræði („' + g.subject + '“), með viðhenginu ' + s.vidhengi.filename + '. Ekkert annað breytist.' });
    if (!r.ok) throw new Error('afgreidsla ' + r.status);
    const radir = await r.json().catch(() => []);
    if (!radir.length) return P.json(409, { error: 'Svarið var sent eða afgreitt rétt í þessu. Engu var breytt.' });
    return P.json(200, { ok: true, hvar: 'afgreidsla', id: a.id, uppfaert: true, til: g.to || [], cc: g.cc || [], skradur });
  }
  try {
    const rod = await PSV.bua({ tegund: 'tolvupostur', texti, vidhengi: [s.vidhengi], agiskun: !skradur, post: { digest_id: e.id } }, afh, 'svara-posti');
    return P.json(200, { ok: true, hvar: 'afgreidsla', id: rod && rod.id, til: fa, cc: [], skradur });
  } catch (err) { if (err && err.kodi === 409) return P.json(409, { error: err.message }); throw err; }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (!P.dbReady()) return P.json(500, { error: 'Supabase env vantar' });
  const g = await H.hlid(event); if (g) return g;
  try {
    if (event.httpMethod === 'GET') {
      const did = Number((event.queryStringParameters || {}).digest_id);
      return did > 0 ? await einn(did) : P.json(200, await yfirlit());
    }
    if (event.httpMethod !== 'POST') return P.json(405, { error: 'GET eða POST' });
    let b; try { b = JSON.parse(event.body || '{}'); } catch (_) { return P.json(400, { error: 'Ógilt JSON' }); }
    const hver = await notandi(event);
    const id = Number(b.digest_id);
    switch (String(b.adgerd || '')) {
      case 'kenna': {
        const regla = String(b.regla || '').trim().slice(0, 1200);
        if (regla.length < 4) return P.json(400, { error: 'Reglan er tóm' });
        const fl = b.flokkur ? String(b.flokkur) : null;
        if (fl && !(await lesa('anastasia_flokkar?select=lykill&lykill=eq.' + q(fl) + '&limit=1')).length) return P.json(400, { error: 'Óþekktur flokkur' });
        const r = await P.sbPost('anastasia_kennsla', { flokkur: fl, regla, daemi_digest_id: Number.isFinite(id) && id > 0 ? id : null, kennt_af: hver });
        if (!r.ok) throw new Error('anastasia_kennsla ' + r.status);
        return P.json(200, { ok: true, kennsla: (await r.json())[0] });
      }
      case 'kennsla_af': {
        const r = await P.sbPatch('anastasia_kennsla?id=eq.' + Number(b.id), { virk: false });
        return P.json(r.ok ? 200 : 500, { ok: r.ok });
      }
      case 'flokka': {
        if (!(id > 0) || !(await lesa('anastasia_flokkar?select=lykill&lykill=eq.' + q(b.flokkur) + '&limit=1')).length) return P.json(400, { error: 'Póst eða flokk vantar' });
        return P.json(200, { ok: true, rod: await postarSetja(id, { flokkur: String(b.flokkur) }, hver) });
      }
      case 'stada': {
        if (!(id > 0) || STODUR.indexOf(b.stada) < 0) return P.json(400, { error: 'Póst eða stöðu vantar' });
        return P.json(200, { ok: true, rod: await postarSetja(id, { stada: b.stada }, hver) });
      }
      case 'ekki_kunni': {
        if (!(id > 0)) return P.json(400, { error: 'Póst vantar' });
        const e = (await lesa('email_digest?select=sender_email&id=eq.' + id + '&limit=1'))[0];
        if (!e) return P.json(404, { error: 'Pósturinn fannst ekki' });
        const nf = A.netfang(e.sender_email), l = A.len(nf);
        const lyk = b.len && l && !ALMENN_LEN.test(l) ? l : nf;   // heilt lén aðeins þegar beðið er um það og lénið er ekki almennt
        const r = await fetch(process.env.SUPABASE_URL + '/rest/v1/anastasia_ekki_kunnar?on_conflict=lykill', {
          method: 'POST', headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify({ lykill: lyk, astaeda: String(b.astaeda || '').slice(0, 200) || null, kennt_af: hver }),
        });
        if (!r.ok) throw new Error('anastasia_ekki_kunnar ' + r.status);
        await postarSetja(id, { stada: 'ekki_kunni' }, hver);
        return P.json(200, { ok: true, lykill: lyk });
      }
      case 'semja': {
        if (!(id > 0)) return P.json(400, { error: 'Póst vantar' });
        return await semja(id, hver);
      }
      case 'skjal': {
        if (!(id > 0)) return P.json(400, { error: 'Póst vantar' });
        return await medSkjali(id, b, hver);
      }
      case 'velja': {
        if (!(id > 0)) return P.json(400, { error: 'Póst vantar' });
        return await velja(id, b.num ? String(b.num) : null, hver, b.skyrsla === true);
      }
      default: return P.json(400, { error: 'Óþekkt aðgerð' });
    }
  } catch (e) { return P.json(500, { error: String((e && e.message) || e).slice(0, 300) }); }
};
exports._yfirlit = yfirlit;
exports._yfirfaraSkjal = yfirfaraSkjal;
exports._medSkjali = medSkjali;
