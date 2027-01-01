// Próf: Anastasia — viðmótið (562, 12.12.2026). Keyrsla: node --test test/anastasia-vidmot.test.cjs
// Það sem má ekki bila: (1) EIN heimild — allt um /api/anastasia og ekkert sent héðan; (2) texti úr pósti er afmáður
// (póstur er ótraustur); (3) spjöldin bera flokk, forgang, verkferli og kennslu; (4) Anastasia er fremst í appinu hjá
// stjórnanda og Tilbúin verk næst; (5) hún er sér flipi í Stjórnstöðinni. Öll gögn tilbúin (example.is).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROT = path.join(__dirname, '..');
const K = fs.readFileSync(path.join(ROT, 'js/patches/562-anastasia.js'), 'utf8');
const S261 = fs.readFileSync(path.join(ROT, 'js/patches/261-app-profiles.js'), 'utf8');
const S553 = fs.readFileSync(path.join(ROT, 'js/patches/553-stjornstod.js'), 'utf8');

function hlada() {
  const kollud = [];
  const w = { setTimeout, clearTimeout, console, Date, JSON, encodeURIComponent, navigator: {}, location: { hash: '' } };
  w.fetch = (url, o) => { kollud.push({ url, body: o && o.body ? JSON.parse(o.body) : null }); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ ok: true, postar: [], taln: { alls: 0, flokkar: {} }, flokkar: [], kennsla: [] }) }); };
  w.window = w; w.globalThis = w;
  vm.runInNewContext(K, w);
  return { A: w.Anastasia, kollud };
}
const GOGN = () => ({
  dagar: 21, taln: { alls: 2, strax: 1, i_dag: 1, flokkar: { kvortun: 1, hreyfingarlisti: 1 } }, sleppt: { alls: 10, ekki_kunni: { 'sjálfvirkt': 5 }, svarad: 3, afgreitt: 0 },
  flokkar: [
    { lykill: 'kvortun', heiti: 'Kvörtun eða óánægja', liggur_a: 'strax', verkferli: ['Lesa þráðinn', 'Mæla'], svarsnid: '', agent: 'fyrirtaeki' },
    { lykill: 'hreyfingarlisti', heiti: 'Hreyfingarlisti eða viðskiptayfirlit', liggur_a: 'i_dag', verkferli: ['Opna Hreyfingarlista', 'Hengja PDF við'], svarsnid: 'Stutt.', agent: 'sala-reikningar' },
  ],
  kennsla: [{ id: 7, flokkur: null, regla: 'Byrja á Góðan daginn', kennt_af: 'Agnar' }, { id: 8, flokkur: 'hreyfingarlisti', regla: 'Listinn fylgir sem PDF', kennt_af: 'Agnar' }],
  postar: [
    { digest_id: 1, holf: 'eldklar@eldklar.is', fra: '<img src=x onerror=alert(1)>Jón', netfang: 'jon@example.is', efni: 'Ósátt <b>mjög</b>', texti: '<script>x</script>', barst: '2026-12-11T10:00:00Z', fjoldi: 1, flokkur: 'kvortun', flokkad_af: 'regla', flokk_ord: ['ósátt'], svara: true, sendist: true, kunni: null, drog: null, liggur: { stig: 95, merki: 'strax', heiti: 'Strax', astaedur: ['flokkur: Kvörtun'], dagar: 1 } },
    { digest_id: 2, holf: 'slokkvitaeki@brunaholf.is', fra: 'Anna', netfang: 'anna@example.is', efni: 'Yfirlit', texti: 'Vantar hreyfingarlista', barst: '2026-12-12T10:00:00Z', fjoldi: 1, flokkur: 'hreyfingarlisti', flokkad_af: 'regla', flokk_ord: [], svara: true, sendist: false, kunni: { nafn: 'Dæmi ehf', kt: '000000-0000' }, drog: null, liggur: { stig: 65, merki: 'i_dag', heiti: 'Í dag', astaedur: [], dagar: 0 } },
  ],
});

