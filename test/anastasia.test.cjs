// Próf: Anastasia — flokkun pósts frá viðskiptavinum, hvað liggur á og kennsla (12.12.2026).
// Keyrsla: node --test test/anastasia.test.cjs
// Það sem má ekki bila: (1) póstur sem er EKKI frá viðskiptavini fer aldrei á spjald, (2) flokkarnir sem Agnar nefndi
// (finna/senda reikning, hreyfingarlisti, önnur kennitala) þekkjast, (3) tilvitnaður þráður ræður ekki flokkun,
// (4) ítrekun og biðtími hækka forganginn, (5) kennsla flokksins og almenna kennslan skila sér í drögin, (6) svarað = ekki á lista.
// Öll gögn tilbúin (example.is).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('../netlify/functions/_anastasia.cjs');

const F = [
  { lykill: 'kvortun', heiti: 'Kvörtun', rod: 10, liggur_a: 'strax', monstur: { ord: ['kvört', 'ósátt'] } },
  { lykill: 'reikningur_spurt', heiti: 'Spurt um reikning', rod: 20, liggur_a: 'i_dag', monstur: { ord: ['fyrir hvað er', 'könnumst ekki við'] } },
  { lykill: 'reikningur_afrit', heiti: 'Senda reikning', rod: 30, liggur_a: 'i_dag', monstur: { ord: ['afrit af reikn', 'vantar reikning', 'vanti reikning'] } },
  { lykill: 'hreyfingarlisti', heiti: 'Hreyfingarlisti', rod: 40, liggur_a: 'i_dag', monstur: { ord: ['hreyfingarlist', 'viðskiptayfirlit'] } },
  { lykill: 'onnur_kennitala', heiti: 'Önnur kennitala', rod: 50, liggur_a: 'i_dag', monstur: { ord: ['aðra kennitölu', 'billing details'] } },
  { lykill: 'boka_skodun', heiti: 'Bóka skoðun', rod: 80, liggur_a: 'i_dag', monstur: { ord: ['skoðun', 'inspection'] } },
  { lykill: 'tilbod_verd', heiti: 'Tilboð', rod: 100, liggur_a: 'venjulegt', monstur: { ord: ['tilboð'] } },
  { lykill: 'takk_ekkert_svar', heiti: 'Takk', rod: 200, liggur_a: 'ma_bida', svara: false, monstur: { ord: ['takk fyrir það', 'glæsilegt'] } },
  { lykill: 'annad', heiti: 'Annað', rod: 900, liggur_a: 'venjulegt', monstur: { ord: [] } },
];
const p = (o) => Object.assign({ id: 1, sender_email: 'jon@example.is', subject: '', body_preview: '', received_at: '2026-12-10T10:00:00Z' }, o);

test('ekki viðskiptavinur: innanhúss, sjálfvirkt, birgjareikningur, fréttabréf, kennt', () => {
  assert.equal(A.ekkiKunni(p({ sender_email: 'x@brunaholf.is' })), 'innanhúss');
  assert.equal(A.ekkiKunni(p({ sender_email: 'noreply@example.is' })), 'sjálfvirkt');
  assert.equal(A.ekkiKunni(p({ subject: 'Automatic reply: Tilboð' })), 'sjálfvirkt');
  assert.ok(A.ekkiKunni(p({ subject: 'Sölureikningur 148866' })));
  assert.ok(A.ekkiKunni(p({ subject: 'Fréttabréf desember' })));
  assert.equal(A.ekkiKunni(p({ sender_email: 'sali@example.is' }), new Set(['sali@example.is'])), 'kennt: ekki kúnni');
  assert.equal(A.ekkiKunni(p({ sender_email: 'einhver@birgir.example' }), new Set(['birgir.example'])), 'kennt: ekki kúnni');
  assert.equal(A.ekkiKunni(p({ subject: 'Húsfélag kt. 000000-0000', body_preview: 'Fyrir hvað er þessi reikningur?' })), null);
});

test('flokkarnir þrír sem Agnar nefndi þekkjast', () => {
  assert.equal(A.flokka(p({ subject: 'Afrit af reikningi', body_preview: 'Getið þið sent mér afrit af reikningi frá í vor?' }), F).flokkur, 'reikningur_afrit');
  assert.equal(A.flokka(p({ subject: 'Yfirlit', body_preview: 'Mig vantar hreyfingarlista fyrir 2026.' }), F).flokkur, 'hreyfingarlisti');
  assert.equal(A.flokka(p({ subject: 'Reikningur', body_preview: 'Reikningurinn á að fara á aðra kennitölu.' }), F).flokkur, 'onnur_kennitala');
  assert.equal(A.flokka(p({ subject: 'Húsfélag', body_preview: 'Ég sá reikning í heimabanka. Fyrir hvað er þessi reikningur?' }), F).flokkur, 'reikningur_spurt');
  assert.equal(A.flokka(p({ subject: 'Halló', body_preview: 'Bara að heilsa.' }), F).flokkur, 'annad');
});

