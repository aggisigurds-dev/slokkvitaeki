// kerfisyfirlit.cjs — undirlög Yfirsýnarinnar á Þjónustuborðinu: „Gögn" og „Kerfi" (10.12.2026).
//
// Agnar 10.12.2026: „taka allt saman, alla virknina í kerfinu og sett í 1-2 þéttar undirsíður á yfirlitssíðunni …
// stöðuna á öllu kerfinu, gagnagrunni, tengingum". Sama dag sást að enginn hafði samþykkt úr Biðstofu kúnnaminnisins
// síðan 26.11. (406 í bið) — það sást hvergi nema á Jarvis. Þetta fall safnar stöðunni á EINN stað.
//
//   GET /api/kerfisyfirlit → { gogn{lindir,postholf,keyrslur}, kerfi{tengingar,velar,grunnur,minni,utgafur,agentar},
//                              ljos{gogn,kerfi}, athygli[], maelt_at }
//
// Aðeins STJÓRNANDI og sami hópur og Yfirsýnin (yfirsyn.cjs). AÐEINS LESTUR — ekkert innsog er ræst héðan og
// /api/kerfisheilsa er ALDREI kallað með ?test (það kallar út úr húsi). Engar nýjar reglur um ferskleika: staða hverrar
// gagnalindar er sú sem /api/data-sources-status reiknar (ein regla, einn staður), tengingar úr /api/kerfisheilsa.
// Náist heimild ekki er hún `{ omaelt: ástæða }` — aldrei 0 og aldrei grænt.
// Einkapósthólf Agnars er síað út alls staðar; lyklar og aðgerðaslóðir (adgerdir) fara aldrei í svarið.
require('./_bh-toki.cjs');
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

const BH = (process.env.BRUNAHOLF_URL || 'https://brunaholf.netlify.app').replace(/\/$/, '');
const LEYFT = ['Agnar', 'Annþór', 'Bjarndís', 'Lota'];
const EINKA = /aggisigurds@gmail\.com/i;
const TIMI = 8000;                       // hámark á hvert ytra kall — eitt hægt kall má ekki fella allt svarið
const KLST = 3600000, DAGUR = 86400000;

async function mael(nafn, f) {
  try { return await f(); } catch (e) { console.error('[kerfisyfirlit]', nafn, String((e && e.message) || e).slice(0, 200)); return { omaelt: `${nafn} náðist ekki` }; }
}
async function bh(slod) {
  const r = await fetch(BH + slod, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(TIMI) });
  if (!r.ok) throw new Error(`${slod} svaraði ${r.status}`);
  return r.json();
}
const sbHausar = (auka) => Object.assign({ apikey: P.SUPABASE_KEY, Authorization: `Bearer ${P.SUPABASE_KEY}` }, auka || {});
async function sb(slod) {
  const r = await fetch(`${P.SUPABASE_URL}/rest/v1/${slod}`, { headers: sbHausar(), signal: AbortSignal.timeout(TIMI) });
  if (!r.ok) throw new Error(`${r.status} ${slod.split('?')[0]}`);
  return r.json();
}
// Fjöldi raða án þess að sækja þær (content-range: 0-0/N).
async function sbFjoldi(slod) {
  const r = await fetch(`${P.SUPABASE_URL}/rest/v1/${slod}`, { headers: sbHausar({ Prefer: 'count=exact', 'Range-Unit': 'items', Range: '0-0' }), signal: AbortSignal.timeout(TIMI) });
  if (!r.ok && r.status !== 416) throw new Error(`${r.status} ${slod.split('?')[0]}`);
  const m = /\/(\d+)$/.exec(r.headers.get('content-range') || '');
  if (!m) throw new Error('fjöldi fékkst ekki');
  return +m[1];
}
const ok = (x) => x && !x.omaelt;
const klstFra = (iso) => (iso ? (Date.now() - Date.parse(iso)) / KLST : null);
const dagarFra = (iso) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / DAGUR) : null);
const LIT = { fresh: 'gr', aging: 'or', stale: 'rd', unknown: 'gy', graent: 'gr', gult: 'or', raudt: 'rd', graat: 'gy' };
const PROFANLEG = ['payday', 'timavera', 'claude-status'];   // id sem ?test=<id> í kerfisheilsu Brunahólfs þekkir (auk tengdra google:-hólfa)
const ROD = { rd: 3, or: 2, gy: 1, gr: 0 };
const verst = (litir) => litir.reduce((a, b) => (ROD[b] > ROD[a] ? b : a), 'gr');

