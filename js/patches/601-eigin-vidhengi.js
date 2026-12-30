/* === EIGIN VIÐHENGI Í SENDIGLUGGUM ===
 *
 * 30.12.2026 — Agnar: „þar að geta sett inn attachment sjálfur". Sendigluggarnir sýndu aðeins skjölin sem appið valdi sjálft.
 * Hér er einn reitur, „+ Bæta við viðhengi", sem gluggarnir deila: 254 (SV-01/02/07–11), 309 (SV-20), 176 (SV-06) og 240 (SV-03).
 *
 *   const V = EiginVidhengi.setja(hnutur, { breyting(fjoldi) {} })
 *   await V.tilbuin()                → [{ filename, content (base64), contentType, eigin }]   Bíður eftir skrám sem eru enn að lesast og
 *                                      KASTAR bregðist ein þeirra. Glugginn getur lokast á meðan: athugaðu það áður en þú sendir.
 *   EiginVidhengi.ofStort(vidhengi)  → '' eða texti þegar pósturinn yrði of stór
 *
 * Skrárnar fara eingöngu í póstinn sem er sendur: ekkert er vistað, hvorki í Drive né grunni.
 * HÁMARK: beiðni á Netlify-fall ber mest 6 MB og base64 stækkar skrána um þriðjung, svo 4 MB er það sem kemst. Myndir úr síma eru
 * smækkaðar fyrst (2.200 px, JPEG), annars kæmist ein mynd varla fyrir.
 */
