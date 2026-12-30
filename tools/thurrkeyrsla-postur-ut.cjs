#!/usr/bin/env node
// Þurrkeyrsla: hvað færi til brunaholf /api/gmail-send frá föllunum sem áður sendu um Resend (30.12.2026, verk 810f6484).
//
//   node tools/thurrkeyrsla-postur-ut.cjs [--brunaholf <rót brunaholf-repósins>]
//
// SENDIR ENGAN PÓST og snertir hvorki grunninn né netið: global.fetch er skipt út fyrir hermi og óþekkt slóð fellir keyrsluna.
// Föllin fjögur eru keyrð með gervigögnum (gatt-admin „send“ og „notandi-send“, gatt-vikupostur, payday-sync-cron) og beiðnin
// sem hvert þeirra býr til er prentuð: slóð, tóki, pósthólf, sendandi, viðtakandi, efni, meginmál.
// Finnist brunaholf-repóið (--brunaholf, BRUNAHOLF_ROT eða ../brunaholf) er SAMA beiðni spiluð inn í raunverulega gmail-send.js
// þar, með Google hermt: hliðið verður að hleypa tókanum inn og skeytið sem færi til Gmail er lesið til baka (From, To, Subject,
// meginmál) og borið saman við beiðnina. Finnist það ekki er því skrefi sleppt og það sagt.
// Útgangskóði 0 = allt stóðst; 1 = eitthvað stóðst ekki.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const ROT = path.join(__dirname, '..');
const FN = path.join(ROT, 'netlify', 'functions');
const SB = 'http://stub.invalid';
const HOST = 'slokkvitaeki.netlify.app';
const GMAIL_SEND = 'https://brunaholf.netlify.app/api/gmail-send';
const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'stub', URL: 'https://' + HOST });
delete process.env.HUB_STAFF_PASSWORD; delete process.env.EDGE_SHARED_KEY; delete process.env.RESEND_API_KEY;

const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
const BH = [arg('--brunaholf'), process.env.BRUNAHOLF_ROT, path.join(ROT, '..', 'brunaholf')].filter(Boolean)
  .find((d) => fs.existsSync(path.join(d, 'netlify', 'functions', 'gmail-send.js'))) || null;

// ── Gervigögn ────────────────────────────────────────────────────────────────────────────────────────────────────────
const LEYND = 'stub-leynd', V = '2026-11-01';
const STILLING = { id: 1, pw_hash: 'stub-hash', session_secret: LEYND, pw_changed_at: V, krefjast_slokk: true, krefjast: true };
const NOTANDI = { id: 7, virkur: true, notandanafn: 'PR', nafn: 'Prufa Starfsmaður', rola: 'Admin' };
const ADGANGUR = { id: 'u1', base_id: 5, email: 'adgangur@gervi.is', display_name: 'Gervifélag ehf.', slug: 'gervi', active: true, syn: { vikupostur: true }, stillingar: {} };
const GATTARNOTANDI = { id: 'n1', email: 'notandi@gervi.is', nafn: 'Gervinotandi', base_id: 5 };
const fravik = (num) => ({ doc_nr_a_fleiri_felog: { alls: 0, daemi: [] }, tvinotud_num: { alls: 0, daemi: [] }, rukkad_ekki_final: { alls: 0, daemi: [] },
  void_greitt: { alls: num.length, daemi: num.map((n) => ({ num: n })) }, byte_eins_tvitok: { alls: 0, daemi: [] }, rukkad_an_kt: 0,
  rukkad_an_netfangs: { alls: 0, daemi: [] }, felog_an_afhendingar: 0, greitt_sidar_gamalt: { alls: 0, daemi: [] }, sott_ekki_final: { alls: 0, daemi: [] } });
const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function kaka() {
  const nu = Math.floor(Date.now() / 1000);
  const payload = b64u(JSON.stringify({ uid: NOTANDI.id, nn: NOTANDI.notandanafn, v: V, iat: nu, exp: nu + 3600 }));
  return 'hub_user=' + encodeURIComponent(payload + '.' + b64u(crypto.createHmac('sha256', LEYND).update(payload).digest()));
}