// Áætlaðar keyrslur. Áætlunin speglar netlify.toml beggja vefja og Task Scheduler á brúartölvunum — EKKI
// automation_jobs.schedule (frjáls texti, rangur á köflum). `max` = klst. sem mega líða áður en línan gulnar.
const KEYRSLUR = [
  { job: 'timavera-pull', heiti: 'Tímavera', aetlun: 'á 2 klst. fresti', hvar: 'ský', max: 5 },
  { job: 'gmail-ingest', heiti: 'Póstur (Gmail-hólf)', aetlun: 'á 2 klst. fresti', hvar: 'ský', max: 5 },
  { job: 'luna-bridge', heiti: 'Póstur (Thunderbird)', aetlun: 'brúartölvur, jafnóðum', hvar: 'brú', max: 5 },
  { job: 'payday-pull', heiti: 'Payday Brunahólf', aetlun: 'kl. 07 og 15', hvar: 'ský', max: 20 },
  { job: 'payday-sync-cron', heiti: 'Payday Slökkvitæki', aetlun: 'kl. 10 og 15', hvar: 'ský', max: 22 },
  { job: 'payday-reikningur-spegla', heiti: 'Payday reikningar (spegill)', aetlun: 'kl. 07:20 og 15:20', hvar: 'ský', max: 20 },
  { job: 'drog-timar', heiti: 'Tímar á drög', aetlun: 'á 2 klst. fresti', hvar: 'ský', max: 5 },
  { job: 'redder-read', heiti: 'Redder úr Drive', aetlun: 'kl. 09:50, 13:50, 17:50', hvar: 'ský', max: 30 },
  { job: 'redder-bridge', heiti: 'Redder úr pósti', aetlun: 'brúartölva', hvar: 'brú', max: 30 },
  { job: 'ajour-fetch', heiti: 'Ajour skráningar', aetlun: 'kl. 06:45', hvar: 'brú', max: 30 },
  { job: 'ajour-yfirlit', heiti: 'Ajour punktar', aetlun: 'á klst. fresti', hvar: 'brú', max: 5 },
  { job: 'bok-teya-uppfaera', heiti: 'Teya uppgjör', aetlun: 'kl. 13:30', hvar: 'ský', max: 30 },
  { job: 'storage-backup', heiti: 'Afrit gagna', aetlun: 'kl. 03:00', hvar: 'ský', max: 30 },
];
function keyrslulitur(k, r) {
  if (!r || !r.sidast) return 'gy';
  if (!/^(success|ok)$/i.test(String(r.stada || ''))) return 'rd';
  const a = klstFra(r.sidast);
  if (a <= k.max) return 'gr';
  // brúartölvur sofa um nætur og helgar: gult þar til 3 sólarhringar eru liðnir
  return a <= (k.hvar === 'brú' ? 72 : k.max * 3) ? 'or' : 'rd';
}

// Pósthólfin fimm. `leid` segir hvernig hólfið er lesið: gmail = skýið (takki „Lesa" virkar), bru = Thunderbird á
// brúartölvunum (luna-bridge) — þar er enginn takki, lesturinn gerist á vélunum. slokkvitaeki@brunaholf.is er
// aðalhólf Slökkvitækja (Agnar 10.12.2026) og stendur fremst.
const HOLF = [
  { netfang: 'slokkvitaeki@brunaholf.is', leid: 'bru', merki: 'aðalhólf Slökkvitækja' },
  { netfang: 'eldklar@eldklar.is', leid: 'gmail', sam: 'postur-eldklar' },
  { netfang: 'bokhald@eldklar.is', leid: 'gmail', sam: 'postur-bokhald' },
  { netfang: 'Brunaholf@brunaholf.is', leid: 'bru' },
  { netfang: 'bokhald@brunaholf.is', leid: 'bru' },
];   // brunaholfehf@gmail.com er sleppt viljandi (Agnar 10.12.2026: „sleppa því“)

