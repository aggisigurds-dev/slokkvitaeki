/* === STAÐARKÓÐI (598) — 30.12.2026 ==========================================
 *
 * Staðurinn er einingin (docs/GAGNALIKAN.md R1): kennitala + staðarnúmer. Kennitalan ein svarar „hver borgar“,
 * ekki „hvar unnum við“ — ein kennitala nær oft yfir marga staði. Kóðinn „410101-0010-3“ er mannlesanlega hliðin
 * á fyrirtaeki.id og stendur á kröfum í Payday sem „410101-0010 nr. 3“ (payday-push: bókunarupplýsingar og Vegna-línan).
 *
 * Þessi skrá er eini staðurinn í vafranum sem setur kóðann saman og les hann úr innslætti:
 *
 *   Stadarkodi.kodi(c)            → '410101-0010-3'      ('' án gildrar kennitölu eða númers)
 *   Stadarkodi.paydaySnid(c)      → '410101-0010 nr. 3'  (sama snið og fer á kröfuna)
 *   Stadarkodi.thatta(texti)      → { kt: '4101010010', nr: 3 } eða null
 *   Stadarkodi.finna(texti, listi)→ staðirnir í listanum sem bera nákvæmlega þennan kóða (0 eða 1)
 *
 * Hrein föll: sækja ekkert og skrifa ekkert. Númerið eitt er ALDREI lykill (nr. 2 er til á mörgum kennitölum),
 * og staður án kennitölu á engan kóða þótt hann beri númer.
 *
 * Notendur: 157 (leit í Allir viðskiptavinir) og 56 (alheimsleitin). Próf: test/stadarkodi.test.cjs.
 * ========================================================================== */
(() => {
  'use strict';
  if (window.Stadarkodi) return;

  /* stadarkodi:byrjun */
  const WALKIN = '9999999999';   // 999999-9999 = staðgreitt / óskráður kúnni, aldrei staður
  const tolur = (s) => String(s == null ? '' : s).replace(/\D/g, '');
  const strik = (d) => d.slice(0, 6) + '-' + d.slice(6);

  function ktAf(c) { const d = tolur(c && c.kennitala); return d.length === 10 && d !== WALKIN ? d : ''; }
  function nrAf(c) {
    const hratt = c == null ? '' : c.stadur_nr;
    if (hratt == null || !/^\d{1,4}$/.test(String(hratt).trim())) return 0;
    return parseInt(hratt, 10);
  }

  function kodi(c) { const d = ktAf(c), n = nrAf(c); return d && n ? strik(d) + '-' + n : ''; }
  function paydaySnid(c) { const d = ktAf(c), n = nrAf(c); return d && n ? strik(d) + ' nr. ' + n : ''; }

  // Kennitala (með eða án bandstriks) og númer með SKILUM á milli: „-3“, „/3“, „#3“, „nr. 3“ eða bil.
  // Ellefu tölustafir í einni bunu eru ekki kóði (gæti verið hvað sem er) og kennitala ein er ekki kóði.
  const SNID = /^\s*(?:kt\.?\s*)?(\d{6})\s*-?\s*(\d{4})\s*(?:[-\u2013\/#]\s*(?:nr\.?\s*)?|\s+nr\.?\s*|\s+)(\d{1,4})\s*$/i;
  function thatta(texti) {
    const m = SNID.exec(String(texti == null ? '' : texti));
    if (!m) return null;
    const kt = m[1] + m[2], nr = parseInt(m[3], 10);
    if (kt === WALKIN || !(nr > 0)) return null;
    return { kt: kt, nr: nr };
  }

  function finna(texti, listi) {
    const k = thatta(texti);
    if (!k || !Array.isArray(listi)) return [];
    return listi.filter((c) => c && ktAf(c) === k.kt && nrAf(c) === k.nr);
  }
  /* stadarkodi:endir */

  window.Stadarkodi = { kodi, paydaySnid, thatta, finna };
})();
