// bord-sundurlidun.cjs — sundurliðunin á Þjónustuborðinu (23.11.2026). LAZY: sótt aðeins þegar samantekt er opnuð, ekki í upphafshleðslu.
//
//   GET /api/bord-sundurlidun?e=leid|osott|ek_greitt|ek_sendar[&nu=<ISO>]
//     leid      → { sl{osent,ogreitt,eldri45,a_bid}, bh{osent,ogreitt,eldri45} }   hvor hluti { n, kr, rod[8 stærstu] } eða { omaelt }
//     osott     → { n, kr, aldur{d0_7,d8_30,yfir30,othekkt}, elstu[8] }
//     ek_greitt / ek_sendar → { sl{n,kr,rod}, bh{n,kr,rod}, fra, til }  (7 dagar fram að `nu` = stundinni sem Einkaritarinn skrifaði tölurnar)
//
// AÐEINS LESTUR. Sömu skilyrði og talan sem sundurliðuð er (yfirsyn.cjs / _einkaritari-stadreyndir.cjs) — engar nýjar reglur, sjá _bord-sundurlidun.cjs.
// Aðgangur: sama og yfirsyn.cjs — aðeins stjórnandi (Admin) og aðeins Agnar, Annþór og Lota (prófunaraðgangur lotunnar). Óinnskráður 401, annað 403.
// Hver heimild sér: bregðist ein er hún { omaelt: ástæða } — aldrei 0 og aldrei tóm röð sem lítur út eins og „ekkert".
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');
const HUB = require('./hub-adgangar.cjs');
const D = require('./_bord-sundurlidun.cjs');

const BH = (process.env.BRUNAHOLF_URL || 'https://brunaholf.netlify.app').replace(/\/$/, '');
const LEYFT = ['Agnar', 'Annþór', 'Lota'];
const TIMEOUT = () => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(7000) } : {});