(function () {
  'use strict';
  if (window.EiginVidhengi) return;

  const MB = 1048576, HAMARK_MB = 4, HAMARK = HAMARK_MB * MB;
  const MYND_YFIR = 0.9 * MB, MYND_HLID = 2200;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Snið reiknað sjálft (toLocaleString fellur stundum í en-US).
  const staerd = b => b < 1024 ? b + ' B' : b < MB ? Math.round(b / 1024) + ' KB' : (b / MB).toFixed(1).replace('.', ',') + ' MB';

  function base64(buf) {
    const b = new Uint8Array(buf); let s = '';
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }

  // Stór mynd → minni JPEG. Takist það ekki (t.d. HEIC sem vafrinn les ekki) fer frumritið, innan hámarksins.
  async function smaekka(f) {
    if (!/^image\/(jpeg|png|webp)$/i.test(f.type || '') || f.size <= MYND_YFIR || typeof createImageBitmap !== 'function') return f;
    try {
      const m = await createImageBitmap(f, { imageOrientation: 'from-image' });
      const k = Math.min(1, MYND_HLID / Math.max(m.width, m.height));
      const c = document.createElement('canvas');
      c.width = Math.round(m.width * k); c.height = Math.round(m.height * k);
      const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height);
      if (m.close) m.close();
      const ut = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
      return ut && ut.size && ut.size < f.size ? new File([ut], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
    } catch (_) { return f; }
  }

  // Skrárnar sjálfar, án viðmóts. `breytt` er kallað þegar eitthvað hreyfist.
  function safn(breytt) {
    const skrar = []; let villur = [], lestur = Promise.resolve(), les = 0;
    const lata = () => { try { if (breytt) breytt(); } catch (_) {} };
    const heild = () => skrar.reduce((a, s) => a + s.staerd, 0);
    async function einn(f) {
      const lykill = f.name + '|' + f.size + '|' + (f.lastModified || 0);
      if (skrar.some(s => s.lykill === lykill || (s.nafn === f.name && s.upphafleg === f.size))) return;
      if (!f.size) { villur.push('„' + f.name + '“ er tóm skrá og fer ekki með.'); return; }
      const g = await smaekka(f);
      if (heild() + g.size > HAMARK) {
        villur.push('„' + f.name + '“ (' + staerd(g.size) + ') er of stór. Hámark er ' + HAMARK_MB + ' MB samtals í einum pósti.');
        return;
      }
      let efni;
      try { efni = base64(await g.arrayBuffer()); } catch (_) { efni = ''; }
      if (!efni) { villur.push('„' + f.name + '“ tókst ekki að lesa. Prófaðu að velja hana aftur.'); return; }
      skrar.push({ lykill, nafn: g.name, upphafleg: f.size, staerd: g.size, tegund: /^(message|multipart)\//i.test(g.type || '') ? 'application/octet-stream' : (g.type || ''), efni });   // base64 er bannað í message/* (RFC 2046)
    }
    function baeta(listi) {
      const nyjar = Array.prototype.slice.call(listi || []);
      if (!nyjar.length) return lestur;
      villur = []; les++; lata();
      // Ein í einu: hámarkið er samtala og símar ráða illa við margar stórar myndir í minni samtímis.
      lestur = lestur.then(async () => { for (const f of nyjar) { await einn(f); lata(); } }).then(() => { les--; lata(); });
      return lestur;
    }
    return {
      baeta, eyda(i) { skrar.splice(i, 1); villur = []; lata(); },
      listi: () => skrar.map(s => ({ nafn: s.nafn, staerd: s.staerd })), villa: () => villur.join('\n'), les: () => les > 0,
      // Bregðist skrá á meðan beðið er (smellt á Senda áður en hún var lesin) er KASTAÐ: pósturinn má aldrei fara án hennar þegjandi.
      async tilbuin() {
        if (les) { while (les) await lestur; if (villur.length) throw new Error(villur.join(' ') + ' Ekkert var sent.'); }
        // `eigin`: postur-senda les R-númer úr heitum skjala sem appið bjó til og merkir reikninginn sendan; heiti þessara skráa gerir það ekki.
        return skrar.map(s => Object.assign({ filename: s.nafn, content: s.efni }, s.tegund ? { contentType: s.tegund } : {}, { eigin: true }));
      },
    };
  }

  // Teiknuð skjöl og eigin skrár saman. Drive-skjöl teljast ekki: þjónninn sækir þau sjálfur.
  function ofStort(vidhengi) {
    const stafir = (vidhengi || []).reduce((a, v) => a + String((v && v.content) || '').length, 0);
    return stafir > HAMARK * 4 / 3 + 4096
      ? 'Viðhengin eru of stór saman (' + staerd(Math.round(stafir * 3 / 4)) + ', hámark ' + HAMARK_MB + ' MB). Taktu eitt út og sendu það í öðrum pósti. Ekkert var sent.' : '';
  }

  function setja(rot, o) {
    o = o || {};
    rot.innerHTML =
      '<div class="_ev-listi"></div>' +
      '<div class="_ev-villa" role="alert" style="display:none;white-space:pre-line;font-size:13px;line-height:1.4;color:#991b1b;margin:6px 0 0"></div>' +
      '<button type="button" class="_ev-baeta" style="display:block;width:100%;min-height:44px;margin-top:8px;padding:9px 14px;border:1.5px dashed #0f766e;background:#fff;color:#0b5f58;border-radius:8px;font:inherit;font-size:14px;font-weight:700;cursor:pointer">+ Bæta við viðhengi</button>' +
      '<input type="file" multiple class="_ev-inn" style="display:none" tabindex="-1" aria-hidden="true">';
    const listi = rot.querySelector('._ev-listi'), villa = rot.querySelector('._ev-villa'), takki = rot.querySelector('._ev-baeta'), inn = rot.querySelector('._ev-inn');
    const S = safn(teikna);
    function teikna() {
      const l = S.listi();
      listi.innerHTML = l.map((s, i) =>
        '<div style="display:flex;align-items:center;gap:8px;min-height:44px;font-size:13.5px;color:#0f172a">' +
          '<span style="flex:1;min-width:0;overflow-wrap:anywhere">📎 ' + esc(s.nafn) + ' <span style="color:#475569;white-space:nowrap">' + staerd(s.staerd) + '</span></span>' +
          '<button type="button" class="_ev-eyda" data-i="' + i + '" aria-label="Taka ' + esc(s.nafn) + ' út" style="flex:none;min-width:44px;min-height:44px;border:1px solid #cbd5e1;background:#fff;color:#991b1b;border-radius:8px;font:inherit;font-size:16px;font-weight:700;cursor:pointer">✕</button>' +
        '</div>').join('') + (S.les() ? '<div style="font-size:13px;color:#334155;padding:6px 0">Les skrá…</div>' : '');
      villa.textContent = S.villa(); villa.style.display = S.villa() ? '' : 'none';
      if (o.breyting) o.breyting(l.length);
    }
    takki.addEventListener('click', () => inn.click());
    inn.addEventListener('change', () => { const f = Array.prototype.slice.call(inn.files || []); inn.value = ''; return S.baeta(f); });
    listi.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('._ev-eyda'); if (b) S.eyda(+b.dataset.i); });
    return S;
  }

  window.EiginVidhengi = { setja, safn, ofStort };
})();
/* === END EIGIN VIÐHENGI === */
