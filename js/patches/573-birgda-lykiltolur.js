/* === LYKILTÖLUR BIRGÐA (573, 16.12.2026, verk 0796545f) — lagervirði, álagning og bundið fé efst í Birgðum ==========
 *
 * Reiknað úr sömu röðum og listinn (36) — engin aukasókn, svo spjaldið birtist í sömu teikningu og listinn.
 * Aðeins söluvörur (vorur, með Brunakerfi). Neikvætt magn og ótalið telst ekki til virðis.
 * Kaupverð sem eru OKKAR ágiskun (kostnadarverd_aaetlun) eru talin í lagervirði en sögð sérstaklega, og álagningin
 * er reiknuð ÁN þeirra — flokksmeðaltal sem kaupverð gefur ranga framlegð.
 * „Bundið fé": vörur á lager sem ekkert hefur selst af í 90 daga, á kaupverði.
 * BirgdaLykiltolur.reikna(items, nuMs) · .passar(item, lykill, nuMs) · .html(r, valinn)
 * ================================================================================================================== */
(() => {
  if (window.BirgdaLykiltolur) return;
  const DAGAR = 90;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const thus = (n) => { const s = String(Math.abs(Math.round(n))); return (n < 0 ? '−' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const kr = (n) => thus(n) + ' kr';
  const millj = (n) => (Math.abs(n) >= 1e6 ? (Math.round(n / 1e5) / 10).toFixed(1).replace('.', ',') + ' m.kr' : kr(n));

  const kv = (i) => (Number(i.verd_an_vsk) > 0 ? Number(i.verd_an_vsk) : null);
  const sv = (i) => (Number(i.sv) > 0 ? Number(i.sv) : null);
  const stk = (i) => (i.magn != null && Number(i.magn) > 0 ? Number(i.magn) : 0);
  const gisk = (i) => !!i.kvAaetlun && kv(i) != null;
  const stendur = (i, nu) => stk(i) > 0 && (!i.sidast || new Date(i.sidast).getTime() < nu - DAGAR * 864e5);
  // Virðið sem röðun „bundins fjár" notar: kaupverð, annars söluverð (svo vara án kaupverðs hverfi ekki neðst).
  const virdi = (i) => stk(i) * (kv(i) != null ? kv(i) : sv(i) || 0);

  function passar(i, lykill, nu) {
    if (i.uppruni !== 'vorur') return false;
    if (lykill === 'ankv') return stk(i) > 0 && kv(i) == null;
    if (lykill === 'giskhaerra') return gisk(i) && sv(i) != null && kv(i) > sv(i);
    if (lykill === 'bundid') return stendur(i, nu);
    return false;
  }

  function reikna(items, nu) {
    const r = { aLager: 0, virdiKv: 0, virdiGisk: 0, nGisk: 0, virdiSv: 0, anKv: 0, anKvSv: 0, alagning: null, nAlagning: 0,
      giskHaerra: 0, bundid: 0, bundidVirdi: 0, bundidAnKv: 0, neikvaed: 0, otaldar: 0 };
    let kvSum = 0, svSum = 0;
    for (const i of items) {
      if (i.uppruni !== 'vorur') continue;
      if (i.magn == null) r.otaldar++;
      else if (Number(i.magn) < 0) r.neikvaed++;
      if (gisk(i) && sv(i) != null && kv(i) > sv(i)) r.giskHaerra++;
      const n = stk(i);
      if (!n) continue;
      r.aLager++;
      if (sv(i) != null) r.virdiSv += n * sv(i);
      if (kv(i) != null) {
        r.virdiKv += n * kv(i);
        if (gisk(i)) { r.virdiGisk += n * kv(i); r.nGisk++; }
      } else { r.anKv++; r.anKvSv += n * (sv(i) || 0); }
      if (!gisk(i) && kv(i) != null && sv(i) != null) { kvSum += n * kv(i); svSum += n * sv(i); r.nAlagning++; }
      if (stendur(i, nu)) { r.bundid++; if (kv(i) != null) r.bundidVirdi += n * kv(i); else r.bundidAnKv++; }
    }
    if (kvSum > 0) r.alagning = (svSum - kvSum) / kvSum;
    return r;
  }

  // Reitirnir: smellanlegir þegar þeir sía listann (aria-pressed), annars kyrrir.
  function html(r, valinn, seltVantar) {
    const reitur = (merki, gildi, undir, lykill, virkur) => {
      const inni = `<span>${merki}</span><b>${gildi}</b><i>${undir}</i>`;
      return lykill && virkur
        ? `<button type="button" class="stk-lyk stk-lyk--smellur" data-lyk="${lykill}" aria-pressed="${valinn === lykill}" onclick="window.Stock._setLykil('${lykill}')">${inni}</button>`
        : `<div class="stk-lyk">${inni}</div>`;
    };
    const giskUndir = r.nGisk ? `þar af ${millj(r.virdiGisk)} giskað kaupverð (${r.nGisk})` : 'öll kaupverð skráð';
    return `<div class="stk-lyklar">
      ${reitur('Lagervirði · kaupverð', millj(r.virdiKv), giskUndir)}
      ${reitur('Lagervirði · söluverð', millj(r.virdiSv), `án VSK · ${r.aLager} vörur á lager`)}
      ${reitur('Meðalálagning', r.alagning == null ? '—' : Math.round(r.alagning * 100) + ' %', r.nAlagning ? `${r.nAlagning} vörur, giskuð verð ekki með` : 'ekkert staðfest kaupverð á lager')}
      ${reitur('Án kaupverðs', r.anKv + (r.anKv === 1 ? ' vara' : ' vörur'), r.anKv ? `${millj(r.anKvSv)} á söluverði` : 'allar vörur á lager með verð', 'ankv', r.anKv > 0)}
      ${r.giskHaerra ? reitur('Giskað yfir söluverði', r.giskHaerra + (r.giskHaerra === 1 ? ' vara' : ' vörur'), 'ágiskaða kaupverðið stenst ekki', 'giskhaerra', true) : ''}
      ${reitur(`Bundið fé · ${DAGAR} dagar`, seltVantar ? '—' : millj(r.bundidVirdi), seltVantar ? 'salan náðist ekki' : `${r.bundid} vörur ekkert selst${r.bundidAnKv ? ` · ${r.bundidAnKv} án verðs` : ''}`, 'bundid', !seltVantar && r.bundid > 0)}
    </div>`;
  }

  window.BirgdaLykiltolur = { reikna, passar, virdi, html, DAGAR, esc };
})();
