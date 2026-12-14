// Próf á _tekjulidir-stolpi.cjs (13.12.2026, Agnar: "tól sem getur lesið fyrri hluta ársins 2026 frá stólpa
// reikningunum"). Gögnin eru tilbúin (engin raunveruleg nöfn, kennitölur eða upphæðir).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
process.env.SUPABASE_URL = 'https://dummy.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const ST = require('../netlify/functions/_tekjulidir-stolpi.cjs');
const TL = require('../netlify/functions/_tekjulidir.cjs');
const TF = require('../netlify/functions/tekjulidir.cjs');
const NU = new Date('2026-12-13T10:00:00Z');

test('stolpiDesc: sama forskeyti og flokkaLinu þekkir fyrir alvöru sölulínur', () => {
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'yfirferd', lysing: 'Yfirferð Léttvatn 6-9 ltr.' }), 'Yfirferð · Léttvatn 6-9 ltr.');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'hledsla', lysing: 'Hleðsla Duft 6-12 kg.' }), 'Hleðsla · Duft 6-12 kg.');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Slökkvitæki Léttvatn 6 ltr.' }), 'Nýtt · Léttvatn 6 ltr.');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Akstur' }), 'Akstur');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Skýrslugerð og vottun.' }), 'Skýrslugerð og vottun.');
  // flokkaLinu sjálft flokkar þau rétt (sannreynt beint, ekki bara forskeytið):
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'yfirferd', lysing: 'Yfirferð Léttvatn' }) }, null, null), '01');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'hledsla', lysing: 'Hleðsla Duft' }) }, null, null), '02');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Slökkvitæki Duft 6 kg.' }) }, null, null), '04');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Akstur' }) }, null, null), '08');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Skýrslugerð og vottun.' }) }, null, null), '06');
});

function stubView(rows) {
  global.fetch = async (url) => {
    const u = new URL(url);
    const t = u.pathname.split('/').pop();
    const svar = (d) => ({ ok: true, status: 200, text: async () => JSON.stringify(d), json: async () => d });
    if (t !== 'mv_tekjulidir_stolpi_linur') throw new Error('óvænt slóð ' + url);
    return svar(Number(u.searchParams.get('offset') || 0) > 0 ? [] : rows);
  };
}

