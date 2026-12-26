/* === ÚTTEKTAR-VÖRN (328, 2026-08-30) ======================================
 *
 * YFIRREGLAN (Agnar, 30.08.2026):
 *   „Þetta er bara ritað í stein nema ég breyti sjálfur."
 *   „Þangað til er allt manual og helst óbreytt."
 *
 * Þegar úttekt er kláruð og reikningur ársins er til er niðurstaðan FÖST.
 * Ekkert í kerfinu má snerta hana af sjálfu sér. Þessi patch gerir tvennt:
 *
 *   LAG 1 — PASSÍF MERKING sem sést ALLTAF, áður en nokkur snertir takka:
 *           hvort úttektarskýrsla ársins er til og hvort reikningur ársins er
 *           til (með númeri, upphæð og greiðslustöðu). Hlutlaus þegar ekkert er
 *           til, gulur/rauður þegar það er til.
 *
 *   LAG 2 — BLOKKANDI GLUGGI ef samt er ýtt á „✓ Klára heimsókn". Sjálfgefni
 *           takkinn er „Hætta við". Að búa til annan reikning krefst þess að
 *           skrifa NÝR og ástæðan er skráð í solur.krafa_note.
 *
 * ÞETTA HEFUR ÞEGAR KOSTAÐ PENINGA. Húsf. Stóragerði 20 (#125) fékk R-000351 og
 * R-000417, báða 48.659 kr, báða senda og BÁÐA GREIDDA (Payday #34 og #112).
 * Húsfélagið á 48.659 kr inni — óendurgreitt. Vörnin er til að þetta gerist
 * ekki aftur, ekki til skrauts.
 *
 * Auk þess: „Byrja á <næsta ári> skýrslunni" — eina leiðin til að núllstilla
 * grænu hökin, meðvituð og með staðfestingu (ósk Agnars: „Það þarf engan
 * hreinsitakka. bara byrja á 2027 skýrslu þá fara öll grænu checkmarks í einu").
 *
 * Uppspretta stöðunnar er GAGNAGRUNNURINN, ekki skyndiminni: customer_documents
 * fyrir skýrsluna og solur (+ payday_invoices_slokk) fyrir reikninginn. 271
 * notar cache-að AppSettings og getur því verið á eftir.
 * ========================================================================== */
