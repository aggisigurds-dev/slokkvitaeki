/* === 593 — BRUNAKERFI: HÆÐIRNAR MEÐ SKYNJURUNUM, SÉR HAMUR ÁN 3D — 27.12.2026 ========================================
 *
 * Agnar 27.12.2026 (maður á staðnum að yfirfara brunakerfið á Plaza): „hefði helst þurft sér ham fyrir hann, annars er hitt allt
 * fyrir. Það þyrfti ekki 3D þar“. Aðaluppdrættirnir á teikningaborðinu sýna EKKI reykskynjara; smáspennublöðin gera það.
 *
 * Þetta er léttur myndaskoðari og kemur hvergi nálægt teikningavélinni (383/445): engin veggjagreining, engin smíð, ekkert skrifað.
 * GÖGN (lesin beint úr Supabase): fatan turbopaint, brunakerfi-teikn/<fid>/listi.json = { dags, heimild, athugid:[], blod:[{haed,hus,blad,ar,mynd}] }
 * og myndirnar við hliðina (webp, um 0,3 MB hver). Vanti listann á staðinn sést enginn takki.
 * TAKKINN: efst í teikningarglugganum · í skoðunarskýrslu brunakerfisins (273) · í spjaldi bílstjórans (219).
 * Allar hæðir staðarins eru sóttar í bakgrunni við opnun, svo hann virki áfram þótt samband detti út í kjallara.
 * PÚSL (27.12.2026, Agnar: „púsla saman öllum myndabútum fyrir hverja hæð og hafa skynjara og annað í mismunandi litum“): haedir:[{haed,mynd,w,h,blod,takn:{ors:[x,y,…],…}}]
 * = ein mynd á hæð og táknin sem hnit; litirnir eru teiknaðir ofan á (canvas), svo hægt sé að slökkva á hverri tegund. Stöku blöðin eru áfram í röð 2.
 * Public: window.BrunakerfiTeikn = { opna, takki, listi }
 * ================================================================================================================ */
