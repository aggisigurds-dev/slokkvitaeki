// Próf á _tekjulidir-stolpi.cjs (13.12.2026, Agnar: "tól sem getur lesið fyrri hluta ársins 2026 frá stólpa
// reikningunum"; endurskoðað 19.12.2026 — kt10-flokkun, týpugreind „nýtt"-lína, stk-talning). Gögnin eru tilbúin
// (engin raunveruleg nöfn, kennitölur eða upphæðir — repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
process.env.SUPABASE_URL = 'https://dummy.supabase.co'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const ST = require('../netlify/functions/_tekjulidir-stolpi.cjs');
const TL = require('../netlify/functions/_tekjulidir.cjs');
const TF = require('../netlify/functions/tekjulidir.cjs');
const NU = new Date('2026-12-13T10:00:00Z');

test('stolpiVara: greinir týpu af Stólpa-orðalagi — slökkvitæki í "Slökkvitæki" flokk, annað í sinn flokk, óþekkt = null', () => {
  assert.deepStrictEqual(ST.stolpiVara('Slökkvitæki Duft 6 kg.'), { flokkur: 'Slökkvitæki', nafn: 'Duft 6 kg. ABC Slökkvitæki' });
  assert.deepStrictEqual(ST.stolpiVara('Slökkvitæki Léttvatn 6 ltr.'), { flokkur: 'Slökkvitæki', nafn: 'Léttvatn 6 kg. AB Slökkvitæki' });
  assert.deepStrictEqual(ST.stolpiVara('Slökkvitæki Co2 2 kg.'), { flokkur: 'Slökkvitæki', nafn: 'CO₂ 2 kg. Slökkvitæki' });
  assert.deepStrictEqual(ST.stolpiVara('Reykskynjari optískur'), { flokkur: 'Skynjarar og rafhlöður', nafn: 'Reykskynjari optískur' });
  assert.deepStrictEqual(ST.stolpiVara('Reykskynjari MINI optískur 10 ára'), { flokkur: 'Skynjarar og rafhlöður', nafn: 'Reykskynjari MINI' });
  assert.deepStrictEqual(ST.stolpiVara('Eldvarnarteppi 100x100'), { flokkur: 'Eldvarnir', nafn: 'Eldvarnarteppi' });
  assert.deepStrictEqual(ST.stolpiVara('Skilti flöt rauð sjálflýsandi 150x150'), { flokkur: 'Skilti, ljós og miðar', nafn: 'Skilti flöt rauð sjálflýsandi 150x150' });
  assert.strictEqual(ST.stolpiVara('Kolsýrukútur nýr 5 kg.'), null, 'óþekkt týpa fellur í 04, ekki ágiskun');
});

test('stolpiDesc: sama forskeyti og flokkaLinu þekkir fyrir alvöru sölulínur; "nýtt" með þekkta týpu fær hreinan texta (enga gervi-vöru-grímu)', () => {
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'yfirferd', lysing: 'Yfirferð Léttvatn 6-9 ltr.' }), 'Yfirferð · Léttvatn 6-9 ltr.');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'hledsla', lysing: 'Hleðsla Duft 6-12 kg.' }), 'Hleðsla · Duft 6-12 kg.');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Slökkvitæki Léttvatn 6 ltr.' }), 'Slökkvitæki Léttvatn 6 ltr.');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Kolsýrukútur nýr 5 kg.' }), 'Nýtt · Kolsýrukútur nýr 5 kg.', 'óþekkt týpa heldur gamla forskeytinu');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Akstur' }), 'Akstur');
  assert.strictEqual(ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Skýrslugerð og vottun.' }), 'Skýrslugerð og vottun.');
  // flokkaLinu sjálft flokkar þau rétt (sannreynt beint með vöru-hlutnum sem stolpiSynduSolur myndi festa við línuna):
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'yfirferd', lysing: 'Yfirferð Léttvatn' }) }, null, null), '01');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'hledsla', lysing: 'Hleðsla Duft' }) }, null, null), '02');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Slökkvitæki Duft 6 kg.' }) }, null, ST.stolpiVara('Slökkvitæki Duft 6 kg.')), '03', '19.12.2026: slökkvitæki-týpa greind af texta lendir í 03, ekki lengur 04');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Reykskynjari optískur' }) }, null, ST.stolpiVara('Reykskynjari optískur')), '10');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Eldvarnarteppi 100x100' }) }, null, ST.stolpiVara('Eldvarnarteppi 100x100')), '13');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'nytt', lysing: 'Kolsýrukútur nýr 5 kg.' }) }, null, ST.stolpiVara('Kolsýrukútur nýr 5 kg.')), '04', 'óþekkt nýtt tæki lendir áfram í 04');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Akstur' }) }, null, null), '08');
  assert.strictEqual(TL.flokkaLinu({ desc: ST.stolpiDesc({ thjonusta: 'annad', lysing: 'Skýrslugerð og vottun.' }) }, null, null), '06');
});

