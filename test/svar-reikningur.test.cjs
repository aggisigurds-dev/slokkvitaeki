// „Hvaða reikning spyr pósturinn um?" (12.12.2026). Gögnin eru tilbúin — repóið er opinbert.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const R = require('../netlify/functions/_svar-reikningur.cjs');

const POSTUR = 'Húsfélag Prófgata 1 kt. 551183-0000\nÉg sá í heimabanka að það er reikningur frá ykkur að upphæð 21.866.kr\nFyrir hvað er þessi reikningur ?\nS: 555-1234';

test('les kennitölu og upphæð úr póstinum, ekki símanúmer', () => {
  assert.deepStrictEqual(R.ktIPosti(POSTUR), ['5511830000']);
  assert.deepStrictEqual(R.upphaedirIPosti(POSTUR), [21866]);
  assert.deepStrictEqual(R.upphaedirIPosti('greiðsla 22 maí kr.60.134 enn reikning no.R-000178 kr.13.600 … kr.46.534'), [60134, 13600, 46534]);
  assert.deepStrictEqual(R.numerIPosti('reikning no.R-000178 og reikningur nr. 108282, kt. 551183-0000'), ['R-000178', 'R-108282']);
  assert.deepStrictEqual(R.ktIPosti('okkar kt 600508-0400 og sími 897-1551'), []);
});

const rk = (num, kr, dags, aukalega) => Object.assign({ num, kr, dags, pdf: 'https://x/' + num + '.pdf' }, aukalega || {});

test('raðar: nefnt númer, svo sama upphæð, svo innsláttarvilla, svo kröfugjald', () => {
  const r = R.rada([rk('R-000001', 5000, '2026-12-01'), rk('R-000002', 21886, '2026-01-01'), rk('R-000003', 59839, '2026-05-05')], { upphaedir: [21866, 60134] });
  assert.deepStrictEqual(r.map((x) => [x.num, x.passar, x.munur]), [['R-000002', 'naerri', 20], ['R-000003', 'laegri', 295], ['R-000001', '', 0]]);
  assert.strictEqual(R.rada([rk('R-000001', 1, ''), rk('R-000009', 2, '')], { numer: ['R-000009'] })[0].passar, 'numer');
});

test('sjálfval: aðeins þegar ótvírætt og PDF er til', () => {
  const svar = (rs, leit) => ({ spyr: true, leit: Object.assign({ upphaedir: [], numer: [] }, leit), reikningar: R.rada(rs, leit) });
  assert.strictEqual(R.sjalfvalinn(svar([rk('R-000002', 21886, '')], { upphaedir: [21866] })).num, 'R-000002');
  assert.strictEqual(R.sjalfvalinn(svar([rk('R-000002', 21886, ''), rk('R-000004', 21886, '')], { upphaedir: [21886] })), null, 'tveir passa');
  assert.strictEqual(R.sjalfvalinn(svar([rk('R-000002', 21886, '', { pdf: null })], { upphaedir: [21886] })), null, 'ekkert PDF');
  assert.strictEqual(R.sjalfvalinn(svar([rk('R-000178', 13600, '')], { upphaedir: [46534], numer: ['R-000178'] })), null, 'nefnir reikning sem hann á og aðra upphæð');
  assert.strictEqual(R.sjalfvalinn(svar([rk('R-000002', 59839, '')], { upphaedir: [60134] })), null, 'kröfugjalds-ágiskun velur aldrei sjálf');
});

test('svartextinn segir hvað reikningurinn er fyrir', () => {
  const lysing = R.lysing([{ qty: 3, desc: 'Yfirferð · Léttvatnstæki 6L. yfirferð' }, { qty: 1, desc: 'Skýrslugerð' }, { qty: 1, desc: 'Akstur · −20% afsl.' }]);
  assert.strictEqual(lysing, 'yfirferð 3 × léttvatnstæki 6L, skýrslugerð og akstur');
  const t = R.drogTexti({ num: 'R-000002', kr: 21886, dags: '2026-12-11', lysing });
  assert.ok(t.startsWith('Góðan daginn,\n\nReikningurinn er vegna: '));
  assert.ok(t.includes('Reikningurinn R-000002 (21.886 kr) fylgir hér með.'));
  assert.ok(!R.afneitar(t));
  assert.ok(R.drogTexti({ num: 'R-000003', kr: 100, dags: '2026-05-05' }).includes('Meðfylgjandi er reikningur R-000003 frá 05.05.2026, 100 kr.'));
});

