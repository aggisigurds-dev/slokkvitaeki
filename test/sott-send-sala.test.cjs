// Próf: afhending (121 Sótt ✓) á sölu sem er KOMIN Í PAYDAY (17.11.2026, Verkefnalisti 60d00882 · Óðinn #33).
// Keyrsla: node --test test/sott-send-sala.test.cjs
//
// AF HVERJU: leið A í finalizePickup skrifaði nýjar línur og upphæðir yfir sölu sem var þegar farin í Payday
// (krafa_sent_at / dk_invoice_id / invoiced_at). Payday-reikningurinn stóð óbreyttur — viðbótin rukkaðist aldrei
// (fjórar sölur, mælt 13.09). Það sem má aldrei bila:
//   1. send sala: línur, samtals, upphaed_an_vsk, vsk_upphaed, afslattur, paid_at og greitt_med eru ALDREI skrifuð —
//      aðeins athugasemd bætist við (reikningur er aldrei leiðréttur né kreditfærður sjálfkrafa);
//   2. viðbót fer á NÝJA sölu án num (set_reikningur_num gefur nýtt R-númer) með aðeins viðbótarlínunum;
//   3. ósend sala (drög / final án kröfu) fer leið A eins og áður.
// Gögnin hér eru tilbúin (engin raunveruleg nöfn, kennitölur eða upphæðir — repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '121-pickup-checkout.js'), 'utf8');
// Heimildin um „komin í Payday" er 142 (SaleEditor.erIPayday) — prófið notar RAUNVERULEGA fallið þaðan.
const S142 = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '142-sale-editor.js'), 'utf8');
const ER_I_PAYDAY = (() => { const m = /function erIPayday\(sale\) \{[^\n]*\}/.exec(S142); assert.ok(m, '142 skilgreinir erIPayday'); const c = {}; vm.runInNewContext(m[0] + '; this.f = erIPayday;', c); return c.f; })();

// Hermdur Supabase: hver keðja (from → update/insert → eq/in/select/single) er skráð og leysist með { error: null }.
// `fersk` = röðin sem lestur á solur skilar (staðan í grunninum rétt fyrir skrif); `lesvilla` = lesturinn brestur.
// `keppandi` = önnur vél skrifar á milli lesturs og skrifa: skilyrta uppfærslan hittir enga röð og næsti lestur sér hana.
function hermdurSB({ fersk = null, lesvilla = null, keppandi = null } = {}) {
  const kollud = [];
  let rod = fersk, eftir = keppandi;
  const SB = {
    from(tafla) {
      const k = { tafla, adgerd: null, gogn: null, sia: [] };
      kollud.push(k);
      const kedja = {
        update(g) { k.adgerd = 'update'; k.gogn = g; return kedja; },
        insert(g) { k.adgerd = 'insert'; k.gogn = g; return kedja; },
        select() { if (!k.adgerd) k.adgerd = 'select'; return kedja; },
        eq(a, b) { k.sia.push([a, b]); return kedja; },
        is(a, b) { k.sia.push([a, b]); return kedja; },
        in(a, b) { k.sia.push([a, b]); return kedja; },
        like(a, b) { k.sia.push([a, b]); return kedja; },
        limit() { return kedja; },
        single() { return kedja; },
        maybeSingle() { return kedja; },
        then(res, rej) {
          const les = k.adgerd === 'select' && tafla === 'solur';
          let data = k.adgerd === 'insert' ? { id: 999, ...k.gogn, num: 'R-009999' } : (les ? rod : null);
          if (k.adgerd === 'update' && tafla === 'solur') {
            if (eftir) { rod = eftir; eftir = null; data = []; }
            else data = [{ id: 41 }];
          }
          return Promise.resolve({ error: les ? lesvilla : null, data }).then(res, rej);
        },
      };
      return kedja;
    },
  };
  return { SB, kollud };
}

