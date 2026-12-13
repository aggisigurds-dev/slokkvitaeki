// anastasia.cjs — ANASTASIA (12.12.2026): póstsvör til viðskiptavina úr hólfunum fimm.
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
    const kunni = kunnar.get(nf) || kunnar.get(l) || null;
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
      kunni: kunni ? { nafn: kunni.nafn, kt: kunni.kennitala, id: kunni.id } : null,
      sendist,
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
  if (!e || A.HOLF.indexOf(e.account) < 0 || /sent/i.test(String(e.folder || ''))) return P.json(404, { error: 'Pósturinn fannst ekki í hólfunum fimm' });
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
      felag: /^(brunaholf|bokhald)@brunaholf\.is$/i.test(e.account) ? 'brunaholf' : 'slokkvitaeki',
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !String((j && j.body) || '').trim()) return P.json(200, { ok: false, astaeda: (j && (j.error || j.detail)) || ('Drögin urðu ekki til (HTTP ' + r.status + ')') });
  await postarSetja(e.id, { drog: String(j.body).slice(0, 6000) }, hver);
  return P.json(200, { ok: true, hvar: 'spjald', texti: String(j.body) });
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (!P.dbReady()) return P.json(500, { error: 'Supabase env vantar' });
  const g = await H.hlid(event); if (g) return g;
  try {
    if (event.httpMethod === 'GET') return P.json(200, await yfirlit());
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
      default: return P.json(400, { error: 'Óþekkt aðgerð' });
    }
  } catch (e) { return P.json(500, { error: String((e && e.message) || e).slice(0, 300) }); }
};
exports._yfirlit = yfirlit;