async function gogn() {
  const [dss, ss, pdSl, lesid] = await Promise.all([
    mael('Staða gagnalinda', () => bh('/api/data-sources-status')),
    mael('Keyrsluskrá', () => bh('/api/stjornstod-stada')),
    mael('Payday SL', async () => { const r = await sb('payday_invoices_slokk?select=updated_at&order=updated_at.desc&limit=1'); return { samstillt: r[0] ? r[0].updated_at : null }; }),
    mael('Lestur pósthólfa', async () => {
      const ut = {};
      await Promise.all(HOLF.map(async (h) => {
        const r = await sb(`email_digest?account=eq.${encodeURIComponent(h.netfang)}&select=fetched_at&order=fetched_at.desc&limit=1`);
        ut[h.netfang] = r[0] ? r[0].fetched_at : null;
      }));
      return ut;
    }),
  ]);
  const keyr = ok(ss) ? (ss.keyrslur || {}) : null;
  const tengd = ok(ss) ? (ss.postholf || []).filter((p) => !EINKA.test(p.netfang || '')) : [];

  let lindir;
  if (!ok(dss)) lindir = dss;
  else {
    lindir = (dss.sources || []).map((s) => ({
      key: s.key, heiti: s.label, nyjast: s.newest_real || null, samstillt: s.last_import || null, aldur: s.age_days,
      lit: s.inactive ? 'rd' : (LIT[s.status] || 'gy'), fjoldi: s.count == null ? null : s.count,
      skyring: s.inactive ? (s.inactive_reason || 'óvirkt') : (s.aukalina || s.details || ''),
    }));
    // Payday Slökkvitækja er ekki í data-sources-status (hún er Slökkvitækis-megin): sama regla og Heimildir í 523.
    if (ok(pdSl)) {
      const k = klstFra(pdSl.samstillt);
      lindir.push({ key: 'payday-sl', heiti: 'Payday · Slökkvitæki', nyjast: null, samstillt: pdSl.samstillt, aldur: k == null ? null : Math.floor(k / 24),
        lit: k == null ? 'gy' : k < 26 ? 'gr' : k < 72 ? 'or' : 'rd', fjoldi: null, skyring: 'reikningar Slökkvitækja úr Payday' });
    } else lindir.push({ key: 'payday-sl', heiti: 'Payday · Slökkvitæki', lit: 'gy', omaelt: pdSl.omaelt });
  }

  const reikn = ok(dss) ? (dss.email_accounts || []) : null;
  const bru = keyr && keyr['luna-bridge'];
  const postholf = HOLF.map((h) => {
    const e = reikn && reikn.find((x) => String(x.account).toLowerCase() === h.netfang.toLowerCase());
    const t = tengd.find((x) => String(x.netfang).toLowerCase() === h.netfang.toLowerCase());
    const sl = ok(lesid) ? lesid[h.netfang] : null;
    // Hólf sem data-sources-status þekkir ekki (ekki í EXPECTED þar) metum við af eigin lestri: nýjasti póstur í email_digest.
    const leid = t && t.tengt ? 'gmail' : h.leid;
    let lit, nyjast = e ? e.newest : null, aldur = e ? e.age_days : null;
    if (e) lit = e.status === 'not_connected' ? 'rd' : (LIT[e.status] || 'gy');
    else if (!reikn || !ok(lesid)) lit = 'gy';
    else if (!sl) lit = 'gy';
    else { aldur = dagarFra(sl); lit = aldur <= 2 ? 'gr' : aldur <= 14 ? 'or' : 'rd'; }
    return {
      netfang: h.netfang, leid, merki: h.merki || null, sam: h.sam || null, nyjast, aldur, lit,
      lesid: sl, tengt: leid === 'gmail' ? (t ? !!t.tengt : null) : null,
      bru_sidast: leid === 'bru' && bru ? bru.sidast : null,
    };
  });

  const keyrslur = keyr ? KEYRSLUR.map((k) => {
    const r = keyr[k.job];
    return { job: k.job, heiti: k.heiti, aetlun: k.aetlun, hvar: k.hvar, sidast: r ? r.sidast : null, stada: r ? r.stada : null, lit: keyrslulitur(k, r) };
  }) : { omaelt: ss.omaelt };

  return { lindir, postholf, keyrslur };
}

