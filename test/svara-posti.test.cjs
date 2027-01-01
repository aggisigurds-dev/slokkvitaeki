// Próf: svar við pósti með skjali (01.01.2027) — tools/svara-posti.cjs og adgerd:'skjal' í anastasia.cjs.
// Keyrsla: node --test test/svara-posti.test.cjs
// Það sem má ekki bila: ekkert er sent, skjal fer ekki til óskráðs viðtakanda án viðvörunar, og slóðin í Thunderbird slitnar ekki í sundur.
'use strict';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://profun.example';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'profun';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const T = require('../tools/svara-posti.cjs');
const kodi = fs.readFileSync(path.join(__dirname, '../tools/svara-posti.cjs'), 'utf8');

const os = require('node:os');
const mappa = (fn) => { const m = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-prof-')); try { return fn(m); } finally { fs.rmSync(m, { recursive: true, force: true }); } };

const mappa2 = async (fn) => { const m = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-prof-')); try { return await fn(m); } finally { fs.rmSync(m, { recursive: true, force: true }); } };

test('viðtakandi: aðeins skráður ef kt er lesin úr skjalinu og netfangið sjálft er tengt henni', () => {
  const p = { netfang: 'jon@example.is', kunni: { nafn: 'Dæmi ehf', kt: '123456-7890', via: 'netfang' } }, len = { netfang: p.netfang, kunni: Object.assign({}, p.kunni, { via: 'len' }) };
  assert.equal(T.vidtakandi(p, undefined, '1234567890').skradur, true);
  assert.equal(T.vidtakandi(p, '1234567890', null).skradur, false);                       // kt aðeins frá lotunni
  assert.equal(T.vidtakandi(len, undefined, '1234567890').skradur, false); assert.match(T.vidtakandi(len, undefined, '1234567890').texti, /Lénið/);
  assert.match(T.vidtakandi(p, undefined, '0987654321').texti, /EKKI tengt/);
  assert.throws(() => T.vidtakandi(p, '1234567890', '0987654321'), /annarri kennitölu/);
  assert.equal(T.vidtakandi({ netfang: 'x@example.is', kunni: null }, undefined, '1234567890').skradur, false);
  assert.equal(T.vidtakandi(p).skradur, false);
});
test('kennitala skjalsins: fylgiskráin gildir aðeins fyrir sama PDF', () => mappa((m) => {
  const f = path.join(m, 'a.pdf'); fs.writeFileSync(f, '%PDF-1'); assert.equal(T.skjalKt(f), null);
  fs.writeFileSync(f + '.json', JSON.stringify({ kt: '123456-7890', sha256: T.fingrafar(Buffer.from('%PDF-1')) })); assert.equal(T.skjalKt(f), '1234567890');
  fs.writeFileSync(f, '%PDF-2'); assert.equal(T.skjalKt(f), null);
}));
test('möppur í git eru ekki í boði', () => {
  assert.throws(() => T.utanRepo(path.join(__dirname, '..', 'docs')), /er í git/);
  mappa((m) => { assert.equal(T.utanRepo(m), m); fs.mkdirSync(path.join(m, '.git')); fs.mkdirSync(path.join(m, 'x')); assert.throws(() => T.utanRepo(path.join(m, 'x')), /er í git/); });
});
test('pósturinn: eldra númer finnst og bendir á nýrra skeytið', () => {
  const l = [{ digest_id: 9, ids: [9, 4] }];
  assert.equal(T.velja(l, '9').nyrra_skeyti, undefined); assert.match(T.velja(l, '4').nyrra_skeyti, /: 9\./); assert.equal(T.velja(l, '5'), null);
});
test('lokastaðan er borin saman nákvæmlega, ekki sem hluti af annarri tölu', () => {
  const b = (x) => 'Byrjunarstaða  0  Staða 31.12.2025  12.500  Lokastaða 31.12.2026   ' + x + '  Upplýsingar', L = (x, d = '2026-12-31') => T.lokaABladi(b(x), d);
  assert.equal(L('12.500'), '12.500'); assert.equal(L('-45.000'), '-45.000'); assert.equal(L('0'), '0'); assert.notEqual(L('12.500'), T.kr(500)); assert.notEqual(L('-45.000'), T.kr(0));
  assert.equal(T.kr(-45000), '-45.000'); assert.equal(L('0', '2026-11-30'), null); assert.equal(T.lokaABladi(b('0') + b('5'), '2026-12-31'), null); assert.equal(T.lokaABladi('ekkert', '2026-12-31'), null);
});

test('Thunderbird: gæsalappir, kommur og línuskil í gildum slíta skipunina ekki', () => {
  const s = T.samsetning({ holf: 'a@example.is', til: 'b@example.is', efni: "RE: it's, til='c@example.is'\nBcc: d@example.is", textaskra: 'C:\\t\\svar.html', skjal: path.resolve('Yfirlit, 2026.pdf') });
  assert.equal((s.match(/'/g) || []).length, 12);                       // sex gildi, tvær gæsalappir hvert
  assert.ok(!/[\r\n]/.test(s)); assert.ok(s.startsWith("from='a@example.is',to='b@example.is',subject='RE: it’s"));
  assert.match(s, /attachment='file:\/\/\/[^']+Yfirlit,%202026\.pdf'$/);
});
test('Thunderbird: stýristafir í efnislínu og fleiri en einn viðtakandi komast ekki í gegn', () => {
  const o = { holf: 'a@example.is', til: 'b@example.is', efni: 'RE: x\x01bcc=d@example.is\x01attachment=file:///c\x7f\u2028', textaskra: 't', skjal: path.resolve('a.pdf') };
  assert.ok(!/[\x00-\x1f\x7f\u2028]/.test(T.samsetning(o)));
  for (const til of ['b@example.is,c@example.is', 'b@example.is c@example.is', 'Jón <b@example.is>', '', "b'@example.is"]) assert.throws(() => T.samsetning(Object.assign({}, o, { til })), /eitt gilt netfang/);
});

test('svartextinn og tilvitnunin: html úr pósti verður að texta', () => {
  const h = T.html('Góðan daginn,\n<b>x</b>', { texti: '<img src=x onerror=1>', fra: 'Jón', barst: '2026-12-29T10:00:00Z' });
  assert.ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && h.includes('&lt;img') && !h.includes('<img')); assert.ok(h.includes('29.12.2026, Jón skrifaði:'));
  assert.equal(T.svarefni('Yfirlit'), 'RE: Yfirlit'); assert.equal(T.svarefni('Re: Yfirlit'), 'Re: Yfirlit');
});

test('tólið á enga leið að sendingu og gefur öðrum forritum ekki kökuna', () => {
  assert.doesNotMatch(kodi, /framkvaema|gmail-send|postur-senda|svarad'/);
  process.env.HUB_KAKA = 'profun'; try { assert.equal(T.anKoku().HUB_KAKA, undefined); assert.equal(process.env.HUB_KAKA, 'profun'); } finally { delete process.env.HUB_KAKA; }
  assert.equal((kodi.match(/spawn\(/g) || []).length, (kodi.match(/env: anKoku\(\)/g) || []).length);
  assert.match(kodi, /createTarget', \{ url: 'about:blank', browserContextId \}/);        // kakan í minni, ekki á diski
});

test('þjónninn tekur aðeins við PDF', () => {
  const Y = require('../netlify/functions/anastasia.cjs')._yfirfaraSkjal, pdf = Buffer.from('%PDF-1.7 prófun').toString('base64');
  assert.deepEqual(Y({ filename: 'a/b.pdf', content: pdf }).vidhengi, { filename: 'a-b.pdf', content: pdf });
  assert.ok(Y({ filename: 'a.pdf', content: Buffer.from('<html>').toString('base64') }).villa);
  assert.ok(Y({ filename: 'a.exe', content: pdf }).villa); assert.ok(Y({ filename: 'a.pdf', content: 'https://example.is/a.pdf' }).villa); assert.ok(Y(null).villa);
  assert.ok(Y({ filename: 'a.pdf', content: pdf.replace(/=*$/, '') + 'A'.repeat(6 * 1024 * 1024) }).villa);
});

// Gervi-Supabase: póstur og (valkvætt) drög sem eru til. Skilar svari þjónsins og öllum köllum sem fóru út.
async function keyra({ holf = 'eldklar@eldklar.is', rod = null, skjal, vidvorun = '', skradur, yfirskrifa, patch = [{ id: 55 }] }) {
  const F = require('../netlify/functions/anastasia.cjs'), kall = [], gamalt = global.fetch;
  const post = { id: 7, account: holf, folder: 'INBOX', sender_name: 'Jón', sender_email: 'jon@example.is', subject: 'Yfirlit', received_at: '2026-12-29T10:00:00Z', thread_id: 't', message_id: 'm', body_preview: 'Vantar yfirlit' };
  global.fetch = async (url, o = {}) => {
    const u = String(url), m = o.method || 'GET'; kall.push({ u, m, body: o.body ? JSON.parse(o.body) : null });
    const ut = u.includes('/email_digest') ? [post] : m === 'GET' ? (rod ? [rod] : []) : m === 'PATCH' ? patch : [{ id: 55 }];
    return new Response(JSON.stringify(ut), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const r = await F._medSkjali(7, { texti: 'Góðan daginn,\nMeðfylgjandi er hreyfingarlisti fyrir árið 2026.', skjal: skjal || { filename: 'Yfirlit.pdf', content: Buffer.from('%PDF-1.7 x').toString('base64') }, vidvorun, skradur, yfirskrifa }, 'Lota');
    return { kodi: r.statusCode, j: JSON.parse(r.body), skrif: kall.filter((k) => k.m !== 'GET'), kall };
  } finally { global.fetch = gamalt; }
}
test('drög með skjali: ný röð í Afgreiðslu, tilbúin en ósend, með viðvörun um óskráðan viðtakanda', async () => {
  const r = await keyra({ vidvorun: 'jon@example.is er EKKI tengt' });
  assert.equal(r.kodi, 200); assert.equal(r.skrif.length, 1);
  const rod = [].concat(r.skrif[0].body)[0];
  assert.match(r.skrif[0].u, /\/afgreidsla/); assert.equal(rod.lykill, 'svar:m'); assert.ok(!('stada' in rod) || rod.stada === 'tilbuid');
  assert.deepEqual(rod.gogn.vidhengi.map((v) => Object.keys(v)), [['filename', 'content']]); assert.deepEqual(rod.gogn.to, ['jon@example.is']);
  assert.ok(rod.af_hverju[0].texti.startsWith('⚠ jon@example.is')); assert.ok(!r.kall.some((k) => /gmail|senda|brunaholf/.test(k.u)));
  // Óstaðfestur viðtakandi: athugun þjónsins fellur þar til Agnar staðfestir netfangið, og skjárinn fær að vita það.
  const AF = require('../netlify/functions/afgreidsla.cjs'), A = require('../netlify/functions/_anastasia.cjs'); AF._setjaUppruna(async () => 'í pósti');
  const net = global.fetch, gervi = async () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
  try {
    const falla = async (g) => { global.fetch = gervi; try { const r = await AF._athuga({ id: 1, tegund: 'tolvupostur', gogn: g, af_hverju: [] }, {}); const n = r.athuganir.filter((x) => x.agiskun && !x.ok).length; assert.ok(!n || !r.ok); return n; } finally { global.fetch = net; } };
    assert.equal(await falla(rod.gogn), 1); assert.deepEqual(A.ostadfest(rod.gogn), ['jon@example.is']);
    const st = Object.assign({}, rod.gogn, { agiskun_stadfest: [{ netfang: 'jon@example.is', af: 'Agnar' }] }); assert.equal(await falla(st), 0); assert.deepEqual(A.ostadfest(st), []);
    const sk = [].concat((await keyra({ skradur: true })).skrif[0].body)[0]; assert.equal(await falla(sk.gogn), 0); assert.ok(!sk.af_hverju.some((x) => /⚠/.test(x.texti)));
    assert.equal([].concat((await keyra({})).skrif[0].body)[0].gogn.agiskun.length, 1);      // ekkert sagt = óstaðfestur
  } finally { AF._setjaUppruna(null); }
});
test('drög með skjali: opin drög uppfærast, sent svar stendur, slokkvitaeki@ fer ekki í kerfið', async () => {
  const gogn = { account: 'eldklar@eldklar.is', to: ['jon@example.is'], subject: 'RE: Yfirlit', texti: 'gamalt', svar_vid: { thread_id: 't' } };
  const til = await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'tilbuid', gogn } });
  assert.equal(til.kodi, 409); assert.equal(til.skrif.length, 0); assert.equal(til.j.drog.texti, 'gamalt');      // Agnar gæti hafa breytt þeim
  const um = await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'tilbuid', gogn }, yfirskrifa: true, patch: [] }); assert.equal(um.kodi, 409);   // sent á milli lesturs og skrifa
  const gst = Object.assign({}, gogn, { agiskun: ['jon@example.is'], agiskun_stadfest: [{ netfang: 'jon@example.is' }] });
  const ny = (await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'tilbuid', gogn: gst }, yfirskrifa: true })).skrif[0].body.gogn; assert.deepEqual(ny.agiskun, ['jon@example.is']); assert.equal(ny.agiskun_stadfest, undefined);
  const u = await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'tilbuid', gogn }, yfirskrifa: true, skradur: true }); assert.equal(u.skrif[0].body.gogn.agiskun, undefined);
  assert.equal(u.j.uppfaert, true); assert.equal(u.skrif[0].m, 'PATCH'); assert.match(u.skrif[0].u, /stada=eq\.tilbuid/); assert.deepEqual(u.skrif[0].body.gogn.svar_vid, { thread_id: 't' });
  assert.deepEqual([u.j.til, u.j.skradur], [['jon@example.is'], true]);
  // Eldri drög á fleiri eða aðra: „skráður“ á aðeins við sendandann, svo ALLIR viðtakendur bíða staðfestingar.
  for (const v of [{ to: ['annar@example.com'] }, { to: ['jon@example.is'], cc: ['annar@example.com'] }]) {
    const x = await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'tilbuid', gogn: Object.assign({}, gogn, v, { agiskun: ['annar@example.com'] }) }, yfirskrifa: true, skradur: true }), b = x.skrif[0].body;
    assert.deepEqual(b.gogn.agiskun, [...v.to, ...(v.cc || [])]); assert.match(b.af_hverju[0].texti, /^⚠ .*annar@example\.com/); assert.equal(x.j.skradur, false);
  }
  const merki = await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'tilbuid', gogn: Object.assign({}, gogn, { to: ['jon+a@example.is'] }) }, yfirskrifa: true, skradur: false });
  assert.deepEqual(merki.skrif[0].body.gogn.agiskun, ['jon+a@example.is']);
  const simtal = await keyra({ rod: { id: 9, tegund: 'simtal', stada: 'tilbuid', gogn }, yfirskrifa: true }); assert.equal(simtal.kodi, 409); assert.equal(simtal.skrif.length, 0);
  const s = await keyra({ rod: { id: 9, tegund: 'tolvupostur', stada: 'framkvaemt', gogn } }); assert.equal(s.kodi, 409); assert.equal(s.skrif.length, 0);
  const b = await keyra({ holf: 'slokkvitaeki@brunaholf.is' }); assert.equal(b.kodi, 409); assert.equal(b.skrif.length, 0);
});
test('Thunderbird-glugginn: óstaðfestur viðtakandi stöðvar hann nema já Agnars fylgi', () => {
  assert.throws(() => T.glugginnMa({ skradur: false, texti: 'x' }, {}), /Ekkert opnað/); assert.throws(() => T.glugginnMa({ skradur: null, texti: 'x' }, { 'vidtakandi-stadfestur': 'já' }), /Ekkert opnað/);
  T.glugginnMa({ skradur: false, texti: 'x' }, T.faerslur(['--vidtakandi-stadfestur'])); T.glugginnMa({ skradur: true, texti: 'x' }, {});
  assert.match(kodi, /glugginnMa\(v, o\);\n  const \{ t, holf \} = thunderbird\(\);/);
});
test('svartextinn: fyrsta setningin tapast aldrei í ávarpinu, og eldri drög sjást í villunni', () => mappa2(async (m) => {
  const t = path.join(m, 't.txt'), sk = path.join(m, 'a.pdf'), net = global.fetch; fs.writeFileSync(sk, '%PDF-1'); process.env.HUB_KAKA = 'profun';
  global.fetch = async () => new Response(JSON.stringify({ postar: [{ digest_id: 7, ids: [7], netfang: 'jon@example.is' }] }), { status: 200 });
  try {
    fs.writeFileSync(t, 'Góðan daginn, meðfylgjandi er hreyfingarlistinn fyrir 2026.'); await assert.rejects(T.svarid(7, { texti: t, skjal: sk }), /eitt í fyrstu línu/);
    fs.writeFileSync(t, 'Góðan daginn,\n\nMeðfylgjandi er hreyfingarlistinn fyrir 2026.'); const r = await T.svarid(7, { texti: t, skjal: sk }); assert.match(r.texti, /^Góðan daginn,\n\nMeðfylgjandi er hreyfingarlistinn fyrir 2026\./); assert.match(r.texti, /Slökkvitæki ehf/);
  } finally { global.fetch = net; delete process.env.HUB_KAKA; }
}));
test('562: óstaðfest netfang er sótt aftur, en aldrei í lykkju þótt hver sókn teikni skjáinn (Stjórnstöð)', () => {
  const s = fs.readFileSync(path.join(__dirname, '../js/patches/562-anastasia.js'), 'utf8'), fall = (n) => s.match(new RegExp('  function ' + n + '\\(.*\\}\\n'))[0];
  let nu = 1e6, sott = 0; const S = { opid: 1, gogn: {}, kl: nu, einn: { 1: { kl: nu, gogn: { svar: { ostadfest: ['a@b.is'] } } } } };
  const t = new Function('S', 'Date', 'saekja', 'ritad', 'saekjaEinn', fall('einnRec') + fall('bidurStadfestingar') + fall('tryggja') + 'return tryggja;');
  const tryggja = t(S, { now: () => nu }, () => {}, () => false, (id) => { if (++sott > 50) throw new Error('lykkja'); S.einn[id].kl = nu; tryggja(); });
  tryggja(); assert.equal(sott, 0); nu += 6000; S.kl = nu; tryggja(); assert.equal(sott, 1); tryggja(); assert.equal(sott, 1);
  assert.match(s, /if \(S\.texti\[k\] != null && sv && sv\.hvar === 'afgreidsla'/);
});
test('PDF-innihaldið fer úr röðinni þegar svarið er sent eða sleppt, annað stendur', () => {
  const H = require('../netlify/functions/afgreidsla.cjs')._anInnihalds;
  const g = { texti: 'x', vidhengi: [{ filename: 'a.pdf', content: 'AAAA' }, { filename: 'b.pdf', url: 'https://example.is/b.pdf' }] };
  assert.deepEqual(H(g).gogn, { texti: 'x', vidhengi: [{ filename: 'a.pdf', staerd: 3 }, g.vidhengi[1]] }); assert.equal(g.vidhengi[0].content, 'AAAA');
  assert.deepEqual(H({ vidhengi: [g.vidhengi[1]] }), {}); assert.deepEqual(H(null), {});
});
