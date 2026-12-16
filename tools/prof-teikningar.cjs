#!/usr/bin/env node
/* prof-teikningar.cjs — teikningakeðjan prófuð á EINU raunhúsi í hverju sveitarfélagi sem við styðjum (02.12.2026).
 *
 * Keðjan sem Greining fasteignar (451) og teikningaglugginn (374/384) nota:
 *   teikn-listi?heimilisfang=…  → eign (landnr, heitinr, svf)
 *   teikn-listi?landnr=…[&heitinr&svf] → blöðin
 *   fyrsta aðaluppdráttar-grunnmynd opnuð eins og framendinn opnar hana:
 *     • skjalasafn.reykjavik.is (.info) → teikn-mynd (forskoðun) + teikn-pdf (sé .pdf.info)
 *     • beinn hýsill (.pdf / .tif)       → teikn-pdf
 *   teikn-blad (blaðstærð) í leiðinni.
 * Bætin eru sannreynd (%PDF / TIFF II*·MM* / JPEG FFD8), ekki bara status. Dálkurinn „opnun" endar á leiðinni (hausinn
 * X-Teikn-Leid): „beint" eða „spegill". Hafnarfjörður lokar á erlenda netþjóna (02.12.2026) og kemur því úr speglinum —
 * hús sem bregst þar er ekki speglað enn: K=<kaka> node tools/spegla-teikningar.cjs "<heimilisfang>" á íslenskri vél.
 *
 * Keyrsla (kakan ALDREI í skrá — mynta: select kaka from innri.lotu_koku(10, 1);):
 *   K=<kaka> node tools/prof-teikningar.cjs                 # framleiðsla
 *   K=<kaka> BASE=https://<preview>--slokkvitaeki.netlify.app node tools/prof-teikningar.cjs
 *   K=<kaka> node tools/prof-teikningar.cjs Hafnarfjörður    # aðeins eitt sveitarfélag
 * Prentar töflu; exit 1 ef eitthvert sveitarfélag bregst. Skrifar ekkert.
 */
'use strict';

const K = process.env.K;
if (!K) { console.error('Vantar kökuna í umhverfisbreytunni K (select kaka from innri.lotu_koku(10, 1);).'); process.exit(2); }
const BASE = (process.env.BASE || 'https://slokkvitaeki.netlify.app').replace(/\/$/, '');
const F = BASE + '/.netlify/functions/';
const HAUS = { Cookie: 'hub_user=' + K };

// Hús úr fyrirtaeki-töflunni (eða húsin sem tengingin var smíðuð á) — eitt per sveitarfélag/hýsil.
const HUS = [
  { svf: 'Reykjavík',     heimilisfang: 'Skútuvogur 12',   postnr: 104 },
  { svf: 'Kópavogur',     heimilisfang: 'Hlíðasmári 9',    postnr: 201 },
  { svf: 'Garðabær',      heimilisfang: 'Austurhraun 3',   postnr: 210 },
  { svf: 'Hafnarfjörður', heimilisfang: 'Móberg 8',        postnr: 221 },
  { svf: 'Seltjarnarnes', heimilisfang: 'Austurströnd 3',  postnr: 170 },
  { svf: 'Mosfellsbær',   heimilisfang: 'Sunnukriki 3',    postnr: 270 },
  { svf: 'Reykjanesbær',  heimilisfang: 'Keilisbraut 745', postnr: 262 },
  { svf: 'Borgarbyggð',   heimilisfang: 'Kveldúlfsgata 30', postnr: 310 },
  { svf: 'Hveragerði (skrar.gagnaland.is)', landnr: 171132, svfnr: 8716 },
  { svf: 'Árborg (loftmyndir.arborg.is)', landnr: 162062, svfnr: 8200 },
];

const nu = () => Date.now();
function tegundBaeta(b) {
  if (!b || b.length < 4) return 'tómt';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0x00 && b[3] === 0x2a)) return 'tiff';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50) return 'png';
  return 'annað';
}
async function saekja(slod, ms = 60000) {
  const t0 = nu();
  try {
    const r = await fetch(slod, { headers: HAUS, signal: AbortSignal.timeout(ms) });
    const b = Buffer.from(await r.arrayBuffer());
    let villa = '';
    if (!r.ok) { try { villa = JSON.parse(b.toString('utf8')).error || ''; } catch (_) { villa = b.toString('utf8').slice(0, 120); } }
    return { status: r.status, ms: nu() - t0, baeti: b.length, tegund: r.ok ? tegundBaeta(b) : '', villa, b, leid: r.headers.get('x-teikn-leid') || '' };
  } catch (e) { return { status: 0, ms: nu() - t0, baeti: 0, tegund: '', villa: (e.name || '') + ' ' + (e.message || '') }; }
}
const json = async (slod) => { const s = await saekja(slod); let d = null; try { d = JSON.parse(s.b.toString('utf8')); } catch (_) {} return Object.assign(s, { d }); };

function veljaBlad(rows) {
  const g = rows.filter(x => !x.urelt);
  const adal = x => /aðaluppdr|bygginganefnd/i.test(x.tegund || '');
  return g.find(x => adal(x) && x.grunnmynd) || g.find(adal) || g.find(x => x.grunnmynd) || g[0] || rows[0] || null;
}

