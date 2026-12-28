// kerfisyfirlit.cjs — undirlög Yfirsýnarinnar á Þjónustuborðinu: „Gögn" og „Kerfi" (10.12.2026).
//
// Agnar 10.12.2026: „taka allt saman, alla virknina í kerfinu og sett í 1-2 þéttar undirsíður á yfirlitssíðunni …
// stöðuna á öllu kerfinu, gagnagrunni, tengingum". Sama dag sást að enginn hafði samþykkt úr Biðstofu kúnnaminnisins
// síðan 26.11. (406 í bið) — það sást hvergi nema á Jarvis. Þetta fall safnar stöðunni á EINN stað.
//
//   GET /api/kerfisyfirlit → { gogn{lindir,postholf,keyrslur}, kerfi{tengingar,velar,grunnur,minni,utgafur,agentar},
//                              ljos{gogn,kerfi}, athygli[], maelt_at }
//
// Aðeins STJÓRNANDI og sami hópur og Yfirsýnin (yfirsyn.cjs). AÐEINS LESTUR á rekstrargögnum — ekkert innsog er ræst héðan
// (eina skrifið er dagleg mæling á gangi bókhaldsins í app_kv['yfirsyn_bokhald_saga'], sjá bokhald()) og
// /api/kerfisheilsa er ALDREI kallað með ?test (það kallar út úr húsi). Engar nýjar reglur um ferskleika: staða hverrar
// gagnalindar er sú sem /api/data-sources-status reiknar (ein regla, einn staður), tengingar úr /api/kerfisheilsa.
// Náist heimild ekki er hún `{ omaelt: ástæða }` — aldrei 0 og aldrei grænt.
// Einkapósthólf Agnars er síað út alls staðar; lyklar og aðgerðaslóðir (adgerdir) fara aldrei í svarið.
require('./_bh-toki.cjs');
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');

