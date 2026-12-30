// _postur-ut.cjs — póstur sem ÞJÓNNINN sendir sjálfur fer um Gmail (30.12.2026, verk 810f6484).
//
// HVERS VEGNA: aðgangspóstur og vikupóstur Þjónustugáttar og rukkunareftirlitið fóru um /api/email-send (Resend) meðan allur
// annar póstur kerfisins fer um brunaholf /api/gmail-send (síðan 20.07.2026) og lendir í Sent í pósthólfinu. Þetta er sama
// leið fyrir föll sem keyra án vafra (áætluð föll, gatt-admin):
//   · póst-tókinn x-postur-toki (HUB.posturToki(), sá sami og postur-senda.cjs og afgreidsla.cjs nota);
//   · fastur uppruni: tókinn fer aldrei á hýsil sem kemur úr beiðni;
//   · tímamörk, og skýrt svar um hvort pósturinn fór, var hafnað eða er óvíst;
//   · tvísendingarvörn postur-senda (app_kv 'postur_einu_sinni:<sha>', 10 mín): Gmail á engan idempotency-lykil eins og
//     Resend hafði, og áætlað fall getur keyrt tvisvar í röð;
//   · ein lína í Dagbókina (viðtakandi og efni, aldrei meginmál).
//
//   const PU = require('./_postur-ut.cjs');
//   const s = await PU.senda({ to: ['a@b.is'], subject: '…', html: '…' }, { notandi: 'Nafn' });
//   s → { ok, status, hafnad, ovist, tvisending, id, detail }
//     ok          Gmail tók við póstinum (eða nákvæmlega sami póstur fór innan 10 mín: tvisending)
//     hafnad      örugglega EKKI sendur (4xx, pósthólf ótengt, tóki náðist ekki)
//     ovist       tímamörk eða 5xx: pósturinn GÆTI hafa farið; lykillinn stendur svo hann fari ekki tvisvar
//
// SENDANDINN er pósthólfið sjálft. Gmail sendir aðeins frá tengdu hólfi eða aliasi þess, svo gamli Resend-sendandinn
// (noreply@…) á ekki við hér; svar viðtakanda berst í pósthólfið. Engin viðhengi: enginn kallandi þarf þau.
'use strict';
const HUB = require('./hub-adgangar.cjs');
const DAGBOK = require('./_dagbok.cjs');
const TVI = require('./postur-senda.cjs')._tvi;   // ein tvísendingarregla og einn lykill fyrir allan póst sem fer um Gmail

const MARK = 'https://brunaholf.netlify.app/api/gmail-send';
const POSTHOLF = 'eldklar@eldklar.is';
const FRA = 'Slökkvitæki ehf <eldklar@eldklar.is>';
const FRESTUR_MS = 8500;   // sama og gatt-admin „svara-post“: innan 10 s þaks fallanna

// Meginmál beiðninnar til gmail-send. Hreint fall, svo þurrkeyrsla geti lesið nákvæmlega það sem færi.
function beidni(p) {
  p = p || {};
  const to = [].concat(p.to || []).map((x) => String(x == null ? '' : x).trim()).filter(Boolean);
  return { account: String(p.account || POSTHOLF), from: String(p.from || FRA), to, subject: String(p.subject || '').trim(), html: String(p.html || '') };
}

async function skraDagbok(b, opts, utkoma) {
  try {
    const sendur = utkoma.ok, hafnad = utkoma.hafnad;
    await DAGBOK.skra({
      notandi: (opts && opts.notandi) || null, flokkur: 'sent_ut', adgerd: sendur ? 'post_sendur' : (hafnad ? 'post_hafnad' : 'post_ovist'), tafla: 'postur-ut', villa: !sendur,
      lysing: 'Póstur ' + (sendur ? 'sendur' : hafnad ? 'HAFNAÐ (' + utkoma.status + ')' : 'ÓVÍST hvort fór' + (utkoma.status ? ' (' + utkoma.status + ')' : '')) + ' til ' + (b.to[0] || '?') +
        (b.to.length > 1 ? ' +' + (b.to.length - 1) : '') + ': „' + b.subject.slice(0, 90) + '“ (Gmail)',
    });
  } catch (_) { /* Dagbókin má aldrei fella sendingu */ }
}

async function senda(p, opts) {
  opts = opts || {};
  const t0 = opts.t0 || Date.now();
  const b = beidni(p);
  if (!b.to.length || !b.subject) return { ok: false, status: 400, hafnad: true, ovist: false, tvisending: false, id: null, detail: 'Viðtakanda eða efni vantar. Pósturinn var EKKI sendur.' };

  const toki = await HUB.posturToki().catch(() => '');
  if (!toki) {
    const ut = { ok: false, status: 503, hafnad: true, ovist: false, tvisending: false, id: null, detail: 'Náði ekki í póstlykilinn. Pósturinn var EKKI sendur.' };
    await skraDagbok(b, opts, ut);
    return ut;
  }

  const t = await TVI.takaFra(TVI.postLykill(b));
  if (t.tvi) {
    const farinn = t.tvi.stada === 'sendur';
    return { ok: farinn, status: farinn ? 200 : 409, hafnad: false, ovist: !farinn, tvisending: true, id: null,
      detail: farinn ? 'Nákvæmlega sami póstur fór fyrir ' + t.tvi.sek + ' sek. Hann var ekki sendur aftur.'
        : 'Nákvæmlega sami póstur er í sendingu eða óvíst hvort hann fór (' + t.tvi.sek + ' sek. síðan). Hann var EKKI sendur aftur.' };
  }

  // Venjulegur (ref'd) teljari eins og í postur-senda: AbortSignal.timeout heldur ekki ferlinu á lífi.
  const ac = new AbortController();
  const teljari = setTimeout(() => ac.abort(), Math.max(2000, FRESTUR_MS - (Date.now() - t0)));
  let r = null, j = null, kast = null;
  try {
    r = await fetch(MARK, { method: 'POST', signal: ac.signal,
      headers: { [HUB.POSTUR_HAUS]: toki, 'content-type': 'application/json' }, body: JSON.stringify(b) });
    j = await r.json().catch(() => null);
  } catch (e) { kast = e; } finally { clearTimeout(teljari); }

  const status = r ? r.status : 0;
  const sendur = !!r && status >= 200 && status < 300 && !!j && j.ok === true && !j.error;
  const hafnad = !sendur && !!r && ((status >= 400 && status < 500) || !!(j && j.error === 'AUTH_UNAVAILABLE'));
  const detail = sendur ? ''
    : String((j && (j.message || j.error)) || (kast ? (ac.signal.aborted ? 'Póstþjónninn svaraði ekki í tæka tíð' : (kast.message || kast)) : 'HTTP ' + status)).slice(0, 300);
  const ut = { ok: sendur, status, hafnad, ovist: !sendur && !hafnad, tvisending: false, id: (sendur && j.id) || null, detail };
  // sendur → lykillinn stendur; hafnað → laus strax; óvíst → stendur, svo sami póstur fari ekki tvisvar
  await Promise.all([TVI.merkja(t.lykill, sendur ? 'sendur' : (hafnad ? 'hafnad' : 'ovist'), hafnad), skraDagbok(b, opts, ut)]);
  return ut;
}

module.exports = { senda, beidni, MARK, POSTHOLF, FRA, FRESTUR_MS };
