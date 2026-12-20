// stolpi-hratt.cjs — HRÁTT Stólpa-reikningayfirlit fyrir Hreyfingarlista (167), 20.12.2026 (Agnar, beiðni #192/#195:
// "Hráa innsogs yfirlit, td stólpa reikningalistann í heild fyrir 2026 og 2025... bæti Stólpa-listanum 2025/2026
// inn í Hreyfingarlistann").
//
//   Aðeins STJÓRNANDI (rola Admin): óinnskráður 401, önnur rola 403 (sama hlið og bokhald-stolpi.cjs).
//   GET /api/stolpi-hratt?ar=2026  →  { ar, rodir:[{reikn_nr,dags,nafn,kt,upphaed,stada,greitt_dags}], fjoldi, samtals, maelt_at }
//   GET /api/stolpi-hratt (engin ar) → { ar:null, ar_til_boda:[2023,2024,2025,2026], rodir:[], ... } — framendinn velur ár fyrst
//
// AÐEINS LESTUR beint úr stolpi_reikningar (tegund='reikningur') — engin flokkun, engin endurgerð í sölur, ekkert
// skrifað. Þetta er HRÁTT yfirlit til samanburðar/leitar, ekki ritstýranlegt, ekki sama og Bókhald (#bokhalds-yfirlit).
'use strict';
const P = require('./_portal.cjs');
const H = require('./_starfshlid.cjs');
const { sbOll, timeoutInit } = require('./_sl-lestur.cjs');

async function arTilBoda(init) {
  const r = await sbOll('stolpi_reikningar?select=dags&tegund=eq.reikningur&order=dags.desc', init);
  const ar = new Set((r || []).map((x) => String(x.dags || '').slice(0, 4)).filter(Boolean));
  return [...ar].sort().reverse().map(Number);
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: P.secHeaders(), body: '' };
  if (event.httpMethod !== 'GET') return P.json(405, { error: 'Aðeins GET' });
  if (!P.dbReady()) return P.json(503, { error: 'Supabase env vantar' });
  const hver = await H.stjornandi(event);
  if (hver.villa) return hver.villa;
  const init = timeoutInit(7000);
  const ar = (event.queryStringParameters || {}).ar;
  try {
    if (!ar) {
      return P.json(200, { ar: null, ar_til_boda: await arTilBoda(init), rodir: [], fjoldi: 0, samtals: 0, maelt_at: new Date().toISOString() });
    }
    const arN = Number(ar);
    if (!Number.isInteger(arN) || arN < 2000 || arN > 2100) return P.json(400, { error: 'Ógilt ár' });
    const fra = `${arN}-01-01`, til = `${arN + 1}-01-01`;
    const rodir = await sbOll(
      `stolpi_reikningar?select=reikn_nr,dags,nafn,kt,upphaed,stada,greitt_dags&tegund=eq.reikningur&dags=gte.${fra}&dags=lt.${til}&order=dags.desc`,
      init
    );
    const samtals = (rodir || []).reduce((a, r) => a + (Number(r.upphaed) || 0), 0);
    return P.json(200, { ar: arN, rodir: rodir || [], fjoldi: (rodir || []).length, samtals, maelt_at: new Date().toISOString() });
  } catch (e) {
    const m = String((e && e.message) || e);
    console.error('[stolpi-hratt]', m.slice(0, 200));
    return P.json(503, { error: e && e.name === 'TimeoutError' ? 'Stólpa-listinn svaraði of seint — reyndu aftur' : 'Stólpa-listinn ómældur — ' + m });
  }
};
