/* === INNKAUPAPANTANIR (575, 16.12.2026, verk 8eeff6ce) — panta, móttaka, á lager ======================================
 *
 * „★-listinn → drög að pöntun per birgja → Agnar sendir (kerfið sendir aldrei sjálft) → móttaka merkir það sem kom →
 * magn á lager og kaupverð skrifast (með sögu og afturköllun). Erlend pöntun → verður sending í Innflutningi."
 *
 * Flipinn „Pantanir" í Birgðum (36 lætur 575 fá sinn eigin hnút, #pant-rot). Öll skrif fara um /api/birgdir
 * (netlify/functions/birgdir.cjs): skilyrt, skráð í sögu vörunnar og afturkræf. Ekkert er sent neitt: „Afrita texta"
 * setur pöntunina á klippiborðið (án verða) og Agnar sendir sjálfur og merkir svo „senda".
 * Stöðugt viðmót: listinn teiknast aðeins eftir aðgerð, aldrei á klukku.
 * ================================================================================================================== */
(() => {
  if (window.Pantanir) return;

  const API = '/api/birgdir';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const thus = (n) => { const s = String(Math.abs(Math.round(n))); return (n < 0 ? '−' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  const kr = (n) => (n == null || n === '' ? '—' : thus(Number(n)) + ' kr');
  const dags = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  const toast = (m) => { try { window.Toast && Toast.show(m); } catch (_) {} };
  const stadfesta = async (m) => (window.Confirm && Confirm.show ? Confirm.show(m) : window.confirm(m));
  const STADA = { drog: 'Drög', send: 'Send', hluti: 'Að hluta móttekin', mottekin: 'Móttekin', haett: 'Hætt við', innfl: 'Í Innflutningi' };
  const OPNAR = ['drog', 'send', 'hluti'];

  // ── Hrein rökfræði (prófuð í test/innkaupapantanir.test.cjs) ────────────────────────────────────────────────────
  const tillaga = (i) => (i.lagmark != null ? Math.max(1, 2 * i.lagmark - Math.max(0, i.magn || 0)) : 1);
  const lykill = (l) => (l.vara_id ? 'v:' + l.vara_id : 'b:' + l.birgdir_id);
  // ★-listinn flokkaður eftir birgja; það sem er þegar á opinni pöntun er ekki lagt til aftur.
  function hopar(listi, pantanir) {
    const aPontun = new Map();
    (pantanir || []).filter((p) => OPNAR.includes(p.status)).forEach((p) => (p.lines || []).forEach((l) => {
      if ((l.mottekid || 0) < l.magn) aPontun.set(lykill(l), p.po_num);
    }));
    const m = new Map();
    for (const i of listi) {
      const b = (i.birgi || '').trim() || 'Birgir óskráður';
      if (!m.has(b)) m.set(b, { birgi: b, nyjar: [], pantad: [] });
      const po = aPontun.get(i.k);
      if (po) m.get(b).pantad.push({ ...i, po }); else m.get(b).nyjar.push({ ...i, tillaga: tillaga(i) });
    }
    return [...m.values()].sort((a, b) => a.birgi.localeCompare(b.birgi, 'is'));
  }
  // Texti til að senda birgja — án verða.
  function pontunarTexti(p) {
    const l = (p.lines || []).filter((x) => (x.mottekid || 0) < x.magn);
    return `Pöntun ${p.po_num || ''}${p.birgi ? ' — ' + p.birgi : ''}\n\n` + l.map((x) => `- ${x.magn - (x.mottekid || 0)} × ${x.nafn}`).join('\n') + '\n\nKveðja,\nSlökkvitæki ehf';
  }

  // „Í Innflutning": ALLAR línur fylgja sendingunni (verkstæðisefni ótengt vöru, svo það beri sinn hlut kostnaðar).
  // Innflutningur færir aðeins söluvörur á lager, svo notandinn er varaður við hinum með nafni, magni og ástæðu.
  function innflSending(p) {
    const linur = p.lines || [];
    const verkstaedi = linur.filter((l) => !l.vara_id);
    if (verkstaedi.length === linur.length) return { villa: 'Aðeins verkstæðisefni á pöntuninni. Innflutningur færir aðeins söluvörur á lager — notaðu „Móttaka".' };
    const listi = verkstaedi.map((l) => `${l.nafn} × ${l.magn}`);
    return {
      verkstaedi,
      spurning: `Færa ${p.po_num} í Innflutning? Magnið fer á lager þaðan þegar sendingin er færð í birgðir.`
        + (listi.length ? `\n\nÞESSAR LÍNUR FARA EKKI Á LAGER ÚR INNFLUTNINGI (verkstæðisefni; Innflutningur færir aðeins söluvörur):\n${listi.map((x) => '• ' + x).join('\n')}\n\nÞær fylgja sendingunni til kostnaðarskiptingar. Skráðu magnið í Birgðir → Verkstæði þegar sendingin kemur; pöntunina er ekki hægt að móttaka eftir þetta.` : ''),
      sending: { tilvisun: p.po_num, birgir: p.birgi, mynt: 'EUR',
        athugasemd: 'Úr innkaupapöntun ' + p.po_num + (listi.length ? '\nVerkstæðisefni, skráist handvirkt á lager: ' + listi.join(', ') : ''),
        linur: linur.map((l) => ({ vara_id: l.vara_id || null, heiti: l.vara_id ? l.nafn : l.nafn + ' (verkstæðisefni)', magn: l.magn, einingaverd: null })), kostnadur: [] },
    };
  }

  // ── Ástand ─────────────────────────────────────────────────────────────────────────────────────────────────────
  let _rot = null, _pontun = null, _vorur = new Map(), _villa = '', _bid = false;
  const _mot = new Set();   // pantanir með móttökuform opið

  const fjoldi = () => (_pontun ? _pontun.filter((p) => OPNAR.includes(p.status)).length : null);
  function merkjaFjolda() { const e = document.getElementById('pant-ham-n'); if (e) e.textContent = fjoldi() == null ? '' : fjoldi(); }

  async function api(method, body) {
    const r = await fetch(API + (method === 'GET' ? '?pantanir=1' : ''), method === 'GET' ? { credentials: 'same-origin' }
      : { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) throw Object.assign(new Error((d && d.error) || 'Náði ekki sambandi (' + r.status + ')'), { d });
    return d;
  }

  async function hlada() {
    try {
      const sb = window.DB && DB.sb;
      const [d, v] = await Promise.all([
        api('GET'),
        sb ? sb.from('vorur').select('id,nafn,birgdir,kostnadarverd,kostnadarverd_aaetlun') : Promise.resolve({ data: [] }),
      ]);
      _pontun = d.pantanir || [];
      _vorur = new Map(((v && v.data) || []).map((x) => [Number(x.id), x]));
      _villa = '';
    } catch (e) { _villa = e.message; _pontun = _pontun || []; }
    teikna();
    merkjaFjolda();
  }

  function stilar() {
    if (document.getElementById('_pant-css')) return;
    const MONO = '"JetBrains Mono",ui-monospace,monospace';
    const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    const SILVER = 'linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%)';
    const V = '#view-birgdir:not(#_stk1):not(#_stk2):not(#_stk3):not(#_stk4) #pant-rot';
    const s = document.createElement('style');
    s.id = '_pant-css';
    s.textContent = [
      `${V}{display:grid;gap:12px;min-width:0;align-content:start}`,
      `${V} *{box-sizing:border-box}`,
      `${V} .po-spj{background:#fff;border:1px solid #000;border-radius:12px;overflow:hidden;box-shadow:0 10px 24px -12px rgba(10,14,22,.45);min-width:0;color:#141822}`,
      `${V} .po-haus{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:8px 14px;background:${METAL};color:#fff}`,
      `${V} .po-haus b{font-size:15px;margin-right:auto;overflow-wrap:anywhere}`,
      `${V} .po-haus small{font-family:${MONO};font-size:12px;color:#e8ebf0!important}`,
      `${V} .po-plata{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:3px;background:${SILVER};color:#141822;font-family:${MONO};font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}`,
      `${V} .po-bukur{padding:8px 14px 12px;display:grid;gap:8px;min-width:0}`,
      `${V} .po-rod{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:6px 0;border-bottom:1px solid #e4e8ef}`,
      `${V} .po-nafn{font-weight:700;overflow-wrap:anywhere}`,
      `${V} .po-daufur{display:block;font-family:${MONO};font-size:12px;font-weight:400;color:#4a5262}`,
      `${V} .po-reitir{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center}`,
      `${V} .po-reitir label{display:inline-flex;align-items:center;gap:6px;font-family:${MONO};font-size:11px;text-transform:uppercase;color:#3a4250}`,
      `${V} input.po-inn{height:44px!important;min-height:44px!important;width:96px!important;font-size:16px!important;text-align:right;border:1px solid rgba(20,24,34,.2)!important;border-radius:8px!important;padding:0 8px!important;background:#fff!important;color:#141822!important}`,
      `${V} input[type=checkbox]{width:20px;height:20px}`,
      `${V} .po-takkar{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center}`,
      `${V} button.po-btn{height:44px!important;min-height:44px!important;padding:0 14px!important;border-radius:9px!important;font-size:13px!important;font-weight:700!important;background:${SILVER}!important;border:1px solid rgba(20,24,34,.2)!important;color:#141822!important;width:auto!important;white-space:nowrap;cursor:pointer}`,
      `${V} button.po-btn--malm{background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%)!important;color:#fff!important;border-color:#000!important}`,
      `${V} button.po-btn[disabled]{opacity:.45}`,
      `${V} h3{margin:4px 0 0;font-size:15px;font-weight:700;color:#141822}`,
      `${V} .po-tomt{background:#fff;border:1px solid #000;border-radius:12px;padding:16px;color:#3a4250}`,
      `${V} .po-vidvorun{background:#fff4e0;border:1px solid #e0a93e;border-radius:8px;padding:8px 12px;color:#845400;font-size:13px;font-weight:600;overflow-wrap:anywhere}`,
      `${V} .po-villa{background:#fff;border:1px solid #b42318;border-radius:10px;padding:10px 14px;color:#b42318;font-weight:600}`,
    ].join('\n');
    document.head.appendChild(s);
  }

  function listaHtml() {
    const listi = (window.Stock && Stock._pantaListi) ? Stock._pantaListi() : [];
    if (!listi.length) return '<div class="po-tomt">„Þarf að panta" er tómt: ekkert er stjörnumerkt eða undir lágmarki.</div>';
    return hopar(listi, _pontun).map((h, n) => `<section class="po-spj" data-po-hopur="${n}" data-birgi="${esc(h.birgi)}">
      <div class="po-haus"><b>${esc(h.birgi)}</b><small>${h.nyjar.length} til að panta${h.pantad.length ? ' · ' + h.pantad.length + ' þegar á pöntun' : ''}</small></div>
      <div class="po-bukur">
        ${h.nyjar.map((i) => `<div class="po-rod" data-k="${esc(i.k)}">
          <div><span class="po-nafn">${esc(i.nafn)}</span><span class="po-daufur">á lager ${i.magn == null ? 'ótalið' : i.magn}${i.lagmark != null ? ' · lágmark ' + i.lagmark : ''}</span></div>
          <div class="po-reitir"><label>panta <input class="po-inn" type="number" min="0" step="1" inputmode="numeric" data-po-magn value="${i.tillaga}"></label></div>
        </div>`).join('')}
        ${h.pantad.map((i) => `<div class="po-rod"><div><span class="po-nafn">${esc(i.nafn)}</span><span class="po-daufur">þegar á ${esc(i.po)}</span></div><div></div></div>`).join('')}
        ${h.nyjar.length ? `<div class="po-takkar"><button type="button" class="po-btn po-btn--malm" data-po="stofna">Stofna drög</button></div>` : ''}
      </div></section>`).join('');
  }

  function mottokuHtml(p) {
    return (p.lines || []).map((l, i) => {
      const eftir = l.magn - (l.mottekid || 0);
      if (eftir <= 0) return '';
      const v = l.vara_id ? _vorur.get(Number(l.vara_id)) : null;
      const sjalfgefid = v ? v.kostnadarverd == null || !!v.kostnadarverd_aaetlun : false;
      return `<div class="po-rod" data-po-lina="${i}" data-mottekid="${l.mottekid || 0}">
        <div><span class="po-nafn">${esc(l.nafn)}</span><span class="po-daufur">eftir ${eftir} af ${l.magn}${v ? ' · lager ' + (v.birgdir == null ? 'ótalinn' : v.birgdir) + ' · kaupverð ' + kr(v.kostnadarverd) + (v.kostnadarverd_aaetlun ? ' (giskað)' : '') : ''}</span></div>
        <div class="po-reitir">
          <label>kom <input class="po-inn" type="number" min="0" step="1" inputmode="numeric" data-po-kom value="${eftir}"></label>
          <label>verð/stk <input class="po-inn" type="number" min="0" step="1" inputmode="numeric" data-po-verd value="${l.verd == null ? '' : l.verd}" placeholder="án vsk"></label>
          <label><input type="checkbox" data-po-kv${sjalfgefid ? ' checked' : ''}> uppfæra kaupverð</label>
          ${v && v.birgdir == null ? '<label><input type="checkbox" data-po-franull> ekkert var til fyrir</label>' : ''}
        </div></div>`;
    }).join('') + `<div class="po-takkar"><button type="button" class="po-btn" data-po="loka-mot">Hætta við</button><button type="button" class="po-btn po-btn--malm" data-po="setja">Setja á lager</button></div>`;
  }

  function pontunHtml(p) {
    const lines = p.lines || [];
    const drog = p.status === 'drog';
    const ekkert = !lines.some((l) => l.mottekid > 0);
    const linur = lines.map((l, i) => `<div class="po-rod" data-po-lina="${i}">
      <div><span class="po-nafn">${esc(l.nafn)}</span><span class="po-daufur">${drog ? '' : `pantað ${l.magn} · móttekið ${l.mottekid || 0}${l.verd != null ? ' · ' + kr(l.verd) + '/stk' : ''}`}</span></div>
      <div class="po-reitir">${drog ? `<label>magn <input class="po-inn" type="number" min="0" step="1" inputmode="numeric" data-po-dmagn value="${l.magn}"></label>
        <label>verð/stk <input class="po-inn" type="number" min="0" step="1" inputmode="numeric" data-po-dverd value="${l.verd == null ? '' : l.verd}" placeholder="án vsk"></label>` : ''}</div></div>`).join('');
    const mottokur = lines.flatMap((l, i) => (l.mottokur || []).map((m) => ({ l, i, m })));
    const takkar = [];
    if (drog) takkar.push('<button type="button" class="po-btn" data-po="vista">Vista breytingar</button>');
    if (OPNAR.includes(p.status)) takkar.push('<button type="button" class="po-btn" data-po="afrita">Afrita texta</button>');
    if (drog) takkar.push('<button type="button" class="po-btn" data-po="stada" data-v="send" title="Þú sendir sjálfur — kerfið sendir ekkert">Merkja sem senda</button>');
    if (p.status === 'send' && ekkert) takkar.push('<button type="button" class="po-btn" data-po="stada" data-v="drog">Aftur í drög</button>');
    if ((drog || p.status === 'send') && ekkert) {
      takkar.push('<button type="button" class="po-btn" data-po="innfl" title="Erlend pöntun: verður drög að sendingu í Innflutningi">Í Innflutning</button>');
      takkar.push('<button type="button" class="po-btn" data-po="stada" data-v="haett">Hætta við pöntun</button>');
    }
    if (p.status === 'haett') takkar.push('<button type="button" class="po-btn" data-po="stada" data-v="drog">Endurvekja</button>');
    if (OPNAR.includes(p.status) && !_mot.has(p.id)) takkar.push('<button type="button" class="po-btn po-btn--malm" data-po="mot">Móttaka</button>');
    return `<section class="po-spj" data-po-id="${p.id}">
      <div class="po-haus"><b>${esc(p.po_num || 'Pöntun ' + p.id)} · ${esc(p.birgi || 'Birgir óskráður')}</b><small>${dags(p.created_at)}${p.sent_at ? ' · send ' + dags(p.sent_at) : ''}</small><span class="po-plata">${esc(STADA[p.status] || p.status)}</span></div>
      <div class="po-bukur">
        ${p.status === 'innfl' && lines.some((l) => !l.vara_id) ? `<div class="po-vidvorun">Verkstæðisefni fer ekki á lager úr Innflutningi — skráðu það í Birgðir → Verkstæði: ${esc(lines.filter((l) => !l.vara_id).map((l) => l.nafn + ' × ' + l.magn).join(', '))}</div>` : ''}
        ${_mot.has(p.id) ? mottokuHtml(p) : linur + `<div class="po-takkar">${takkar.join('')}</div>`}
        ${mottokur.length ? mottokur.map(({ l, i, m }) => `<div class="po-rod"><div><span class="po-daufur">${dags(m.at)} · ${esc(m.af || '')} · ${m.magn} × ${esc(l.nafn)}${m.afturkollud_at ? ' · afturkallað' : ''}</span></div>
          <div class="po-reitir">${m.afturkollud_at ? '' : `<button type="button" class="po-btn" data-po="afturkalla" data-i="${i}" data-m="${esc(m.id)}">Afturkalla</button>`}</div></div>`).join('') : ''}
      </div></section>`;
  }

  function teikna() {
    if (!_rot || !_rot.isConnected) return;
    stilar();
    const aftur = (window.Stodugt && Stodugt.vernda) ? Stodugt.vernda(_rot) : null;
    if (!_pontun) _rot.innerHTML = '<div class="po-tomt">Sæki pantanir…</div>';
    else {
      const radad = [..._pontun].sort((a, b) => (OPNAR.includes(b.status) - OPNAR.includes(a.status)) || b.id - a.id);
      _rot.innerHTML = (_villa ? `<div class="po-villa">${esc(_villa)}</div>` : '')
        + '<h3>Af „Þarf að panta"</h3>' + listaHtml()
        + '<h3>Pantanir</h3>' + (radad.length ? radad.map(pontunHtml).join('') : '<div class="po-tomt">Engin pöntun skráð enn.</div>');
    }
    if (aftur) aftur();
  }

  const tala = (v) => { const t = String(v == null ? '' : v).trim(); return t === '' ? null : Number(t); };

  async function keyra(btn, fn) {
    if (_bid) return;
    _bid = true; btn.disabled = true;
    try { await fn(); }
    catch (e) { toast('⚠ ' + e.message); }
    _bid = false;
    // Birgðirnar fyrst (★-listinn les þær), svo pantanirnar.
    if (window.Stock && Stock.load) await Stock.load();
    await hlada();
  }

  function smellur(e) {
    const btn = e.target.closest('[data-po]');
    if (!btn) return;
    const teg = btn.dataset.po;
    const spj = btn.closest('[data-po-id]');
    const p = spj && _pontun.find((x) => x.id === Number(spj.dataset.poId));
    if (teg === 'mot') { _mot.add(p.id); teikna(); return; }
    if (teg === 'loka-mot') { _mot.delete(p.id); teikna(); return; }
    if (teg === 'afrita') {
      const t = pontunarTexti(p);
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject())
        .then(() => toast('✓ Pöntunin er á klippiborðinu — límdu í póstinn'), () => window.prompt('Afritaðu textann:', t));
      return;
    }
    if (teg === 'stofna') {
      const h = btn.closest('[data-po-hopur]');
      const listi = (window.Stock && Stock._pantaListi()) || [];
      const linur = [...h.querySelectorAll('[data-po-magn]')].map((inp) => {
        const i = listi.find((x) => x.k === inp.closest('.po-rod').dataset.k);
        const magn = tala(inp.value);
        if (!i || !(magn > 0)) return null;
        return { ...(i.uppruni === 'vorur' ? { vara_id: i.id } : { birgdir_id: i.id }), nafn: i.nafn, magn: Math.round(magn), verd: i.verd > 0 ? i.verd : null };
      }).filter(Boolean);
      if (!linur.length) { toast('Ekkert magn til að panta'); return; }
      const birgi = h.dataset.birgi === 'Birgir óskráður' ? null : h.dataset.birgi;
      keyra(btn, async () => { const d = await api('POST', { action: 'po_vista', pontun: { birgi, linur } }); toast('✓ Drög stofnuð: ' + d.pontun.po_num); });
      return;
    }
    if (teg === 'vista') {
      const linur = [...spj.querySelectorAll('[data-po-lina]')].map((r) => {
        const l = p.lines[Number(r.dataset.poLina)];
        const magn = tala(r.querySelector('[data-po-dmagn]').value);
        return magn > 0 ? { vara_id: l.vara_id, birgdir_id: l.birgdir_id, nafn: l.nafn, magn: Math.round(magn), verd: tala(r.querySelector('[data-po-dverd]').value) } : null;
      }).filter(Boolean);
      keyra(btn, async () => { await api('POST', { action: 'po_vista', pontun: { id: p.id, birgi: p.birgi, notes: p.notes, linur } }); toast('✓ Vistað'); });
      return;
    }
    if (teg === 'stada') {
      keyra(btn, async () => {
        if (btn.dataset.v === 'haett' && !(await stadfesta(`Hætta við ${p.po_num}? Hún verður áfram til á listanum.`))) return;
        await api('POST', { action: 'po_stada', id: p.id, stada: btn.dataset.v });
      });
      return;
    }
    if (teg === 'setja') {
      const linur = [...spj.querySelectorAll('[data-po-lina]')].map((r) => ({
        i: Number(r.dataset.poLina), mottekid_sed: Number(r.dataset.mottekid), magn: tala(r.querySelector('[data-po-kom]').value) || 0,
        verd: tala(r.querySelector('[data-po-verd]').value), kaupverd: !!r.querySelector('[data-po-kv]:checked'), franull: !!r.querySelector('[data-po-franull]:checked'),
      }));
      const stk = linur.reduce((a, l) => a + l.magn, 0);
      if (!stk) { toast('Sláðu inn móttekið magn'); return; }
      keyra(btn, async () => {
        if (!(await stadfesta(`Setja ${stk} stk úr ${p.po_num} á lager?`))) return;
        const d = await api('POST', { action: 'po_mottaka', id: p.id, linur });
        _mot.delete(p.id);
        toast(d.villur && d.villur.length ? '⚠ Sumt fór ekki: ' + d.villur.map((v) => v.nafn + ' (' + v.astaeda + ')').join(', ') : '✓ Móttekið og komið á lager');
      });
      return;
    }
    if (teg === 'afturkalla') {
      keyra(btn, async () => {
        if (!(await stadfesta('Afturkalla þessa móttöku? Magnið fer aftur af lagernum.'))) return;
        const d = await api('POST', { action: 'po_afturkalla', id: p.id, i: Number(btn.dataset.i), mottaka_id: btn.dataset.m });
        toast('✓ Afturkallað' + (d.ath && d.ath.length ? ' — ' + d.ath.join(', ') : ''));
      });
      return;
    }
    if (teg === 'innfl') {
      keyra(btn, async () => {
        const s = innflSending(p);
        if (s.villa) throw new Error(s.villa);
        if (!(await stadfesta(s.spurning))) return;
        const r = await fetch('/api/innflutningur', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'vista', sending: s.sending }) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.sending) throw new Error((d && d.error) || 'Sendingin stofnaðist ekki');
        await api('POST', { action: 'po_stada', id: p.id, stada: 'innfl' });
        toast('✓ Drög að sendingu stofnuð í Innflutningi');
        if (window.Stock && Stock._setHam) Stock._setHam('innflutningur');
        if (window.Innflutningur && Innflutningur.opnaSendingu) { await Innflutningur.hlada(); Innflutningur.opnaSendingu(d.sending.id); }
      });
    }
  }

  function teiknaI(rot) {
    _rot = rot;
    if (!rot._poSmellir) { rot._poSmellir = true; rot.addEventListener('click', smellur); }
    teikna();
    hlada();
  }

  window.Pantanir = { teikna: teiknaI, fjoldi, hlada, tillaga, hopar, pontunarTexti, innflSending };
})();