test('reikningsTegund: staðgreitt kt = bud, brunakerfi-lína = brunakerfi (á undan úttekt), akstur/skýrslugerð/yfirferð/hleðsla = uttekt, annars bud (19.12.2026: ekki lengur null)', () => {
  assert.strictEqual(ST.reikningsTegund('9999999999', [{ lysing: 'Yfirferð Léttvatn' }]), 'bud');
  assert.strictEqual(ST.reikningsTegund('123456789', [{ lysing: 'Ársskoðun brunakerfis' }, { lysing: 'Akstur' }]), 'brunakerfi', 'brunakerfi-lína ræður þótt Akstur sé líka til staðar');
  assert.strictEqual(ST.reikningsTegund('123456789', [{ lysing: 'Yfirferð Léttvatn' }, { lysing: 'Akstur' }]), 'uttekt');
  assert.strictEqual(ST.reikningsTegund('123456789', [{ lysing: 'Yfirferð Léttvatn' }, { lysing: 'Skýrslugerð og vottun.' }]), 'uttekt');
  assert.strictEqual(ST.reikningsTegund('123456789', [{ lysing: 'Yfirferð Léttvatn', thjonusta: 'yfirferd' }]), 'uttekt', '19.12.2026: yfirferð/hleðsla-þjónustulína ein og sér er líka úttekt-merki, án akstur/skýrslugerð');
  assert.strictEqual(ST.reikningsTegund('123456789', [{ lysing: 'Hleðsla Duft 6-12 kg.', thjonusta: 'hledsla' }]), 'uttekt');
  assert.strictEqual(ST.reikningsTegund('123456789', [{ lysing: 'Slökkvitæki Duft 6 kg.', thjonusta: 'nytt' }]), 'bud', '19.12.2026 (Agnar #58): engin akstur/skýrslugerð/yfirferð/hleðsla → búðarsala, ekki ágiskun — mælt: lokar 84 síðustu „Annað"-reikninganna af 560 (öll 560 flokkast núna)');
});

