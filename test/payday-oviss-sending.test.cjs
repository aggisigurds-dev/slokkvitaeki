// Óviss sending: reikningur sem varð til í Payday þótt svarið týndist má aldrei verða að tveimur (24.12.2026).
// Hermirinn geymir reikninga og frátekt eins og Payday og grunnurinn gera. Ekkert net, gervigögn.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ROT = path.join(__dirname, '..'), API = 'https://payday.gervi', SB = 'https://gervi.supabase.co';
Object.assign(process.env, { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'gervi', PAYDAY_CLIENT_ID: 'gervi', PAYDAY_CLIENT_SECRET: 'gervi', PAYDAY_API_BASE: API });
delete process.env.EDGE_SHARED_KEY;
require(path.join(ROT, 'netlify/functions/hub-adgangar.cjs')).handler = async () => ({ statusCode: 200, body: JSON.stringify({ authed: true, user: { nafn: 'Prufa', rola: 'Starfsmaður' } }) });
const F = require(path.join(ROT, 'netlify/functions/payday-push.cjs'));

function heimur(o) {
  const H = Object.assign({ reikn: [], listi: 'i lagi', svar: () => 'ok', log: [], nu: Date.now(), afrit: 0 }, o);
  H.sala = Object.assign({ id: 1, num: 'R-009001', customer_kt: '691299-0079', customer_nafn: 'Gervifélag ehf', customer_id: 9, customer_base_id: 5, source: 'pos', status: 'final', is_credit: false,
    samtals: 2976, upphaed_an_vsk: 2400, afslattur: 0, created_at: '2026-12-24T10:00:00Z', linur: [{ desc: 'A', qty: 1, unit_price_ex_vat: 2400 }], krafa_sendir_at: null, dk_invoice_id: null, invoiced_at: null }, H.sala);
  const svar = (st, j) => ({ ok: st < 300, status: st, json: async () => j, text: async () => JSON.stringify(j) });
  const net = async (url, opt) => {
    url = String(url); const m = ((opt || {}).method || 'GET').toUpperCase(); H.log.push(m + ' ' + url);
    if (url.startsWith(API)) {
      if (url.includes('/customers')) return svar(200, m === 'GET' ? [] : { id: 'k1' });
      if (m === 'GET') {
        if (H.listi === 'nidri') throw new Error('net niðri');
        if (H.listi === '500') return svar(500, {});
        const q = new URL(url).searchParams, per = +q.get('perpage'), p = +q.get('page');
        return svar(200, { data: H.reikn.filter((x) => x.invoiceDate >= q.get('dateFrom')).slice((p - 1) * per, p * per) });
      }
      const h = H.svar(H.log.filter((l) => /^POST .*\/invoices/.test(l)).length, JSON.parse(opt.body));
      const nyr = () => { const r = { id: 'pd-' + (H.reikn.length + 1), number: 700 + H.reikn.length, reference: JSON.parse(opt.body).reference, status: JSON.parse(opt.body).status, amountIncludingVat: H.sala.samtals, invoiceDate: new Date(H.nu).toISOString().slice(0, 10) }; H.reikn.push(r); return r; };
      if (h === 'ok') return svar(200, nyr());
      if (h === 'til en slitnar') { nyr(); throw new Error('ECONNRESET'); }
      if (h === 'til en 504') { nyr(); return svar(504, { message: 'Gateway Timeout' }); }
      if (h === 'slitnar') throw new Error('ECONNRESET');
      if (h === 'xml hafnad') return svar(400, { message: 'Customer does not accept electronic invoices' });
      return svar(400, { message: 'ógild beiðni' });
    }
    if (url.includes('/rest/v1/app_kv')) return svar(200, [{ value: { access_token: 'gervi', exp_ts: Date.now() + 1e8 } }]);
    if (url.includes('/rest/v1/solur') && m === 'PATCH') {
      const b = JSON.parse(opt.body);
      if (url.includes('or=(krafa_sendir_at')) {   // frátektin: sama skilyrði og í grunninum
        const s = H.sala; if (s.dk_invoice_id || s.invoiced_at || (s.krafa_sendir_at && Date.parse(s.krafa_sendir_at) > H.nu - 180000)) return svar(200, []);
        s.krafa_sendir_at = new Date(H.nu).toISOString(); return svar(200, [{ id: 1 }]);
      }
      Object.assign(H.sala, b); return svar(200, [{ id: 1 }]);
    }
    if (url.includes('/rest/v1/solur?id=eq.')) return svar(200, [Object.assign({}, H.sala)]);
    if (/\/rest\/v1\/(customers_base|fyrirtaeki)/.test(url)) return svar(200, [{ id: 9, nafn: 'Gervifélag ehf', kennitala: '691299-0079', netfang: 'a@example.is' }]);
    return svar(200, []);
  };
  H.senda = async (body) => {
    const upp = globalThis.fetch; globalThis.fetch = net;
    try { const r = await F.handler({ httpMethod: 'POST', headers: { cookie: 'hub_user=prufa' }, body: JSON.stringify(Object.assign({ sale_id: 1 }, body)) }); return { s: r.statusCode, j: JSON.parse(r.body) }; } finally { globalThis.fetch = upp; }
  };
  H.bida = (min) => { H.nu += min * 60000; };
  H.lifandi = () => H.reikn.filter((r) => r.status === 'SENT' && r.reference === H.sala.num).length;
  return H;
}

