// birgdir.cjs — birgðabreytingar MEÐ skráðri sögu (16.12.2026, verk ed8d1469: „þess vegna er ekki hægt að rekja
// hvernig vörur fóru undir 0"). Birgðasíðan skrifaði vorur.birgdir beint úr vafranum og ekkert skráðist.
//
//   POST { action:'magn', vara_id, nytt, fyrir }     innslegin / talin tala; 409 ef staðan hefur breyst síðan
//   POST { action:'magn', vara_id, breyting }        ± Nota: lagt ofan á stöðuna eins og hún er á þjóninum
//        + tegund: 'leidretting' | 'talning' · skyring
//   GET  ?talningar=YYYY-MM-DD                        talningar frá degi
//   GET  ?pantanir=1                                  innkaupapantanir
//   POST { action:'po_vista'|'po_stada'|'po_mottaka'|'po_afturkalla', … }   panta, móttaka, á lager (afturkræft)
//        Kerfið sendir aldrei pöntun sjálft: Agnar sendir og merkir hana senda.
//
// vorur.birgdir er skrifað skilyrt á lesnu stöðuna og hreyfingin skráð í vorur_hreyfingar (RLS án reglna: aðeins
// þjónustulykillinn). Hausinn x-birgdir-skrad segir gagnagrunns-kveikjunni (sql/birgdahreyfingar-sjalfvirkar.sql,
// þegar hún hefur verið keyrð) að skriftin sé þegar skráð. Starfsmannahlið eins og innflutningur.cjs.

const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

const ENGAR_BIRGDIR = ['Þjónusta', 'Vinna og akstur', 'Leiga'];
const TEGUNDIR = ['leidretting', 'talning'];