async function minni() {
  const vika = new Date(Date.now() - 7 * DAGUR).toISOString(), tvaer = new Date(Date.now() - 14 * DAGUR).toISOString();
  const [st, elsti, sidast, nyV, fyrriV] = await Promise.all([
    bh('/api/charlize-stada'),
    sb('charlize_inbox?status=eq.pending&select=created_at&order=created_at.asc&limit=1'),
    // Biðstofan skráir ekki hvenær samþykkt var; nýjasta færslan sem kom úr pósti inn í kúnnaminnið er sú stund.
    sb('charlize_knowledge?scope=eq.kunni&agent=eq.postur&select=created_at&order=created_at.desc&limit=1'),
    sbFjoldi(`charlize_knowledge?scope=eq.kunni&created_at=gte.${vika}&select=id`),
    sbFjoldi(`charlize_knowledge?scope=eq.kunni&created_at=gte.${tvaer}&created_at=lt.${vika}&select=id`),
  ]);
  const k = st.knowledge || {}, ku = st.kunni || {}, bid = (st.inbox && st.inbox.pending) || 0;
  const elstiD = elsti[0] ? dagarFra(elsti[0].created_at) : null, sidastD = sidast[0] ? dagarFra(sidast[0].created_at) : null;
  const lit = !bid ? 'gr' : (elstiD > 14 || sidastD > 14) ? 'rd' : (elstiD > 7 || sidastD > 7) ? 'or' : 'gr';
  return { virkar: k.active, ureltar: k.superseded, rangar: k.wrong, svid: k.per_scope || {}, faerslur: ku.faerslur, felog: ku.felog, af: ku.af,
    bid, elsti_bid: elsti[0] ? elsti[0].created_at : null, elsti_dagar: elstiD, sidast_ur_bid: sidast[0] ? sidast[0].created_at : null, sidast_dagar: sidastD,
    ny_vika: nyV, fyrri_vika: fyrriV, lit };
}

async function kerfi() {
  const [th, vl, gr, vi, mi, ut, ag, lo] = await Promise.all([
    mael('Tengingar', async () => {
      const j = await bh('/api/kerfisheilsa');
      // lyklaskráin (id „l:…“) er ekki tenging: rauð lyklafærsla á ekki að teljast „tenging niðri“
      const s = (j.services || []).filter((x) => !/^l:/.test(String(x.id)) && !EINKA.test(JSON.stringify([x.id, x.heiti, x.undir])));
      const c = { gr: 0, or: 0, rd: 0, gy: 0 };
      const thj = s.map((x) => { const lit = LIT[x.status] || 'gy'; c[lit]++; return { id: x.id, hopur: x.hopur, heiti: x.heiti, lit, profad: x.profad || null, skyring: String(x.detail || '').slice(0, 140), prof: PROFANLEG.includes(String(x.id)) || (/^google:/.test(String(x.id)) && x.status !== 'graat') }; });
      return { thjonustur: thj, i_lagi: c.gr, athuga: c.or, nidri: c.rd, a_ekki_vid: c.gy, skodad: j.checked_at };
    }),
    mael('Vélar', async () => {
      const j = await bh('/api/vel-heartbeat');
      return (j.velar || []).map((v) => ({ vel: v.vel, aldur_min: v.aldur_min, lit: LIT[v.status] || 'gy', heimild: v.heimild, at: v.at,
        athugasemd: String(v.athugasemd || '').slice(0, 80), repo: Array.isArray(v.repos) ? v.repos.length : 0 }));
    }),
    mael('Gagnagrunnur', async () => { const t0 = Date.now(); await sb('app_settings?select=id&limit=1'); return { ms: Date.now() - t0 }; }),
    mael('Villuvakt', async () => { const j = await bh('/api/villur?dagar=7'); return j.counts || {}; }),
    mael('Kúnnaminni', minni),
    mael('Útgáfa Brunahólfs', async () => bh('/build.json')),
    mael('Agentaskrá', async () => {
      const j = await bh('/data/agentar-stada.json'), a = j.atridi || [];
      const tel = (t) => a.filter((x) => x.tegund === t).length;
      return { agentar: tel('agent'), skills: tel('skill'), gulir: a.filter((x) => x.merki === '🟡').length, raudir: a.filter((x) => x.merki === '🔴').length, nyjast: j.nyjast };
    }),
    mael('Lotur', async () => { const j = await bh('/api/lotur'), r = j.rows || []; return { lotur: r.length, olokid: r.filter((x) => x.olokid).length, sidast: r[0] ? r[0].last_at : null, fra: j.since }; }),
  ]);
  return { tengingar: th, velar: vl, grunnur: ok(gr) ? Object.assign(gr, { afrit: null, villur: vi }) : gr,
    minni: mi, utgafur: { bh: ut }, agentar: ag, lotur: lo };
}