test('stolpiSynduSolur: ein lína per reikningur raðast rétt saman, kredit-reikningur neikvæður, brunakerfi-sala merkt', async () => {
  stubView([
    { reikn_nr: '107900', dags: '2026-02-10', lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: 2, einingaverd: 3150, upphaed: 6300, vorunumer: '133', thjonusta: 'yfirferd', tegund: 'lettvatn', tegund_solu: 'uttekt' },
    { reikn_nr: '107900', dags: '2026-02-10', lysing: 'Akstur', magn: 1, einingaverd: 3000, upphaed: 3000, vorunumer: '200', thjonusta: 'annad', tegund: null, tegund_solu: 'uttekt' },
    { reikn_nr: '107900', dags: '2026-02-10', lysing: 'Skýrslugerð og vottun.', magn: 1, einingaverd: 3500, upphaed: 3500, vorunumer: '060', thjonusta: 'annad', tegund: null, tegund_solu: 'uttekt' },
    { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Ársskoðun brunakerfis', magn: 1, einingaverd: 50000, upphaed: 50000, vorunumer: '315', thjonusta: 'annad', tegund: null, tegund_solu: 'kerfi' },
    { reikn_nr: 'K-107901', dags: '2026-02-11', lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: -2, einingaverd: 3150, upphaed: -6300, vorunumer: '133', thjonusta: 'yfirferd', tegund: 'lettvatn', tegund_solu: 'uttekt' },
  ]);
  const solur = await ST.stolpiSynduSolur();
  assert.strictEqual(solur.length, 3);
  const r107900 = solur.find((s) => s.id === 'stolpi-107900');
  assert.strictEqual(r107900.status, 'final');
  assert.strictEqual(r107900.upphaed_an_vsk, 12800);          // 6300 + 3000 + 3500 — aldrei áætlað, bein summa
  assert.strictEqual(r107900.vidskiptategund, null);           // úttekt — engin þvinguð flokkun
  assert.strictEqual(r107900.linur.length, 3);
  const kerfi = solur.find((s) => s.id === 'stolpi-107950');
  assert.strictEqual(kerfi.vidskiptategund, 'brunakerfi');     // tegund_solu='kerfi' → öll salan í 05 gegnum flokkaLinu
  const kredit = solur.find((s) => s.id === 'stolpi-K-107901');
  assert.strictEqual(kredit.upphaed_an_vsk, -6300);
  assert.strictEqual(kredit.is_credit, true);
  assert.strictEqual(kredit.credit_of, null);                  // engin tilraun til að geta sér til um frumsöluna
});

test('tekjulidir() + sameinaStolpa(): mars 2026 bætist við þótt hann sé fyrir T.SL_FRA — 05 Brunakerfi fær ALLA söluna', async () => {
  stubView([
    { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Ársskoðun brunakerfis', magn: 1, einingaverd: 50000, upphaed: 50000, vorunumer: '315', thjonusta: 'annad', tegund: null, tegund_solu: 'kerfi' },
    { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Akstur', magn: 1, einingaverd: 3000, upphaed: 3000, vorunumer: '200', thjonusta: 'annad', tegund: null, tegund_solu: 'kerfi' },
  ]);
  const stolpi = ST.tekjulidirStolpi(await ST.stolpiSynduSolur());
  // engin alvöru sala — eftirlíking af „engin solur í mars": tómt g.solur/skyrslur/verkbeidnir/verklidur
  const r = TL.tekjulidir({ solur: [], voidIds: [], skyrslur: [], verkbeidnir: [], verklidur: [] }, '2026-12-13T00:00:00Z');
  assert.strictEqual(r.manudir.includes('2026-03'), false);    // fyrir samruna: enginn mánuður yfirhöfuð (engar solur)
  ST.sameinaStolpa(r, stolpi);
  assert.strictEqual(r.manudir.includes('2026-03'), true);     // eftir samruna: mars er kominn inn
  assert.strictEqual(r.heild_solur, 53000);
  assert.strictEqual(r.stemmir, true);
  const fl05 = r.flokkar.find((f) => f.id === '05');
  assert.strictEqual(fl05.man['2026-03'], 53000);              // Akstur-línan færist líka í 05, þótt hún myndi annars lenda í 08
  const fl08 = r.flokkar.find((f) => f.id === '08');
  assert.strictEqual(fl08.man['2026-03'] || 0, 0);
  const hopurBrunakerfi = r.hopar.find((h) => h.id === 'brunakerfi');
  assert.strictEqual(hopurBrunakerfi.man['2026-03'], 53000);
});

// Kóðayfirferð 13.12.2026: engin önnur próf kalla á tekjulidir.cjs sjálft (lesa()/_lesa) með BÁÐA
// lestrana (solur OG mv_tekjulidir_stolpi_linur) stimplaða sem heppnaða samtímis — tekjulidir-fall.test.cjs
// lætur mv_tekjulidir_stolpi_linur ósvarað (lendir alltaf í catch-greininni), og prófin hér fyrir ofan sleppa
// lesa() með öllu. Þessi raðar bæði svörin upp svo stolpi_villa/stolpi_fyrirvari fáist raunverulega prófuð.
test('tekjulidir.cjs _lesa(): báðir lestrar heppnast saman — stolpi_villa null, nýir mánuðir og fyrirvari fylgja', async () => {
  global.fetch = async (url) => {
    const u = new URL(url);
    const t = u.pathname.split('/').pop(), q = u.searchParams;
    const svar = (d) => ({ ok: true, status: 200, text: async () => JSON.stringify(d), json: async () => d });
    if (Number(q.get('offset') || 0) > 0) return svar([]);
    if (t === 'mv_tekjulidir_stolpi_linur') return svar([
      { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Akstur', magn: 1, einingaverd: 3000, upphaed: 3000, vorunumer: '200', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
    ]);
    if (t === 'solur' && q.get('status') === 'eq.void') return svar([]);
    if (t === 'solur' && (q.get('id') || '').startsWith('in.')) return svar([]);
    if (t === 'solur') return svar([
      { id: 1, num: 'R-000001', status: 'final', vidskiptategund: 'bud', credit_of: null, upphaed_an_vsk: 1000, created_at: '2026-10-10T00:00:00Z', linur: [{ desc: 'Akstur', qty: 1, unit_price_ex_vat: 1000 }] },
    ]);
    if (t === 'customer_documents') return svar([{ id: 1, doc_type: 'uttektarskyrsla', doc_date: '2026-10-03', customer_base_id: 7, fyrirtaeki_id: 70, is_duplicate: false, notes: 'x' }]);
    if (t === 'verkbeidnir') return svar([{ id: 51, num: 'R-009999-V1', status: 'collected', verd: 1240, klart_at: null, eytt_at: null }]);
    if (t === 'verklidur') return svar([{ job_id: 51, service: 'Duft 2 kg. ABC hleðsla', status: 'done', eytt_at: null }]);
    if (t === 'vorur') return svar([{ id: 1, nafn: 'Léttvatn', flokkur: 'Slökkvitæki', virkt: true }]);
    throw new Error('óvænt slóð ' + url);
  };
  const d = await TF._lesa(NU);
  assert.strictEqual(d.stolpi_villa, null);
  assert.ok(d.stolpi_fyrirvari, 'fyrirvari fylgir þegar samruninn heppnast');
  assert.ok(d.manudir.includes('2026-03'), 'mars (fyrir SL_FRA) er kominn inn úr Stólpa');
  assert.strictEqual(d.heild_solur, 4000);                    // 1000 (solur, október) + 3000 (stólpi, mars)
  assert.strictEqual(d.stemmir, true);
});
