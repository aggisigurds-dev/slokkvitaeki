// Próf: JAFNÓÐUM — póstur sem fær engin drög er merktur EINU SINNI og truflar Agnar hvergi (24.12.2026).
// Keyrsla: node --test test/postur-jafnodum.test.cjs
//
// Hvað bilaði: merkingin vantaði tvo skyldureiti (`takki`, `hvad_gerist`), Postgres hafnaði hverri vistun og sami póstur fór í
// nýtt AI-kall á 30 mín. fresti. Villan sást hvergi. Gervigrunnurinn (_fake-postgrest) þekkir nú skyldureitina.
// Það sem má ekki bila: (1) vistunin ber alla skyldureiti, (2) önnur keyrsla kallar ekki aftur á líkanið, (3) merkið sést hvorki
// í tilbúnum verkum, sögunni né sem „ákvörðun Agnars", (4) Agnar getur áfram svarað póstinum sjálfur, (5) ekkert er sent,
// (6) keyrslan og fjöldi villna fer í automation_runs, án nafna. Öll gögn tilbúin (example.is). Ekkert fer á netið.
'use strict';
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://gervi.example';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'gervi';
const test = require('node:test');
const assert = require('node:assert');
const F = require('./_fake-postgrest.cjs');
const P = require('../netlify/functions/_portal.cjs');
const SV = require('../netlify/functions/_svar-reikningur.cjs');
const HUB = require('../netlify/functions/hub-adgangar.cjs');
const PSV = require('../netlify/functions/_postsvar-rod.cjs');
const BG = require('../netlify/functions/postur-jafnodum-background.cjs');

const fyrir = (klst) => new Date(Date.now() - klst * 36e5).toISOString();
const post = (id, efni) => ({ id, account: 'eldklar@eldklar.is', folder: 'INBOX', sender_name: 'Kúnni ' + id, sender_email: 'kunni' + id + '@example.is',
  subject: efni, body_preview: efni, received_at: fyrir(id), thread_id: 't' + id, message_id: '<m' + id + '@example.is>', is_question: false });

// svor: efni póstsins → svar /api/postur-reply. Skilar { fake, kollin (AI-köll), ut (öll netköll) , aftur }.
function uppsetning(svor, postar) {
  const fake = F.bua({ email_digest: postar, fyrirtaeki: postar.map((p) => ({ id: p.id, nafn: p.sender_name, netfang: p.sender_email, deleted_at: null })) });
  const aftur = F.tengja(P, fake);
  const fyrr = { f: global.fetch, hausar: HUB.innriHausar, finna: SV.finnaFyrirPost, err: console.error };
  const kollin = [], ut = [];
  HUB.innriHausar = async () => ({ 'x-sl-toki': 'gervi' });
  SV.finnaFyrirPost = async () => ({ reikningar: [], kts: [] });
  console.error = () => {};
  global.fetch = async (slod, o) => {
    ut.push(String(slod));
    if (!/\/api\/postur-reply$/.test(String(slod))) return { ok: true, status: 200, json: async () => [], text: async () => '[]' };
    const efni = JSON.parse(o.body).email.subject; kollin.push(efni);
    const s = svor[efni];
    return { ok: !s.status, status: s.status || 200, json: async () => s, text: async () => JSON.stringify(s) };
  };
  return { fake, kollin, ut, aftur: () => { aftur(); global.fetch = fyrr.f; HUB.innriHausar = fyrr.hausar; SV.finnaFyrirPost = fyrr.finna; console.error = fyrr.err; } };
}

const SVOR = {
  'Takk fyrir': { svara_tharf: false, body: 'Verði þér að góðu.', summary: 'Þakkar fyrir.' },
  'Hvar er reikningurinn': { afneitun: true },
  'Hvenær komið þið': { svara_tharf: true, body: 'Við komum á þriðjudag.', summary: 'Spyr um tíma.' },
};
const POSTAR = [post(1, 'Takk fyrir'), post(2, 'Hvar er reikningurinn'), post(3, 'Hvenær komið þið')];

test('vistunin ber alla skyldureiti; önnur keyrsla kallar ekki aftur á líkanið; ekkert sent', async () => {
  const u = uppsetning(SVOR, POSTAR);
  try {
    const r = await BG.vinna();
    assert.deepStrictEqual(r.villur, [], 'engin vistun féll');
    assert.deepStrictEqual([r.sleppt.ekkert_svar, r.sleppt.afneitun, r.bjo_til.length], [1, 1, 1]);
    assert.strictEqual(u.kollin.length, 3);
    const r2 = await BG.vinna();
    assert.strictEqual(u.kollin.length, 3, 'sami póstur má ekki kosta nýtt AI-kall');
    assert.deepStrictEqual([r2.skodad, r2.sleppt.merkt, r2.sleppt.spjald, r2.villur.length], [0, 2, 1, 0]);
    assert.ok(!u.ut.some((s) => /gmail-send|email-send|postur-senda|sms|payday/i.test(s)), 'ekkert fer út úr húsi');
    assert.ok(u.ut.every((s) => /\/api\/postur-reply$|anastasia_/.test(s)), 'aðeins drög og kennsla sótt: ' + u.ut.join(' '));
  } finally { u.aftur(); }
});

