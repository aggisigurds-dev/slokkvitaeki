// sms-sjalfvirkt-cron.cjs — dagleg sjálfvirk SMS-áminning um tilbúin tæki.
//
// Áætlað kl. 10:00 skv. netlify.toml [functions."sms-sjalfvirkt-cron"] (UTC = Ísland allt árið).
// Sendir AÐEINS ef kveikt er á sjálfvirkni í stillingum (stillingar.sms.sjalfvirkt.virkt, sjálfgefið
// slökkt) og Twilio er stillt á þjóni. Allar reglur og tvísendingarvarnir eru í _sms-sjalfvirkt.cjs.
// Aðeins keyrt á PRODUCTION (áætlanir keyra ekki á deploy-previews).
const K = require('./_sms-sjalfvirkt.cjs');
const { skra } = require('./_keyrsluskra.cjs');

exports.handler = async () => {
  const started_at = new Date().toISOString();
  try {
    const u = await K.keyra({ commit: true });
    console.log('[sms-sjalfvirkt-cron]', JSON.stringify({
      virkt: u.stillingar.virkt, aaetlad: u.aaetlad.length, send: u.send, mistokst: u.mistokst, stodvad: u.stodvad,
    }));
    // Slökkt sending er eðlileg staða; sending sem mistókst eða stöðvaðist í miðju kafi er það ekki.
    await skra('sms-sjalfvirkt-cron', { status: u.stillingar.virkt && (u.mistokst.length || u.stodvad) ? 'warn' : 'success', started_at,
      detail: !u.stillingar.virkt ? 'slökkt í stillingum' : u.send.length + ' send, ' + u.mistokst.length + ' mistókust' + (u.stodvad ? ' · stöðvað: ' + u.stodvad : '') });
    return { statusCode: 200, body: JSON.stringify({ ok: true, send: u.send.length, mistokst: u.mistokst.length, stodvad: u.stodvad }) };
  } catch (e) {
    console.error('[sms-sjalfvirkt-cron] villa', e);
    await skra('sms-sjalfvirkt-cron', { status: 'error', detail: String((e && e.message) || e), started_at });
    return { statusCode: 500, body: JSON.stringify({ error: String((e && e.message) || e) }) };
  }
};
