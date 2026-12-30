'use strict';
// ÞEKJA LEIÐA (30.12.2026, verk 708f5b69): hvaða hluti hverrar skráar í búntunum KEYRIR við kaldhleðslu hverrar leiðar.
// Svarar „hvaða js/patches-skrár þarf þessi leið ekki við opnun" með mælingu, til viðbótar við grep:
//   1) ein köld keyrsla per leið með nákvæmri blokkaþekju V8 (Profiler.startPreciseCoverage, ræst fyrir fyrstu skriftu),
//      fram að „nothæft" + 2,5 s kyrrð (sama keyrsla og kaldhledsla-leidir.cjs, öll skrif stöðvuð);
//   2) hver stafur í BIRTA búntinu er eignaður upprunaskrá með kortinu (<búntur>.js.map) og merkilínunum
//      /* js/… */ sem build-dist.js setur á undan hverri skrá;
//   3) per skrá: stafir í birta búntinu (minnkað), áætluð stærð á vír og hlutfall stafa sem keyrðu á hverri leið.
// Stærð á vír per skrá er ÁÆTLUN: brotli (gæði 9) á bút skráarinnar, kvarðað svo summan í hverjum búnti verði mæld flutt stærð hans.
// Þekja segir hvað KEYRÐI við opnun, ekki hvað notandi kallar fram síðar með smelli. Lág þekja = aðeins skráning á efsta stigi.
// Tímar úr þekjukeyrslu eru EKKI mæling (þekjan hægir á V8). Búntar og kort eru sótt strax eftir hverja keyrslu: birting á
// milli keyrslna skiptir um búnta (mælt 30.12.2026: fjórar birtingar á 25 mínútum), því er talið per skráarheiti, ekki per búnt.
// Keyrsla: HUB_USER=<kaka uid 10> NODE_PATH=<luna-bridge/node_modules> [TAEKI=desktop|phone] [ROUTES=bord,profill,arsskodun]
//          [TOPP=80] [OUT=<mappa utan repós>] node tools/maelingar/thekja-leida.cjs
const fs = require('fs');
const zlib = require('zlib');
const { einKeyrsla, LEIDIR, TAEKI, OUT, sofa } = require('./kaldhledsla-leidir.cjs');

function afkodaKort(mappings) {   // VLQ → per búntlínu flatt fylki [dálkur, upprunalína, dálkur, upprunalína, …]
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const tafla = new Int8Array(128).fill(-1); for (let i = 0; i < 64; i++) tafla[B64.charCodeAt(i)] = i;
  const linur = []; let nu = [], dalkur = 0, uppLina = 0, i = 0; const n = mappings.length;
  while (i <= n) {
    const c = i < n ? mappings.charCodeAt(i) : 59;
    if (c === 59) { linur.push(nu); nu = []; dalkur = 0; i++; continue; }
    if (c === 44) { i++; continue; }
    const f = [];
    while (i < n) {
      const c2 = mappings.charCodeAt(i); if (c2 === 44 || c2 === 59) break;
      let hlidrun = 0, gildi = 0, d;
      do { d = tafla[mappings.charCodeAt(i++)]; gildi |= (d & 31) << hlidrun; hlidrun += 5; } while (d & 32);
      f.push(gildi & 1 ? -(gildi >>> 1) : gildi >>> 1);
    }
    dalkur += f[0];
    if (f.length >= 4) { uppLina += f[2]; nu.push(dalkur, uppLina); }
  }
  return linur;
}

async function saekja(url, json) { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url + ' (birting á milli keyrslu og sóknar? keyrðu aftur)'); return json ? r.json() : r.text(); }

// → { texti, eigandi: Uint16Array (skráarvísir per staf), nofn: [heiti], stafir: [per skrá], vir: [áætluð bæti á vír per skrá] }
async function eigendur(url, maeltBody) {
  const texti = await saekja(url);
  const slod = new URL(url).pathname.replace(/^\//, '');
  let nofn, eigandi = new Uint16Array(texti.length);
  if (!/\/_bundle-/.test(url)) nofn = [slod];
  else {
    const kort = await saekja(url.split('?')[0] + '.map', true);
    if (!kort.sourcesContent || kort.sources.length !== 1) throw new Error('óvænt kort: ' + url + ' sources=' + kort.sources.length);
    nofn = ['(utan skráa) ' + slod.replace(/\.[0-9a-f]{10}\.js$/, '')]; const linuSkra = [];
    let nuSkra = 0;
    for (const l of kort.sourcesContent[0].split('\n')) {
      const m = /^\/\* (js\/[\w./-]+\.js) \*\/$/.exec(l);
      if (m) { nofn.push(m[1]); nuSkra = nofn.length - 1; }
      linuSkra.push(nuSkra);
    }
    const kortLinur = afkodaKort(kort.mappings);
    let upphaf = 0, sidast = 0, li = 0;
    for (const lina of texti.split('\n')) {
      const seg = kortLinur[li++] || [], lok = upphaf + lina.length + 1;
      let p = upphaf;
      for (let k = 0; k < seg.length; k += 2) {
        const fra = upphaf + seg[k];
        if (fra > p) eigandi.fill(sidast, p, Math.min(fra, eigandi.length));
        sidast = linuSkra[seg[k + 1]] || 0; p = fra;
      }
      eigandi.fill(sidast, p, Math.min(lok, eigandi.length));
      upphaf = lok;
    }
  }
  const stafir = new Array(nofn.length).fill(0); for (let i = 0; i < eigandi.length; i++) stafir[eigandi[i]]++;
  const butar = nofn.map(() => []); let fra = 0;
  for (let i = 1; i <= eigandi.length; i++) if (i === eigandi.length || eigandi[i] !== eigandi[fra]) { butar[eigandi[fra]].push(texti.slice(fra, i)); fra = i; }
  const br = butar.map((b) => b.length ? zlib.brotliCompressSync(Buffer.from(b.join('')), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }).length : 0);
  const brAlls = br.reduce((a, b) => a + b, 0), kvardi = maeltBody && brAlls ? maeltBody / brAlls : 1;
  return { texti, eigandi, nofn, stafir, vir: br.map((b) => Math.round(b * kvardi)), kvardi, butar: butar.map((b) => b.length), maeltBody };
}