function hlada(SB, an142, pdf) {
  const win = { DB: { sb: SB, cache: { jobs: [] } } };
  if (pdf) win.ReikningurSolu = { eftirBreytingu: (id) => pdf.push(id) };
  if (!an142) win.SaleEditor = { erIPayday: ER_I_PAYDAY };
  win.window = win;
  vm.runInNewContext(SRC, {
    window: win, DB: win.DB, document: { querySelector() { return null; }, getElementById() { return null; }, addEventListener() {} },
    console: { log() {}, warn() {}, error() {} }, setTimeout() {}, clearTimeout() {}, alert() {},
    ReikningurSolu: win.ReikningurSolu,
  }, { filename: '121-pickup-checkout.js' });
  return win.PickupCheckout._sendSala;
}

const SEND = { id: 41, num: 'R-000041', status: 'final', krafa_sent_at: '2026-11-01T10:00:00Z', customer_nafn: 'Prófun ehf', customer_id: 7,
  linur: [{ desc: 'Yfirferð', qty: 2, unit_price_ex_vat: 1000, vsk_pct: 24 }], samtals: 2480, upphaed_an_vsk: 2000, vsk_upphaed: 480, afslattur: 0, athugasemdir: 'upphafleg', updated_at: '2026-11-01T10:00:00.000001+00:00' };
const JOB = { num: 'R-000041-V1', customer: 'Prófun ehf' };
const UNITS = [{ checked: true, unit: { id: 1, serial: 'A1' } }, { checked: false, unit: { id: 2, serial: 'A2' } }];
const EXTRA = [{ name: 'Nýtt 6 kg tæki', qty: 1, unit_price_ex_vat: 10000, vsk_pct: 24 }];
const BANNAD = ['linur', 'samtals', 'upphaed_an_vsk', 'vsk_upphaed', 'afslattur', 'paid_at', 'greitt_med', 'status', 'customer_id', 'customer_nafn'];

test('erSendSala: krafa_sent_at, dk_invoice_id eða invoiced_at læsir — drög og final án kröfu ekki', () => {
  const { SB } = hermdurSB(); const S = hlada(SB);
  assert.equal(S.erSendSala({ id: 1, krafa_sent_at: 'x' }), true);
  assert.equal(S.erSendSala({ id: 1, dk_invoice_id: 5 }), true);
  assert.equal(S.erSendSala({ id: 1, invoiced_at: 'x' }), true);
  assert.equal(S.erSendSala({ id: 1, status: 'final' }), false);
  assert.equal(S.erSendSala({ id: 1, status: 'drog' }), false);
  assert.equal(S.erSendSala(null), false);
  assert.match(S142, /isDraft, isLocked, erIPayday,/, '142 flytur erIPayday út á window.SaleEditor');
  assert.doesNotMatch(SRC, /krafa_sent_at|dk_invoice_id/, '121 endurreiknar ekki merkin — les 142 (audit-ein-heimild-krofur)');
});

test('finalizePickup án 142 (óvíst hvort salan er send): stöðvar með skýringu og skrifar ekkert á sölur', async () => {
  const { SB, kollud } = hermdurSB(); const S = hlada(SB, true);
  assert.equal(S.erSendSala(SEND), null);
  await assert.rejects(() => S.finalizePickup(JOB, SEND, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false), /Söluritillinn er ekki hlaðinn/);
  assert.equal(kollud.filter((k) => k.tafla === 'solur').length, 0);
});

test('vidbotarSala: aðeins viðbótarlínur, afsláttur afhendingar á viðbótina eina, vsk tekur afrúnun', () => {
  const { SB } = hermdurSB(); const S = hlada(SB);
  const v = S.vidbotarSala(EXTRA, 10, 0);
  assert.equal(v.linur.length, 1);
  assert.equal(v.afslattur, 1240);
  assert.equal(v.samtals, 11160);
  assert.equal(v.upphaed_an_vsk + v.vsk_upphaed, v.samtals);
  assert.equal(S.vidbotarSala(EXTRA, 0, 999999).samtals, 0, 'föst kr klemmd við viðbótina');
});