test('merkið er aldrei opið verk; raunveruleg drög halda sér', async () => {
  const u = uppsetning(SVOR, POSTAR);
  try {
    await BG.vinna(); await BG.vinna();
    const merkt = u.fake.T.afgreidsla.filter((x) => x.lykill.startsWith(BG.MERKT)), drog = u.fake.T.afgreidsla.filter((x) => x.lykill.startsWith('svar:'));
    assert.deepStrictEqual(merkt.map((x) => [x.stada, x.gogn.merki]).sort(), [['ekki_thess_virdi', 'ekkert_svar'], ['ekki_thess_virdi', 'velja_reikning']]);
    assert.strictEqual(drog.length, 1);
    assert.match(drog[0].gogn.texti, /Við komum á þriðjudag\./);
    assert.ok(!('stada' in drog[0]), 'drögin fá sjálfgildið tilbuid úr grunninum');
  } finally { u.aftur(); }
});

test('sagan og ákvarðanir ráðgjafans sýna ekki merkin, en sýna ákvarðanir Agnars', async () => {
  const H = require('../netlify/functions/_radgjafinn-hlid.cjs'), A = require('../netlify/functions/afgreidsla.cjs');
  const u = uppsetning(SVOR, POSTAR), hlid = H.hlid;
  H.hlid = async () => null;
  try {
    u.fake.T.afgreidsla = [{ id: 1, lykill: 'svar:<gamalt@example.is>', tegund: 'tolvupostur', titill: 'Agnar sleppti þessu', takki: 'Senda', hvad_gerist: 'x', stada: 'ekki_thess_virdi', gogn: {}, updated_at: fyrir(5) }];
    await BG.vinna();
    for (const d of u.fake.T.afgreidsla.filter((x) => !x.stada)) d.stada = 'urelt';   // drögin sjálf eru ekki til skoðunar hér
    const r = await A.handler({ httpMethod: 'GET', headers: {}, queryStringParameters: {} });
    assert.strictEqual(r.statusCode, 200, r.body.slice(0, 200));
    const j = JSON.parse(r.body);
    assert.ok(j.saga.some((x) => x.titill === 'Agnar sleppti þessu'));
    assert.ok(!j.saga.concat(j.tilbuin).some((x) => /Ekkert svar þarf|Veldu reikninginn/.test(x.titill)), 'merki vélarinnar sjást ekki');
    // Ráðgjafinn sækir sjálfur (fetch) — sían verður að standa í fyrirspurninni því hún hefur 40 raða þak.
    const kodi = require('node:fs').readFileSync(require.resolve('../netlify/functions/_radgjafinn.cjs'), 'utf8');
    const lina = kodi.split('\n').find((l) => l.includes('afgreidsla?select=titill,stada'));
    assert.ok(lina && lina.includes('lykill=not.like.' + BG.MERKT + '*'), 'ráðgjafinn má ekki lesa merkin sem ákvarðanir Agnars');
  } finally { u.aftur(); H.hlid = hlid; }
});

test('Agnar getur áfram svarað merktum pósti sjálfur (engin 409)', async () => {
  const u = uppsetning(SVOR, POSTAR);
  try {
    await BG.vinna();
    const rod = await PSV.bua({ tegund: 'tolvupostur', texti: 'Reikningurinn fylgir.', post: { digest_id: 2 } }, [], 'anastasia');
    assert.strictEqual(rod.lykill, 'svar:<m2@example.is>');
  } finally { u.aftur(); }
});

test('hver keyrsla fer í automation_runs: ok án villna, error með fjölda — og án nafna úr póstinum', async () => {
  const u = uppsetning(Object.assign({}, SVOR, { 'Takk fyrir': { status: 502, error: 'líkanið svaraði ekki' } }), POSTAR);
  try {
    const r = await BG.handler();
    assert.strictEqual(r.statusCode, 200);
    const e = u.fake.T.automation_runs[0];
    assert.deepStrictEqual([e.job_name, e.status, e.source], ['postur-jafnodum', 'error', 'netlify']);
    assert.match(e.detail, /3 skoðaðir · 1 drög · 0 þurfa ekkert svar · 1 bíða vals á reikningi · 1 villa — sú fyrsta: postur-reply: líkanið svaraði ekki/);
    // Vistun sem Postgres hafnar: skráð sem villa, en röðin sjálf (nafn, efni) fer ekki í skrána.
    const post0 = P.sbPost;
    P.sbPost = (t, b) => post0(t, t === 'afgreidsla' ? Object.assign({}, b, { takki: undefined }) : b);
    await BG.handler();
    const e2 = u.fake.T.automation_runs[1];
    assert.strictEqual(e2.status, 'error');
    assert.ok(!/Kúnni|example\.is|Failing row/.test(e2.detail), e2.detail);
  } finally { u.aftur(); }
  const v = uppsetning(SVOR, POSTAR);
  try { await BG.handler(); assert.strictEqual(v.fake.T.automation_runs[0].status, 'ok'); } finally { v.aftur(); }
});