function thekjuGrima(lengd, functions) {   // innsta sviðið ræður: ytri svið máluð fyrst
  const svid = [];
  for (const fn of functions) for (const r of fn.ranges) svid.push(r);
  svid.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  const g = new Uint8Array(lengd);
  for (const r of svid) g.fill(r.count > 0 ? 1 : 0, r.startOffset, Math.min(r.endOffset, lengd));
  return g;
}

if (require.main === module) (async () => {
  const heitin = (process.env.ROUTES || 'bord,profill,arsskodun').split(',');
  const skyndi = new Map(), skrar = {}, builds = {};   // skrar: heiti → { buntur, stafir, vir, butar, keyrt: { leid: stafir } }
  for (const heiti of heitin) {
    const k = await einKeyrsla(heiti, LEIDIR[heiti], { thekja: true });
    builds[heiti] = k.build;
    console.log('þekjukeyrsla', heiti, TAEKI, 'build', k.build, 'sýn', k.syn, k.rettSyn ? '' : 'RÖNG SÝN', '| nothæf með þekju (ekki mæling)', k.nothaef, '| skriftur', k.thekja.length, 'skrif stöðvuð', k.skrif.length, 'villur', k.villur.length, 'álag vélar', k.velAlag + ' %');
    for (const url of new Set(k.thekja.map((x) => x.url))) {
      if (!skyndi.has(url)) {
        const e = await eigendur(url, (k.jsSkrar.find((j) => j.u === url.split('?')[0]) || {}).body || 0); skyndi.set(url, e);
        console.log('  eignað', new URL(url).pathname.split('/').pop(), 'stafir', e.texti.length, 'skrár', e.nofn.length - (/_bundle-/.test(url) ? 1 : 0), 'mælt flutt', e.maeltBody, 'kvarði', e.kvardi.toFixed(3));
      }
      const e = skyndi.get(url), g = new Uint8Array(e.texti.length);
      for (const x of k.thekja.filter((y) => y.url === url)) { const g1 = thekjuGrima(g.length, x.functions); for (let i = 0; i < g.length; i++) if (g1[i]) g[i] = 1; }
      const keyrt = new Array(e.nofn.length).fill(0); for (let i = 0; i < g.length; i++) if (g[i]) keyrt[e.eigandi[i]]++;
      const buntur = new URL(url).pathname.split('/').pop().replace(/\.[0-9a-f]{10}\.js$/, '');
      e.nofn.forEach((n, i) => { const s = skrar[n] = skrar[n] || { buntur, stafir: e.stafir[i], vir: e.vir[i], butar: e.butar[i], keyrt: {}, stafirLeid: {} }; s.keyrt[heiti] = keyrt[i]; s.stafirLeid[heiti] = e.stafir[i]; });
    }
    await sofa(2000);
  }
  const rod = Object.entries(skrar).sort((a, b) => b[1].vir - a[1].vir);
  const pr = (s, h) => s.stafirLeid[h] ? Math.round(100 * s.keyrt[h] / s.stafirLeid[h]) : null;
  console.log('\nHEILD per leið (stafir sem keyrðu / stafir alls í skriftum síðunnar af eigin léni):');
  for (const h of heitin) { const a = rod.reduce((x, [, s]) => x + (s.stafirLeid[h] || 0), 0), k = rod.reduce((x, [, s]) => x + (s.keyrt[h] || 0), 0); console.log(' ', h, 'build', builds[h], Math.round(k / 1024), 'af', Math.round(a / 1024), 'þús. stöfum =', Math.round(100 * k / a) + ' %'); }
  console.log('\nskrá;búntur;stafir í búnti;áætl. vír (bæti);' + heitin.map((h) => 'keyrt % ' + h).join(';'));
  for (const [n, s] of rod.slice(0, +(process.env.TOPP || 80))) console.log([n, s.buntur, s.stafir, s.vir, ...heitin.map((h) => pr(s, h))].join(';'));
  const skra = OUT + '/thekja-' + TAEKI + (process.env.TAG || '') + '.json';
  fs.writeFileSync(skra, JSON.stringify({ taeki: TAEKI, builds, leidir: heitin, skrar: rod.map(([n, s]) => ({ skra: n, buntur: s.buntur, stafir: s.stafir, vir: s.vir, butar: s.butar, pr: Object.fromEntries(heitin.map((h) => [h, pr(s, h)])) })) }, null, 1));
  console.log('\nskrifað', skra);
})().catch((e) => { console.error('ÞEKJA BRAST', e); process.exit(1); });

module.exports = { afkodaKort, eigendur, thekjuGrima };
