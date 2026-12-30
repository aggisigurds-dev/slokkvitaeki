/* === RECEIPT SENDER v2 ===
 *
 * Sendir reikninga OG úttektarskýrslur í tölvupósti úr Sölu („Fyrri viðskipti"),
 * Hreyfingarlista (167) og víðar. Skilgreinir:
 *   window.ReceiptSender.send(saleId)   → POS-sala: teiknar reikning og sendir
 *   window.ReceiptSender.sendDoc(opts)  → skjal úr customer_documents (skýrsla/reikn.)
 *   window.ReceiptSender.compose(opts)  → opnar ritilinn beint
 *
 * 2026-07-20 — TVENNT LAGAÐ (kvörtun Agnars: „það virkar ekki að senda"):
 *
 * 1) RANGUR PÓSTÞJÓNN — TVISVAR. v1 sendi á /api/graph-send (Microsoft Graph),
 *    sem svarar `{"configured": false}`: Azure-appið var aldrei sett upp.
 *    Kallandinn (253) faldi villuna í `catch(_) {}` og sagði bara „ekki tengt
 *    enn", svo þetta leit út eins og hálfkarað fídus.
 *      Fyrsta lagfæring beindi þessu á /api/email-send (Resend) — en Resend
 *    svarar 403 „The eldklar.is domain is not verified" á ALLAR sendingar frá
 *    eldklar.is. DNS-in liggja hjá Cloudflare og eru ekki aðgengileg, svo sú
 *    leið er lokuð (staðfest með lifandi prófun 2026-07-20).
 *      NÚVERANDI LEIÐ: /api/gmail-send hjá brunahólfi — sent gegnum GMAIL úr
 *    tengda pósthólfinu sjálfu. Engin DNS-vinna, réttur sendandi, og pósturinn
 *    lendir í „Sent"-möppunni (það gerði Resend-póstur aldrei).
 *    NB: hvert pósthólf þarf að tengja UPP Á NÝTT einu sinni eftir að
 *    gmail.send-skópinu var bætt við — gömul token bera það ekki.
 *
 * 2) ENGINN TEXTI SÝNILEGUR. v1 spurði bara um netfang og sendi fastan texta.
 *    Nú opnast ritill með efni + SKILABOÐUM sem sjást og má breyta/bæta við
 *    áður en sent er (ósk Agnars).
 *
 * Viðhengi (sömu snið og email-send tók, svo kallendur þurftu ekki að breytast):
 *   { filename, content }  base64 (reikningur teiknaður í vafranum, patch 233)
 *   { filename, driveId }  skjal í Drive — fallið sækir það server-megin
 *   { filename, path }     bein slóð (Supabase Storage)
 */
