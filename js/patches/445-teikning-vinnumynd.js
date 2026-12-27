/* === TEIKNING: VINNUMYNDIN — FÖST 3D-MYND OFAN FRÁ SEM VINNUSÝN (445) =======
 *
 * Agnar 07.10.2026, um 3D-sýnina ofan frá: „This view would be absolutely perfect as the image we put the fire
 * extinguisher in its places" · „it could really just be the picture we use as our work sheet" · „kanski fínt að geta
 * skipt á milli en hafa hina sem default myndina þegar hún er orðin tilbúin". Og svo: „ætti þá í raun ekki að vera
 * léttara að opna svona mynd tilbúna í stað þess að vera láta kerfið sækja og setja veggina … þegar hún er orðinn bara
 * föst mynd".
 *
 * ÞVÍ: hæðin fær FASTA mynd ofan frá — hæðin ein, án tækja og merkja. Hún fer í fötuna `turbopaint`
 * (vinnumynd/<félag>/<hæð>-<lykill>.jpg) og á hæðina sem haedir[].vinnumynd = { url, lykill, cam, heild, rammi, kort, … }
 * um TeiknVistun.skrifa (375), svo allar vélar opni hana STRAX — ekkert WebGL, engin veggjasmíði.
 *
 * AGNAR STÝRIR (07.10.2026: „mjög lengi að loadast,, fínt að geta ýtt á festa,,, og síðan bara endurteikna"):
 *   · „Festa" í 3D-sýninni: hæðin þaðan, ofan frá og án tækja (383 fastMynd), verður fasta myndin.
 *   · „Endurteikna" á myndinni: opnar lifandi 3D af hæðinni; ný mynd vistast þegar ýtt er á „Festa" þar.
 *   · „Nota sem vinnumynd" við raunsæja vinnuskjalið í Designer-3D (383): hreina Blender-myndin verður fasta myndin
 *     (festaMynd — sama snið, vörpunin úr Blender).
 *   · Úrelt mynd (veggjum, skurði eða teikningu breytt síðan hún var fest — lykillinn segir það): myndin sést SAMT strax
 *     og lína segir „Veggjum breytt síðan myndin var fest — Endurteikna". Ekkert endurbyggt sjálfkrafa — NEMA sjálfvirka
 *     verkferlið („Sjálfvirkt", leidrett.af = 'sjalfvirkt') hafi vistað veggina eftir að myndin var fest (08.10.2026).
 *     04.11.2026: þetta „NEMA" er horfið — úrelt mynd endursmíðast sjálf hvaðan sem veggjabreytingin kom (einu sinni á lykil í lotunni).
 *   · Fyrsta mynd TILBÚINNAR hæðar (leiðrétt í TurboPaint / veggjaLinur) sem á enga er smíðuð og fest sjálfkrafa einu
 *     sinni (383 smidaVinnumynd, hulið 3D) — svo hann þurfi ekki að muna það.
 *
 * TÆKIN eru teiknuð OFAN Á myndina (strigi), með sömu táknum og stærðarstillingu og 2D. Staða merkis (dílar frummyndar)
 * → heimur (kortið, sama vörpun og 3D) → mynd með vistaða fylkinu cam = P·V. Smellur → öfugt: geisli úr myndavélinni,
 * sker vegg (kassar eins og í 3D) eða gólf (y = 0) → dílar frummyndar. Á vegg fer tækið á flöt veggjarins þeim megin sem
 * smellt var (eins og festaAVegg). Allt fer um 433 (setjaTaeki / setjaEitt / faert / vistaAdThjoni) — SÖMU gögn og 2D.
 *
 * SÝNIN: „Vinnumynd · 2D · 3D" neðst til hægri. Vinnumyndin er sjálfgefin á hæð sem á fasta mynd (eða er tilbúin);
 * valið gildir aðeins í glugganum (ekki vistað). Hæðaflipar skipta um hæð. ✂ Skera / ✏ Veggir sýna 2D meðan þau eru virk.
 * ========================================================================== */
