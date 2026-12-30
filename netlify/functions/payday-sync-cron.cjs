// payday-sync-cron.js — dagleg sjálfvirk greiðslu-samstilling úr Payday.
//
// Áætlað kl. 10:00 að morgni skv. netlify.toml [functions."payday-sync-cron"]
// (cron er í UTC; Ísland = UTC allt árið, svo 10:00 UTC = 10:00 að staðartíma).
//
// Kallar einfaldlega á /api/payday-sync-paid (non-dry) — NÁKVÆMLEGA sama vinnan
// og 🔄 „Athuga greiðslur í Payday" takkinn á Kröfu yfirlit gerir: finnur greidda
// reikninga í Payday og setur solur.paid_at → greiddar kröfur færast sjálfkrafa í
// „Greiddar". Aðeins keyrt á PRODUCTION (áætlanir keyra ekki á deploy-previews).

require('./_bh-toki.cjs'); // lota 13: köll á föll Brunahólfs fá tíma-tóka (x-hub-toki)
const HUB = require('./hub-adgangar.cjs'); // lota 13: innri tóki (x-sl-toki) á sendiföll þessa vefs
const PU = require('./_postur-ut.cjs');    // 30.12.2026: eftirlitspósturinn fer um Gmail (brunaholf /api/gmail-send), ekki Resend
exports.handler = async () => {
  const base = (process.env.URL || process.env.DEPLOY_PRIME_URL || 'https://slokkvitaeki.netlify.app').replace(/\/+$/, '');
  try {
    const r = await fetch(base + '/api/payday-sync-paid', {
      method: 'POST',
      // x-eldklar-key: innri keðja virkar áfram þegar EDGE_SHARED_KEY-gátt er virkjuð.
      headers: { 'Content-Type': 'application/json', 'x-eldklar-key': process.env.EDGE_SHARED_KEY || '', ...(await HUB.innriHausar()) },
      body: '{}',
    });
    const data = await r.json().catch(() => ({ error: 'Ógilt svar (HTTP ' + r.status + ')' }));
    console.log('[payday-sync-cron]', r.status, JSON.stringify(data));
    // 2026-07-10: uppfæra líka Payday-spegilinn (payday_invoices_slokk) svo
    // Payday-númerin í „Fyrri viðskipti" séu alltaf fersk (síðustu ~180 dagar;
    // eldri raðir standa — allt sagan sótt einu sinni með ?all=1).
    let mirror = null;
    try {
      const m = await fetch(base + '/api/payday-pull-slokk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-eldklar-key': process.env.EDGE_SHARED_KEY || '', ...(await HUB.innriHausar()) },
        body: '{}',
      });
      mirror = await m.json().catch(() => ({ error: 'Ógilt svar (HTTP ' + m.status + ')' }));
      console.log('[payday-sync-cron] mirror', m.status, JSON.stringify(mirror));
    } catch (e2) { console.error('[payday-sync-cron] mirror error', e2); }

    // ── Rukkunar-eftirlit (2026-08-13, sjá docs/RUKKUNARKEDJAN.md) ───────────
    // rukkun_eftirlit() í gagnagrunninum skilar 8 gátlistum sem eiga ALLIR að
    // vera tómir/0: númeraárekstrar (skjöl + sölur), rukkað-ekki-final, void
    // sem fékk greiðslu, byte-eins tvítök, rukkað án kt, rukkað án netfangs,
    // félög án afhendingarleiðar. Frávik → póstur á Agnar. Villa í eftirlitinu
    // sjálfu fellir ALDREI greiðslusamstillinguna (try/catch, best-effort).
    let eftirlit = null;
    let eftirlitTegund = 'gamli';
    let posturBrast = false;   // eftirlitspósturinn fór ekki: sést í automation_runs (detail), fellir aldrei samstillinguna
    try {
      const SB = process.env.SUPABASE_URL, SKEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const sbH = { apikey: SKEY, Authorization: 'Bearer ' + SKEY, 'Content-Type': 'application/json' };
      // 18.10.2026 (Agnar: „Fæ þetta bara alltaf. Fullt gamallt bull. Veit ekki hvað er nýtt"): pósturinn berst nú saman við síðasta
      // samanburð (app_kv.rukkun_eftirlit_sidast) og segir aðeins frá NÝJUM fráviksatriðum. rukkun_eftirlit_allt() skilar öllum atriðum
      // (rukkun_eftirlit() aðeins 8 óröðuðum). Bregðist eitthvað hér er gamla leiðin (full póstur) notuð — aldrei þögn vegna villu.
      let er = await fetch(SB + '/rest/v1/rpc/rukkun_eftirlit_allt', { method: 'POST', headers: sbH, body: '{}' });
      let allt = er.ok;
      if (!allt) er = await fetch(SB + '/rest/v1/rpc/rukkun_eftirlit', { method: 'POST', headers: sbH, body: '{}' });
      eftirlit = await er.json().catch(() => null);
      const sendaPost = async (efni, html) => {
        const dagsIso = new Date().toISOString().slice(0, 10);
        try {
          // 30.12.2026 (verk 810f6484): var /api/email-send (Resend, sendandi onboarding@resend.dev). Nú sama leið og annar póstur
          // kerfisins: brunaholf /api/gmail-send úr eldklar@eldklar.is (_postur-ut.cjs). Sami viðtakandi, sama efni, sami texti.
          const s = await PU.senda({ to: ['aggisigurds@gmail.com'], subject: efni, html });
          // Staðan og svartextinn fara í loggið. Eftirlitið fellir aldrei greiðslusamstillinguna.
          // Tvíkeyrsla á sömu mínútu: hin keyrslan er með sama póst í sendingu og segir sjálf frá útkomunni. Samanburðurinn bíður hennar.
          if (!s.ok && s.tvisending) { console.warn('[payday-sync-cron] eftirlit-póstur: sami póstur er þegar í sendingu hjá annarri keyrslu', dagsIso); return false; }
          if (!s.ok) { posturBrast = true; console.error('[payday-sync-cron] eftirlit-póstur ' + (s.ovist ? 'ÓVÍST hvort fór' : 'HAFNAÐ'), s.status, String(s.detail || '').slice(0, 500)); return false; }
          console.log('[payday-sync-cron] eftirlit-póstur sendur', s.status, dagsIso, s.tvisending ? '(sami póstur var þegar farinn)' : '');
          return true;
        } catch (e4) { posturBrast = true; console.error('[payday-sync-cron] eftirlit-póstur brást', e4); return false; }
      };
      if (eftirlit && allt) {
        let prev = null, prevOk = false;
        try {
          const p0 = await fetch(SB + '/rest/v1/app_kv?key=eq.rukkun_eftirlit_sidast&select=value', { headers: sbH });
          if (p0.ok) { const rows = await p0.json(); prev = (rows && rows[0] && rows[0].value) || null; prevOk = true; }
        } catch (e6) { console.error('[payday-sync-cron] eftirlit: gat ekki lesið síðasta samanburð', e6); }
        if (prevOk) {
          const K = require('./_rukkun-eftirlit-diff.cjs');
          const nu = new Date();
          const cur = K.mynd(eftirlit);
          const post = K.buaTilPost(prev, cur, nu, { vikulegt: nu.getUTCDay() === 1 && nu.getUTCHours() < 12 });
          eftirlitTegund = post.tegund;
          // Síðasti samanburður er aðeins uppfærður þegar pósturinn komst til skila (eða þarf engan) — annars birtast nýju
          // atriðin aftur í næstu keyrslu í stað þess að tapast.
          const skilad = post.senda ? await sendaPost(post.efni, post.html) : true;
          if (skilad) {
            try {
              await fetch(SB + '/rest/v1/app_kv?on_conflict=key', {
                method: 'POST',
                headers: Object.assign({}, sbH, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
                body: JSON.stringify([{ key: 'rukkun_eftirlit_sidast', value: { t: nu.getTime(), lyklar: cur.lyklar, lysing: cur.lysing, tolur: cur.tolur }, updated_at: nu.toISOString() }]),
              });
            } catch (e7) { console.error('[payday-sync-cron] eftirlit: gat ekki vistað samanburð', e7); }
          }
          console.log('[payday-sync-cron] eftirlit', post.tegund, post.senda ? '(póstur)' : '(enginn póstur)');
          eftirlit = null; // gamla leiðin hér að neðan á ekki að keyra
        }
      }
      if (eftirlit) {
        // ── Gamla leiðin (fallbak): fullur póstur með öllum frávikum, eins og fyrir 18.10.2026 ─────────────────────────────
        const issues = [];
        const lst = (k) => {
          const v = eftirlit[k];
          if (v && Array.isArray(v.daemi)) return { alls: Number(v.alls) || v.daemi.length, daemi: v.daemi };
          if (Array.isArray(v)) return { alls: v.length, daemi: v };
          return { alls: 0, daemi: [] };
        };
        const tala = (l) => l.alls + (l.alls > l.daemi.length ? ' (sýni ' + l.daemi.length + ')' : '');
        const push = (l, merki, heiti, fmt) => { if (l.alls > 0) issues.push(merki + ' ' + heiti + ': ' + tala(l) + ' — ' + l.daemi.map(fmt).join(', ')); };
        push(lst('doc_nr_a_fleiri_felog'), '🔴', 'Reikningsnúmer á FLEIRI en eitt félag (rangt-PDF hætta)', x => x.invoice_number + ' (' + x.felog + ' félög)');
        push(lst('tvinotud_num'), '🔴', 'Tvínotuð sölunúmer', x => x.num);
        push(lst('rukkad_ekki_final'), '🟡', 'Rukkað en ekki final', x => x.num + ' (' + x.status + ')');
        push(lst('void_greitt'), '🔴', 'Void-sala fékk greiðslu', x => x.num);
        push(lst('byte_eins_tvitok'), '🟡', 'Byte-eins tvítök enn virk', x => x.num_a + '/' + x.num_b + ' ' + x.customer_nafn);
        if (Number(eftirlit.rukkad_an_kt) > 0) issues.push('🟡 Rukkað án customer_base_id: ' + eftirlit.rukkad_an_kt + ' sölur');
        push(lst('rukkad_an_netfangs'), '🟡', 'Rukkað á félag án netfangs', x => x.num);
        if (Number(eftirlit.felog_an_afhendingar) > 0) issues.push('⚪ Félög í þjónustu án payday_delivery: ' + eftirlit.felog_an_afhendingar);
        push(lst('greitt_sidar_gamalt'), '🟡', '„Greitt síðar" eldra en 14 daga (óútkljáð uppgjör)', x => x.num + ' ' + (x.customer_nafn || '') + ' (' + x.dagar + 'd)');
        push(lst('sott_ekki_final'), '🔴', 'Sótt verk með sölu sem er EKKI final', x => x.verk + ' → ' + x.sala + ' (' + x.status + ')');
        if (issues.length) {
          console.warn('[payday-sync-cron] eftirlit frávik (gamla leiðin):', issues.length);
          // 18.09.2026: efnislínan er NOTANDATEXTI — dagsetningin birtist DD/MM/YYYY (../brunaholf/docs/DAGSETNINGAR.md).
          const dagsIso = new Date().toISOString().slice(0, 10);
          const dagsBirt = dagsIso.slice(8, 10) + '/' + dagsIso.slice(5, 7) + '/' + dagsIso.slice(0, 4);
          await sendaPost('⚠ Rukkunar-eftirlit: ' + issues.length + ' frávik (' + dagsBirt + ')',
            '<h3>Rukkunar-eftirlit Slökkvitækja</h3><ul>' + issues.map(i => '<li>' + i + '</li>').join('') + '</ul>'
            + '<p style="color:#64748b;font-size:12px">Full sundurliðun: SELECT jsonb_pretty(rukkun_eftirlit()); — sjá docs/RUKKUNARKEDJAN.md í slokkvitaeki-repo.</p>');
        }
      }
    } catch (e3) { console.error('[payday-sync-cron] eftirlit error', e3); }

    // 21.09.2026 (uttekt): her stod `ok: true` ohad svarinu. Rynni Payday-lykill ut svaradi payday-sync-paid 500,
    // keyrslan sagdi samt 'tokst' og solur.paid_at uppfaerdist ekki dogum saman - greiddar krofur satu i Ogreitt.
    // Nu er svarid lesid, keyrslan skrad i automation_runs (dagleg heilsa les thadan) og stodukodinn segir satt.
    const syncOk = !!(r.ok && data && !data.error);
    const mirrorOk = !!(mirror && !mirror.error);
    try {
      await fetch(process.env.SUPABASE_URL + '/rest/v1/automation_runs', {
        method: 'POST',
        headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify([{ job_name: 'payday-sync-cron', status: syncOk && mirrorOk ? 'success' : 'error', source: 'netlify:slokkvitaeki',
          detail: (syncOk ? 'greidslur OK' : 'greidslur BRUGDUST: ' + String((data && data.error) || ('HTTP ' + r.status)).slice(0, 160)) + ' | ' + (mirrorOk ? 'spegill OK' : 'spegill BRAST: ' + String((mirror && mirror.error) || 'ekkert svar').slice(0, 120)) + ' | eftirlit: ' + eftirlitTegund + (posturBrast ? ' · pósturinn fór ekki' : ''),
          started_at: new Date().toISOString(), finished_at: new Date().toISOString() }]),
      });
    } catch (e5) { console.error('[payday-sync-cron] automation_runs skraning brast', e5); }
    return { statusCode: syncOk ? 200 : 502, body: JSON.stringify({ ok: syncOk, mirror_ok: mirrorOk, ranAt: new Date().toISOString(), result: data, mirror, eftirlit }) };
  } catch (e) {
    console.error('[payday-sync-cron] error', e);
    return { statusCode: 500, body: JSON.stringify({ error: String(e.message || e) }) };
  }
};
