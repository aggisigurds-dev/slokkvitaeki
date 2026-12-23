// _bord-sundurlidun.cjs — hrein föll fyrir sundurliðunina á Þjónustuborðinu (23.11.2026). Ekkert net, engin túlkun.
//
// Agnar (23.11): „það opnist sundurliðun á flestum samantektunum sem borðið sýnir". Hver sundurliðun birtir það sem er á BAK við töluna
// með SÖMU skilyrðum og talan sjálf (yfirsyn.cjs fyrir röndina, _einkaritari-stadreyndir.cjs fyrir Einkaritarann) — engar nýjar reglur.
// Röðin er alltaf: stærstu fyrst (kr), og „n" og „kr" eru fyrir ALLT mengið, ekki aðeins raðirnar sem eru sýndar.
// Sundurliðunin á MÁ bera nöfn kúnna (innskráð borð Agnars/Annþórs, sama aðgangsregla og yfirsyn.cjs); kennitölur og netföng eru felld úr nöfnum.
'use strict';

const DAGUR = 86400000;
const HAMARK = 8;                      // stærstu raðir sem eru sýndar í hverjum hluta

const kr = (v) => Math.round(Number(v) || 0);
const dagur = (x) => String(x || '').slice(0, 10);
const dagarFra = (d, idag) => (d ? Math.floor((Date.parse(dagur(idag)) - Date.parse(dagur(d))) / DAGUR) : null);
const summa = (l, f) => l.reduce((a, r) => a + kr(f(r)), 0);

