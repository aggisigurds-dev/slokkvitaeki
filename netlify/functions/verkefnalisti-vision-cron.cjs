// verkefnalisti-vision-cron.js — sjálfvirk myndlýsing á Verkefnalistanum.
//
// Keyrt á 15 mín fresti skv. netlify.toml [functions."verkefnalisti-vision-cron"].
// Kallar á /api/verkefnalisti-vision í sópunar-ham: finnur OPIN verk sem eiga
// límda skjámynd en enga lýsingu og skrifar hana í claude_notes.
//
// Hitt fallið er BAKGRUNNSFALL og svarar 202 samstundis — þetta kall bíður því
// ekki eftir vinnunni og útkoman sést í loggi verkefnalisti-vision-background.
// 10 verk á ~25 s hvert = ~4 mín, vel innan bæði 15-mín þaks fallsins og
// 15-mín bilsins milli keyrslna, svo tvær sópanir skarast ekki.
//
// Þetta er ástæðan fyrir því að ENGA breytingu þarf á brunaholf-framendanum —
// mynd sem límd er inn fær lýsingu af sjálfu sér innan stundarfjórðungs. Vilji
// maður hana samstundis við upload kallar framendinn beint á
// POST /api/verkefnalisti-vision með { id }.
//
// Aðeins keyrt á PRODUCTION (áætlanir keyra ekki á deploy-previews).

const HUB = require('./hub-adgangar.cjs');
const { skra } = require('./_keyrsluskra.cjs');

const skraKeyrslu = (villa, started_at) => skra('verkefnalisti-vision-cron', { status: villa ? 'error' : 'success', detail: villa || 'sópun ræst', started_at, sjaldan: 6 });

exports.handler = async () => {
  const started_at = new Date().toISOString();
  const base = (process.env.URL || process.env.DEPLOY_PRIME_URL || 'https://slokkvitaeki.netlify.app').replace(/\/+$/, '');
  try {
    // Hitt fallið krefst starfsmanns eða innri tóka. Það svarar 202 hvort sem er, svo vanti tókann segjum við það hér.
    const innri = await HUB.innriHausar();
    if (!Object.keys(innri).length) console.error('[verkefnalisti-vision-cron] enginn innri tóki — sópuninni verður hafnað');
    const r = await fetch(base + '/api/verkefnalisti-vision', {
      method: 'POST',
      // x-eldklar-key: innri keðja virkar áfram þegar EDGE_SHARED_KEY-gátt er virkjuð.
      headers: { 'Content-Type': 'application/json', 'x-eldklar-key': process.env.EDGE_SHARED_KEY || '', ...innri },
      body: JSON.stringify({ limit: 10 }),
    });
    // 202 = bakgrunnsvinnan er ræst. Ekkert nýtilegt er í svarbúknum.
    console.log('[verkefnalisti-vision-cron] ræst, HTTP', r.status);
    await skraKeyrslu(!Object.keys(innri).length ? 'enginn innri tóki — sópuninni er hafnað' : r.ok ? '' : 'sópunin fór ekki af stað: HTTP ' + r.status, started_at);
    return { statusCode: 200, body: JSON.stringify({ ok: true, ranAt: new Date().toISOString(), starta: r.status }) };
  } catch (e) {
    console.error('[verkefnalisti-vision-cron] error', e);
    await skraKeyrslu(String(e.message || e), started_at);
    return { statusCode: 500, body: JSON.stringify({ error: String(e.message || e) }) };
  }
};