async function bhHausar() {
  const headers = { accept: 'application/json' };
  if (typeof HUB.hubApiToki === 'function') {
    const toki = await HUB.hubApiToki().catch(() => '');
    if (toki) headers[HUB.HUB_TOKI_HAUS || 'x-hub-toki'] = toki;
  }
  return headers;
}
async function sb(slod) {
  const r = await fetch(`${P.SUPABASE_URL}/rest/v1/${slod}`, { headers: { apikey: P.SUPABASE_KEY, Authorization: `Bearer ${P.SUPABASE_KEY}`, 'Content-Type': 'application/json' }, ...TIMEOUT() });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${slod.split('?')[0]}`);
  return t ? JSON.parse(t) : [];
}
async function sbOll(slod) {
  const ut = [];
  for (let off = 0; off < 50000; off += 1000) {
    const r = await sb(`${slod}&limit=1000&offset=${off}`);
    ut.push(...r);
    if (r.length < 1000) break;
  }
  return ut;
}
async function mael(nafn, f) {
  try { return await f(); } catch (e) { console.error('[bord-sundurlidun]', nafn, String((e && e.message) || e).slice(0, 200)); return { omaelt: `${nafn} náðist ekki` }; }
}
const idag = () => new Date().toISOString().slice(0, 10);

async function leid() {
  const [sl, bh] = await Promise.all([
    mael('Kröfur Slökkvitækja', async () => {
      const [osent, ogreidd] = await Promise.all([
        sbOll('v_krafa_ekki_send_adgerd?select=num,customer_nafn,samtals,dagar&order=num.asc'),
        sbOll('v_krafa_ogreidd?select=id,num,customer_nafn,samtals,dagar,flokkur&flokkur=in.(innheimta,a_bid)&order=id.asc'),
      ]);
      return D.slLeid(osent, ogreidd);
    }),
    mael('Kröfu yfirlit Brunahólfs', async () => {
      const r = await fetch(`${BH}/api/krofu-yfirlit-bru`, { headers: await bhHausar(), ...TIMEOUT() });
      if (!r.ok) throw new Error('svar ' + r.status);
      const d = await r.json();
      if (!d || !d.tier1 || !d.tier2) throw new Error('óvænt snið');
      return D.bhLeid(d.tier1, d.tier2, idag());
    }),
  ]);
  return { sl, bh };
}

async function osott() {
  const l = await sbOll('verkbeidnir?select=id,num,customer,verd,dropoff,created_at,klart_at&status=eq.ready&eytt_at=is.null&order=id.asc');
  return D.osott(l, idag());
}

// 7 dagar fram að `nu` (stundin sem Einkaritarinn skrifaði tölurnar) — efri mörk svo raðirnar séu sama mengi og talan á borðinu
async function ekGluggi(e, nuMs) {
  const til = new Date(nuMs), fra = new Date(nuMs - 7 * 86400000);
  const f = fra.toISOString(), t = til.toISOString(), fd = f.slice(0, 10), td = t.slice(0, 10);
  const [sl, bh] = await Promise.all([
    mael('Slökkvitæki', () => (e === 'ek_greitt'
      ? sb(`solur?select=num,customer_nafn,samtals,status,is_credit,greitt_med,paid_at&paid_at=gte.${f}&paid_at=lte.${t}&order=paid_at.desc&limit=1000`)
      : sb(`solur?select=num,customer_nafn,samtals,krafa_sent_at&krafa_sent_at=gte.${f}&krafa_sent_at=lte.${t}&status=neq.void&is_credit=is.false&order=krafa_sent_at.desc&limit=1000`))),
    mael('Brunahólf', () => (e === 'ek_greitt'
      ? sb(`invoices?select=tilvisun,customer_name,upphaed_total,greidsla_date&source=eq.payday&status=eq.PAID&greidsla_date=gte.${fd}&greidsla_date=lte.${td}&order=greidsla_date.desc&limit=1000`)
      : sb(`invoices?select=tilvisun,customer_name,upphaed_total,utgafudagur&source=eq.payday&status=in.(PAID,SENT)&utgafudagur=gte.${fd}&utgafudagur=lte.${td}&order=utgafudagur.desc&limit=1000`))),
  ]);
  const slOk = Array.isArray(sl), bhOk = Array.isArray(bh);
  const x = e === 'ek_greitt' ? D.ekGreitt(slOk ? sl : [], bhOk ? bh : []) : D.ekSendar(slOk ? sl : [], bhOk ? bh : []);
  return { sl: slOk ? x.sl : sl, bh: bhOk ? x.bh : bh, fra: f, til: t };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.stjornandi(event);
  if (hver.villa) return hver.villa;
  const fornafn = String(hver.nafn || '').trim().split(/\s+/)[0];
  if (!LEYFT.includes(fornafn)) return P.json(403, { error: 'Sundurliðunin er aðeins fyrir Agnar og Annþór', bannad: true });
  const qs = event.queryStringParameters || {};
  const e = String(qs.e || '');
  try {
    let svar;
    if (e === 'leid') svar = await leid();
    else if (e === 'osott') svar = await osott();
    else if (e === 'ek_greitt' || e === 'ek_sendar') {
      const nuMs = D.nuUrVidfangi(qs.nu), bedid = Date.parse(String(qs.nu || ''));
      svar = { ...(await ekGluggi(e, nuMs)), nu_gilt: Number.isFinite(bedid) && Math.abs(nuMs - bedid) < 1000 };   // false = nu var of gamalt/framtíð → glugginn er „síðustu 7 dagar frá núna“
    }
    else return P.json(400, { error: 'Óþekkt sundurliðun' });
    return P.json(200, { e, ...svar, maelt_at: new Date().toISOString() });
  } catch (err) {
    console.error('[bord-sundurlidun]', e, String((err && err.message) || err).slice(0, 200));
    return P.json(502, { error: 'Sundurliðunin náðist ekki' });
  }
};
exports._leid = leid; exports._osott = osott;