test('venjuleg sending: einn reikningur, salan merkt, engin uppfletting í Payday', async () => {
  const H = heimur(); const r = await H.senda();
  assert.equal(r.s, 200, JSON.stringify(r.j).slice(0, 300)); assert.equal(H.lifandi(), 1); assert.equal(H.sala.dk_invoice_id, 'pd-1'); assert.equal(r.j.var_i_payday, false);
  assert.equal(H.log.filter((l) => /^GET .*payday\.gervi.*\/invoices/.test(l)).length, 0);
});

for (const h of ['til en slitnar', 'til en 504']) {
  test('reikningurinn varð til en ' + h.slice(7) + ': fundinn strax, salan merkt, næsti smellur stofnar ekkert', async () => {
    const H = heimur({ svar: () => h }); const r = await H.senda();
    assert.equal(r.s, 200, JSON.stringify(r.j)); assert.equal(r.j.var_i_payday, true); assert.equal(H.sala.dk_invoice_id, 'pd-1');
    H.bida(5); H.svar = () => 'ok'; assert.equal((await H.senda()).s, 409); assert.equal(H.lifandi(), 1);
  });
  for (const listi of ['nidri', '500']) test(h + ' og listinn ' + listi + ': óvíst, frátektin stendur, fundinn þegar Payday svarar', async () => {
    const H = heimur({ svar: () => h, listi }); const r = await H.senda();
    assert.equal(r.s, 502); assert.equal(r.j.gate, 'ovist'); assert.match(r.j.error, /Reyndu aftur eftir 3 mínútur/); assert.ok(H.sala.krafa_sendir_at, 'frátektin er ekki losuð');
    H.svar = () => 'ok';
    assert.equal((await H.senda()).s, 409, 'strax aftur: enn frátekin');
    H.bida(4); assert.notEqual((await H.senda()).s, 200, 'Payday enn niðri: ekkert sent'); assert.equal(H.lifandi(), 1);
    H.bida(4); H.listi = 'i lagi'; const s = await H.senda();
    assert.equal(s.s, 200, JSON.stringify(s.j).slice(0, 300)); assert.equal(s.j.var_i_payday, true); assert.equal(H.sala.dk_invoice_id, 'pd-1'); assert.equal(H.lifandi(), 1);
  });
}

test('slitnaði og reikningurinn varð EKKI til: eftir 3 mínútur fer krafan einu sinni', async () => {
  const H = heimur({ svar: () => 'slitnar' }); assert.equal((await H.senda()).j.gate, 'ovist'); assert.equal(H.lifandi(), 0);
  H.bida(4); H.svar = () => 'ok'; const r = await H.senda(); assert.equal(r.s, 200); assert.equal(r.j.var_i_payday, false); assert.equal(H.lifandi(), 1);
});

test('fallið dó í miðju kafi rétt fyrir miðnætti: gömul frátekt → gáð fyrst', async () => {
  const H = heimur({ nu: Date.parse('2026-12-25T00:10:00Z'), sala: { krafa_sendir_at: '2026-12-24T23:59:00Z' }, reikn: [{ id: 'pd-x', number: 650, reference: 'R-009001', status: 'SENT', invoiceDate: '2026-12-24' }] });
  const r = await H.senda(); assert.equal(r.s, 200); assert.equal(H.sala.dk_invoice_id, 'pd-x'); assert.equal(H.reikn.length, 1);
});