test('tilvitnaður þráður ræður ekki flokkun', () => {
  const e = p({ subject: 'Re: Fire extinguisher inspection', body_preview: 'Glæsilegt, takk fyrir það :) On Wed, Dec 2, 2026 at 10:33 AM Slökkvitæki <x@example.is> wrote: > vantar reikning og tilboð' });
  assert.equal(A.nyrTexti(e.body_preview), 'Glæsilegt, takk fyrir það :)');
  const f = A.flokka(e, F);
  assert.notEqual(f.flokkur, 'reikningur_afrit');
  assert.notEqual(f.flokkur, 'tilbod_verd');
});

test('„takk" vinnur aðeins þegar skeytið er stutt og spyr einskis', () => {
  assert.equal(A.flokka(p({ subject: 'Re: Sundurliðun', body_preview: 'Glæsilegt, takk fyrir það' }), F).flokkur, 'takk_ekkert_svar');
  assert.notEqual(A.flokka(p({ subject: 'Re: Sundurliðun', body_preview: 'Glæsilegt, en hvenær komið þið?' }), F).flokkur, 'takk_ekkert_svar');
});

test('hvað liggur á: flokkur, ítrekun, biðtími, takk', () => {
  const nu = new Date('2026-12-12T10:00:00Z').getTime();
  const kv = A.liggurA(p({ body_preview: 'Ég er ósátt' }), F[0], { nu });
  assert.equal(kv.merki, 'strax');
  const til = A.liggurA(p({ received_at: '2026-12-12T09:00:00Z', body_preview: 'Tilboð í tæki' }), F[6], { nu });
  assert.equal(til.merki, 'venjulegt');
  const itr = A.liggurA(p({ received_at: '2026-12-12T09:00:00Z', body_preview: 'Ætlaði bara að fylgja þessu eftir, varstu komin með tíma?' }), F[6], { nu });
  assert.ok(itr.stig > til.stig && itr.merki === 'i_dag');
  const gam = A.liggurA(p({ received_at: '2026-12-05T09:00:00Z', body_preview: 'Tilboð í tæki' }), F[6], { nu });
  assert.ok(gam.stig > til.stig && gam.dagar === 7);
  assert.equal(A.liggurA(p({ body_preview: 'takk' }), F[7], { nu }).merki, 'ma_bida');
});

test('kennsla: almennar reglur og reglur flokksins, ekki annarra flokka', () => {
  const K = [
    { flokkur: null, regla: 'Byrja á Góðan daginn', kennt_at: '2026-12-01' },
    { flokkur: 'hreyfingarlisti', regla: 'Listinn fylgir sem PDF', kennt_at: '2026-12-02' },
    { flokkur: 'tilbod_verd', regla: 'Aldrei verð í pósti', kennt_at: '2026-12-03' },
    { flokkur: 'hreyfingarlisti', regla: 'Óvirk', kennt_at: '2026-12-04', virk: false },
  ];
  const t = A.kennslaTexti(K, 'hreyfingarlisti');
  assert.equal(t, '- Byrja á Góðan daginn\n- Listinn fylgir sem PDF');
});

test('svarað: sami þráður eða sami viðtakandi og efni, aðeins EFTIR póstinn; plús-netföng', () => {
  const e = p({ sender_email: 'Gjaldkeri+12@example.is', subject: 'Reikningur', thread_id: 't1' });
  assert.equal(A.svarad(e, [{ to_addresses: 'annar@example.is', subject: 'x', thread_id: 't1', received_at: '2026-12-10T11:00:00Z' }]), true);
  assert.equal(A.svarad(e, [{ to_addresses: 'gjaldkeri@example.is', subject: 'RE: Reikningur', thread_id: 't9', received_at: '2026-12-10T11:00:00Z' }]), true);
  assert.equal(A.svarad(e, [{ to_addresses: 'gjaldkeri@example.is', subject: 'RE: Reikningur', thread_id: 't9', received_at: '2026-12-09T11:00:00Z' }]), false);
  assert.equal(A.svarad(e, [{ to_addresses: 'gjaldkeri@example.is', subject: 'Allt annað mál', thread_id: 't9', received_at: '2026-12-10T11:00:00Z' }]), false);
});