async function sb(slod, init = {}) {
  const r = await fetch(`${P.SUPABASE_URL}/rest/v1/${slod}`, {
    ...init,
    headers: {
      apikey: P.SUPABASE_KEY,
      Authorization: `Bearer ${P.SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${slod.split('?')[0]}: ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
const skila = { Prefer: 'return=representation' };
const sia = (v) => (v == null ? 'is.null' : `eq.${v}`);
const idOk = (x) => Number.isInteger(Number(x)) && Number(x) > 0;
// null = ótalið (ekki núll). NaN = ógilt gildi.
const heil = (x) => (x === null || x === undefined || x === '' ? null : Number.isInteger(Number(x)) ? Number(x) : NaN);

// ± breyting ofan á stöðu: frádráttur stöðvast við 0 þegar staðan var ekki neikvæð fyrir; viðbót á neikvæða stöðu
// vinnur upp hallann (áður gerði Math.max(0, …) úr −18 + 5 núll og hallinn hvarf).
function beita(nu, d) {
  const b = nu == null ? 0 : Number(nu);
  let n = b + d;
  if (d < 0 && b >= 0) n = Math.max(0, n);
  return Math.round(n);
}

async function skraHreyfingu(rod) {
  try {
    const [ny] = await sb('vorur_hreyfingar', { method: 'POST', headers: skila, body: JSON.stringify(rod) });
    return { hreyfing: ny };
  } catch (e) {
    console.error('[birgdir] hreyfing', e);
    return { hreyfing: null, hreyfing_villa: e && e.message ? e.message : String(e) };
  }
}

// Skrifar vorur.birgdir skilyrt á `nu` (og segir kveikjunni að skráningin komi héðan).
async function skrifaBirgdir(varaId, nu, nytt) {
  const rows = await sb(`vorur?id=eq.${Number(varaId)}&birgdir=${sia(nu)}`, {
    method: 'PATCH', headers: { ...skila, 'x-birgdir-skrad': '1' }, body: JSON.stringify({ birgdir: nytt }) });
  return !!(rows && rows.length);
}

async function lesaVoru(id) {
  const rows = await sb(`vorur?id=eq.${Number(id)}&select=id,nafn,flokkur,birgdir,kostnadarverd`);
  return rows && rows[0];
}

async function magn(b, nafn) {
  if (!idOk(b.vara_id)) return P.json(400, { error: 'Ógilt vörunúmer' });
  const tegund = b.tegund || 'leidretting';
  if (!TEGUNDIR.includes(tegund)) return P.json(400, { error: 'Óþekkt tegund hreyfingar' });
  const v = await lesaVoru(b.vara_id);
  if (!v) return P.json(404, { error: 'Varan fannst ekki' });
  if (ENGAR_BIRGDIR.includes(v.flokkur || '')) return P.json(400, { error: 'Þessi vara er þjónusta og á engar birgðir' });
  const nu = v.birgdir == null ? null : Number(v.birgdir);

  let nytt;
  if (b.breyting != null) {
    const d = Number(b.breyting);
    if (!Number.isInteger(d) || !d) return P.json(400, { error: 'Breytingin þarf að vera heil tala, ekki 0' });
    nytt = beita(nu, d);
  } else {
    nytt = heil(b.nytt);
    if (Number.isNaN(nytt) || (nytt != null && nytt < 0)) return P.json(400, { error: 'Magnið þarf að vera heil tala, 0 eða hærri' });
    if (b.fyrir !== undefined && heil(b.fyrir) !== nu) {
      return P.json(409, { error: `Birgðastaðan hefur breyst á meðan (er nú ${nu == null ? 'ótalin' : nu}). Athugaðu töluna og staðfestu aftur.`, birgdir: nu });
    }
  }
  if (tegund === 'talning' && nytt == null) return P.json(400, { error: 'Talið magn vantar' });

  // Óbreytt: engin skrift. Talning sem staðfestir sömu tölu er samt skráð — hún er staðfesting á lagernum.
  if (nytt === nu && tegund !== 'talning') return P.json(200, { ok: true, fyrir: nu, birgdir: nu, hreyfing: null });
  if (nytt !== nu && !(await skrifaBirgdir(v.id, nu, nytt))) {
    return P.json(409, { error: 'Vörunni var breytt á meðan — ekkert skrifað. Reyndu aftur.' });
  }
  const skyring = b.skyring == null ? null : String(b.skyring).trim().slice(0, 300) || null;
  const s = await skraHreyfingu({
    vara_id: v.id, dags: new Date().toISOString().slice(0, 10), tegund,
    magn: nu != null && nytt != null ? nytt - nu : null,
    birgdir_fyrir: nu, birgdir_eftir: nytt, athugasemd: skyring, skrad_af: nafn || null,
  });
  return P.json(200, { ok: true, fyrir: nu, birgdir: nytt, ...s });
}

// ── Innkaupapantanir (16.12.2026, verk 8eeff6ce) ──────────────────────────────────────────────────────────────────
// lines = [{ vara_id | birgdir_id, nafn, magn, verd, mottekid, mottokur:[{ id, at, af, magn, birgdir_fyrir, birgdir_eftir,
//            kv_fyrir, kv_eftir, heimild_fyrir, aaetlun_fyrir, hreyfing_id, afturkollud_at }] }]
// stada: drog → send → hluti → mottekin · haett (hætt við, engu eytt) · innfl (varan kemur gegnum Innflutning)
const OPNAR = ['drog', 'send', 'hluti'];
const texti = (v, max) => (v == null ? null : String(v).trim().slice(0, max) || null);
const verdTala = (x) => (x === null || x === undefined || x === '' ? null : Number.isFinite(Number(x)) && Number(x) >= 0 ? Number(x) : NaN);

async function lesaPontun(id) {
  const rows = await sb(`innkaupapantanir?id=eq.${Number(id)}&select=*`);
  const p = rows && rows[0];
  if (p) p.lines = Array.isArray(p.lines) ? p.lines : [];
  return p;
}
const uppfaeraPontun = (id, sia2, breyting) => sb(`innkaupapantanir?id=eq.${Number(id)}${sia2}`, { method: 'PATCH', headers: skila, body: JSON.stringify(breyting) });

function hreinsaLinur(linur) {
  const ut = [];
  for (const l of (Array.isArray(linur) ? linur : []).slice(0, 100)) {
    const vara = idOk(l && l.vara_id) ? Number(l.vara_id) : null;
    const birgdir = !vara && idOk(l && l.birgdir_id) ? Number(l.birgdir_id) : null;
    const magn = Number(l && l.magn);
    const verd = verdTala(l && l.verd);
    if (!vara && !birgdir) return { villa: 'Hver lína þarf vöru' };
    if (!Number.isInteger(magn) || magn < 1 || magn > 100000) return { villa: 'Magn þarf að vera heil tala, 1 eða hærri' };
    if (Number.isNaN(verd)) return { villa: 'Ógilt verð' };
    ut.push({ ...(vara ? { vara_id: vara } : { birgdir_id: birgdir }), nafn: texti(l.nafn, 160) || 'Vara', magn, verd, mottekid: 0, mottokur: [] });
  }
  if (!ut.length) return { villa: 'Engin lína í pöntuninni' };
  return { linur: ut };
}

async function poVista(b) {
  const inn = b.pontun || {};
  const h = hreinsaLinur(inn.linur);
  if (h.villa) return P.json(400, { error: h.villa });
  const gogn = { birgi: texti(inn.birgi, 160), notes: texti(inn.notes, 2000), lines: h.linur };
  if (inn.id == null) {
    const [ny] = await sb('innkaupapantanir', { method: 'POST', headers: skila, body: JSON.stringify({ ...gogn, status: 'drog' }) });
    const po = 'PO-' + new Date().getFullYear() + '-' + String(ny.id).padStart(4, '0');
    const [r] = await uppfaeraPontun(ny.id, '', { po_num: po });
    return P.json(200, { pontun: r });
  }
  if (!idOk(inn.id)) return P.json(400, { error: 'Ógilt auðkenni' });
  const rows = await uppfaeraPontun(inn.id, '&status=eq.drog', gogn);
  if (!rows || !rows.length) return P.json(409, { error: 'Aðeins drögum má breyta — hlaðið flipanum aftur' });
  return P.json(200, { pontun: rows[0] });
}

const LEYFD = { send: ['drog'], drog: ['send', 'haett'], haett: ['drog', 'send'], innfl: ['drog', 'send'] };
async function poStada(b) {
  if (!idOk(b.id) || !LEYFD[b.stada]) return P.json(400, { error: 'Ógild breyting' });
  const p = await lesaPontun(b.id);
  if (!p) return P.json(404, { error: 'Pöntunin fannst ekki' });
  if (!LEYFD[b.stada].includes(p.status) || p.lines.some((l) => l.mottekid > 0)) {
    return P.json(409, { error: 'Ekki hægt úr þessari stöðu — hlaðið flipanum aftur', pontun: p });
  }
  const breyting = { status: b.stada };
  if (b.stada === 'send') breyting.sent_at = new Date().toISOString();
  if (b.stada === 'drog') breyting.sent_at = null;
  const rows = await uppfaeraPontun(p.id, `&status=eq.${p.status}`, breyting);
  if (!rows || !rows.length) return P.json(409, { error: 'Pöntuninni var breytt á annarri vél' });
  return P.json(200, { pontun: rows[0] });
}

// Staðan út frá línunum (eftir móttöku eða afturköllun).
function stadaLina(lines, sent) {
  if (lines.every((l) => (l.mottekid || 0) >= l.magn)) return 'mottekin';
  if (lines.some((l) => (l.mottekid || 0) > 0)) return 'hluti';
  return sent ? 'send' : 'drog';
}

// Tekur pöntunina frá (received_at sem útgáfumerki) svo tvær vélar móttaki ekki sama skiptið tvisvar.
async function taka(p, nu) {
  const rows = await uppfaeraPontun(p.id, `&received_at=${p.received_at == null ? 'is.null' : 'eq.' + encodeURIComponent(p.received_at)}`, { received_at: nu });
  return !!(rows && rows.length);
}

async function mottakaVoru(p, l, m, nu, nafn) {
  const v = await sb(`vorur?id=eq.${l.vara_id}&select=id,nafn,birgdir,kostnadarverd,kostnadarverd_heimild,kostnadarverd_aaetlun`).then((r) => r && r[0]);
  if (!v) return { villa: 'Varan fannst ekki' };
  const b0 = v.birgdir == null ? null : Number(v.birgdir);
  const k0 = v.kostnadarverd == null ? null : Number(v.kostnadarverd);
  // Ótalið helst ótalið nema merkt sé að ekkert hafi verið til fyrir.
  const b1 = b0 != null ? b0 + m.magn : m.franull ? m.magn : null;
  const k1 = m.kaupverd && m.verd > 0 ? Math.round(m.verd * 100) / 100 : k0;
  const breyting = {};
  if (b1 !== b0) breyting.birgdir = b1;
  if (k1 !== k0) Object.assign(breyting, { kostnadarverd: k1, kostnadarverd_heimild: 'Innkaupapöntun ' + p.po_num, kostnadarverd_aaetlun: null });
  if (Object.keys(breyting).length) {
    const rows = await sb(`vorur?id=eq.${v.id}&birgdir=${sia(b0)}&kostnadarverd=${sia(k0)}`,
      { method: 'PATCH', headers: { ...skila, 'x-birgdir-skrad': '1' }, body: JSON.stringify(breyting) });
    if (!rows || !rows.length) return { villa: 'Vörunni var breytt á meðan — ekkert skrifað' };
  }
  const s = await skraHreyfingu({
    vara_id: v.id, dags: nu.slice(0, 10), tegund: 'innkaup', magn: m.magn, einingaverd: m.verd, mynt: m.verd == null ? null : 'ISK',
    kostnadarverd: m.verd, kostn_fyrir: k0, kostn_eftir: k1, birgdir_fyrir: b0, birgdir_eftir: b1, tilvisun: p.po_num,
    athugasemd: 'Móttaka' + (p.birgi ? ' · ' + p.birgi : '') + (b0 == null && b1 == null ? ' · lager ótalinn, óbreyttur' : ''), skrad_af: nafn || null,
  });
  return { faersla: { birgdir_fyrir: b0, birgdir_eftir: b1, kv_fyrir: k0, kv_eftir: k1,
    heimild_fyrir: v.kostnadarverd_heimild || null, aaetlun_fyrir: v.kostnadarverd_aaetlun || null, hreyfing_id: s.hreyfing ? s.hreyfing.id : null } };
}

// Verkstæðisefni (birgdir-taflan): enginn hreyfingalisti, en móttakan er skráð á pöntunina og afturkræf.
async function mottakaEfnis(l, m) {
  const v = await sb(`birgdir?id=eq.${l.birgdir_id}&select=id,magn,verd_an_vsk`).then((r) => r && r[0]);
  if (!v) return { villa: 'Varan fannst ekki' };
  const b0 = v.magn == null ? null : Number(v.magn);
  const k0 = v.verd_an_vsk == null ? null : Number(v.verd_an_vsk);
  const b1 = (b0 || 0) + m.magn;
  const k1 = m.kaupverd && m.verd > 0 ? m.verd : k0;
  const rows = await sb(`birgdir?id=eq.${v.id}&magn=${sia(b0)}`, { method: 'PATCH', headers: skila, body: JSON.stringify({ magn: b1, ...(k1 !== k0 ? { verd_an_vsk: k1 } : {}) }) });
  if (!rows || !rows.length) return { villa: 'Vörunni var breytt á meðan — ekkert skrifað' };
  return { faersla: { birgdir_fyrir: b0, birgdir_eftir: b1, kv_fyrir: k0, kv_eftir: k1 } };
}

async function poMottaka(b, nafn) {
  if (!idOk(b.id)) return P.json(400, { error: 'Ógilt auðkenni' });
  const p = await lesaPontun(b.id);
  if (!p) return P.json(404, { error: 'Pöntunin fannst ekki' });
  if (!OPNAR.includes(p.status)) return P.json(409, { error: 'Þessi pöntun tekur ekki við móttöku', pontun: p });
  const val = [];
  for (const x of Array.isArray(b.linur) ? b.linur : []) {
    const i = Number(x && x.i), magn = Number(x && x.magn), verd = verdTala(x && x.verd);
    const l = p.lines[i];
    if (!l) return P.json(400, { error: 'Óþekkt lína' });
    if (!magn) continue;
    if (!Number.isInteger(magn) || magn < 1 || magn > 100000 || Number.isNaN(verd)) return P.json(400, { error: `Ógilt magn eða verð: ${l.nafn}` });
    if (x.mottekid_sed != null && Number(x.mottekid_sed) !== (l.mottekid || 0)) return P.json(409, { error: 'Þegar móttekið á annarri vél — hlaðið flipanum aftur', pontun: p });
    val.push({ i, magn, verd, kaupverd: x.kaupverd === true, franull: x.franull === true });
  }
  if (!val.length) return P.json(400, { error: 'Sláðu inn móttekið magn' });
  const nu = new Date().toISOString();
  if (!(await taka(p, nu))) return P.json(409, { error: 'Pöntuninni var breytt á annarri vél — reyndu aftur' });

  const villur = [];
  let fjoldi = 0;
  for (const m of val) {
    const l = p.lines[m.i];
    const r = l.vara_id ? await mottakaVoru(p, l, m, nu, nafn) : await mottakaEfnis(l, m);
    if (r.villa) { villur.push({ nafn: l.nafn, astaeda: r.villa }); continue; }
    fjoldi++;
    l.mottekid = (l.mottekid || 0) + m.magn;
    l.mottokur = (l.mottokur || []).concat([{ id: nu + '#' + m.i, at: nu, af: nafn || null, magn: m.magn, ...r.faersla }]);
  }
  const [ny] = await uppfaeraPontun(p.id, '', { lines: p.lines, status: stadaLina(p.lines, p.sent_at) });
  return P.json(fjoldi ? 200 : 409, { pontun: ny, villur, ...(fjoldi ? {} : { error: villur.map((v) => `${v.nafn}: ${v.astaeda}`).join(' · ') }) });
}

async function poAfturkalla(b, nafn) {
  if (!idOk(b.id)) return P.json(400, { error: 'Ógilt auðkenni' });
  const p = await lesaPontun(b.id);
  if (!p) return P.json(404, { error: 'Pöntunin fannst ekki' });
  const l = p.lines[Number(b.i)];
  const m = l && (l.mottokur || []).find((x) => x.id === b.mottaka_id && !x.afturkollud_at);
  if (!m) return P.json(404, { error: 'Móttakan fannst ekki eða hefur þegar verið afturkölluð' });
  const nu = new Date().toISOString();
  if (!(await taka(p, nu))) return P.json(409, { error: 'Pöntuninni var breytt á annarri vél — reyndu aftur' });
  const ath = [];
  if (l.vara_id) {
    const v = await sb(`vorur?id=eq.${l.vara_id}&select=id,birgdir,kostnadarverd`).then((r) => r && r[0]);
    if (!v) return P.json(404, { error: 'Varan fannst ekki' });
    const bNu = v.birgdir == null ? null : Number(v.birgdir);
    const kNu = v.kostnadarverd == null ? null : Number(v.kostnadarverd);
    const breyting = {};
    // Lagerinn lækkar um það sem var bætt við (sala eftir móttökuna stendur).
    if (m.birgdir_eftir !== m.birgdir_fyrir && bNu != null) breyting.birgdir = m.birgdir_fyrir == null && bNu === m.birgdir_eftir ? null : bNu - m.magn;
    if (m.kv_eftir !== m.kv_fyrir) {
      if (kNu === m.kv_eftir) Object.assign(breyting, { kostnadarverd: m.kv_fyrir, kostnadarverd_heimild: m.heimild_fyrir || null, kostnadarverd_aaetlun: m.aaetlun_fyrir || null });
      else ath.push('kaupverði var breytt síðan og stendur');
    }
    if (Object.keys(breyting).length) {
      const rows = await sb(`vorur?id=eq.${v.id}&birgdir=${sia(bNu)}&kostnadarverd=${sia(kNu)}`,
        { method: 'PATCH', headers: { ...skila, 'x-birgdir-skrad': '1' }, body: JSON.stringify(breyting) });
      if (!rows || !rows.length) return P.json(409, { error: 'Vörunni var breytt á meðan — reyndu aftur' });
    }
    if (m.hreyfing_id) {
      try { await sb(`vorur_hreyfingar?id=eq.${Number(m.hreyfing_id)}`, { method: 'PATCH', body: JSON.stringify({ afturkallad_at: nu }) }); }
      catch (e) { console.error('[birgdir] hreyfing afturkölluð', e); }
    }
  } else {
    const v = await sb(`birgdir?id=eq.${l.birgdir_id}&select=id,magn,verd_an_vsk`).then((r) => r && r[0]);
    if (!v) return P.json(404, { error: 'Varan fannst ekki' });
    const bNu = v.magn == null ? null : Number(v.magn);
    const rows = await sb(`birgdir?id=eq.${v.id}&magn=${sia(bNu)}`, { method: 'PATCH', headers: skila,
      body: JSON.stringify({ magn: (bNu || 0) - m.magn, ...(Number(v.verd_an_vsk) === m.kv_eftir && m.kv_eftir !== m.kv_fyrir ? { verd_an_vsk: m.kv_fyrir } : {}) }) });
    if (!rows || !rows.length) return P.json(409, { error: 'Vörunni var breytt á meðan — reyndu aftur' });
  }
  m.afturkollud_at = nu;
  m.afturkollud_af = nafn || null;
  l.mottekid = Math.max(0, (l.mottekid || 0) - m.magn);
  const [ny] = await uppfaeraPontun(p.id, '', { lines: p.lines, status: stadaLina(p.lines, p.sent_at) });
  return P.json(200, { pontun: ny, ath });
}

// Talningar frá og með degi (allar vélar sjá sama framvindu; CSV við áramótatalningu, 16. gr. laga 145/1994).
async function talningar(fra) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fra || ''))) return P.json(400, { error: 'Ógild dagsetning' });
  const allar = [];
  for (let off = 0; off < 20000; off += 1000) {
    const s = await sb(`vorur_hreyfingar?tegund=eq.talning&dags=gte.${fra}&afturkallad_at=is.null&select=id,vara_id,birgdir_fyrir,birgdir_eftir,magn,skrad_af,created_at&order=created_at.desc,id.desc&limit=1000&offset=${off}`);
    allar.push(...(s || []));
    if (!s || s.length < 1000) break;
  }
  return P.json(200, { talningar: allar });
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.starfsmadur(event);
  if (hver.villa) return hver.villa;

  try {
    if (event.httpMethod === 'GET') {
      const q = event.queryStringParameters || {};
      if (q.talningar != null) return await talningar(q.talningar);
      if (q.pantanir != null) return P.json(200, { pantanir: (await sb('innkaupapantanir?select=*&order=id.desc&limit=200')) || [] });
      return P.json(400, { error: 'Óþekkt fyrirspurn' });
    }
    if (event.httpMethod !== 'POST') return P.json(405, { error: 'Aðeins GET og POST' });
    let b;
    try { b = JSON.parse(event.body || '{}'); } catch (_) { return P.json(400, { error: 'Ógilt JSON' }); }
    if (b.action === 'magn') return await magn(b, hver.nafn);
    if (b.action === 'po_vista') return await poVista(b);
    if (b.action === 'po_stada') return await poStada(b);
    if (b.action === 'po_mottaka') return await poMottaka(b, hver.nafn);
    if (b.action === 'po_afturkalla') return await poAfturkalla(b, hver.nafn);
    return P.json(400, { error: 'Óþekkt aðgerð' });
  } catch (e) {
    console.error('[birgdir]', e);
    return P.json(502, { error: 'Náði ekki í gögn: ' + (e && e.message ? e.message : String(e)) });
  }
};

exports.beita = beita;