(() => {
  if (window.__uttektVorn328) return;
  window.__uttektVorn328 = true;

  const cache = new Map();          // "coId|year" -> { at, data }
  const TTL = 45000;                // 45 s — nógu ferskt, engin hamfarahleðsla

  function sb() { return (window.DB && DB.sb) || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function kr(n) { return Math.round(Number(n) || 0).toLocaleString('is-IS') + ' kr'; }
  function dmy(s) {
    const d = String(s || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.slice(8) + '.' + d.slice(5, 7) : '';
  }

  /* Sama coId-uppfletting og 165/271 — ein staðreynd, þrír notendur. */
  function getCompanyId() {
    const main = document.getElementById('companies-main');
    if (!main) return null;
    const idEl = main.querySelector('[data-co-id]:not(._cat-section)');
    if (idEl) { const v = idEl.getAttribute('data-co-id'); if (v && /^\d+$/.test(v)) return +v; }
    const btn = main.querySelector('button[onclick*="Companies.openEdit"]');
    const m = btn && btn.getAttribute('onclick').match(/openEdit\((\d+)/);
    return m ? +m[1] : null;
  }

  /* ── Staðan, beint úr grunni ─────────────────────────────────────────── */
  /* Kennitölu-staða starfsstöðvar: ber hún sömu kt og grunnfærslan sem hún
     hangir á? Mælt 30.08: 32 stöðvar stangast á, 153 hafa enga tengingu. */
  async function fetchKt(coId) {
    const s = sb(); if (!s) return null;
    try {
      const r = await s.from('fyrirtaeki')
        .select('nafn,kennitala,customer_base_id').eq('id', coId).maybeSingle();
      if (!r.data) return null;
      const site = r.data;
      const digits = v => String(v == null ? '' : v).replace(/\D/g, '');
      if (site.customer_base_id == null) {
        return { staða: 'ótengd', stadur: site.nafn, kt_stadar: site.kennitala || null };
      }
      const b = await s.from('customers_base')
        .select('nafn,kennitala').eq('id', site.customer_base_id).maybeSingle();
      const base = b.data || {};
      const same = digits(site.kennitala) === digits(base.kennitala);
      return {
        staða: same ? 'í lagi' : 'stangast á',
        stadur: site.nafn, kt_stadar: site.kennitala || null,
        grunnur: base.nafn || null, kt_grunns: base.kennitala || null,
      };
    } catch (_) { return null; }
  }

  async function fetchStatus(coId, year) {
    const s = sb(); if (!s) return null;
    const out = { skyrsla: null, reikningur: null, kt: null };
    // 12.10.2026 (afköst, „setja í eitt load"): kennitölustaðan, skýrslan og reikningurinn eru óháð — ræst SAMTÍMIS.
    // Áður fimm fyrirspurnir í röð (~0,7 s); nú tvær í röð þar sem hver keðja þarf það (stöð → grunnur, sala → Payday).
    const ktP = fetchKt(coId);
    const skyrslaP = (async () => { try {
      const r = await s.from('customer_documents')
        .select('doc_date,drive_file_id')
        .eq('fyrirtaeki_id', coId).eq('year', year)
        .eq('doc_type', 'uttektarskyrsla')
        .or('is_duplicate.is.null,is_duplicate.eq.false')
        .limit(1);
      if (r.error) out.villa = true;
      if (r.data && r.data.length) out.skyrsla = { dags: r.data[0].doc_date, drive: r.data[0].drive_file_id };
    } catch (_) { out.villa = true; } })();
    const reikningurP = (async () => { try {
      const r = await s.from('solur')
        .select('num,created_at,samtals,krafa_sent_at,paid_at,krafa_note')
        .eq('source', 'uttekt').eq('customer_id', coId)
        .gte('created_at', year + '-01-01').lt('created_at', (year + 1) + '-01-01')
        .or('hidden.is.null,hidden.eq.false')
        .or('is_credit.is.null,is_credit.eq.false')
        .order('created_at', { ascending: false }).limit(20);
      // 26.12.2026: synjuð fyrirspurn (t.d. útrunnin innskráning) leit út eins og „enginn reikningur" og vörnin gegn öðrum
      // reikningi opnaðist. Villa er nú „vitum ekki" og smellurinn spyr.
      if (r.error) out.villa = true;
      if (r.data && r.data.length) {
        // 28.10.2026 (viðbótarúttekt, 488): aðalreikningur ársins ræður — viðbótin (aðeins ný tæki) má ekki taka sæti hans, því þá
        // hyrfi „Þessi reikningur er GREIDDUR" úr blokkarglugganum (tvígreiðsluvörnin, Stóragerði 20).
        const adal = r.data.filter(x => !(window.VidbotUttekt && VidbotUttekt.erVidbot(x.num, x.krafa_note)));
        const v = (adal.length ? adal[0] : r.data[0]);
        out.vidbot = r.data.filter(x => x !== v && window.VidbotUttekt && VidbotUttekt.erVidbot(x.num, x.krafa_note)).map(x => x.num);
        out.reikningur = { num: v.num, dags: v.created_at, samtals: v.samtals,
                           krafa_sent: v.krafa_sent_at, greitt: v.paid_at, payday: null };
        // Greiðslustaðan kemur úr Payday-speglinum (reference heldur R-númerinu).
        try {
          const p = await s.from('payday_invoices_slokk')
            .select('number,status').eq('reference', v.num).limit(1);
          if (p.data && p.data.length) out.reikningur.payday = p.data[0];
        } catch (_) {}
      }
      // 21.10.2026 (Agnar, skjáskot Húsfélagið Bæjarholt 3: „Indicator broken, doesent see if the reikningur is here or
      // not"): platan las AÐEINS solur (reikninga gerða í appinu). Úttektarreikningar úr Stólpa (fyrir yfirtöku) og
      // reikningar skráðir úr Drive búa bara í customer_documents — sama uppspretta og „Staða eftir ári" (199), sem sýndi
      // R-108014 KOMINN á meðan platan sagði „enginn". Mælt 21.10: 171 staður með 2026-úttektarreikning í customer_documents en
      // engan í solur. Nú: ef solur á engan, er spurt customer_documents með sömu síu og 199 (staður + ár, ekki tvítak,
      // vidskiptategund uttekt, kredit-raðir Stólpa útilokaðar). Platan og vörnin í LAGI 2 sjá þá sama reikning og árið.
      if (!out.reikningur) {
        const d = await s.from('customer_documents')
          .select('id,invoice_number,amount,doc_date,found_at,drive_file_id,stolpi_stada')
          .eq('fyrirtaeki_id', coId).eq('year', year)
          .eq('doc_type', 'reikningur').eq('vidskiptategund', 'uttekt')
          .or('is_duplicate.is.null,is_duplicate.eq.false')
          .or('stolpi_stada.is.null,stolpi_stada.not.in.(kreditfaert,kreditreikningur)')
          .order('id', { ascending: false }).limit(1);
        if (d.error) out.villa = true;
        if (d.data && d.data.length) {
          const v = d.data[0];
          out.reikningur = { num: v.invoice_number || ('skjal #' + v.id), dags: v.doc_date || null, samtals: v.amount,
                             krafa_sent: null, greitt: null, payday: null,
                             skjal: { id: v.id, drive: v.drive_file_id || null, stolpi: v.stolpi_stada || null } };
        }
      }
    } catch (_) { out.villa = true; } })();
    out.kt = await ktP;
    await skyrslaP;
    await reikningurP;
    return out;
  }
  const bidur = new Map();   // 12.10.2026: sótt sem er á leiðinni — forsóknin og tick deila einni sókn
  async function statusFor(coId, year, force) {
    const key = coId + '|' + year;
    const hit = cache.get(key);
    if (!force && hit && (Date.now() - hit.at) < TTL) return hit.data;
    if (!force && bidur.has(key)) return bidur.get(key);
    const p = fetchStatus(coId, year).then((data) => { if (data) cache.set(key, { at: Date.now(), data }); return data; });
    bidur.set(key, p);
    try { return await p; } finally { if (bidur.get(key) === p) bidur.delete(key); }
  }
  function cached(coId, year) {
    const hit = cache.get(coId + '|' + year);
    return hit ? hit.data : null;
  }

  /* ── LAG 1: passíf merking í svarta REIKNINGUR-hausnum ───────────────── */
  function pill(txt, tone) {
    // 24.09.2026 (Agnar: „geturðu gert stafina í sama lit og punkturinn"):
    // „vantar"/„enginn" pillurnar sátu daufar í svarta hausnum. #f6b545 er nákvæmlega
    // liturinn á merkis-punktinum í .b412-titill, svo staðan les sem hluti af hausnum.
    const c = { hlutlaust: ['rgba(246,181,69,.14)', '#f6b545'],
                gult:      ['#fde68a', '#7c4a03'],
                raudt:     ['#fecaca', '#7f1d1d'],
                graent:    ['#bbf7d0', '#14532d'],
                // 15.12.2026 (Agnar, skjámynd: „mættu verða bara svona dark green metal eins og fyrir neðan,, þetta
                // lýtur frekar út eins og það eigi eftir að útbúa bæði" — skýrsla TIL og reikningur gerður litu út eins
                // og þau vantaði enn): fallback-litur hér er aðeins fyrir utan Brunastál; málmblærinn sjálfur (gradient,
                // umgjörð) er í 412-skyrsla-samantekt.js á [data-tone="malmur"], sama máni og „Búa til úttektarskýrslu".
                malmur:    ['#16783f', '#fff'] }[tone] || ['rgba(255,255,255,.12)', '#e7ebf2'];
    // 02.10.2026 (Agnar: efri hlutinn eins og á brunakerfi — plöturnar hvítar með lituðum punkti uppi í horninu):
    // data-tone segir 412 hvaða punkt platan fær, og táknið fremst fer í eigin span (._uv-tk) svo Brunastáls-hausinn
    // geti falið það án þess að snerta textann. Utan Brunastáls lítur pillan út eins og áður.
    const m = /^(\S+)\s+([\s\S]*)$/.exec(txt);
    const takn = m && !/[0-9A-Za-zÀ-ÿ]/.test(m[1]) ? m[1] : '';
    return '<span data-tone="' + (tone || 'hlutlaust') + '" style="background:' + c[0] + ';color:' + c[1] + ';font-size:10.5px;font-weight:800;' +
           'padding:3px 9px;border-radius:99px;white-space:nowrap">' +
           (takn ? '<i class="_uv-tk" aria-hidden="true" style="font-style:normal">' + takn + ' </i>' + m[2] : txt) + '</span>';
  }
  function stripHtml(st, year) {
    if (!st) return pill('⏳ athuga stöðu ' + year + '…', 'hlutlaust');
    const parts = [];
    if (st.villa && !st.reikningur) return pill('⚠ Náði ekki að athuga skýrslu og reikning ' + year, 'gult');
    // 24.09 (Agnar: „þegar ég bý til úttektarskýrslu getuðu látið merkið verða grænt"): skýrsla sem er TIL er lituð,
    // ekki hlutlaus — hlutlaust er fyrir það sem vantar enn.
    // 15.12.2026 (Agnar): bæði merkin verða „malmur" (dökkgrænn málmblær, sama og búinn-takkinn) um leið og skýrslan
    // er TIL og reikningur er til — áður litu þau út eins og enn ætti eftir að útbúa þau (grænt/hvítt og gult/rautt).
    parts.push(st.skyrsla
      ? pill('📄 Úttektarskýrsla ' + year + ' — TIL' + (dmy(st.skyrsla.dags) ? ' (' + dmy(st.skyrsla.dags) + ')' : ''), 'malmur')
      : pill('📄 Úttektarskýrsla ' + year + ' — vantar', 'hlutlaust'));
    if (st.reikningur) {
      const r = st.reikningur;
      const pd = (r.payday && r.payday.status) || '';
      const greitt = r.greitt || pd === 'PAID';
      if (r.skjal) {   // 21.10.2026: reikningur úr customer_documents (Stólpi / Drive) — sama orðalag og 199
        const sp = r.skjal.stolpi;
        const st2 = sp === 'greitt' ? 'Stólpi · greitt' : sp === 'opid_vid_yfirtoku' ? 'Stólpi · fyrri eig.' : 'skráður';
        parts.push(pill('🧾 Reikningur ' + year + ' — ' + esc(r.num) + (r.samtals != null ? ' · ' + kr(r.samtals) : '') + ' · ' + st2,
                        'malmur'));
        return parts.concat(ktPills(st)).join(' ');
      }
      const stada = greitt ? 'GREITT' + (dmy(r.greitt) ? ' ' + dmy(r.greitt) : '')
                  : (r.krafa_sent || pd === 'SENT') ? 'krafa send' + (dmy(r.krafa_sent) ? ' ' + dmy(r.krafa_sent) : '')
                  : 'krafa ekki send';
      parts.push(pill('🧾 Reikningur ' + year + ' — ' + esc(r.num) + ' · ' + kr(r.samtals) + ' · ' + stada,
                      'malmur'));
    } else {
      parts.push(pill('🧾 Reikningur ' + year + ' — enginn', 'hlutlaust'));
    }
    return parts.concat(ktPills(st)).join(' ');
  }
  // Kennitalan — sýnd ÁÐUR en nokkur snertir takkann (regla 2).
  function ktPills(st) {
    if (st.kt && st.kt.staða === 'stangast á') {
      return [pill('⚠ Kennitala á reiki: staður ' + esc(st.kt.kt_stadar || '—') +
                   ' · grunnur ' + esc(st.kt.kt_grunns || '—'), 'raudt')];
    }
    if (st.kt && st.kt.staða === 'ótengd') return [pill('⚠ Engin grunntenging — kt óstaðfest', 'gult')];
    return [];
  }

  function paintStrip(coId, year) {
    const section = document.getElementById('_ctc-section');
    if (!section) return;
    const head = section.firstElementChild;                 // svarti REIKNINGUR-hausinn
    if (!head) return;
    let strip = section.querySelector('#_uv-strip');
    if (!strip) {
      strip = document.createElement('div');
      strip.id = '_uv-strip';
      strip.style.cssText = 'display:flex;gap:7px;flex-wrap:wrap;align-items:center;' +
        'margin:-6px 0 12px;padding:0 2px';
      head.parentNode.insertBefore(strip, head.nextSibling);
    }
    // 18.09.2026 — MÆLT MEÐ tools/smoke/arekstrar.js: þessi lína keyrði á ~120 ms
    // fresti að eilífu á kyrrstæðum prófíl (224 DOM-breytingar á 8 sekúndum, 28/sek).
    // `innerHTML =` skiptir út ÖLLUM börnum, líka þegar efnið er stafrétt eins.
    // Það er childList-breyting, sem endurræsir vaktina á :393, sem kallar tick(),
    // sem kallar hingað aftur. Sjálfkveikja.
    //
    // Lagfæringin er hreyfingarleysi: bera saman fyrst. Útkoman er stafrétt sú sama.
    //
    // 18.09.2026 (seinna sama dag) — SAMANBURÐURINN HÉR AÐ OFAN VAR ÓNÝTUR og
    // þessi staður hélt áfram að skrifa 72 DOM-hreyfingar á 8 sek (~17 skrif,
    // ~103 ms á milli). Mælt með innerHTML-njósn: hnúturinn var ALDREI
    // endursmíðaður, samt var `strip.innerHTML !== html` satt í hvert einasta
    // skipti. Ástæðan er að innerHTML les DOM-ið TIL BAKA, ekki það sem við
    // skrifuðum:
    //     skrifað : style="background:rgba(255,255,255,.12);color:#e7ebf2;…"
    //     lesið   : style="background: rgba(255, 255, 255, 0.12);
    //                      color: rgb(17, 20, 28) !important; …"
    // Vafrinn staðlar style-strenginn (bil, `.12` → `0.12`, hex → rgb) OG
    // þema-pappi hefur bætt `!important`-lit ofan á. 474 stafir á móti 370 —
    // aldrei jafnt. Regla: bera saman við ÞAÐ SEM VIÐ SKRIFUÐUM, aldrei við
    // innerHTML. Eiginleikinn situr á hnútnum og hverfur með honum, svo nýr
    // hnútur (t.d. eftir að 129 endurteiknar #_ctc-section) fær sína teikningu.
    //
    // Kveikjan kom að utan: 307-afslattarkassi skrifaði ._afsl-head skilyrðislaust,
    // sú breyting vakti vaktina hér á :393 → tick() → hingað → okkar skrif vakti
    // 307 aftur. Gagnkvæm lykkja; hvor um sig hélt hinni gangandi. 307 var lagaður
    // sama dag, en vörnin hér var ónýt og hefði endurvakið lykkjuna við næstu
    // breytingu á #companies-main.
    //
    // Mæling (kyrrðarpróf á „5S ehf.", 8 sek): 72 → 0 hreyfingar hér.
    // Álagspróf eftir á: 40 aðsendar DOM-breytingar í #companies-main á 6 sek
    // gáfu NÚLL skrif héðan (áður eitt skrif á hvert tikk).
    const html = stripHtml(cached(coId, year), year);
    if (strip.__uvHtml === html) return;
    strip.__uvHtml = html;
    strip.innerHTML = html;
  }

  /* Sama merking við „📄 Búa til úttektarskýrslu" (ósk Agnars: „líka merking að
     úttektarskýrslan sé til uppi hjá að útbúa nýja skýrslu"). */
  function paintReportBtn(coId, year) {
    const st = cached(coId, year); if (!st) return;
    document.querySelectorAll('#companies-main button').forEach(b => {
      const t = (b.textContent || '').trim();
      if (!/Búa til úttektarskýrslu|úttektarskýrslu/i.test(t)) return;
      // Merkið UPPFÆRIST ef það er þegar til (áður: return) — svo „vantar" verði „TIL"
      // um leið og skýrslan vistast, án þess að 129 þurfi að endurteikna takkann.
      let tag = b.querySelector('._uv-rb');
      if (!tag) { tag = document.createElement('span'); tag.className = '_uv-rb'; b.appendChild(tag); }
      // 24.09 (Agnar): skýrslan til → ALLUR takkinn grænn (klasinn ._uv-til; 412 litar hann í
      // Brunastáli eins og „Staðfesta lista", 129 hefur grænan grunnstíl annars) og litla merkið
      // segir „✓ 2026" í hvítu. Vantar → óbreytt.
      b.classList.toggle('_uv-til', !!st.skyrsla);
      // 24.09 seinna (Agnar: „geturðu gert V 2026 í upplýstri grænni birtu"):
      // hvíta merkið hvarf inn í græna takkann. Nú lýsir það — bjartgrænt letur með
      // ljóma og daufum grænum hring, svo „búið" sjáist í fljótu bragði.
      const css = 'margin-left:8px;font-size:10px;font-weight:800;padding:2px 7px;border-radius:99px;' +
        (st.skyrsla
          ? 'background:rgba(74,222,128,.15);color:#8dffbd;' +
            'text-shadow:0 0 6px rgba(74,222,128,.9),0 0 14px rgba(74,222,128,.5);' +
            'box-shadow:inset 0 0 0 1px rgba(141,255,189,.45),0 0 10px rgba(74,222,128,.35)'
          : 'background:rgba(255,255,255,.25);color:inherit');
      const txt = st.skyrsla ? ('✓ ' + year) : ('· ' + year + ' vantar');
      if (tag.__uvCss !== css) { tag.__uvCss = css; tag.style.cssText = css; }
      if (tag.textContent !== txt) tag.textContent = txt;
    });
  }

  /* ── LAG 2: blokkandi gluggi ─────────────────────────────────────────── */
  function confirmSecond(st, year) {
    return new Promise(resolve => {
      const r = st.reikningur;
      const greitt = !!(r.greitt || (r.payday && r.payday.status === 'PAID'));
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.62);' +
        'display:flex;align-items:center;justify-content:center;padding:18px';
      wrap.innerHTML =
        '<div style="background:#fff;border-radius:14px;max-width:560px;width:100%;padding:20px 22px;' +
        'box-shadow:0 30px 80px -20px rgba(0,0,0,.5);font:inherit">' +
          '<div style="font-size:17px;font-weight:800;color:#7f1d1d;margin-bottom:6px">' +
            '⚠ Reikningur ' + year + ' er ÞEGAR TIL</div>' +
          '<div style="font-size:13.5px;color:#334155;line-height:1.6;margin-bottom:14px">' +
            '<b>' + esc(r.num) + '</b> · ' + kr(r.samtals) + (dmy(r.dags) ? ' · ' + dmy(r.dags) : '') + ((st.vidbot && st.vidbot.length) ? ' <span style="color:#64748b">(+ viðbót ' + esc(st.vidbot.join(', ')) + ')</span>' : '') +
            (greitt ? '<br><b style="color:#7f1d1d">Þessi reikningur er GREIDDUR.</b>' : '') +
            '<br>Að búa til annan reikning þýðir að viðskiptavinurinn fær tvo reikninga fyrir sömu úttekt.' +
            (greitt ? ' Það hefur áður leitt til tvígreiðslu sem þurfti að endurgreiða.' : '') +
          '</div>' +
          '<label style="display:block;font-size:12px;font-weight:700;color:#64748b;margin-bottom:5px">' +
            'Til að búa til ANNAN reikning samt: skrifaðu NÝR og ástæðuna</label>' +
          '<input id="_uv-word" placeholder="NÝR" autocomplete="off" ' +
            'style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-bottom:8px">' +
          '<input id="_uv-why" placeholder="Ástæða (skráist á reikninginn)" autocomplete="off" ' +
            'style="width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-bottom:14px">' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">' +
            '<button id="_uv-cancel" style="padding:10px 18px;background:#0f172a;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-weight:800">Hætta við</button>' +
            '<button id="_uv-open" style="padding:10px 16px;background:#fff;color:#334155;border:1px solid #cbd5e1;border-radius:8px;cursor:pointer;font:inherit;font-weight:700">Opna reikninginn</button>' +
            '<button id="_uv-go" disabled style="padding:10px 16px;background:#fecaca;color:#7f1d1d;border:none;border-radius:8px;cursor:not-allowed;font:inherit;font-weight:700;opacity:.6">Búa til annan reikning samt</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(wrap);
      const word = wrap.querySelector('#_uv-word');
      const why = wrap.querySelector('#_uv-why');
      const go = wrap.querySelector('#_uv-go');
      const sync = () => {
        const ok = word.value.trim().toUpperCase() === 'NÝR' && why.value.trim().length >= 3;
        go.disabled = !ok;
        go.style.cursor = ok ? 'pointer' : 'not-allowed';
        go.style.opacity = ok ? '1' : '.6';
        go.style.background = ok ? '#b91c1c' : '#fecaca';
        go.style.color = ok ? '#fff' : '#7f1d1d';
      };
      word.addEventListener('input', sync); why.addEventListener('input', sync);
      const done = v => { wrap.remove(); resolve(v); };
      wrap.querySelector('#_uv-cancel').addEventListener('click', () => done(null));
      wrap.querySelector('#_uv-open').addEventListener('click', () => {
        done(null);
        try {
          // 21.10.2026: reikningur úr customer_documents (Stólpi/Drive) er ekki sala í appinu — opna skjalið sjálft.
          if (r.skjal) { if (r.skjal.drive) window.open('https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(r.skjal.drive), '_blank'); return; }
          if (window.Sala && Sala.openByNum) Sala.openByNum(r.num); else location.hash = '#bokhald';
        } catch (_) {}
      });
      go.addEventListener('click', () => { if (!go.disabled) done({ why: why.value.trim() }); });
      wrap.addEventListener('keydown', e => { if (e.key === 'Escape') done(null); });
      setTimeout(() => wrap.querySelector('#_uv-cancel').focus(), 30);
    });
  }

  // Capture-fasi svo við komum Á UNDAN smell-hlustara 165.
  document.addEventListener('click', async (e) => {
    const btn = e.target && e.target.closest && e.target.closest('#_vw-finish');
    if (!btn || btn.dataset.uvOk === '1') return;
    const coId = getCompanyId(); if (!coId) return;
    const year = new Date().getFullYear();
    e.preventDefault(); e.stopImmediatePropagation();
    const st = await statusFor(coId, year, true);
    paintStrip(coId, year);

    // Kennitöluvörn (liður 9). Sláturfélag Suðurlands borgaði 185.003 kr fyrir
    // vinnu hjá Interroll Nordic og Hreyfill 102.000 kr fyrir Höldur — af því
    // kennitalan sat föst á rangri starfsstöð. Reikningurinn fór rétt eftir
    // gögnunum, á rangan aðila. Hvorugur er kreditfærður.
    if (st && st.kt && st.kt.staða === 'stangast á') {
      const ok = window.Confirm && Confirm.show
        ? await Confirm.show(
            'KENNITALA STANGAST Á\n\n' +
            'Staðurinn „' + (st.kt.stadur || '?') + '" ber ' + (st.kt.kt_stadar || '—') + '\n' +
            'en grunnfærslan „' + (st.kt.grunnur || '?') + '" ber ' + (st.kt.kt_grunns || '—') + '.\n\n' +
            'Reikningurinn fer á kennitölu STAÐARINS. Sé hún röng fær rangur aðili\n' +
            'reikninginn — það hefur gerst tvisvar og hvorugt er leiðrétt enn.\n\n' +
            'Halda samt áfram?',
            { danger: true, okText: 'Halda áfram samt' })
        : confirm('Kennitala stangast á (staður ' + (st.kt.kt_stadar || '—') +
                  ' vs grunnur ' + (st.kt.kt_grunns || '—') + '). Halda áfram?');
      if (!ok) return;
    }

    if ((!st || st.villa) && !(st && st.reikningur)) {
      const txt = 'NÁÐI EKKI AÐ ATHUGA\n\nEkki tókst að sjá hvort reikningur ' + year + ' er þegar til.\n' +
        'Algengasta ástæðan er að innskráningin er runnin út. Skráðu þig inn aftur og reyndu svo aftur.\n\nHalda samt áfram?';
      const ok = window.Confirm && Confirm.show ? await Confirm.show(txt, { danger: true, okText: 'Halda áfram samt' }) : confirm(txt);
      if (!ok) return;
    }
    if (!st || !st.reikningur) {                 // ekkert til → leyfa venjulegt flæði
      btn.dataset.uvOk = '1';
      btn.click();
      delete btn.dataset.uvOk;
      return;
    }
    // 28.10.2026 (viðbótarúttekt, 488): bættust tæki við eftir reikninginn? Þá er rétta leiðin viðbótarkassinn (aðeins nýju tækin),
    // ekki annar heill reikningur með ÖLLUM tækjum (tvírukkun). Aðalvalið er viðbótin; „NÝR"-leiðin er áfram til sem aukaval.
    try {
      const nyjar = (window.VidbotUttekt && VidbotUttekt.bidur) ? await VidbotUttekt.bidur(coId) : 0;
      if (nyjar > 0 && confirm('⚠ ' + nyjar + ' ný tæki bættust við eftir reikning ' + st.reikningur.num + '.\n\nRétta leiðin er VIÐBÓTARÚTTEKT (aðeins nýju tækin + ný skýrsla), ekki annar heill reikningur með öllum tækjunum.\n\nOK = fara í viðbótarúttekt (mælt með)\nHætta við = halda áfram í „annar reikningur" valmyndina')) {
        VidbotUttekt.opna(coId);
        return;
      }
    } catch (_) { /* brestur má ekki stöðva venjulega vörn */ }
    const res = await confirmSecond(st, year);
    if (!res) return;                             // Hætta við — sjálfgefið
    // 165 skráir ástæðuna í solur.krafa_note (2026-09-12) — bundin við staðinn og 30 mínútur.
    window.__uvSecondReason = { why: res.why, coId, at: Date.now() };
    btn.dataset.uvOk = '1';
    btn.click();
    delete btn.dataset.uvOk;
  }, true);

  /* ── „Byrja á <næsta ári> skýrslunni" ────────────────────────────────── */
  function paintNextYearBtn(coId, year) {
    const st = cached(coId, year); if (!st || !st.reikningur) return;   // aðeins þegar árið er frágengið
    const bar = document.querySelector('#_ctc-section ._vw-bar');
    if (!bar || bar.querySelector('#_uv-next')) return;
    const nxt = year + 1;
    const b = document.createElement('button');
    b.id = '_uv-next';
    b.type = 'button';
    b.style.cssText = 'padding:10px 18px;background:#fff;color:#334155;border:1px solid #cbd5e1;' +
      'border-radius:8px;cursor:pointer;font:inherit;font-size:14px;font-weight:700';
    b.textContent = '🗓 Byrja á ' + nxt + ' skýrslunni';
    b.title = 'Núllstillir grænu hökin og valið fyrir nýtt ár. Reikningur ' + year + ' stendur óbreyttur.';
    b.addEventListener('click', async () => {
      const ok = window.Confirm && Confirm.show
        ? await Confirm.show('Byrja á ' + nxt + ' skýrslunni?\n\nGrænu hökin og þjónustuvalið núllstillast.\n' +
            'Reikningur ' + year + ' (' + st.reikningur.num + ') og skýrsla ársins standa ÓBREYTT.',
            { danger: true, okText: 'Byrja á ' + nxt })
        : confirm('Byrja á ' + nxt + ' skýrslunni? Grænu hökin núllstillast.');
      if (!ok) return;
      try {
        // Sama hreinsun og 165 gerði áður sjálfkrafa — nú AÐEINS að beiðni Agnars.
        const KEEP = ['skodunaradili', 'undirritun', 'skodun_manudur', 'skodun_ym', 'skodun_dagsetning',
                      'invoice_text', 'notes'];
        let st0 = {};
        try { st0 = JSON.parse(localStorage.getItem('slokk_trip_' + coId) || '{}') || {}; } catch (_) {}
        const keep = {};
        KEEP.forEach(k => { if (st0[k]) keep[k] = st0[k]; });
        localStorage.setItem('slokk_trip_' + coId, JSON.stringify(Object.assign({
          units: null, extras: null, computed: null, discount_pct: null, drive: null,
          driveQty: null, skyrslugerd: null, line_disc: null, line_price: null,
          _locked: false, _doneIds: [], _invoice: null,
          skodun_manudur_at: null, skodun_dagsetning_at: null,   // mánuðurinn sem er geymdur er þá ekki val nýju heimsóknarinnar
        }, keep)));
        localStorage.removeItem('sk_ut_done_' + coId);
        if (window.Toast && Toast.show) Toast.show('🗓 Byrjað á ' + nxt + ' — hökin núllstillt');
        if (window.Companies && Companies.openDetail) setTimeout(() => Companies.openDetail(coId), 150);
      } catch (err) {
        alert('Tókst ekki að núllstilla: ' + ((err && err.message) || err));
      }
    });
    bar.insertBefore(b, bar.firstChild);
  }

  /* ── Endurteikning: 129 teiknar hlutann upp á nýtt, við setjum okkar aftur ── */
  function tick() {
    const coId = getCompanyId(); if (!coId) return;
    const year = new Date().getFullYear();
    if (!cached(coId, year)) {
      statusFor(coId, year).then(() => { paintStrip(coId, year); paintReportBtn(coId, year); paintNextYearBtn(coId, year); });
      return;
    }
    paintStrip(coId, year); paintReportBtn(coId, year); paintNextYearBtn(coId, year);
  }
  // 12.10.2026 (afköst): debounce-ið bíður eftir 120 ms ÞÖGN — á meðan prófíllinn teiknast er aldrei þögn, svo sóknin
  // hófst fyrst ~2 s eftir opnun (mælt á Center Hótel). Nú fer SÓKNIN af stað við fyrstu breytingu; teikningin heldur
  // debounce-inu (hún skrifar í hluta sem 129 endurteiknar), en finnur þá svarið tilbúið.
  function forsaekja() {
    const coId = getCompanyId(); if (!coId) return;
    const year = new Date().getFullYear();
    if (cached(coId, year) || bidur.has(coId + '|' + year)) return;
    statusFor(coId, year).catch(() => {});
  }
  const mo = new MutationObserver(() => { forsaekja(); clearTimeout(mo._t); mo._t = setTimeout(tick, 120); });
  function boot() {
    const main = document.getElementById('companies-main');
    if (main) mo.observe(main, { childList: true, subtree: true });
    tick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.addEventListener('hashchange', () => setTimeout(boot, 200));
  // 24.09: skýrslan vistast (168 sendir 'customer-doc-written') → stöðuplöturnar sátu á
  // 45 s skyndiminninu og sögðu „vantar" þótt skýrslan væri komin. Nú er staðan sótt
  // aftur strax og platan + takkamerkið verða græn án endurhleðslu.
  document.addEventListener('customer-doc-written', () => {
    const coId = getCompanyId(); if (!coId) return;
    const year = new Date().getFullYear();
    statusFor(coId, year, true).then(() => { paintStrip(coId, year); paintReportBtn(coId, year); paintNextYearBtn(coId, year); });
  });

  window.UttektVorn = { statusFor, refresh: (coId, y) => statusFor(coId, y || new Date().getFullYear(), true) };
  console.log('[patch-328] úttektar-vörn tilbúin');
})();
