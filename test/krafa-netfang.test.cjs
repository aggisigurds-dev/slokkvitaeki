// Netfang á reikninginn um leið og sett er í reikning (600, 07, 121, payday-push · 30.12.2026). Gervigögn, ekkert net.
// Keyrsla: node --test test/krafa-netfang.test.cjs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const les = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');

function hlada(gogn = {}) {
  const skrif = [];
  const from = t => {
    const sia = []; let upd = null;
    const q = {
      select: () => q, limit: () => q, is: () => q, or: () => { q.varid = true; return q; },
      eq: (k, v) => { sia.push(r => String(r[k]) === String(v)); return q; },
      in: (k, v) => { sia.push(r => v.includes(r[k])); return q; },
      update: b => { upd = b; return q; },
      maybeSingle: async () => ({ data: (gogn[t] || []).find(r => sia.every(f => f(r))) || null }),
      then: (ok, nei) => Promise.resolve().then(() => {
        if (gogn.bilad) throw new Error('net');
        if (upd) { skrif.push({ t, upd, varid: !!q.varid }); return { data: null }; }
        return { data: (gogn[t] || []).filter(r => sia.every(f => f(r))) };
      }).then(ok, nei),
    };
    return q;
  };
  const win = { DB: { sb: { from } }, console: { warn() {} }, setTimeout, Promise }; win.window = win;
  vm.runInNewContext(les('js/patches/600-krafa-netfang.js'), win);
  const hlutur = () => ({ value: '', style: {}, checked: true, textContent: '', _h: {}, addEventListener(t, f) { this._h[t] = f; }, setAttribute() {}, focus() {} });
  const rot = () => { const h = {}; return { h, querySelector: s => h[s] || (h[s] = hlutur()) }; };
  const skrifa = (r, v) => { const i = r.querySelector('._kn-inp'); i.value = v; i._h.input({ target: i }); };
  return { K: win.KrafaNetfang, skrif, rot, skrifa };
}
const F = (o) => Object.assign({ id: 5, kennitala: '111111-1119', netfang: null, customer_base_id: null }, o);