// ── Hermt net: ekkert kall fer út ──────────────────────────────────────────────────────────────────────────────────────
const UT = { gmailSend: [], gmailApi: [], dagbok: [], keyrslur: [], annad: 0, sidast: null };
const svar = (j, s = 200) => ({ ok: s < 400, status: s, headers: new Headers({ 'content-type': 'application/json' }),
  json: async () => j, text: async () => (typeof j === 'string' ? j : JSON.stringify(j)), arrayBuffer: async () => new ArrayBuffer(0) });
const hausar = (o) => { const h = new Headers((o && o.headers) || {}); const u = {}; h.forEach((v, k) => { u[k] = v; }); return u; };
global.fetch = async (url, o = {}) => {
  const u = String(typeof url === 'string' || url instanceof URL ? url : url.url);
  const m = (o && o.method) || 'GET';
  if (u === GMAIL_SEND) { UT.gmailSend.push({ url: u, method: m, headers: hausar(o), body: String(o.body || '') }); return svar({ ok: true, id: 'thurrkeyrsla' }); }
  if (u === GMAIL_API) { UT.gmailApi.push({ headers: hausar(o), body: JSON.parse(o.body) }); return svar({ id: 'thurrkeyrsla', threadId: 'thurr' }); }
  if (u.startsWith('https://' + HOST + '/api/payday-sync-paid') || u.startsWith('https://' + HOST + '/api/payday-pull-slokk')) { UT.annad++; return svar({}); }
  if (!u.startsWith(SB + '/')) throw new Error('ÓVÆNT NET — þurrkeyrslan má ekkert senda: ' + m + ' ' + u);
  UT.annad++;
  const s = u.slice(SB.length);
  if (s.startsWith('/rest/v1/hub_adgangar_stilling')) return svar([STILLING]);
  if (s.startsWith('/rest/v1/hub_adgangar')) return svar(/id=eq\.7\b/.test(s) ? [NOTANDI] : []);
  if (s.startsWith('/rest/v1/google_oauth')) return svar([{ id: 2, user_email: 'eldklar@eldklar.is', access_token: 'gervi-adgangur', refresh_token: 'gervi', expires_at: new Date(Date.now() + 3600000).toISOString(), scope: 'https://www.googleapis.com/auth/gmail.send' }]);
  if (s.startsWith('/rest/v1/portal_users')) return svar([ADGANGUR]);
  if (s.startsWith('/rest/v1/portal_notendur')) return svar(/hlutverk=/.test(s) ? [] : [GATTARNOTANDI]);
  if (s.startsWith('/rest/v1/customers_base')) return svar([{ id: 5, nafn: 'Gervifélag ehf.' }]);
  if (s.startsWith('/rest/v1/rpc/rukkun_eftirlit')) return svar(fravik(['R-000001', 'R-000002']));
  if (s.startsWith('/rest/v1/app_kv?key=eq.rukkun_eftirlit_sidast')) return svar(UT.sidast ? [{ value: UT.sidast }] : []);
  if (s.startsWith('/rest/v1/rpc/dagbok_skra_fall')) { UT.dagbok.push(JSON.parse(o.body)); return svar(null); }
  if (s.startsWith('/rest/v1/automation_runs') && m === 'POST') { UT.keyrslur.push([].concat(JSON.parse(o.body))[0]); return svar([]); }
  return svar([]);
};