(() => {
  if (window.__receiptSenderInstalled) return;
  window.__receiptSenderInstalled = true;

  function SB() { return (window.DB && DB.sb) || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function ktDashed(d) { d = String(d || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 6) + '-' + d.slice(6) : d; }
  function toast(m) { if (window.Toast && Toast.show) Toast.show(m); }

  // Sent gegnum GMAIL (brunahólf `gmail-send.js`), ekki Resend — sjá hausinn.
  // Sendandi verður að vera pósthólf sem er OAuth-tengt með gmail.send heimild.
  // 15.11.2026 (Agnar: „aðeins innskráðir geti sent"): gmail-send svaraði öllum án innskráningar og krefst nú
  // innskráningar eða tíma-tóka. Vafrinn hér á ekki Brunahólfs-kökuna, svo hann kallar á /api/postur-senda á SAMA
  // vef: það krefst innskráningar appsins og áframsendir beiðnina óbreytta með tókanum. Svarið kemur óbreytt til baka.
  const GMAIL_SEND_API = '/api/postur-senda';
  // „Nafn <netfang>" → „netfang" (Gmail þarf að vita hvaða pósthólf sendir).
  function addrOf(s) { const m = String(s || '').match(/<([^>]+)>/); return (m ? m[1] : String(s || '')).trim(); }
  // AÐEINS VIRK PÓSTHÓLF. `reikningar@eldklar.is` var gamla sjálfgefna gildið en
  // það pósthólf er EKKI til (Agnar 2026-07-20) — svör og skoppaður póstur fóru
  // því út í tómið. Ekki setja það aftur inn.
  const FROM_CHOICES = [
    'Brunahólf slökkvitæki ehf <eldklar@eldklar.is>',
    'Brunahólf slökkvitæki ehf <bokhald@eldklar.is>',
  ];
  // 15.10.2026 (regla Agnars): valinn sendandi býr á þjóninum — AppSettings 'stillingar.postur.kvittunSendandi'
  // (eitt gildi fyrir allar vélar), skrifað AÐEINS þegar sent er (raunverulegt val). Gamli 'slokk_send_from' er
  // aðeins LESINN sem varagildi þar til fyrst er sent. Sama gildisvörn og áður: dautt pósthólf er aldrei gilt.
  function fromAddr() {
    try {
      let saved = null;
      try { const v = window.AppSettings && AppSettings.path && AppSettings.path('stillingar.postur.kvittunSendandi'); if (v) saved = String(v); } catch (_) {}
      if (!saved) saved = localStorage.getItem('slokk_send_from');
      // Dautt pósthólf er aldrei gilt, líka þótt það sitji í vistun.
      // Gamalt vistað „Slökkvitæki ehf <…>" víkur fyrir nýja félagsnafninu.
      if (saved && /@eldklar\.is>?\s*$/.test(saved) && !/reikningar@/.test(saved) && /Brunahólf/i.test(saved)) return saved;
    } catch (_) {}
    return FROM_CHOICES[0];
  }
  function rememberFrom(v) {
    try {
      if (!v || v === fromAddr()) return;   // óbreytt val → ekkert skrif
      if (window.AppSettings && AppSettings.save) AppSettings.save({ stillingar: { postur: { kvittunSendandi: v } } });
    } catch (_) {}
  }

  function blobToBase64(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onloadend = () => res(String(r.result).split(',')[1] || '');
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  // 16.12.2026 (95ee6b8f): þjónninn neitar nákvæmlega sama pósti innan 10 mín (409 TVISENDING). Þá er spurt, og aðeins
  // „Í lagi" sendir hann aftur. Allar þrjár sendileiðirnar (ritillinn, AppMail, iframe-brúin) fara hér um.
  async function posturSenda(payload) {
    const kall = (b) => fetch(GMAIL_SEND_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
    let resp = await kall(payload);
    let j = await resp.json().catch(() => ({}));
    if (resp.status === 409 && j.error === 'TVISENDING' && window.confirm(j.message + '\n\nSenda hann AFTUR samt?')) {
      resp = await kall(Object.assign({}, payload, { senda_aftur: true }));
      j = await resp.json().catch(() => ({}));
    }
    return { resp, j };
  }

  // Textinn úr ritlinum → einfalt HTML (línubil haldast).
  function textToHtml(t) {
    return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#111;line-height:1.5">' +
      esc(t).replace(/\n/g, '<br>') + '</div>';
  }

  async function resolveCustomer(sale) {
    const sb = SB();
    let co = null;
    if (sale.customer_id && sb) {
      const [f, v] = await Promise.all([
        sb.from('fyrirtaeki').select('nafn,kennitala,heimilisfang,netfang').eq('id', sale.customer_id).maybeSingle(),
        sb.from('vidskiptavinir').select('nafn,kennitala,heimilisfang,netfang').eq('id', sale.customer_id).maybeSingle(),
      ]);
      const norm = s => String(s || '').trim().toLowerCase();
      const sn = norm(sale.customer_nafn);
      if (f.data && norm(f.data.nafn) === sn) co = f.data;
      else if (v.data && norm(v.data.nafn) === sn) co = v.data;
      if (!co) co = f.data || v.data || null;
    }
    if (!co && sb && sale.customer_kt) {
      const ktd = String(sale.customer_kt).replace(/\D/g, '');
      if (ktd.length === 10 && ktd !== '9999999999') {
        try {
          const f = await sb.from('fyrirtaeki').select('nafn,kennitala,heimilisfang,netfang')
            .or('kennitala.eq.' + ktd + ',kennitala.eq.' + ktDashed(ktd)).limit(1).maybeSingle();
          if (f && f.data) co = f.data;
        } catch (_) {}
      }
    }
    return co;
  }

  // ── Staðlaður texti (má breyta í ritlinum áður en sent er) ────────────────
  function standardText(kind, opts) {
    // Ávarpið er alltaf „Góðan daginn," (Agnar 20.11.2026: „Sæl(l)" var ekki flott). `opts.nafn` er ekki lengur notað í ávarpið.
    const hi = 'Góðan daginn,';
    const sign = '\n\nKær kveðja,\nBrunahólf Slökkvitæki ehf.\nkt. 600508-0400\nsími 565-4080';
    if (kind === 'skyrsla') {
      return hi + '\n\n' +
        'Meðfylgjandi er úttektarskýrsla' + (opts && opts.ar ? ' fyrir ' + opts.ar : '') +
        (opts && opts.stadur ? ' — ' + opts.stadur : '') + '.\n\n' +
        'Skýrslan sýnir yfirferð slökkvitækja og brunavarna hjá ykkur. Ef eitthvað er óljóst eða þið viljið fá tilboð í úrbætur er velkomið að hafa samband.' + sign;
    }
    if (kind === 'brunakerfi') {
      return hi + '\n\n' +
        'Meðfylgjandi er skoðunarskýrsla brunaviðvörunarkerfis' + (opts && opts.ar ? ' fyrir ' + opts.ar : '') +
        (opts && opts.stadur ? ' — ' + opts.stadur : '') + '.\n\n' +
        'Skýrslan sýnir yfirferð brunaviðvörunarkerfisins hjá ykkur. Ef eitthvað er óljóst eða þið viljið fá tilboð í úrbætur er velkomið að hafa samband.' + sign;
    }
    if (kind === 'samningur') {
      return hi + '\n\n' +
        'Meðfylgjandi er þjónustusamningur við Brunahólf Slökkvitæki ehf.\n\n' +
        'Ef spurningar vakna er velkomið að hafa samband.' + sign;
    }
    return hi + '\n\n' +
      'Meðfylgjandi er reikningur' + (opts && opts.nr ? ' ' + opts.nr : '') + ' frá Brunahólf Slökkvitæki ehf.\n\n' +
      'Ef spurningar vakna um reikninginn er velkomið að hafa samband.' + sign;
  }

  // ── Ritill: viðtakandi + efni + SKILABOÐ (sýnileg og breytanleg) ──────────
  // Skilar Promise<true> ef sent tókst, annars false.
  function compose(o) {
    o = o || {};
    return new Promise(resolve => {
      document.getElementById('_rs-dialog')?.remove();
      const dlg = document.createElement('div');
      dlg.id = '_rs-dialog';
      dlg.style.cssText = 'position:fixed;inset:0;z-index:100090;background:rgba(15,23,42,0.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit';
      const L = 'display:block;font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;margin:0 0 5px';
      const I = 'width:100%;padding:9px 11px;border:1.5px solid #cbd5e1;border-radius:8px;font:inherit;font-size:13.5px;box-sizing:border-box';
      dlg.innerHTML =
        '<div style="background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(0,0,0,0.35);width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 48px);display:flex;flex-direction:column;overflow:hidden">' +
          '<div style="padding:14px 18px;background:linear-gradient(135deg,#0f766e,#0d5b54);color:#fff;font-size:15px;font-weight:700">' + (o.inReplyTo ? '↩ ' : '📧 ') + esc(o.title || 'Senda í tölvupósti') + (o.kodi && window.svKodi ? window.svKodi(o.kodi) : '') + (o.inReplyTo ? '<div style="font-size:11.5px;font-weight:600;opacity:.85;margin-top:2px">Svar í sama þræði — lendir undir fyrri póstinum hjá viðtakanda</div>' : '') + '</div>' +
          '<div style="padding:16px 18px;overflow:auto;display:flex;flex-direction:column;gap:12px">' +
            '<div><label style="' + L + '">Sent frá — svör berast hingað</label>' +
              '<select id="_rs-from" style="' + I + '">' +
                FROM_CHOICES.map(f => '<option value="' + esc(f) + '"' + (f === fromAddr() ? ' selected' : '') + '>' + esc(f) + '</option>').join('') +
              '</select></div>' +
            '<div><label style="' + L + '">Netfang viðtakanda</label>' +
              '<input id="_rs-to" type="email" value="' + esc(o.to || '') + '" placeholder="netfang@daemi.is" style="' + I + '"></div>' +
            '<div><label style="' + L + '">Efni</label>' +
              '<input id="_rs-subj" type="text" value="' + esc(o.subject || '') + '" style="' + I + '"></div>' +
            '<div><label style="' + L + '">Skilaboð — má breyta og bæta við</label>' +
              '<textarea id="_rs-body" rows="11" style="' + I + ';resize:vertical;line-height:1.5;font-size:13px">' + esc(o.bodyText || '') + '</textarea></div>' +
            // Tvær leiðir fyrir viðhengi: (a) FAST viðhengi (attachmentName) eða
            // (b) VAL með hökum (attachmentChoices) — t.d. Kröfu yfirlit þar sem
            // notandinn velur reikning og/eða úttektarskýrslu.
            (Array.isArray(o.attachmentChoices) && o.attachmentChoices.length
              ? '<div style="font-size:12px;color:#334155;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;padding:9px 11px">' +
                  '<div style="font-weight:700;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px">📎 Viðhengi</div>' +
                  o.attachmentChoices.map((c, i) =>
                    '<label style="display:flex;align-items:center;gap:8px;padding:3px 0;cursor:' + (c.disabled ? 'not-allowed' : 'pointer') + ';opacity:' + (c.disabled ? '.5' : '1') + '">' +
                      '<input type="checkbox" class="_rs-att-choice" data-i="' + i + '"' + (c.checked && !c.disabled ? ' checked' : '') + (c.disabled ? ' disabled' : '') + ' style="width:15px;height:15px;cursor:inherit">' +
                      '<span>' + esc(c.label) + (c.disabled ? ' <i style="color:#94a3b8">(ekki til)</i>' : '') + '</span>' +
                    '</label>').join('') +
                  '<div id="_rs-eigin"></div>' +
                '</div>'
              : '<div style="font-size:11.5px;color:#64748b;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
                  '<span>📎 Viðhengi: <b id="_rs-fast">' + esc(o.attachmentName || 'ekkert') + '</b></span>' +
                  (typeof o.preview === 'function' ? '<button id="_rs-prev" type="button" style="padding:4px 11px;border:1px solid #cbd5e1;background:#fff;border-radius:7px;cursor:pointer;font:inherit;font-size:12px;font-weight:700;color:#0f766e">👁 Skoða PDF</button>' : '') +
                '<div id="_rs-eigin" style="flex-basis:100%"></div>' +
                '</div>') +
            '<div id="_rs-err" style="display:none;font-size:12px;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px"></div>' +
          '</div>' +
          '<div style="padding:12px 18px;border-top:1px solid #e2e8f0;display:flex;gap:8px;justify-content:flex-end;background:#f8fafc">' +
            '<button id="_rs-cancel" type="button" style="padding:8px 16px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;color:#475569">Hætta við</button>' +
            '<button id="_rs-go" type="button" style="padding:8px 18px;background:#0f766e;color:#fff;border:none;border-radius:8px;cursor:pointer;font:inherit;font-size:13px;font-weight:700">📧 Senda</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(dlg);
      const fromEl = dlg.querySelector('#_rs-from'),
            to = dlg.querySelector('#_rs-to'), subj = dlg.querySelector('#_rs-subj'),
            bodyEl = dlg.querySelector('#_rs-body'), errEl = dlg.querySelector('#_rs-err'),
            go = dlg.querySelector('#_rs-go');
      // 30.12.2026 (Agnar: „þar að geta sett inn attachment sjálfur"): eigin skrár bætast við skjölin sem glugginn valdi (601).
      const eiginEl = dlg.querySelector('#_rs-eigin'), fastEl = dlg.querySelector('#_rs-fast');
      const eigin = eiginEl && window.EiginVidhengi
        ? EiginVidhengi.setja(eiginEl, { breyting: n => { if (fastEl && !o.attachmentName) fastEl.textContent = n ? '' : 'ekkert'; } }) : null;
      const done = v => { dlg.remove(); resolve(v); };
      const fail = m => { errEl.textContent = m; errEl.style.display = ''; go.disabled = false; go.textContent = '📧 Senda'; };
      dlg.addEventListener('click', e => { if (e.target === dlg) done(false); });
      dlg.querySelector('#_rs-cancel').addEventListener('click', () => done(false));
      dlg.addEventListener('keydown', e => { if (e.key === 'Escape') done(false); });
      // 👁 Forskoðun: teiknar viðhengið og opnar í nýjum flipa (ósk Agnars 2026-07-21)
      const prevB = dlg.querySelector('#_rs-prev');
      if (prevB) prevB.addEventListener('click', async () => {
        prevB.disabled = true; const t0 = prevB.textContent; prevB.textContent = 'Teikna…';
        try {
          const blob = await o.preview();
          if (blob) { const u = URL.createObjectURL(blob); window.open(u, '_blank'); setTimeout(() => { try { URL.revokeObjectURL(u); } catch (_) {} }, 120000); }
        } catch (e) { fail('Gat ekki opnað forskoðun: ' + ((e && e.message) || e)); }
        prevB.disabled = false; prevB.textContent = t0;
      });

      go.addEventListener('click', async () => {
        const addr = (to.value || '').trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) { to.style.borderColor = '#dc2626'; to.focus(); return; }
        const from = (fromEl && fromEl.value) || fromAddr();
        rememberFrom(from);          // valið helst til næstu sendingar
        errEl.style.display = 'none';
        go.disabled = true; go.textContent = 'Sendi…';
        try {
          // Viðhengið er byggt hér (getur þurft að teikna PDF) svo ritillinn
          // opnist STRAX og notandinn bíði ekki eftir teikningu að óþörfu.
          let atts = o.attachments || [];
          if (Array.isArray(o.attachmentChoices) && o.attachmentChoices.length) {
            // Byggja AÐEINS hökuðu viðhengin (hvert getur þurft að teikna/sækja PDF).
            const picked = [...dlg.querySelectorAll('._rs-att-choice:checked')].map(cb => o.attachmentChoices[+cb.dataset.i]);
            atts = [];
            for (const c of picked) {
              try { const a = await c.build(); if (a) atts.push(a); }
              catch (e) { fail('Gat ekki búið til viðhengi (' + esc(c.label) + '): ' + ((e && e.message) || e)); return; }
            }
            // 2026-08-20 (Agnar — „sending blank invoices or nothing at all"): a picked
            // attachment that built to null/empty (saved-PDF fetch failed, sale had no
            // línur, jsPDF vantaði) used to be silently skipped and the póstur sendur
            // SAMT — kúnninn fékk reikningslausan/​tóman póst á meðan skrifstofan sá
            // „✅ Sent". Refuse: if any hökuð viðhengi vantar eða er tómt, EKKI senda.
            // 2026-08-27 (Menja ehf. R-000831 — „gat ekki sent, sagði innihaldið tómt"):
            // gmail-send leysir ÞRJÚ viðhengja-form — base64 `content`, `driveId`
            // (Drive-skrá sótt með OAuth þjónsmegin) og `url`. Vörðurinn hér taldi
            // AÐEINS `content` gilt, svo hvert Drive-hýst skjal (reikningur/skýrsla
            // úr document_pairs) féll sem „tómt" og EKKERT var hægt að senda.
            // Teljum öll form sem þjónninn ræður við gild; tómt/vantandi base64 er
            // áfram stöðvað hér, og þjónninn NEITAR að senda leysist viðhengi ekki
            // (ATTACHMENTS_FAILED) — svo blank-invoice vörnin heldur báðum megin.
            const _okAtts = atts.filter(a => a && (
              (a.content && String(a.content).length > 256) || a.driveId || a.url
            ));
            if (picked.length && _okAtts.length < picked.length) {
              try { if (window.logProblem) window.logProblem('blank_invoice_blocked', 'Sending stöðvuð: ' + _okAtts.length + '/' + picked.length + ' viðhengi tilbúin (tómur/vantandi reikningur)', { fingerprint: 'blank_send_block' }); } catch (_) {}
              fail('Reikningur/viðhengi teiknaðist ekki (' + _okAtts.length + ' af ' + picked.length + ' tilbúin). Sendi EKKI á kúnna — opnaðu reikninginn og athugaðu hvort hann sé tómur.');
              return;
            }
            atts = _okAtts;
          } else if (typeof o.buildAttachments === 'function') {
            atts = await o.buildAttachments();
          }
          // Eigin skrár koma EFTIR vörninni hér að ofan: þær mega aldrei fela að reikningurinn teiknaðist ekki.
          const minar = eigin ? await eigin.tilbuin() : [];
          if (minar.length) {
            atts = [].concat(atts || [], minar);
            const ofStort = EiginVidhengi.ofStort(atts);
            if (ofStort) { fail(ofStort); return; }
          }
          // Lokað („Hætta við", Esc) á meðan skjal var teiknað eða skrá lesin: þá fer ekkert. Áður fór pósturinn samt.
          if (!dlg.isConnected) return;
          const { resp, j } = await posturSenda({
              account: addrOf(from),      // hvaða tengt pósthólf sendir
              from: from,                 // „Nafn <netfang>" eins og það birtist
              to: [addr],
              subject: (subj.value || '').trim() || 'Skjal frá Brunahólf slökkvitæki ehf',
              html: textToHtml(bodyEl.value || ''),
              attachments: atts,
              // 19.09.2026 — SVAR Í ÞRÆÐI. Agnar: „Þessi kemur bara nýr póstur frá
              // eldklar@eldklar.is". `appSend` bar þennan reit þegar áfram (254:354,
              // 10.09.2026) og /api/gmail-send tekur við honum — en ÞESSI leið, sem
              // er glugginn sem notaður er í Sölu, sleppti honum alveg. Þess vegna
              // varð svarið alltaf nýr póstur. `undefined` fellur út í JSON, svo
              // sendingar án samhengis eru óbreyttar.
              inReplyTo: o.inReplyTo || undefined,
          });
          if (!resp.ok || j.error) {
            try { if (window.logProblem && j.error !== 'TVISENDING') window.logProblem('send_failed', 'gmail-send HTTP ' + resp.status + ' — ' + (j.error || j.message || 'óþekkt') + (/NOT_CONNECTED/i.test(JSON.stringify(j || {})) ? ' (Google token útrunninn?)' : ''), { fingerprint: 'send_failed' }); } catch (_) {}
            fail(j.message || j.error || ('Sending mistókst (HTTP ' + resp.status + ')'));
            return;
          }
          if (j.warnings && j.warnings.length) {
            toast('⚠️ Sent, en viðhengi vantaði: ' + j.warnings.join(', '));
          }
          toast('✅ Sent á ' + addr);
          done(true);
        } catch (e) { fail('Villa: ' + ((e && e.message) || e)); }
      });
      setTimeout(() => { to.focus(); if (!o.to) to.select(); }, 30);
    });
  }

  // ── POS-sala: teiknar reikninginn og opnar ritilinn ───────────────────────
  async function send(saleId, opts) {
    opts = opts || {};
    const sb = SB();
    if (!sb) { toast('Engin gagnabankatenging.'); return false; }
    if (!window.UttektInvoicePdf || typeof UttektInvoicePdf.buildInvoiceBlob !== 'function') {
      toast('Reikningsteikning ekki tilbúin — endurhladdu síðuna.'); return false;
    }
    const r = await sb.from('solur').select('*').eq('id', saleId).single();
    if (r.error || !r.data) { toast('Salan fannst ekki.'); return false; }
    const sale = r.data;
    if (await leidrettingStodvar(sb, sale)) return false;
    const co = await resolveCustomer(sale);
    const nr = sale.num || '';
    return compose({
      kodi: 'SV-01',   // Svar-stöð: Senda kvittun eða reikning
      title: 'Senda reikning ' + nr,
      to: opts.to || (co && co.netfang) || '',
      subject: 'Reikningur ' + nr + ' — Brunahólf slökkvitæki ehf',
      bodyText: standardText('reikningur', { nafn: (co && co.nafn) || sale.customer_nafn || '', nr: nr }),
      attachmentName: 'Reikningur ' + nr + '.pdf',
      buildAttachments: async () => {
        const blob = await UttektInvoicePdf.buildInvoiceBlob(sale, co);
        return [{ filename: 'Reikningur ' + nr + '.pdf', content: await blobToBase64(blob) }];
      },
    });
  }

  // 16.12.2026 (verkefni 2aa4ef23): leiðrétting á sendum reikningi fer ekki í póst fyrr en sá gamli er kreditfærður
  // (sami dómur og payday-push, 517) — annars fengi kúnninn tvo reikninga.
  async function leidrettingStodvar(sb, sale) {
    const RS = window.ReikningurSolu;
    if (!RS || !RS.saekjaLeidrettingu || !RS.leidrettirNum(sale)) return false;
    const d = await RS.saekjaLeidrettingu(sb, sale);
    if (!d || !d.stodvar) return false;
    toast('⚠ ' + d.texti);
    return true;
  }

  // ── Skjal úr customer_documents (úttektarskýrsla eða reikningur) ──────────
  // opts: { kind:'skyrsla'|'reikningur', filename, driveId?, url?, to?, nafn?, ar?, stadur?, nr? }
  async function sendDoc(opts) {
    opts = opts || {};
    if (!opts.driveId && !opts.url) { toast('Engin skrá fylgir þessari færslu — ekkert að senda.'); return false; }
    const att = opts.driveId
      ? { filename: opts.filename || 'skjal.pdf', driveId: opts.driveId }
      : { filename: opts.filename || 'skjal.pdf', url: opts.url };
    const isRep = opts.kind === 'skyrsla';
    return compose({
      kodi: opts.kodi || (isRep ? 'SV-09' : 'SV-01'),   // Svar-stöð — kallarinn segir hvaða sendileið
      title: isRep ? 'Senda úttektarskýrslu' : 'Senda reikning',
      to: opts.to || '',
      subject: (isRep ? 'Úttektarskýrsla' : 'Reikningur') + (opts.ar ? ' ' + opts.ar : '') +
               (opts.nr ? ' ' + opts.nr : '') + ' — Brunahólf slökkvitæki ehf',
      bodyText: standardText(isRep ? 'skyrsla' : 'reikningur', opts),
      attachmentName: att.filename,
      attachments: [att],
    });
  }

  // Hvaða pósthólf geta raunverulega sent (þ.e. bera gmail.send heimildina).
  async function status() {
    try {
      const r = await fetch(GMAIL_SEND_API + '?status=1');
      const j = await r.json().catch(() => ({}));
      const ok = (j.accounts || []).filter(a => a.can_send);
      return { configured: ok.length > 0, accounts: j.accounts || [] };
    } catch (_) { return { configured: false, accounts: [] }; }
  }

  // ── Sameiginlegur póst-sendir fyrir ÖLL send-hnappa appsins ───────────────
  // Eldri patch-ar (29 reikningspóstur, 176 skýrslupóstur, 182 þjónustuver,
  // 240 reikninga-póstur) sendu beint á /api/email-send (Resend) sem er dautt
  // fyrir eldklar.is. Þeir kalla nú AppMail.send() í staðinn → sama Gmail-leið.
  // Skilar Response-LÍKUM hlut ({ok,status,json()}) svo gömlu kallendurnir sem
  // athuga `r.ok` / `await r.json()` virki ÓBREYTTIR.
  async function appSend(payload) {
    payload = payload || {};
    // Sendandi verður að vera TENGT pósthólf. Gömlu gildin (noreply@,
    // reikningar@, onboarding@resend.dev) eru ekki tengd → sjálfgefið pósthólf.
    const want = addrOf(payload.from || '');
    const account = /^(eldklar|bokhald)@eldklar\.is$/i.test(want) ? want : addrOf(fromAddr());
    const body = {
      account: account,
      from: 'Brunahólf slökkvitæki ehf <' + account + '>',
      to: [].concat(payload.to || []).filter(Boolean),
      cc: payload.cc, replyTo: payload.replyTo,
      subject: payload.subject || '',
      html: payload.html || '',
      attachments: payload.attachments || [],
      // 10.09.2026: svar í sama þræði — Message-ID upprunalega póstsins (240 sendReply).
      // undefined fellur út í JSON, svo allar aðrar sendingar eru óbreyttar.
      inReplyTo: payload.inReplyTo || undefined,
    };
    let r, j;
    try {
      ({ resp: r, j } = await posturSenda(body));
    } catch (e) {
      j = { error: 'NETWORK', message: String((e && e.message) || e) };
      return { ok: false, status: 0, json: async () => j };
    }
    const ok = r.ok && !j.error && j.ok !== false;
    return { ok: ok, status: r.status, json: async () => j };
  }
  window.AppMail = { send: appSend };

  // ── Brú fyrir innfelldar Brunahólfs-síður (15.11.2026) ────────────────────
  // Appið fellir Brunahólfs-flipa inn í iframe (261-app-profiles.js, ?embed=1). Þar fær gmail-send ekki
  // Brunahólfs-kökuna (SameSite=Lax milli vefja) og svarar 401, svo síðan (brunaholf js/postur-bru.js) biður
  // appið að senda: { type:'postur-senda', id, payload }. Appið sendir payload ÓBREYTT á /api/postur-senda
  // (innskráning appsins krafin) og skilar { type:'postur-senda-svar', id, status, json }.
  // Aðeins tekið við frá brunaholf.netlify.app OG frá iframe í þessu skjali — engin önnur síða getur notað brúna.
  const BH_ORIGIN = 'https://brunaholf.netlify.app';
  window.addEventListener('message', async (e) => {
    if (e.origin !== BH_ORIGIN) return;
    const d = e.data || {};
    if (d.type !== 'postur-senda' || typeof d.id !== 'string' || !d.payload || typeof d.payload !== 'object') return;
    const fraIframe = Array.prototype.some.call(document.querySelectorAll('iframe'), (f) => f.contentWindow === e.source);
    if (!fraIframe) return;
    let status = 0, j = {};
    try {
      const svar = await posturSenda(d.payload);
      status = svar.resp.status;
      j = svar.j;
    } catch (err) { j = { error: 'NETWORK', message: String((err && err.message) || err) }; }
    if ((!status || status >= 400 || j.error) && j.error !== 'TVISENDING' && d.payload.prufa !== true) {
      try { if (window.logProblem) window.logProblem('send_failed', 'postur-bru HTTP ' + status + ' — ' + (j.error || j.message || 'óþekkt'), { fingerprint: 'send_failed' }); } catch (_) {}
    }
    try { e.source.postMessage({ type: 'postur-senda-svar', id: d.id, status: status, json: j }, BH_ORIGIN); } catch (_) {}
  });

  // Teiknar reikning sölu sem base64-PDF viðhengi — fyrir attachmentChoices
  // (t.d. Kröfu yfirlit „📧 Senda"). Skilar null ef ekki hægt.
  //
  // 2026-08-06: sækir FYRST reikninginn sem patch 233 vistaði sjálfkrafa þegar
  // salan var stofnuð (saveForSale → CompanyAttachments, kind:'reikningur') —
  // sama skjal og birtist í „Skjöl & viðhengi" og sem viðtakandinn hefði fengið
  // upphaflega — í stað þess að endursmíða nýtt PDF úr lifandi gögnum í hvert
  // sinn sem sent er (áhætta: mismunandi niðurstaða ef sniðmát/verð breytist
  // milli stofnunar og sendingar, og háð því að lógóið hlaðist rétt akkúrat
  // núna). Endursmíð er nú aðeins VARALEIÐ — reikningar stofnaðir fyrir patch
  // 233 (eða þar sem sjálfvirk vistun brást) eiga enga vistaða skrá.
  async function invoiceAttachment(saleId) {
    const sb = SB();
    if (!sb) return null;
    const r = await sb.from('solur').select('*').eq('id', saleId).single();
    if (r.error || !r.data) return null;
    const sale = r.data;
    if (await leidrettingStodvar(sb, sale)) return null;
    const rnum = String(sale.num || '');
    const coId = sale.customer_id;
    // 17.11.2026 (517 — reiknings-PDF ræðst af SÖLUNNI): kreditfærður reikningur fer ALDREI í póst sem reikningur, og vistað
    // afrit er aðeins notað ef það stemmir við söluna (nákvæmt R-númer og kt, ekki leyst af hólmi). Annars er PDF-ið
    // teiknað úr sölunni sjálfri. Áður: fyrsta viðhengi sem bar R-númerið í nafninu, óháð kt og kreditfærslu.
    const RS = window.ReikningurSolu || null;
    if (RS && rnum) {
      const km = await RS.saekjaKredit(sb, [rnum]).catch(() => ({}));
      if (km && km[rnum]) {
        try { if (window.Toast && Toast.show) Toast.show('⚠ ' + rnum + ' var kreditfærður með ' + km[rnum] + ' — PDF-ið fylgir ekki.'); } catch (_) {}
        return null;
      }
    }
    if (coId && rnum && window.CompanyAttachments && CompanyAttachments.list && CompanyAttachments.getPublicUrl) {
      try {
        const have = CompanyAttachments.list(coId) || [];
        let saved = null;
        if (RS) {
          const d = await sb.from('customer_documents').select('id,invoice_number,storage_path,amount,is_duplicate,doc_type').eq('invoice_number', rnum).then((x) => (x && x.data) || [], () => []);
          const v = RS.velja(sale, have, d);
          // Sendur reikningur: útgefna afritið gildir þótt upphæð víki. 16.12.2026 (d79997c1): ÓSEND sala sem breyttist
          // eftir að PDF var skrifað (upphæð víkur) fær það aldrei — PDF-ið er þá teiknað úr sölunni.
          const dom = (v && v.uppruni === 'vidhengi') ? RS.bera(sale, v, {}) : null;
          const osend = !!(window.SaleEditor && SaleEditor.erIPayday && !SaleEditor.erIPayday(sale));
          saved = (dom && dom.stemmir && !(osend && RS.urelt(dom))) ? v : null;
        } else {
          saved = have.find(a => a && a.kind === 'reikningur' && a.name && a.name.indexOf(rnum) >= 0);
        }
        if (saved && saved.path) {
          const url = await CompanyAttachments.getPublicUrl(saved.path);
          if (url) {
            const rf = await fetch(url);
            if (rf.ok) {
              const blob = await rf.blob();
              return { filename: 'Reikningur ' + rnum + '.pdf', content: await blobToBase64(blob) };
            }
          }
        }
      } catch (_) { /* fall through to rebuild */ }
    }
    if (!window.UttektInvoicePdf || typeof UttektInvoicePdf.buildInvoiceBlob !== 'function') return null;
    const co = await resolveCustomer(sale);
    const blob = await UttektInvoicePdf.buildInvoiceBlob(sale, co);
    return { filename: 'Reikningur ' + rnum + '.pdf', content: await blobToBase64(blob) };
  }

  window.ReceiptSender = { send, sendDoc, compose, status, standardText, invoiceAttachment };
  console.log('[patch-254] ReceiptSender v2 installed (Gmail /api/gmail-send + ritill)');
})();
/* === END RECEIPT SENDER === */