async function profa(h) {
  const ut = { svf: h.svf, hus: h.heimilisfang || ('landnr ' + h.landnr), listi: '', fjoldi: '', blad: '', opnun: '', forsk: '', blad_mm: '', ok: false, athugasemd: '' };
  let landnr = h.landnr, heitinr = 0, svf = h.svfnr || 0;
  if (!landnr) {
    const a = await json(F + 'teikn-listi?heimilisfang=' + encodeURIComponent(h.heimilisfang));
    const rs = (a.d && a.d.results) || [];
    const gata = h.heimilisfang.toLowerCase();
    const e = rs.find(x => (x.label || '').toLowerCase().startsWith(gata + ' ') && (!h.postnr || Number(x.postnr) === h.postnr)) || rs.find(x => (x.label || '').toLowerCase().startsWith(gata));
    if (!e) { ut.listi = 'staðfang ' + a.status + ' (' + rs.length + ' niðurst.)'; ut.athugasemd = a.villa || 'staðfang fannst ekki'; return ut; }
    landnr = e.landnr; heitinr = e.heitinr || 0; svf = e.svf || 0;
  }
  const qs = 'landnr=' + landnr + (svf ? '&heitinr=' + heitinr + '&svf=' + svf : '');
  const l = await json(F + 'teikn-listi?' + qs);
  const rows = (l.d && l.d.results) || [];
  ut.listi = l.status + ' · ' + l.ms + ' ms';
  ut.fjoldi = rows.length;
  if (!l.d || l.status !== 200 || !rows.length) { ut.athugasemd = l.villa || 'engin blöð'; return ut; }
  const b = veljaBlad(rows);
  const slod = b.infoUrl;
  let host = ''; try { host = new URL(slod).hostname; } catch (_) {}
  ut.blad = host + ' · ' + decodeURIComponent((slod.split('/').pop() || '')).slice(0, 34);
  const fotoweb = /\.info$/i.test(slod);
  let opnun;
  if (fotoweb) {
    opnun = await saekja(F + 'teikn-mynd?url=' + encodeURIComponent(slod), 70000);
    if (/\.pdf\.info$/i.test(slod)) {
      const p = await saekja(F + 'teikn-pdf?url=' + encodeURIComponent(slod), 70000);
      ut.forsk = 'vigur-pdf ' + p.status + ' ' + p.tegund;
    } else ut.forsk = b.thumb ? 'smámynd' : '—';
  } else {
    opnun = await saekja(F + 'teikn-pdf?url=' + encodeURIComponent(slod), 70000);
    ut.forsk = opnun.tegund === 'pdf' ? 'pdf.js teiknar' : opnun.tegund === 'tiff' ? 'UTIF afkóðar' : '—';
  }
  const mb = (opnun.baeti / 1048576).toFixed(2);
  ut.opnun = opnun.status + ' · ' + opnun.ms + ' ms · ' + mb + ' MB · ' + (opnun.tegund || '-') + (opnun.leid ? ' · ' + opnun.leid : '');
  const bl = await json(F + 'teikn-blad?url=' + encodeURIComponent(slod));
  ut.blad_mm = bl.d && bl.d.b_mm ? Math.round(bl.d.b_mm) + '×' + Math.round(bl.d.h_mm) : (bl.status + ' ' + ((bl.d && (bl.d.villa || bl.d.error)) || bl.villa || '')).slice(0, 40);
  const opnast = opnun.status === 200 && ['pdf', 'tiff', 'jpeg', 'png'].includes(opnun.tegund) && opnun.baeti > 5000;
  const bladOk = bl.status === 200 || bl.status === 422;   // 422 = skjalið gefur enga blaðstærð (gögn, ekki bilun)
  ut.ok = opnast && bladOk;
  if (!opnast) ut.athugasemd = opnun.villa || ('bætin: ' + opnun.tegund);
  else if (!bladOk) ut.athugasemd = 'teikn-blad: ' + ut.blad_mm;
  return ut;
}

(async () => {
  const sia = process.argv[2] ? process.argv[2].toLowerCase() : '';
  const hus = HUS.filter(h => !sia || h.svf.toLowerCase().includes(sia));
  console.log('Teikningakeðjan · ' + BASE + ' · ' + new Date().toISOString());
  const nidur = await Promise.all(hus.map(h => profa(h).catch(e => ({ svf: h.svf, hus: h.heimilisfang, ok: false, athugasemd: 'kast: ' + e.message }))));
  const dalkar = ['svf', 'hus', 'listi', 'fjoldi', 'blad', 'opnun', 'forsk', 'blad_mm', 'ok', 'athugasemd'];
  const breidd = dalkar.map(d => Math.min(48, Math.max(d.length, ...nidur.map(n => String(n[d] ?? '').length))));
  const lina = (v) => dalkar.map((d, i) => String(v[d] ?? '').slice(0, 48).padEnd(breidd[i])).join(' | ');
  console.log(lina(Object.fromEntries(dalkar.map(d => [d, d]))));
  console.log(breidd.map(b => '-'.repeat(b)).join('-+-'));
  for (const n of nidur) console.log(lina(Object.assign({}, n, { ok: n.ok ? 'JÁ' : 'NEI' })));
  const fall = nidur.filter(n => !n.ok);
  console.log('\n' + (nidur.length - fall.length) + ' / ' + nidur.length + ' sveitarfélög opna blað.' + (fall.length ? ' Brugðust: ' + fall.map(n => n.svf).join(', ') : ''));
  process.exit(fall.length ? 1 : 0);
})();
