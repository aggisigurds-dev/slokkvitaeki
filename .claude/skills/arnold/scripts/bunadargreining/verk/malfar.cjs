// Orðfar Búnaðargreininga: það sem starfsmaður eða kúnni les á að vera venjuleg íslenska (reglurnar standa í
// references/bunadargreining.md, „Orðfar“). Skilar aðvörunum um lestur.json; stöðvar aldrei vistun.
'use strict';

const LENGD = 240;   // lengri athugasemd er veggur af texta: skipta í fleiri stutt atriði
const ORD = [
  [/yfirlag|sniðmát/i, 'aðferðarorð — segðu hvað var sannreynt („borið saman við teikninguna“) eða slepptu aðferðinni'],
  [/textalag|vigur-?PDF|rasterskönnun/i, 'tækniorð um PDF — „texti teikningarinnar“ eða „skönnuð teikning“'],
  [/(^|\s)dílar?($|[\s.,;)])|hnit |\(\d{3,4}, ?\d{3,4}\)/i, 'hnit og dílar segja lesandanum ekkert — nefndu rýmið'],
  [/\.(py|cjs|json)\b|fyrirtaeki_id|skrad_taeki|nytt:|urelt|teikn-listi|afkoda|cv2/i, 'skráar-, töflu- eða breytuheiti á ekki heima í texta'],
  [/tvítaln|Nýtt-merki|teikningaborð/i, 'innra orðfæri appsins — „svo ekkert teljist tvisvar“, „nýtt merki á Teikningu“'],
  [/kraftan /i, 'stafsetningarvilla: „krafan“'],
  [/andyri/i, 'stafsetningarvilla: „anddyri“'],
  [/Þverar gang/i, 'stafsetningarvilla: „þvergangur“'],
];

// Allir textar í lestur.json sem einhver les, með staðsetningu svo auðvelt sé að laga.
function textar(L) {
  const ut = [];
  const baeta = (hvar, s) => { if (typeof s === 'string' && s.trim()) ut.push([hvar, s]); };
  ((L && L.athugasemdir) || []).forEach((a, i) => baeta('athugasemdir[' + i + ']', a));
  ((L && L.items) || []).forEach((t, i) => { baeta('items[' + i + '].stadur', t && t.stadur); baeta('items[' + i + '].tegund', t && t.tegund); });
  ((L && L.heimildir) || []).forEach((h, i) => { baeta('heimildir[' + i + '].titill', h && h.titill); baeta('heimildir[' + i + '].athugasemd', h && h.athugasemd); });
  return ut;
}

function ordfar(L) {
  const ut = [];
  for (const [hvar, s] of textar(L)) {
    for (const [mynstur, rad] of ORD) {
      const m = mynstur.exec(s);
      if (m) ut.push(hvar + ': „' + m[0].trim() + '“ — ' + rad);
    }
    if (/^athugasemdir/.test(hvar) && s.length > LENGD) ut.push(hvar + ': ' + s.length + ' stafir — skiptu í fleiri stutt atriði');
  }
  return ut;
}

module.exports = { ordfar, LENGD };
