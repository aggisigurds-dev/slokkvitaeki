/* === VERKSTÆÐI: KOMIÐ ÚR ÞJÓNUSTU (á verkstæði tæki) v1 ===
 *
 * Ósk Agnars (2026-07-14): tækin sem bílstjóri hakar „🔵 Á verkstæði"
 * (uttaeki.status='loaned') birtast á Aksturslista-síðunni — láta þau líka
 * birtast á VERKSTÆÐI-síðunni (view-workshop) efst í Samningshafar-súlunni
 * (.bw-sh-body), með sama verkstæðis-lífsferli (custody_status):
 *   null (Nýkomið) → komid → tilbuid (+service_choice hladid/onytt/nytt) → farid.
 *
 * Sjálfstætt: bætir AÐEINS við einni sektíon efst í .bw-sh-body — snertir ekki
 * verkbeiðna-rökfræði patch 78/122. Endur-teiknar þegar Workshop.render() hreinsar
 * (MutationObserver á #view-workshop). Skrifar beint í uttaeki (sama og patch 268).
 */
(() => {
  if (window.__vkLoanedInstalled) return;
  window.__vkLoanedInstalled = true;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CUSTODY = {
    'null':  { label: 'Nýkomið', col: '#64748b' },
    komid:   { label: 'Komið á verkstæði', col: '#2563eb' },
    tilbuid: { label: 'Tilbúið', col: '#059669' },
    farid:   { label: 'Farið af verkstæði', col: '#7c3aed' },
  };
  const DISP = { yfirferd: 'Yfirfarið', hladid: 'Hlaðið', onytt: 'Ónýtt', nytt: 'Keypt nýtt' };   // 22.09: án emoji (Miðakerfi)

  let _shop = [], _loadedAt = 0, _busy = false, _injecting = false;

  /* „ELDRI · AFHENT" — afturköllunarlistinn neðst (Agnar 12.10.2026).
   * Sótt í `uttaeki_sott_log`, sem `close()` skrifar í ÁÐUR en það skrifar
   * yfir tækið. Aðeins það sem ekki hefur þegar verið afturkallað, nýjast
   * efst — „svo það sem ég ýtti á sótt myndi birtast efst svo ég geti
   * afturkallað". Tuttugu raðir duga fyrir vinnudag. */
  let _sott = [];
  let _sottSott = 0;
  async function loadSott(force) {
    if (!force && Date.now() - _sottSott < 20000) return _sott;
    if (!(window.DB && DB.sb)) return _sott;
    try {
      const r = await DB.sb.from('uttaeki_sott_log')
        .select('id,uttaeki_id,serial,felag,sott_at,adur')
        .is('afturkallad_at', null).order('sott_at', { ascending: false }).limit(20);
      if (r.error) return _sott;        // tómt svar er ekki staðreynd — höldum því sem við höfðum
      _sott = r.data || [];
      _sottSott = Date.now();
    } catch (_) {}
    return _sott;
  }

  /* Afturköllun: `adur` er skrifað ÓBREYTT til baka. Engin endurreikning,
   * ekkert giskað — það er nákvæmlega staðan sem var áður en smellt var. */
  async function afturkalla(logId) {
    const rad = _sott.find(x => String(x.id) === String(logId));
    if (!rad || !(window.DB && DB.sb)) return;
    const sp = (window.Confirm && Confirm.show)
      ? await Confirm.show('Afturkalla afhendingu á ' + (rad.serial || 'tækinu') + '? Það fer aftur á verkstæðið eins og það var.')
      : window.confirm('Afturkalla afhendingu á ' + (rad.serial || 'tækinu') + '?');
    if (!sp) return;
    try {
      const u = await DB.sb.from('uttaeki').update(rad.adur).eq('id', rad.uttaeki_id);
      if (u.error) throw u.error;
      const m = await DB.sb.from('uttaeki_sott_log').update({ afturkallad_at: new Date().toISOString() }).eq('id', rad.id);
      // Færslan sem þessi afhending bjó til í tækjasögunni — og engin önnur (merkið ber númer afhendingarinnar).
      try { await DB.sb.from('taeki_saga').delete().eq('uttaeki_id', rad.uttaeki_id).eq('heimild', sogumerki(rad.id)); } catch (_) {}
      try { const c = ((DB.cache && DB.cache.units) || []).find(x => +x.id === +rad.uttaeki_id); if (c) Object.assign(c, rad.adur); } catch (_) {}
      // Tækið er komið til baka hvað sem þessu líður — en segðu satt ef merkið
      // festist ekki, annars stendur röðin áfram í listanum og lítur út fyrir
      // að afturköllunin hafi ekki tekist.
      if (m && m.error) { if (window.Toast) Toast.show('↩ Tækið er komið aftur, en merkingin í sögunni vistaðist ekki — röðin stendur áfram í listanum.'); }
      if (window.Toast) Toast.show('↩ ' + (rad.serial || 'Tækið') + ' komið aftur á verkstæðið');
    } catch (e) {
      if (window.Toast) Toast.show('Afturköllun mistókst: ' + (e.message || e));
      return;
    }
    try { if (window.VisitWorkflowVerkst) VisitWorkflowVerkst.gleyma(); } catch(_){}
    try { if (window.IVinnslu) IVinnslu.gleyma(); } catch(_){}
    await loadSott(true); await loadShop(true); inject(true);
  }

  async function loadShop(force) {
    if (!(window.DB && DB.sb)) { _shop = []; return; }
    if (!force && Date.now() - _loadedAt < 8000) return;
    try {
      _shop = await DB.fetchAll((from, to) => DB.sb.from('uttaeki').select('id,client,type,size,serial,status,custody_status,service_choice,fyrirtaeki_id,last_insp,next_insp').eq('status', 'loaned').order('id').range(from, to));
      _loadedAt = Date.now();
    } catch (_) {}
    // 29.09.2026 (422, Agnar: „aðeins í verkbeiðninni"): hvaða tæki eiga opna verkbeiðni (122 Sækja inn)?
    try { if (window.VerkTenging && _shop.length) await VerkTenging.ensure(_shop.map(u => u.id)); } catch (_) {}
  }
  // Tæki í opinni verkbeiðni er unnið í Verkröðinni (Tilbúið / Ónýtt → Sótt ✓ = reikningur). Hér er það aðeins
  // sýnt — takkarnir hér skrifuðu beint á tækið án reiknings, og tækið var þá rakið á tveimur stöðum.
  const iVerki = (u) => {
    try { const s = window.VerkTenging && VerkTenging.stada(u.id); return (s && !s.stadfest) ? s : null; } catch (_) { return null; }
  };
  async function saveCustody(id, patch) {
    if (!(window.DB && DB.sb)) return false;
    try { const r = await DB.sb.from('uttaeki').update(patch).eq('id', id); return !(r && r.error); } catch (_) { return false; }
  }
  async function deleteUnit(id) {
    if (!(window.DB && DB.sb)) return false;
    try { const r = await DB.sb.from('uttaeki').delete().eq('id', id); return !(r && r.error); } catch (_) { return false; }
  }
  // 30.12.2026 (Agnar: „ekki fara á báða staðina"): tæki í verki er á verkkortinu (78, hægri dálkur) eða í Afgreiðslu.
  const aVerkkorti = () => { try { return new Set(DB.getWorkshopJobs().concat(DB.getReadyJobs()).flatMap(j => (j.units || []).filter(l => l && l.uttaeki_id && l.status !== 'eytt').map(l => +l.uttaeki_id))); } catch (_) { return new Set(); } };
  const synileg = () => { const kort = aVerkkorti(); return _shop.filter(u => !kort.has(+u.id)); };
  /* 30.12.2026 (Agnar: sum fyrirtæki sáust í Afgreiðslu en ekki önnur sem voru líka á verkstæðinu): Afgreiðsla les verkbeiðnir, en tæki sem
   * eru aðeins MERKT á verkstæði („+ Merkja tæki", bílstjóri) eiga enga. Hér er einn hópur per fyrirtæki í sama sniði og verk, svo Afgreiðsla (78/389),
   * hliðarstikan (15) og hausinn á Samningshöfum telji það sama. Aðeins lestur: ekkert verk og engin sala verður til. */
  function hopar() {
    const units = (window.DB && DB.cache && DB.cache.units) || [];
    const nyrri = _loadedAt && _loadedAt >= (+(window.DB && DB._ferskurAt) || 0);
    const kort = aVerkkorti(), m = new Map();
    (nyrri ? _shop : units.filter(u => u && u.status === 'loaned')).forEach(u => {
      if (kort.has(+u.id)) return;
      const k = u.client || '— óþekkt —'; if (!m.has(k)) m.set(k, []); m.get(k).push(u);
    });
    return [...m].map(([k, l]) => {
      const buin = l.filter(u => u.custody_status === 'tilbuid' || u.custody_status === 'farid').length;
      return { id: 'thj:' + k, _thj: true, num: 'Úr þjónustu', customer: k, phone: '', dropoff: null, created_at: null,
        status: buin === l.length ? 'ready' : (buin || l.some(u => u.custody_status === 'komid')) ? 'inprogress' : 'received',
        units: l.map(u => ({ id: u.id, serial: u.serial, type: u.type, size: u.size, service: '', status: 'received' })) };
    });
  }
  // Miðinn í Afgreiðslu opnar hóp fyrirtækisins hér, þar sem hann er unninn.
  function syna(client) {
    if (window.App && App.switchView) App.switchView('workshop');
    if (window.Workshop && Workshop.setShTab) { try { Workshop.setShTab('sh'); } catch (_) {} }
    let n = 0; const leita = () => {
      const g = [...document.querySelectorAll('#view-workshop .vkl-grp')].find(e => e.dataset.client === client);
      if (!g) { if (++n < 40) setTimeout(leita, 150); return; }
      g.scrollIntoView({ block: 'center' });
      g.style.outline = '3px solid #c92a2a'; setTimeout(() => { g.style.outline = ''; }, 2500);
    }; leita();
  }
  function byClient() {
    const m = {};
    synileg().forEach(u => { const k = u.client || '— óþekkt —'; (m[k] = m[k] || []).push(u); });
    return Object.keys(m).sort((a, b) => m[b].length - m[a].length || a.localeCompare(b, 'is')).map(k => ({ client: k, items: m[k] }));
  }

  // ── HTML ── 22.09.2026 (Agnar: „improve a bit the look of tæki coming from
  // samningshafar"): Miðakerfis-útlit — hvert tæki er smá-miði með tegundarrönd,
  // skýrri stöðulínu (Nýkomið · Á verkstæði · Tilbúið · Farið) og þjónustuvalinu
  // sem 2×2 hnappaneti í stað fjögurra staflaðra emoji-raða. Sömu aðgerðir og
  // áður: window.VkLoaned.act / del / close (inline onclick — áreiðanlegt í appinu).
  const SV = (body, sw) => '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.4) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  const IC = {
    check: SV('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
    bolt: SV('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', 2.2),
    ban: SV('<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>'),
    plus: SV('<path d="M12 5v14M5 12h14"/>'),
    x: SV('<path d="M18 6 6 18M6 6l12 12"/>', 2.6),
    out: SV('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    truck: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 4h14v12H1z"/><path d="M15 9h4l3 3v4h-7z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/></svg>',
  };
  const typeColor = s => {
    try { return typeof window.SlokkTypeColor === 'function' ? window.SlokkTypeColor({ nafn: s }) : null; } catch (_) { return null; }
  };
  // `titill` er valkvætt — aðeins „Breyta" þarf hann, svo sjáist að hann opnar
  // þjónustutakkana og varahlutinn aftur (12.10.2026).
  const actBtn = (id, act, label, icon, kind, titill) =>
    '<button type="button" class="vkl-act vkl-act--' + kind + '"' +
      (titill ? ' title="' + esc(titill) + '"' : '') +
      ' onclick="event.stopPropagation();window.VkLoaned&&VkLoaned.act(\'' + id + '\',\'' + act + '\')">' + icon + '<span>' + label + '</span></button>';
  const STATE = {
    'null':  { cls: 'nytt',    label: () => 'Nýkomið' },
    komid:   { cls: 'komid',   label: () => 'Á verkstæði' },
    tilbuid: { cls: 'tilbuid', label: u => 'Tilbúið' + (DISP[u.service_choice] ? ' · ' + DISP[u.service_choice] : '') },
    farid:   { cls: 'farid',   label: u => 'Farið' + (DISP[u.service_choice] ? ' · ' + DISP[u.service_choice] : '') },
  };
  function sectionHtml() {
    const grp = byClient();
    /* 12.10.2026 — Agnar sá ártölin á spjöldunum og sagði: „kanski alveg óþarfi
     * að sýna ártölurnar þarna, frekar bara að maður opni tækið sjálft til að
     * sjá og skrá". Flísarnar fóru því af spjaldinu; raðnúmerið sjálft er nú
     * leiðin inn. Smellur opnar sögu-ritilinn (460) — sama ritil og „+" á
     * Verkspjaldinu, sömu gögn. Spjaldið sjálft skrifar ekkert. */
    const sagaOpnari = (u, stutt) => {
      if (!window.TaekiSaga) return '<div class="vkl-ser">' + esc(stutt) + '</div>';
      const heiti = [u.type, u.size].filter(Boolean).join(' ') || '';
      return '<div class="vkl-ser vkl-ser--opna" role="button" tabindex="0"' +
        ' data-tsg-ritill="u:' + u.id + '" data-tsg-heiti="' + esc(heiti) + '"' +
        ' data-tsg-ser="' + esc(u.serial || '') + '"' +
        ' title="' + esc((u.serial || '') + ' — opna sögu tækisins (skoðað / hlaðið / nýtt)') + '"' +
        ' onclick="event.stopPropagation()">' + esc(stutt) + '</div>';
    };

    const tile = (u) => {
      const cs = u.custody_status || 'null';
      const st = STATE[cs] || STATE['null'];
      const typeRaw = String(u.type || 'Tæki').split(/\s+/).slice(0, 2).join(' ');
      const label = typeRaw + (u.size ? ' ' + u.size : '');
      const serialShort = String(u.serial || '').replace(/^.*-/, '').slice(0, 8);
      const col = typeColor(typeRaw + ' ' + (u.size || ''));
      const vs = iVerki(u);
      if (vs) {
        const lbl = vs.kind === 'tilbuid' ? 'Tilbúið' + (vs.svcLabel ? ' · ' + vs.svcLabel : '') : vs.kind === 'onytt' ? 'Ónýtt' : 'Á verkstæði';
        const cls = vs.kind === 'tilbuid' ? 'tilbuid' : vs.kind === 'onytt' ? 'onytt' : 'komid';
        return '<div class="vkl-tile vkl-tile--verk"' + (col ? ' style="--vkm-type:' + esc(col) + '"' : '') + ' title="' + esc((u.serial || '') + ' — unnið í verkbeiðni ' + vs.num) + '">' +
            '<div class="vkl-body">' +
              '<div class="vkl-ty">' + esc(label) + '</div>' +
              (serialShort ? sagaOpnari(u, serialShort) : '') +
              '<div class="vkl-st vkl-st--' + cls + '"><i aria-hidden="true"></i>' + esc(lbl) + '</div>' +
            '</div>' +
            '<div class="vkl-foot vkl-foot--one"><span class="vkl-iverki">í verki ' + esc(vs.num) + '</span></div>' +
          '</div>';
      }
      let foot = '';
      // 04.10.2026 (Agnar: „þarf samt að geta hakað í Hlaðið, Ónýtt og bætt við varahlut" · „hafðu þetta liðugt"):
      // þjónustutakkarnir birtast STRAX á nýkomnu tæki (áður fyrst „Komið"), Tilbúið fær „Breyta" ef rangt var valið,
      // og „+ Varahlutur" fer sem aukalína í lokaútreikning fyrirtækisins (129) — rukkast í lokin eins og venjulega.
      const thjon = actBtn(u.id, 'yfirferd', 'Yfirfarið', IC.check, 'ok') + actBtn(u.id, 'hladid', 'Hlaðið', IC.bolt, 'hlada') +
        actBtn(u.id, 'onytt', 'Ónýtt', IC.ban, 'onytt') + actBtn(u.id, 'nytt', 'Nýtt', IC.plus, 'nyr');
      const hluti = '<button type="button" class="vkl-hluti" onclick="event.stopPropagation();window.VkLoaned&&VkLoaned.hluti(\'' + u.id + '\')">' + IC.plus + '<span>Varahlutur</span></button>';
      if (cs === 'null' || cs === 'komid') foot = '<div class="vkl-foot">' + thjon + '</div>' + '<div class="vkl-foot vkl-foot--one">' + hluti + '</div>';
      // „Sótt" LÝKUR lífsferlinum (close → þjónustan skráð á tækið) — sama og áður.
      /* 12.10.2026 — Agnar: „geturðu sett varahlutir+ inn í breyta. þarf ekki að
       * vera sér takki þegar maður er búinn að merkja það tilbúið."
       *
       * Hann þarf ekki að færast neitt: „Breyta" KALLAR á act(id,'komid'), sem
       * setur custody_status aftur í `komid` — og sú grein ber þegar bæði
       * þjónustutakkana OG „+ Varahlutur". Einn smellur skilar honum því.
       * Takkinn er hreinn óþarfi á tilbúnu tæki og fer. Spjaldið styttist um
       * eina röð í kaupbæti. */
      else if (cs === 'tilbuid') foot = '<div class="vkl-foot">' + actBtn(u.id, 'sott', 'Sækja', IC.out, 'sott', 'Afhenda tækið og ljúka — þjónustan skráist á það') + actBtn(u.id, 'komid', 'Breyta', IC.check, 'breyta', 'Opna aftur — þjónustuval (Yfirfarið · Hlaðið · Ónýtt · Nýtt) og + Varahlutur') + '</div>';
      else if (cs === 'farid') foot = '<div class="vkl-foot vkl-foot--one">' + actBtn(u.id, 'sott', 'Ljúka', IC.check, 'sott', 'Afhenda tækið og ljúka') + '</div>';
      return '<div class="vkl-tile"' + (col ? ' style="--vkm-type:' + esc(col) + '"' : '') + ' title="' + esc((u.serial || '') + ' — ' + label) + '">' +
          '<button type="button" class="vkl-x" aria-label="Eyða tæki" title="Eyða tæki (ef mistalið úr skýrslu)" onclick="event.stopPropagation();window.VkLoaned&&VkLoaned.del(\'' + u.id + '\')">' + IC.x + '</button>' +
          '<div class="vkl-body">' +
            '<div class="vkl-ty">' + esc(label) + '</div>' +
            (serialShort ? sagaOpnari(u, serialShort) : '') +
            '<div class="vkl-st vkl-st--' + st.cls + '"><i aria-hidden="true"></i>' + esc(st.label(u)) + '</div>' +
            (() => { const h = hlutir(u); return h.length ? '<div class="vkl-hl" title="' + esc(h.map(x => x.name).join('\n')) + '">' + h.length + (h.length === 1 ? ' varahlutur' : ' varahlutir') + '</div>' : ''; })() +
          '</div>' +
          foot +
        '</div>';
    };
    const meta = (items) => {
      const nums = [...new Set(items.map(u => { const s = iVerki(u); return s ? s.num : ''; }))];
      return (nums.length === 1 && nums[0]) ? 'í verki ' + nums[0] + ' — unnið í Verkröðinni' : 'komið úr þjónustu';
    };
    // 04.10.2026 (Agnar: „bara fyrir okkur að sjá hvað séu mörg af þeim tilbúin svo við getum látið bílstjórann sækja
    // þau og skilað þeim"): tilbúin = custody 'tilbuid' (þessi lífsferill) eða tilbúið í verkbeiðni (422).
    const erTilbuid = (u) => { const v = iVerki(u); return v ? v.kind === 'tilbuid' : u.custody_status === 'tilbuid'; };
    const tilbN = (items) => items.filter(erTilbuid).length;
    const cards = grp.length ? grp.map(g =>
      '<div class="vkl-grp" data-client="' + esc(g.client) + '">' +
        '<div class="vkl-grp-h"><span class="vkl-name">' + esc(g.client) + '</span><span class="vkl-meta">' + g.items.length + ' tæki' +
          (tilbN(g.items) ? ' · <b class="vkl-tilb">' + tilbN(g.items) + ' tilbúin</b>' : '') + ' · ' + esc(meta(g.items)) + '</span>' +
          '<button type="button" class="vkl-prenta" title="Prenta QR-miða fyrir öll tæki fyrirtækisins á verkstæðinu (Brother, sama og í Sölu)" onclick="event.stopPropagation();window.VkLoaned&&VkLoaned.prenta(this.closest(\'.vkl-grp\').dataset.client)">Prenta miða</button>' +
          '</div>' +
        '<div class="vkl-tiles">' + g.items.map(tile).join('') + '</div>' +
      '</div>').join('')
      : _shop.length ? '' : '<div class="vkl-empty">Engin tæki komin úr þjónustu núna.</div>';
    // Eldri afhendingar — neðst, undir fyrirtækjunum.
    const dagsTimi = v => { const d = new Date(v); return isNaN(d) ? '' :
      String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') +
      ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const eldri = _sott.length
      ? '<div class="vkl-eldri">' +
          '<div class="vkl-eldri-h">' + IC.truck + '<span>Eldri · afhent</span>' +
            '<span class="vkl-eldri-n">' + _sott.length + '</span>' +
            '<span class="vkl-rule" aria-hidden="true"></span></div>' +
          _sott.map(x => '<div class="vkl-eldri-r">' +
            '<span class="vkl-eldri-s">' + esc(x.serial || ('#' + x.uttaeki_id)) + '</span>' +
            '<span class="vkl-eldri-f">' + esc(x.felag || '') + '</span>' +
            '<span class="vkl-eldri-t">' + esc(dagsTimi(x.sott_at)) + '</span>' +
            '<button type="button" class="vkl-eldri-b" title="Setja tækið aftur á verkstæðið eins og það var"' +
              ' onclick="event.stopPropagation();window.VkLoaned&&VkLoaned.afturkalla(\'' + x.id + '\')">↩ Afturkalla</button>' +
            '</div>').join('') +
        '</div>'
      : '';

    return '<div id="_vk-loaned">' +
      '<div class="vkl-sec">' + IC.truck + '<span class="vkl-sec-lbl">Komið úr þjónustu</span>' +
        (synileg().length ? '<span class="vkl-sec-n">' + synileg().length + ' tæki</span>' : '') +
        (tilbN(synileg()) ? '<span class="vkl-sec-n vkl-sec-n--tilb">' + tilbN(synileg()) + ' tilbúin</span>' : '') +
        '<span class="vkl-rule" aria-hidden="true"></span>' +
        // „+ Merkja tæki" (122 merkja-hamur): velja fyrirtæki og tæki — bara merki, enginn reikningur
        '<button type="button" class="vkl-merkja" title="Velja fyrirtæki og tæki sem eru á verkstæði — bara merki, enginn reikningur" onclick="event.stopPropagation();window.SamningshafarReceive&&SamningshafarReceive.open(true)">+ Merkja tæki</button>' +
      '</div>' +
      cards +
      eldri +
    '</div>';
  }

  // Stílar — Miðakerfi (sömu litir og 389/390); #view-workshop #_vk-loaned í hverri reglu.
  // ATH klasanöfn mega ekki bera „-card" — 230 stílar .view [class*="-card"] með !important.
  if (!document.getElementById('_vkl-css')) {
    const W = '#view-workshop #_vk-loaned ';
    const MONO = '"JetBrains Mono",ui-monospace,monospace';
    const GREEN_METAL = 'linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%)';
    const METAL = 'linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%)';
    const css = [
      '#view-workshop #_vk-loaned{margin-bottom:12px}',
      W + '.vkl-sec{display:flex;align-items:center;gap:8px;margin:2px 2px 8px;color:#3a4250}',
      W + '.vkl-sec{flex-wrap:wrap!important;row-gap:6px!important}',
      W + '.vkl-sec .vkl-rule{min-width:12px}',
      W + '.vkl-sec-n--tilb{color:#0b6b3a!important;font-weight:800!important}',
      W + '.vkl-tilb{color:#0b6b3a;font-weight:800}',
      W + '.vkl-merkja{flex:none;height:28px;min-height:0;padding:0 10px;border-radius:7px;border:1px solid rgba(20,24,34,.18);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:600 12px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap;margin-left:auto}',
      W + '.vkl-sec-lbl{font-family:' + MONO + ';font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#3a4250}',
      W + '.vkl-sec-n{padding:1px 7px;border-radius:99px;background:rgba(20,24,34,.09);font-family:' + MONO + ';font-size:10.5px;font-weight:700;color:#2b313c}',
      W + '.vkl-rule{flex:1 1 auto;height:1px;background:rgba(20,24,34,.16)}',
      W + '.vkl-grp{margin-bottom:6px;padding:8px 10px 9px;border-radius:12px;background:#fff;box-shadow:inset 0 0 0 1px rgba(20,24,34,.07),0 1px 1px rgba(15,20,30,.2),0 6px 12px rgba(15,20,30,.1)}',
      W + '.vkl-grp-h{display:flex;align-items:baseline;flex-wrap:wrap;gap:3px 9px;margin-bottom:6px}',
      W + '.vkl-name{font-size:13.5px;font-weight:600;color:#11141c}',
      W + '.vkl-meta{font-size:11px;color:#5b6472}',
      // 24.12.2026 (autt pláss): flísarnar (spjöldin) fylla röðina í stað fastra 132 px, og fyrirtækin raðast í 2 dálka
      // frá 720 px og 3 frá 1400 px (gámurinn vkm í 390). Þrír dálkar strax í 1.170 px gáfu 2 flísar í röð og hærri síðu.
      W + '.vkl-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:6px}',
      '@container vkm (min-width: 720px){#view-workshop #_vk-loaned{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:8px;align-items:start}' +
        W + '.vkl-sec,' + W + '.vkl-empty,' + W + '.vkl-eldri{grid-column:1/-1}}',
      '@container vkm (min-width: 1400px){#view-workshop #_vk-loaned{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      W + '.vkl-tile{position:relative;min-width:0;overflow:hidden;border:1px solid rgba(20,24,34,.13);border-radius:9px;background:#fff;box-shadow:inset 3px 0 0 var(--vkm-type,transparent),0 1px 2px rgba(15,20,30,.1),0 4px 10px -6px rgba(15,20,30,.25)}',
      W + '.vkl-x{position:absolute;top:0;right:0;width:20px;height:20px;display:flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:0 0 0 7px;background:transparent;color:#8a93a3;cursor:pointer}',
      W + '.vkl-x:hover{background:rgba(201,42,42,.12);color:#b42318}',
      W + '.vkl-body{padding:5px 21px 4px 8px}',
      W + '.vkl-ty{font-size:10px;font-weight:600;line-height:1.3;color:#11141c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      W + '.vkl-ser{margin-top:1px;font-family:' + MONO + ';font-size:9px;line-height:1.3;font-weight:500;color:#5b6472}',
      W + '.vkl-ser--opna{cursor:pointer;text-decoration:underline;text-decoration-style:dotted;text-underline-offset:2px}',
      W + '.vkl-st{display:flex;align-items:center;gap:4px;margin-top:3px;font-size:9.5px;line-height:1.3;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      W + '.vkl-st i{flex:none;width:6px;height:6px;border-radius:50%}',
      W + '.vkl-st--nytt{color:#4a5363}' + W + '.vkl-st--nytt i{background:#8a93a3}',
      W + '.vkl-st--komid{color:#1d4ed8}' + W + '.vkl-st--komid i{background:#2563eb}',
      W + '.vkl-st--tilbuid{color:#0b6b3a}' + W + '.vkl-st--tilbuid i{background:#16783f}',
      W + '.vkl-st--farid{color:#6d28d9}' + W + '.vkl-st--farid i{background:#7c3aed}',
      W + '.vkl-foot{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:0 5px 5px}',
      W + '.vkl-foot--one{grid-template-columns:1fr}',
      W + '.vkl-act{height:24px;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:3px;margin:0;padding:0 3px;border-radius:6px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);color:#3a4250;font:700 10px/1 "IBM Plex Sans",system-ui,sans-serif;white-space:nowrap;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.9)}',
      W + '.vkl-act span{overflow:hidden;text-overflow:ellipsis}',
      W + '.vkl-act:hover{border-color:rgba(201,42,42,.45)}',
      W + '.vkl-act--ok{color:#1d4ed8}' + W + '.vkl-act--hlada{color:#0b6b3a}' + W + '.vkl-act--onytt{color:#b42318}' + W + '.vkl-act--nyr{color:#845400}',
      W + '.vkl-act--komid{border-color:#000;background:' + METAL + ';color:#eef1f4;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}',
      W + '.vkl-act--breyta{color:#3a4250}',
      W + '.vkl-hluti{height:20px;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:3px;margin:0;padding:0 5px;border-radius:6px;border:1px dashed rgba(20,24,34,.3);background:transparent;color:#5b6472;font:600 10px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer}',
      W + '.vkl-hluti:hover{border-style:solid;background:rgba(20,24,34,.05)}',
      W + '.vkl-hl{margin-top:2px;font:700 9.5px ' + MONO + ';color:#845400}',
      W + '.vkl-grp-h{flex-wrap:wrap}',
      W + '.vkl-prenta{margin-left:auto;height:23px;padding:0 9px;border-radius:7px;border:1px solid rgba(20,24,34,.18);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:600 11.5px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}',
      W + '.vkl-act--sott{border-color:rgba(52,168,98,.55);background:' + GREEN_METAL + ';color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 0 12px -5px rgba(22,140,72,.65)}',
      W + '.vkl-act--komid:hover,' + W + '.vkl-act--sott:hover{filter:brightness(1.2)}',
      W + '.vkl-empty{padding:16px 8px;color:#525b6b;font-size:12px;text-align:center}',
      W + '.vkl-eldri{margin-top:10px;padding-top:8px;border-top:1px dashed rgba(20,24,34,.16)}',
      W + '.vkl-eldri-h{display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11px;font-weight:700;color:#5b6472;letter-spacing:.04em;text-transform:uppercase}',
      W + '.vkl-eldri-n{padding:0 6px;border-radius:999px;background:rgba(20,24,34,.08);font-size:10px;color:#3a4250}',
      W + '.vkl-eldri-r{display:flex;align-items:center;gap:8px;padding:4px 2px;border-bottom:1px solid rgba(20,24,34,.06);font-size:11px}',
      W + '.vkl-eldri-s{font-family:' + MONO + ';font-size:10px;color:#3a4250;white-space:nowrap}',
      W + '.vkl-eldri-f{flex:1;min-width:0;color:#11141c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      W + '.vkl-eldri-t{font-family:' + MONO + ';font-size:10px;color:#5b6472;white-space:nowrap}',
      W + '.vkl-eldri-b{height:22px;padding:0 8px;border-radius:6px;border:1px solid rgba(20,24,34,.18);background:#fff;color:#3a4250;font:600 10px "IBM Plex Sans",system-ui,sans-serif;cursor:pointer;white-space:nowrap}',
      W + '.vkl-eldri-b:hover{border-color:#1d4ed8;color:#1d4ed8}',
      // 422: tæki í opinni verkbeiðni — plata í stað takka
      W + '.vkl-st--onytt{color:#b42318}' + W + '.vkl-st--onytt i{background:#c92a2a}',
      W + '.vkl-iverki{height:22px;display:flex;align-items:center;justify-content:center;border-radius:7px;border:1px solid rgba(20,24,34,.12);background:#eef1f6;box-shadow:inset 0 2px 4px rgba(0,0,0,.08);font-family:' + MONO + ';font-size:10px;font-weight:700;color:#3a4250;letter-spacing:.02em}',
    ].join('\n');
    const st = document.createElement('style');
    st.id = '_vkl-css';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // Aðgerðir — inline onclick kallar þessar (áreiðanlegt í þessu appi).
  // ── Varahlutur → aukalína í lokaútreikningi fyrirtækisins (129: slokk_trip_<coId>.extras; 227 speglar á þjóninn) ──
  function coFor(client) {
    const nafn = String(client || '').trim(); if (!nafn) return null;
    const L = (window.Companies && Companies.list) || [];
    const kt = nafn.replace(/\D/g, '');
    const c = L.find(x => String(x.nafn || '').trim() === nafn) || (kt.length === 10 ? L.find(x => String(x.kennitala || '').replace(/\D/g, '') === kt) : null);
    return c ? c.id : null;
  }
  function lesaFerd(coId) { try { return JSON.parse(localStorage.getItem('slokk_trip_' + coId) || '{}') || {}; } catch (_) { return {}; } }
  function hlutir(u) {
    const coId = coFor(u.client); if (!coId) return [];
    const st = lesaFerd(coId);
    return (Array.isArray(st.extras) ? st.extras : []).filter(x => x && String(x.uttaeki_id) === String(u.id));
  }
  function hluti(id) {
    const u = _shop.find(x => String(x.id) === String(id)); if (!u) return;
    const coId = coFor(u.client);
    const toast = m => { try { if (window.Toast && Toast.show) Toast.show(m); } catch (_) {} };
    if (!coId) { toast('Fyrirtækið „' + (u.client || '') + '" fannst ekki — skráðu varahlutinn á fyrirtækjasíðunni'); return; }
    if (!window.VorurPicker || typeof VorurPicker.open !== 'function') { toast('Vörulistinn er ekki tiltækur'); return; }
    VorurPicker.open(prod => {
      if (!prod) return;
      const st = lesaFerd(coId);
      if (!Array.isArray(st.extras)) st.extras = [];
      st.extras.push({
        name: (prod.nafn || 'Varahlutur') + (u.serial ? ' · ' + u.serial : ''),
        qty: 1,
        unit_price_ex_vat: Number(prod.verd_an_vsk) || 0,
        vsk_pct: prod.vsk_prosenta == null ? 24 : Number(prod.vsk_prosenta),
        vorur_id: prod.id || null,
        uttaeki_id: u.id,
        fra: 'verkstaedi'
      });
      try { localStorage.setItem('slokk_trip_' + coId, JSON.stringify(st)); } catch (_) {}
      toast('Varahlutur skráður á ' + (u.client || 'fyrirtækið') + ' — rukkast í lokin');
      inject(true);
    }, { context: 'workshop', label: [[u.type, u.size].filter(Boolean).join(' '), u.serial].filter(Boolean).join(' · ') });
  }

  // QR-miðar fyrir öll tæki fyrirtækis á verkstæðinu — sama kerfi og Sala (Print.showJob → QrLabelCustomer, Brother).
  function prenta(client) {
    const items = _shop.filter(u => (u.client || '— óþekkt —') === client);
    if (!items.length) return;
    if (!(window.Print && typeof Print.showJob === 'function')) { alert('Miðaprentunin er ekki hlaðin.'); return; }
    const L = (window.Companies && Companies.list) || [];
    const c = L.find(x => String(x.nafn || '').trim() === String(client || '').trim());
    Print.showJob({ customer: client, phone: (c && c.simi) || '', units: items.map(u => ({ serial: u.serial || '', type: u.type || '', size: u.size || '' })) });
  }

  /* ── ÞJÓNUSTAN FYLGIR TÆKINU HEIM Á FYRIRTÆKIÐ (23.12.2026) ──────────────────────────────────────────────
   * Agnar: „þegar sótt þá er staðan ekki að uppfærast inn á fyrirtækinu, en það ætti að uppfærast í hleðslu."
   * Valið á verkstæðinu (service_choice) bjó aðeins á tækinu og var HREINSAÐ við „Sækja", svo fyrirtækið stóð áfram á
   * sjálfgefinni Yfirferð: röðin, kostnaðarspjaldið (129), skýrslan og reikningurinn. Mælt á Stigahlíð 26: 4 tæki
   * hlaðin, öll sýnd sem Yfirfarið. Nú fer valið á sama stað og smellur á Yfirferð | Hleðsla | Nýtt í úttektinni (131,
   * speglað á þjóninn af 227), bæði þegar þjónustan er valin og aftur við afhendingu.
   *
   * Ár sem er lokað MEÐ reikningi er ósnert: ferðin er geymd eins og hún var rukkuð (165).
   * Ferðin er lesin fersk af þjóninum fyrst (mest á mínútu fresti): 227 sendir ALLA ferð félagsins upp, svo gamalt
   * eintak á verkstæðisvélinni gæti annars skrifað yfir það sem bílstjórinn sló inn í símann. */
  const VAL_AF = { yfirferd: 'yfirferd', hladid: 'hledsla', nytt: 'nyitt', onytt: 'onytt' };
  const SAGA_AF = { yfirferd: 'skodad', hladid: 'hladid', nytt: 'nytt', onytt: 'onytt' };
  const arsFaersla = (coId) => { try { return (AppSettings.path('arsskodun_customers') || {})[String(coId)] || {}; } catch (_) { return {}; } };
  const felagTaekis = (u) => (u && (u.fyrirtaeki_id || coFor(u.client))) || null;
  let _stillingarAt = 0;
  async function thjonustaAFelag(u, sc) {
    const coId = felagTaekis(u), val = VAL_AF[sc];
    if (!coId || !val || !(window.UnitServicePicker && UnitServicePicker.setChoice)) return false;
    if (window.AppSettings && AppSettings.load && Date.now() - _stillingarAt > 60000) {
      try { await AppSettings.load(); _stillingarAt = Date.now(); } catch (_) {}
    }
    const a = arsFaersla(coId), ar = new Date().getFullYear();
    if (+a.last_year_inspected === ar && (a['steps_' + ar] || {}).reikningur === true) return false;
    if (UnitServicePicker.getChoice(coId, u.id, u.type) === val) return false;
    UnitServicePicker.setChoice(coId, u.id, val);
    return true;
  }

  /* Nýtt verk er hafið á félaginu (tæki tekið inn eða afhent): gamalt „tekið úr vinnslu" á ekki lengur við og má ekki
   * fela það. Aðeins skrifað standi slökkt-merki. */
  async function verkHafid(coId) {
    if (!coId || !(window.AppSettings && AppSettings.save)) return false;
    const a = arsFaersla(coId), p = {};
    if (+a.field_inspected_year === -1) p.field_inspected_year = 0;
    if (a.sv_force_unstarted) p.sv_force_unstarted = false;
    if (!Object.keys(p).length) return false;
    try { return !!(await AppSettings.save({ arsskodun_customers: { [String(coId)]: p } })); } catch (_) { return false; }
  }

  /* Hleðslan í sögu tækisins („svo ég sjái td hvenær þarf að hlaða næst", 460). 466 skrifar hana þegar VERKBEIÐNI er
   * afgreidd; tæki sem fara þessa leið (28 frá október, öll hlaðin) skildu enga færslu eftir. Merkið í `heimild` er
   * lykillinn sem „Afturkalla" notar til að taka NÁKVÆMLEGA þessa færslu út aftur. */
  const sogumerki = (logId) => 'sótt af verkstæði · afhending #' + logId;
  async function skraSogu(u, sc, dags, logId) {
    const v = SAGA_AF[sc];
    if (!v || !u || logId == null || !(window.DB && DB.sb)) return;
    try {
      const r = await DB.sb.from('taeki_saga').insert({
        serial: u.serial || ('T-' + u.id), uttaeki_id: u.id, ar: +dags.slice(0, 4), vidburdur: v, dags: dags,
        heimild: sogumerki(logId), created_by: 'app'
      });
      if (r && r.error && String(r.error.code) !== '23505') throw r.error;   // 23505 = þegar skráð þetta ár
    } catch (e) {
      try { if (window.logProblem) window.logProblem('taeki_saga_verkstaedi', 'uttaeki ' + u.id + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
    }
  }

  async function act(id, a) {
    if (a === 'sott') return close(id);   // lokun með þjónustu-skráningu (Fasi 2)
    const P = { komid: { custody_status: 'komid' }, yfirferd: { custody_status: 'tilbuid', service_choice: 'yfirferd' },
      hladid: { custody_status: 'tilbuid', service_choice: 'hladid' },
      onytt: { custody_status: 'tilbuid', service_choice: 'onytt' }, nytt: { custody_status: 'tilbuid', service_choice: 'nytt' } }[a];
    if (!P) return;
    const local = _shop.find(u => String(u.id) === String(id)); if (local) Object.assign(local, P);
    _loadedAt = Date.now(); await inject(false);   // sýna nýja stöðu strax
    const vistad = await saveCustody(id, P);
    if (vistad && P.service_choice) thjonustaAFelag(local, P.service_choice).catch(() => {});   // ekki beðið — takkinn á ekki að tefjast
    // Leidda „i vinnslu"-stadan a felaginu (165) hvilir a thvi hvort TAEKI se a
    // verkstaedinu — hun verdur ad gleyma thegar thad breytist.
    try { if (window.VisitWorkflowVerkst) VisitWorkflowVerkst.gleyma(); } catch(_){}
    try { if (window.IVinnslu) IVinnslu.gleyma(); } catch(_){}
    await loadShop(true); inject(true);
  }

  // ── „🚚 Sótt" = LJÚKA lífsferli: skrá framkvæmda þjónustu á tækið (Fasi 2) ──
  // Þjónustuvalið (service_choice) ræður útkomunni á uttaeki — svo skýrslan/öll
  // borðin (Bílstjóri, Leiðsögn, Aksturslisti, útrunnin-listar) sýni hvað var gert:
  //   • ónýtt            → status='onytt' (dettur úr virkum búnaði)
  //   • yfirferð/hleðsla/nýtt → status='active' + last_insp=í dag, next_insp=+12 mán
  //     (yfirfarið & í gildi — sama og Bílstjóri 219 gerir á „🟢 Yfirfarið")
  // custody_status/service_choice hreinsast svo tækið fer af verkstæðis-borðinu.
  async function close(id, opts) {
    const u = _shop.find(x => String(x.id) === String(id));
    const sc = u && u.service_choice;
    const today = new Date().toISOString().slice(0, 10);
    const nextY = (() => { const d = new Date(); d.setFullYear(d.getFullYear() + 1); return d.toISOString().slice(0, 10); })();
    const patch = (sc === 'onytt')
      ? { status: 'onytt', custody_status: null, service_choice: null }
      : { status: 'active', last_insp: today, next_insp: nextY, custody_status: null, service_choice: null };
    /* 12.10.2026 — Agnar ýtti óvart á þennan takka og tækið hvarf. Fram að því
     * skrifaði close() status, last_insp, next_insp, custody_status og
     * service_choice í einu lagi og geymdi EKKERT af fyrri gildunum. Það var
     * aðeins heppni að systkinatæki bar sömu dagsetningar svo hægt væri að
     * endurheimta. Nú er staðan skráð ÁÐUR en henni er breytt. */
    const adur = u ? {
      status: u.status, last_insp: u.last_insp, next_insp: u.next_insp,
      custody_status: u.custody_status, service_choice: u.service_choice
    } : null;
    _shop = _shop.filter(x => String(x.id) !== String(id));   // hverfa strax af borðinu
    _loadedAt = Date.now(); await inject(false);
    const ok = await saveCustody(id, patch);
    let logId = null;
    if (ok && adur && DB.sb) {
      try {
        const lg = await DB.sb.from('uttaeki_sott_log').insert({
          uttaeki_id: u.id, serial: u.serial || null,
          felag: u.client || null, adur: adur, eftir: patch, created_by: 'app'
        }).select('id').maybeSingle();
        if (lg && lg.error) throw lg.error;
        logId = lg && lg.data ? lg.data.id : null;
      } catch (e) {
        /* Afhendingin sjálf stendur — hún er þegar vistuð. En afhending án
         * loggfærslu er afhending sem EKKI er hægt að afturkalla, og þögn um
         * það er verri en villan. Agnar á að vita það STRAX, meðan hann man
         * hvað hann ýtti á. */
        try { if (window.Toast) Toast.show('⚠ Afhent — EN afturköllun var ekki skráð (' + ((e && e.message) || 'óþekkt villa') + '). Þetta tæki birtist ekki í „Eldri · afhent".'); } catch (_) {}
        try { if (window.logProblem) window.logProblem('sott_log_insert_failed', 'uttaeki ' + u.id + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }
    }
    if (ok && u) {
      // prófíllinn les DB.cache.units — sama röð, ekki endurhleðsla
      try { const c = ((DB.cache && DB.cache.units) || []).find(x => +x.id === +u.id); if (c) Object.assign(c, patch); } catch (_) {}
      // Ekkert af þessu er beðið eftir og ekkert þeirra stöðvar afhendinguna sjálfa — hún er þegar vistuð.
      thjonustaAFelag(u, sc).catch(() => {});
      if (logId != null) skraSogu(u, sc, today, logId);
      if (!(opts && opts.urVinnslu)) verkHafid(felagTaekis(u)).catch(() => {});
    }
    try { if (ok && window.Toast && Toast.show) Toast.show('✓ Afhent' + (sc ? ' · ' + (DISP[sc] || sc) + ' skráð' : '')); } catch (_) {}
    // Leidda „i vinnslu"-stadan a felaginu (165) hvilir a thvi hvort TAEKI se a
    // verkstaedinu — hun verdur ad gleyma thegar thad breytist.
    try { if (window.VisitWorkflowVerkst) VisitWorkflowVerkst.gleyma(); } catch(_){}
    try { if (window.IVinnslu) IVinnslu.gleyma(); } catch(_){}
    await loadShop(true); inject(true);
  }
  /* 21.10.2026 — Agnar: „Á að merkja tækin sem voru á verkstæði sem sótt og
   * sett á sinn stað" … „then mark it as picked up in the Verkstæði
   * automatically".
   *
   * Spurningin kemur frá 476 þegar félag er tekið úr vinnslu og tæki þess
   * standa enn hér. Lokunin sjálf má EKKI verða ný skrifleið: hún fer um
   * `close` eins og „Sækja"-takkinn, svo þjónustuvalið skráist á tækið,
   * next_insp færist fram um ár og `uttaeki_sott_log` geri afturköllun mögulega.
   *
   * `loadShop(true)` fyrst er skilyrði, ekki kurteisi: `close` les tækið úr
   * `_shop` til að geyma fyrra ástandið (`adur`). Væri borðið ósótt — sem það
   * er alltaf þegar kallað er af Ársskoðun eða fyrirtækjasíðu — fyndist tækið
   * ekki, `adur` yrði null og afhendingin yrði ÓAFTURKALLANLEG. Örið eftir
   * nákvæmlega þá hættu er skráð í `close` sjálfu (12.10.2026).
   *
   * Skilar fjölda tækja sem voru merkt sótt (0 ef ekkert fannst).
   */
  async function sottFyrirFelag(coId) {
    if (!coId) return 0;
    await loadShop(true);
    const minir = _shop.filter(u => String(u.fyrirtaeki_id) === String(coId));
    if (!minir.length) return 0;
    let n = 0;
    // urVinnslu: notandinn er einmitt að taka félagið úr vinnslu — ekki kveikja á því aftur (sjá verkHafid).
    for (const u of minir) { try { await close(u.id, { urVinnslu: true }); n++; } catch (_) {} }
    return n;
  }
  // Eitt tæki, kallað af fyrirtækjasíðunni (224). Borðið sótt fyrst af sömu ástæðu og hér að ofan: án þess er ekkert `adur`.
  async function sottTaeki(id) {
    await loadShop(true);
    if (!_shop.some(u => String(u.id) === String(id))) return false;
    await close(id);
    return true;
  }

  async function del(id) {
    const delMsg = 'Eyða þessu tæki? (t.d. ef mistalið úr skýrslu)';
    const delOk = (window.Confirm && Confirm.show) ? await Confirm.show(delMsg) : window.confirm(delMsg);
    if (!delOk) return;
    _shop = _shop.filter(u => String(u.id) !== String(id));
    _loadedAt = Date.now(); await inject(false);   // hverfa strax
    await deleteUnit(id);
    // Leidda „i vinnslu"-stadan a felaginu (165) hvilir a thvi hvort TAEKI se a
    // verkstaedinu — hun verdur ad gleyma thegar thad breytist.
    try { if (window.VisitWorkflowVerkst) VisitWorkflowVerkst.gleyma(); } catch(_){}
    try { if (window.IVinnslu) IVinnslu.gleyma(); } catch(_){}
    await loadShop(true); inject(true);
  }

  let _vtAskrift = null;
  async function inject(force) {
    // 422 hleðst á eftir þessum pappa — áskrift tekin við fyrstu teikningu: Tilbúið/Ónýtt í Verkröðinni
    // (eða Sótt ✓) breytir flísunum hér strax.
    if (!_vtAskrift && window.VerkTenging && VerkTenging.onChange) {
      _vtAskrift = VerkTenging.onChange(() => {
        const vw = document.getElementById('view-workshop');
        if (vw && vw.style.display !== 'none') inject(true);
      });
    }
    const bodies = document.querySelectorAll('#view-workshop .bw-sh-body');
    if (!bodies.length) return;
    if (_busy) return; _busy = true;
    try {
      await loadShop(force);
      // Afturkollunarlistinn er sottur i somu lotu — annars teiknadist hann tomur
      // i fyrstu umferd og poppadi inn a eftir (hopp, 388).
      await loadSott(force);
      _injecting = true;
      bodies.forEach(body => {
        const old = body.querySelector('#_vk-loaned');
        if (old) old.remove();
        body.insertAdjacentHTML('beforeend', sectionHtml());   // á eftir verkkortunum
      });
      setTimeout(() => { _injecting = false; }, 30);
    } finally { _busy = false; }
  }

  // 14.10.2026 (hopp, mælt í úttekt): kaflinn var aðeins settur inn EFTIR netsókn (loadShop/loadSott, og view-shown
  // þvingar endursókn við hverja opnun) — Workshop.render var þá búið að mála dálkinn án hans og allt fyrir neðan
  // hoppaði (0,0096 við hverja opnun). Séu gögnin þegar í minni er kaflinn settur inn úr þeim í SAMA verki og dálkurinn
  // teiknast (óinngjöfuð vakt á verkstæðinu); sóknin á eftir uppfærir hann á staðnum eins og áður. Fyrsta opnun lotunnar
  // bíður áfram eftir gögnunum — ekki sótt fyrirfram (01.10.2026: ekki sækja lánuð tæki meðan verkstæðið er lokað).
  function setjaUrMinni() {
    if (!_loadedAt || _injecting) return;
    const vw = document.getElementById('view-workshop');
    if (!vw || !vw.classList.contains('active')) return;
    vw.querySelectorAll('.bw-sh-body').forEach(body => {
      if (body.querySelector('#_vk-loaned')) return;
      _injecting = true;
      try { body.insertAdjacentHTML('beforeend', sectionHtml()); } finally { _injecting = false; }
    });
  }
  (function vaktaVerkstaedi() {
    const vw = document.getElementById('view-workshop');
    if (!vw) { setTimeout(vaktaVerkstaedi, 700); return; }
    try { new (window.__NativeMutationObserver || MutationObserver)(setjaUrMinni).observe(vw, { childList: true, subtree: true }); } catch (_) {}
  })();

  // fylgjast með view-workshop: þegar Workshop.render() endurbyggir → sprauta aftur
  function watch() {
    let t = null;
    const obs = new MutationObserver(() => {
      if (_injecting) return;
      const vw = document.getElementById('view-workshop');
      if (!vw || vw.style.display === 'none' || !vw.classList.contains('active')) return;
      const body = vw.querySelector('.bw-sh-body');
      if (body && !body.querySelector('#_vk-loaned')) { clearTimeout(t); t = setTimeout(() => inject(false), 120); }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('view-shown', e => { if (e && e.detail && e.detail.name === 'workshop') setTimeout(() => inject(true), 200); });
    // Öryggis-tikk: sprauta strax + reglulega ef verkstæðis-súlan er sýnileg og
    // sektíónin vantar (MutationObserver missir af þegar DOM breytist ekki).
    const tick = () => {
      const vw = document.getElementById('view-workshop');
      // 01.10.2026: ekki sækja lánuð tæki á meðan verkstæðið er ekki opið.
      // Prófíllinn má ekki kveikja á síðuflettingu yfir uttaeki.
      if (!vw || vw.style.display === 'none' || !vw.classList.contains('active')) return;
      const body = vw.querySelector('.bw-sh-body');
      if (body && !body.querySelector('#_vk-loaned')) inject(false);
    };
    tick(); setInterval(tick, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();

  window.VkLoaned = { hopar, syna, inject: () => inject(true), act: act, del: del, close: close, hluti: hluti, prenta: prenta, afturkalla: afturkalla, sottFyrirFelag: sottFyrirFelag, sottTaeki: sottTaeki, thjonustaAFelag: thjonustaAFelag, verkHafid: verkHafid };
  console.log('[verkstaedi-loaned] v7 installed (+ rólegur stíll eins og VERK-súlan)');
})();
/* === END VERKSTÆÐI: KOMIÐ ÚR ÞJÓNUSTU === */
