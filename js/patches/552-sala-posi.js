/* === 552 · SALA: POSASTAÐFESTING (05.12.2026) ===
 * Agnar: „svo slökkvitæki SALA page geti matchað og staðfest hvað er greitt með korti“.
 * Ein lína efst á Sölusíðunni sem opnast: kortasölur síðustu 14 daga posagagnanna með ✓ (posinn tók við sömu upphæð)
 * eða ✗, og posafærslur sem engin sala fannst fyrir. LES AÐEINS (bok_posafaerslur + solur). Skráin er lesin inn og
 * pöruð í Brunahólf → Bókhald → Posi (Teya).
 */
(() => {
  'use strict';
  if (window.__salaPosi) return;
  window.__salaPosi = true;

  const ID = 'sala-posi';
  const DAGAR = 14;
  const sb = () => (window.DB && window.DB.sb) || null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const kr = (n) => { const x = Math.round(Number(n) || 0); return (x < 0 ? '−' : '') + String(Math.abs(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr'; };
  const dags = (iso) => iso.slice(8, 10) + '.' + iso.slice(5, 7) + ' ' + iso.slice(11, 16);
  const mati = (s) => String(s.paid_method || s.greitt_med || '').toLowerCase().trim();
  let gogn = null, sott = 0, opid = false, ibid = false;
  let haed = ''; try { haed = localStorage.getItem('sala_posi_haed') || ''; } catch (_) {}

  /* Hrein samantekt (prófanleg): teya = raðir posans, solur = lokaðar sölur frá `fra`. */
  function taka(teya, solur, fra, til) {
    const tengd = new Map();
    teya.forEach((t) => { if ((t.stada === 'parad' || t.stada === 'stadfest') && t.matched_sala_id) tengd.set(String(t.matched_sala_id), t); });
    const kort = solur.filter((s) => mati(s) === 'kort' && Math.round(+s.samtals) !== 0)
      .map((s) => ({ s, at: new Date(s.paid_at || s.created_at).toISOString(), t: tengd.get(String(s.id)) || null }))
      .filter((x) => x.at.slice(0, 10) >= fra).sort((a, b) => b.at.localeCompare(a.at));
    const inni = kort.filter((x) => x.at.slice(0, 10) <= til);
    const ansolu = teya.filter((t) => t.teya_stada === 'SAMÞYKKT' && t.faersludagur >= fra && t.stada !== 'parad' && t.stada !== 'stadfest' && t.stada !== 'hunsad')
      .sort((a, b) => (b.faersludagur + b.timi).localeCompare(a.faersludagur + a.timi));
    return { kort, stadfest: inni.filter((x) => x.t).length, ostadfest: inni.filter((x) => !x.t).length, nyrri: kort.length - inni.length, ansolu };
  }

  async function saekja() {
    const c = sb(); if (!c) return null;
    const sidast = await c.from('bok_posafaerslur').select('faersludagur').order('faersludagur', { ascending: false }).limit(1);
    if (sidast.error || !sidast.data || !sidast.data.length) return null;
    const til = sidast.data[0].faersludagur;
    const fra = new Date(Date.parse(til) - (DAGAR - 1) * 86400000).toISOString().slice(0, 10);
    const [t, s] = await Promise.all([
      c.from('bok_posafaerslur').select('id,tegund,faersludagur,timi,upphaed,teya_stada,stada,matched_sala_id,nota,starfs_nota,starfs_nota_af').gte('faersludagur', fra).limit(1000),
      c.from('solur').select('id,num,customer_nafn,samtals,greitt_med,paid_method,paid_at,created_at').eq('status', 'final').or('created_at.gte.' + fra + ',paid_at.gte.' + fra).limit(1000),
    ]);
    if (t.error || s.error) return null;
    return Object.assign({ fra, til }, taka(t.data || [], s.data || [], fra, til));
  }

  const rod = (merki, litur, vinstri, upph, nota) => '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:7px 12px;border-top:1px solid #e2e8f0">'
    + '<b style="color:' + litur + ';min-width:20px">' + merki + '</b><span style="flex:1;min-width:180px">' + vinstri + (nota ? '<span style="display:block;color:#475569;font-size:11.5px">' + nota + '</span>' : '') + '</span>'
    + '<b style="font-variant-numeric:tabular-nums">' + upph + '</b></div>';

  function teikna() {
    const box = document.getElementById(ID); if (!box) return;
    if (!gogn) { box.style.display = 'none'; return; }   // engin gögn náðust: staðgengillinn fer
    const g = gogn, d = (x) => x.slice(8, 10) + '.' + x.slice(5, 7);
    box.style.display = '';
    let h = '<button type="button" data-posi aria-expanded="' + opid + '" style="all:unset;box-sizing:border-box;display:flex;gap:10px;flex-wrap:wrap;align-items:center;width:100%;min-height:44px;padding:9px 12px;cursor:pointer;color:#0f172a">'
      + '<b>' + (opid ? '▾' : '▸') + ' 💳 Posi</b><span style="color:#475569">gögn til ' + d(g.til) + ' · ' + DAGAR + ' dagar</span>'
      + '<span style="color:#166534;font-weight:700">✓ ' + g.stadfest + ' staðfestar</span>'
      + (g.ostadfest ? '<span style="color:#b91c1c;font-weight:700">✗ ' + g.ostadfest + ' kortasölur ekki í posa</span>' : '')
      + (g.ansolu.length ? '<span style="color:#92400e;font-weight:700">? ' + g.ansolu.length + ' posafærslur án sölu</span>' : '') + '</button>';
    if (opid) {
      h += '<div style="max-height:50vh;overflow:auto">'
        + g.ansolu.map((t) => rod('?', '#92400e', 'Posinn tók við ' + d(t.faersludagur) + ' ' + String(t.timi).slice(0, 5) + (t.tegund === 'REFUND' ? ' (endurgreiðsla)' : ''), kr((t.tegund === 'REFUND' ? -1 : 1) * t.upphaed), (t.starfs_nota ? '📝 „' + esc(t.starfs_nota) + '“ — ' + esc(t.starfs_nota_af || '') : esc(t.nota || 'engin sala fannst')))).join('')
        + g.kort.map((x) => {
          const nyrri = x.at.slice(0, 10) > g.til, nafn = esc((x.s.num || 'sala ' + x.s.id) + ' · ' + (x.s.customer_nafn || '—') + ' · ' + dags(x.at));
          return x.t ? rod('✓', '#166534', nafn, kr(x.s.samtals), 'posi ' + d(x.t.faersludagur) + ' ' + String(x.t.timi).slice(0, 5))
            : rod(nyrri ? '…' : '✗', nyrri ? '#475569' : '#b91c1c', nafn, kr(x.s.samtals), nyrri ? 'nýrri en posagögnin' : 'skráð á kort en engin pöruð posafærsla');
        }).join('')
        + '<div style="padding:10px 12px;border-top:1px solid #e2e8f0;color:#475569">Ný posaskrá er lesin inn í <a href="https://brunaholf.netlify.app/#bokhald" target="_blank" rel="noopener" style="color:#1d4ed8">Brunahólf → Bókhald → Posi (Teya)</a>.</div></div>';
    }
    box.innerHTML = h;
    // hæð lokuðu línunnar á ÞESSUM skjá (hún brotnar í fleiri línur í síma) — skyndiminni fyrir staðgengilinn, ekki stilling
    if (!opid) { const l = innerWidth + ':' + box.offsetHeight; if (l !== haed) { haed = l; try { localStorage.setItem('sala_posi_haed', l); } catch (_) {} } }
  }

  async function tryggja() {
    const view = document.getElementById('view-sala');
    if (!view || !view.offsetParent) return;
    let box = document.getElementById(ID);
    if (!box) {
      box = document.createElement('div'); box.id = ID;
      box.style.cssText = 'background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:10px;margin:0 0 10px;font-size:13px;overflow:hidden;grid-column:1/-1;flex:0 0 auto';
      box.addEventListener('click', (e) => { if (e.target.closest('[data-posi]')) { opid = !opid; teikna(); } });
      // 28.12.2026: línan tekur sitt pláss STRAX (sama hæð og svarið) — áður birtist hún 1–3 sek. eftir borðinu og ýtti því niður um 56 px
      const h0 = haed.split(':')[0] === String(innerWidth) ? Math.max(44, (+haed.split(':')[1] || 46) - 2) : 44;
      box.innerHTML = '<div style="box-sizing:border-box;display:flex;gap:10px;align-items:center;min-height:' + h0 + 'px;padding:9px 12px"><b>▸ 💳 Posi</b><span style="color:#475569">Sæki…</span></div>';
      view.insertBefore(box, view.firstChild);
    }
    if (gogn && Date.now() - sott < 5 * 60000) return teikna();
    if (ibid || Date.now() - sott < 60000) return;
    ibid = true;
    try { gogn = await saekja(); } catch (_) { gogn = null; }
    sott = Date.now(); ibid = false; teikna();
  }

  /* 05.12.2026 (Agnar: „merkt við báðum megin með litlu grænu checkmark sem staðfestir tengingu“): hver sala sem
   * posafærsla er pöruð eða staðfest við fær ✓ í Bókhaldsyfirliti (11). Allar tengdar raðir, ekki aðeins 14 dagar. */
  let tengsl = new Map(), tengslSott = 0, tengslP = null;
  function hladaTengsl() {
    if (Date.now() - tengslSott < 5 * 60000) return Promise.resolve(tengsl);
    if (tengslP) return tengslP;
    const c = sb(); if (!c) return Promise.resolve(tengsl);
    const sok = (fra, til) => c.from('bok_posafaerslur').select('id,matched_sala_id,stada,faersludagur,timi,upphaed,tegund')
      .in('stada', ['parad', 'stadfest']).not('matched_sala_id', 'is', null).order('id').range(fra, til);
    tengslP = (async () => {
      const r = (window.DB && DB.fetchAll) ? await DB.fetchAll(sok) : await sok(0, 4999);
      const radir = Array.isArray(r) ? r : (r && r.data) || [];
      const m = new Map(); radir.forEach((t) => m.set(String(t.matched_sala_id), t));
      tengsl = m; tengslSott = Date.now(); return m;
    })().catch(() => tengsl).finally(() => { tengslP = null; });
    return tengslP;
  }
  function merki(saleId) {
    const t = tengsl.get(String(saleId)); if (!t) return '';
    const upph = (t.tegund === 'REFUND' ? -1 : 1) * t.upphaed;
    const tit = (t.stada === 'stadfest' ? 'Staðfest' : 'Pöruð') + ' við posafærslu Teya ' + t.faersludagur.slice(8, 10) + '.' + t.faersludagur.slice(5, 7) + '.' + t.faersludagur.slice(0, 4) + ' kl. ' + String(t.timi).slice(0, 5) + ', ' + kr(upph);
    return '<span class="sala-posi-ok" title="' + esc(tit) + '" aria-label="' + esc(tit) + '" style="display:inline-block;margin-left:5px;color:#15803d;font-weight:800;font-size:13px;line-height:1;vertical-align:middle">✓</span>';
  }

  document.addEventListener('sala-catalog-rendered', () => { if (!document.getElementById(ID)) tryggja(); });   // sama tif og pos.js teiknar borðið
  setInterval(() => { if (!document.hidden) tryggja(); }, 2000);
  window.salaPosi = { taka, hladaTengsl, merki, endurhlada: () => { sott = 0; gogn = null; tengslSott = 0; return tryggja(); } };
})();