const BH = (process.env.BRUNAHOLF_URL || 'https://brunaholf.netlify.app').replace(/\/$/, '');
const LEYFT = ['Agnar', 'Annþór', 'Bjarndís', 'Lota', 'Claude'];
const EINKA = /aggisigurds@gmail\.com/i;
const TIMI = 6500;                       // hámark á hvert ytra kall — eitt hægt kall má ekki fella allt svarið
// (Netlify drepur fallið eftir 10 s: mælt 8,9 s heildartími og 500 með 8000, svo ræsing og innskráning þurfa sitt rými.)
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
// Heilir dagar (UTC = íslenskur tími), elsti fyrst; síðasti er dagurinn í dag (ókláraður — framendinn teiknar hann sem slíkan).
function dagar(n) {
  const nu = new Date(), ut = [];
  for (let i = n - 1; i >= 0; i--) { const d = new Date(Date.UTC(nu.getUTCFullYear(), nu.getUTCMonth(), nu.getUTCDate() - i)); ut.push(d.toISOString().slice(0, 10)); }
  return ut;
}
const naesti = (d) => new Date(Date.parse(d + 'T00:00:00Z') + DAGUR).toISOString().slice(0, 10);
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
  { job: 'storage-backup', heiti: 'Afrit gagna', aetlun: 'kl. 23:05, 01:05 og 05:05', hvar: 'ský', max: 30 },
];
function keyrslulitur(k, r) {
  if (!r || !r.sidast) return 'gy';
  const varad = /^warn/i.test(String(r.stada || ''));   // warn/warning = gekk en eitthvað bíður eða þarf að skoða
  if (!varad && !/^(success|ok)$/i.test(String(r.stada || ''))) return 'rd';
  const a = klstFra(r.sidast);
  if (a <= k.max) return varad ? 'or' : 'gr';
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
  const D7 = dagar(7);
  const [dss, ss, pdSl, lesid, keyrDag, postDag] = await Promise.all([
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
    // Keyrslur á dag í 7 daga: EIN talning á dag (2.000+ raðir á viku — aldrei sóttar, 1000 raða þakið myndi ljúga).
    // Villurnar eru fáar og sóttar sem raðir; nái þær þakinu er villutalan ómæld, ekki lág.
    mael('Keyrslur á dag', async () => {
      const [n, v] = await Promise.all([
        Promise.all(D7.map((d) => sbFjoldi(`automation_runs?started_at=gte.${d}&started_at=lt.${naesti(d)}&select=id`))),
        sb(`automation_runs?started_at=gte.${D7[0]}&status=not.in.(success,ok,running,started,warn,warning)&select=started_at,job_name&order=started_at.desc&limit=500`),
      ]);
      const full = v.length >= 500;
      return D7.map((d, i) => ({ d, n: n[i], villur: full ? null : v.filter((x) => String(x.started_at).slice(0, 10) === d).length }));
    }),
    // Póstur á dag í 7 daga, per hólf. ~250 raðir á viku; nái svarið þakinu er röðin ómæld.
    mael('Póstur á dag', async () => {
      const inn = HOLF.map((h) => `"${h.netfang}"`).join(',');
      const r = await sb(`email_digest?account=in.(${encodeURIComponent(inn)})&received_at=gte.${D7[0]}&select=account,received_at&order=received_at.desc&limit=1000`);
      if (r.length >= 1000) throw new Error('fleiri en 1000 póstar á 7 dögum');
      const ut = {};
      HOLF.forEach((h) => { ut[h.netfang] = D7.map(() => 0); });
      r.forEach((x) => { const i = D7.indexOf(String(x.received_at).slice(0, 10)), k = HOLF.find((h) => h.netfang.toLowerCase() === String(x.account).toLowerCase()); if (i >= 0 && k) ut[k.netfang][i]++; });
      return { dagar: D7, holf: ut };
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
      dag: ok(postDag) ? postDag.holf[h.netfang] : null,
    };
  });

  const keyrslur = keyr ? KEYRSLUR.map((k) => {
    const r = keyr[k.job];
    return { job: k.job, heiti: k.heiti, aetlun: k.aetlun, hvar: k.hvar, sidast: r ? r.sidast : null, stada: r ? r.stada : null, lit: keyrslulitur(k, r) };
  }) : { omaelt: ss.omaelt };

  return { lindir, postholf, keyrslur, keyrslur_dag: keyrDag, dagar: D7 };
}

async function minni() {
  // 8 vikur, elsta fyrst; hver vika er talning (1.100+ færslur á tímabilinu — aldrei sóttar sem raðir)
  const VIKUR = 8, mork = []; for (let i = VIKUR; i >= 0; i--) mork.push(new Date(Date.now() - i * 7 * DAGUR).toISOString());
  const [st, elsti, sidast, vikur] = await Promise.all([
    bh('/api/charlize-stada'),
    sb('charlize_inbox?status=eq.pending&select=created_at&order=created_at.asc&limit=1'),
    // Biðstofan skráir ekki hvenær samþykkt var; nýjasta færslan sem kom úr pósti inn í kúnnaminnið er sú stund.
    sb('charlize_knowledge?scope=eq.kunni&agent=eq.postur&select=created_at&order=created_at.desc&limit=1'),
    Promise.all(mork.slice(0, VIKUR).map((fra, i) => sbFjoldi(`charlize_knowledge?scope=eq.kunni&created_at=gte.${fra}&created_at=lt.${mork[i + 1]}&select=id`))),
  ]);
  const nyV = vikur[VIKUR - 1], fyrriV = vikur[VIKUR - 2];
  const k = st.knowledge || {}, ku = st.kunni || {}, bid = (st.inbox && st.inbox.pending) || 0;
  const elstiD = elsti[0] ? dagarFra(elsti[0].created_at) : null, sidastD = sidast[0] ? dagarFra(sidast[0].created_at) : null;
  const lit = !bid ? 'gr' : (elstiD > 14 || sidastD > 14) ? 'rd' : (elstiD > 7 || sidastD > 7) ? 'or' : 'gr';
  return { virkar: k.active, ureltar: k.superseded, rangar: k.wrong, svid: k.per_scope || {}, faerslur: ku.faerslur, felog: ku.felog, af: ku.af, i_thjonustu: ku.i_thjonustu || null,
    bid, elsti_bid: elsti[0] ? elsti[0].created_at : null, elsti_dagar: elstiD, sidast_ur_bid: sidast[0] ? sidast[0].created_at : null, sidast_dagar: sidastD,
    ny_vika: nyV, fyrri_vika: fyrriV, vikur, lit };
}

// Hunter-sölulistinn: hve mikið er fyllt út og hvar aðilarnir standa. AÐEINS TALNINGAR fara í svarið — engin nöfn,
// netföng né símanúmer. Tóm lesning (0 raðir) er ómæld, ekki „0 aðilar": RLS á töflunni skilar tómu án villu.
async function hunter() {
  const r = await sb('hunter_adilar?fjarlaegt_at=is.null&select=netfang,tengilidur,simi,kennitala,naesta_skref,fyrirtaeki_id,fyrst_sent_at,sidast_fra_theim_at,stada&limit=1000');
  if (!r.length) throw new Error('hunter_adilar skilaði engri röð');
  if (r.length >= 1000) throw new Error('fleiri en 1000 aðilar');
  const fyllt = (k) => r.filter((x) => x[k] != null && String(x[k]).trim() !== '').length;
  const stada = {}; r.forEach((x) => { const s = x.stada || 'óskráð'; stada[s] = (stada[s] || 0) + 1; });
  return { alls: r.length, netfang: fyllt('netfang'), tengilidur: fyllt('tengilidur'), simi: fyllt('simi'), kennitala: fyllt('kennitala'),
    naesta_skref: fyllt('naesta_skref'), tengt: fyllt('fyrirtaeki_id'), sent: fyllt('fyrst_sent_at'), svar: fyllt('sidast_fra_theim_at'), stada };
}

// Gangur bókhaldsins (Agnar 10.12.2026: „samantektir af stöðunni af bókhaldsvinnunni … svo maður sjái hvernig gangurinn
// er að þróast frá 0 punktinum í dag"). Tölurnar eru þær sömu og „Gangurinn" í Bókhaldi Brunahólfs: /api/bok-stada.
// Það fall krefst Admin-KÖKU (þjónstókinn dugar ekki), svo kaka þess sem spyr er send áfram — sami notandi, sami réttur.
// Sagan: ein mæling á dag í app_kv (síðasta mæling dagsins stendur); fyrsti dagurinn í sögunni er núllpunkturinn.
const SAGA_LYKILL = 'yfirsyn_bokhald_saga';
async function bokhald(event) {
  const m = /(?:^|;\s*)hub_user=([^;]+)/.exec(String((event.headers && (event.headers.cookie || event.headers.Cookie)) || ''));
  if (!m) throw new Error('kaka fylgdi ekki');
  const ar = new Date().getUTCFullYear();
  const r = await fetch(`${BH}/api/bok-stada?ar=${ar}`, { // tómur x-hub-toki: _bh-toki bætir þá EKKI þjónstókanum við — tóki gengur framar köku í Brunahólfi og er ekki stjórnandi
    headers: { accept: 'application/json', cookie: `hub_user=${m[1]}`, 'x-hub-toki': '' }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`bok-stada svaraði ${r.status}`);
  const j = await r.json();
  const felog = (j.felog || []).map((f) => {
    const t = f.stada || {}, par = (x) => ({ n: (x && x.n) || 0, kr: Math.round((x && x.kr) || 0) });
    return { felag: f.felag, heiti: f.heiti, faerslur: f.faerslur_n || 0, pct_kr: t.pct_kr == null ? null : t.pct_kr, pct_n: t.pct_n == null ? null : t.pct_n,
      stadfest: t.stadfest_n || 0, alls: par(t.alls), parad: par(t.parad), tillaga: par(t.tillaga), skyring: par(t.skyring), vantar: par(t.vantar),
      kort_n: (f.kort && f.kort.n) || 0, redder_pct: f.redder ? f.redder.pct_kr : null };
  });
  if (!felog.length) throw new Error('bok-stada skilaði engu félagi');
  // dagleg mæling — bili lestur eða skrif sögunnar er staðan samt sýnd, sagan merkt ómæld
  let saga = null;
  try {
    const kv = await sb(`app_kv?key=eq.${SAGA_LYKILL}&select=value&limit=1`);
    const v = (kv[0] && kv[0].value && typeof kv[0].value === 'object') ? kv[0].value : {};
    const dag = v.dagar && typeof v.dagar === 'object' ? v.dagar : {};
    const idag = new Date().toISOString().slice(0, 10), nu = {};
    felog.filter((f) => f.faerslur).forEach((f) => { nu[f.felag] = { pct_kr: f.pct_kr, parad_n: f.parad.n, parad_kr: f.parad.kr, vantar_n: f.vantar.n, skyring_n: f.skyring.n, tillaga_n: f.tillaga.n, alls_n: f.alls.n, alls_kr: f.alls.kr }; });
    if (Object.keys(nu).length && JSON.stringify(dag[idag]) !== JSON.stringify(nu)) {
      dag[idag] = nu;
      Object.keys(dag).sort().slice(0, -400).forEach((d) => delete dag[d]);
      const w = await fetch(`${P.SUPABASE_URL}/rest/v1/app_kv?on_conflict=key`, { method: 'POST', signal: AbortSignal.timeout(TIMI),
        headers: sbHausar({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify({ key: SAGA_LYKILL, value: { dagar: dag }, updated_at: new Date().toISOString() }) });
      if (!w.ok) throw new Error(`saga vistaðist ekki (${w.status})`);
    }
    saga = Object.keys(dag).sort().map((d) => Object.assign({ d }, dag[d]));
  } catch (e) { console.error('[kerfisyfirlit] bókhaldssaga', String((e && e.message) || e).slice(0, 200)); saga = { omaelt: 'sagan náðist ekki' }; }
  return { ar, felog, saga };
}

// Gangur gagnagrunnsins (Agnar 11.12.2026: „gera gagnagrunnsflipann í þjónustuborð yfirlit … sýna ganginn á því að
// vinna upp allt í kerfinu"). Systir „Bókhald · gangurinn": hve mikið af Stólpa-reikningunum (Excel-yfirlitinu) er
// komið inn í kerfið og tengt, per ár. Sömu samtölur og Gagnagrunnur-flipinn í Brunahólfi — view v_gagnagrunnur
// (bæði félög deila sama grunni, svo þetta fall les það beint með service-role). AÐEINS talningar, engin kúnnagögn.
async function gagnagrunnur() {
  const rows = await sb('v_gagnagrunnur?select=*&order=ar.asc');
  if (!Array.isArray(rows) || !rows.length) throw new Error('v_gagnagrunnur skilaði engri röð');
  const n = (x) => (x == null ? 0 : +x || 0);
  const ar = rows.map((r) => ({
    ar: +r.ar, excel_reikn: n(r.excel_reikn), excel_kredit: n(r.excel_kredit),
    stolpi_alls: n(r.stolpi_alls), stolpi_stadgreitt: n(r.stolpi_stadgreitt),
    kerfi_reikn: n(r.kerfi_reikn), kerfi_tengt: n(r.kerfi_tengt),
    k_uttekt: n(r.k_uttekt), k_bud: n(r.k_bud), k_brunak: n(r.k_brunak), k_ovisst: n(r.k_ovisst),
    // 18.12.2026 (Agnar, beidni #141: „Stólpi er bara jan-maí. Síðan nýja kerfið" — fyrir 2026): kerfisvíð
    // tenging óháð uppruna (Stólpi-innlestur FYRIR skiptin í maí, nýja kerfið EFTIR), ólíkt v_stolpi_flokkun
    // sem er Stólpa-annállinn einn og sér og nær því ekki yfir júní-des 2026.
    k_uttekt_tengt: n(r.k_uttekt_tengt), k_brunak_tengt: n(r.k_brunak_tengt),
    // 18.12.2026 (Agnar, beidni #142-143: „þetta passar ekki, vorum bara rúmlega 500 úttektir 2026"): BÚGGUR
    // fannst — customer_documents hefur tvíteknar raðir fyrir sama reikningsnúmer (endurteknar doc-index/
    // multitool-keyrslur), svo k_uttekt/k_brunak (count(*)) ofmáta verulega (868 hrátt vs 612 stök 2026).
    // k_*_dedup = count(distinct invoice_number) — notað í „Eftir ári" í stað hráu talnanna.
    k_uttekt_dedup: n(r.k_uttekt_dedup), k_brunak_dedup: n(r.k_brunak_dedup),
    k_uttekt_dedup_tengt: n(r.k_uttekt_dedup_tengt), k_brunak_dedup_tengt: n(r.k_brunak_dedup_tengt),
    k_thj_an_reikningsnumers: n(r.k_thj_an_reikningsnumers),
    // 18.12.2026 (Agnar, beidni #145: „það vantar ennþá tengdar skýrslur f 2026, svo getur ekki verið 100%"):
    // k_uttekt_dedup_tengt/k_uttekt_dedup mældi hvort REIKNINGUR hafði fundinn stað — sjálfkrafa ~100%, því
    // reikningur án reikningsnúmers er hvort eð er úti. Raunveruleg heild er document_pairs: ÚTTEKT SEM VAR
    // FRAMKVÆMD (report_doc_id), tengt = sú úttekt MEÐ pöruðum reikningi (invoice_doc_id). 2026: 480/520 (92%).
    p_uttekt_skyrsla: n(r.p_uttekt_skyrsla), p_uttekt_bada: n(r.p_uttekt_bada),
    p_brunak_skyrsla: n(r.p_brunak_skyrsla), p_brunak_bada: n(r.p_brunak_bada),
    skyrslur: n(r.skyrslur), hlekkir_daudir: n(r.hlekkir_daudir), hlekkir_lifandi: n(r.hlekkir_lifandi),
    hlekkir_oprofad: n(r.hlekkir_oprofad), alls_skjol: n(r.alls_skjol),
    full_par: n(r.full_par), par_med_taekjatolu: n(r.par_med_taekjatolu), samraemi_taeki: n(r.samraemi_taeki),
    vantar_i_kerfi: n(r.vantar_i_kerfi),
  }));
  // Raunveruleg flokkun Stólpa-reikninga (12.12.2026, Agnar: „þetta eru allt búðarsölur … það á alltaf að standa akstur
  // eða skýrslugerð á ársskoðunarreikningum"): v_stolpi_flokkun les flokk hvers reiknings úr reikningar_rename_log
  // (Akstur/Skýrslugerð = úttekt) í stað áætlunarinnar „allt ekki-staðgreitt er þjónusta". Náist viewið ekki standa
  // reitirnir óskilgreindir og spjaldið sýnir áætlunina, merkta sem slíka.
  try {
    const fl = await sb('v_stolpi_flokkun?select=*');
    if (Array.isArray(fl)) {
      const eftirAri = {}; fl.forEach((f) => { eftirAri[+f.ar] = f; });
      ar.forEach((x) => { const f = eftirAri[x.ar]; if (!f) return;
        x.flokkad = n(f.flokkad); x.thj_alls = n(f.thj_alls); x.thj_tengt = n(f.thj_tengt); x.thj_an_stadar = n(f.thj_an_stadar);
        x.thj_utan_kerfis = n(f.thj_utan_kerfis); x.verslun_alls = n(f.verslun_alls); x.verslun_utan_kerfis = n(f.verslun_utan_kerfis);
        // 17.12.2026 (Agnar: „tvískipt … hvað margir þjónustureikningar, slökkvi, brunakerfi, af max … búðarsölur á
        // kennitölu"): sundurliðun slökkvitæki/brunakerfi hvort fyrir sig + raunveruleg tenging búðarsölu, svo „Eftir
        // ári" geti sýnt þjónustu og búðarsölu sér — tengt/alls hér er alltaf ≤100% (öfugt við kerfi_reikn/stolpi_alls).
        x.verslun_tengt = n(f.verslun_tengt); x.uttekt_alls = n(f.uttekt_alls); x.uttekt_tengt = n(f.uttekt_tengt);
        x.brunak_alls = n(f.brunak_alls); x.brunak_tengt = n(f.brunak_tengt); });
    }
  } catch (_) { /* áætlunin stendur */ }
  return { ar };
}

// Heilleiki kúnnaskrárinnar (Agnar 11.12.2026, beiðni #42/#43: „nokkur önnur atriði með svona markmiðið að klára" — hve
// margir af fyrirtækjunum í þjónustu hafa netfang, síma, landnúmer, skýrslu+reikning, tæki, skjöl, teikningar, gátt,
// samskipti). Ein röð úr view v_heilleiki_kunnaskra (grunnur = fyrirtæki í þjónustu). AÐEINS talningar í yfirlitinu.
// Listinn „hverjir vantar" (14.12.2026) er GET ?heilleiki=<dálkur> úr v_heilleiki_kunnaskra_radir — sama rökfræði, stjórnandi.
const HL_SULUR = {
  netfang: 'Netfang', simi: 'Sími', landnr_tengt: 'Landnúmer tengt',
  taeki: 'Tæki skráð', skyrsla: 'Skýrsla til', par: 'Par klárað',
  reikningur: 'Reikningur ársins', srt: 'Skýrsla=Reikn=Tæki',
  skjal_tengt: 'Skjöl tengd', skjal_link_ok: 'Hlekkur í lagi',
  reikningdoc: 'Reikningsskjöl', skyrsludoc: 'Skýrsluskjal',
  badir_skjol: 'Bæði skjöl', skjal_yfirfarin: 'Skjöl yfirfarin',
  teikningar_haedir: 'Teikningar m/ hæðum',
  byggingarupplysingar: 'Byggingarupplýsingar', bunadargreining: 'Búnaðargreining',
  bunadur_merktur: 'Búnaður merktur á teikningu', husmynd: 'Mynd af fasteigninni', heimilisfang_passar: 'Heimilisfang = skýrsla',
  osamraemislaus: 'Ósamræmislaust', samskipti: 'Samskipti',
  gatt: 'Í þjónustugátt', samningur: 'Virkur samningur',
};
async function heilleiki() {
  const r = await sb('v_heilleiki_kunnaskra?select=*&limit=1');
  if (!r.length) throw new Error('v_heilleiki_kunnaskra skilaði engri röð');
  return r[0];
}
async function heilleikiLista(dalkur) {
  if (!Object.prototype.hasOwnProperty.call(HL_SULUR, dalkur)) {
    return { error: 'Óþekkt atriði', atriði: dalkur };
  }
  const q = 'v_heilleiki_kunnaskra_radir?select=id,nafn,heimilisfang&' + encodeURIComponent(dalkur) + '=eq.false&order=nafn.asc&limit=800';
  const [vantar, denom] = await Promise.all([
    sb(q),
    sbFjoldi('v_heilleiki_kunnaskra_radir?select=id'),
  ]);
  return {
    atriði: dalkur, heiti: HL_SULUR[dalkur],
    vantar: (vantar || []).map((x) => ({ id: x.id, nafn: x.nafn || '', heimilisfang: x.heimilisfang || '' })),
    n: (vantar || []).length, denom,
  };
}

async function kerfi(event) {
  const D7 = dagar(7);
  const [th, vl, gr, vi, mi, ut, ag, lo, hu, bo, gg, hl, sv] = await Promise.all([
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
      return { alls: a.length, agentar: tel('agent'), skills: tel('skill'), gulir: a.filter((x) => x.merki === '🟡').length, raudir: a.filter((x) => x.merki === '🔴').length, nyjast: j.nyjast };
    }),
    mael('Lotur', async () => { const j = await bh('/api/lotur'), r = j.rows || []; return { lotur: r.length, olokid: r.filter((x) => x.olokid).length, sidast: r[0] ? r[0].last_at : null, fra: j.since,
      dag: D7.map((d) => r.filter((x) => String(x.last_at || '').slice(0, 10) === d).length), dagar: D7 }; }),
    mael('Hunter-listinn', hunter),
    mael('Bókhaldsstaðan', () => bokhald(event)),
    mael('Gagnagrunnur · gangurinn', gagnagrunnur),
    mael('Heilleiki kúnnaskrár', heilleiki),
    // 17.12.2026 (Agnar, skjáskot af JARVIS „Meginmarkmið — Skýrsluþekja 2026"): tvær af JARVIS-brautunum inn í
    // Klára-flipann (556 klaraMal()) — sama tala sem stendur þegar í /api/veidin?tolur=1 (brunaholf, markmid.cjs
    // notar hana líka undir ytra:veidin:*), EKKERT nýtt SQL-kall hér, bara eitt létt bh()-kall samsíða hinum.
    mael('Skýrsluvakt (JARVIS)', async () => {
      const j = await bh('/api/veidin?tolur=1'), n = j.nuna || {};
      return { amber_felog: n.amber_felog, gleymd_felog: n.gleymd_felog, stadir_i_thjonustu: n.stadir_i_thjonustu, felog_i_thjonustu: n.felog_i_thjonustu };
    }),
  ]);
  return { tengingar: th, velar: vl, grunnur: ok(gr) ? Object.assign(gr, { afrit: null, villur: vi }) : gr,
    minni: mi, utgafur: { bh: ut }, agentar: ag, lotur: lo, hunter: hu, bokhald: bo, gagnagrunnur: gg, heilleiki: hl, skyrsluvakt: sv };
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

  const hl = ((event.queryStringParameters || {}).heilleiki || '').trim();
  if (hl) {
    const r = await heilleikiLista(hl);
    if (r.error) return P.json(400, r);
    return P.json(200, r);
  }

  // lögin tvö sótt SAMTÍMIS: í röð gæti hægt Brunahólf farið yfir tímamörk fallsins
  const [g, k] = await Promise.all([gogn(), kerfi(event)]);
  const afrit = Array.isArray(g.keyrslur) ? g.keyrslur.find((x) => x.job === 'storage-backup') : null;
  if (ok(k.grunnur) && afrit) k.grunnur.afrit = { sidast: afrit.sidast, lit: afrit.lit };
  const litG = [].concat(Array.isArray(g.lindir) ? g.lindir.map((x) => x.lit) : ['gy'], g.postholf.map((x) => x.lit), Array.isArray(g.keyrslur) ? g.keyrslur.map((x) => x.lit) : ['gy']);
  // vélar teljast ekki í ljós lagsins: lotuvélar (Cursor, VM) eru rauðar þegar þær eru einfaldlega ekki í notkun
  const litK = [ok(k.tengingar) ? (k.tengingar.nidri ? 'rd' : k.tengingar.athuga ? 'or' : 'gr') : 'gy', ok(k.minni) ? k.minni.lit : 'gy', ok(k.grunnur) ? 'gr' : 'rd',
    ok(k.grunnur) && k.grunnur.afrit ? k.grunnur.afrit.lit : 'gy'];
  return P.json(200, { gogn: g, kerfi: k, ljos: { gogn: verst(litG), kerfi: verst(litK) }, athygli: athygli(g, k), maelt_at: new Date().toISOString() });
};
exports._prof = { keyrslulitur, verst, athygli, KEYRSLUR, HOLF, HL_SULUR, heilleikiLista };