test('finalizePickup á SENDA sölu: línum/upphæðum hennar aldrei breytt; viðbót á nýja sölu án num; tæki merkt', async () => {
  const { SB, kollud } = hermdurSB({ fersk: SEND }); const S = hlada(SB);
  await S.finalizePickup(JOB, SEND, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false);
  const solur = kollud.filter((k) => k.tafla === 'solur');
  const upd = solur.filter((k) => k.adgerd === 'update');
  assert.equal(upd.length, 1, 'ein uppfærsla á sendu söluna');
  assert.deepEqual(Object.keys(upd[0].gogn), ['athugasemdir'], 'aðeins athugasemd — ekkert annað');
  assert.deepEqual(upd[0].sia, [['id', 41], ['updated_at', SEND.updated_at]], 'skrifar aðeins á þá útgáfu sem var lesin');
  for (const k of BANNAD) assert.ok(!(k in upd[0].gogn), k + ' má ekki skrifast á senda sölu');
  assert.match(upd[0].gogn.athugasemdir, /^upphafleg/);
  assert.match(upd[0].gogn.athugasemdir, /þegar komin í Payday/);
  assert.match(upd[0].gogn.athugasemdir, /1 tæki fóru ekki út — kredit er ákvörðun Agnars/);
  const ins = solur.filter((k) => k.adgerd === 'insert');
  assert.equal(ins.length, 1, 'viðbótin fer á nýja sölu');
  assert.ok(!('num' in ins[0].gogn), 'ekkert num → nýtt R-númer úr set_reikningur_num (ekki sama R-númer)');
  assert.equal(ins[0].gogn.linur.length, 1); assert.equal(ins[0].gogn.linur[0].desc, 'Nýtt 6 kg tæki');
  assert.equal(ins[0].gogn.samtals, 12400);
  assert.equal(ins[0].gogn.customer_id, 7);
  assert.equal(ins[0].gogn.greitt_med, 'kort'); assert.ok(ins[0].gogn.paid_at, 'kort → greitt núna');
  assert.match(ins[0].gogn.athugasemdir, /Viðbót við afhendingu á R-000041/);
  const vl = kollud.filter((k) => k.tafla === 'verklidur');
  assert.deepEqual(vl.map((k) => k.gogn.status), ['done', 'broken'], 'tækin merkt eins og áður');
});

test('finalizePickup á SENDA sölu án viðbótar: engin ný sala; reikningur → viðbót ógreidd', async () => {
  const a = hermdurSB({ fersk: SEND }); const S = hlada(a.SB);
  await S.finalizePickup(JOB, { ...SEND, dk_invoice_id: 12, krafa_sent_at: null }, UNITS.map((u) => ({ ...u, checked: true })), [], 'reikningur', null, null, 0, 0, '', false);
  assert.equal(a.kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'insert').length, 0);
  const b = hermdurSB({ fersk: SEND }); const S2 = hlada(b.SB);
  await S2.finalizePickup(JOB, SEND, UNITS, EXTRA, 'reikningur', null, null, 0, 0, '', false);
  const ins = b.kollud.find((k) => k.tafla === 'solur' && k.adgerd === 'insert');
  assert.equal(ins.gogn.paid_at, null); assert.equal(ins.gogn.greitt_med, 'reikningur');
});

test('finalizePickup á ÓSENDRI sölu: leið A óbreytt (línur, samtals og status skrifuð á sömu sölu, engin ný sala)', async () => {
  const { SB, kollud } = hermdurSB(); const S = hlada(SB);
  const drog = { ...SEND, krafa_sent_at: null, status: 'drog' };
  await S.finalizePickup(JOB, drog, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false);
  const upd = kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'update');
  assert.equal(upd.length, 1);
  assert.equal(upd[0].gogn.status, 'final');
  assert.equal(upd[0].gogn.linur.length, 2, 'ein upprunalína (1 af 2 tækjum) + viðbót');
  assert.equal(kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'insert').length, 0);
});

