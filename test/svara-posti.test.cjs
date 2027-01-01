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

test('viðtakandi: aðeins skráður ef kennitala skjalsins er sú sem netfangið er tengt', () => {
  const p = { netfang: 'jon@example.is', kunni: { nafn: 'Dæmi ehf', kt: '123456-7890' } };
  assert.equal(T.vidtakandi(p, '1234567890').skradur, true);
  assert.equal(T.vidtakandi(p, '0987654321').skradur, false);
  assert.match(T.vidtakandi(p, '0987654321').texti, /EKKI tengt/);
  assert.equal(T.vidtakandi({ netfang: 'x@example.is', kunni: null }, '1234567890').skradur, false);
  assert.equal(T.vidtakandi(p, undefined).skradur, null);
});

test('Thunderbird: gæsalappir, kommur og línuskil í gildum slíta skipunina ekki', () => {
  const s = T.samsetning({ holf: 'a@example.is', til: 'b@example.is', efni: "RE: it's, til='c@example.is'\nBcc: d@example.is", textaskra: 'C:\\t\\svar.html', skjal: path.resolve('Yfirlit, 2026.pdf') });
  assert.equal((s.match(/'/g) || []).length, 12);                       // sex gildi, tvær gæsalappir hvert
  assert.ok(!/[\r\n]/.test(s)); assert.ok(s.startsWith("from='a@example.is',to='b@example.is',subject='RE: it’s"));
  assert.match(s, /attachment='file:\/\/\/[^']+Yfirlit,%202026\.pdf'$/);
});

test('svartextinn og tilvitnunin: html úr pósti verður að texta', () => {
  const h = T.html('Góðan daginn,\n<b>x</b>', { texti: '<img src=x onerror=1>', fra: 'Jón', barst: '2026-12-29T10:00:00Z' });
  assert.ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && h.includes('&lt;img') && !h.includes('<img')); assert.ok(h.includes('29.12.2026, Jón skrifaði:'));
  assert.equal(T.svarefni('Yfirlit'), 'RE: Yfirlit'); assert.equal(T.svarefni('Re: Yfirlit'), 'Re: Yfirlit');
});

test('tólið sendir aldrei og skrifar kökuna hvergi', () => {
  assert.doesNotMatch(kodi, /framkvaema|gmail-send|postur-senda|svarad'/);
  assert.doesNotMatch(kodi, /(writeFileSync|console\.\w+)\([^\n]*kaka/);
  assert.match(kodi, /rmSync\(profill/);
});

test('þjónninn tekur aðeins við PDF', () => {
  const Y = require('../netlify/functions/anastasia.cjs')._yfirfaraSkjal, pdf = Buffer.from('%PDF-1.7 prófun').toString('base64');
  assert.deepEqual(Y({ filename: 'a/b.pdf', content: pdf }).vidhengi, { filename: 'a-b.pdf', content: pdf });
  assert.ok(Y({ filename: 'a.pdf', content: Buffer.from('<html>').toString('base64') }).villa);
  assert.ok(Y({ filename: 'a.exe', content: pdf }).villa); assert.ok(Y({ filename: 'a.pdf', content: 'https://example.is/a.pdf' }).villa); assert.ok(Y(null).villa);
  assert.ok(Y({ filename: 'a.pdf', content: pdf.replace(/=*$/, '') + 'A'.repeat(6 * 1024 * 1024) }).villa);
});

// Gervi-Supabase: póstur og (valkvætt) drög sem eru til. Skilar svari þjónsins og öllum köllum sem fóru út.
async function keyra({ holf = 'eldklar@eldklar.is', rod = null, skjal, vidvorun = '' }) {
  const F = require('../netlify/functions/anastasia.cjs'), kall = [], gamalt = global.fetch;
  const post = { id: 7, account: holf, folder: 'INBOX', sender_name: 'Jón', sender_email: 'jon@example.is', subject: 'Yfirlit', received_at: '2026-12-29T10:00:00Z', thread_id: 't', message_id: 'm', body_preview: 'Vantar yfirlit' };
  global.fetch = async (url, o = {}) => {
    const u = String(url), m = o.method || 'GET'; kall.push({ u, m, body: o.body ? JSON.parse(o.body) : null });
    const ut = u.includes('/email_digest') ? [post] : m === 'GET' ? (rod ? [rod] : []) : [{ id: 55 }];
    return new Response(JSON.stringify(ut), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const r = await F._medSkjali(7, { texti: 'Góðan daginn,\nMeðfylgjandi er hreyfingarlisti fyrir árið 2026.', skjal: skjal || { filename: 'Yfirlit.pdf', content: Buffer.from('%PDF-1.7 x').toString('base64') }, vidvorun }, 'Lota');
    return { kodi: r.statusCode, j: JSON.parse(r.body), skrif: kall.filter((k) => k.m !== 'GET'), kall };
  } finally { global.fetch = gamalt; }
}
test('drög með skjali: ný röð í Afgreiðslu, tilbúin en ósend, með viðvörun um óskráðan viðtakanda', async () => {
  const r = await keyra({ vidvorun: 'jon@example.is er EKKI tengt' });
  assert.equal(r.kodi, 200); assert.equal(r.skrif.length, 1);
  const rod = [].concat(r.skrif[0].body)[0];
  assert.match(r.skrif[0].u, /\/afgreidsla/); assert.equal(rod.lykill, 'svar:m'); assert.ok(!('stada' in rod) || rod.stada === 'tilbuid');
  assert.deepEqual(rod.gogn.vidhengi.map((v) => Object.keys(v)), [['filename', 'content']]); assert.deepEqual(rod.gogn.to, ['jon@example.is']);
  assert.ok(rod.af_hverju.some((x) => x.texti.startsWith('⚠ jon@example.is'))); assert.ok(!r.kall.some((k) => /gmail|senda|brunaholf/.test(k.u)));
});
test('drög með skjali: opin drög uppfærast, sent svar stendur, slokkvitaeki@ fer ekki í kerfið', async () => {
  const gogn = { account: 'eldklar@eldklar.is', to: ['jon@example.is'], subject: 'RE: Yfirlit', texti: 'gamalt', svar_vid: { thread_id: 't' } };
  const u = await keyra({ rod: { id: 9, stada: 'tilbuid', gogn } });
  assert.equal(u.j.uppfaert, true); assert.equal(u.skrif[0].m, 'PATCH'); assert.match(u.skrif[0].u, /stada=eq\.tilbuid/); assert.deepEqual(u.skrif[0].body.gogn.svar_vid, { thread_id: 't' });
  const s = await keyra({ rod: { id: 9, stada: 'framkvaemt', gogn } }); assert.equal(s.kodi, 409); assert.equal(s.skrif.length, 0);
  const b = await keyra({ holf: 'slokkvitaeki@brunaholf.is' }); assert.equal(b.kodi, 409); assert.equal(b.skrif.length, 0);
});