// Rauðu atriðin fara í „Þarf athygli" á forsíðulaginu, svo stopp sjáist án þess að opna undirlögin.
function athygli(g, k) {
  const l = [];
  if (Array.isArray(g.lindir)) g.lindir.filter((x) => x.lit === 'rd').forEach((x) => l.push({ lag: 'gogn', lit: 'rd', t: x.heiti, u: x.aldur != null ? x.aldur + ' d. gamalt' : 'úrelt', titill: x.skyring || '' }));
  g.postholf.filter((x) => x.lit === 'rd').forEach((x) => l.push({ lag: 'gogn', lit: 'rd', t: x.netfang, u: 'enginn nýr póstur', titill: 'Pósthólfið hefur ekki skilað pósti nýlega' }));
  if (Array.isArray(g.keyrslur)) g.keyrslur.filter((x) => x.lit === 'rd').forEach((x) => l.push({ lag: 'gogn', lit: 'rd', t: x.heiti, u: 'keyrsla stopp', titill: `${x.aetlun} · síðasta staða: ${x.stada || 'engin'}` }));
  if (ok(k.tengingar) && k.tengingar.nidri) l.push({ lag: 'kerfi', lit: 'rd', t: k.tengingar.nidri + (k.tengingar.nidri === 1 ? ' tenging' : ' tengingar'), u: 'niðri', titill: k.tengingar.thjonustur.filter((x) => x.lit === 'rd').map((x) => x.heiti).join(' · ') });
  if (ok(k.minni) && k.minni.lit !== 'gr') l.push({ lag: 'kerfi', lit: k.minni.lit, t: 'Biðstofa ' + k.minni.bid, u: 'elsti ' + k.minni.elsti_dagar + ' d.', titill: 'Kandídatar í kúnnaminnið bíða samþykktar. Síðast bættist við úr Biðstofu fyrir ' + k.minni.sidast_dagar + ' dögum.' });
  return l;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.stjornandi(event);
  if (hver.villa) return hver.villa;
  const fornafn = String(hver.nafn || '').trim().split(/\s+/)[0];
  if (!LEYFT.includes(fornafn)) return P.json(403, { error: 'Kerfisyfirlitið fylgir Yfirsýninni', bannad: true });

  // lögin tvö sótt SAMTÍMIS: í röð gæti hægt Brunahólf farið yfir tímamörk fallsins
  const [g, k] = await Promise.all([gogn(), kerfi()]);
  const afrit = Array.isArray(g.keyrslur) ? g.keyrslur.find((x) => x.job === 'storage-backup') : null;
  if (ok(k.grunnur) && afrit) k.grunnur.afrit = { sidast: afrit.sidast, lit: afrit.lit };
  const litG = [].concat(Array.isArray(g.lindir) ? g.lindir.map((x) => x.lit) : ['gy'], g.postholf.map((x) => x.lit), Array.isArray(g.keyrslur) ? g.keyrslur.map((x) => x.lit) : ['gy']);
  // vélar teljast ekki í ljós lagsins: lotuvélar (Cursor, VM) eru rauðar þegar þær eru einfaldlega ekki í notkun
  const litK = [ok(k.tengingar) ? (k.tengingar.nidri ? 'rd' : k.tengingar.athuga ? 'or' : 'gr') : 'gy', ok(k.minni) ? k.minni.lit : 'gy', ok(k.grunnur) ? 'gr' : 'rd',
    ok(k.grunnur) && k.grunnur.afrit ? k.grunnur.afrit.lit : 'gy'];
  return P.json(200, { gogn: g, kerfi: k, ljos: { gogn: verst(litG), kerfi: verst(litK) }, athygli: athygli(g, k), maelt_at: new Date().toISOString() });
};
exports._prof = { keyrslulitur, verst, athygli, KEYRSLUR, HOLF };