test('ársþjónusta: svarið segir það berum orðum og línurnar stemma við samtöluna', () => {
  const linur = [{ qty: 3, desc: 'Yfirferð · Léttvatnstæki 6L. yfirferð', vsk_pct: 24, unit_price_ex_vat: 3150 }, { qty: 1, desc: 'Skýrslugerð', vsk_pct: 24, unit_price_ex_vat: 4600 }, { qty: 1, desc: 'Akstur', vsk_pct: 24, unit_price_ex_vat: 3600 }];
  const a = R.arsthjonusta(linur);
  assert.deepStrictEqual(a, ['yfirferð, 3 × léttvatnstæki 6L', 'skýrslugerð', 'akstur']);
  const t = R.drogTexti({ num: 'R-000004', kr: 21886, arsthjonusta: a });
  assert.ok(t.includes('fyrir árlega þjónustu slökkvitækjanna hjá ykkur:\n• yfirferð, 3 × léttvatnstæki 6L\n• skýrslugerð\n• akstur\n\n'));
  assert.ok(t.includes('Reikningurinn R-000004 (21.886 kr) fylgir hér með.'));
  assert.ok(!R.afneitar(t));
  assert.deepStrictEqual(R.skjalLinur(linur, 21886).map((x) => x.kr), [11718, 5704, 4464]);
  assert.deepStrictEqual(R.skjalLinur(linur, 15000).map((x) => x.kr), [null, null, null], 'afsláttur: engar línuupphæðir frekar en rangar');
  assert.deepStrictEqual(R.arsthjonusta([{ qty: 1, desc: 'Yfirferð · Duft 6 kg. ABC' }]), [], 'búðarsala án aksturs eða skýrslu er ekki ársþjónusta');
});

test('drög sem neita reikningnum eða biðja um sönnun eru stöðvuð', () => {
  for (const s of [
    'Við finnum hins vegar ekki reikning sem hljóðar nákvæmlega upp á 46.534 kr. í bókhaldinu okkar.',
    'svo það gæti verið um að ræða reikning frá öðrum aðila eða misræmi í uppgjöri.',
    'Gætir þú sent okkur afrit af greiðsluseðlinum?',
    'Því miður finnst reikningurinn ekki.',
    'Við könnumst ekki við þetta.',
  ]) assert.ok(R.afneitar(s), s);
  for (const s of [
    'Við fengum hagstæðara tilboð frá öðrum aðila og sækjum ekki tækið.',
    'Meðfylgjandi er reikningurinn. Láttu okkur vita ef eitthvað stemmir ekki.',
    'Við sendum þér reikninginn.',
  ]) assert.ok(!R.afneitar(s), s);
});

test('leitin sameinar sölukerfið og eldri skjöl og sleppir kreditfærðu', async () => {
  const svor = {
    fyrirtaeki: [{ id: 1, nafn: 'Próf', kennitala: '551183-0000', customer_base_id: 7 }],
    charlize_contacts: [],
    solur: [
      { id: 10, num: 'R-000010', samtals: 21886, created_at: '2026-12-11T10:00:00Z', status: 'final', is_credit: false, linur: [] },
      { id: 11, num: 'R-000011', samtals: 9000, created_at: '2026-11-01T10:00:00Z', status: 'final', is_credit: false, linur: [] },
    ],
    kredit: [{ num: 'R-000012', kredit_a: 'R-000011', is_credit: true, status: 'final', samtals: -9000 }],
    customer_documents: [
      { id: 1, doc_type: 'reikningur', invoice_number: 'R-000010', amount: 21886, storage_path: 'samningar/a/b.pdf' },
      { id: 2, doc_type: 'reikningur', invoice_number: 'R-108282', amount: 59839, doc_date: '2026-05-05', drive_file_id: 'drivedrive123' },
    ],
  };
  const lesa = async (qs) => (qs.startsWith('solur') && qs.includes('is_credit=eq.true') ? svor.kredit : svor[qs.split('?')[0]] || []);
  const s = await R.finnaFyrirPost(lesa, { subject: 'kt. 551183-0000', body_preview: POSTUR, sender_email: 'a@example.com' }, { grunnslod: 'https://s.example' });
  assert.deepStrictEqual(s.reikningar.map((x) => x.num), ['R-000010', 'R-108282']);
  assert.strictEqual(s.reikningar[0].pdf, 'https://s.example/storage/v1/object/public/samningar/a/b.pdf');
  assert.strictEqual(s.reikningar[1].driveId, 'drivedrive123');
  assert.strictEqual(R.sjalfvalinn(s).num, 'R-000010');
});

test('kreditnóta á annarri kennitölu (credit_of, kredit_a tómt) fellir frumreikninginn út', async () => {
  const kallad = [];
  const lesa = async (qs) => {
    kallad.push(qs);
    if (qs.startsWith('solur') && qs.includes('is_credit=eq.true')) return /credit_of\.in\.\(11\)/.test(qs) ? [{ num: 'R-000012', credit_of: 11, kredit_a: null, is_credit: true, status: 'final', samtals: -9000 }] : [];
    return { fyrirtaeki: [{ id: 1, nafn: 'Próf', kennitala: '551183-0000', customer_base_id: 7 }], solur: [{ id: 11, num: 'R-000011', samtals: 9000, created_at: '2026-11-01T10:00:00Z', status: 'final', is_credit: false, linur: [] }] }[qs.split('?')[0]] || [];
  };
  const s = await R.finnaFyrirPost(lesa, { subject: 'kt. 551183-0000', body_preview: 'Vantar reikning', sender_email: 'a@example.com' }, { grunnslod: 'https://s.example' });
  assert.deepStrictEqual(s.reikningar.map((x) => x.num), []);
});