test('afhendingarglugginn varar við sendri sölu og sýnir aðeins viðbótina til rukkunar', () => {
  const i = SRC.indexOf('function renderTotals()');
  assert.match(SRC.slice(i, i + 1200), /if \(erSendSala\(sale\) === true\) \{\s*totals\.innerHTML = sendSamantekt\(sale, greidaNu\(\)/);
  const { SB } = hermdurSB(); const S = hlada(SB);
  const h = S.sendSamantekt({ num: 'R-000041', samtals: 10319 }, 998, false, true);
  assert.match(h, /R-000041 er þegar komin í kröfu/);
  assert.match(h, /GREIÐIST NÚNA:<\/div><div[^>]*>998 kr</);
  assert.match(h, /rukkaðu aðeins 998 kr núna/);
  assert.ok(!/11\.317|SAMTALS/.test(h), 'engin heild með eldri sölunni');
  assert.match(S.sendSamantekt({ num: 'R-000041', samtals: 10319 }, 0, true, false), /Ekkert á að rukka hér/);
});

test('þjónustuskipti gerð áður en krafan uppgötvast: röðin hættir að segja „verðið fylgir valinu" og teiknað er upp á nýtt', () => {
  const { SB } = hermdurSB(); const S = hlada(SB);
  const rod = (id, nafn) => ({ unit: { id }, nafn, ath: nafn == null ? undefined : 'verðið fylgir valinu' });
  const rodir = [rod('lina', 'Hleðsla 6 kg'), rod('vidbot', 'Hleðsla 6 kg'), rod('obreytt', null)];
  S.athEftirKrofu(rodir, [{ _thj: true, _unitId: 'vidbot' }]);
  assert.match(rodir[0].ath, /reikningurinn breytist ekki/);
  assert.equal(rodir[1].ath, 'verðið fylgir valinu', 'viðbótarlínan fer á nýju söluna');
  assert.equal(rodir[2].ath, undefined);
  const grein = SRC.slice(SRC.indexOf('if (e && e.sendIKrofu) {'), SRC.indexOf("alert('⚠ ' + (sale.num"));
  assert.match(grein, /Object\.assign\(sale, e\.sendIKrofu\);[\s\S]*saleLinur = Array\.isArray\(sale\.linur\)[\s\S]*athEftirKrofu\(unitState, pickupExtras\);\s*endurteikna\(\);/);
});

test('„Setja í reikning": viðbótin er ekki sögð greidd', () => {
  const { SB } = hermdurSB(); const S = hlada(SB);
  const h = S.sendSamantekt({ num: 'R-000041', samtals: 10319 }, 998, false, true, true);
  assert.match(h, /Á REIKNING:<\/div><div[^>]*>998 kr</);
  assert.ok(!/GREIÐIST NÚNA|rukkaðu aðeins/.test(h));
  assert.equal(S.greittTexti({ samtals: 998, greitt_med: 'reikningur' }), 'Á reikning: 998 kr');
  assert.equal(S.greittTexti({ samtals: 998, greitt_med: 'kort' }), 'Greitt núna: 998 kr');
  assert.equal(S.greittTexti(null), 'Greitt núna: 0 kr');
});

// 16.12.2026: krafan getur farið í Payday meðan afhendingarglugginn stendur opinn — þá er salan í minni úrelt.
const OSEND_I_MINNI = { ...SEND, krafa_sent_at: null };

test('salan var send meðan glugginn stóð opinn: ekkert skrifað fyrr en starfsmaður hefur séð upphæðina — svo fersk röð', async () => {
  const { SB, kollud } = hermdurSB({ fersk: { ...SEND, athugasemdir: 'ferskur texti' } }); const S = hlada(SB);
  const sala = { ...OSEND_I_MINNI };
  let villa = null;
  await S.finalizePickup(JOB, sala, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false).catch((e) => { villa = e; });
  assert.ok(villa && villa.sendIKrofu, 'stöðvar með ferskri röð');
  assert.match(villa.message, /fór í kröfu meðan glugginn var opinn/);
  assert.equal(kollud.filter((k) => k.adgerd === 'update' || k.adgerd === 'insert').length, 0, 'ekkert skrifað');
  // glugginn uppfærir söluna sína (Object.assign) og starfsmaðurinn ýtir aftur
  Object.assign(sala, villa.sendIKrofu);
  const ut = await S.finalizePickup(JOB, sala, UNITS, EXTRA, 'reikningur', null, null, 0, 0, '', false);
  assert.equal(ut.sendSala, true);
  assert.equal(ut.vidbot.samtals, 12400);
  const upd = kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'update');
  assert.deepEqual(Object.keys(upd[0].gogn), ['athugasemdir']);
  assert.match(upd[0].gogn.athugasemdir, /^ferskur texti/, 'eldri athugasemd úr minni yfirskrifar ekki');
  assert.equal(kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'insert').length, 1);
});

