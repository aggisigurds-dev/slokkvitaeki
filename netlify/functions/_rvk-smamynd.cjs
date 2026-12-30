'use strict';
// Skjalasafn Reykjavíkur (FotoWeb) skiptir um lykil í …/fotoweb/cache/… slóðunum á 1–2 dögum, svo geymd slóð skilar 404.
// Reglan (sama og á Brunahólfi 18.11.2026): cache-slóð er hvorki send í vafrann né geymd. Smámynd og stór forskoðun
// eru sóttar eftir varanlega infoUrl um teikn-mynd, sem flettir forskoðuninni upp í hvert sinn. (Verkefni 497f67dd.)
// Sama regla vafra-megin: window.RvkSmamynd í js/patches/374-teikning-saekja.js (eldri geymd svör).

const CACHE = /\/fotoweb\/cache\//;
const SAFN = /^https:\/\/skjalasafn\.reykjavik\.is\//;

const slod = (infoUrl, staerd) => '/.netlify/functions/teikn-mynd?staerd=' + staerd + '&url=' + encodeURIComponent(infoUrl);

function blad(x) {
  if (!x || !(CACHE.test(x.thumb || '') || CACHE.test(x.stor || ''))) return x;
  const ok = SAFN.test(x.infoUrl || '');
  const ut = Object.assign({}, x);
  if (CACHE.test(x.thumb || '')) ut.thumb = ok ? slod(x.infoUrl, 400) : null;
  if (CACHE.test(x.stor || '')) ut.stor = ok ? slod(x.infoUrl, 2400) : null;
  return ut;
}

/** Svar með `results` (teikn-listi, hus-upplysingar). Breytir aldrei inntakinu. */
function svar(d) {
  return d && Array.isArray(d.results) ? Object.assign({}, d, { results: d.results.map(blad) }) : d;
}

/** JSON-texti Kjarna sem er sendur áfram: óbreyttur nema hann beri cache-slóð. */
function texti(t) {
  if (!CACHE.test(t || '')) return t;
  try { return JSON.stringify(svar(JSON.parse(t))); } catch (_) { return t; }
}

module.exports = { blad, svar, texti };