test('starfsmannamál og undirlén kenndra léna eru ekki erindi frá kúnna; bið ein lyftir ekki í Strax', () => {
  const A = require('../netlify/functions/_anastasia.cjs');
  assert.strictEqual(A.ekkiKunni({ sender_email: 'jon@stettarfelag.is', subject: 'RE: Krafa um greiðslu launa í uppsagnarfresti' }, new Set()), 'starfsmannamál');
  assert.strictEqual(A.ekkiKunni({ sender_email: 'x@info.teya.com', subject: 'Hæ' }, new Set(['teya.com'])), 'kennt: ekki kúnni');
  assert.strictEqual(A.ekkiKunni({ sender_email: 'x@ekkiteya.com', subject: 'Hæ' }, new Set(['teya.com'])), null);
  const nu = Date.parse('2026-12-13T12:00:00Z');
  const gamalt = A.liggurA({ subject: 'Bóka skoðun', body_preview: 'Getið þið komið?', received_at: '2026-11-25T12:00:00Z' }, { liggur_a: 'i_dag', heiti: 'Bóka' }, { nu, kunni: true });
  assert.strictEqual(gamalt.merki, 'i_dag');
  const itrekad = A.liggurA({ subject: 'Bóka skoðun', body_preview: 'Hef ekki fengið svar, þetta liggur á', received_at: '2026-12-10T12:00:00Z' }, { liggur_a: 'i_dag', heiti: 'Bóka' }, { nu });
  assert.strictEqual(itrekad.merki, 'strax');
});

test('föst uppsetning svars: eitt ávarp, punktar með •, ein undirskrift Slökkvitækis; hólfin eru þrjú', () => {
  const A = require('../netlify/functions/_anastasia.cjs');
  const t = A.svarSnid('Sæl Stína,\n\nReikningurinn er fyrir þetta:\n- yfirferð\n* akstur\n\n\n\nMeð kveðju,\nJón\nBrunahólf ehf');
  assert.strictEqual(t, 'Góðan daginn,\n\nReikningurinn er fyrir þetta:\n• yfirferð\n• akstur\n\nKveðja,\nSlökkvitæki ehf\nslokkvitaeki@brunaholf.is');
  assert.strictEqual(A.svarSnid(t), t, 'tvisvar gefur sama texta');
  assert.match(A.svarSnid('Við komum á þriðjudag.'), /^Góðan daginn,\n\nVið komum á þriðjudag\.\n\nKveðja,\nSlökkvitæki ehf\nslokkvitaeki@brunaholf\.is$/);
  assert.deepStrictEqual(A.HOLF, ['eldklar@eldklar.is', 'bokhald@eldklar.is', 'slokkvitaeki@brunaholf.is']);
});

test('tilvitnaður þráður (Outlook-hausar á mörgum línum, „On … wrote:“ sem brotnar) ræður hvorki flokki né reikningaleit', () => {
  const geir = 'takk fyrir skjót viðbrögð.\n\nFrom: Slökkvitæki <slokkvitaeki@brunaholf.is>\nSent: mánudagur, 23. nóvember 2026 15:04\nTo: Geir <geir@example.is>\nSubject: Re: x\n\nMeðfylgjandi er reikningur nr. 0280426';
  assert.strictEqual(A.nyrTexti(geir), 'takk fyrir skjót viðbrögð.');
  assert.strictEqual(A.nyrTexti('Við könnumst ekki við þetta.\n\nKv. Jón\n\nOn Fri, Dec 11, 2026 at 11:38 AM Brunahólf Slökkvitæki ehf. <\ndelivery@example.is> wrote:\n> Kæri'), 'Við könnumst ekki við þetta.\n\nKv. Jón');
  const fl = [{ lykill: 'greidsla_krafa', rod: 50, svara: true, monstur: { ord: ['gjaldþrot', 'reikning'] } },
    { lykill: 'takk_ekkert_svar', rod: 200, svara: false, monstur: { ord: ['takk fyrir skjót viðbrögð', 'takk fyrir', 'hentar bara fínt'] } }];
  assert.strictEqual(A.flokka({ subject: 'RE: Gjaldþrotaskipti þb. HH Húsa', body_preview: geir }, fl).flokkur, 'takk_ekkert_svar', 'stutt takk ræður af textanum, ekki efnislínu þráðarins');
  assert.strictEqual(A.flokka({ subject: 'x', body_preview: 'Takk fyrir, getið þið sent reikninginn' }, fl).flokkur, 'greidsla_krafa', 'takk með beiðni er ekki bara takk');
  assert.strictEqual(A.flokka({ subject: 'x', body_preview: 'Takk fyrir. Hvenær komið þið?' }, fl).flokkur, 'annad', 'spurning er aldrei bara takk');
});