test('krafan er í sendingu (frátekin) eða lesturinn brestur: stöðvar og skrifar ekkert', async () => {
  for (const [opt, re] of [[{ fersk: { ...OSEND_I_MINNI, krafa_sendir_at: new Date().toISOString() } }, /er í sendingu/], [{ lesvilla: { message: 'x' } }, /Náði ekki að athuga/]]) {
    const { SB, kollud } = hermdurSB(opt); const S = hlada(SB);
    await assert.rejects(() => S.finalizePickup(JOB, OSEND_I_MINNI, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false), re);
    assert.equal(kollud.filter((k) => k.adgerd === 'update' || k.adgerd === 'insert').length, 0);
  }
});

test('reiknings-PDF endurgerist þegar afhending breytir ósendri sölu — ekki þegar salan er send', async () => {
  const a = []; const S = hlada(hermdurSB().SB, false, a);
  await S.finalizePickup(JOB, { ...SEND, krafa_sent_at: null, status: 'final' }, UNITS, EXTRA, 'reikningur', null, null, 0, 0, '', false);
  assert.deepEqual(a, [41]);
  const b = []; const S2 = hlada(hermdurSB({ fersk: SEND }).SB, false, b);
  await S2.finalizePickup(JOB, SEND, UNITS, EXTRA, 'reikningur', null, null, 0, 0, '', false);
  assert.deepEqual(b, []);
});

// 16.12.2026: salan var þegar send þegar glugginn opnaði, en önnur vél bætti við athugasemd á meðan hann stóð opinn.
// Áður skrifaði afhendingin gamla textann úr minni yfir þann nýja.
test('send sala: athugasemd sem bættist við eftir að glugginn opnaði er ekki skrifuð yfir', async () => {
  const nyrri = { ...SEND, athugasemdir: 'upphafleg\nnótan sem bættist við á meðan', updated_at: '2026-11-02T09:00:00+00:00' };
  const { SB, kollud } = hermdurSB({ fersk: nyrri }); const S = hlada(SB);
  await S.finalizePickup(JOB, SEND, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false);
  const upd = kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'update');
  assert.equal(upd.length, 1);
  assert.match(upd[0].gogn.athugasemdir, /^upphafleg\nnótan sem bættist við á meðan\n/);
  assert.match(upd[0].gogn.athugasemdir, /þegar komin í Payday/);
  assert.deepEqual(upd[0].sia, [['id', 41], ['updated_at', nyrri.updated_at]]);
});

test('send sala: breytist röðin milli lesturs og skrifa er lesið aftur; viðbótin verður aðeins ein', async () => {
  const keppandi = { ...SEND, athugasemdir: 'upphafleg\nskrifað á milli', updated_at: '2026-11-03T09:00:00+00:00' };
  const { SB, kollud } = hermdurSB({ fersk: SEND, keppandi }); const S = hlada(SB);
  await S.finalizePickup(JOB, SEND, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false);
  const upd = kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'update');
  assert.equal(upd.length, 2, 'fyrri tilraun hitti enga röð');
  assert.match(upd[1].gogn.athugasemdir, /^upphafleg\nskrifað á milli\n/);
  assert.equal(upd[1].gogn.athugasemdir.split('[Sótt ').length, 2, 'afhendingarlínan einu sinni');
  assert.equal(kollud.filter((k) => k.tafla === 'solur' && k.adgerd === 'insert').length, 1);
});

test('send sala: náist ekki að lesa athugasemdina er ekkert skrifað og engin viðbót stofnuð', async () => {
  const { SB, kollud } = hermdurSB({ fersk: null }); const S = hlada(SB);
  await assert.rejects(() => S.finalizePickup(JOB, SEND, UNITS, EXTRA, 'kort', null, null, 0, 0, '', false), /Náði ekki að lesa athugasemd/);
  assert.equal(kollud.filter((k) => k.adgerd === 'update' || k.adgerd === 'insert').length, 0);
});