test('stolpiSynduSolur: síðuskiptir lesturinn — áður glataðist allt umfram 1.000 línur (PostgREST-þak), sannreynt beint 19.12.2026', () => {
  return (async () => {
    const ALLT = 1250;   // > 1000: mv_tekjulidir_stolpi_linur ber nú þegar ~1.550 línur í alvörunni
    global.fetch = async (url) => {
      const u = new URL(url);
      const t = u.pathname.split('/').pop(), off = Number(u.searchParams.get('offset') || 0);
      const svar = (d) => ({ ok: true, status: 200, text: async () => JSON.stringify(d), json: async () => d });
      if (t === 'stolpi_reikningar') return svar([]);
      if (t !== 'mv_tekjulidir_stolpi_linur') throw new Error('óvænt slóð ' + url);
      const linur = [];
      for (let i = off; i < Math.min(off + 1000, ALLT); i++) {
        linur.push({ reikn_nr: String(100000 + i), dags: '2026-02-01', lysing: 'Akstur', magn: 1, einingaverd: 1000, upphaed: 1000, vorunumer: '200', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' });
      }
      return svar(linur);
    };
    const solur = await ST.stolpiSynduSolur();
    assert.strictEqual(solur.length, ALLT, 'hver reikningur er stakur hér — öll ' + ALLT + ' eiga að skila sér, ekki bara fyrstu 1.000');
  })();
});

// Svarar bæði mv_tekjulidir_stolpi_linur (línurnar) og stolpi_reikningar (kt10 per reikning, 19.12.2026-viðbót).
// `kt10Byreikn` er valkvætt: { '107900': '9999999999' } — sjálfgefið engin kennitala þekkt (kt10: null).
function stubView(rows, kt10Byreikn) {
  global.fetch = async (url) => {
    const u = new URL(url);
    const t = u.pathname.split('/').pop();
    const svar = (d) => ({ ok: true, status: 200, text: async () => JSON.stringify(d), json: async () => d });
    if (Number(u.searchParams.get('offset') || 0) > 0) return svar([]);
    if (t === 'stolpi_reikningar') return svar(Object.entries(kt10Byreikn || {}).map(([reikn_nr, kt10]) => ({ reikn_nr, kt10 })));
    if (t !== 'mv_tekjulidir_stolpi_linur') throw new Error('óvænt slóð ' + url);
    return svar(rows);
  };
}

test('stolpiSynduSolur: ein lína per reikningur raðast rétt saman, kredit-reikningur neikvæður, brunakerfi-sala merkt, staðgreitt = bud', () => {
  return (async () => {
    stubView([
      { reikn_nr: '107900', dags: '2026-02-10', lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: 2, einingaverd: 3150, upphaed: 6300, vorunumer: '133', thjonusta: 'yfirferd', tegund: 'lettvatn', tegund_solu: 'oflokkad' },
      { reikn_nr: '107900', dags: '2026-02-10', lysing: 'Akstur', magn: 1, einingaverd: 3000, upphaed: 3000, vorunumer: '200', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107900', dags: '2026-02-10', lysing: 'Skýrslugerð og vottun.', magn: 1, einingaverd: 3500, upphaed: 3500, vorunumer: '060', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Ársskoðun brunakerfis', magn: 1, einingaverd: 50000, upphaed: 50000, vorunumer: '315', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107960', dags: '2026-03-02', lysing: 'Duft 6 kg. ABC Slökkvitæki', magn: 1, einingaverd: 9750, upphaed: 9750, vorunumer: '001', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: 'K-107901', dags: '2026-02-11', lysing: 'Yfirferð Léttvatn 6-9 ltr.', magn: -2, einingaverd: 3150, upphaed: -6300, vorunumer: '133', thjonusta: 'yfirferd', tegund: 'lettvatn', tegund_solu: 'oflokkad' },
    ], { '107960': '9999999999' });
    const solur = await ST.stolpiSynduSolur();
    assert.strictEqual(solur.length, 4);
    const r107900 = solur.find((s) => s.id === 'stolpi-107900');
    assert.strictEqual(r107900.status, 'final');
    assert.strictEqual(r107900.upphaed_an_vsk, 12800);          // 6300 + 3000 + 3500 — aldrei áætlað, bein summa
    assert.strictEqual(r107900.vidskiptategund, 'uttekt', '19.12.2026: akstur+skýrslugerð → uttekt (var engin þvinguð flokkun áður)');
    assert.strictEqual(r107900.linur.length, 3);
    const kerfi = solur.find((s) => s.id === 'stolpi-107950');
    assert.strictEqual(kerfi.vidskiptategund, 'brunakerfi', '19.12.2026: mælt á línutexta (brunakerfi-orðið), ekki á defekta tegund_solu-dálkinum lengur');
    const bud = solur.find((s) => s.id === 'stolpi-107960');
    assert.strictEqual(bud.vidskiptategund, 'bud', 'staðgreitt kt (9999999999) ræður þótt línan sé slökkvitæki-sala');
    const kredit = solur.find((s) => s.id === 'stolpi-K-107901');
    assert.strictEqual(kredit.upphaed_an_vsk, -6300);
    assert.strictEqual(kredit.is_credit, true);
    assert.strictEqual(kredit.credit_of, null);                  // engin tilraun til að geta sér til um frumsöluna
  })();
});

test('tekjulidirStolpi(): slökkvitæki-týpa lendir í 03 með stk talið, reykskynjari í 10, óþekkt nýtt í 04', () => {
  return (async () => {
    stubView([
      { reikn_nr: '107960', dags: '2026-03-02', lysing: 'Slökkvitæki Duft 6 kg.', magn: 2, einingaverd: 9750, upphaed: 19500, vorunumer: '001', thjonusta: 'nytt', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107961', dags: '2026-03-03', lysing: 'Reykskynjari optískur', magn: 3, einingaverd: 2150, upphaed: 6450, vorunumer: '150', thjonusta: 'nytt', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107962', dags: '2026-03-04', lysing: 'Kolsýrukútur nýr 5 kg.', magn: 1, einingaverd: 24000, upphaed: 24000, vorunumer: '099', thjonusta: 'nytt', tegund: null, tegund_solu: 'oflokkad' },
    ]);
    const stolpi = ST.tekjulidirStolpi(await ST.stolpiSynduSolur());
    assert.strictEqual(stolpi.flokkar['03']['2026-03'], 19500);
    assert.strictEqual(stolpi.flokkarStk['03'], 2);
    assert.strictEqual(stolpi.flokkar['10']['2026-03'], 6450);
    assert.strictEqual(stolpi.flokkarStk['10'], undefined, '10 er ekki taekjaflokkur — enginn stk-reitur fyrir hann');
    assert.strictEqual(stolpi.flokkar['04']['2026-03'], 24000);
    assert.strictEqual(stolpi.flokkarStk['04'], 1);
  })();
});

test('tekjulidir() + sameinaStolpa(): mars 2026 bætist við þótt hann sé fyrir T.SL_FRA — 05 Brunakerfi fær ALLA söluna, stk úr Stólpa leggst við', () => {
  return (async () => {
    stubView([
      { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Ársskoðun brunakerfis', magn: 1, einingaverd: 50000, upphaed: 50000, vorunumer: '315', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107950', dags: '2026-03-01', lysing: 'Akstur', magn: 1, einingaverd: 3000, upphaed: 3000, vorunumer: '200', thjonusta: 'annad', tegund: null, tegund_solu: 'oflokkad' },
      { reikn_nr: '107960', dags: '2026-03-02', lysing: 'Slökkvitæki Duft 6 kg.', magn: 2, einingaverd: 9750, upphaed: 19500, vorunumer: '001', thjonusta: 'nytt', tegund: null, tegund_solu: 'oflokkad' },
    ]);
    const stolpi = ST.tekjulidirStolpi(await ST.stolpiSynduSolur());
    // engin alvöru sala — eftirlíking af „engin solur í mars": tómt g.solur/skyrslur/verkbeidnir/verklidur
    const r = TL.tekjulidir({ solur: [], voidIds: [], skyrslur: [], verkbeidnir: [], verklidur: [] }, '2026-12-13T00:00:00Z');
    assert.strictEqual(r.manudir.includes('2026-03'), false);    // fyrir samruna: enginn mánuður yfirhöfuð (engar solur)
    ST.sameinaStolpa(r, stolpi);
    assert.strictEqual(r.manudir.includes('2026-03'), true);     // eftir samruna: mars er kominn inn
    assert.strictEqual(r.heild_solur, 72500);
    assert.strictEqual(r.stemmir, true);
    const fl05 = r.flokkar.find((f) => f.id === '05');
    assert.strictEqual(fl05.man['2026-03'], 53000);              // Akstur-línan færist líka í 05, þótt hún myndi annars lenda í 08
    const fl08 = r.flokkar.find((f) => f.id === '08');
    assert.strictEqual(fl08.man['2026-03'] || 0, 0);
    const fl03 = r.flokkar.find((f) => f.id === '03');
    assert.strictEqual(fl03.man['2026-03'], 19500);
    assert.strictEqual(fl03.stk, 2, '19.12.2026: Stólpa-stk leggst nú við 03, var 0 áður');
    const hopurBrunakerfi = r.hopar.find((h) => h.id === 'brunakerfi');
    assert.strictEqual(hopurBrunakerfi.man['2026-03'], 53000);
    const hopurNy = r.hopar.find((h) => h.id === 'ny');
    assert.strictEqual(hopurNy.man['2026-03'], 19500);
  })();
});

// Kóðayfirferð 13.12.2026: engin önnur próf kalla á tekjulidir.cjs sjálft (lesa()/_lesa) með BÁÐA
// lestrana (solur OG mv_tekjulidir_stolpi_linur) stimplaða sem heppnaða samtímis — tekjulidir-fall.test.cjs
// lætur mv_tekjulidir_stolpi_linur ósvarað (lendir alltaf í catch-greininni), og prófin hér fyrir ofan sleppa
// lesa() með öllu. Þessi raðar bæði svörin upp svo stolpi_villa/stolpi_fyrirvari fáist raunverulega prófuð.
test('tekjulidir.cjs _lesa(): báðir lestrar heppnast saman — stolpi_villa null, nýir mánuðir og fyrirvari fylgja', () => {
  return (async () => {
    global.fetch = async (url) => {
      const u = new URL(url);
      const t = u.pathname.split('/').pop(), q = u.searchParams;
      const svar = (d) => ({ ok: true, status: 200, text: async () => JSON.stringify(d), json: async () => d });
      if (Number(q.get('offset') || 0) > 0) return svar([]);
      if (t === 'stolpi_reikningar') return svar([]);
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
  })();
});