test('skráða netfangið er forfyllt og ekkert sérstakt vistast á söluna', async () => {
  const { K, rot } = hlada({ fyrirtaeki: [F({ netfang: 'a@profun.is, bokhald@profun.is' })] });
  const el = rot(), R = K.tengja(el); await R.saekja({ id: 5, kt: '1111111119' });
  assert.equal(el.h['._kn-inp'].value, 'bokhald@profun.is');
  assert.equal(R.nytt(), null);
  assert.equal(R.fer(), 'bokhald@profun.is');
});
test('grunnskráin gengur framar staðnum, eins og í payday-push', async () => {
  const { K } = hlada({ fyrirtaeki: [F({ netfang: 'stadur@profun.is', customer_base_id: 9 })], customers_base: [{ id: 9, netfang: 'grunnur@profun.is' }] });
  assert.equal((await K.skrad({ id: 5, kt: '1111111119' })).netfang, 'grunnur@profun.is');
});
test('það sem er slegið inn er ekki yfirskrifað af svari sem kemur seinna, og lifir endurteikningu', async () => {
  const { K, rot, skrifa } = hlada({ fyrirtaeki: [F({ netfang: 'a@profun.is' })] });
  const el = rot(), R = K.tengja(el), b = R.saekja({ id: 5 });
  skrifa(el, 'nytt@profun.is'); await b;
  assert.equal(el.h['._kn-inp'].value, 'nytt@profun.is');
  assert.equal(R.nytt(), 'nytt@profun.is');
  const el2 = rot(), R2 = K.tengja(el2, { snert: 'nytt@profun.is', fyrra: R });
  assert.equal(R2.nytt(), 'nytt@profun.is');
  assert.match(el2.h['._kn-ath'].textContent, /Skráð er a@profun\.is/);
});
test('svar sem er á leiðinni lendir í nýjustu teikningunni', async () => {
  const { K, rot } = hlada({ fyrirtaeki: [F({ netfang: 'a@profun.is' })] });
  const R = K.tengja(rot()), b = R.saekja({ id: 5 });
  const el2 = rot(); K.tengja(el2, { fyrra: R }); await b;
  assert.equal(el2.h['._kn-inp'].value, 'a@profun.is');
});
test('kennitölu breytt: netfang fyrri viðskiptavinar fylgir ekki, og netfangið vistast á söluna', async () => {
  const { K, rot } = hlada({ fyrirtaeki: [F({ netfang: 'gamli@profun.is' }), F({ id: 6, kennitala: '222222-2229', netfang: 'nyi@profun.is' })] });
  const el = rot(), R = K.tengja(el, { upphaf: 'gamli@profun.is' }); await R.saekja({ id: 5, base: 9, kt: '2222222229' });
  assert.equal(el.h['._kn-inp'].value, 'nyi@profun.is');
  assert.equal(R.nytt(), 'nyi@profun.is');
});
test('á viðskiptavininn fer netfangið aðeins ef ekkert er skráð og hakið er á', async () => {
  const an = hlada({ fyrirtaeki: [F()] }); let el = an.rot(), R = an.K.tengja(el); await R.saekja({ id: 5 });
  an.skrifa(el, 'nytt@profun.is'); await R.vista();
  assert.equal(JSON.stringify(an.skrif), JSON.stringify([{ t: 'fyrirtaeki', upd: { netfang: 'nytt@profun.is' }, varid: true }]));
  el.h['._kn-hak'].checked = false; el.h['._kn-hak']._h.change(); await R.vista();
  assert.equal(an.skrif.length, 1);
  const med = hlada({ fyrirtaeki: [F({ netfang: 'a@profun.is' })] }); el = med.rot(); R = med.K.tengja(el); await R.saekja({ id: 5 });
  med.skrifa(el, 'nytt@profun.is'); await R.vista();
  assert.equal(med.skrif.length, 0);
});
test('ógilt netfang stöðvar, tómt gerir það ekki', () => {
  const { K, rot, skrifa } = hlada(); const el = rot(), R = K.tengja(el);
  assert.equal(R.villa(), false);
  for (const v of ['bokhald', 'a@b', 'a@b.is, c@d.is']) { skrifa(el, v); assert.equal(R.villa(), true, v); }
  skrifa(el, 'a@b.is'); assert.equal(R.villa(), false);
});
test('payday-push: sérslegið gengur framar skráðu, sendiskjárinn framar báðum, og „aðeins rafrænt" stöðvar ekki sérslegið', () => {
  const S = les('netlify/functions/payday-push.cjs');
  const val = S.slice(S.indexOf('const netfangSolu ='), S.indexOf('// ── Bókunarupplýsingar'));
  const fall = S.slice(S.indexOf('function pickBillingEmail'), S.indexOf('function num('));
  const lina = S.match(/payload\.sendEmail = hasEmail && \(delivery.*;/)[0];
  const keyra = (krafa_netfang, skrad, body = {}, pref = 'both') => vm.runInNewContext(
    `${fall};(()=>{${val} const delivery = body.delivery || pref; const hasEmail = !!payload.customer.email; ${lina} return [payload.customer.email, payload.sendEmail].join(' ');})()`,
    { sale: { krafa_netfang }, payload: { customer: { email: skrad } }, body, pref });
  assert.equal(keyra(null, 'a@p.is'), 'a@p.is true');
  assert.equal(keyra('b@p.is', 'a@p.is'), 'b@p.is true');
  assert.equal(keyra('b@p.is', 'a@p.is', { email_override: 'c@p.is' }), 'c@p.is true');
  assert.equal(keyra(null, 'a@p.is', {}, 'electronic'), 'a@p.is false');
  assert.equal(keyra('b@p.is', 'a@p.is', {}, 'electronic'), 'b@p.is true');
  assert.equal(keyra('b@p.is', 'a@p.is', { delivery: 'electronic' }), 'b@p.is false');
});
// Netfangið sem buildPayload velur, keyrt úr skránni sjálfri.
function thjonn(sale, customer, _site) {
  const S = les('netlify/functions/payday-push.cjs');
  const a = S.indexOf('  const _ktDigits = x =>'), a2 = S.indexOf('  // Greiðslufrestur úr skilmála', a);
  const b = S.indexOf('  const _saleKt ='), b2 = S.indexOf('  const _nrBit', b);
  assert.ok(a > 0 && a2 > a && b > 0 && b2 > b);
  return vm.runInNewContext(`${S.slice(S.indexOf('function pickBillingEmail'), S.indexOf('function num('))};(()=>{const ktRaw = sale.customer_kt || (customer && customer.kennitala) || ''; ${S.slice(a, a2)} ${S.slice(b, b2)} return email;})()`, { sale, customer, _site: _site || null });
}
const A = { id: 9, kennitala: '111111-1119', netfang: 'gamli@profun.is' }, KT_B = '222222-2229';
test('skipt um kennitölu: þjónninn sendir aldrei á grunn fyrri viðskiptavinar', () => {
  assert.equal(thjonn({ customer_kt: KT_B }, A), '');
  assert.equal(thjonn({ customer_kt: KT_B }, A, { kennitala: KT_B, netfang: 'nyi@profun.is' }), 'nyi@profun.is');
  assert.equal(thjonn({ customer_kt: '1111111119' }, A), 'gamli@profun.is');
  assert.equal(thjonn({ customer_kt: null }, A), 'gamli@profun.is');
  assert.equal(thjonn({ customer_kt: '999999-9999' }, A), 'gamli@profun.is');
});
test('skipt um kennitölu: reiturinn sýnir aldrei netfang fyrri viðskiptavinar og það nýja vistast á söluna', async () => {
  for (const nyr of ['nyi@profun.is', null]) for (const id of [6, 5, null]) {
    const { K, rot } = hlada({ fyrirtaeki: [F({ customer_base_id: 9 }), F({ id: 6, kennitala: KT_B, netfang: nyr })], customers_base: [A] });
    const el = rot(), R = K.tengja(el); await R.saekja({ id, base: 9, kt: KT_B });
    assert.equal(el.h['._kn-inp'].value, nyr || '', 'id ' + id);
    assert.equal(R.nytt(), nyr, 'id ' + id);
    assert.equal(R.fer(), nyr || '');
  }
});
test('náist ekki að lesa skráða netfangið er það sagt, ekki að ekkert sé skráð', async () => {
  const { K, rot } = hlada({ bilad: true }); const el = rot(), R = K.tengja(el); await R.saekja({ kt: KT_B });
  assert.equal(R.fer(), false);
  assert.match(el.h['._kn-ath'].textContent, /Náði ekki að lesa/);
});
test('Sókn: sölulínur og viðbót í einum lista, nema salan sé þegar í kröfu', () => {
  const S = les('js/patches/121-pickup-checkout.js');
  assert.match(S, /haus\('Línur á reikningi', true\) \+ vid \+ listi\(\(solRadir \+ vidRadir\)/);
  assert.match(S, /haus\('Viðbót á nýja sölu', true\)/);
  assert.doesNotMatch(S, /Ný tæki \/ aukalega/);
  assert.ok(S.indexOf('id="_pkc-salenote"') < S.indexOf('Tæki frá viðgerð</div>'));
});