test('dagar eru almanaksdagar; „Fljótt“ er heiti forgangsins; viðbrögð í Gmail eru ekki erindi', () => {
  const nu = Date.parse('2026-12-13T02:55:00Z');
  assert.strictEqual(A.liggurA({ subject: 'a', body_preview: 'b', received_at: '2026-11-23T14:00:00Z' }, { liggur_a: 'i_dag', heiti: 'G' }, { nu }).dagar, 20);
  assert.strictEqual(A.liggurA({ subject: 'a', body_preview: 'b', received_at: '2026-12-12T23:50:00Z' }, { liggur_a: 'i_dag', heiti: 'G' }, { nu }).dagar, 1);
  assert.strictEqual(A.liggurA({ subject: 'a', body_preview: 'b', received_at: '2026-12-13T01:00:00Z' }, { liggur_a: 'i_dag', heiti: 'G' }, { nu }).heiti, 'Fljótt');
  assert.ok(A.ekkiKunni({ sender_email: 'b@example.is', subject: 'Re: reikn', body_preview: '❤️ Birna brást við í gegnum Gmail' }, new Set()));
});

test('stakt „Takk“ og tímastaðfesting eru takk-flokkur; staðfesting með spurningu eða beiðni er það ekki', () => {
  const fl = [{ lykill: 'skyrsla_stadfesting', rod: 50, svara: true, monstur: { ord: ['skýrsla'] } }, { lykill: 'boka_skodun', rod: 60, svara: true, monstur: { ord: ['skoðun', 'inspection'] } },
    { lykill: 'takk_ekkert_svar', rod: 200, svara: false, monstur: { ord: ['takk fyrir það'] } }];
  const f = (subject, body) => A.flokka({ subject, body_preview: body }, fl).flokkur;
  assert.strictEqual(f('RE: Brunakerfisskýrsla 2026', 'Takk'), 'takk_ekkert_svar');
  assert.strictEqual(f('Fire extinguisher inspection', 'Hello,\n\nTuesday 8 December at 10:00 works well for us, thank you.\n\nBilling details: X'), 'takk_ekkert_svar');
  assert.strictEqual(f('Skoðun', 'Miðvikudagurinn hentar bara fínt. Hvenær komið þið?'), 'boka_skodun');
  assert.notStrictEqual(f('Skoðun', 'Takk, vinsamlegast sendið mér skýrsluna'), 'takk_ekkert_svar');
});

test('undirskrift farsíma („Sent from Outlook …“) er ekki hluti af erindinu', () => {
  assert.strictEqual(A.nyrTexti('Sent from Outlook for Android<https://aka.ms/AAb9ysg>'), 'Sent from Outlook for Android<https://aka.ms/AAb9ysg>', 'eina línan er ekki klippt (index 0)');
  assert.strictEqual(A.nyrTexti('Getið þið komið á þriðjudag?\n\nSent from Outlook for Android<https://aka.ms/x>'), 'Getið þið komið á þriðjudag?');
});

test('skýrsla með reikningi: par ræður; annars aðeins EIN skýrsla á sama stað og ári; aldrei sú næsta á dagsetningu eða annar staður á sama grunni', () => {
  const sk = (id, fid, ar, extra) => Object.assign({ id, fyrirtaeki_id: fid, year: ar, is_duplicate: false, storage_path: 'x/' + id + '.pdf' }, extra);
  assert.strictEqual(A.veljaSkyrslu({ par: sk(7, 649, 2026), skyrslur: [], fid: 649, ar: 2026 }).adferd, 'par');
  assert.strictEqual(A.veljaSkyrslu({ par: sk(7, 111, 2026), skyrslur: [], fid: 649, ar: 2026 }), null, 'par á öðrum stað gildir ekki');
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 649, 2026)], fid: 649, ar: 2026 }).skjal.id, 1);
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 649, 2026), sk(2, 649, 2026)], fid: 649, ar: 2026 }), null, 'tvær á sama stað og ári: óljóst, ekkert viðhengi');
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 650, 2026)], fid: 649, ar: 2026 }), null, 'annar staður');
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 649, 2023)], fid: 649, ar: 2026 }), null, 'eldra ár');
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 649, 2026, { is_duplicate: true })], fid: 649, ar: 2026 }), null, 'afrit');
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 649, 2026, { storage_path: null, drive_file_id: null })], fid: 649, ar: 2026 }), null, 'engin skrá');
  assert.strictEqual(A.veljaSkyrslu({ skyrslur: [sk(1, 649, 2026)], fid: null, ar: 2026 }), null, 'reikningur án staðar: aðeins par');
});

