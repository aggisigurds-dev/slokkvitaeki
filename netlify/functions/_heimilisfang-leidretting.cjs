'use strict';
/* _heimilisfang-leidretting.cjs — umburðarlynd heimilisfangaleit (02.12.2026).
 *
 * Agnar 02.12.2026: „svo oft að lenda í að það finnst engar teikningar, útaf hvernig nafnið er skrifað eða í hvaða
 * orðfalli/beygingu það er". Mælt sama dag:
 *   „Rauðararstigur 27"          → Landeignaskrá: ekkert   (rétt: Rauðarárstígur — broddstafir vantar)
 *   „Ármúla 32 108 Reykkjavík"   → ekkert                   (þágufall + póstnúmer og staður án kommu)
 *   „Álfabergi 20, 221"          → ekkert (97 af 218 Hfj-föngum félaga eru í þágufalli)
 * Landeignaskrá HMS finnur aðeins nefnifall stafað nákvæmlega. Þessi eining þáttar innsláttinn (gata, númer, bókstafur,
 * póstnúmer — staðarheiti og kommur skipta engu) og leiðréttir götuheitið á móti götuheitaskrá Staðfangaskrár
 * (_gotuheiti.json, tools/smida-gotuheiti.cjs): broddstafir og ð/þ/æ skipta ekki máli, þágufall þekkist, og
 * innsláttarvillur upp að 1–3 stöfum (eftir lengd) eru lagaðar. Skilar alltaf NEFNIFALLI eins og HMS skráir það.
 *
 * Notað af landnr.js (allar staðfangatillögur: Greining fasteignar, fyrirtækjagluggi 533, TurboPaint-leitin 325),
 * teikn-listi.js og hus-upplysingar.js. Kallendur reyna fyrst það sem var slegið inn og aðeins leiðréttinguna ef
 * ekkert fannst — leiðréttingin getur því aldrei falið rétta niðurstöðu.
 */
const GOTUR = require('./_gotuheiti.json').gotur;   // [nefnifall, þágufall|0, [póstnúmer]]

