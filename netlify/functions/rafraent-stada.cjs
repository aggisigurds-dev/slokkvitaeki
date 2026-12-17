// rafraent-stada.cjs — afhendingarstaða rafrænna reikninga fyrir SENDAR kröfur (verk e2aa1b5b). Lesið af Kröfu yfirliti (166).
//
//   GET /api/rafraent-stada?ids=1,2,3   (mest 100 sölur)  → { ok:true, stada:{ "<sölu-id>": { s, postur } } }
//     s: 'sent'    reikningurinn hefur verið sendur í tölvupósti (at): skráning /api/postur-senda eða Sent-mappan. Gengur fyrir öllu.
//        'hafnad'  Payday hafnaði XML við þessa sendingu (app_problems). postur: true = fór í pósti, false = aðeins krafa í banka.
//        'sleppt'  kennitalan hefur hafnað rafrænu (payday_rafraent_hafnad) → XML ekki reynt.
//        'bidur'   Payday tók við rafræna reikningnum. Móttaka ÓSTAÐFEST.
//        'drog'    aðeins drög í Payday — ekkert farið.
//        'othekkt' ekki sent um Payday, eða fyrir 14.09.2026 (hafnanir þá ekki skráðar).
//   Ósend sala fær enga færslu.
//
// „Móttekið" er viljandi EKKI til: Payday skilar engri kvittun frá skeytamiðlara, svo það verður ekki lesið úr neinum
// gögnum sem til eru. AÐEINS LESTUR — ekkert stofnað, sent, bókað né skrifað. Aðeins starfsfólk.
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

const SKRAD_FRA = '2026-09-14';   // payday-push byrjaði að skrá XML-hafnanir í app_problems
const MINNI_FRA = '2026-11-17';   // payday-push byrjaði að sleppa XML fyrir kennitölu sem hefur hafnað
const SVIGRUM_MS = 10 * 60000;    // höfnun skráist rétt eftir að salan er merkt send; eldri færsla á við fyrri sendingu
const HAMARK = 100;

const kt10 = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length === 10 && d !== '9999999999' ? d : ''; };