test('tilvitnaður póstur felur ekki ítrekun kúnna (reacted to your message í tilvitnun)', () => {
  const itrekun = p({ sender_email: 'kunni@example.is', subject: 'Re: Slökkvitæki',
    body_preview: 'Ég ætlaði bara að fylgja þessu eftir. Hvenær getið þið komið?\n\nKv. K\n\nOn Mon, 30 Nov 2026 at 14:49, Okkar <a@example.is> wrote:\n\n> Okkar reacted to your message:\n> Takk kærlega!' });
  assert.equal(A.ekkiKunni(itrekun), null);
  // Viðbragðspósturinn sjálfur og fréttabréf með afskráningu í eigin texta eru áfram utan.
  assert.equal(A.ekkiKunni(p({ sender_email: 'kunni@example.is', subject: 'Re: Slökkvitæki', body_preview: 'K reacted to your message:' })), 'fréttabréf eða auglýsing');
  assert.equal(A.ekkiKunni(p({ sender_email: 'bud@example.is', subject: 'Nýtt í desember', body_preview: 'Skoðaðu vörurnar. Unsubscribe' })), 'fréttabréf eða auglýsing');
});

test('staður sölu: customer_id gildir aðeins ef kt fyrirtækisins er sú sama og kt sölunnar (POS-raðir með id úr vidskiptavinir)', () => {
  const sala = { customer_id: 649, customer_kt: '551183-0849' };
  assert.strictEqual(A.stadurSolu(sala, { id: 649, kennitala: '551183-0849' }), 649);
  assert.strictEqual(A.stadurSolu(sala, { id: 649, kennitala: '5511830849' }), 649, 'bandstrik skiptir ekki máli');
  assert.strictEqual(A.stadurSolu(sala, { id: 649, kennitala: '540999-2529' }), null, 'önnur kt: id er úr vidskiptavinir');
  assert.strictEqual(A.stadurSolu(sala, null), null, 'staður finnst ekki');
  assert.strictEqual(A.stadurSolu({ customer_id: 649, customer_kt: '' }, { id: 649, kennitala: '551183-0849' }), null, 'sala án kt: ekki staðfest');
  assert.strictEqual(A.stadurSolu({ customer_id: 650, customer_kt: '551183-0849' }, { id: 649, kennitala: '551183-0849' }), null, 'rangt fyrirtæki sótt');
});

test('„Takk“ með beiðni eða nýju netfangi er ekki takk-flokkur (mælt 28.12.2026: tvö erindi földust þar)', () => {
  const fl = [{ lykill: 'tilbod_verd', rod: 50, svara: true, monstur: { ord: ['tilboð'] } }, { lykill: 'takk_ekkert_svar', rod: 200, svara: false, monstur: { ord: ['takk fyrir', 'kærar þakkir'] } }];
  const f = (subject, body_preview) => A.flokka({ subject, body_preview }, fl).flokkur;
  assert.strictEqual(f('Re: Tilboð', 'Takk fyrir að láta mig vita. Það væri mjög gott ef hægt væri að fá þetta fyrir jól, þar sem ég þarf að skila gögnunum inn'), 'tilbod_verd');
  assert.strictEqual(f('Re: Reikningur', 'Sæl kærar þakkir. Er hætt með netfangið a@example.is. Nýja netfang mitt er b@example.is'), 'annad');
  assert.strictEqual(f('Re: Tilboð', 'Sæll. Takk fyrir. Kv. K'), 'takk_ekkert_svar');
});

test('„strax“ í netfangi eða slóð er ekki bráðaorð; í textanum er það það áfram', () => {
  const nu = Date.parse('2026-12-28T12:00:00Z'), f = { liggur_a: 'i_dag', heiti: 'X' }, received_at = '2026-12-28T08:00:00Z';
  assert.strictEqual(A.liggurA({ subject: 'Netfang', body_preview: 'Nýja netfang mitt er annastrax@example.is, sjá https://example.is/strax', received_at }, f, { nu }).merki, 'i_dag');
  assert.strictEqual(A.liggurA({ subject: 'Netfang', body_preview: 'Þarf svar strax. annastrax@example.is og ítreka', received_at }, f, { nu }).merki, 'strax');
});
