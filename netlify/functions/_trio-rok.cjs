'use strict';
/* TRÍÓ-RÖKFRÆÐIN — ein skilgreining fyrir /api/trio og tools/trio.cjs (16.12.2026, K6).
 *
 * Skrárnar báru hvor sitt eintak og ráku í sundur: fallið sleppti hvorki búðarsölu né gjaldalínum, og báðar
 * lásu aðeins NÝJASTA reikninginn (tvær heimsóknir á sama ári litu út sem misræmi) og töldu brunaslöngu-stút,
 * slöngu fyrir tæki og skilti sem tæki.
 */

// Tæki sem eru ekki lengur í notkun telja ekki með í prófílnum: mjúkeytt ('urelt') og dæmd ónýt ('onytt').
const UR_NOTKUN = ['urelt', 'onytt'];

/* Tækjalína eða gjaldlína? Ræðst af því hvort lýsingin nefnir TEGUND. Vinna, Akstur og Skýrslugerð nefna enga
   tegund og detta út af sjálfu sér. Fylgihlutir og varahlutir nefna hana stundum og eru útilokaðir sérstaklega:
   O-hringur, stútur („Úðastútur brunaslanga", „Brunaslöngustútur"), „Slanga fyrir …", slöngutengi, skilti,
   miði, rafhlaða, gjald, CO₂ 100 gr (búðarvara) og lína um tæki sem var dæmt ónýtt. */
function taekiAfLinu(desc) {
  const t = String(desc || '').toLowerCase()
    .replace(/[áàä]/g, 'a').replace(/[éè]/g, 'e').replace(/[íì]/g, 'i')
    .replace(/[óò]/g, 'o').replace(/[úù]/g, 'u').replace(/ý/g, 'y')
    .replace(/þ/g, 'th').replace(/æ/g, 'ae').replace(/ð/g, 'd').replace(/ö/g, 'o');
  if (/o-?hring|stut(?!t)|limmid|\bmidi\b|skilti|v-merki|rafhlod|sjukra|gjald|\b100\s*gr|slanga fyrir|slongutengj|^onytt\b/.test(t)) return null;
  if (/lettv|abf|frod/.test(t)) return 'lettvatn';
  if (/duft|abc|pfc/.test(t)) return 'duft';
  if (/co2|co₂|kolsyr/.test(t)) return 'co2';
  if (/brunaslang|slongu/.test(t)) return 'brunaslongur';
  if (/reykskynj/.test(t)) return 'reykskynjarar';
  if (/teppi|eldvarn/.test(t)) return 'eldvarnarteppi';
  return null;
}

function linurAf(s) {
  let L = s.linur;
  if (typeof L === 'string') { try { L = JSON.parse(L); } catch (_) { L = []; } }
  return Array.isArray(L) ? L : [];
}

/* Gildar úttektarsölur með tækjalínum per stað, NÝJAST FYRST. `sol` verður að vera raðað created_at desc.
   Sleppt: kredit, ógilt, drög, búðarsala (Agnar 07.09: ekki úttektarreikningur) og sala sem var kreditfærð að fullu.
   Hlutakredit dregur aðeins kreditfærðu tækin frá sölunni.
   Viðbótarúttekt (488) ber aðeins nýju tækin: hún er merkt `vidbot` og verður aldrei „nýjasti reikningurinn". */
function solurPerStad(sol) {
  const kredit = new Map();   // upprunasala -> { upph, n } allra gildra kreditreikninga hennar
  for (const s of sol) {
    if (!s.is_credit || s.status === 'void' || s.credit_of == null) continue;
    const k = kredit.get(String(s.credit_of)) || { upph: 0, n: 0 };
    k.upph += Math.abs(+s.samtals || 0);
    for (const l of linurAf(s)) if (taekiAfLinu(l.desc)) k.n += Math.abs(+l.qty || 0);
    kredit.set(String(s.credit_of), k);
  }
  const ut = new Map();
  for (const s of sol) {
    if (s.is_credit || s.status === 'void' || s.status === 'drog') continue;
    const kr = kredit.get(String(s.id));
    if (s.vidskiptategund === 'bud' || (kr && kr.upph >= Math.abs(+s.samtals || 0) - 2)) continue;
    const vidbot = /^Viðbótarúttekt við /.test(String(s.krafa_note || ''));
    let n = 0, aTaeki = false;
    for (const l of linurAf(s)) if (taekiAfLinu(l.desc)) { n += (+l.qty || 0); aTaeki = true; }
    if (kr) n -= kr.n;
    if (!aTaeki || (kr && n <= 0)) continue;
    const k = String(s.customer_id);
    if (!ut.has(k)) ut.set(k, []);
    ut.get(k).push({ n, dags: String(s.created_at).slice(0, 10), vidbot });
  }
  return ut;
}

/* Reikningstala staðarins: nýjasti reikningurinn. Víki hann frá prófílnum en reikningar SAMA ÁRS stemma samtals
   (tvær heimsóknir, t.d. CO₂ í júní og slöngur í september), gildir summan — `fjoldi` segir hve margir þeir eru.
   Stemmi hæsti reikningur ársins einn og sér gildir hann (24.12.2026): minni sala eftir úttektina (Arnarhvoll: 19 tæki
   í ágúst, eitt í október) er ekki úttektin. Hvorug reglan er notuð til að búa til misræmi. */
function reikningstala(listi, profill) {
  const nyjast = (listi || []).find(x => !x.vidbot);
  if (!nyjast) return null;
  const sama = listi.filter(x => x.dags.slice(0, 4) === nyjast.dags.slice(0, 4));
  const summa = sama.reduce((a, x) => a + x.n, 0);
  if (nyjast.n !== profill && sama.length > 1 && summa === profill) return { n: summa, dags: nyjast.dags, fjoldi: sama.length };
  const haest = sama.find(x => !x.vidbot && x.n === profill);
  if (nyjast.n !== profill && haest && sama.every(x => x.n <= haest.n)) return { n: haest.n, dags: haest.dags, fjoldi: 1 };
  return { n: nyjast.n, dags: nyjast.dags, fjoldi: 1 };
}

/* Stemmir reikningurinn við skýrsluna? Skýrslan telur alltaf reykskynjara en reikningurinn aðeins stundum (mælt 24.12.2026:
   12 af 47 „frávikum" voru nákvæmlega skynjararnir). Tala án þeirra er því líka sammála; önnur tala er það ekki. */
function reikningurStemmir(skyrsla, reikningur, reykskynjarar) {
  if (skyrsla == null || reikningur == null) return false;
  return reikningur === skyrsla || ((+reykskynjarar || 0) > 0 && reikningur === skyrsla - +reykskynjarar);
}

module.exports = { UR_NOTKUN, taekiAfLinu, linurAf, solurPerStad, reikningstala, reikningurStemmir };