test('tvær heimildir og ekki fleiri: /api/anastasia, og sendingin um /api/afgreidsla (athuganir þjónsins)', () => {
  assert.deepEqual([...new Set([...K.matchAll(/fetch\(([A-Za-z'"\/-]+)/g)].map((m) => m[1]))].sort(), ["'/api/afgreidsla'", 'API']);
  assert.match(K, /API = '\/api\/anastasia'/);
  assert.ok(!/gmail-send|email-send|postur-senda/.test(K), 'Anastasia sendir aldrei framhjá Afgreiðslunni');
});

test('spjöld: texti úr pósti er afmáður; flokkur, forgangur og þekktur kúnni sjást', () => {
  const { A } = hlada(); A.S.gogn = GOGN(); A.S.kl = Date.now();
  const h = A.html();
  assert.ok(!/<img src=x|<script>x|<b>mjög/.test(h), 'ótraustur texti má ekki fara hrár í HTML');
  assert.match(h, /2 bíða svars · 1 strax · 1 fljótt/);
  assert.match(h, /ana-m-strax[\s\S]*Kvörtun eða óánægja/);
  assert.match(h, /Dæmi ehf/);
  assert.match(h, /óþekktur sendandi/);
  assert.ok(h.indexOf('data-id="1"') < h.indexOf('data-id="2"'), 'röðin er röð þjónsins (mest liggur á efst)');
});

const EINN = () => ({ ok: true, digest_id: 1, sendist: true,
  skjal: { spyr: true, kts: ['000000-0000'], sjalfval: 'R-000001', reikningar: [
    { num: 'R-000001', kr: 21886, dags: '2026-11-20', greitt: false, passar: 'naerri', munur: 20, lysing: '', slod: 'https://example.is/r1.pdf', sendanlegt: true, linur: [{ texti: 'Yfirferð <i>tækja</i>', qty: 3, kr: 15000 }, { texti: 'Akstur', qty: 1, kr: 6886 }] },
    { num: 'R-000002', kr: 5000, dags: '2026-10-01', greitt: true, passar: null, munur: null, lysing: 'Vara', slod: '', sendanlegt: false, linur: [] }] },
  svar: { hvar: 'afgreidsla', id: 77, stada: 'tilbuid', texti: 'Góðan daginn,\n\nReikningurinn fylgir.\n\nKveðja,\nSlökkvitæki ehf\nslokkvitaeki@brunaholf.is', vidhengi: ['R-000001.pdf'], til: ['jon@example.is'], fra: 'eldklar@eldklar.is' } });

test('einn skjár: Spurningin, Skjalið með línum og misræmi, Svarið og einn grænn takki', () => {
  const { A } = hlada(); A.S.gogn = GOGN(); A.S.opid = 1; A.S.einn[1] = { stada: 'klar', gogn: EINN(), kl: Date.now() };
  const h = A.html();
  assert.ok(h.indexOf('Spurningin') < h.indexOf('Reikningur R-000001') && h.indexOf('Reikningur R-000001') < h.indexOf('>Svarið<'), 'röðin er spurning, skjal, svar');
  assert.match(h, /3 × Yfirferð &lt;i&gt;tækja&lt;\/i&gt;/); assert.match(h, /Samtals með vsk<\/span><span>21\.886 kr/);
  assert.match(h, /Upphæðinni í póstinum munar 20 kr\./);
  assert.match(h, /<textarea[^>]*data-ana-texti="s1"[^>]*>Góðan daginn,/);
  assert.match(h, /class="ana-e-senda"[^>]*data-ana="senda" data-id="1">Senda svar með reikningnum</);
  assert.ok(!/ana-fleiri|ana-flis/.test(h), 'flokkar, verkferli og kennsla eru á bak við „Fleiri“');
  assert.ok(!/<script>x|<img src=x/.test(h));
});

test('„Fleiri“ opnar verkferli, kennslu, flokkaval og merkingar', () => {
  const { A } = hlada(); A.S.gogn = GOGN(); A.S.opid = 2; A.S.fleiri = true; A.S.einn[2] = { stada: 'klar', gogn: { ok: true, sendist: false, skjal: { spyr: false, reikningar: [] }, svar: { hvar: 'spjald', texti: 'Góðan daginn,', vidhengi: [] } }, kl: Date.now() };
  const h = A.html();
  assert.match(h, /<ol class="ana-vf"><li>Opna Hreyfingarlista<\/li><li>Hengja PDF við<\/li><\/ol>/);
  assert.match(h, /Listinn fylgir sem PDF/); assert.match(h, /Byrja á Góðan daginn/);
  assert.match(h, /data-ana="kenna" data-lykill="p2" data-flokkur="hreyfingarlisti"/);
  assert.match(h, /data-ana-sel="flokka" data-id="2"/);
  assert.match(h, /data-ana="ekki_kunni" data-id="2"/);
  assert.match(h, /sendist ekki úr kerfinu/); assert.match(h, /data-ana="afrita" data-id="2">Afrita svarið</);
  assert.match(h, /class="ana-e-senda"[^>]*data-ana="postforrit" data-id="2">Opna svarið í póstforriti</);
  assert.equal(A.postSlod({ netfang: 'anna@example.is', efni: 'Yfirlit & fleira' }, 'Góðan daginn,\n\nSvar.'), 'mailto:anna@example.is?subject=RE%3A%20Yfirlit%20%26%20fleira&body=G%C3%B3%C3%B0an%20daginn%2C%0D%0A%0D%0ASvar.');
  assert.match(A.postSlod({ netfang: 'a@example.is', efni: 'Re: Skoðun' }, 'x'), /subject=Re%3A%20Sko/);
  assert.match(h, /Enginn reikningur fannst/);   // flokkurinn hreyfingarlisti sýnir alltaf skjalið, líka þegar ekkert finnst
});

test('senda: fyrsti smellur vopnar aðeins, annar kallar á Afgreiðsluna með textanum á skjánum; tómt svar fer aldrei', async () => {
  const { A, kollud } = hlada(); A.S.gogn = GOGN(); A.S.opid = 1; A.S.einn[1] = { stada: 'klar', gogn: EINN(), kl: Date.now() };
  const el = { getAttribute: (k) => ({ 'data-ana': 'senda', 'data-id': '1' })[k] || null };
  A.smellur(el);
  assert.equal(kollud.length, 0, 'einn smellur sendir ekkert');
  assert.match(A.html(), /Ýttu aftur til að senda til jon@example\.is/);
  A.S.texti.s1 = 'Góðan daginn,\n\nBreytt svar.';
  A.smellur(el);
  assert.deepEqual(kollud[0], { url: '/api/afgreidsla', body: { id: 77, adgerd: 'framkvaema', texti: 'Góðan daginn,\n\nBreytt svar.' } });
  const B = hlada(); B.A.S.gogn = GOGN(); B.A.S.opid = 1; B.A.S.einn[1] = { stada: 'klar', gogn: EINN(), kl: Date.now() }; B.A.S.texti.s1 = '   ';
  B.A.smellur(el); B.A.smellur(el);
  assert.equal(B.kollud.length, 0);
});

test('sía og flísar', () => {
  const { A } = hlada(); const g = GOGN();
  assert.deepEqual(A.sia(g.postar, 'strax').map((p) => p.digest_id), [1]);
  assert.deepEqual(A.sia(g.postar, 'hreyfingarlisti').map((p) => p.digest_id), [2]);
  assert.deepEqual(A.flisar(g).map((x) => x[0]), ['allt', 'strax', 'i_dag', 'nytt', 'kvortun', 'hreyfingarlisti']);
});

test('kenna: reglan fer orðrétt á þjóninn með flokki og dæmipósti', async () => {
  const { A, kollud } = hlada(); A.S.gogn = GOGN(); A.S.texti.p2 = '  Alltaf nefna tímabilið  ';
  A.smellur({ getAttribute: (k) => ({ 'data-ana': 'kenna', 'data-lykill': 'p2', 'data-flokkur': 'hreyfingarlisti' })[k] || null });
  await new Promise((r) => setTimeout(r, 5));
  const k = kollud.find((x) => x.body && x.body.adgerd === 'kenna');
  assert.deepEqual(k.body, { adgerd: 'kenna', regla: 'Alltaf nefna tímabilið', flokkur: 'hreyfingarlisti', digest_id: 2 });
});

test('fremst í appinu og sér flipi í Stjórnstöð', () => {
  assert.match(S261, /\{ k: 'anastasia',/);
  assert.match(S261, /stjornandaFremst: 'anastasia', stjornandaLika: \['tilbuin-verk', 'br-skipanabord'\]/);
  // Listinn má lengjast (dagbok bættist við 18.12.2026) en þessar þrjár verða alltaf að vera læstar við stjórnanda — og sían að nota listann
  const m = /STJORNANDA_SIDUR = (\{[^}]*\});/.exec(S261); assert.ok(m, 'STJORNANDA_SIDUR fannst ekki í 261');
  const laest = new Function('return ' + m[1])();
  for (const k of ['tilbuin-verk', 'anastasia', 'dagbok', 'br-skipanabord']) assert.equal(laest[k], 1, k + ' á aðeins að sjást hjá stjórnanda');
  assert.match(S261, /pages\.filter\(function \(k\) \{ return !STJORNANDA_SIDUR\[k\] \|\| erStjornandi\(\); \}\)/);
  assert.match(S553, /FLIPAR = \['dagskra', 'afgreidsla', 'anastasia', 'halinn', 'krofur'\]/);   // Kröfur bættist við 14.12.2026
  const h = fs.readFileSync(path.join(ROT, 'index.html'), 'utf8');
  assert.ok(h.indexOf('562-anastasia.js') > 0 && h.indexOf('562-anastasia.js') < h.indexOf('553-stjornstod.js'), '562 hlaðist á undan 553');
});

test('dagsetningar: „Í dag“ er póstur sem barst í dag, „Fljótt“ er forgangur; spjaldið sýnir raunverulega dagsetningu', () => {
  const { A } = hlada(); const g = GOGN(); const nu = Date.parse('2026-12-13T08:00:00Z');
  g.postar[0].barst = '2026-12-13T07:12:00Z'; g.postar[0].liggur.dagar = 0;
  g.postar[1].barst = '2026-11-23T14:00:00Z'; g.postar[1].liggur.dagar = 20;
  assert.equal(A.erIDag(g.postar[0], nu), true); assert.equal(A.erIDag(g.postar[1], nu), false);
  assert.equal(A.dagsKort(g.postar[0]), 'í dag 07:12'); assert.equal(A.dagsKort(g.postar[1]), '23.11. · 20 d');
  g.postar[1].liggur.dagar = 1; assert.equal(A.dagsKort(g.postar[1]).slice(0, 5), 'í gær');
  const t = A.flisar(g).map((x) => x[1]); assert.ok(t.includes('Fljótt') && t.includes('Í dag'));
});

test('skýrslan með reikningnum: til taks, fylgir aðeins þegar valin; takkinn breytir textanum á skjánum', async () => {
  const { A, kollud } = hlada(); A.S.gogn = GOGN(); A.S.opid = 1;
  const g = EINN(); g.skjal.reikningar[0].skyrsla = { ar: 2026, dags: '2026-12-11', skjalnafn: 'Úttektarskýrsla 2026.pdf', slod: 'https://example.is/sk.pdf' };
  A.S.einn[1] = { stada: 'klar', gogn: g, kl: Date.now() };
  let h = A.html();
  assert.match(h, /Úttektarskýrsla 11\.12\.2026/); assert.match(h, /til taks/);
  assert.match(h, /data-ana="velja" data-id="1" data-num="R-000001" data-skyrsla="1">Láta fylgja</);
  assert.match(h, />Senda svar með reikningnum</);
  g.svar.vidhengi = ['R-000001.pdf', 'Úttektarskýrsla 2026.pdf'];
  h = A.html();
  assert.match(h, /fylgir svarinu/); assert.match(h, /data-skyrsla="0">Taka út</); assert.match(h, />Senda svar með reikningi og skýrslu</);
  A.smellur({ getAttribute: (k) => ({ 'data-ana': 'velja', 'data-id': '1', 'data-num': 'R-000001', 'data-skyrsla': '1' })[k] || null });
  assert.deepEqual(kollud[0].body, { adgerd: 'velja', digest_id: 1, num: 'R-000001', skyrsla: true });
});

test('greiðslumál sýnir ekki reikningalista nema pósturinn spyrji um reikning', () => {
  const { A } = hlada(); const g = GOGN(); g.postar[0].flokkur = 'kvortun';
  A.S.gogn = g; A.S.opid = 1; const e = EINN(); e.skjal.spyr = false; A.S.einn[1] = { stada: 'klar', gogn: e, kl: Date.now() };
  const f = g.flokkar.concat([{ lykill: 'greidsla_krafa', heiti: 'Greiðsla', liggur_a: 'i_dag', verkferli: [] }]); g.flokkar = f; g.postar[0].flokkur = 'greidsla_krafa';
  assert.ok(!/Reikningurinn sem spurt er um|Enginn passar/.test(A.html()), 'enginn listi þegar spyr=false í greiðslumáli');
});

test('hreyfingarlisti: yfirlit með fjölda, ógreiddu og stöðu hvers reiknings', () => {
  const { A } = hlada(); const g = GOGN(); g.postar[1].flokkur = 'hreyfingarlisti'; A.S.gogn = g; A.S.opid = 2;
  const e = EINN(); e.skjal.reikningar[0].greitt = false; e.skjal.reikningar[1].greitt = true; e.skjal.reikningar[1].kr = 5000;
  A.S.einn[2] = { stada: 'klar', gogn: Object.assign(e, { svar: null }), kl: Date.now() };
  const h = A.html();
  assert.match(h, /Yfirlit · 2 nýjustu reikningar/); assert.match(h, /Ógreitt: 1 \(21\.886 kr\)/);
  assert.match(h, /R-000002<\/strong> 5\.000 kr/); assert.match(h, /greitt/);
});