// ── Lestur á skeytinu sem gmail-send (brunaholf) hefði sent Gmail ──────────────────────────────────────────────────────
const rfc2047 = (v) => String(v).replace(/=\?UTF-8\?B\?([^?]*)\?=/gi, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
function lesaMime(raw) {
  const t = Buffer.from(String(raw).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  const i = t.indexOf('\r\n\r\n');
  const h = {};
  for (const l of t.slice(0, i).split('\r\n')) { const k = l.indexOf(':'); if (k > 0) h[l.slice(0, k).toLowerCase()] = rfc2047(l.slice(k + 1).trim()); }
  return { from: h.from, to: h.to, subject: h.subject, replyTo: h['reply-to'] || null, html: Buffer.from(t.slice(i + 4).replace(/\s+/g, ''), 'base64').toString('utf8') };
}
const texti = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

async function profa(heiti, keyra, vaent) {
  UT.gmailSend.length = 0; UT.gmailApi.length = 0; UT.dagbok.length = 0; UT.keyrslur.length = 0;
  const skil = await keyra();
  assert.equal(UT.gmailSend.length, 1, heiti + ': nákvæmlega eitt kall á gmail-send (voru ' + UT.gmailSend.length + ')');
  const k = UT.gmailSend[0], b = JSON.parse(k.body);
  assert.equal(k.method, 'POST');
  assert.match(k.headers['x-postur-toki'] || '', /^\d+\.[0-9a-f]{64}$/, heiti + ': póst-tóki');
  assert.equal(k.headers['x-sl-toki'], undefined, heiti + ': innri tóki þessa vefs fer ekki á annan vef');
  assert.equal(b.account, 'eldklar@eldklar.is'); assert.equal(b.from, 'Slökkvitæki ehf <eldklar@eldklar.is>');
  assert.deepEqual(Object.keys(b).sort(), ['account', 'from', 'html', 'subject', 'to'], heiti + ': engir aukareitir (engin viðhengi, ekkert prufa-merki)');
  if (vaent.to) assert.deepEqual(b.to, vaent.to, heiti + ': viðtakandi');
  if (vaent.fjoldi) assert.equal(b.to.length, vaent.fjoldi, heiti + ': fjöldi viðtakenda');
  assert.match(b.subject, vaent.subject, heiti + ': efni');
  for (const re of vaent.html) assert.match(b.html, re, heiti + ': meginmál ' + re);
  console.log('\n── ' + heiti + ' ──');
  console.log('  slóð        POST ' + k.url + '   (hermt, ekkert sent)');
  console.log('  póst-tóki   fylgir (x-postur-toki, <mínúta>.<64 hex>)');
  console.log('  pósthólf    ' + b.account);
  console.log('  sendandi    ' + b.from);
  console.log('  viðtakandi  ' + (vaent.fela ? b.to.length + ' viðtakandi, lesinn úr skránni (ekki prentaður)' : b.to.join(', ')));
  console.log('  efni        ' + b.subject);
  console.log('  meginmál    ' + b.html.length + ' stafir: ' + texti(b.html).slice(0, 230) + (texti(b.html).length > 230 ? ' …' : ''));
  if (UT.dagbok.length) console.log('  Dagbók      ' + UT.dagbok.map((d) => d.p_adgerd + ' · ' + d.p_tafla + ' · ' + (d.p_notandi_nafn || 'Kerfi') + ' · ' + (vaent.fela ? d.p_lysing.replace(/til \S+/, 'til <viðtakandi>') : d.p_lysing)).join(' | '));
  if (UT.keyrslur.length) console.log('  keyrsluskrá ' + UT.keyrslur.map((r) => r.job_name + ' · ' + r.status + ' · ' + r.detail).join(' | '));
  if (skil !== undefined) console.log('  svar fallsins ' + JSON.stringify(skil).slice(0, 200));
  if (BH) {
    const GS = require(path.join(BH, 'netlify', 'functions', 'gmail-send.js'));
    const anToka = await GS.handler({ httpMethod: 'POST', headers: { host: 'brunaholf.netlify.app', 'content-type': 'application/json' }, body: k.body });
    assert.equal(anToka.statusCode, 401, heiti + ': gmail-send hafnar sömu beiðni ÁN tókans (var ' + anToka.statusCode + ')');
    assert.equal(UT.gmailApi.length, 0);
    // Aðeins póst-tókinn fer með: gatt-admin og payday-sync-cron bæta líka við x-hub-toki (_bh-toki.cjs) en gatt-vikupostur ekki,
    // svo hliðið verður að opnast á póst-tókanum EINUM.
    const r = await GS.handler({ httpMethod: 'POST', headers: { host: 'brunaholf.netlify.app', 'content-type': 'application/json', 'x-postur-toki': k.headers['x-postur-toki'] }, body: k.body });
    assert.equal(r.statusCode, 200, heiti + ': gmail-send svaraði ' + r.statusCode + ' ' + r.body);
    assert.equal(UT.gmailApi.length, 1, heiti + ': eitt skeyti til Gmail');
    const sk = lesaMime(UT.gmailApi[0].body.raw);
    assert.equal(sk.from, b.from); assert.equal(sk.to, b.to.join(', ')); assert.equal(sk.subject, b.subject); assert.equal(sk.html, b.html);
    assert.equal(sk.replyTo, null);
    console.log('  gmail-send  hliðið opnaðist á póst-tókanum einum (401 án hans) · skeytið til Gmail: From „' + sk.from + '“ · To ' + (vaent.fela ? '<óbreytt>' : sk.to) + ' · Subject eins · meginmál eins (' + sk.html.length + ' stafir) · ekkert Reply-To');
  }
}

(async () => {
  console.log('Þurrkeyrsla póstleiðar (ekkert er sent). brunaholf gmail-send: ' + (BH ? 'spilað inn úr ' + path.resolve(BH) : 'SLEPPT (repóið fannst ekki; gefðu --brunaholf <rót>)'));
  const GA = require(path.join(FN, 'gatt-admin.cjs'));
  const GV = require(path.join(FN, 'gatt-vikupostur.cjs'));
  const ga = async (body) => { const r = await GA.handler({ httpMethod: 'POST', headers: { host: HOST, cookie: kaka() }, queryStringParameters: {}, body: JSON.stringify(body) }); assert.equal(r.statusCode, 200, r.body); return JSON.parse(r.body); };

  await profa('1 · gatt-admin „send“: aðgangur félags að þjónustuvefnum (starfsmaður ýtir)', () => ga({ action: 'send', id: 'u1', password: 'Gervi-Lykilord-1' }),
    { to: ['adgangur@gervi.is'], subject: /^Aðgangur að þjónustuvef Slökkvitækja ehf\.$/, html: [/Notandanafn:<\/b> adgangur@gervi\.is/, /Lykilorð:<\/b> Gervi-Lykilord-1/, /https:\/\/slokkvitaeki\.netlify\.app\/gatt\/\?c=gervi/] });
  await profa('2 · gatt-admin „notandi-send“: aðgangur einstaks notanda (starfsmaður ýtir)', () => ga({ action: 'notandi-send', id: 'n1', password: 'Gervi-Lykilord-2' }),
    { to: ['notandi@gervi.is'], subject: /^Aðgangur að þjónustugátt Slökkvitækja ehf\.$/, html: [/Notandanafn:<\/b> notandi@gervi\.is/, /Lykilorð:<\/b> Gervi-Lykilord-2/, /gatt\/\?c=gervi/] });
  await profa('3 · gatt-vikupostur: vikuleg samantekt til félags (mánudaga 07:00, eða „Senda núna“)', () => GV.sendaFelagi(ADGANGUR, { thvinga: true, origin: 'https://' + HOST }),
    { to: ['adgangur@gervi.is'], subject: /^Vikuleg samantekt — Gervifélag ehf\. · allt á áætlun$/, html: [/Vikuleg samantekt — Gervifélag ehf\./, /Allt er á áætlun/, /gatt\/\?c=gervi/] });

  // 4: fyrri staða geymir eitt frávik, nú eru tvö → pósturinn „nýtt frávik“ eins og hann fer á virkum degi.
  const K = require(path.join(FN, '_rukkun-eftirlit-diff.cjs'));
  const fyrri = K.mynd(fravik(['R-000001']));
  UT.sidast = { t: Date.now() - 5 * 3600000, lyklar: fyrri.lyklar, lysing: fyrri.lysing, tolur: fyrri.tolur };
  const hljott = console.log, hljottV = console.warn; let skil4;
  await profa('4 · payday-sync-cron: rukkunareftirlit, ný frávik (kl. 10 og 15)', async () => {
    console.log = () => {}; console.warn = () => {};
    try { skil4 = await require(path.join(FN, 'payday-sync-cron.cjs')).handler(); } finally { console.log = hljott; console.warn = hljottV; }
    assert.equal(skil4.statusCode, 200);
    return undefined;
  }, { fjoldi: 1, fela: true, subject: /Rukkunar-eftirlit: 1 ný frávik/, html: [/R-000002/] });

  console.log('\nNIÐURSTAÐA: 4 af 4 beiðnum rétt mótaðar' + (BH ? ' og teknar gildar af gmail-send (brunaholf) með Google hermt' : '; innspilun í gmail-send SLEPPT') + '. Enginn póstur sendur, ekkert raunverulegt netkall.');
})().catch((e) => { console.error('\n✘ ÞURRKEYRSLAN STÓÐST EKKI: ' + ((e && e.message) || e)); process.exit(1); });
