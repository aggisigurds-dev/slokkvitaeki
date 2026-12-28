#!/usr/bin/env node
/* Skrár fyrir pusl.py. Verkferlið: ../../verkferli/pusla-haedir-og-brunakerfi.md
 *   node skrar.cjs <mappa hússins> saekja      blöð (6006 px JPEG), grunnblöð og frumrit (PDF, 300 dpi) sem hus.json vísar á; það sem er komið er ekki sótt aftur
 *   node skrar.cjs <mappa hússins> listi       skrifar ut/listi.json úr hus.json og ut/haedir.json, ekkert fer á netið
 *   node skrar.cjs <mappa hússins> hlada-upp   myndir, bútar og SÍÐAST listi.json í turbopaint/brunakerfi-teikn/<fid>/ : þá sést takkinn í appinu
 * Neitar ef hnit tákna sem þegar er hakað við hafa hreyfst (lykill haksins er hæð|tegund|x,y). Hvert kall hættir eftir 55 s; keyrðu aftur þar til ekkert vantar. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), ROT = path.join(__dirname, '../../../../..');
const [, , mappa, skref] = process.argv; if (!mappa || !/^(saekja|listi|hlada-upp)$/.test(skref || '')) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(1); }
process.chdir(mappa); const C = JSON.parse(fs.readFileSync('hus.json', 'utf8')), S = require(path.join(ROT, 'netlify/functions/_teikn-spegill.cjs')), t0 = Date.now(), timi = () => Date.now() - t0 < 55000, tv = n => String(n).padStart(2, '0');
const GEYMSLA = 'https://osfdzskyvisifcwyjkuk.supabase.co/storage/v1/object/', M = 'turbopaint/brunakerfi-teikn/' + (+C.fid) + '/';
const hopur = async (L, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < L.length && timi()) await f(L[i++]); })); };

async function saekja() {
  ['blod', 'grunnur', 'frum'].forEach(d => fs.mkdirSync(d, { recursive: true }));
  const V = C.blod.map(b => ['blod/' + tv(b.n) + '.jpg', b.slod, 'image']).concat(C.haedir.map((h, i) => ['grunnur/' + i + '.jpg', h.grunnur, 'image']), C.blod.map(b => ['frum/' + tv(b.n) + '.pdf', b.slod, 'original'])).filter(v => !fs.existsSync(v[0]));
  await hopur(V, 5, async ([f, slod, hvad]) => { try {
    let r = hvad === 'image' ? await fetch(S.lykilSlod(S.myndLykill(slod))) : { ok: false };                       // okkar eintak fyrst, svo safnið
    if (!r.ok) r = await fetch('https://slokkvitaeki.vercel.app/api/turbopaint/fetch-plan?prefer=' + hvad + '&url=' + encodeURIComponent(slod), { signal: AbortSignal.timeout(45000) });
    const d = Buffer.from(await r.arrayBuffer()); if (r.ok && (hvad === 'image' ? d[0] === 255 : d.subarray(0, 5).toString('latin1') === '%PDF-')) fs.writeFileSync(f, d); else console.log(f, r.status, r.headers.get('content-type'), d.length);
  } catch (e) { console.log(f, e.message); } });
  const e = V.filter(v => !fs.existsSync(v[0])); console.log('komið', V.length - e.length, 'vantar', e.length, e.map(v => v[0]).join(' '));
}
function listi() {
  const U = JSON.parse(fs.readFileSync('ut/haedir.json', 'utf8')), utg = C.utgafa || 1, blodOrd = n => (n === 1 ? '1 blað' : n + ' blöð púsluð');
  const haedir = C.haedir.map(h => { const d = U[h.nafn], b = C.blod.filter(x => h.svaedi && h.svaedi[x.n]), ar = b.map(x => +x.ar).filter(Boolean), takn = {}; d.pts.forEach(([t, x, y]) => (takn[t] = takn[t] || []).push(x, y));
    const o = { haed: h.nafn, mynd: 'haed' + utg + '-' + d.i + '.webp', w: d.w, h: d.h, blod: b.length ? blodOrd(b.length) + (ar.length ? ', ' + [...new Set([Math.min(...ar), Math.max(...ar)])].join('–') : '') : h.lysing || 'aðaluppdráttur', bord: d.bord, grunnur: decodeURIComponent(h.grunnur).split('/').pop().split('.')[0], takn };
    if (d.flis) o.flis = Object.assign({}, d.flis, { slod: 'fl' + utg + '/' + d.i + '-' }); return o; });
  const L = { dags: new Date().toISOString().slice(0, 10), heimild: C.heimild || 'Sýnir það sem var hannað, ekki endilega það sem er uppsett.', athugid: C.athugid || [], blod: C.blod.map(b => ({ haed: b.haed, hus: b.hus, blad: b.blad, ar: b.ar, mynd: 'blad-' + tv(b.n) + '.webp' })), haedir };
  fs.writeFileSync('ut/listi.json', JSON.stringify(L)); return L;
}
async function hladaUpp() {
  const L = listi(), K = fs.readFileSync(path.join(ROT, 'js/config.js'), 'utf8').match(/eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_publishable_[\w-]+/)[0], sharp = (() => { try { return require('sharp'); } catch (_) { return require('C:/projects/image-mask-app/node_modules/sharp'); } })();
  const fyrir = await fetch(GEYMSLA + 'public/' + M + 'listi.json?' + Date.now()).then(r => (r.ok ? r.json() : null));
  if (fyrir && fyrir.haedir && !process.argv.includes('--ma-faera')) { const s = l => new Set((l.haedir || []).flatMap(h => Object.entries(h.takn).flatMap(([t, P]) => P.flatMap((_, i) => (i % 2 ? [] : [h.haed + '|' + t + '|' + P[i] + ',' + P[i + 1]]))))), nytt = s(L), horfin = [...s(fyrir)].filter(x => !nytt.has(x));
    if (horfin.length) { console.log('STOPP: ' + horfin.length + ' tákn sem eru í loftinu hreyfðust eða hurfu, hök á þeim myndu týnast. Athugaðu brunakerfi_teikn_hak; séu engin hök á staðnum: --ma-faera'); process.exit(2); } }
  const upp = async (n, b, t, yfir) => { for (let k = 0; ; k++) { try { const r = await fetch(GEYMSLA + M + n, { method: 'POST', body: b, headers: { apikey: K, Authorization: 'Bearer ' + K, 'content-type': t, 'x-upsert': String(!!yfir), 'cache-control': yfir ? 'max-age=60' : 'max-age=31536000' } }); if (r.ok) return true; const s = await r.text(); if (/Duplicate|already exists/i.test(s)) return true; if (k > 1) { console.log(n, r.status, s.slice(0, 120)); return false; } } catch (e) { if (k > 1) { console.log(n, e.message); return false; } } } };
  const V = L.haedir.map((h, i) => [h.mynd, 'ut/haed-' + i + '.webp']).concat(L.haedir.flatMap((h, i) => (h.flis ? h.flis.til.map(t => [h.flis.slod + t + '.webp', 'ut/fl/' + i + '-' + t + '.webp']) : [])), C.blod.map((b, i) => [L.blod[i].mynd, 'blod/' + tv(b.n) + '.jpg']));
  const mk = 'ut/upphladid.json', bui = new Set(fs.existsSync(mk) ? JSON.parse(fs.readFileSync(mk)) : []);
  await hopur(V.filter(v => !bui.has(v[0])), 12, async ([n, f]) => { const b = /\.jpg$/.test(f) ? await sharp(f).resize(4000).greyscale().webp({ quality: 55 }).toBuffer() : fs.readFileSync(f); if (await upp(n, b, 'image/webp')) bui.add(n); });
  fs.writeFileSync(mk, JSON.stringify([...bui])); const eftir = V.filter(v => !bui.has(v[0])).length; console.log('komið', V.length - eftir, 'af', V.length); if (eftir) return console.log('keyrðu aftur');
  if (fyrir) fs.writeFileSync('ut/listi-fyrri-' + Date.now() + '.json', JSON.stringify(fyrir)); console.log(await upp('listi.json', JSON.stringify(L), 'application/json', true) ? 'listi.json kominn: takkinn sést á staðnum' : 'listi.json fór EKKI upp');
}
({ saekja, listi: () => { const L = listi(); console.log(L.haedir.length, 'hæðir', L.haedir.map(h => h.haed + ' ' + Object.values(h.takn).reduce((s, p) => s + p.length / 2, 0)).join(' · ')); }, 'hlada-upp': hladaUpp })[skref]();