(() => {
  if (window.BrunakerfiTeikn) return;
  const slod = (fid, f) => (window.SUPABASE_URL || 'https://osfdzskyvisifcwyjkuk.supabase.co') + '/storage/v1/object/public/turbopaint/brunakerfi-teikn/' + (+fid) + '/' + f;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const listar = {}, sott = {};

  function listi(fid) {
    fid = +fid; if (!fid) return Promise.resolve(null);
    if (!sott[fid]) sott[fid] = fetch(slod(fid, 'listi.json'))
      .then(r => (r.ok ? r.json() : null))
      .then(j => { listar[fid] = j && Array.isArray(j.blod) && j.blod.length ? j : null; if (listar[fid]) document.querySelectorAll('[data-bk593="' + fid + '"]').forEach(b => { b.hidden = false; }); return listar[fid]; })
      .catch(() => { delete sott[fid]; return null; });       // sambandsleysi er ekki „ekkert til“ — reynt aftur næst
    return sott[fid];
  }
  // HTML fyrir takka í öðrum pöppum: falinn þar til vitað er að blöð séu til á staðnum.
  function takki(fid, klasi) {
    fid = +fid; if (!fid) return ''; listi(fid);
    return '<button type="button" class="' + esc(klasi || '') + '" data-bk593="' + fid + '"' + (listar[fid] ? '' : ' hidden') + '>🚨 Skynjarar á teikningu</button>';
  }

  /* ── skoðarinn ─────────────────────────────────────────────────────────────────────────────────────────────── */
  let ov = null, V = null;
  // röðin er teikniröð og röð í skýringunum: litur + eigið form, svo tegundirnar þekkist líka án lita
  const TEG = [['ors', 'Reykskynjari', '#dc2626', 'o'], ['hb', 'Handboði', '#1d4ed8', 'k'], ['bj', 'Bjalla', '#7c3aed', 'u'], ['rl', 'Reykloka', '#15803d', 't'], ['seg', 'Hurðarsegull', '#c2410c', 'h'], ['io', 'Reyktjald', '#0f766e', 'k'], ['stod', 'Stjórnstöð', '#111827', 's']];
  const slokkt = {};
  function form(c, f, x, y, r) {
    c.beginPath();
    if (f === 'k') c.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8);
    else if (f === 'u') { c.moveTo(x, y - r * 1.2); c.lineTo(x + r * 1.1, y + r * .85); c.lineTo(x - r * 1.1, y + r * .85); c.closePath(); }
    else if (f === 't') { c.moveTo(x, y - r * 1.25); c.lineTo(x + r * 1.25, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r * 1.25, y); c.closePath(); }
    else if (f === 's') c.rect(x - r * 1.5, y - r, r * 3, r * 2);
    else if (f === 'h') { for (let i = 0; i < 6; i++) c.lineTo(x + r * 1.1 * Math.cos(i * Math.PI / 3), y + r * 1.1 * Math.sin(i * Math.PI / 3)); c.closePath(); }
    else c.arc(x, y, r, 0, 7);
  }
  function mala() {
    if (!V) return; V.bid = 0; const s = ov.querySelector('.s'), cv = ov.querySelector('canvas'), W = s.offsetWidth, H = s.offsetHeight, d = Math.min(3, (window.devicePixelRatio || 1) * (skali() || 1));
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const T = V.takn; if (!T || V.img.style.visibility) return;
    const r = Math.max(4.5, 18 * V.k), naer = 18 * V.k > 8;                                       // langt frá: heill depill · nálægt: hringur svo táknið sjálft lesist
    TEG.forEach(([k, , litur, f]) => { const P = T[k]; if (!P || slokkt[k]) return; c.fillStyle = c.strokeStyle = litur;
      for (let i = 0; i < P.length; i += 2) { const x = V.x + P[i] * V.k, y = V.y + P[i + 1] * V.k; if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
        form(c, f, x, y, r); if (naer) { c.globalAlpha = .2; c.fill(); c.globalAlpha = 1; c.lineWidth = Math.max(2, 4 * V.k); c.stroke(); } else { c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); c.strokeStyle = litur; } } });
  }
  const CSS = '#bk593{position:fixed;inset:0;z-index:100050;background:#fff;display:flex;flex-direction:column;font-family:"IBM Plex Sans",system-ui,sans-serif;color:#0f172a}' +
    '#bk593 .h{display:flex;align-items:center;gap:10px;padding:8px 10px;background:#0d1726;color:#fff}#bk593 .h b{flex:1;min-width:0;font-size:16px;line-height:1.2}' +
    '#bk593 .h small{display:block;font-weight:500;font-size:13px!important;color:#dbe3ee!important}#bk593 .h button{flex:none;width:46px;height:46px;border-radius:10px;border:1px solid #64748b;background:#1e293b;color:#fff;font-size:20px;cursor:pointer}' +
    '#bk593 .r{position:relative;display:flex;gap:6px;padding:7px 10px;overflow-x:auto;background:#eef1f6;border-bottom:1px solid #cbd5e1}' +
    '#bk593 .r button{flex:none;min-height:44px;padding:0 14px;border-radius:9px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font:600 15px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}' +
    '#bk593 .r button[aria-pressed="true"]{background:#0d1726;border-color:#0d1726;color:#fff}' +
    '#bk593 .s{flex:1;min-height:0;position:relative;overflow:hidden;touch-action:none;cursor:grab;background:#fff}#bk593 .s img{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;user-select:none;-webkit-user-drag:none}' +
    '#bk593 .s canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#bk593 .l{display:flex;overflow-x:auto;gap:6px;padding:7px 10px 0;background:#eef1f6;border-top:1px solid #cbd5e1}#bk593 .l:empty{display:none}#bk593 .l+.f{border-top:0}' +
    '#bk593 .l button{flex:none;white-space:nowrap;display:flex;align-items:center;gap:6px;min-height:44px;padding:0 10px;border-radius:9px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font:600 14px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}#bk593 .l button[aria-pressed="false"]{color:#475569;background:#e2e8f0;text-decoration:line-through}#bk593 .l button[aria-pressed="false"] svg{opacity:.35}#bk593 .l svg{width:16px;height:16px;flex:none}' +
    '#bk593 .b{position:absolute;left:0;right:0;top:40%;text-align:center;font-size:15px;color:#475569;pointer-events:none}' +
    '#bk593 .f{padding:7px 10px;font-size:13px;line-height:1.35;background:#eef1f6;border-top:1px solid #cbd5e1}' +
    '.bk593-rond{display:block;width:calc(100% - 16px);margin:6px 8px;min-height:44px;flex:none;border:1px solid #7f1d1d;border-radius:10px;background:#b91c1c;color:#fff;font:700 15px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}' +
    '[data-bk593][hidden]{display:none!important}';
  function still() { if (document.getElementById('bk593-css')) return; const s = document.createElement('style'); s.id = 'bk593-css'; s.textContent = CSS; document.head.appendChild(s); }

  function skali() { const s = ov.querySelector('.s'); return (s.getBoundingClientRect().width / s.offsetWidth) || 1; }   // CSS-zoom appsins (333/353)
  function setja() { V.img.style.transform = 'translate(' + V.x + 'px,' + V.y + 'px) scale(' + V.k + ')'; if (!V.bid) V.bid = requestAnimationFrame(mala); }
  function passa() {
    const s = ov.querySelector('.s'), w = V.img.naturalWidth, h = V.img.naturalHeight; if (!w) return;
    V.min = Math.min(s.offsetWidth / w, s.offsetHeight / h); V.k = V.min; V.x = (s.offsetWidth - w * V.k) / 2; V.y = (s.offsetHeight - h * V.k) / 2; setja();
  }
  function zooma(cx, cy, m) { const k = Math.max(V.min * .8, Math.min(2.5, V.k * m)); V.x = cx - (cx - V.x) * k / V.k; V.y = cy - (cy - V.y) * k / V.k; V.k = k; setja(); }

  const SVG = { o: '<circle cx="8" cy="8" r="6.5"/>', k: '<rect x="2" y="2" width="12" height="12"/>', u: '<path d="M8 1l7 13H1z"/>', t: '<path d="M8 0l8 8-8 8-8-8z"/>', h: '<path d="M4 1.5h8L16 8l-4 6.5H4L0 8z"/>', s: '<rect x="0" y="4" width="16" height="9"/>' };
  function skyringar() {
    ov.querySelector('.l').innerHTML = !V.takn ? '' : TEG.filter(t => V.takn[t[0]] && V.takn[t[0]].length).map(([k, n, l, f]) => '<button type="button" data-t="' + k + '" aria-pressed="' + !slokkt[k] + '"><svg viewBox="0 0 16 16" fill="' + l + '" aria-hidden="true">' + SVG[f] + '</svg>' + n + ' ' + V.takn[k].length / 2 + '</button>').join('');
  }
  // i = stakt blað · 'h'+n = samsett hæð
  function syna(i) {
    const L = listar[V.fid], HH = L.haedir || [], heil = String(i)[0] === 'h', b = heil ? HH[+String(i).slice(1)] : L.blod[+i]; V.i = i; V.takn = heil ? b.takn : null;
    const nofn = (HH.length ? HH : []).concat(L.blod).map(x => x.haed).filter((h, k, a) => a.indexOf(h) === k), sama = L.blod.map((x, k) => ({ x, k })).filter(o => o.x.haed === b.haed), hn = h => HH.findIndex(x => x.haed === h);
    const fyrsta = h => (hn(h) >= 0 ? 'h' + hn(h) : L.blod.findIndex(x => x.haed === h));
    ov.querySelector('.r1').innerHTML = nofn.map(h => '<button type="button" data-i="' + fyrsta(h) + '" aria-pressed="' + (h === b.haed) + '">' + esc(h) + '</button>').join('');
    ov.querySelector('.r2').innerHTML = (hn(b.haed) >= 0 ? '<button type="button" data-i="h' + hn(b.haed) + '" aria-pressed="' + heil + '">Öll hæðin í litum</button>' : '') + sama.map((o, n) => '<button type="button" data-i="' + o.k + '" aria-pressed="' + (!heil && o.k === +i) + '">' + esc(o.x.hus) + (sama.filter(p => p.x.hus === o.x.hus).length > 1 ? ' (' + (sama.slice(0, n + 1).filter(p => p.x.hus === o.x.hus).length) + ')' : '') + '</button>').join('');
    ov.querySelectorAll('.r').forEach(r => { const p = r.querySelector('[aria-pressed="true"]'); if (p) r.scrollLeft = p.offsetLeft - (r.clientWidth - p.offsetWidth) / 2; });   // valin hæð sést í röðinni
    ov.querySelector('.h small').textContent = heil ? b.haed + ' · öll hæðin · ' + (b.blod || '') : b.haed + ' · ' + b.hus + ' · blað ' + b.blad + ' · ' + b.ar; skyringar();
    ov.querySelector('.f').innerHTML = heil ? 'Sýnir hönnunina, ekki endilega það sem er uppsett. Litirnir eru settir sjálfvirkt, stöku tákn getur vantað.' : '<b>ORS</b> reykskynjari · <b>HB</b> handboði · <b>BJ</b>/sirena bjalla · <b>RL</b> reykloka. ' + esc([L.heimild || ''].concat(L.athugid || []).join(' · '));
    const bid = ov.querySelector('.b'), img = V.img; bid.textContent = 'Sæki ' + b.haed + ' …'; img.style.visibility = 'hidden'; mala();
    img.onload = () => { bid.textContent = ''; img.style.visibility = ''; passa(); forsaekja(); };
    img.onerror = () => { bid.textContent = 'Náði ekki í blaðið. Athugaðu sambandið og ýttu aftur á hæðina.'; };
    img.removeAttribute('src'); img.src = slod(V.fid, b.mynd);
  }
  function forsaekja() {
    if (!V || V.for) return; V.for = true; const fid = V.fid, L = listar[fid], rod = (L.haedir && L.haedir.length ? L.haedir : L.blod).map(b => b.mynd);
    (function naesta(i) { if (!V || V.fid !== fid || i >= rod.length) return; fetch(slod(fid, rod[i]), { priority: 'low' }).then(r => r.blob()).catch(() => {}).then(() => naesta(i + 1)); })(0);
  }
  // Bakk símans: skráð lag í 276 (og 219 í Bílstjóra) — hér er engin eigin sögufærsla.
  function loka() {
    if (!ov) return; window.removeEventListener('keydown', lykill, true); window.removeEventListener('resize', passa);
    ov.remove(); ov = null; V = null;
  }
  function lykill(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); loka(); } }

  async function opna(fid) {
    fid = +fid; const L = await listi(fid); if (!L) return false; if (ov) return true;
    still(); ov = document.createElement('div'); ov.id = 'bk593'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Skynjarar á teikningu');
    ov.innerHTML = '<div class="h"><b>Brunakerfi á teikningu<small></small></b><button type="button" data-a="loka" aria-label="Loka">✕</button></div><div class="r r1" role="group" aria-label="Hæð"></div><div class="r r2" role="group" aria-label="Hús"></div>' +
      '<div class="s"><img alt="Teikning með skynjurum"><canvas aria-hidden="true"></canvas><div class="b"></div></div><div class="l" role="group" aria-label="Sýna á teikningu"></div><div class="f"></div>';
    document.body.appendChild(ov); const z0 = skali(); if (z0 < .95) ov.style.zoom = String(1 / z0);   // appið minnkar allt í síma (333/353) — hér þurfa takkar að vera í fullri stærð
    V = { fid, img: ov.querySelector('img'), k: 1, x: 0, y: 0, min: 1, takn: null, bid: 0 };
    ov.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.a === 'loka') loka(); else if (t.dataset.t) { slokkt[t.dataset.t] = !slokkt[t.dataset.t]; skyringar(); mala(); } else if (t.dataset.i) syna(t.dataset.i); });
    const s = ov.querySelector('.s'), P = new Map(); let sidast = 0;
    const stadur = e => { const r = s.getBoundingClientRect(), z = skali(); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
    s.addEventListener('pointerdown', e => {
      e.preventDefault(); try { s.setPointerCapture(e.pointerId); } catch (_) {} const p = stadur(e); P.set(e.pointerId, p);
      if (P.size === 1) { const nu = Date.now(); if (nu - sidast < 300) { if (V.k > V.min * 1.5) passa(); else zooma(p.x, p.y, V.min < .2 ? 5 : 3); sidast = 0; } else sidast = nu; } else sidast = 0;
    });
    s.addEventListener('pointermove', e => {
      const g = P.get(e.pointerId); if (!g) return; const n = stadur(e);
      if (P.size === 1) { V.x += n.x - g.x; V.y += n.y - g.y; setja(); }
      else { const h = [...P].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(g.x - h.x, g.y - h.y), d1 = Math.hypot(n.x - h.x, n.y - h.y); V.x += (n.x - g.x) / 2; V.y += (n.y - g.y) / 2; if (d0 > 5) zooma((n.x + h.x) / 2, (n.y + h.y) / 2, d1 / d0); }
      P.set(e.pointerId, n);
    });
    ['pointerup', 'pointercancel'].forEach(t => s.addEventListener(t, e => P.delete(e.pointerId)));
    s.addEventListener('wheel', e => { e.preventDefault(); const p = stadur(e); zooma(p.x, p.y, e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
    window.addEventListener('keydown', lykill, true); window.addEventListener('resize', passa);
    syna(L.haedir && L.haedir.length ? 'h0' : 0); return true;
  }

  document.addEventListener('click', e => { const t = e.target && e.target.closest && e.target.closest('[data-bk593]'); if (t) { e.preventDefault(); e.stopPropagation(); opna(t.dataset.bk593); } }, true);

  /* ── takkinn í teikningarglugganum: fylgst með opnun hans eins (klasi á einu staki, ekki á body) ───────────── */
  function rond() {
    const m = document.getElementById('modal-floorplan'); if (!m) return; const g = document.getElementById('bk593-rond');
    const fid = m.classList.contains('open') && window.FloorPlan ? +FloorPlan.companyId : 0;
    if (g && +g.dataset.bk593 === fid) return; if (g) g.remove(); if (!fid) return;
    still(); const hd = m.querySelector('.modal-hd'); if (!hd) return;
    hd.insertAdjacentHTML('afterend', takki(fid, 'bk593-rond')); const b = hd.nextElementSibling, z = m.offsetWidth ? m.getBoundingClientRect().width / m.offsetWidth : 1;
    b.id = 'bk593-rond'; if (z > .2 && z < .95) b.style.cssText = 'min-height:' + Math.round(44 / z) + 'px;font-size:' + Math.round(15 / z) + 'px';
  }
  function festa(n) {
    const m = document.getElementById('modal-floorplan'); if (!m) { if (n < 40) setTimeout(() => festa(n + 1), 500); return; }
    new MutationObserver(() => { rond(); setTimeout(rond, 400); }).observe(m, { attributes: true, attributeFilter: ['class'] }); rond();
  }
  still(); festa(0);
  window.BrunakerfiTeikn = { opna, takki, listi, loka };
})();
