/* 567 · MERKINGAR Á TEIKNINGUNNI — 26.12.2026
   Agnar um bláa ljósið á prófílnum: „Þá hjálpar þetta ekkert. Geturðu sett einhverjar merkingar einhvers staðar“.
   Slökkvitækja- og brunaslöngutáknin sem ERU á upprunalega blaðinu (tafla teikning_takn, lesin af blöðunum sjálfum) fá bláan hring á
   teikningunni, íkon á hæðaflipann og eina línu undir flipunum sem segir hvað er merkt og felur eða sýnir hringina. Okkar eigin merki
   koma hvergi við sögu; þess vegna blátt, ekki rautt. Hringirnir eru teiknaðir í yfirlag gluggans (383 `yfirlag`): þeir fylgja þysjun
   og skurði en fara aldrei í mynd sem er vistuð eða prentuð. Lesturinn gildir aðeins um myndina sem var lesin (haed_id + image_url).
   `stadir` = [["sl"|"sg", x, y], …] í tíuþúsundustu af breidd og hæð blaðsins. Vanti staðinn stendur aðeins að táknið sé á blaðinu. */
(function () {
  'use strict';
  const BLAR = '#0a5cad', VAL = 'teikning.frumtakn';
  // Sömu línur í SVG (flipar) og á striga (hringir): slökkvitæki með slöngu, og slöngukefli.
  const TAKN = {
    sl: { fylla: 'M5.9 6.4h5.2v6.9a1.2 1.2 0 0 1-1.2 1.2H7.1a1.2 1.2 0 0 1-1.2-1.2z', strik: 'M8.5 6.2V3.4M6.2 2.3h4.9M7.9 3.7C5.2 3.6 3.7 5 3.6 8' },
    sg: { fylla: 'M8 6.3a1.7 1.7 0 1 0 0 3.4a1.7 1.7 0 1 0 0-3.4z', strik: 'M13.4 8A5.4 5.4 0 1 0 8 13.4h6' }
  };
  const HEITI = { sl: ['slökkvitæki', 'slökkvitæki'], sg: ['slanga', 'slöngur'] };
  const gogn = { fid: null, radir: [], bidur: null, kl: 0 };
  let teiknad = [];

  const staf = s => s.charAt(0).toUpperCase() + s.slice(1);
  function fyrirHaed(radir, h) {
    const r = h && (radir || []).find(x => String(x.haed_id) === String(h.id) && String(x.image_url || '') === String(h.image_url || ''));
    if (!r || (!r.slokkvitaeki && !r.slanga)) return null;
    // Tvær hæðir geta verið á sama blaði: aðeins það sem er innan skurðar hæðarinnar er á skjánum (25 px svigrúm við brúnina)
    const s = h.skurdur, b = h.frum || {}, inni = (p, B, fra, til) => p / 1e4 * B >= fra - 25 && p / 1e4 * B <= fra + til + 25;
    const stadir = (Array.isArray(r.stadir) ? r.stadir : []).filter(q => !s || !b.b || !b.h || (inni(q[1], b.b, s.x, s.w) && inni(q[2], b.h, s.y, s.h)));
    return { sl: !!r.slokkvitaeki, sg: !!r.slanga, stadir };
  }
  const tegundir = f => ['sl', 'sg'].filter(t => f[t]);
  function texti(f) {
    const n = t => f.stadir.filter(s => s[0] === t).length, teg = tegundir(f), merkt = teg.filter(n), ekki = teg.filter(t => !n(t));
    if (!merkt.length) return staf(ekki.map(t => HEITI[t][0]).join(' og ')) + (ekki.length > 1 ? ' eru' : ' er') + ' á blaðinu';
    return 'Merkt: ' + merkt.map(t => n(t) + ' ' + HEITI[t][n(t) % 10 === 1 && n(t) % 100 !== 11 ? 0 : 1]).concat(ekki.map(t => HEITI[t][0] + ' er á blaðinu')).join(' · ');
  }
  // r = minnsti hringur á skjá. Tákn nær hvort öðru en það deila einum hring; þysjað inn skiljast þau að.
  function hringir(stadir, W, H, k, r) {
    const ut = [];
    stadir.forEach(([t, fx, fy]) => {
      const x = fx / 1e4 * W, y = fy / 1e4 * H, g = ut.find(q => Math.hypot(q.x - x, q.y - y) * k < r * 1.4);
      if (!g) { ut.push({ x, y, t: [t], n: 1 }); return; }
      g.x = (g.x * g.n + x) / (g.n + 1); g.y = (g.y * g.n + y) / (g.n + 1); g.n++; if (!g.t.includes(t)) g.t.push(t);
    });
    return ut;
  }

  // Íkonin sitja á hringnum, það fyrra hægra megin; við brún blaðsins færast þau inn svo þau skerist ekki af. m = { v, e, h, n } (skjápx).
  const ikonstadir = (cx, cy, R, b, n, m) => Array.from({ length: n }, (_, i) => [
    Math.round(Math.min(Math.max(cx + (i ? -1 : 1) * R * 0.72, m.v + b), m.h - b)), Math.round(Math.min(Math.max(cy - R * 0.72, m.e + b), m.n - b))]);
  // y færist niður fyrir hverja hindrun sem liggur í sama bandi (x0–x1, hæð `haed`)
  const laust = (x0, x1, y, haed, hindranir, bil) => hindranir.reduce((q, r) => (r.left < x1 && r.right > x0 && r.top < q + haed && r.bottom > q ? r.bottom + bil : q), y);

  const FP = () => window.FloorPlan;
  const kveikt = () => (window.Vidmot ? Vidmot.lesa(VAL, true) !== false : true);
  async function saekja(fid) {
    const sb = window.DB && DB.sb; if (!sb || !fid || (gogn.fid === fid && (gogn.bidur || Date.now() - gogn.kl < 300000))) return;
    if (gogn.fid !== fid) gogn.radir = [];
    gogn.fid = fid;
    const p = gogn.bidur = sb.from('teikning_takn').select('haed_id,image_url,slokkvitaeki,slanga,stadir').eq('company_id', fid);
    let s = null; try { s = await p; } catch (_) {}
    if (gogn.bidur !== p) return;   // annað fyrirtæki opnað á meðan
    gogn.bidur = null; gogn.kl = Date.now(); if (s && !s.error) gogn.radir = s.data || [];
  }
  const haed = (h, fid) => (gogn.fid !== null && String(gogn.fid) === String(fid === undefined ? FP() && FP().companyId : fid) ? fyrirHaed(gogn.radir, h) : null);
  const svg = t => '<svg data-t="' + t + '" viewBox="0 0 16 16" aria-hidden="true"><path d="' + TAKN[t].fylla + '" fill="currentColor"/><path d="' + TAKN[t].strik + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  function merki(h, fid) {
    const f = haed(h, fid); if (!f) return '';
    still();
    return ' <span class="frumtakn" role="img" aria-label="' + staf(tegundir(f).map(t => HEITI[t][0]).join(' og ')) + ' á blaðinu">' + tegundir(f).map(svg).join('') + '</span>';
  }

  // Í þrívídd, og þegar búnaðargreiningin sýnir tækin nú þegar á Vinnumyndinni (445), væru hringirnir önnur merking á sama tæki.
  const hulid = () => !!((typeof document !== 'undefined' && document.getElementById('fp-3d')) || (window.TeiknVinnumynd && TeiknVinnumynd.synirTaeki && TeiknVinnumynd.synirTaeki()));
  // Minnsti hringur á skjá. Í síma er blaðið smátt og glugginn þysjaður með CSS: 4% af breiddinni.
  const lagmark = (breidd, zk) => Math.max(16 * zk, zk > 1.2 && breidd < 1000 * zk ? breidd * 0.04 : 0);
  const lykill = h => { const f = haed(h); return f && f.stadir.length && kveikt() && !hulid() ? 'f' + h.id + f.stadir.length : ''; };
  // o: { h, W, H (blaðið í px) · k (skjápx á blaðpx) · skja(X, Y) (blaðpx → skjápx; 2D eða vörpun Vinnumyndar) · lagm (sjá lagmark) · mork (sýnilegur hluti blaðsins) }
  function teikna(x, o) {
    teiknad = []; if (!lykill(o.h)) return;
    const lagm = o.lagm, R = Math.max(lagm, 0.0115 * o.W * o.k), b = Math.min(R * 0.56, lagm * 0.72);
    const hr = (cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, 6.2832); };
    x.save(); x.setLineDash([]);
    hringir(haed(o.h).stadir, o.W, o.H, o.k, lagm).forEach(g => {
      const [cx, cy] = o.skja(g.x, g.y), l = Math.max(2, lagm * 0.13), stadir = ikonstadir(cx, cy, R, b + l * 0.4, g.t.length, o.mork);
      if (!isFinite(cx) || !isFinite(cy) || cx < o.mork.v - R || cx > o.mork.h + R || cy < o.mork.e - R || cy > o.mork.n + R) return;
      hr(cx, cy, R); x.fillStyle = 'rgba(24,132,230,.13)'; x.fill();
      x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineWidth = l * 2.2; x.stroke(); x.strokeStyle = BLAR; x.lineWidth = l; x.stroke();
      g.t.forEach((t, i) => {
        const [bx, by] = stadir[i], s = b * 1.5;
        hr(bx, by, b); x.fillStyle = BLAR; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = Math.max(1.2, l * 0.6); x.stroke();
        x.save(); x.translate(bx - s / 2, by - s / 2); x.scale(s / 16, s / 16); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 1.7; x.lineCap = 'round';
        x.fill(new Path2D(TAKN[t].fylla)); x.stroke(new Path2D(TAKN[t].strik)); x.restore();
      });
      teiknad.push({ x: Math.round(cx), y: Math.round(cy), r: Math.round(R), t: g.t.join('+') });
    });
    x.restore();
  }

  function still() {
    if (typeof document === 'undefined' || document.getElementById('t567-css')) return;
    const s = document.createElement('style'); s.id = 't567-css';
    s.textContent = '#fp-haedir .frumtakn{display:inline-flex;gap:2px;vertical-align:-3px;margin-left:3px;padding:1px 3px;border-radius:5px;background:' + BLAR + ';color:#fff}#fp-haedir .frumtakn svg{width:14px;height:14px;display:block}' +
      '#modal-floorplan #fp-main>#fp-frumtakn{position:absolute;left:10px;z-index:8;display:inline-flex;align-items:center;gap:7px;max-width:calc(100% - 20px);min-height:32px;padding:4px 11px;border:1px solid ' + BLAR + ';border-radius:9px;background:' + BLAR + ';color:#fff;font:700 12px system-ui,sans-serif;text-align:left;cursor:pointer;box-shadow:0 2px 8px rgba(8,25,48,.28)}' +
      '#modal-floorplan #fp-main>#fp-frumtakn[aria-pressed="false"],#modal-floorplan #fp-main>#fp-frumtakn:disabled{background:#fff;color:#0b3a6b}#modal-floorplan #fp-main>#fp-frumtakn:disabled{cursor:default;opacity:1}' +
      '#fp-frumtakn svg{width:15px;height:15px;flex:none}#fp-frumtakn b{text-decoration:underline;text-underline-offset:2px}#modal-floorplan #fp-main>#fp-frumtakn[hidden]{display:none!important}' +
      '#modal-floorplan.fp-simi #fp-main>#fp-frumtakn{left:8px;min-height:36px}#modal-floorplan.fp-simi #fp-main>#fp-frumtakn::after{content:"";position:absolute;inset:-4px 0}';
    (document.head || document.documentElement).appendChild(s);
  }
  // Kallað úr `flipar` (383) við hverja umferð gluggans; snertir DOM aðeins þegar eitthvað breyttist.
  function stika(main, h) {
    const F = FP(); if (!main || !F) return;
    saekja(F.companyId);
    let b = main.querySelector('#fp-frumtakn'); const f = hulid() ? null : haed(h);
    if (!f) { if (b && !b.hidden) b.hidden = true; return; }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.id = 'fp-frumtakn';
      b.addEventListener('click', e => { e.stopPropagation(); if (window.Vidmot) Vidmot.setja(VAL, !kveikt()); stika(main, h_()); });
      main.appendChild(b);
    }
    const a = kveikt(), n = f.stadir.length, html = tegundir(f).map(svg).join('') + '<span>' + (a || !n ? texti(f) : texti(f).replace('Merkt:', 'Falið:')) + '</span>' + (n ? '<b>' + (a ? 'Fela' : 'Sýna') + '</b>' : '');
    if (b._html !== html) {
      b._html = html; b.innerHTML = html; b.disabled = !n; b.setAttribute('aria-pressed', String(!!(n && a)));
      b.title = n ? 'Tákn sem eru á upprunalega blaðinu. Fleiri geta verið á því: þetta eru þau sem fundust við lestur.' : 'Táknið er á upprunalega blaðinu en staðurinn er ekki merktur.';
    }
    if (b.hidden) b.hidden = false;
    const fl = main.querySelector('#fp-haedir'); if (!fl || !main.offsetWidth) return;
    const mr = main.getBoundingClientRect(), zk = mr.width / main.offsetWidth || 1;
    const br = b.getBoundingClientRect(), hindranir = [...main.querySelectorAll('#fp-merki-uti,#fp-vm-gr,#fp-vm-urelt')].map(x => x.getBoundingClientRect()).filter(q => q.height).sort((p, q) => p.top - q.top);
    const nedst = Math.max(...[...fl.children].map(c => c.getBoundingClientRect().bottom), mr.top) + 7 * zk;
    const topp = Math.round((laust(br.left, br.right, nedst, br.height, hindranir, 7 * zk) - mr.top) / zk) + 'px';
    if (b.style.top !== topp) b.style.top = topp;
  }
  const h_ = () => { const B = window.TeiknBord; return B && B.haedir()[B.virk()]; };

  window.TeiknFrumtakn = {
    fyrirHaed, hringir, ikonstadir, laust, lagmark, texti, merki, lykill, teikna, stika, saekja,
    // 534 les sömu töflu þegar prófíllinn opnast og afhendir raðirnar hér: flipinn hefur þá íkonið strax og ekkert er sótt tvisvar
    setja: (fid, radir) => { gogn.fid = fid; gogn.radir = radir || []; gogn.bidur = null; gogn.kl = Date.now(); },
    stada: () => ({ kveikt: kveikt(), fjoldi: teiknad.length, hringir: teiknad, texti: (document.getElementById('fp-frumtakn') || {}).textContent || null, stika: (b => b && !b.hidden ? [b.offsetWidth, b.offsetHeight] : null)(document.getElementById('fp-frumtakn')) })
  };
})();