// Nafn kúnna: aldrei kennitala eða netfang í svarinu (sama regla og hylja() í Einkaritaranum).
function nafn(t) {
  return String(t || '').replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').replace(/\b\d{6}-?\d{4}\b/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

// Hluti = { n, kr, rod[] }: n og kr fyrir allt mengið, rod = stærstu HAMARK raðir (kr, svo nr).
function hluti(rader, hamark) {
  const l = (rader || []).slice().sort((a, b) => b.kr - a.kr || String(a.nr).localeCompare(String(b.nr)));
  return { n: l.length, kr: summa(l, (r) => r.kr), rod: l.slice(0, hamark || HAMARK) };
}

// ── Á leiðinni inn ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Slökkvitæki: osent = v_krafa_ekki_send_adgerd, ogreitt/a_bid = v_krafa_ogreidd (flokkur innheimta / a_bid) — eins og krofurSl() í yfirsyn.cjs.
function slLeid(osent, ogreidd) {
  const rad = (r) => ({ nr: r.num || (r.id != null ? String(r.id) : ''), kunni: nafn(r.customer_nafn), kr: kr(r.samtals), dagar: r.dagar == null ? null : Number(r.dagar) });
  const inn = (ogreidd || []).filter((r) => r.flokkur === 'innheimta').map(rad);
  const bid = (ogreidd || []).filter((r) => r.flokkur === 'a_bid').map(rad);
  return {
    osent: hluti((osent || []).map(rad)),
    ogreitt: hluti(inn),
    eldri45: hluti(inn.filter((r) => (r.dagar || 0) > 45)),
    a_bid: hluti(bid),
  };
}

// Brunahólf: tier1 = ógreitt (aðeins ekki faldar/kláraðar — eins og samtala Kröfu yfirlits), tier2 = ósent (drög). Aldur = dagar frá gjalddaga.
function bhLeid(tier1, tier2, idag) {
  const ogr = [];
  ((tier1 && tier1.debtors) || []).forEach((db) => (db.invoices || []).forEach((i) => { if (!i.hidden && !i.done) ogr.push(i); }));
  const radOgr = (i) => ({ nr: 'R-' + (i.tilvisun || ''), kunni: nafn(i.customer), kr: kr(i.amount), dagar: dagarFra(i.gjalddagi, idag) });
  const ogrRod = ogr.map(radOgr);
  const osent = [];
  ((tier2 && tier2.debtors) || []).forEach((db) => (db.invoices || []).forEach((i) => { if (!i.hidden && !i.done) osent.push({ nr: nafn(i.worksite) || 'drög', kunni: nafn(i.customer), kr: kr(i.amount), dagar: null }); }));
  return {
    // n og kr ógreitt/ósent eru EINS og tölurnar á flísinni (Kröfu yfirlit tier1/tier2 samtölur) — raðirnar eru sýnin
    osent: { ...hluti(osent), n: Number(tier2 && tier2.n) || 0, kr: kr(tier2 && tier2.total) },
    ogreitt: { ...hluti(ogrRod), n: Number(tier1 && tier1.n) || 0, kr: kr(tier1 && tier1.total) },
    eldri45: hluti(ogrRod.filter((r) => (r.dagar || 0) > 45)),
  };
}

// ── Ósótt tæki ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Eins og osott() í yfirsyn.cjs: verkbeidnir status=ready, ekki eyddar; aldur frá klart_at, annars innlögn/skráningu.
function osott(rader, idag) {
  const l = (rader || []).map((r) => ({ nr: r.num || String(r.id), kunni: nafn(r.customer), kr: kr(r.verd), dagar: dagarFra(r.klart_at || r.dropoff || r.created_at, idag) }));
  const fl = (f) => { const x = l.filter(f); return { n: x.length, kr: summa(x, (r) => r.kr) }; };
  const med = (r) => r.dagar != null;
  return {
    n: l.length, kr: summa(l, (r) => r.kr),
    aldur: { d0_7: fl((r) => med(r) && r.dagar <= 7), d8_30: fl((r) => med(r) && r.dagar > 7 && r.dagar <= 30), yfir30: fl((r) => med(r) && r.dagar > 30), othekkt: fl((r) => !med(r)) },
    elstu: l.filter(med).sort((a, b) => b.dagar - a.dagar || b.kr - a.kr).slice(0, HAMARK),
  };
}

// ── Einkaritarinn: Greitt / Kröfur sendar síðustu 7 daga ─────────────────────────────────────────────────────────────────────────
// Sömu síur og greitt()/sendar() í _einkaritari-stadreyndir.cjs (SL: greitt_med=reikningur, ekki void, ekki kredit; BH: Payday PAID).
function ekGreitt(sl, bh) {
  const s = (sl || []).filter((x) => x.greitt_med === 'reikningur' && x.status !== 'void' && !x.is_credit)
    .map((x) => ({ nr: x.num || '', kunni: nafn(x.customer_nafn), kr: kr(x.samtals), dags: dagur(x.paid_at) }));
  const b = (bh || []).map((x) => ({ nr: 'R-' + (x.tilvisun || ''), kunni: nafn(x.customer_name), kr: kr(x.upphaed_total), dags: dagur(x.greidsla_date) }));
  return { sl: hluti(s, 15), bh: hluti(b, 15) };
}
function ekSendar(sl, bh) {
  const s = (sl || []).map((x) => ({ nr: x.num || '', kunni: nafn(x.customer_nafn), kr: kr(x.samtals), dags: dagur(x.krafa_sent_at) }));
  const b = (bh || []).map((x) => ({ nr: 'R-' + (x.tilvisun || ''), kunni: nafn(x.customer_name), kr: kr(x.upphaed_total), dags: dagur(x.utgafudagur) }));
  return { sl: hluti(s, 15), bh: hluti(b, 15) };
}

// nu-viðfangið (sama stund og Einkaritarinn skrifaði tölurnar): ISO-dagsetning, ekki eldri en 3 sólarhringa og ekki í framtíðinni; annars núna.
function nuUrVidfangi(s, nuMs) {
  const t = Date.parse(String(s || ''));
  const nu = Number.isFinite(nuMs) ? nuMs : Date.now();
  return Number.isFinite(t) && t <= nu + 60000 && t >= nu - 3 * DAGUR ? t : nu;
}

module.exports = { HAMARK, nafn, hluti, slLeid, bhLeid, osott, ekGreitt, ekSendar, nuUrVidfangi, dagarFra };