const INNANHUSS = /@(eldklar|brunaholf)\.is$/i;
// Úr Sent-möppunni: númer → nýjasti sendingartími reiknings-PDF út úr húsi. Ólæsilegur viðtakandi telst sendur (tvísending er verri).
function sentUrMoppu(rodir) {
  const ut = new Map();
  rodir.forEach((r) => {
    const til = String(r.to_addresses || '').match(/[^\s<>,;"'()[\]]+@[^\s<>,;"'()[\]]+/g) || [];
    if (til.length && til.every((x) => INNANHUSS.test(x))) return;
    [].concat(r.attachment_names || []).forEach((nafn) => {
      const m = /reikning[^\\/]*?(R-\d{6})/i.exec(String(nafn));
      if (!m) return;
      const n = m[1].toUpperCase();
      if (!ut.has(n) || Date.parse(r.received_at) > Date.parse(ut.get(n))) ut.set(n, r.received_at);
    });
  });
  return ut;
}

function meta(sala, { hofnun, minni, drog, sent: sentPostur } = {}) {
  if (!sala || !sala.krafa_sent_at) return null;
  if (sentPostur) return { s: 'sent', postur: true, at: sentPostur };
  if (drog) return { s: 'drog', postur: null };
  const sent = Date.parse(sala.krafa_sent_at);
  if (hofnun && Date.parse(hofnun.ts) >= sent - SVIGRUM_MS) {
    const d = String(hofnun.detail || '');
    return { s: 'hafnad', postur: /EKKI sendur í pósti/.test(d) ? false : /og sendur í pósti/.test(d) ? true : null };
  }
  if (!sala.dk_invoice_id || sent < Date.parse(SKRAD_FRA)) return { s: 'othekkt', postur: null };
  if (minni && sent >= Date.parse(MINNI_FRA) && sent >= Date.parse(minni.fyrst_hafnad_at)) return { s: 'sleppt', postur: null };
  return { s: 'bidur', postur: null };
}

async function lesa(qs) {
  const r = await P.sbGet(qs);
  if (!r.ok) throw new Error(qs.split('?')[0] + ' HTTP ' + r.status);
  return r.json();
}

async function stadaSolna(ids) {
  const solur = await lesa('solur?id=in.(' + ids.join(',') + ')&select=id,num,created_at,customer_id,customer_kt,krafa_sent_at,dk_invoice_id');
  const sendar = solur.filter((s) => s.krafa_sent_at);
  if (!sendar.length) return {};
  // kennitalan eins og payday-push finnur hana: af sölunni, annars af staðnum
  const stadir = [...new Set(sendar.filter((s) => !kt10(s.customer_kt) && s.customer_id).map((s) => s.customer_id))];
  const stadKt = new Map();
  if (stadir.length) (await lesa('fyrirtaeki?id=in.(' + stadir.join(',') + ')&select=id,kennitala')).forEach((f) => stadKt.set(f.id, f.kennitala));
  const ktSolu = (s) => kt10(s.customer_kt) || kt10(stadKt.get(s.customer_id));
  const fingur = sendar.map((s) => '"payday_xml_hafnad|' + s.id + '"').join(',');
  const kts = [...new Set(sendar.map(ktSolu).filter(Boolean))];
  const paydayId = sendar.map((s) => String(s.dk_invoice_id || '')).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const numer = [...new Set(sendar.map((s) => String(s.num || '')).filter((n) => /^R-\d{6}$/.test(n)))];
  const fra = sendar.map((s) => s.created_at || s.krafa_sent_at).sort()[0];
  const [hafnanir, minni, drog, skrad, moppa] = await Promise.all([
    lesa('app_problems?kind=eq.payday_xml_hafnad&fingerprint=in.(' + encodeURIComponent(fingur) + ')&select=fingerprint,ts,detail&order=ts.asc'),
    kts.length ? lesa('payday_rafraent_hafnad?kt=in.(' + kts.join(',') + ')&virkt=is.true&select=kt,fyrst_hafnad_at') : [],
    paydayId.length ? lesa('payday_invoices_slokk?payday_id=in.(' + paydayId.join(',') + ')&status=eq.DRAFT&select=payday_id') : [],
    numer.length ? lesa('app_kv?key=in.(' + encodeURIComponent(numer.map((n) => '"reikningur_sendur:' + n + '"').join(',')) + ')&select=key,value') : [],
    lesa('email_digest?folder=eq.SENT&has_attachment=is.true&received_at=gte.' + encodeURIComponent(fra) + '&select=received_at,to_addresses,attachment_names&order=received_at.desc&limit=1000'),
  ]);
  const sendirPostar = sentUrMoppu(moppa);
  skrad.forEach((r) => { const n = String(r.key).split(':')[1], at = r.value && r.value.at; if (at && !(Date.parse(sendirPostar.get(n)) > Date.parse(at))) sendirPostar.set(n, at); });
  const hofnunFyrir = new Map(); hafnanir.forEach((h) => hofnunFyrir.set(String(h.fingerprint).split('|')[1], h)); // nýjasta vinnur
  const minniFyrir = new Map(minni.map((m) => [m.kt, m]));
  const drogin = new Set(drog.map((d) => String(d.payday_id)));
  const ut = {};
  sendar.forEach((s) => { ut[s.id] = meta(s, { hofnun: hofnunFyrir.get(String(s.id)), minni: minniFyrir.get(ktSolu(s)), drog: drogin.has(String(s.dk_invoice_id)), sent: sendirPostar.get(String(s.num || '')) }); });
  return ut;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  const g = await H.krefjastStarfsmanns(event);
  if (g) return g;
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(500, { error: 'Supabase env vantar' });
  const ids = [...new Set(String((event.queryStringParameters || {}).ids || '').split(',').map((x) => x.trim()).filter((x) => /^\d{1,12}$/.test(x)))];
  if (!ids.length || ids.length > HAMARK) return P.json(400, { error: 'ids: 1–' + HAMARK + ' sölur' });
  try {
    return P.json(200, { ok: true, stada: await stadaSolna(ids) });
  } catch (e) {
    console.warn('[rafraent-stada]', String((e && e.message) || e).slice(0, 200));
    return P.json(502, { error: 'Náði ekki að lesa afhendingarstöðuna' });
  }
};
exports.meta = meta;
