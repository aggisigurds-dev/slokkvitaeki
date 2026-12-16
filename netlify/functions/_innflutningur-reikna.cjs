// _innflutningur-reikna.cjs — kostnaðarverð innfluttrar sendingar (16.11.2026, Agnar: „nýjan flipa … um innfluttning
// og útreikninginn á öllu innfluttu sem við síðan uppfærum við núverandi birgðir").
//
// Hreint: engin net- eða gagnagrunnsköll. Fallið innflutningur.cjs les og skrifar; hér er aðeins reiknað, svo
// sami útreikningur ræður því sem birtist og því sem fer á vörurnar. Próf: node --test test/innflutningur.test.cjs
//
// Sending = vörulínur (magn × einingaverð í erlendri mynt) + kostnaðarliðir í krónum.
//   · Vörur í kr: það sem var GREITT (vorur_isk, t.d. bankafærslan) ef það er skráð, annars línur × gengi.
//     Gengið sem greiðslan gefur (vorur_isk / erlend upphæð) er notað á hverja línu, svo línurnar summast í greiðsluna.
//   · Kostnaðarliður hefur tegund:
//       kostnadur  — fer á kostnaðarverð vöru (flutningur, úrvinnslugjald, tollur, tollskýrslugerð, afgreiðsla)
//       innskattur — VSK við innflutning: greiddur, en dreginn frá sem innskattur, svo hann er EKKI kostnaður
//       ekki       — skráður til upplýsingar en ekki talinn (t.d. vátrygging sem er aðeins reiknuð í tollverði)
//     Liður án upphæðar er ÓMÆLDUR: hann er ekki talinn sem 0 heldur birtur sem gat, og sendingin segir frá því.
//   · Kostnaði er skipt á línur eftir verðhlutfalli (sjálfgefið) eða fjölda stykkja.

const TEGUNDIR = ['kostnadur', 'innskattur', 'ekki'];
const SKIPTING = ['verd', 'fjoldi'];
const KAUPVERD_VAL = ['nytt', 'medal', 'obreytt'];

