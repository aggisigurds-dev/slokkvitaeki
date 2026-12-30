/* === SERVICE CERTIFICATE v1 === */
/* Generates a printable Þjónustuvottorð (service certificate) after a field
 * inspection or workshop job is completed.
 *
 * Injects a "🖨 Vottorð" button:
 *   - In Þjónustutæki unit detail panels (field service)
 *   - In Verkstæði job detail panel when status is done
 *
 * The certificate shows:
 *   Company header · Customer info · Equipment list · Service details
 *   Technician · Date · Next inspection · Signature line
 *
 * Uses window.print() with a @media print stylesheet for clean A4 output.
 *
 * 30.12.2026: vottorðið opnast í skjalasniðinu (604) þegar það er virkt: nyttHtml() smíðar heilt skjal úr SAMA efni og
 * buildCert() ber, og það er sýnt og prentað í ramma inni í sama yfirlagi (eigin stílar, ekki @media print á aðalsíðunni).
 * buildCert() og window.print()-leiðin standa óbreytt sem varaleið. Hvort og hvar takkinn birtist er ósnert.
 * Prófað í test/skjalasnid-vottord.test.cjs.
 */
(() => {
  if (window.__serviceCertInstalled) return;
  window.__serviceCertInstalled = true;

  function getSB() { return window.DB && window.DB.sb; }
  function esc(s) { return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.getDate() + '. ' + ['janúar','febrúar','mars','apríl','maí','júní','júlí','ágúst','september','október','nóvember','desember'][d.getMonth()] + ' ' + d.getFullYear();
  }
  function todayISO() {
    const d = new Date();
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }

  // ── Print stylesheet (injected once) ──────────────────────────────────────
  if (!document.getElementById('cert-print-style')) {
    const s = document.createElement('style');
    s.id = 'cert-print-style';
    s.textContent = `
      @media print {
        body > *:not(#cert-print-frame) { display: none !important; }
        #cert-print-frame { display: block !important; position: static !important; }
      }
      #cert-print-frame {
        display: none;
        position: fixed; inset: 0; z-index: 99999;
        background: #fff; overflow-y: auto;
      }
      .cert-page {
        width: 210mm; min-height: 280mm;
        margin: 0 auto; padding: 20mm 18mm;
        font-family: 'IBM Plex Sans', Arial, sans-serif;
        font-size: 10pt; color: #1e293b; box-sizing: border-box;
      }
      .cert-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #C93C1D; padding-bottom: 10px; margin-bottom: 16px; }
      .cert-logo-area { display: flex; align-items: center; gap: 10px; }
      .cert-logo-svg { width: 40px; height: 40px; flex-shrink: 0; }
      .cert-company-name { font-size: 14pt; font-weight: 700; color: #C93C1D; }
      .cert-company-sub  { font-size: 8pt; color: #64748b; }
      .cert-title-area { text-align: right; }
      .cert-title { font-size: 16pt; font-weight: 700; color: #1e293b; }
      .cert-num   { font-size: 9pt; color: #64748b; margin-top: 2px; }
      .cert-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px; margin-bottom: 16px; }
      .cert-info-block { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; }
      .cert-info-block h3 { margin: 0 0 6px; font-size: 8pt; text-transform: uppercase; letter-spacing: .05em; color: #64748b; font-weight: 600; }
      .cert-info-row { display: flex; justify-content: space-between; font-size: 9pt; margin-bottom: 3px; }
      .cert-info-label { color: #64748b; }
      .cert-info-val   { font-weight: 600; text-align: right; }
      .cert-units-title { font-size: 9pt; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #64748b; margin-bottom: 6px; }
      .cert-units-table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-bottom: 16px; }
      .cert-units-table th { background: #f8fafc; border: 1px solid #e2e8f0; padding: 6px 8px; font-weight: 600; text-align: left; font-size: 8pt; text-transform: uppercase; letter-spacing: .03em; color: #64748b; }
      .cert-units-table td { border: 1px solid #e2e8f0; padding: 6px 8px; vertical-align: top; }
      .cert-units-table tr:nth-child(even) td { background: #f8fafc; }
      .cert-result-ok   { color: #16a34a; font-weight: 600; }
      .cert-result-fail { color: #dc2626; font-weight: 600; }
      .cert-notes { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; font-size: 9pt; margin-bottom: 16px; min-height: 40px; }
      .cert-notes h3 { margin: 0 0 6px; font-size: 8pt; text-transform: uppercase; letter-spacing: .05em; color: #64748b; font-weight: 600; }
      .cert-sign { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
      .cert-sign-block { border-top: 1px solid #1e293b; padding-top: 4px; font-size: 8pt; color: #64748b; }
      .cert-footer { margin-top: 16px; border-top: 1px solid #e2e8f0; padding-top: 8px; font-size: 7.5pt; color: #94a3b8; display: flex; justify-content: space-between; }
      .cert-stamp-box { width: 80px; height: 60px; border: 1px dashed #cbd5e1; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 7pt; color: #94a3b8; }
      .cert-print-actions { position: fixed; bottom: 20px; right: 20px; display: flex; gap: 8px; z-index: 999999; }
      @media print { .cert-print-actions { display: none !important; } }
    `;
    document.head.appendChild(s);
  }

  // ── Build certificate HTML ────────────────────────────────────────────────
  function buildCert({ certNum, customer, address, units, technician, notes, serviceDate, nextInsp }) {
    const rows = (units||[]).map(u => `
      <tr>
        <td style="font-family:monospace">${esc(u.serial||'')}</td>
        <td>${esc(u.tegund||u.type||'')}</td>
        <td>${esc(u.sterd||u.size||'')}</td>
        <td>${u.pressure ? u.pressure+' bar' : '—'}</td>
        <td>${u.weight_ok===false ? '<span class="cert-result-fail">✗</span>' : '<span class="cert-result-ok">✓</span>'}</td>
        <td class="${(u.result||u.nidurstada||'ok').toLowerCase().includes('fail') || (u.result||'').toLowerCase().includes('fail') ? 'cert-result-fail':'cert-result-ok'}">${esc(u.result||u.nidurstada||'Í lagi')}</td>
        <td>${esc(u.next_insp ? fmtDate(u.next_insp) : (nextInsp ? fmtDate(nextInsp) : ''))}</td>
      </tr>`).join('');

    return `
      <div class="cert-page">
        <div class="cert-header">
          <div class="cert-logo-area">
            <svg class="cert-logo-svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="7" fill="#C93C1D"/><text x="20" y="27" font-family="Arial" font-size="22" font-weight="700" fill="white" text-anchor="middle">S</text></svg>
            <div>
              <div class="cert-company-name">Slökkvitæki ehf</div>
              <div class="cert-company-sub">Brunakerfi · Skoðun og þjónusta</div>
            </div>
          </div>
          <div class="cert-title-area">
            <div class="cert-title">Þjónustuvottorð</div>
            <div class="cert-num">Nr. ${esc(certNum||'—')}</div>
          </div>
        </div>

        <div class="cert-info-grid">
          <div class="cert-info-block">
            <h3>Viðskiptavinur</h3>
            <div class="cert-info-row"><span class="cert-info-label">Nafn</span><span class="cert-info-val">${esc(customer||'—')}</span></div>
            ${address ? `<div class="cert-info-row"><span class="cert-info-label">Heimilisfang</span><span class="cert-info-val">${esc(address)}</span></div>` : ''}
          </div>
          <div class="cert-info-block">
            <h3>Þjónusta</h3>
            <div class="cert-info-row"><span class="cert-info-label">Þjónustudagur</span><span class="cert-info-val">${fmtDate(serviceDate||todayISO())}</span></div>
            <div class="cert-info-row"><span class="cert-info-label">Tæknimaður</span><span class="cert-info-val">${esc(technician||'—')}</span></div>
            <div class="cert-info-row"><span class="cert-info-label">Tæki skoðuð</span><span class="cert-info-val">${(units||[]).length} stk.</span></div>
          </div>
        </div>

        <div class="cert-units-title">Tæki skoðuð</div>
        <table class="cert-units-table">
          <thead><tr>
            <th>Raðnúmer</th><th>Tegund</th><th>Stærð</th><th>Þrýstingur</th><th>Þyngd</th><th>Niðurstaða</th><th>Næsta skoðun</th>
          </tr></thead>
          <tbody>${rows || '<tr><td colspan="7" style="text-align:center;color:#94a3b8">Engin tæki skráð</td></tr>'}</tbody>
        </table>

        ${notes ? `
        <div class="cert-notes">
          <h3>Athugasemdir</h3>
          ${esc(notes)}
        </div>` : ''}

        <div class="cert-sign">
          <div>
            <div class="cert-sign-block">Undirskrift tæknimanns</div>
          </div>
          <div style="display:flex;justify-content:flex-end">
            <div class="cert-stamp-box">Stimpill</div>
          </div>
        </div>

        <div class="cert-footer">
          <span>Slökkvitæki ehf · Útgefið ${fmtDate(todayISO())}</span>
          <span>Vottorð nr. ${esc(certNum||'—')}</span>
        </div>
      </div>`;
  }

  // ── Nýtt útlit (604 Skjalasnið) — 30.12.2026 ──────────────────────────────
  // Sama efni og buildCert() ber, í útliti skjalasniðsins: sömu reitir, sömu skilyrði (heimilisfang og athugasemdir prentast aðeins
  // þegar þau eru skráð) og sama regla um rautt í niðurstöðu. buildCert() stendur óbreytt sem varaleið (sjá showCert).
  // Aukastílar vottorðsins ofan á sniðið (forskeyti vo-): undirskriftarlína með stimpilreit við hliðina.
  const VO_CSS = [
    '.un.vo-us{display:flex;align-items:flex-end;justify-content:space-between;gap:36px;padding-top:calc(14px + 6px*var(--k))}.vo-us .l{flex:0 0 46%}',
    '.vo-stp{flex:none;width:124px;height:66px;display:flex;align-items:center;justify-content:center;border:1.5px dashed #b9c8de;border-radius:7px;background:#f6faff;color:#6b7a95;font-size:11.5px}',
    '.vo-gr{color:#6b7a95}'
  ].join('');
  function nyttHtml({ certNum, customer, address, units, technician, notes, serviceDate, nextInsp }) {
    const S = window.Skjalasnid, l = units || [], nr = certNum || '—';
    // sama skilyrði og í buildCert: niðurstaða sem ber „fail“ er rauð
    const fall = u => String(u.result || u.nidurstada || 'ok').toLowerCase().includes('fail') || String(u.result || '').toLowerCase().includes('fail');
    const radir = l.map(u => {
      const nidurstada = esc(u.result || u.nidurstada || 'Í lagi');
      return [
        u.serial || '',
        { h: '<b>' + esc(u.tegund || u.type || '') + '</b>' },
        u.sterd || u.size || '',
        u.pressure ? u.pressure + ' bar' : '—',
        u.weight_ok === false ? { h: '<span class="ek">x</span>' } : S.hak(),
        { h: fall(u) ? '<span class="ek">' + nidurstada + '</span>' : '<b>' + nidurstada + '</b>' },
        u.next_insp ? fmtDate(u.next_insp) : (nextInsp ? fmtDate(nextInsp) : '')
      ];
    });
    let tafla = S.tafla(['Raðnúmer', 'Tegund', 'Stærð', ['Þrýstingur', 'c'], ['Þyngd', 'c'], 'Niðurstaða', 'Næsta skoðun'], radir,
      { kl: 'tt', breiddir: ['92px', '', '78px', '104px', '70px', '112px', '150px'] });
    // 604 tafla() á enga línu þvert yfir alla dálka nema flokkshaus: tóma línan er sett hér.
    if (!l.length) tafla = tafla.replace('<tbody></tbody>', () => '<tbody><tr><td colspan="7" class="c"><span class="vo-gr">Engin tæki skráð</span></td></tr></tbody>');
    const thjonusta = '<div class="gi" style="grid-template-columns:repeat(3,1fr)">' +
      '<div><span>Þjónustudagur</span> <b>' + esc(fmtDate(serviceDate || todayISO())) + '</b></div>' +
      '<div><span>Tæknimaður</span> <b>' + esc(technician || '—') + '</b></div>' +
      '<div><span>Tæki skoðuð</span> <b>' + l.length + ' stk.</b></div></div>';
    S.nytt();
    const efni = S.adilar({ eb: 'Þjónustuaðili', nafn: 'Slökkvitæki ehf', linur: [] }, { eb: 'Viðskiptavinur', nafn: customer || '—', linur: [address] }) +
      S.kort('Þjónusta', thjonusta) +
      S.kort('Tæki skoðuð', tafla) +
      (notes ? S.kort('Athugasemdir', S.texti(notes)) : '') +
      '<div class="un vo-us"><div class="l"><div>Undirskrift tæknimanns</div></div><div class="vo-stp">Stimpill</div></div>' +
      S.athugasemd('Slökkvitæki ehf · Útgefið ' + fmtDate(todayISO()) + ' · Vottorð nr. ' + nr);
    return S.skjal({ titill: 'Þjónustuvottorð ' + nr, css: VO_CSS, sidur: [S.sida({
      // pillan í hausnum ber útgáfudaginn (sami dagur og í fótlínunni); 604 bætir „síða N af M“ við hana þegar síðurnar eru fleiri en ein
      heiti: 'Þjónustuvottorð · ' + nr, pilla: fmtDate(todayISO()), eb: 'Brunakerfi · Skoðun og þjónusta', titill: 'Þjónustuvottorð', haegri: 'Nr. <b>' + esc(nr) + '</b>', efni })] });
  }
  // Prentað úr rammanum: skjalið ber sína eigin stíla og síðuskipti, svo @media print á aðalsíðunni kemur ekki við sögu.
  // Chrome tekur skráarnafnið úr titli AÐALSKJALSINS: titillinn er lánaður á meðan prentað er og skilað strax aftur (sama og printDoc í 201).
  function prentaRamma(ifr) {
    const gamallTitill = document.title;
    let titill = '';
    try { titill = (ifr.contentDocument && ifr.contentDocument.title) || ''; } catch (_) {}
    if (titill) document.title = titill;
    let skilad = false;
    const skila = () => { if (skilad) return; skilad = true; document.title = gamallTitill; };
    try { ifr.contentWindow.addEventListener('afterprint', skila, { once: true }); } catch (_) {}
    window.addEventListener('afterprint', skila, { once: true });
    setTimeout(skila, 60000);   // öryggisnet: titillinn má aldrei sitja fastur
    try { ifr.contentWindow.focus(); ifr.contentWindow.print(); } catch (e) { skila(); }
  }
  // Heilt skjal í ramma inni í sama yfirlagi og áður (#cert-print-frame), með sömu tveimur tökkum á sama stað.
  function synaNytt(frame, html, yfirflaedi) {
    frame.innerHTML = '';
    const ifr = document.createElement('iframe');
    ifr.setAttribute('sandbox', 'allow-same-origin allow-modals allow-scripts');
    ifr.setAttribute('title', 'Þjónustuvottorð');
    ifr.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#e9f0fa';
    ifr.srcdoc = html;
    // Kort sem er stærra en heil síða (ofurlangar athugasemdir) skiptist ekki milli blaða í sniðinu: síðan er þá merkt data-of og
    // textinn klipptist af í prentun. Þá tekur gamla vottorðið við, það flæðir sjálft á fleiri blöð. Skoðað tvisvar: þegar ramminn
    // hefur hlaðist (sniðið í skjalinu hefur þá mælt einu sinni) og aftur skömmu eftir að letrið er komið, því þá mælir sniðið upp
    // á nýtt og Poppins er breiðara en kerfisletrið sem stóð á meðan.
    frame._voRammi = ifr;
    ifr.addEventListener('load', () => {
      const d = ifr.contentDocument; if (!d) return;
      const gata = () => { if (frame._voRammi === ifr && frame.style.display !== 'none' && d.querySelector('.sida[data-of]') && yfirflaedi) yfirflaedi(); };
      gata();
      const letur = d.fonts && d.fonts.ready, seinna = () => setTimeout(gata, 50);
      if (letur && letur.then) letur.then(seinna, seinna);
    });
    frame.appendChild(ifr);
    frame.style.display = 'block';
    const actions = document.createElement('div');
    actions.className = 'cert-print-actions';
    const takki = (texti, still, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = texti; b.style.cssText = still; b.onclick = fn; actions.appendChild(b); };
    takki('🖨 Prenta / Vista PDF', 'padding:10px 18px;background:#C93C1D;color:#fff;border:none;border-radius:8px;font:inherit;font-size:13px;font-weight:600;cursor:pointer', () => prentaRamma(ifr));
    takki('✕ Loka', 'padding:10px 18px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;font:inherit;font-size:13px;cursor:pointer', () => { frame.style.display = 'none'; });
    frame.appendChild(actions);
  }

  // ── Show / print certificate ───────────────────────────────────────────────
  function showCert(opts) {
    let frame = document.getElementById('cert-print-frame');
    if (!frame) {
      frame = document.createElement('div');
      frame.id = 'cert-print-frame';
      document.body.appendChild(frame);
    }

    const certNum = 'V-' + new Date().getFullYear() + '-' + String(Math.floor(Math.random()*9000)+1000);
    // 30.12.2026: vottorðið opnast í skjalasniðinu (604) þegar það er virkt. Vanti sniðið, sé neyðarrofinn á
    // (app_settings.skjalasnid.gamalt) eða bregðist smíðin tekur gamla vottorðið við hér fyrir neðan, óbreytt. Hliðið er
    // lesið í hverju kalli: 602 og 604 hlaðast á eftir þessari skrá.
    const S = window.Skjalasnid;
    if (S && S.virkt && S.virkt()) {
      const skra = e => {
        console.warn('[service-certificate] nýtt útlit brást, gamla vottorðið notað:', e);
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'þjónustuvottorð ' + certNum + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      };
      try {
        synaNytt(frame, nyttHtml({ ...opts, certNum }), () => { skra(new Error('Efnið kemst ekki á blaðið: eitt kort er stærra en heil síða.')); synaGamla(frame, opts, certNum); });
        return;
      } catch (e) { skra(e); }
    }
    synaGamla(frame, opts, certNum);
  }

  // Gamla birtingin, orðrétt eins og hún var fyrir 30.12.2026: aðeins færð í eigið fall svo nýja leiðin geti kallað á hana
  // líka eftir á (þegar efnið kemst ekki á blaðið).
  function synaGamla(frame, opts, certNum) {
    frame._voRammi = null;
    frame.innerHTML = buildCert({ ...opts, certNum });
    frame.style.display = 'block';

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'cert-print-actions';
    actions.innerHTML = `
      <button onclick="window.print()" style="padding:10px 18px;background:#C93C1D;color:#fff;border:none;border-radius:8px;font:inherit;font-size:13px;font-weight:600;cursor:pointer">🖨 Prenta / Vista PDF</button>
      <button onclick="document.getElementById('cert-print-frame').style.display='none'" style="padding:10px 18px;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:8px;font:inherit;font-size:13px;cursor:pointer">✕ Loka</button>`;
    frame.appendChild(actions);
  }

  // ── Load units for a company and open cert ────────────────────────────────
  async function openForCompany(companyNafn, companyAddress, technicianName) {
    const SB = getSB();
    if (!SB) { if(window.Toast)Toast.show('Gagngrunnur ekki tengdur'); return; }
    // PostgREST or() requires careful escaping of values; use eq() for safety.
    const { data: units } = await SB.from('uttaeki')
      .select('serial,type,size,pressure,next_insp,last_insp,notes')
      .eq('client', companyNafn)
      .order('serial');
    showCert({ customer: companyNafn, address: companyAddress, units: units||[], technician: technicianName, notes: '' });
  }

  // ── Open cert from a single unit array ───────────────────────────────────
  function openForUnits(units, customer, address, tech, notes) {
    showCert({ units, customer, address, technician: tech, notes });
  }

  // ── Inject cert button into company detail panels ─────────────────────────
  // 13.10.2026 (afköst): vaktin skannaði ALLT skjalið við hverja DOM-breytingu hvar sem er. Falin borð haldast í DOM-inu,
  // svo eftir að mörg borð hafa verið opnuð (~100 þús. hnútar) kostaði hver umferð 40–70 ms (CPU-prófíll) — og veljarinn
  // fann ekkert stak í neinu af 55 borðum appsins (mælt). Nú: ein heil leit í fyrstu umferð eins og áður, síðan aðeins
  // nýju hnútarnir úr breytingunni.
  let _fyrstaLeit = true;
  const nyirHnutar = (skr, sel) => {
    if (_fyrstaLeit || !Array.isArray(skr)) { _fyrstaLeit = false; return document.querySelectorAll(sel); }
    const ut = new Set();
    for (const s of skr) for (const n of s.addedNodes || []) {
      if (n.nodeType !== 1) continue;
      if (n.matches(sel)) ut.add(n);
      n.querySelectorAll(sel).forEach(x => ut.add(x));
    }
    return ut;
  };
  const obs = new MutationObserver((skr) => {
    // Look for company detail panels that have a name + address visible
    // 12.10.2026 (afköst): [data-co-id] aðeins með nafni — án data-company-nafn / data-nafn / data-company-id fær
    // hnúturinn ekkert nafn og er sleppt hér fyrir neðan hvort sem er. Áður voru ~470 raðir Ársskoðunar sóttar og
    // ítraðar í hverjum ramma (113 ms við eina prófílopnun, CPU-prófíll). Sama mengi hnúta fær takkann.
    nyirHnutar(skr, '.company-detail-panel, [data-company-id], [data-co-id][data-company-nafn], [data-co-id][data-nafn]').forEach(panel => {
      // 12.10.2026 (afköst): nafnið athugað FYRST — sama niðurstaða, en [data-co-id] grípur ~470 raðir Ársskoðunar
      // sem bera ekkert nafn, og leitin inni í hverri þeirra kostaði 183 ms við eina prófílopnun (CPU-prófíll).
      const name = panel.dataset.companyNafn || panel.dataset.nafn || panel.dataset.companyId;
      if (!name) return;
      if (panel.querySelector('.cert-inject-btn')) return;
      const btn = document.createElement('button');
      btn.className = 'cert-inject-btn btn btn-outline btn-sm';
      btn.style.cssText = 'display:inline-flex;align-items:center;gap:5px;margin-top:8px;';
      btn.innerHTML = '🖨 Þjónustuvottorð';
      btn.onclick = () => openForCompany(name, panel.dataset.address||'', '');
      const actions = panel.querySelector('.panel-actions, .detail-actions, .btn-row');
      if (actions) actions.appendChild(btn);
    });
  });
  obs.observe(document.body, { childList: true, subtree: true });

  // nyttHtml og gamlaHtml eru flutt út svo prófin (test/skjalasnid-vottord.test.cjs) nái til smiðanna; show, openForCompany og openForUnits eru óbreytt.
  window.ServiceCert = { show: showCert, openForCompany, openForUnits, nyttHtml, gamlaHtml: buildCert };
  console.log('[service-certificate] installed');
})();
/* === END SERVICE CERTIFICATE === */