test('ógiltur reikningur og annað R-númer teljast ekki; reikningur á annarri síðu finnst', async () => {
  const gamall = { krafa_sendir_at: new Date(Date.now() - 600000).toISOString() }, dag = new Date().toISOString().slice(0, 10);
  const H = heimur({ sala: gamall, reikn: [{ id: 'a', reference: 'R-009001', status: 'CANCELLED', invoiceDate: dag }, { id: 'b', reference: 'R-009002', status: 'SENT', invoiceDate: dag }] });
  assert.equal((await H.senda()).j.var_i_payday, false); assert.equal(H.lifandi(), 1);
  const M = heimur({ sala: gamall, reikn: Array.from({ length: 130 }, (_, i) => ({ id: 'm' + i, reference: i === 125 ? 'R-009001' : 'R-1' + i, status: 'PAID', invoiceDate: dag })) });
  assert.equal((await M.senda()).j.var_i_payday, true); assert.equal(M.sala.dk_invoice_id, 'm125'); assert.equal(M.reikn.length, 130);
});

test('Payday niðri dögum saman: uppflettingin nær aftur til sölunnar þótt hver tilraun endurnýi frátektina', async () => {
  const H = heimur({ nu: Date.parse('2026-12-24T12:00:00Z'), svar: () => 'til en slitnar', listi: 'nidri' }); assert.equal((await H.senda()).j.gate, 'ovist');
  H.svar = () => 'ok'; H.bida(3 * 1440); assert.notEqual((await H.senda()).s, 200);
  H.bida(3 * 1440); assert.notEqual((await H.senda()).s, 200);
  H.listi = 'i lagi'; H.bida(3 * 1440); const r = await H.senda();
  assert.equal(r.s, 200, JSON.stringify(r.j).slice(0, 300)); assert.equal(r.j.var_i_payday, true); assert.equal(H.reikn.length, 1);
});

test('óviss DRÖG og svo „Senda": sagt að aðeins drög séu til, ekki að krafan sé farin; drög aftur sem drög eru í lagi', async () => {
  const H = heimur({ svar: () => 'til en slitnar', listi: 'nidri' }); assert.equal((await H.senda({ mode: 'draft' })).j.gate, 'ovist');
  H.listi = 'i lagi'; H.svar = () => 'ok'; H.bida(4); const r = await H.senda();
  assert.equal(r.s, 409); assert.equal(r.j.gate, 'drog_i_payday'); assert.match(r.j.error, /Ekkert fór til viðskiptavinarins/); assert.equal(H.reikn.length, 1);
  const D = heimur({ svar: () => 'til en slitnar', listi: 'nidri' }); await D.senda({ mode: 'draft' }); D.listi = 'i lagi'; D.bida(4);
  assert.equal((await D.senda({ mode: 'draft' })).s, 200); assert.equal(D.reikn.length, 1);
});

test('sölunni breytt á milli tilrauna: fyrri krafan stendur og munurinn er sagður, ekkert nýtt sent', async () => {
  const H = heimur({ svar: () => 'til en slitnar', listi: 'nidri' }); await H.senda();
  Object.assign(H.sala, { samtals: 5952, upphaed_an_vsk: 4800, linur: [{ desc: 'A', qty: 2, unit_price_ex_vat: 2400 }] }); H.listi = 'i lagi'; H.svar = () => 'ok'; H.bida(4);
  const r = await H.senda(); assert.equal(r.s, 409); assert.equal(r.j.gate, 'onnur_upphaed'); assert.match(r.j.error, /2976 kr, salan er nú 5952 kr/); assert.equal(H.reikn.length, 1);
});

test('skýr höfnun (400): ekkert varð til, frátektin losnar strax eins og áður', async () => {
  const H = heimur({ svar: () => '400' }); const r = await H.senda();
  assert.equal(r.s, 502); assert.equal(r.j.gate, undefined); assert.equal(H.sala.krafa_sendir_at, null);
  H.svar = () => 'ok'; assert.equal((await H.senda()).s, 200); assert.equal(H.lifandi(), 1);
});

test('XML hafnað og endurtilraunin slitnar eftir að reikningurinn varð til: einn reikningur', async () => {
  const H = heimur({ svar: (n) => (n === 1 ? 'xml hafnad' : 'til en slitnar') }); const r = await H.senda();
  assert.equal(r.s, 200, JSON.stringify(r.j).slice(0, 300)); assert.equal(H.lifandi(), 1); assert.equal(H.sala.dk_invoice_id, 'pd-1');
});