// Tala eins og hún er slegin inn á íslensku: „2.270.919", „2.270.919 kr", „21,60", „144,2", „491923".
// Komma = aukastafir; punktur = þúsundaskil þegar komma er líka, þegar punktarnir eru fleiri en einn, eða þegar nákvæmlega
// þrír tölustafir fylgja (1.500 = 1500). Annars er punkturinn aukastafur (21.6 úr eldri gögnum).
function tala(x) {
  if (x === null || x === undefined || x === '') return null;
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  let t = String(x).replace(/\s|kr\.?|€|eur|isk/gi, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if ((t.match(/\./g) || []).length > 1 || /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// Hreinsar sendingu sem kemur úr vafranum: aðeins þekktir reitir, tölur sem tölur, takmörk á lengd og fjölda.
function hreinsa(s) {
  s = s && typeof s === 'object' ? s : {};
  const txt = (v, max) => (v == null ? null : String(v).trim().slice(0, max) || null);
  const linur = (Array.isArray(s.linur) ? s.linur : []).slice(0, 200).map((l) => ({
    vara_id: Number.isInteger(Number(l && l.vara_id)) && Number(l.vara_id) > 0 ? Number(l.vara_id) : null,
    heiti: txt(l && l.heiti, 160),
    magn: tala(l && l.magn),
    einingaverd: tala(l && l.einingaverd),
  }));
  const kostnadur = (Array.isArray(s.kostnadur) ? s.kostnadur : []).slice(0, 50).map((k) => ({
    heiti: txt(k && k.heiti, 160),
    upphaed: tala(k && k.upphaed),
    tegund: TEGUNDIR.includes(k && k.tegund) ? k.tegund : 'kostnadur',
  }));
  const dags = typeof s.dags === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dags) ? s.dags : null;
  return {
    tilvisun: txt(s.tilvisun, 80) || 'Ný sending',
    birgir: txt(s.birgir, 160),
    land: txt(s.land, 60),
    mynt: (txt(s.mynt, 8) || 'EUR').toUpperCase(),
    gengi: tala(s.gengi),
    vorur_isk: tala(s.vorur_isk),
    skipting: SKIPTING.includes(s.skipting) ? s.skipting : 'verd',
    dags,
    athugasemd: txt(s.athugasemd, 4000),
    linur,
    kostnadur,
  };
}

function reikna(sending) {
  const s = hreinsa(sending);
  const linur = s.linur.map((l) => ({ ...l, magn: l.magn || 0, einingaverd: l.einingaverd || 0 }));
  const erl = linur.reduce((a, l) => a + l.magn * l.einingaverd, 0);
  const vorurIsk = s.vorur_isk != null ? s.vorur_isk : erl * (s.gengi || 0);
  const gengi = erl > 0 ? vorurIsk / erl : s.gengi || 0;
  const magn = linur.reduce((a, l) => a + l.magn, 0);

  const omaeldir = s.kostnadur.filter((k) => k.upphaed == null && k.heiti).map((k) => k.heiti);
  const sum = (t) => s.kostnadur.filter((k) => k.tegund === t && k.upphaed != null).reduce((a, k) => a + k.upphaed, 0);
  const kostnadurAlls = sum('kostnadur');
  const innskattur = sum('innskattur');

  // Verðhlutfall nema ekkert verð sé skráð — þá fjöldi, svo kostnaðurinn týnist ekki.
  const skipting = s.skipting === 'verd' && vorurIsk > 0 ? 'verd' : 'fjoldi';
  const ut = linur.map((l) => {
    const isk = l.magn * l.einingaverd * gengi;
    const hlutur = skipting === 'verd' ? isk / vorurIsk : magn > 0 ? l.magn / magn : 0;
    const alag = kostnadurAlls * hlutur;
    return {
      ...l,
      vorur_isk: isk,
      alag,
      samtals: isk + alag,
      kostnadarverd: l.magn > 0 ? (isk + alag) / l.magn : null,
    };
  });

  const vantar = [];
  if (!linur.length) vantar.push('Engar vörulínur');
  ut.forEach((l, i) => {
    if (!l.vara_id) vantar.push(`Lína ${i + 1}${l.heiti ? ` (${l.heiti})` : ''} er ekki tengd vöru`);
    if (!(l.magn > 0)) vantar.push(`Lína ${i + 1}${l.heiti ? ` (${l.heiti})` : ''}: magn vantar`);
  });
  if (erl > 0 && s.vorur_isk == null && !(s.gengi > 0)) vantar.push('Gengi eða greidd upphæð vantar');
  omaeldir.forEach((h) => vantar.push(`Ómælt: ${h}`));

  return {
    linur: ut,
    erl,
    vorur_isk: vorurIsk,
    gengi,
    magn,
    skipting,
    kostnadur_alls: kostnadurAlls,
    innskattur,
    heild: vorurIsk + kostnadurAlls,
    alag_pct: vorurIsk > 0 ? kostnadurAlls / vorurIsk : 0,
    omaeldir,
    vantar,
  };
}

// Kostnaðarverð á hverja vöru: línur sem vísa á sömu vöru renna saman (vegið eftir magni).
function aVorur(reikningur) {
  const m = new Map();
  for (const l of reikningur.linur) {
    if (!l.vara_id || !(l.magn > 0)) continue;
    const v = m.get(l.vara_id) || { vara_id: l.vara_id, magn: 0, samtals: 0, heiti: l.heiti };
    v.magn += l.magn;
    v.samtals += l.samtals;
    m.set(l.vara_id, v);
  }
  return [...m.values()].map((v) => ({ ...v, kostnadarverd: v.samtals / v.magn }));
}

// Vegið meðaltal við lagerinn. Sé magn sendingarinnar EKKI bætt við (birgðirnar telja það þegar) eru eldri stykkin
// birgðir − sendingin; annars allar núverandi birgðir. Ekkert eldra verð eða enginn eldri lager → nýja verðið.
function medalverd({ birgdir, kostnadarverd, magn, nytt, baeta }) {
  const b = Number(birgdir) || 0;
  const eldri = Math.max(0, baeta ? b : b - magn);
  if (kostnadarverd == null || !(Number(kostnadarverd) > 0) || eldri <= 0) return nytt;
  return (eldri * Number(kostnadarverd) + magn * nytt) / (eldri + magn);
}

// Áætlun færslu á vörurnar: { vara_id: { kaupverd: 'nytt'|'medal'|'obreytt', baeta: bool } } → hvað breytist.
// vorur = núverandi raðir { id, nafn, birgdir, kostnadarverd }. Skilar aðeins línum sem breyta einhverju.
function aaetlun(reikningur, val, vorur) {
  const eftirId = new Map((vorur || []).map((v) => [Number(v.id), v]));
  const linur = [];
  const sleppt = [];
  for (const a of aVorur(reikningur)) {
    const v = eftirId.get(a.vara_id);
    if (!v) { sleppt.push({ vara_id: a.vara_id, astaeda: 'Varan fannst ekki' }); continue; }
    const o = (val && val[a.vara_id]) || {};
    const kaupverd = KAUPVERD_VAL.includes(o.kaupverd) ? o.kaupverd : (v.kostnadarverd == null ? 'nytt' : 'obreytt');
    const baeta = o.baeta === true;
    const kFyrir = v.kostnadarverd == null ? null : Number(v.kostnadarverd);
    const bFyrir = v.birgdir == null ? null : Number(v.birgdir);
    const nytt = Math.round(a.kostnadarverd);
    const kEftir = kaupverd === 'nytt' ? nytt
      : kaupverd === 'medal' ? Math.round(medalverd({ birgdir: bFyrir, kostnadarverd: kFyrir, magn: a.magn, nytt: a.kostnadarverd, baeta }))
      : kFyrir;
    const bEftir = baeta ? (bFyrir || 0) + a.magn : bFyrir;
    if (kEftir === kFyrir && bEftir === bFyrir) continue;
    linur.push({ vara_id: a.vara_id, nafn: v.nafn || a.heiti, magn: a.magn, kaupverd, baeta,
      kostn_fyrir: kFyrir, kostn_eftir: kEftir, birgdir_fyrir: bFyrir, birgdir_eftir: bEftir });
  }
  return { linur, sleppt };
}

// Hreyfingalisti vöru (vorur_hreyfingar, 16.11.2026 — Agnar: „hverja vöru með history glugga … magn og á hvaða verði,
// og útreikninga, vísun í þennan útreikning"). Ein röð per vöru í sendingunni — LÍKA vörur þar sem kaupverðið stóð
// óbreytt (ekki í færslunni), svo sagan sýni hvað sendingin kostaði þótt varan haldi eldra verði.
//   row       = innflutningur-röðin · reikningur = reikna(row) · faerdar = línurnar sem færslan skrifaði (aaetlun)
//   vorur     = { id, birgdir, kostnadarverd } eins og þær voru lesnar FYRIR færsluna
// Tölur eru geymdar með tveimur aukastöfum; glugginn sýnir heilar krónur.
function hreyfingar(row, reikningur, faerdar, vorur, nafn) {
  const tveir = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100);
  const eftirId = new Map((vorur || []).map((v) => [Number(v.id), v]));
  const faert = new Map((faerdar || []).map((l) => [Number(l.vara_id), l]));
  const lidir = hreinsa(row).kostnadur.filter((k) => k.heiti).map((k) => ({ heiti: k.heiti, upphaed: k.upphaed, tegund: k.tegund }));
  const m = new Map();
  for (const l of reikningur.linur) {
    if (!l.vara_id || !(l.magn > 0)) continue;
    const a = m.get(l.vara_id) || { vara_id: l.vara_id, magn: 0, erl: 0, vorur_isk: 0, alag: 0, samtals: 0 };
    a.magn += l.magn;
    a.erl += l.magn * l.einingaverd;
    a.vorur_isk += l.vorur_isk;
    a.alag += l.alag;
    a.samtals += l.samtals;
    m.set(l.vara_id, a);
  }
  return [...m.values()].map((a) => {
    const f = faert.get(a.vara_id);
    const v = eftirId.get(a.vara_id) || {};
    const kNu = v.kostnadarverd == null ? null : Number(v.kostnadarverd);
    const bNu = v.birgdir == null ? null : Number(v.birgdir);
    const hlutur = reikningur.skipting === 'verd'
      ? (reikningur.vorur_isk > 0 ? a.vorur_isk / reikningur.vorur_isk : 0)
      : (reikningur.magn > 0 ? a.magn / reikningur.magn : 0);
    return {
      vara_id: a.vara_id,
      dags: row.dags || null,
      tegund: 'innflutningur',
      magn: a.magn,
      einingaverd: tveir(a.erl / a.magn),
      mynt: row.mynt || 'EUR',
      gengi: tveir(reikningur.gengi),
      vorur_kr: tveir(a.vorur_isk / a.magn),
      alag_kr: tveir(a.alag / a.magn),
      kostnadarverd: tveir(a.samtals / a.magn),
      kostn_fyrir: f ? f.kostn_fyrir : kNu,
      kostn_eftir: f ? f.kostn_eftir : kNu,
      birgdir_fyrir: f ? f.birgdir_fyrir : bNu,
      birgdir_eftir: f ? f.birgdir_eftir : bNu,
      tilvisun: row.tilvisun || null,
      innflutningur_id: row.id || null,
      utreikningur: {
        birgir: row.birgir || null,
        land: row.land || null,
        erl_alls: tveir(reikningur.erl),
        vorur_isk_alls: tveir(reikningur.vorur_isk),
        kostnadur_alls: tveir(reikningur.kostnadur_alls),
        heild: tveir(reikningur.heild),
        skipting: reikningur.skipting,
        hlutur,
        lidir,
        omaeldir: reikningur.omaeldir,
        kaupverd: f ? f.kaupverd : 'obreytt',
        baeta: !!(f && f.baeta),
      },
      skrad_af: nafn || null,
    };
  });
}

// ── Heimildir (16.12.2026, verk 5b5aa467: „hver tala í sendingu á að hafa hlekk á heimild") ──────────────────────
// Tilvísanirnar standa þegar í sendingunni (tilvísun, athugasemd, heiti kostnaðarliða): skjalanúmer (bókstafir + 5+
// tölustafir) og „bankafærsla N". Þær eru paraðar við viðhengi póstsins (skráarnafn) og bankafærslur — ekkert geymt.
const norm = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9ÞÆÖÐÁÉÍÓÚÝ]/g, '');
function tilvisanir(texti) {
  const ut = [];
  const t = String(texti || '');
  const re = /[^\s,;:()\[\]«»„“”"=]+/g;
  let m;
  while ((m = re.exec(t))) {
    const ord = m[0].replace(/^[.\-\/]+|[.\-\/]+$/g, '');
    // Okkar eigin pöntunarnúmer (PO-2026-0001) er ekki skjal í póstinum.
    if (!/[A-Za-zÞÆÖ]/.test(ord) || ord.replace(/\D/g, '').length < 5 || /^PO-\d{4}-\d+$/i.test(ord)) continue;
    const fyrir = t.slice(Math.max(0, m.index - 30), m.index);
    ut.push({ ref: ord, proforma: /(proforma|reikningur birgja|commercial invoice|vörureikningur)\s*$/i.test(fyrir) });
  }
  return ut;
}
function bankanumer(texti) {
  return [...String(texti || '').matchAll(/bankafærsl\w*\s+(\d{1,9})/gi)].map((m) => Number(m[1]));
}
function skjalTegund(nafn) {
  const n = String(nafn || '');
  if (/toll.?sk/i.test(n)) return 'Tollskýrsla';
  if (/skuldf/i.test(n)) return 'Skuldfærsla';
  if (/proforma/i.test(n)) return 'Proforma';
  if (/invoice|reikning|sinv/i.test(n)) return 'Reikningur';
  if (/^q\d/i.test(n)) return 'Tilboð';
  return 'Skjal';
}
// Allar tilvísanir sendingarinnar og bankaupphæðirnar sem á að leita að (vörur og hver skjalfestur kostnaðarhópur).
function heimildaLeit(row) {
  const s = hreinsa(row);
  const texti = [s.tilvisun, s.athugasemd, ...s.kostnadur.map((k) => k.heiti)].join(' \n ');
  const refs = [...new Set(tilvisanir(texti).map((x) => x.ref))];
  const banki = [...new Set(bankanumer(texti))];
  const upphaedir = [];
  if (s.vorur_isk > 0) upphaedir.push({ hvad: 'vorur', kr: Math.round(s.vorur_isk) });
  for (const ref of refs) {
    const sum = s.kostnadur.filter((k) => k.upphaed > 0 && k.tegund !== 'ekki' && tilvisanir(k.heiti).some((x) => x.ref === ref)).reduce((a, k) => a + k.upphaed, 0);
    if (sum > 0) upphaedir.push({ hvad: ref, kr: Math.round(sum) });
  }
  return { refs, banki, upphaedir };
}
// ── Bankafærslur sendingar ─────────────────────────────────────────────────────────────────────────────────────────
// Færslurnar búa á tveimur stöðum: eldri innlestur (bank_transactions, hætti 15.06.2026) og bókhaldið
// (bok_bankafaerslur). Aðeins NÁKVÆM upphæð (eða „bankafærsla N") tengist. Greiðsla sem munar litlu er sýnd sem
// „líkleg, óstaðfest" með mismuninum og aldrei talin staðfest.
const vikmork = (kr) => Math.max(1000, Math.round(kr * 0.02));
const DAGUR = 864e5;
function bankafaerslur(gamlar, bokin) {
  const a = (gamlar || []).map((b) => ({ id: 'b:' + b.id, dags: b.trans_date, upphaed: Number(b.amount), texti: [b.description, b.text].filter(Boolean).join(' · ') }));
  const sed = new Set(a.map((x) => x.dags + '|' + Math.round(x.upphaed)));   // sama greiðslan í báðum töflum telst einu sinni
  const n = (bokin || []).map((b) => ({ id: 'k:' + b.id, dags: b.bokunardagur, upphaed: Number(b.upphaed), texti: [b.motadili, b.skyring, b.skyring_greidslu].filter(Boolean).join(' · ') }))
    .filter((x) => !sed.has(x.dags + '|' + Math.round(x.upphaed)));
  return a.concat(n).map((x) => ({ ...x, texti: x.texti.slice(0, 120) }));
}
// Færsla innan `fyrir` daga á undan og `eftir` daga á eftir tollafgreiðsludegi (sé hann skráður).
function iGlugga(f, dags, fyrir, eftir) {
  if (!dags || !f.dags) return true;
  const d = (Date.parse(f.dags) - Date.parse(dags)) / DAGUR;
  return d >= -fyrir && d <= eftir;
}
const ALMENN = new Set(['FREIGHT', 'CHARGE', 'TRANSPORT', 'CUSTOM', 'REIKNINGUR', 'REIKNING', 'SKULDFÆRSLA', 'TOLLSKÝRSLA', 'FLUTNINGUR']);
const nafnaord = (texti) => [...String(texti || '').matchAll(/\p{Lu}\p{L}{3,}/gu)].map((m) => norm(m[0].replace(/s$/, ''))).filter((w) => w.length >= 4 && !ALMENN.has(w));
const TOLLLIDUR = /toll|aðflutn|skuldfærsl|vsk við innflutning/i;
const TOLLGREIDSLA = /ríkissj|toll|aðflutn|skatt/i;
// Líklegasta greiðslan sem stemmir EKKI upp á krónu: innan vikmarka, í tímaglugga, og annaðhvort nánast sama
// upphæð (0,1%), nafn mótaðilans í textanum eða tollgreiðsla á móti tollliðum.
function liklegGreidsla(u, faerslur, { ord, toll, dags }) {
  return faerslur.filter((f) => f.upphaed < 0 && iGlugga(f, dags, 90, 120))
    .map((f) => ({ faersla: f, mismunur: Math.round(-f.upphaed) - u.kr }))
    .filter((x) => x.mismunur !== 0 && Math.abs(x.mismunur) <= vikmork(u.kr))
    .filter((x) => Math.abs(x.mismunur) <= u.kr * 0.001 || ord.some((w) => norm(x.faersla.texti).includes(w)) || (toll && TOLLGREIDSLA.test(x.faersla.texti)))
    .sort((a, b) => Math.abs(a.mismunur) - Math.abs(b.mismunur))[0] || null;
}

function heimildir(row, vidhengi, faerslur) {
  const s = hreinsa(row);
  const leit = heimildaLeit(row);
  const sed = new Set();
  const skjol = [...(vidhengi || [])].sort((a, b) => String(a.received_at).localeCompare(String(b.received_at)))
    // Sama skjal í tveimur pósthólfum eða vistað aftur („… (1).pdf") sést einu sinni.
    .filter((v) => { const k = v.sha256 || String(v.filename).replace(/\s*\(\d+\)(?=\.\w+$)/, '').toLowerCase() + '|' + v.size; if (sed.has(k)) return false; sed.add(k); return true; })
    .map((v) => ({ id: v.id, nafn: v.filename, tegund: skjalTegund(v.filename), mottekid: String(v.received_at || '').slice(0, 10), mappa: v.folder || null }));
  const passar = (ref) => skjol.filter((d) => norm(d.nafn).includes(norm(ref)));
  const oll = skjol.filter((d) => leit.refs.some((r) => norm(d.nafn).includes(norm(r))));
  const tollskjol = oll.filter((d) => d.tegund === 'Tollskýrsla' || d.tegund === 'Skuldfærsla');
  const lidir = s.kostnadur.map((k) => {
    const h = String(k.heiti || '');
    const sina = tilvisanir(h).flatMap((x) => passar(x.ref));
    let l = sina.length ? sina : k.tegund === 'innskattur' || /toll|úrvinnslu|vsk/i.test(h) ? tollskjol : [];
    const ordin = [/skuldfærsl/i.test(h) && 'Skuldfærsla', /tollskýrsl/i.test(h) && 'Tollskýrsla'].filter(Boolean);
    if (ordin.length && l.some((d) => ordin.includes(d.tegund))) l = l.filter((d) => ordin.includes(d.tegund));
    return [...new Set(l)].map((d) => d.id);
  });
  const allar = faerslur || [];
  const nakvaemar = (u) => allar.filter((b) => Math.round(-b.upphaed) === u.kr && iGlugga(b, s.dags, 200, 200)).map((b) => b.id);
  const numeradar = leit.banki.map((n) => 'b:' + n).filter((id) => allar.some((b) => b.id === id));
  const vorurBanki = [...new Set([...numeradar, ...leit.upphaedir.filter((u) => u.hvad === 'vorur').flatMap(nakvaemar)])];
  const stadfest = new Set([...numeradar, ...leit.upphaedir.flatMap(nakvaemar)]);
  const texti = [s.tilvisun, s.athugasemd].join(' ');
  // Skjal sem athugasemdin kallar proforma ber það heiti, hvernig sem skráin heitir.
  const proforma = tilvisanir(texti).filter((x) => x.proforma).flatMap((x) => passar(x.ref)).map((d) => { d.tegund = 'Proforma'; return d.id; });
  const vantarSkjal = leit.refs.filter((r) => !passar(r).length);
  // Greiðslur sem vantar staðfestingu: vörurnar og hver reikningur / skuldfærsla sem sendingin vísar í.
  const obundnar = allar.filter((b) => !stadfest.has(b.id));
  const liklegar = [];
  const vantarGreidslu = [];
  const vanta = leit.upphaedir.filter((u) => u.hvad !== 'vorur' && oll.some((d) => (d.tegund === 'Reikningur' || d.tegund === 'Skuldfærsla') && norm(d.nafn).includes(norm(u.hvad))) && !nakvaemar(u).length);
  if (s.vorur_isk > 0 && !vorurBanki.length) vanta.unshift({ hvad: 'vorur', kr: Math.round(s.vorur_isk) });
  for (const u of vanta) {
    const linur = u.hvad === 'vorur' ? [s.birgir] : s.kostnadur.filter((k) => tilvisanir(k.heiti).some((x) => x.ref === u.hvad)).map((k) => k.heiti);
    const x = liklegGreidsla(u, obundnar.filter((b) => !liklegar.some((l) => l.faersla.id === b.id)), { ord: linur.flatMap(nafnaord), toll: u.hvad !== 'vorur' && linur.some((h) => TOLLLIDUR.test(h)) && oll.some((d) => d.tegund === 'Skuldfærsla' && norm(d.nafn).includes(norm(u.hvad))), dags: s.dags });
    const ref = u.hvad === 'vorur' ? 'vörur' : u.hvad;
    if (x) liklegar.push({ ref, kr: u.kr, mismunur: x.mismunur, faersla: x.faersla });
    else vantarGreidslu.push({ ref, kr: u.kr });
  }
  return { skjol: oll, banki: allar.filter((b) => stadfest.has(b.id)), liklegar, vorur: { banki: vorurBanki, skjol: [...new Set(proforma)] }, lidir, vantar_skjal: vantarSkjal, vantar_greidslu: vantarGreidslu };
}

module.exports = { tilvisanir, heimildaLeit, heimildir, bankafaerslur, vikmork, skjalTegund, hreinsa, reikna, aVorur, medalverd, aaetlun, hreyfingar, tala, TEGUNDIR, SKIPTING, KAUPVERD_VAL };