(() => {
  if (window.TeiknVinnumynd) return;

  const UTGAFA = 2, HAMARK = 2400, FATA = 'turbopaint', GAEDI = 0.9;
  // Útlit 3D-myndarinnar (stigar, gólfefni, veggjalitir) — hækkar þegar útlitið breytist svo vistaðar myndir endursmíðist: 3 = 21.10.2026 (stigar, grá steypugólf, ljóst parket, engir rauðir veggir), 8 = 22.10.2026 (staðlaðar innréttingar líka í „VS“ og baðrýmum án heitis), 9 = 22.10.2026 (nýir litir: ljós eik, kolgráir veggtoppar, blágrár bakgrunnshalli, fölblátt gler)
  // 10 = 05.11.2026: stigar úr TurboPaint í 3D, teikningin á gólfinu nær yfir allt húsið (op á útvegg yfir 1,2 m lokast), hök fyrir rauða brunaveggi og teikningu á gólfi (383).
  const UTLIT = 10;
  const GULL = '#d9b45a', DOKKT = 'rgba(20,18,15,.85)';
  const V = {
    modal: null, gamur: null, strigi: null, val: null,
    hRef: null, sig: null, haedId: null, lykill: '', tilbuin: false,
    myndir: {}, sokn: {}, smidar: {}, villa: {}, brotin: {}, veggir: {}, nyjar: {}, sjalfReynt: {}, urelt: false, festir: false,
    mynd: null, synilegur: false, stadaTexti: '',
    s: 1, x: 0, y: 0, teiknad: '', p: null, fingur: new Map(), klipa: 0, midja: null,
    opnad: 0, synt: 0, smidadMs: 0, raf: 0, hint: 0,
    gr: null, grCid: null, grSokn: false
  };
  const FP = () => window.FloorPlan;
  const TB = () => window.TeiknBord;
  const TM = () => window.TeiknMerking;
  const segja = t => { try { if (window.Toast && Toast.show) Toast.show(t); } catch (_) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const erStimpil = m => !!(m && (m.kind === 'sign' || (typeof m.unitId === 'string' && String(m.unitId).indexOf('s:') === 0)));

  /* ── lykill: hvenær er myndin úrelt ── */
  // TILBÚIN = veggir leiðréttir í TurboPaint (eða veggjaLinur) — aðeins slík hæð fær fyrstu myndina sjálfkrafa.
  function tilbuin(h) { return !!(h && h.image_url && (h.leidrett || (Array.isArray(h.veggjaLinur) && h.veggjaLinur.length > 0))); }
  function hash(s) {
    let a = 0x811c9dc5, b = 0x9747b28c;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  }
  // Slóð án uppruna (sama teikning hvort sem hún er vistuð með https://slokkvitaeki.netlify.app eða afstætt) og tölur
  // og lyklaröð staðlaðar — JSONB þjónsins raðar lyklum öðruvísi en vafrinn.
  // v2 (07.10.2026, lifandi próf 1404): leidrett.kl er EKKI lengur í lyklinum. „Vista í úttekt" í TurboPaint setur nýjan kl
  // í hvert sinn, líka þegar aðeins tæki voru sett og veggirnir eru óbreyttir (veggjaLinur eins upp á 0,1 díl). Þá sagði
  // myndin ranglega „Veggjum breytt síðan myndin var fest". Veggirnir sjálfir (vl, hv, pdf) og skurðurinn eru í lyklinum.
  // `v1` = gamla formúlan (með kl) — mynd sem var fest með henni telst áfram í lagi þar til kl breytist.
  function lykillHaedar(h, v1) {
    const sk = h.skurdur ? [h.skurdur.x, h.skurdur.y, h.skurdur.w, h.skurdur.h].map(n => Math.round(+n || 0)) : null;
    const vl = (Array.isArray(h.veggjaLinur) ? h.veggjaLinur : []).map(v => v ? [String(v.tegund || ''), +v.eld || 0, Math.round((+v.t || 0) * 10) / 10, (Array.isArray(v.p) ? v.p : []).map(n => Math.round(+n * 10) / 10)] : null);
    const hv = (Array.isArray(h.veggir) ? h.veggir : []).map(v => (Array.isArray(v) ? v : []).map(n => Math.round(+n || 0)));
    const pdf = Array.isArray(h.pdfVeggir) && h.pdfVeggir.length ? h.pdfVeggir.length + ':' + hash(JSON.stringify(h.pdfVeggir)) + ':' + (h.pdfFlokkar || []).join(',') : '';
    const url = String(h.image_url || '').replace(/^https?:\/\/[^/]+/i, '');
    if (v1) return 'v1-' + hash(JSON.stringify([url, sk, vl, hv, (h.leidrett && h.leidrett.kl) || '', pdf]));
    return 'v' + UTGAFA + '-' + hash(JSON.stringify([url, sk, vl, hv, pdf]));
  }
  const gildVm = vm => !!(vm && Array.isArray(vm.cam) && vm.cam.length === 16 && Array.isArray(vm.rammi) && Array.isArray(vm.heild) && vm.kort && vm.b > 0 && vm.h > 0);
  const vmLykill = vm => String(vm.lykill || '') + '@' + String(vm.t || '');
  // Fasta mynd hæðarinnar: sú nýjasta af þeirri sem hæðin ber (af þjóninum) og þeirri sem var fest HÉR rétt í þessu
  // (V.nyjar — hún er sýnd úr striganum strax, áður en upphleðslunni lýkur).
  function vmFyrir(h) {
    if (!h) return null;
    const a = h.vinnumynd && gildVm(h.vinnumynd) && h.vinnumynd.url ? h.vinnumynd : null, b = V.nyjar[h.id];
    if (b && (!a || String(b.t || '') >= String(a.t || ''))) return b;
    return a;
  }

  /* ── vörpun: frummynd ↔ heimur ↔ mynd (engin WebGL) ── */
  function heimur(vm, u, v) { const k = vm.kort; return [(u - k.sx) * k.f - k.gw / 2, (v - k.sy) * k.f - k.gh / 2]; }
  function varpa(vm, u, v) {
    const w = heimur(vm, u, v), e = vm.cam;
    const cx = e[0] * w[0] + e[8] * w[1] + e[12], cy = e[1] * w[0] + e[9] * w[1] + e[13], cw = e[3] * w[0] + e[11] * w[1] + e[15];
    return [(cx / cw + 1) / 2 * vm.heild[0] - vm.rammi[0], (1 - cy / cw) / 2 * vm.heild[1] - vm.rammi[1]];
  }
  // 4×4 andhverfa (dálkaröð — sama formúla og gl-matrix mat4.invert)
  function andhverfa(a) {
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null;
    det = 1 / det;
    return [
      (a11 * b11 - a12 * b10 + a13 * b09) * det, (a02 * b10 - a01 * b11 - a03 * b09) * det, (a31 * b05 - a32 * b04 + a33 * b03) * det, (a22 * b04 - a21 * b05 - a23 * b03) * det,
      (a12 * b08 - a10 * b11 - a13 * b07) * det, (a00 * b11 - a02 * b08 + a03 * b07) * det, (a32 * b02 - a30 * b05 - a33 * b01) * det, (a20 * b05 - a22 * b02 + a23 * b01) * det,
      (a10 * b10 - a11 * b08 + a13 * b06) * det, (a01 * b08 - a00 * b10 - a03 * b06) * det, (a30 * b04 - a31 * b02 + a33 * b00) * det, (a21 * b02 - a20 * b04 - a23 * b00) * det,
      (a11 * b07 - a10 * b09 - a12 * b06) * det, (a00 * b09 - a01 * b07 + a02 * b06) * det, (a31 * b01 - a30 * b03 - a32 * b00) * det, (a20 * b03 - a21 * b01 + a22 * b00) * det
    ];
  }
  const margf = (m, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w]; };
  // Veggir hæðarinnar sem kassar í heiminum — sömu mál og 3D teiknar (lengdir um hálfa þykkt, minnst 24 cm á þykkt).
  function veggjaGogn(lyk, vm) {
    const k = vm.kort, H = vm.veggH, lykV = lyk + '|' + V.lykill;     // veggir hæðarinnar NÚNA, í hnitum myndarinnar
    if (V.veggir[lykV]) return V.veggir[lykV];
    const T = TB(), hs = T && T.haedir ? T.haedir() : [], h = hs.find(x => x && x.id === V.haedId);
    const butar = h && T.vinnuButar ? T.vinnuButar(h, { x: k.sx, y: k.sy, w: k.sw || 1e9, h: k.sh || 1e9 }) : [];
    const kassar = butar.map((v, i) => {
      const ax = v[0] * k.f - k.gw / 2, az = v[1] * k.f - k.gh / 2, bx = v[2] * k.f - k.gw / 2, bz = v[3] * k.f - k.gh / 2;
      const L = Math.hypot(bx - ax, bz - az) || 1e-6, th = Math.max(0.8, H * 0.08, (v[4] || 0) * k.f || vm.sjalfg);
      return { i, cx: (ax + bx) / 2, cz: (az + bz) / 2, ux: (bx - ax) / L, uz: (bz - az) / L, hl: (L + th) / 2, ht: th / 2 };
    });
    return (V.veggir[lykV] = { butar, kassar, inv: andhverfa(vm.cam) });
  }
  /* Dílar myndarinnar → staður í dílum FRUMMYNDAR. Geislinn sker fyrst vegg (kassi) eða gólfið (y = 0). Á vegg: tækið
   * fer á flöt hans þeim megin sem smellt var — sama regla og festaAVegg í 3D (fjarlægð = hálf þykkt + 1,5 díll). */
  function afvarpa(lyk, vm, px, py, golf) {
    const G = veggjaGogn(lyk, vm); if (!G.inv) return null;
    const nx = (px + vm.rammi[0]) / vm.heild[0] * 2 - 1, ny = 1 - (py + vm.rammi[1]) / vm.heild[1] * 2;
    const o = margf(G.inv, nx, ny, -1), b = margf(G.inv, nx, ny, 1), d = [b[0] - o[0], b[1] - o[1], b[2] - o[2]];
    if (!(d[1] < -1e-12)) return null;
    let t = -o[1] / d[1], vegg = -1;
    const hH = vm.veggH / 2;
    for (const q of (golf ? [] : G.kassar)) {
      const ox = o[0] - q.cx, oz = o[2] - q.cz;
      const lo = [ox * q.ux + oz * q.uz, o[1] - hH, -ox * q.uz + oz * q.ux], ld = [d[0] * q.ux + d[2] * q.uz, d[1], -d[0] * q.uz + d[2] * q.ux];
      const ext = [q.hl, hH, q.ht];
      let t0 = -Infinity, t1 = Infinity, sker = true;
      for (let j = 0; j < 3; j++) {
        if (Math.abs(ld[j]) < 1e-12) { if (Math.abs(lo[j]) > ext[j]) { sker = false; break; } continue; }
        const ta = (-ext[j] - lo[j]) / ld[j], tb = (ext[j] - lo[j]) / ld[j];
        t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
        if (t0 > t1) { sker = false; break; }
      }
      if (sker && t0 > 0 && t0 < t) { t = t0; vegg = q.i; }
    }
    const k = vm.kort, wx = o[0] + d[0] * t, wz = o[2] + d[2] * t;
    let su = (wx + k.gw / 2) / k.f, sv = (wz + k.gh / 2) / k.f;          // dílar skornu myndarinnar
    if (vegg >= 0) {
      const v = G.butar[vegg], dx = v[2] - v[0], dy = v[3] - v[1], L2 = dx * dx + dy * dy || 1, L = Math.sqrt(L2);
      const tt = Math.max(0, Math.min(1, ((su - v[0]) * dx + (sv - v[1]) * dy) / L2)), qx = v[0] + dx * tt, qy = v[1] + dy * tt;
      let mx = -dy / L, my = dx / L;
      if ((su - qx) * mx + (sv - qy) * my < 0) { mx = -mx; my = -my; }
      const fj = (v[4] || 0) / 2 + 1.5;
      su = qx + mx * fj; sv = qy + my * fj;
    }
    return { u: su + k.sx, v: sv + k.sy, vegg };
  }

  /* ── gámurinn og stýringar ── */
  const takki = (virkt, auka) => 'height:34px!important;padding:0 13px!important;border:0!important;border-radius:0!important;margin:0!important;' +
    'background:' + (virkt ? GULL : DOKKT) + '!important;color:' + (virkt ? '#14120f' : '#fff') + '!important;font:700 12.5px system-ui,sans-serif!important;cursor:pointer;box-shadow:none!important;' + (auka || '');
  const ZK = 'width:42px;height:42px;border-radius:11px;border:1px solid rgba(255,255,255,.25);background:rgba(20,18,15,.88);color:#fff;font:700 20px system-ui;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0';
  function still() {
    if (document.getElementById('t445-css')) return;
    const st = document.createElement('style'); st.id = 't445-css';
    st.textContent =
      // 2D-stýringar undir myndinni sjást ekki á meðan (þysjun 2D, stika skurðar, merki utan teikningar)
      '#modal-floorplan.fp-synval-sest .fp-3d-btn{display:none!important}' +
      '#fp-main.fp-vm-virk>#fp-zoom,#fp-main.fp-vm-virk>#fp-hreinsa-stika,#fp-main.fp-vm-virk>#fp-merki-uti{visibility:hidden!important}' +
      '.fp-simi #fp-vm-zoom button{width:36px!important;height:36px!important}.fp-simi #fp-vm-zoom span{height:36px!important;line-height:36px!important;min-width:46px!important}' +
      // Endurteikna vinstra megin við þysjunina; á síma í næstu línu undir henni (rekst ekki á hæðaflipana)
      '#fp-vm-zoom .fp-vm-endur{order:-1}.fp-simi #fp-vm-zoom{max-width:210px}.fp-simi #fp-vm-zoom .fp-vm-endur{order:1;width:auto!important;padding:0 13px!important}' +
      // Úrelt mynd þar sem pláss er í efstu línunni: skýringin sest við „Endurteikna“ sem er þar fyrir og sá takki gyllist. Áður
      // stóðu tveir eins takkar hvor undir öðrum. Vanti plássið (og í síma) er borðinn eins og áður með sínum takka.
      '#fp-vinnusyn.fp-ur-samei #fp-vm-urelt{left:auto!important;transform:none!important;top:10px!important;right:var(--ur-h)!important;height:42px;box-sizing:border-box;padding:0 13px!important;white-space:nowrap}' +
      '#fp-vinnusyn.fp-ur-vinstri #fp-vm-urelt{left:10px!important;transform:none!important;top:52px!important}' +
      '#fp-vinnusyn.fp-ur-samei #fp-vm-urelt button{display:none!important}' +
      // Hæðafliparnir enda þar sem „Endurteikna“ og þysjunin byrja (fliparVikja); 215 px er þysjunin í 2D
      '#fp-main>#fp-haedir{max-width:calc(100% - var(--zm-b,215px))!important}' +
      '#fp-vinnusyn.fp-ur-samei #fp-vm-zoom .fp-vm-endur{background:' + GULL + '!important;color:#14120f!important;border-color:' + GULL + '!important}' +
      '#fp-synval button:focus-visible,#fp-vm-zoom button:focus-visible{outline:2px solid ' + GULL + ';outline-offset:-2px}';
    document.head.appendChild(st);
  }
  function tryggjaDom(main) {
    still();
    let g = main.querySelector('#fp-vinnusyn');
    if (!g) {
      g = document.createElement('div'); g.id = 'fp-vinnusyn';
      g.style.cssText = 'position:absolute;inset:0;z-index:7;display:none;background:#e6e9ec;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none';
      g.innerHTML = '<canvas id="fp-vm-strigi" style="position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none"></canvas>' +
        '<div id="fp-vm-stada" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:calc(100% - 40px);padding:11px 15px;border-radius:10px;background:rgba(20,18,15,.88);color:#f1ede4;font:600 13px system-ui,sans-serif;text-align:center;line-height:1.35;display:none;pointer-events:none"></div>' +
        '<div id="fp-vm-zoom" style="position:absolute;right:10px;top:10px;z-index:2;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:5px;font:700 13px system-ui,sans-serif">' +
          '<button type="button" data-z="ut" style="' + ZK + '" aria-label="Minnka" title="Minnka">−</button>' +
          '<span id="fp-vm-pct" style="min-width:52px;text-align:center;padding:0 4px;height:42px;line-height:42px;border-radius:11px;background:rgba(20,18,15,.88);color:#f1ede4">100%</span>' +
          '<button type="button" data-z="inn" style="' + ZK + '" aria-label="Stækka" title="Stækka">+</button>' +
          '<button type="button" data-z="passa" style="' + ZK + ';font-size:16px" aria-label="Passa í glugga" title="Passa í glugga">⤢</button>' +
          '<button type="button" data-a="endurteikna" class="fp-vm-endur" title="Endurteikna: lifandi 3D af hæðinni — ýttu á „Festa“ þar og nýja myndin verður vinnumyndin" style="height:42px;padding:0 15px;border-radius:11px;border:1px solid rgba(255,255,255,.25);background:rgba(20,18,15,.88);color:#fff;font:700 13px system-ui;cursor:pointer;white-space:nowrap">Endurteikna</button></div>' +
        // ÚRELT: veggjum / skurði / teikningu breytt síðan myndin var fest — myndin sést samt, ekkert endurbyggt sjálfkrafa
        '<div id="fp-vm-urelt" role="status" style="position:absolute;left:50%;transform:translateX(-50%);top:60px;z-index:3;display:none;align-items:center;gap:10px;max-width:calc(100% - 20px);padding:6px 6px 6px 12px;border-radius:10px;background:rgba(20,18,15,.9);color:#ffd27a;font:600 12.5px system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.35)">' +
          '<span>Veggjum breytt síðan myndin var fest</span>' +
          '<button type="button" data-a="endurteikna" style="height:30px;padding:0 12px;border-radius:8px;border:1px solid ' + GULL + ';background:' + GULL + ';color:#14120f;font:700 12.5px system-ui,sans-serif;cursor:pointer;white-space:nowrap">Endurteikna</button></div>' +
        '<div id="fp-vm-gr" style="position:absolute;left:10px;top:10px;z-index:3;display:none;flex-direction:column;align-items:flex-start;gap:6px;font:700 12px system-ui,sans-serif"></div>' +
        '<div id="fp-vm-hint" style="position:absolute;left:10px;bottom:10px;z-index:2;max-width:calc(100% - 330px);min-width:180px;padding:6px 10px;border-radius:9px;background:rgba(20,18,15,.85);color:#f1ede4;font:500 12px system-ui,sans-serif;line-height:1.35;pointer-events:none;display:none"></div>';
      main.appendChild(g);
      tengja(g);
      const grEl = g.querySelector('#fp-vm-gr');
      ['pointerdown', 'mousedown', 'touchstart', 'wheel'].forEach(ev => grEl.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
      grEl.addEventListener('click', e => {
        const b = e.target.closest('[data-gr],[data-gr-k]'); if (!b) return; e.stopPropagation();
        const st = Object.assign({ on: false, af: [] }, GRV());
        if (b.dataset.gr) st.on = !st.on; else { const k = b.dataset.grK, q = new Set(st.af || []); if (q.has(k)) q.delete(k); else q.add(k); st.af = Array.from(q); }
        grVista(st); grUi(); V.teiknad = ''; vekja();
      });
    }
    V.gamur = g; V.strigi = g.querySelector('#fp-vm-strigi');
    let s = main.querySelector('#fp-synval');
    if (!s) {
      s = document.createElement('div'); s.id = 'fp-synval';
      s.style.cssText = 'position:absolute;right:10px;bottom:10px;z-index:9;display:none;align-items:center;gap:6px';
      s.innerHTML = '<button type="button" id="fp-vm-vista" title="Vista vinnumyndina með tækjunum sem PNG — vinnuskjal" style="' + takki(false, 'border-radius:10px!important;border:1px solid rgba(255,255,255,.25)!important;display:none') + '">Vista mynd</button>' +
        '<div role="group" aria-label="Sýn" style="display:flex;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.25);box-shadow:0 4px 14px rgba(0,0,0,.35)">' +
        '<button type="button" data-syn="mynd" aria-pressed="false" title="Föst mynd ofan frá — settu tækin á hana" style="' + takki(false) + '">Vinnumynd</button>' +
        '<button type="button" data-syn="2d" aria-pressed="false" title="Upprunalega teikningin" style="' + takki(false, 'border-left:1px solid rgba(255,255,255,.18)!important') + '">2D</button>' +
        '<button type="button" data-syn="3d" aria-pressed="false" title="Lifandi þrívídd — snúa, ganga, Designer-3D" style="' + takki(false, 'border-left:1px solid rgba(255,255,255,.18)!important') + '">3D</button></div>';
      main.appendChild(s);
      s.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        e.stopPropagation();
        if (b.id === 'fp-vm-vista') { vistaVinnuskjal(); return; }
        const a = b.dataset.syn, T = TB(), opid3d = !!document.getElementById('fp-3d');
        if (a === '3d') { if (!opid3d && T && T.opna3d) T.opna3d({ haedId: V.haedId }); return; }
        V.val = a === '2d' ? '2d' : null;
        if (a === 'mynd') { delete V.villa[V.haedId + '|' + V.lykill]; const h0 = virkHaed(), vm0 = vmFyrir(h0); if (vm0) delete V.brotin[vmLykill(vm0)]; if (h0) { delete V.sjalfReynt[h0.id + '|' + V.lykill]; V.bedid = h0.id + '|' + V.lykill; } }
        if (opid3d && T && T.loka3d) T.loka3d();
        stilla(V.modal, true);
      });
    }
    V.synval = s;
  }

  /* ── staðsetning á skjánum ── */
  function skjaHnit(e) {
    const g = V.gamur, r = g.getBoundingClientRect(), zk = g.offsetWidth ? r.width / g.offsetWidth : 1;
    return { x: (e.clientX - r.left) / zk, y: (e.clientY - r.top) / zk, zk, inni: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom };
  }
  // Myndin fellur í svæðið MILLI stýringanna (sími: flipalínan + þysjun efst, sýnarvalið neðst — 442 rymi), svo
  // ekkert hylji hana (lifandi prófun 07.10.2026: hæðaflipadálkurinn huldi horn myndarinnar og tækin þar).
  // Tölva: { 0, 0 } og sama regla og áður (10 px spássía).
  function grunnur() {
    const M = V.mynd, g = V.gamur, cw = g.offsetWidth, ch = g.offsetHeight;
    const ry = V.rymi || { efst: 0, nedst: 0 }, h0 = ch - ry.efst - ry.nedst, spass = ry.efst || ry.nedst ? 0 : 20;
    const bs = Math.max(1e-6, Math.min((cw - 20) / M.b, (h0 - spass) / M.h));
    return { bs, ox: (cw - M.b * bs) / 2, oy: ry.efst + (h0 - M.h * bs) / 2, cw, ch };
  }
  // Glugginn breytir um stærð (tækjalistinn opnast í síma, spjaldið á tölvu): ÞYSJUÐ mynd heldur stærð og stað á skjánum.
  // V.x/V.y eru miðuð við grunnstærðina, sem breytist með glugganum — mælt 25.12.2026: 332 % í „Skoða" → „Tæki" færði
  // myndina um hálfan skjá og staðurinn sem verið var að skoða hvarf. Óþysjuð mynd (≤ 102 %) fellur áfram í gluggann.
  function haldaSyn(efst) {   // efst: hvar gámurinn byrjar á skjánum (staðbundin px)
    const g = grunnur(), f = V.fyrri, mynd = vmLykill(V.mynd.vm);
    V.fyrri = { bs: g.bs, ox: g.ox, oy: g.oy, cw: g.cw, ch: g.ch, efst, mynd };
    if (!f || f.mynd !== mynd || V.s <= 1.02 || (f.bs === g.bs && f.ox === g.ox && f.oy === g.oy && f.cw === g.cw && f.ch === g.ch)) return;
    const s = Math.min(12, V.s * f.bs / g.bs);
    if (s <= 1.02) { V.s = 1; V.x = 0; V.y = 0; return; }
    const breidd = f.cw !== g.cw, dx = breidd ? (g.cw - f.cw) / 2 : 0, dy = breidd ? (g.ch - f.ch) / 2 : f.efst - efst;   // sama breidd: kyrr á skjánum; önnur breidd: miðjan í miðju
    V.x += f.ox * V.s - g.ox * s + dx; V.y += f.oy * V.s - g.oy * s + dy; V.s = s;
  }
  // Auðu böndin ofan og neðan við myndina í 100 % (staðbundin px). Flögurnar (445 búnaðargreining, 478 Sía, 564 sími) setjast
  // þangað þegar þær komast fyrir, svo þær liggi ekki ofan á tækjunum. Þysjun breytir böndunum ekki: ekkert hoppar.
  function bond() {
    if (!synd() || !V.mynd || !V.gamur.offsetHeight) return null;
    const g = grunnur(); return { efst: g.oy, vinstri: g.ox, nedst: g.ch - g.oy - V.mynd.h * g.bs, haed: g.ch, thysjad: V.s > 1.02 };
  }
  const aSkja = (gr, px, py) => [V.x + (gr.ox + px * gr.bs) * V.s, V.y + (gr.oy + py * gr.bs) * V.s];
  const aMynd = (gr, sx, sy) => [((sx - V.x) / V.s - gr.ox) / gr.bs, ((sy - V.y) / V.s - gr.oy) / gr.bs];
  // Merki (hnit ritilsins = frummynd − hliðrun skurðar) → dílar frummyndar
  function frumHnit(m, M, rymi) {
    if (m.x > 1 || m.y > 1) return [m.x + rymi.x, m.y + rymi.y];
    const k = M.vm.kort; return [k.sx + m.x * (k.sw || 0), k.sy + m.y * (k.sh || 0)];
  }
  // Stærð tákns í skjápunktum við 100 % — sama regla og 2D (eigin stærð merkis, annars stilling hæðar/teikningar).
  function staerd100(m, grunnBreidd) {
    const eigin = Math.round(Number(m && m.staerd));
    if (eigin && isFinite(eigin)) return Math.max(10, Math.min(160, eigin));
    const T = TM();
    if (T && T.sjalfStaerd) return T.sjalfStaerd(grunnBreidd);
    return Math.max(32, Math.min(56, Math.round(grunnBreidd / 12) || 32));
  }
  function plan() { const F = FP(); return F && F.companyId ? F.plans[F.companyId] : null; }
  function teiknaMerkin(x, M, aStad, staerd, valid) {
    const F = FP(), p = plan(), rymi = TB().rymi ? TB().rymi() : { x: 0, y: 0 }, units = (F && F.units) || [];
    const grunnBreidd = V.gamur ? grunnur().bs * M.b : 600;
    ((p && p.markers) || []).forEach(m => {
      if (!m) return;
      if (window.TeiknSia && TeiknSia.falid(m, units)) return;   // falið með síunni (478)
      const fr = frumHnit(m, M, rymi), sp = aStad(fr[0], fr[1]), s = staerd(staerd100(m, grunnBreidd));
      if (!isFinite(sp[0]) || !isFinite(sp[1])) return;
      if (window.TeiknTakn && TeiknTakn.teiknaMerki) {
        try { TeiknTakn.teiknaMerki(x, m, sp[0], sp[1], s, units); } catch (_) {}
        // „Nýtt · <tegund>"-miðinn (tæki í bið, 434) líka á vinnumyndinni og í vinnuskjalinu
        try { if (TeiknTakn.erNytt && TeiknTakn.erNytt(m) && TeiknTakn.nyttMidi) TeiknTakn.nyttMidi(x, m, sp[0], sp[1], s); } catch (_) {}
      }
      else { x.beginPath(); x.arc(sp[0], sp[1], s / 2, 0, Math.PI * 2); x.fillStyle = m.color || '#c93c1d'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
      if (valid && (m === valid || (!erStimpil(m) && m.unitId === F._selectedUnitId && !(TM() && TM().valid && TM().valid())))) {
        x.beginPath(); x.arc(sp[0], sp[1], s * 0.62 + 4, 0, Math.PI * 2); x.strokeStyle = '#c9a54a'; x.lineWidth = 3; x.stroke();
      }
    });
  }
  /* ── BÚNAÐARGREINING SEM LAG ──────────────────────────────────────────────────────────────────────────────────────────────── */
  const GR_H = { sl: 'Slökkvitæki', bs: 'Slöngukefli', ut: 'ÚT', r: 'Reykskynjarar', hb: 'Handboðar', hiti: 'Hitaskynjarar', st: 'Stjórnstöð' };
  const GR_L = { sl: '#c93c1d', bs: '#1f5fbf', ut: '#2e7d32', r: '#8e24aa', hb: '#6a1b9a', hiti: '#e65100', st: '#4527a0' };
  const GR_T = { sl: 'S', bs: 'BS', ut: 'ÚT', r: 'R', hb: 'HB', hiti: 'H', st: '!' };
  const grKind = t => {
    const f = t.flokkur || 'slokkvibunadur', n = t.bunadur || '';
    return f === 'flotti' ? 'ut' : f === 'brunakerfi' ? (/reykskynjari/i.test(n) ? 'r' : /hita/i.test(n) ? 'hiti' : /handbo/i.test(n) ? 'hb' : 'st') : /slang|kefli/i.test(n) ? 'bs' : 'sl';
  };
  const GRV = () => { try { const v = window.Vidmot ? Vidmot.lesa('teikning.greining', null) : null; return v && typeof v === 'object' ? v : { on: false, af: [] }; } catch (_) { return { on: false, af: [] }; } };
  function grVista(v) { try { if (window.Vidmot) Vidmot.setja('teikning.greining', v); } catch (_) {} }
  function grHlada(cid) {
    if (V.grSokn || V.grCid === cid) return;
    const db = window.DB && DB.sb; if (!db) return;
    V.grSokn = true;
    db.from('bunadargreining').select('tki,teikningar').eq('company_id', cid).is('fjarlaegt_at', null).limit(1).then(q => {
      V.grSokn = false; V.grCid = cid; V.gr = (q && q.data && q.data[0]) || null; grUi(); V.teiknad = ''; vekja();
    }, () => { V.grSokn = false; V.grCid = cid; V.gr = null; grUi(); });
  }
  // atriði núverandi hæðar í ramma borðsins (sömu hnit og merki Teikningar)
  function grAtridi() {
    const G = V.gr; if (!G || !V.haedId) return [];
    const hh = virkHaed(), nafn = hh && hh.nafn;   // eldri atriði bera aðeins heiti hæðar (haed), ekki auðkenni
    const blod = {}; (G.teikningar || []).forEach(b => { if (b && b.id) blod[b.id] = b; });
    const ut = [];
    (G.tki || []).forEach(t => {
      if (!t || (t.haed_id ? t.haed_id !== V.haedId : t.haed !== nafn)) return;
      let uv = null;
      if (t.x != null && t.y != null && isFinite(+t.x) && isFinite(+t.y)) uv = [+t.x, +t.y];
      else if (t.bx != null && isFinite(+t.bx)) {
        const sh = blod[t.blad], vp = sh && sh.varpa;
        if (vp && vp.fx && vp.fy) uv = [vp.fx.k * +t.bx + vp.fx.c, vp.fy.k * +t.by + vp.fy.c]; else if (t.blad === t.haed_id) uv = [+t.bx, +t.by];
      }
      if (uv) ut.push({ u: uv[0], v: uv[1], k: grKind(t), id: t.audkenni || '' });
    });
    return ut;
  }
  function grUi() {
    const el = V.gamur && V.gamur.querySelector('#fp-vm-gr'); if (!el) return;
    const at = V.gr ? grAtridi() : [];
    if (!at.length) { el.innerHTML = ''; el.style.display = 'none'; return; }
    const st = GRV(), af = new Set(st.af || []), kinds = Object.keys(GR_H).filter(k => at.some(a => a.k === k));
    const hnappur = 'height:30px;padding:0 11px;border-radius:9px;border:1px solid rgba(255,255,255,.25);background:' + DOKKT + ';color:#f1ede4;font:700 12px system-ui,sans-serif;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px';
    el.style.display = 'flex';
    el.innerHTML = '<button type="button" data-gr="1" aria-pressed="' + !!st.on + '" title="Sýna hönnunarstaði búnaðargreiningarinnar (strikaðir hringir) á meðan tækin eru sett — tæki sem er komið á staðinn dofnar" style="' + hnappur + (st.on ? ';background:' + GULL + ';color:#14120f;border-color:' + GULL : '') + '">Búnaðargreining · ' + at.length + '</button>' +
      (st.on ? '<div style="display:flex;flex-wrap:wrap;gap:4px;max-width:100%">' + kinds.map(k => '<button type="button" data-gr-k="' + k + '" aria-pressed="' + !af.has(k) + '" style="' + hnappur + ';height:26px;padding:0 9px;font-size:11.5px;opacity:' + (af.has(k) ? '.45' : '1') + '"><i style="width:9px;height:9px;border-radius:50%;background:' + GR_L[k] + ';display:inline-block"></i>' + GR_H[k] + ' ' + at.filter(a => a.k === k).length + '</button>').join('') + '</div>' : '');
    grStada();
  }
  // stýringin liggur undir hæðaflipunum (þeir sitja yfir efra vinstra horninu) og undir „Veggjum breytt"-línunni; á mjóum glugga víkur hún fyrir þysjuninni til hægri
  function grStada() {
    const g = V.gamur, el = g && g.querySelector('#fp-vm-gr'); if (!el || el.style.display === 'none') return;
    const main = g.parentNode, fl = main && main.querySelector('#fp-haedir'), ur = g.querySelector('#fp-vm-urelt'), mr = main.getBoundingClientRect(), zk = main.offsetWidth ? mr.width / main.offsetWidth : 1;
    let y = 10;
    if (fl && fl.offsetParent) y = Math.max(y, (fl.getBoundingClientRect().bottom - mr.top) / zk + 8);
    if (ur && ur.style.display !== 'none') y = Math.max(y, (ur.getBoundingClientRect().bottom - mr.top) / zk + 6);
    let t = Math.round(y) + 'px', w = main.offsetWidth < 640 ? 'calc(100% - 232px)' : '340px', r = 'column';
    // tölva: ein röð í auða bandinu undir myndinni, ofan við sýnarvalið (46 px)
    const bd = main.offsetWidth >= 640 && !(V.rymi && (V.rymi.efst || V.rymi.nedst)) ? bond() : null;
    if (bd && bd.nedst - 46 >= 42) { t = Math.round(bd.haed - bd.nedst + (bd.nedst - 46 - 30) / 2) + 'px'; w = 'calc(100% - 20px)'; r = 'row'; }
    else if (bd && bd.vinstri >= 160 && bd.vinstri < 356) w = Math.floor(bd.vinstri - 14) + 'px';   // upprétt teikning: í auða bandið vinstra megin
    if (el.style.flexDirection !== r) el.style.flexDirection = r;
    if (el.style.top !== t) el.style.top = t;
    if (el.style.maxWidth !== w) el.style.maxWidth = w;
  }
  function fliparVikja(main, synileg) {
    const zm = V.gamur.querySelector('#fp-vm-zoom'), b = synileg && zm.offsetWidth ? zm.offsetWidth + 22 + 'px' : '';
    if (main.style.getPropertyValue('--zm-b') === b) return;
    if (b) main.style.setProperty('--zm-b', b); else main.style.removeProperty('--zm-b');
  }
  // Skýringin á úreltri mynd við hliðina á „Endurteikna“ í efstu línunni; aðeins mælt þegar eitthvað af þessu breytist
  function urStada(main, ur) {
    const zm = V.gamur.querySelector('#fp-vm-zoom'), eb = zm.querySelector('.fp-vm-endur'), fl = main.querySelector('#fp-haedir');
    const k = [ur.style.display, main.offsetWidth, zm.offsetWidth, eb.offsetWidth, fl ? fl.childElementCount + ':' + fl.textContent.length + ':' + fl.offsetHeight : '', main.offsetHeight, V.mynd && V.mynd.b + 'x' + V.mynd.h].join('|');
    if (V.urK === k) return; V.urK = k;
    let samei = false, vinstri = false;
    if (ur.style.display !== 'none' && eb.offsetWidth && fl) {
      const mr = main.getBoundingClientRect(), zk = main.offsetWidth ? mr.width / main.offsetWidth : 1;
      const h = Array.from(fl.children).reduce((x, b) => Math.max(x, b.getBoundingClientRect().right), mr.left), zv = zm.getBoundingClientRect().left;
      samei = (zv - h) / zk >= ur.firstElementChild.scrollWidth + 50;
      if (samei) V.gamur.style.setProperty('--ur-h', Math.round((mr.right - zv) / zk + 8) + 'px');
      else { const b = bond(), nedst = Array.from(fl.children).reduce((x, f) => Math.max(x, (f.getBoundingClientRect().bottom - mr.top) / zk), 0); vinstri = !!b && b.efst >= 88 && nedst <= 48 && main.offsetWidth >= 930 && !(V.rymi && (V.rymi.efst || V.rymi.nedst)); }   // síuröðin (478) á hægri helming bandsins
    }
    if (V.gamur.classList.contains('fp-ur-vinstri') !== vinstri) V.gamur.classList.toggle('fp-ur-vinstri', vinstri);
    if (V.gamur.classList.contains('fp-ur-samei') !== samei) V.gamur.classList.toggle('fp-ur-samei', samei);
  }
  const grFingur = () => { const st = GRV(); return st.on && V.gr ? 'g' + (st.af || []).join(',') + ':' + (V.gr.tki || []).length + ':' + V.haedId : ''; };
  // Myndir af tækjunum (img/taeki, 21.10.2026): ótengt tæki úr greiningu = rauða slökkvitækið án texta / rauða slöngukeflið / skynjarinn; aðrar gerðir (ÚT, handboði, stjórnstöð) halda hringnum
  const GR_MYND = { sl: ['slett', 0.52], bs: ['slanga_rod', 1.0], r: ['reykskynjari', 1.25], hiti: ['hitaskynjari', 1.25] };   // [skrá, breidd/hæð]
  const GR_IMG = {};
  function grMynd(k) {
    const d = GR_MYND[k]; if (!d) return null;
    let i = GR_IMG[d[0]];
    if (!i) { i = GR_IMG[d[0]] = new Image(); i.onload = () => { V.teiknad = ''; vekja(); }; i.src = '/img/taeki/' + d[0] + '.png'; }
    return i.complete && i.naturalWidth ? i : null;
  }
  function teiknaGreiningu(x, M, aStad, staerd) {
    const st = GRV(); if (!st.on || !V.gr) return;
    const at = grAtridi(); if (!at.length) return;
    const af = new Set(st.af || []), p = plan(), rymi = TB().rymi ? TB().rymi() : { x: 0, y: 0 };
    const raun = ((p && p.markers) || []).filter(m => m && !erStimpil(m)).map(m => frumHnit(m, M, rymi));
    const tol = Math.max(40, 0.022 * ((M.vm.kort && M.vm.kort.sw) || 4000)), grunnBreidd = V.gamur ? grunnur().bs * M.b : 600;
    const s = staerd(staerd100({}, grunnBreidd)) * 0.62;
    at.forEach(a => {
      if (af.has(a.k)) return;
      const sp = aStad(a.u, a.v); if (!isFinite(sp[0]) || !isFinite(sp[1])) return;
      const komid = raun.some(r => Math.hypot(r[0] - a.u, r[1] - a.v) < tol);
      x.save(); x.globalAlpha = komid ? 0.42 : 0.96;
      const mynd = grMynd(a.k);
      if (mynd) {
        // mynd af tækinu með mjúkum skugga á gólfi; auðkennið (S3, BS2) við hlið. Hvar tækið STENDUR = botn myndar á punktinum.
        const d = GR_MYND[a.k], h = s * (a.k === 'sl' ? 2.1 : a.k === 'bs' ? 1.55 : 1.0), w = h * d[1] * (mynd.naturalWidth / mynd.naturalHeight) / d[1];
        x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(sp[0], sp[1], w * 0.5, w * 0.16, 0, 0, Math.PI * 2); x.fill();
        x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = Math.max(2, s * 0.12); x.shadowOffsetY = Math.max(1, s * 0.05);
        x.drawImage(mynd, sp[0] - w / 2, sp[1] - h + h * 0.06, w, h);
        x.shadowColor = 'transparent';
        const m = a.id; if (m && (a.k === 'sl' || a.k === 'bs')) {
          x.font = '800 ' + Math.max(9, s * 0.34) + 'px system-ui,sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.lineWidth = Math.max(2.5, s * 0.1); x.strokeStyle = '#fff'; x.lineJoin = 'round';
          x.strokeText(m, sp[0] + w * 0.55, sp[1] - h * 0.42); x.fillStyle = GR_L[a.k]; x.fillText(m, sp[0] + w * 0.55, sp[1] - h * 0.42);
        }
        if (komid) { x.lineWidth = Math.max(2, s * 0.16); x.strokeStyle = '#2e9d4f'; x.beginPath(); x.moveTo(sp[0] + w * 0.4, sp[1] - h * 0.9); x.lineTo(sp[0] + w * 0.62, sp[1] - h * 0.74); x.lineTo(sp[0] + w * 1.0, sp[1] - h * 1.1); x.stroke(); }
        x.restore(); return;
      }
      x.beginPath(); x.arc(sp[0], sp[1], s / 2, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.62)'; x.fill();
      x.lineWidth = Math.max(1.6, s * 0.13); x.setLineDash([s * 0.3, s * 0.2]); x.strokeStyle = GR_L[a.k]; x.stroke(); x.setLineDash([]);
      x.fillStyle = GR_L[a.k]; x.font = '800 ' + Math.max(8, s * 0.36) + 'px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText((a.k === 'sl' || a.k === 'bs') && a.id ? a.id : GR_T[a.k], sp[0], sp[1] + s * 0.02);
      if (komid) { x.lineWidth = Math.max(2, s * 0.16); x.strokeStyle = '#2e9d4f'; x.beginPath(); x.moveTo(sp[0] + s * 0.22, sp[1] - s * 0.42); x.lineTo(sp[0] + s * 0.36, sp[1] - s * 0.28); x.lineTo(sp[0] + s * 0.62, sp[1] - s * 0.62); x.stroke(); }
      x.restore();
    });
  }
  function teikna(force) {
    const c = V.strigi, g = V.gamur; if (!c || !g || !V.synilegur) return;
    const cw = g.offsetWidth, ch = g.offsetHeight; if (cw < 2 || ch < 2) return;
    const M = V.mynd, F = FP(), p = plan(), T = TB(), rymi = T && T.rymi ? T.rymi() : { x: 0, y: 0 };
    const r = g.getBoundingClientRect(); if (M) haldaSyn(r.top / (r.width / cw || 1));
    const dpr = Math.min(3, (window.devicePixelRatio || 1) * (r.width / cw || 1));
    const valid = TM() && TM().valid ? TM().valid() : null;
    const cidG = F && F.companyId; if (cidG && V.grCid !== cidG) grHlada(cidG);
    const ry = V.rymi || { efst: 0, nedst: 0 };
    const fingur = [cw, ch, dpr, V.s, V.x, V.y, M ? vmLykill(M.vm) : '-', rymi.x, rymi.y, ry.efst, ry.nedst, F && F._selectedUnitId, valid && valid.unitId,
      M ? staerd100({}, grunnur().bs * M.b) : 0, window.TeiknTakn && TeiknTakn.fingrafar ? TeiknTakn.fingrafar() : '',
      ((p && p.markers) || []).map(m => m ? [m.unitId, m.x, m.y, m.rot || 0, m.staerd || '', m.sign || '', m.takn || '', m.color || ''].join(':') : '').join('|'),
      T && T.sameign && T.sameign(V.haedId) ? 'sameign' : '', grFingur(), window.TeiknFrumtakn ? TeiknFrumtakn.lykill(virkHaed()) : '', window.TeiknSia ? 'sia:' + TeiknSia.lykill() : ''].join(';');
    if (!force && fingur === V.teiknad) return;
    V.teiknad = fingur;
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#e6e9ec'; x.fillRect(0, 0, cw, ch);
    if (!M) return;
    const gr = grunnur();
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(M.img, V.x + gr.ox * V.s, V.y + gr.oy * V.s, M.b * gr.bs * V.s, M.h * gr.bs * V.s);
    // SAMEIGN (446, takkinn „Sameign" í Teikningu): íbúðir deyfðar, sameign og stigar gulleit — vörpuð með cam myndarinnar
    const samR = T && T.sameign ? T.sameign(V.haedId) : null;
    if (samR && window.TeiknSameign) {
      try {
        const k = M.vm.kort, L0 = V.x + gr.ox * V.s, T0 = V.y + gr.oy * V.s, Bw = M.b * gr.bs * V.s, Bh = M.h * gr.bs * V.s;
        x.save(); x.beginPath(); x.rect(L0, T0, Bw, Bh); x.clip();
        TeiknSameign.teikna(x, samR, (px, py) => { const q = varpa(M.vm, px + (samR.skx != null ? samR.skx : k.sx), py + (samR.sky != null ? samR.sky : k.sy)); return aSkja(gr, q[0], q[1]); }, [[L0, T0], [L0 + Bw, T0], [L0 + Bw, T0 + Bh], [L0, T0 + Bh]]);
        x.restore();
      } catch (e) { console.warn('[445] sameign', e); }
    }
    teiknaGreiningu(x, M, (u, v) => { const q = varpa(M.vm, u, v); return aSkja(gr, q[0], q[1]); }, s => s * V.s);
    // Hringir um táknin á upprunalega blaðinu (567), undir okkar eigin merkjum. Vörpunin er sú sama og tækin fá.
    try {
      const TF = window.TeiknFrumtakn, h = virkHaed(), bl = TF && ((h && h.frum && h.frum.b && h.frum) || (T && T.frum && T.frum() && { b: T.frum().naturalWidth || T.frum().width, h: T.frum().naturalHeight || T.frum().height }));
      if (bl) {
        const skja = (u, v) => { const q = varpa(M.vm, u, v); return aSkja(gr, q[0], q[1]); }, L0 = V.x + gr.ox * V.s, T0 = V.y + gr.oy * V.s, zk = r.width / cw || 1;
        const kt = M.vm.kort, a0 = skja(kt.sx, kt.sy + (kt.sh || 0)), a1 = skja(kt.sx + (kt.sw || bl.b), kt.sy + (kt.sh || 0));
        TeiknFrumtakn.teikna(x, { h, W: bl.b, H: bl.h, k: Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / (kt.sw || bl.b), skja, lagm: TF.lagmark(r.width, zk) / zk,
          mork: { v: Math.max(0, L0), e: Math.max(0, T0), h: Math.min(cw, L0 + M.b * gr.bs * V.s), n: Math.min(ch, T0 + M.h * gr.bs * V.s) } });
      }
    } catch (e) { console.warn('[445] frumtákn', e); }
    teiknaMerkin(x, M, (u, v) => { const q = varpa(M.vm, u, v); return aSkja(gr, q[0], q[1]); }, s => s * V.s, valid || (F && F._selectedUnitId != null ? {} : null));
    const pct = V.gamur.querySelector('#fp-vm-pct'), t = Math.round(V.s * 100) + '%'; if (pct && pct.textContent !== t) pct.textContent = t;
    if (!V.synt) V.synt = performance.now();
  }
  function thysja(f, mx, my) {
    const g = V.gamur; if (!g) return;
    if (mx == null) { mx = g.offsetWidth / 2; my = g.offsetHeight / 2; }
    const ns = Math.min(12, Math.max(0.5, V.s * f));
    V.x = mx - (mx - V.x) * (ns / V.s); V.y = my - (my - V.y) * (ns / V.s); V.s = ns;
  }
  function finna(e) {
    const M = V.mynd; if (!M) return null;
    const p = skjaHnit(e), gr = grunnur(), pl = plan(), rymi = TB().rymi ? TB().rymi() : { x: 0, y: 0 };
    let best = null, bd = 1e9;
    ((pl && pl.markers) || []).forEach(m => {
      if (!m) return;
      const fr = frumHnit(m, M, rymi), q = varpa(M.vm, fr[0], fr[1]), s = aSkja(gr, q[0], q[1]);
      const d = Math.hypot(p.x - s[0], p.y - s[1]), hit = staerd100(m, gr.bs * M.b) * V.s / 2 + 8;
      if (d <= hit && d <= bd) { bd = d; best = m; }
    });
    return best;
  }
  // Pointer → hnit ritilsins (dílar frummyndar − hliðrun skurðar), eða null utan myndar.
  // golf = satt: aðeins gólffletinum (veggjakassar hunsaðir). Tæki eru teiknuð á gólfhæð — dráttur verður að nota SÖMU vörpun, annars hoppar tækið
  // þegar bendillinn fer yfir vegg (geislinn lendir á veggkassanum og tækið er fest á vegghlið langt frá gólfpunktinum; Agnar 23.10.2026).
  function hnitUr(e, golf) {
    const M = V.mynd; if (!M || !V.gamur) return null;
    const p = skjaHnit(e); if (!p.inni) return null;
    const gr = grunnur(), q = aMynd(gr, p.x, p.y);
    if (q[0] < -2 || q[1] < -2 || q[0] > M.b + 2 || q[1] > M.h + 2) return null;
    const a = afvarpa(vmLykill(M.vm), M.vm, q[0], q[1], golf); if (!a || !isFinite(a.u) || !isFinite(a.v)) return null;
    const r = TB().rymi ? TB().rymi() : { x: 0, y: 0 };
    return { x: Math.round(a.u - r.x), y: Math.round(a.v - r.y), vegg: a.vegg };
  }

  /* ── atburðir á myndinni ── */
  function tengja(g) {
    const c = g.querySelector('#fp-vm-strigi');
    // newfeatures færir 2D-strigann með mousedown á #fp-main — ekki undir myndinni
    g.addEventListener('mousedown', e => e.stopPropagation());
    g.addEventListener('click', e => { const b = e.target.closest('[data-a="endurteikna"]'); if (!b) return; e.stopPropagation(); endurteikna(); });
    g.querySelector('#fp-vm-zoom').addEventListener('click', e => {
      const b = e.target.closest('[data-z]'); if (!b) return; e.stopPropagation();
      if (b.dataset.z === 'passa') { V.s = 1; V.x = 0; V.y = 0; } else thysja(b.dataset.z === 'inn' ? 1.35 : 1 / 1.35);
    });
    // Músarhjól = eitt þysjunarskref; klípa á snertifleti (ctrl+hjól) í hlutfalli við hreyfinguna; renna á snertifleti FÆRIR
    // (21.10.2026: hver smáatburður margfaldaði áður með 1,15 / 0,87 — sama regla og í 383 hjolAdgerd).
    // 19.11.2026: sama flokkun og 383 (window.TeiknHjolAdgerd) — músarhjól þysjar líka á fínskrefa-hjólum og við
    // skjástækkun; lárétt renna á snertifleti færir.
    c.addEventListener('wheel', e => {
      e.preventDefault(); e.stopPropagation();
      const p = skjaHnit(e);
      if (typeof window.TeiknHjolAdgerd === 'function') {
        const a = window.TeiknHjolAdgerd(e);
        if (a.f) thysja(a.f, p.x, p.y); else { V.x += a.dx / p.zk; V.y += a.dy / p.zk; }
        return;
      }
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, dx = e.deltaX * k, dy = e.deltaY * k;
      const wd = typeof e.wheelDeltaY === 'number' ? e.wheelDeltaY : null;
      const skref = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && (wd === null ? Number.isInteger(dy) : wd !== 0 && Math.abs(wd) % 120 === 0));
      if (skref) thysja(dy < 0 ? 1.15 : 0.87, p.x, p.y);
      else if (e.ctrlKey) thysja(Math.min(1.25, Math.max(0.8, Math.exp(-dy * 0.01))), p.x, p.y);
      else { V.x -= dx / p.zk; V.y -= dy / p.zk; }
    }, { passive: false });
    c.addEventListener('contextmenu', e => {
      e.preventDefault(); e.stopPropagation();
      const hit = finna(e), T = TM();
      if (T && T.opnaValmynd) T.opnaValmynd(e, hit);
    });
    c.addEventListener('pointerdown', e => {
      if (e.button === 2 || !V.mynd) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (_) {}
      if (e.pointerType === 'mouse') V.fingur.clear();
      V.fingur.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (V.fingur.size >= 2) {
        const q = V.p; if (q) { clearTimeout(q.lp); if (q.hit && q.dregid) { q.hit.x = q.fraX; q.hit.y = q.fraY; } }
        V.p = null; V.klipa = 0; V.midja = null; return;
      }
      const hit = finna(e);
      // Gripið er sjaldnast í miðju tækisins: geymum bilið milli bendils og miðju (í skjá-px) svo tækið hoppi ekki undir bendilinn í fyrsta skrefi (Agnar 23.10.2026)
      let gox = 0, goy = 0;
      if (hit) { try { const M = V.mynd, rymi = TB().rymi ? TB().rymi() : { x: 0, y: 0 }, fr = frumHnit(hit, M, rymi), q0 = varpa(M.vm, fr[0], fr[1]), s0 = aSkja(grunnur(), q0[0], q0[1]), p0 = skjaHnit(e); gox = (s0[0] - p0.x) * p0.zk; goy = (s0[1] - p0.y) * p0.zk; if (!isFinite(gox + goy) || Math.hypot(gox, goy) > 90 * p0.zk) gox = goy = 0; } catch (_) { gox = goy = 0; } }
      V.p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, hit, fraX: hit ? hit.x : 0, fraY: hit ? hit.y : 0, dregid: false, lp: 0, gox, goy };
      // löng ýting á tæki = valmyndin (Snúa · Breyta í · Fjarlægja), eins og í 2D
      if (hit) V.p.lp = setTimeout(() => { const q = V.p; if (!q || q.dregid || q.hit !== hit) return; V.p = null; const T = TM(); if (T && T.opnaValmynd) T.opnaValmynd({ clientX: q.x0, clientY: q.y0 }, hit); }, 480);
      c.style.cursor = 'grabbing';
    });
    c.addEventListener('pointermove', e => {
      const f = V.fingur.get(e.pointerId);
      if (!f) { if (V.mynd && e.pointerType === 'mouse') { const h = finna(e), T = TM(); c.style.cursor = h ? 'grab' : ((T && T.vopn && T.vopn()) || FP()._selectedUnitId != null ? 'crosshair' : 'default'); } return; }
      const zk = skjaHnit(e).zk, dx = (e.clientX - f.x) / zk, dy = (e.clientY - f.y) / zk;
      f.x = e.clientX; f.y = e.clientY;
      if (V.fingur.size >= 2) {
        const [a, b] = [...V.fingur.values()], fj = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const p = skjaHnit({ clientX: mx, clientY: my });
        if (V.klipa) thysja(fj / V.klipa, p.x, p.y);
        if (V.midja) { V.x += (mx - V.midja[0]) / zk; V.y += (my - V.midja[1]) / zk; }
        V.klipa = fj; V.midja = [mx, my]; return;
      }
      const q = V.p; if (!q || q.id !== e.pointerId) return;
      if (!q.dregid && Math.hypot(e.clientX - q.x0, e.clientY - q.y0) > 5) { q.dregid = true; clearTimeout(q.lp); }
      if (!q.dregid) return;
      if (q.hit) { const t = hnitUr({ clientX: e.clientX + (q.gox || 0), clientY: e.clientY + (q.goy || 0) }, true); if (t) { q.hit.x = t.x; q.hit.y = t.y; } }
      else { V.x += dx; V.y += dy; }
    });
    const upp = e => {
      V.fingur.delete(e.pointerId); if (V.fingur.size < 2) { V.klipa = 0; V.midja = null; }
      c.style.cursor = '';
      const q = V.p; if (!q || q.id !== e.pointerId) return;
      V.p = null; clearTimeout(q.lp);
      if (e.type === 'pointercancel') { if (q.hit && q.dregid) { q.hit.x = q.fraX; q.hit.y = q.fraY; } return; }
      if (q.dregid) {
        if (!q.hit) return;
        const t = hnitUr({ clientX: e.clientX + (q.gox || 0), clientY: e.clientY + (q.goy || 0) }, true); if (t) { q.hit.x = t.x; q.hit.y = t.y; }
        const T = TM();
        if (T && T.faert) T.faert(q.hit, q.fraX, q.fraY);
        else if (T) { try { TB().samstilla(); } catch (_) {} T.vistaAdThjoni(); }
        return;
      }
      smellur(e, q.hit);
    };
    c.addEventListener('pointerup', upp); c.addEventListener('pointercancel', upp);
  }
  // Smellur á myndina — sama röð og smellur á 2D-strigann (433 onCanvasClick): merki → velja það; vopnaður stimpill →
  // setja hann; valið tæki í listanum → setja / færa það hingað.
  function smellur(e, hit) {
    const T = TM(), F = FP(); if (!T || !F) return;
    if (hit) { T.velja(hit); return; }
    const p = hnitUr(e); if (!p) return;
    const vopn = T.vopn && T.vopn();
    if (vopn) { T.setjaEitt(vopn, p.x, p.y); T.vistaAdThjoni(); return; }
    if (T.valid && T.valid()) T.velja(null);
    const uid = F._selectedUnitId;
    if (uid == null) return;
    const nytt = T.setjaTaeki(uid, p.x, p.y);   // setjaTaeki sleppir valinu: eitt tæki í einu, næsti smellur setur ekkert
    if (nytt && T.velja) T.velja(nytt);
    T.vistaAdThjoni();
    segja('Staðsetning merkt ✓' + (p.vegg >= 0 ? ' — á vegg' : ''));
  }

  /* ── myndin: sækja vistaða, annars smíða einu sinni ── */
  // Minni lotunnar: strigi í fullri stærð er ~20 MB — aðeins sex nýjustu myndirnar geymast (sú sýnda alltaf).
  function geymaIMinni(lyk, M) {
    delete V.myndir[lyk]; V.myndir[lyk] = M;
    const lyklar = Object.keys(V.myndir);
    if (lyklar.length > 6) lyklar.slice(0, lyklar.length - 6).forEach(k => { if (k !== V.lykill) delete V.myndir[k]; });
  }
  function saekja(key, vm) {
    V.sokn[key] = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { delete V.sokn[key]; geymaIMinni(key, { img, vm, b: vm.b, h: vm.h }); };
    img.onerror = () => { delete V.sokn[key]; V.brotin[key] = true; console.warn('[445] vistuð vinnumynd fannst ekki', vm.url); };
    img.src = vm.url;
  }
  // Ný föst mynd úr 3D (fyrsta mynd sjálfkrafa, eða „Festa"): sýnd STRAX úr striganum, svo í fötuna og á þjóninn.
  async function nyFestMynd(h, r, hvernig) {
    const cid = FP().companyId, hid = h.id, url0 = h.image_url, lyk = lykillHaedar(h);
    const vm = { utgafa: UTGAFA, utlit: UTLIT, lykill: lyk, cam: r.cam, heild: r.heild, rammi: r.rammi, b: r.b, h: r.h, kort: r.kort, veggH: r.veggH, sjalfg: r.sjalfg,
      stigar: r.stigar && r.stigar.length ? r.stigar : (h.vinnumynd && h.vinnumynd.stigar) || undefined,
      frum: r.frum || h.frum || null, fest: hvernig, t: new Date().toISOString() };
    geymaIMinni(vmLykill(vm), { img: r.strigi, vm, b: r.b, h: r.h });
    V.nyjar[hid] = vm;
    try { await geyma(cid, hid, url0, lyk, r.strigi, vm); return true; }
    catch (e) { console.warn('[445] vinnumyndin vistaðist ekki á þjóninn', e); segja('Vinnumyndin sést hér en vistaðist ekki á þjóninn (' + ((e && e.message) || e) + ')'); return false; }
  }
  // FYRSTA mynd tilbúinnar hæðar: smíðuð í huldu 3D (383) og fest sjálfkrafa — einu sinni á hvern lykil í lotunni.
  async function smida(h, o) {
    const hid = h.id, lyk = V.lykill, t0 = performance.now();
    V.smidar[hid] = true; V.sjalfReynt[hid + '|' + lyk] = true;
    try {
      // Hraði: gagnvirk fyrsta smíði styttir OCR-biðina (383 heitiThak) nema bakgrunns-forsmíð (o.bak) — þar bíður enginn.
      const r = await TB().smidaVinnumynd(hid, Object.assign({ hamark: HAMARK }, (o && o.bak) ? {} : { heitiThak: 5000 }));
      V.smidadMs = Math.round(performance.now() - t0); V.tima = r.tima || null;
      delete V.smidar[hid];
      const hNu = (TB().haedir() || []).find(x => x && x.id === hid) || h;
      await nyFestMynd(hNu, r, 'sjalfvirkt');
    } catch (e) {
      delete V.smidar[hid];
      if (o && o.mjuk) { console.warn('[445] útlitsuppfærsla vinnumyndar tókst ekki — gamla myndin er áfram', e); return; }   // gamla myndin stendur
      if (!V.nyjar[hid]) { V.villa[hid + '|' + lyk] = (e && e.message) || String(e); console.warn('[445] vinnumynd', e); segja('Vinnumyndin tókst ekki (' + V.villa[hid + '|' + lyk] + ') — 2D sýnd.'); }
    }
  }
  /* ── BAKGRUNNS-FORSMÍÐ (Agnar 25.11.2026, „Bæði") ──────────────────────────────
   * Vandinn var ~15 s frost við FYRSTU sýn hæðar sem á enga vistaða vinnumynd (huldi 3D-smiðurinn keyrir þá á staðnum).
   * Hér forsmíðum við tilbúnar hæðir sem eiga ENGA mynd í bakgrunni (requestIdleCallback), eina í einu, á meðan glugginn
   * er opinn — svo þær opnist strax (0 ms) þegar flett er á þær, og vistist á þjóninn svo aðrar vélar og síminn fái þær
   * tilbúnar. Reglur:
   *   • ALDREI úrelt mynd endursmíðuð (það var tekið út 25.11) — aðeins hæðir ÁN myndar (vmFyrir falskt).
   *   • Keyrir EKKI á síma (.fp-simi): þung WebGL-bygging á að koma frá tölvunum/skrifstofuvélinni, síminn les tilbúið.
   *   • Ein í einu, aldrei samhliða gagnvirkri smíði (V.smidar/V.festir) — einn WebGL-gámur í einu.
   *   • Hættir strax ef glugginn lokast eða skipt er um félag; byggð hæð er ekki vistuð á annað félag.
   * lykillHaedar(h) gefur lykil HVERRAR hæðar (smida() keyrir á V.lykill virku hæðar — því sér fall hér). */
  let _bakId = 0, _bakVirkt = false;
  async function bakSmida(h, cid) {
    const hid = h.id, lyk = lykillHaedar(h);
    if (V.smidar[hid] || V.sjalfReynt[hid + '|' + lyk] || V.villa[hid + '|' + lyk]) return;
    V.smidar[hid] = true; V.sjalfReynt[hid + '|' + lyk] = true;
    try {
      const r = await TB().smidaVinnumynd(hid, { hamark: HAMARK });   // fullt OCR-þak — enginn bíður í bakgrunni
      delete V.smidar[hid];
      if (!modalOpid() || FP().companyId !== cid) return;             // gluggi lokaður eða annað félag á meðan → ekki vista
      const hNu = (TB().haedir() || []).find(x => x && x.id === hid) || h;
      await nyFestMynd(hNu, r, 'sjalfvirkt');
      try { V.teiknad = ''; } catch (_) {}                            // næsta tikk sýnir hana sé notandinn kominn á hæðina
    } catch (e) {
      delete V.smidar[hid];
      V.villa[hid + '|' + lyk] = (e && e.message) || String(e); console.warn('[445] bakgrunns-forsmíð', e);
    }
  }
  function bakgrunnsForsmidRadi() {
    if (_bakId || _bakVirkt) return;
    const idle = window.requestIdleCallback || (f => setTimeout(() => f(), 1200));
    _bakId = idle(async () => {
      _bakId = 0;
      const m = modalOpid(); if (!m || m.classList.contains('fp-simi')) return;
      const T = TB(), F = FP(); if (!T || !T.haedir || !F || !F.companyId) return;
      const cid = F.companyId;
      if (T.rodKomin && T.rodKomin() !== cid) { bakgrunnsForsmidRadi(); return; }       // bíða eftir röð þjónsins
      if (!kyrrt()) return;                                                              // verið að vinna í glugganum — tikk ræsir aftur
      if (_bakVirkt || V.festir || Object.keys(V.smidar).length) return;                 // eitthvað að byggjast — tikk ræsir aftur
      const hs = T.haedir() || [], virkId = (virkHaed() || {}).id;
      const h = hs.find(x => x && x.id && x.id !== virkId && tilbuin(x) && !vmFyrir(x) &&
        !V.smidar[x.id] && !V.sjalfReynt[x.id + '|' + lykillHaedar(x)] && !V.villa[x.id + '|' + lykillHaedar(x)]);
      if (!h) return;                                                                    // ekkert eftir að forsmíða
      _bakVirkt = true;
      try { await bakSmida(h, cid); } finally { _bakVirkt = false; }
      if (modalOpid() && FP().companyId === cid) bakgrunnsForsmidRadi();                 // næsta hæð
    }, { timeout: 4000 });
  }
  // „FESTA" í 3D-sýninni: hæðin sem er sýnd (ein), annars virka hæðin, annars sú neðsta — ofan frá, án tækja.
  async function festa(hid) {
    const T = TB(), syn = T && T.syn3d ? T.syn3d() : null;
    if (!syn || !syn.fastMynd) { segja('3D-sýnin er ekki tilbúin'); return false; }
    if (V.festir) return false;
    const ids = syn.haedIds ? syn.haedIds() : [], synd = syn.synilegar ? syn.synilegar() : ids, virk = virkHaed();
    hid = hid || (synd.length === 1 ? synd[0] : (virk && ids.indexOf(virk.id) >= 0 ? virk.id : ids[0]));
    const h = (T.haedir() || []).find(x => x && x.id === hid);
    if (!h) { segja('Fann ekki hæðina sem á að festa'); return false; }
    V.festir = true;
    try {
      let r = null;
      try { r = syn.fastMynd({ haedId: hid, hamark: HAMARK, anTaekja: true }); } catch (e) { console.warn('[445] festa', e); }
      if (!r) { segja('Gat ekki fest myndina — reyndu aftur'); return false; }
      V.val = null;
      Object.keys(V.villa).forEach(k => { if (k.indexOf(hid + '|') === 0) delete V.villa[k]; });
      if (T.loka3d) T.loka3d();
      segja('Vinnumynd fest' + (h.nafn ? ' — ' + h.nafn : '') + '. Teikningin opnast nú strax á henni.');
      return await nyFestMynd(h, r, 'festa');
    } finally { V.festir = false; }
  }
  // RAUNSÆTT VINNUSKJAL ÚR DESIGNER-3D (383, „Nota sem vinnumynd", Agnar 07.10.2026): hreina Blender-myndin (án tákna)
  // og vörpun hennar í sama sniði og fastMynd (strigi, cam, heild, rammi, kort …) — sama leið og Festa héðan í frá:
  // sýnd strax, svo JPEG í fötuna og haedir[].vinnumynd á þjóninn. 383 hefur þegar borið saman lykil hæðarinnar.
  // o.halda3d: 3D (og Designer-3D spjaldið) helst opið — fjölhæða-beiðni, þar sem hvert vinnuskjal verður vinnumynd sinnar
  // hæðar hvert á eftir öðru (08.10.2026)
  async function festaMynd(hid, r, hvernig, o) {
    const T = TB(), h = T && T.haedir ? (T.haedir() || []).find(x => x && x.id === hid) : null;
    if (!h || !r || !r.strigi || !Array.isArray(r.cam) || r.cam.length !== 16 || !(r.b > 0) || !(r.h > 0) || !r.kort) { segja('Gat ekki notað myndina sem vinnumynd'); return false; }
    if (V.festir) return false;
    V.festir = true;
    try {
      V.val = null;
      Object.keys(V.villa).forEach(k => { if (k.indexOf(hid + '|') === 0) delete V.villa[k]; });
      if (T.loka3d && !(o && o.halda3d)) T.loka3d();
      segja('Vinnumynd fest' + (h.nafn ? ' — ' + h.nafn : '') + (hvernig === 'qa' ? ' (QA-stíll)' : ' (raunsætt)') + '. Teikningin opnast nú strax á henni.');
      return await nyFestMynd(h, r, hvernig || 'raunsaett');
    } finally { V.festir = false; }
  }
  function endurteikna() {
    const T = TB(); if (!T || !T.opna3d) return;
    T.opna3d({ haedId: V.haedId });
    segja('Ýttu á „Festa" þegar sýnin er eins og þú vilt — þá verður hún vinnumynd hæðarinnar.');
  }
  // Myndin í fötuna, og vinnumynd hæðarinnar í FERSKA röð þjónsins um TeiknVistun.skrifa — aðeins hún breytist.
  async function geyma(cid, hid, url0, lyk, strigi, vm) {
    if (!window.DB || !DB.sb) throw new Error('engin tenging');
    const blob = await new Promise((res, rej) => { try { strigi.toBlob(b => (b ? res(b) : rej(new Error('myndin varð ekki til'))), 'image/jpeg', GAEDI); } catch (e) { rej(e); } });
    const slod = 'vinnumynd/' + cid + '/' + hid + '-' + lyk + '.jpg';
    const up = await DB.sb.storage.from(FATA).upload(slod, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
    if (up && up.error) throw new Error('upphleðsla: ' + (up.error.message || up.error));
    const pub = DB.sb.storage.from(FATA).getPublicUrl(slod);
    vm.url = pub && pub.data && pub.data.publicUrl;
    if (!vm.url) throw new Error('engin slóð á myndina');
    // Sama slóð þegar hæðin er fest aftur án breytinga á veggjum (Endurteikna → Festa): skráin er yfirskrifuð en
    // vafrar geyma hana í ár (cacheControl) — aðrar vélar sæju gömlu myndina. Útgáfan í slóðinni = tími festingar.
    vm.url += (vm.url.indexOf('?') < 0 ? '?' : '&') + 'v=' + (Date.parse(vm.t) || Date.now()).toString(36);
    vm.kb = Math.round(blob.size / 1024);
    const sama = x => x && x.id === hid && (x.image_url || null) === (url0 || null) && lykillHaedar(x) === lyk;
    const T = TB(), heima = T && T.haedir && FP() && FP().companyId === cid ? T.haedir().find(sama) : null;
    if (heima) heima.vinnumynd = vm;                                      // næstu skrif héðan (433, Vista) bera hana með
    const r = await DB.sb.from('teikning_bord').select('company_id,markers,image_url,haedir,updated_at').eq('company_id', cid).limit(1);
    const row = r && !r.error && r.data && r.data[0];
    if (!row || !Array.isArray(row.haedir) || !row.haedir.some(sama)) return false;   // hæðin ekki á þjóninum enn — fer með næstu vistun
    const haedir = row.haedir.map(x => (sama(x) ? Object.assign({}, x, { vinnumynd: vm }) : x));
    const nyr = { company_id: cid, markers: (haedir[0] && haedir[0].markers) || row.markers || [], image_url: (haedir[0] && haedir[0].image_url) || row.image_url || null, haedir, updated_at: new Date().toISOString() };
    const s = window.TeiknVistun && TeiknVistun.skrifa ? await TeiknVistun.skrifa(cid, nyr) : { error: new Error('vistunarleiðin (375) vantar') };
    if (s && s.error) throw new Error(s.error.message || String(s.error));
    return true;
  }
  const SMIDA_TXT = 'Smíða vinnumynd hæðarinnar úr veggjunum — aðeins í þetta eina skipti, svo opnast hún strax.';
  /* ── SMÍÐIN BÍÐUR ÞAR TIL ENGINN ER AÐ VINNA (Agnar 27.12.2026, Center Hótel Plaza: „gríðalega lengi að opnast hver hæð") ──
   * Mælt sama dag: ein vinnumynd tekur 34 s og glugginn er frosinn í 31 þeirra, líka í „bakgrunns"-forsmíðinni; á meðan sást
   * aðeins „Smíða vinnumynd…" en ekki teikningin. Nú sést 2D-teikningin strax á hæð sem á enga mynd og smíðin (virk hæð og hinar)
   * byrjar aðeins þegar hvorki hefur verið hreyfð mús, snert né slegið á lykil í KYRRT ms. Aldrei í síma. „Vinnumynd"-takkinn
   * biður um hana strax (V.bedid). forsmidaAllar() er óbreytt: hún er kölluð viljandi. */
  const KYRRT = 90000;
  let _hreyft = 0;
  ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'].forEach(t => window.addEventListener(t, () => { _hreyft = performance.now(); }, { capture: true, passive: true }));
  function kyrrt() {
    const m = modalOpid();
    return !!m && !m.classList.contains('fp-simi') && performance.now() - Math.max(_hreyft, V.opnad || 0) > KYRRT;
  }
  function tryggjaMynd(h) {
    V.bida = false;
    const vm = vmFyrir(h);
    if (vm) {
      const key = vmLykill(vm);
      V.urelt = vm.lykill !== V.lykill && vm.lykill !== V.lykillV1;        // veggjum, skurði eða teikningu breytt síðan hún var fest
      // ÚRELT MYND ENDURSMÍÐAST SJÁLF (Agnar 04.11.2026, Nesdekk Breiðhöfði 13: „til að skipta um mynd … taktu þessa reglu burt"):
      // áður gerðist það aðeins ef Sjálfvirkt vistaði veggina (08.10.2026) — veggir vistaðir úr TurboPaint á eftir sátu eftir með
      // gömlu myndina (hillur sem veggir, ekkert gólf) þar til ýtt var á „Endurteikna" og „Festa". Nú smíðast hún upp á nýtt, einu sinni
      // á lykil í lotunni, hvaðan sem veggjabreytingin kom; gamla myndin sést á meðan. „Endurteikna" er áfram til fyrir þá sem vilja
      // stilla sýnina sjálfir.
      // Agnar 25.11.2026: „tilbúnar teikningar bara vistaðar á supabase. Ekki stöðugt vera að gera allt aftur... opna
      // bara síðustu vistuðu mynd." Vistaða myndin opnast EINS OG HÚN ER — ekkert endurbyggt sjálfkrafa þó lykillinn hafi
      // hliðrast (úrelt) eða útlitið sé eldra en UTLIT. „Veggjum breytt"-borðinn (#fp-vm-urelt, l.195) + „Endurteikna" /
      // „Festa" standa eftir fyrir þann sem vill teikna upp á nýtt, og „Sjálfvirkt" smíðar allt verkferlið. V.urelt er
      // áfram reiknað (l.680) svo borðinn sjáist. Áður endursmíðaðist úrelt mynd (var l.686) og eldra útlit sjálfkrafa —
      // það olli „stöðugt gera allt aftur", því lykillinn hliðrast við sjálfvirkan skurð/PDF-vegglestur hverrar opnunar.
      const til = V.myndir[key]; if (til) return til;
      if (!V.brotin[key]) {
        if (V.sokn[key]) { V.stadaTexti = 'Opna vinnumynd…'; return null; }
        if (vm.url) { V.stadaTexti = 'Opna vinnumynd…'; saekja(key, vm); return null; }
      }
      // myndin fannst ekki í fötunni: eins og engin mynd væri — fyrsta smíði ef hæðin er tilbúin, annars 2D
      if (!tilbuin(h)) { V.villa[h.id + '|' + V.lykill] = 'vistaða myndin fannst ekki'; return null; }
    }
    V.urelt = false;
    const bedid = V.bedid === h.id + '|' + V.lykill;
    if (V.smidar[h.id]) { V.stadaTexti = SMIDA_TXT; V.bida = !bedid; return null; }
    if (!tilbuin(h) || V.sjalfReynt[h.id + '|' + V.lykill]) return null;
    // Engin mynd: smíða og festa — en ekki fyrr en röð þjónsins er komin (önnur vél gæti átt hana), mest 6 s bið.
    const T = TB(), cid = FP().companyId;
    if (T.rodKomin && T.rodKomin() !== cid && performance.now() - V.opnad < 6000) { V.stadaTexti = 'Sæki teikninguna…'; return null; }
    if (!bedid) { V.bida = true; if (!kyrrt() || V.festir || Object.keys(V.smidar).length) return null; }   // 2D sést á meðan
    V.stadaTexti = SMIDA_TXT;
    smida(h);
    return null;
  }

  /* ── stýring: hvaða sýn, á hvaða hæð ── */
  function modalOpid() {
    const m = document.getElementById('modal-floorplan');
    if (!m || !m.isConnected) return null;
    if (m.classList.contains('open')) return m;
    if (m.style.display && m.style.display !== 'none') return m;
    return null;
  }
  function virkHaed() {
    const T = TB(), F = FP(); if (!T || !T.haedir || !F || !F.companyId) return null;
    const hs = T.haedir(); return (hs && hs[T.virk ? T.virk() : 0]) || null;
  }
  function hamur() {
    if (!V.tilbuin || V.val === '2d' || V.villa[V.haedId + '|' + V.lykill]) return '2d';
    const T = TB(); if (T && T.hamur && T.hamur()) return '2d';
    return 'mynd';
  }
  function stilla(m, strax) {
    const F = FP(), T = TB();
    if (!m || !F || !F.companyId || !T || !T.haedir) return;
    const main = m.querySelector('#fp-main'); if (!main) return;
    if (V.modal !== m) {
      // nýr gluggi: sýnin sjálfgefin aftur (valið er ekki vistað), og myndavalið hreint
      V.modal = m; V.val = null; V.bedid = ''; V.bida = false; V.hRef = null; V.sig = null; V.haedId = null; V.s = 1; V.x = 0; V.y = 0; V.p = null; V.fingur.clear();
      V.villa = {}; V.brotin = {}; V.sjalfReynt = {}; V.teiknad = ''; V.opnad = performance.now(); V.synt = 0; V.hint = 0; V.gamur = null; V.synval = null; V.gr = null; V.grCid = null;
    }
    tryggjaDom(main);
    // Rými stýringanna (442) — lesið einu sinni í ramma; teikna() endurteiknar ef það breytist
    const S = window.TeiknSimastjorn;
    const ry = S && S.rymi ? S.rymi(main) : null;
    if (ry && (!V.rymi || ry.efst !== V.rymi.efst || ry.nedst !== V.rymi.nedst)) V.rymi = ry;
    const h = virkHaed();
    const sig = h ? [h, h.image_url, h.skurdur, h.veggjaLinur, (h.veggir || []).length, h.leidrett, h.vinnumynd, h.pdfVeggir, h.pdfFlokkar] : [null];
    if (!V.sig || sig.length !== V.sig.length || sig.some((x, i) => x !== V.sig[i])) {
      const hid = h && h.id;
      if (hid !== V.haedId) { V.s = 1; V.x = 0; V.y = 0; V.p = null; }
      V.sig = sig; V.hRef = h; V.haedId = hid; V.lykill = h ? lykillHaedar(h) : ''; V.lykillV1 = h ? lykillHaedar(h, true) : '';
    }
    // sýnd á mynd: hæð sem á fasta mynd (líka handfesta á skönnun), eða tilbúin hæð sem fær hana sjálfkrafa
    V.tilbuin = !!h && (tilbuin(h) || !!vmFyrir(h));
    const ham0 = hamur(), opid3d = !!document.getElementById('fp-3d');
    V.mynd = ham0 === 'mynd' ? tryggjaMynd(h) : null;
    const ham = ham0 === 'mynd' && !V.mynd && V.bida ? '2d' : ham0;   // engin mynd til enn: teikningin sjálf, ekki tómur gluggi
    const synilegur = ham === 'mynd';
    if (V.synilegur !== synilegur || strax) {
      V.synilegur = synilegur; V.teiknad = '';
      V.gamur.style.display = synilegur ? 'block' : 'none';
      main.classList.toggle('fp-vm-virk', synilegur);
    }
    // stöðutexti meðan myndin er sótt eða smíðuð
    const st = V.gamur.querySelector('#fp-vm-stada'), stTxt = synilegur && !V.mynd ? V.stadaTexti : '';
    if (st._t !== stTxt) { st._t = stTxt; st.textContent = stTxt; st.style.display = stTxt ? 'block' : 'none'; }
    fliparVikja(main, synilegur);
    // úrelt mynd: lína efst, undir hæðaflipunum
    const ur = V.gamur.querySelector('#fp-vm-urelt'), urSyn = synilegur && V.mynd && V.urelt && !opid3d ? 'flex' : 'none';
    if (ur.style.display !== urSyn) {
      ur.style.display = urSyn;
      if (urSyn === 'flex') { const fl = main.querySelector('#fp-haedir'), mr = main.getBoundingClientRect(), zk = main.offsetWidth ? mr.width / main.offsetWidth : 1; ur.style.top = Math.max(60, fl ? (fl.getBoundingClientRect().bottom - mr.top) / zk + 8 : 60) + 'px'; }
    }
    urStada(main, ur);
    grStada();
    // leiðsögn í 8 s þegar myndin sést fyrst í glugganum
    const hint = V.gamur.querySelector('#fp-vm-hint');
    if (synilegur && V.mynd && !V.hint) {
      // mjór gluggi (sími): leiðsögnin fer upp fyrir sýnarvalið í stað þess að liggja undir „Vista mynd"
      const mjor = main.offsetWidth < 640;
      hint.style.bottom = mjor ? '58px' : '10px'; hint.style.maxWidth = mjor ? 'calc(100% - 20px)' : 'calc(100% - 330px)'; hint.style.minWidth = mjor ? '0' : '180px';
      V.hint = performance.now(); hint.textContent = 'Veldu tæki eða merki á ræmunni og smelltu á myndina · dragðu tæki til að færa · smelltu á tæki til að snúa, breyta eða fjarlægja'; hint.style.display = 'block'; }
    if (V.hint && hint.style.display !== 'none' && performance.now() - V.hint > 8000) hint.style.display = 'none';
    // sýnarvalið: aðeins á tilbúinni hæð
    const sv = V.synval, virkt = opid3d ? '3d' : ham;
    const svSyn = V.tilbuin ? 'flex' : 'none';
    if (sv.style.display !== svSyn) sv.style.display = svSyn;
    // „🧊 3D“ í hausnum er óþarfur meðan sýnarvalið (Vinnumynd · 2D · 3D) sést — Agnar 22.10.2026: „2 3D takkar ???“
    { const mdl = document.getElementById('modal-floorplan'), sest = svSyn === 'flex'; if (mdl && mdl.classList.contains('fp-synval-sest') !== sest) mdl.classList.toggle('fp-synval-sest', sest); }
    sv.querySelectorAll('[data-syn]').forEach(b => {
      const a = b.dataset.syn === virkt;
      if (b.getAttribute('aria-pressed') !== String(a)) {
        b.setAttribute('aria-pressed', String(a));
        b.style.setProperty('background', a ? GULL : DOKKT, 'important'); b.style.setProperty('color', a ? '#14120f' : '#fff', 'important');
      }
    });
    const vb = sv.querySelector('#fp-vm-vista'), vbSyn = synilegur && V.mynd && !opid3d ? 'inline-flex' : 'none';
    if (vb.style.display !== vbSyn) { vb.style.setProperty('display', vbSyn); vb.style.setProperty('align-items', 'center'); }
    if (synilegur) teikna(strax);
    bakgrunnsForsmidRadi();   // Hraði: forsmíða óbyggðar hæðir í bakgrunni (desktop) svo þær opnist strax — sjá bakSmida
  }
  function ramma() {
    V.raf = 0;
    const m = modalOpid();
    if (!m) { V.modal = null; return; }
    try { stilla(m); } catch (e) { console.warn('[445]', e); }
    V.raf = requestAnimationFrame(ramma);
  }
  function vekja() { if (!V.raf && modalOpid()) V.raf = requestAnimationFrame(ramma); }

  /* ── vinnuskjal: myndin og tækin í einni PNG ── */
  function vistaVinnuskjal() {
    const M = V.mynd; if (!M) return;
    try {
      const c = document.createElement('canvas'); c.width = M.b; c.height = M.h;
      const x = c.getContext('2d');
      x.drawImage(M.img, 0, 0, M.b, M.h);
      // tákn í sömu stærð miðað við húsið og á skjánum við 100 %
      const gr = grunnur();
      teiknaMerkin(x, M, (u, v) => varpa(M.vm, u, v), s => s / gr.bs, null);
      const haus = document.querySelector('#modal-floorplan h1, #modal-floorplan h2, #modal-floorplan h3');
      const stadur = String((haus && haus.textContent) || '').replace(/^\s*Teikning\s*[—–-]\s*/, '').trim();
      const h = virkHaed(), d = new Date();
      const dags = String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
      const nafn = ['Vinnuskjal', stadur, h && h.nafn, dags].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.png';
      c.toBlob(b => {
        if (!b) { segja('Gat ekki vistað mynd'); return; }
        const url = URL.createObjectURL(b), a = document.createElement('a');
        a.href = url; a.download = nafn; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        segja('Myndin vistaðist: ' + nafn);
      }, 'image/png');
    } catch (e) { segja('Gat ekki vistað mynd: ' + ((e && e.message) || e)); }
  }

  /* ── fara að merki (smellur á tæki í listanum) ── */
  function faraAd(px, py) {
    const M = V.mynd; if (!M || px == null) return;
    const rymi = TB().rymi ? TB().rymi() : { x: 0, y: 0 }, fr = frumHnit({ x: px, y: py }, M, rymi), q = varpa(M.vm, fr[0], fr[1]), gr = grunnur();
    if (V.s < 1.6) V.s = 1.8;
    V.x = gr.cw / 2 - (gr.ox + q[0] * gr.bs) * V.s; V.y = gr.ch / 2 - (gr.oy + q[1] * gr.bs) * V.s;
  }

  window.TeiknVinnumynd = {
    // 433 strigaHnit: undefined = myndin ekki sýnd (2D ræður) · null = utan myndar · { x, y } = hnit ritilsins
    hnit: e => (synd() ? hnitUr(e) : undefined),
    synd,
    // Sýnir búnaðargreiningin slökkvitæki og slöngur hæðarinnar á myndinni? (567: þá engir hringir ofan á) — meðan hún er sótt: já, svo hringir blikki ekki
    synirTaeki: () => synd() && !!GRV().on && (V.gr ? grAtridi().some(a => a.k === 'sl' || a.k === 'bs') : !!V.grSokn || V.grCid == null),
    bond,
    faraAd,
    varpa: (vm, u, v) => varpa(vm, u, v),
    afvarpa: (vm, px, py) => afvarpa(vmLykill(vm), vm, px, py),
    festa,
    festaMynd,
    endurteikna,
    lykill: h => lykillHaedar(h),
    tilbuin,
    // Hraði (25.11.2026, „Bæði" — Part 2): forsmíða ALLAR tilbúnar hæðir þessa félags sem eiga enga vistaða mynd, eina í
    // einu, og vista á þjóninn. Köllun fyrir sjálfvirkni (luna-bridge headless harness: opna félag → forsmidaAllar → næsta)
    // og handvirkt. Byggir aldrei úrelta mynd. Skilar { smidad, eftir, cid }. Glugginn verður að vera opinn á félaginu.
    forsmidaAllar: async () => {
      const T = TB(), F = FP(); if (!T || !T.haedir || !F || !F.companyId) return { smidad: 0, eftir: 0, villa: 'enginn gluggi' };
      const cid = F.companyId; let smidad = 0;
      const eftir = () => (T.haedir() || []).filter(h => h && h.id && tilbuin(h) && !vmFyrir(h) && !V.villa[h.id + '|' + lykillHaedar(h)]);
      for (let varnagli = 0; varnagli < 60; varnagli++) {
        if (!modalOpid() || FP().companyId !== cid) break;
        if (V.festir || Object.keys(V.smidar).length) { await new Promise(r => setTimeout(r, 400)); continue; }
        const h = eftir()[0]; if (!h) break;
        await bakSmida(h, cid);
        if (vmFyrir(h)) smidad++; else break;   // villa á hæðinni → hætta svo lykkjan festist ekki
      }
      return { smidad, eftir: eftir().length, cid };
    },
    // prófanir: staðan eins og hún er
    stada: () => ({
      ham: V.modal ? (V.bida && !V.mynd ? '2d' : hamur()) : null, opid3d: !!document.getElementById('fp-3d'), haedId: V.haedId, lykill: V.lykill, tilbuin: V.tilbuin,
      mynd: !!V.mynd, synd: synd(), urelt: !!(V.mynd && V.urelt), villa: V.villa[V.haedId + '|' + V.lykill] || null, smidar: !!V.smidar[V.haedId], opnad: V.opnad, synt: V.synt, smidadMs: V.smidadMs, tima: V.tima || null,
      vm: V.mynd ? V.mynd.vm : null, skjar: V.mynd && V.gamur ? (() => { const r = V.gamur.getBoundingClientRect(), gr = grunnur(), zk = r.width / V.gamur.offsetWidth; return { left: r.left, top: r.top, zk, bs: gr.bs, ox: gr.ox, oy: gr.oy, s: V.s, x: V.x, y: V.y }; })() : null
    })
  };
  function synd() { return !!(V.gamur && V.gamur.isConnected && V.synilegur && !document.getElementById('fp-3d')); }

  setInterval(vekja, 250);
  const vakt = () => { try { new MutationObserver(vekja).observe(document.body, { childList: true }); } catch (_) {} };
  if (document.body) vakt(); else document.addEventListener('DOMContentLoaded', vakt);
})();
