'use strict';
// Grunnvaktin (24.12.2026). Gagnagrunnurinn lá niðri aðfaranótt 24.12 og enginn fékk að vita það: heilsupósturinn (daily-health) les
// Gmail-lykilinn úr sama grunni og þegir einmitt þegar grunnurinn er niðri. Þessi vakt sendir beint um Resend og þarf grunninn hvergi.
// Áætlun: netlify.toml (15 mín.). Útfall sem varir skemur en það getur sloppið á milli mælinga.
const G = require('./_grunnvakt.cjs');
const { skra } = require('./_keyrsluskra.cjs');

const BLOKK_MS = 3 * 3600000;   // einn póstur á þriggja tíma fresti meðan sama útfall varir
const HTML = '<p>Kerfið svaraði ekki í tveimur mælingum í röð. Appið virkar þá ekki rétt á meðan.</p>' +
  '<p>Staða þjónustanna: <a href="https://status.supabase.com">status.supabase.com</a> og <a href="https://www.netlifystatus.com">netlifystatus.com</a></p>' +
  '<p>Lagist þetta ekki sjálft á nokkrum mínútum: Supabase → Project Settings → General → Restart project.</p>';

// Sami póstur og sami lykill innan blokkar: Resend sendir hann aðeins einu sinni (lykill lifir í 24 klst.). 409 = þegar farinn eða á leiðinni.
function postur(nidri, nu) {
  return {
    lykill: 'grunnvakt-' + nidri.map((x) => x.replace(/[^A-Za-z]/g, '')).join('-') + '-' + Math.floor(nu / BLOKK_MS),
    efni: { from: 'onboarding@resend.dev', to: ['aggisigurds@gmail.com'], subject: nidri.join(' og ') + ' svarar ekki', html: HTML },
  };
}
async function senda({ lykill, efni }, apiKey) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(6000),
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Idempotency-Key': lykill }, body: JSON.stringify(efni),
  });
  return r.ok || r.status === 409;
}

// 30 sek. þak áætlaðra falla: 7 + 4 + 7 + 6 = 24 sek. í versta falli.
async function vakta({ env = process.env, nu = Date.now(), maelir, sofa, sendir = senda, skrair = skra, segja = (l) => console.log('[grunnvakt]', l) } = {}) {
  const st = { url: env.SUPABASE_URL, lykill: env.SUPABASE_SERVICE_ROLE_KEY };
  if (!st.url || !st.lykill) throw new Error('SUPABASE_URL eða SUPABASE_SERVICE_ROLE_KEY vantar í Netlify env');
  const nidri = await G.tvimaela(st, { timi: 7000, bid: 4000, maelir, sofa, segja });
  if (!nidri.length) {
    await skrair('grunnvakt', { started_at: new Date(nu).toISOString(), detail: 'Grunnur og báðir vefir svara', sjaldan: 6 });
    return { nidri, sent: false };
  }
  const key = String(env.RESEND_API_KEY || '').trim();
  const sent = key ? await sendir(postur(nidri, nu), key) : false;
  segja(nidri.join(' og ') + ' svarar ekki · póstur ' + (sent ? 'farinn' : 'FÓR EKKI'));
  return { nidri, sent };
}
exports.vakta = vakta;
exports.postur = postur;
exports.handler = async () => {
  try {
    const ut = await vakta();
    return { statusCode: ut.nidri.length && !ut.sent ? 500 : 200, body: JSON.stringify(ut) };
  } catch (e) {
    console.error('[grunnvakt]', String((e && e.message) || e));
    return { statusCode: 500, body: '{"ok":false}' };
  }
};