const STAFIR = 'a-zA-ZáðéíóúýþæöÁÐÉÍÓÚÝÞÆÖ';
/** Lágstafir, broddar burt, ð→d, þ→th, æ→ae, bandstrik/punktar burt. „Rauðarárstígur" → „raudararstigur". */
function fella(s) {
  return String(s || '').normalize('NFC').toLowerCase()
    .replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Fellt heiti → færslur. Bæði nefnifall og þágufall vísa á sömu götu.
let VISIR = null;
function visir() {
  if (VISIR) return VISIR;
  const m = new Map();
  for (const [nf, tgf, pn] of GOTUR) {
    const g = { nf, tgf: tgf || nf, pn };
    for (const h of tgf ? [nf, tgf] : [nf]) {
      const k = fella(h);
      if (!k) continue;
      const l = m.get(k);
      if (!l) m.set(k, [g]); else if (!l.includes(g)) l.push(g);
    }
  }
  VISIR = { map: m, lyklar: [...m.keys()] };
  return VISIR;
}

/** Levenshtein með þaki: skilar > thak um leið og ljóst er að fjarlægðin fer yfir það. */
function fjarlaegd(a, b, thak) {
  if (Math.abs(a.length - b.length) > thak) return thak + 1;
  let fyrri = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nu = [i];
    let minst = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(fyrri[j] + 1, nu[j - 1] + 1, fyrri[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      nu.push(v);
      if (v < minst) minst = v;
    }
    if (minst > thak) return thak + 1;
    fyrri = nu;
  }
  return fyrri[b.length];
}

/**
 * „Ármúla 32 108 Reykkjavík" → { gata:'Ármúla', husnr:32, bokst:null, husnr2:null, postnr:108 }
 * „Rauðararstigur 27b"        → { gata:'Rauðararstigur', husnr:27, bokst:'B', … }
 * „Laugavegur"                → { gata:'Laugavegur', husnr:null, … }
 */
function thatta(raw) {
  const hreint = String(raw || '').normalize('NFC').replace(/;/g, ',').replace(/\s+/g, ' ').trim();
  if (!hreint) return null;
  const t = hreint.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const re = new RegExp('^(.+?)\\s+(\\d{1,4})\\s*([' + STAFIR + '])?(?:\\s*[-–]\\s*(\\d{1,4})\\s*([' + STAFIR + '])?)?(?=\\s|$)(.*)$');
  // Með kommu: húsnúmerið er aðeins í fyrsta hlutanum. „Drumboddsstöðum, 806 Selfoss" er bær án húsnúmers (806 = póstnr).
  const fyrsti = hreint.split(',')[0].trim();
  const m = hreint.includes(',') && !/\d/.test(fyrsti) ? null : re.exec(t);
  if (!m) {
    const afg = hreint.includes(',') ? hreint.slice(fyrsti.length + 1) : '';
    const pn = /\b(\d{3})\b/.exec(afg);
    return { gata: hreint.includes(',') ? fyrsti : t, husnr: null, bokst: null, husnr2: null, postnr: pn ? +pn[1] : null, stadur: afg.replace(/\b\d{3}\b/, ' ').replace(/\s+/g, ' ').trim() };
  }
  // Afgangurinn: „108 Reykjavík" → póstnúmer + staðarheiti (staðarheitið er aðeins borið saman, aldrei leitað á því).
  const afg = (m[6] || '').trim();
  const pn = /\b(\d{3})\b/.exec(afg);
  const postnr = pn && +pn[1] >= 100 && +pn[1] <= 999 ? +pn[1] : null;
  const stadur = afg.replace(/\b\d{3}\b/, ' ').replace(/\s+/g, ' ').trim();
  return { gata: m[1].trim(), husnr: +m[2], bokst: m[3] ? m[3].toUpperCase() : null, husnr2: m[4] ? +m[4] : null, postnr, stadur };
}

/**
 * Götuheiti → nefnifall úr Staðfangaskrá. { nf, fjarlaegd, nakvaemt } eða null.
 * nakvaemt = sama heiti að broddstöfum/falli frátöldu (öruggt); annars innsláttarvilla leiðrétt.
 */
function finnaGotur(gata, postnr, max) {
  const k = fella(gata);
  if (k.length < 2) return [];
  const { map, lyklar } = visir();
  const veljaUr = (l) => (postnr && l.find((g) => g.pn.includes(postnr))) || l[0];
  const beint = map.get(k);
  if (beint) return [{ nf: veljaUr(beint).nf, fjarlaegd: 0, nakvaemt: true }];
  const thak = k.length <= 4 ? 0 : k.length <= 7 ? 1 : k.length <= 11 ? 2 : 3;
  if (!thak) return [];
  // Öll heiti innan þaksins, röðuð: minnst fjarlægð, svo gata í sama póstnúmeri. „Mosberg" → Móberg OG Móaberg
  // (bæði 1 stafur) — kallandinn leitar að báðum svo notandinn velji, í stað þess að giskað sé á annað.
  const fundid = [];
  for (const l of lyklar) {
    const d = fjarlaegd(k, l, thak);
    if (d > thak) continue;
    const g = map.get(l);
    const iPn = postnr ? g.some((x) => x.pn.includes(postnr)) : false;
    fundid.push({ d, stig: d * 10 - (iPn ? 5 : 0), g });
  }
  fundid.sort((a, b) => a.stig - b.stig);
  if (!fundid.length) return [];
  const minst = fundid[0].stig;
  const sed = new Set();
  return fundid.filter((x) => x.stig === minst).map((x) => ({ nf: veljaUr(x.g).nf, fjarlaegd: x.d, nakvaemt: false }))
    .filter((x) => (sed.has(x.nf) ? false : sed.add(x.nf))).slice(0, max || 3);
}
const finnaGotu = (gata, postnr) => finnaGotur(gata, postnr, 1)[0] || null;

/**
 * Leiðrétt leitarstrengur fyrir Landeignaskrá / teikningaleit, eða null ef engu er að breyta.
 *   „Rauðararstigur 27"        → { texti:'Rauðarárstígur 27', gata:'Rauðarárstígur', husnr:27, postnr:null, … }
 *   „Ármúla 32 108 Reykkjavík" → { texti:'Ármúli 32', gata:'Ármúli', husnr:32, postnr:108, … }
 */
function leidrettingar(raw, max) {
  const h = thatta(raw);
  if (!h) return [];
  const upphaflegt = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const nr = h.husnr != null ? ' ' + h.husnr + (h.bokst || '') : '';
  return finnaGotur(h.gata, h.postnr, max || 3)
    .map((g) => ({ texti: g.nf + nr, gata: g.nf, husnr: h.husnr, bokst: h.bokst, postnr: h.postnr, nakvaemt: g.nakvaemt, fjarlaegd: g.fjarlaegd }))
    .filter((x) => x.texti !== upphaflegt);
}
const leidretta = (raw) => leidrettingar(raw, 1)[0] || null;

/**
 * Hvernig er götuheitið skrifað? Fyrir ✓/⚠ á heimilisfangsreitnum (533) og prófíl félagsins (500).
 *   form: 'nf' (rétt nefnifall) · 'tgf' (rétt þágufall) · 'stafsetning' (broddstafir/hástafir) · 'villa' (innsláttarvilla
 *         leiðrétt) · 'othekkt' (engin gata í Staðfangaskrá nálægt þessu)
 */
function greina(raw) {
  const h = thatta(raw);
  if (!h) return null;
  const k = fella(h.gata);
  const { map } = visir();
  const beint = map.get(k);
  let form = 'othekkt', nf = null;
  if (beint) {
    const lag = h.gata.normalize('NFC').toLowerCase();
    const iPn = (l) => (h.postnr && l.find((g) => g.pn.includes(h.postnr))) || l[0];
    const nfR = beint.filter((g) => g.nf.toLowerCase() === lag), tgfR = beint.filter((g) => g.tgf.toLowerCase() === lag);
    if (nfR.length) { form = 'nf'; nf = iPn(nfR).nf; }
    else if (tgfR.length) { form = 'tgf'; nf = iPn(tgfR).nf; }
    else { form = 'stafsetning'; nf = iPn(beint).nf; }
  } else {
    const g = finnaGotu(h.gata, h.postnr);
    if (g) { form = 'villa'; nf = g.nf; }
  }
  return { gata: h.gata, nf, husnr: h.husnr, bokst: h.bokst, husnr2: h.husnr2, postnr: h.postnr, stadur: h.stadur || '', form };
}

/**
 * Eru niðurstöður lausleitar um SÖMU götu og spurt var um? Landeignaskrá er lausleit: „Ármúla 32, 108 Reykjavík" skilaði
 * Reykjavíkurvegi 32 (orðið „Reykjavík" greip), mælt 02.12.2026. Ef engin niðurstaða er um götuna (í neinu falli, né
 * leiðrétta götuna) teljast þær tómar og leiðréttingin tekur við. Án húsnúmers (götuleit) er ekkert síað.
 */
function rettGata(labels, raw) {
  const h = thatta(raw);
  if (!h || h.husnr == null) return true;
  const g = finnaGotu(h.gata, h.postnr);
  const leyfd = new Set([fella(h.gata)]);
  if (g) { leyfd.add(fella(g.nf)); const m = visir().map.get(fella(g.nf)); (m || []).forEach((x) => { leyfd.add(fella(x.nf)); leyfd.add(fella(x.tgf)); }); }
  return labels.some((l) => leyfd.has(fella(String(l || '').replace(/\s+\d.*$/, ''))));
}

module.exports = { fella, thatta, finnaGotu, finnaGotur, leidretta, leidrettingar, greina, rettGata };
