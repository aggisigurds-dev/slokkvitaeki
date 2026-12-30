/* === SALE EDITOR v1 ===
   Universal modal for editing a sale (solur row) at any stage until it's
   finalized. Designed for the "draft until finished" workflow:

     drög  →  edit anything (customer / kt / sími / heimilisfang / lines /
              qty / prices / line-level discounts / notes)
       ↓
     ✅ Klára sölu  →  status='final'  →  appears in Bókhald

   API:
     window.SaleEditor.openById(saleId)
     window.SaleEditor.openByNum('R-000123')
     window.SaleEditor.isDraft(sale)  // helper

   Locks: when sale.status === 'final' or sale.is_credit is true, all inputs
   are disabled and only the "Kreditfærsla" / "Loka" actions are available.

   Cascade: when customer (nafn / kt) is changed on a draft, the linked
   verkbeidnir rows (R-NNN-V*) are updated too so workshop sees the new name. */
(() => {
  if (window.__saleEditorInstalled) return;
  window.__saleEditorInstalled = true;

  function getSB() { return (window.DB && window.DB.sb) || null; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function fmtKr(n) {
    var v = Math.round(Number(n) || 0);
    return v.toLocaleString('is-IS').replace(/,/g, '.') + ' kr';
  }
  function todayISO() { return new Date().toISOString().slice(0, 10); }

  // ── Hvaða línur fá NÝJA verkbeiðni við vistun ─────────────────────────────
  // 16.11.2026 (Agnar: „2 CO2 fyllinga kútar koma ennþá stundum sem eitt verk"):
  // gamla reglan bar saman FJÖLDA verka sölunnar og fjölda lína merktra
  // krefst_verkbeidni. En sölulínur úr Sölu bera merkið EKKI í grunninum
  // (pos.js bakedLines sleppir því) — aðeins línur sem ritillinn bætti við. Sala
  // úr Sölu með einn CO₂-kút átti því 1 verk og 0 merktar línur; þegar seinni
  // kútnum var bætt við í ritlinum varð talningin 1 verk á móti 1 merktri línu
  // → „ekkert vantar" → seinni kúturinn fékk ALDREI verk á Verkstæði.
  // Sannað á R-000926 (2 × CO₂ 100 gr., eitt verk) og R-001004 (2 viðbættar línur, ekkert verk).
  // Nú: (a) hver tæki-lína sem bætt er við í þessari opnun (nyjar) fær sitt verk,
  //     óháð því hve mörg verk salan á fyrir;
  //     (b) eldri merktar línur fylgja gömlu talningunni óbreyttri — hún er
  //     varaleiðin „vistaðu söluna aftur" þegar stofnun verks mistókst áður.
  function verkLinurTilStofnunar(linur, fjoldiVerka, nyjar) {
    const ny = Array.isArray(nyjar) ? nyjar : [];
    const taeki = (linur || []).filter(l => l && l.krefst_verkbeidni === true);
    const eldri = taeki.filter(l => ny.indexOf(l) < 0);
    return eldri.slice(Math.max(0, +fjoldiVerka || 0)).concat(taeki.filter(l => ny.indexOf(l) >= 0));
  }
  // Vinnumerkið _ny (addLine) fer aldrei í solur.linur.
  function linurTilVistunar(linur) {
    return (linur || []).map(l => {
      if (!l || !Object.prototype.hasOwnProperty.call(l, '_ny')) return l;
      const c = Object.assign({}, l); delete c._ny; return c;
    });
  }

  // ── State per open editor ─────────────────────────────────────────────────
  let _sale = null;       // canonical solur row (with mutations)
  let _afslKr = 0;        // sale-level kr discount (gross, m. vsk) — editable
  // 28.12.2026: afslátturinn er geymdur í KRÓNUM. Þegar magni var breytt stóð krónutalan kyrr og 22 % urðu 21 %
  // án þess að nokkur sæi það (mælt á R-001685: 22 → 25 stk, 10.037 kr í stað 9.914). Ritillinn sýnir nú prósentuna
  // og býður að halda henni þegar línurnar breytast. Hann breytir engu sjálfur.
  let _afslPct = 0;       // prósentan sem afslátturinn svaraði til síðast þegar hann var settur
  let _linurVidOpnun = [];        // heiti og magn línanna við opnun: kútur er paraður við línuna SÍNA áður en magni var breytt
  let _linurFjoldiBreytt = false; // lína bætt við eða fjarlægð í þessari opnun: þá er pörun línu ↔ kúts ekki lengur örugg
  let _afslGrunnur = 0;   // brúttó (m. vsk) sem sú prósenta var reiknuð af
  function pctUr(kr, gross) {
    if (!(kr > 0) || !(gross > 0)) return 0;
    const p = kr / gross * 100, pr = Math.round(p);
    return Math.abs(Math.round(gross * pr / 100) - kr) <= 1 ? pr : Math.round(p * 10) / 10;
  }
  const pctTxt = p => String(p).replace('.', ',');
  let _origCustomer = null; // {nafn, kt} snapshot for cascade
  let _utgafa = null;       // salan eins og hún var í grunninum þegar hún var opnuð (útgáfuvörn)
  let _dlg = null;
  // 2026-09-09 (Agnar: „það þarf að fara yfir allar síðurnar … enginn texti má
  // nokkurntíma tínast"): ✕ og Escape lokuðu ritlinum ÞEGJANDI. Línulýsingar,
  // afsláttur, athugasemdir sem búið var að bæta við — og texti sem stóð
  // óskráður í „+ Bæta við athugasemd" reitnum — hurfu án aðvörunar af því
  // ekkert af þessu er skrifað í grunninn fyrr en ýtt er á Vista. Hér er
  // tekin mynd við opnun og borin saman áður en lokað er.
  let _snap = null;
  let _vegnaL = 0;        // hve marga stafi fremst í athugasemdir „Vegna"-reiturinn á (0 á læstri sölu)
  function snapOf() {
    if (!_sale) return '';
    try {
      return JSON.stringify({
        linur: _sale.linur || [],
        aths: _sale.athugasemdir || '',
        afsl: _afslKr,
        mati: _sale.greitt_med || ''
      });
    } catch (_) { return ''; }
  }
  // 30.12.2026 (Agnar: „að geta breytt reikningnum og síðan þá bakfæra gamla og gera nýja innan sama gluggans"): lokuð sala er
  // breytanleg BEINT í glugganum. Ekkert er skrifað fyrr en ýtt er á „Bakfæra R-… og gera nýjan" og það staðfest: þá verða til drög
  // með breytingunum, þau eru kláruð og gamla salan bakfærð í röð 580. _innan = þessi gluggi er í þeim ham.
  // Greiddur REIKNINGUR (krafa sem kúnninn hefur greitt) er áfram læstur: endurgreiðsla þar er ákvörðun Agnars.
  let _innan = false;
  let _upphafKunni = null;  // customer_id við opnun (gluggaleitin „Leita" breytir _sale beint)
  let _upphafSamtals = 0;   // samtala gömlu sölunnar eins og hún er í grunninum
  let _klaraNum = '';       // lokuð leiðrétting þar sem gamli reikningurinn er ENN óbakfærður: númer hans („Klára bakfærslu")
  let _innanAth = '';       // hvers vegna lokuð sala er samt læst (þegar bakfærð, eða náðist ekki að athuga það)
  function maBreytaInnan(sale) {
    if (!sale || sale.is_credit || !sale.num || sale.status !== 'final' || !isLocked(sale)) return false;
    if (!(Math.round(+sale.samtals || 0) > 0)) return false;   // 0 kr sala: ekkert að bakfæra, og kreditið yrði fullt línuverð
    if (sale.greitt_med === 'reikningur') return !sale.paid_at;
    return (sale.greitt_med === 'kort' || sale.greitt_med === 'reidufe') && !!sale.paid_at && !erIPayday(sale);
  }
  const laest = () => isLocked(_sale) && !_innan;
  function erOvistad() {
    if (!_sale || !_dlg || !_snap) return false;
    if (_snap !== snapOf()) return true;
    if (_innan && String(_sale.customer_id || '') !== String(_upphafKunni || '')) return true;   // annar staður sama félags („Leita")
    const q = s => _dlg.querySelector(s);
    const ni = q('#_se-note-new');
    if (ni && (ni.value || '').trim()) return true;      // óskráð athugasemd í reitnum
    if (!_innan && _netfSnert != null && _netfSnert.trim() !== String(_sale.krafa_netfang || '')) return true;   // netfang reikningsins
    const nf = q('#_se-nafn');
    if (nf && (nf.value || '').trim() !== String((_origCustomer && _origCustomer.nafn) || '').trim()) return true;
    const kt = q('#_se-kt');
    if (kt) {
      const d = v => String(v || '').replace(/[^0-9]/g, '');
      if (d(kt.value) !== d(_origCustomer && _origCustomer.kt)) return true;
    }
    return false;
  }
  function lokaOruggt() {
    if (bakfaeraOgGeraNyjan._vistar) return;   // vistun í loftinu: glugginn lokast sjálfur þegar hún er búin
    if (erOvistad() && !confirm('Loka sölu-ritlinum án þess að vista? Breytingarnar (línur, afsláttur, athugasemdir) glatast.')) return;
    close();
  }

  function isDraft(sale) {
    if (!sale) return false;
    if (sale.is_credit) return false;
    if (sale.status === 'final') return false;
    if (sale.paid_at) return false;
    return sale.status === 'drog' || !sale.status; // allow rows where status NULL = drög too
  }
  // A reikningur that is FINAL but has NOT been sent yet (no Payday/krafa/dk push,
  // not paid, not a credit note) is safe to edit IN PLACE — nothing has left the
  // building. Lets Agnar fix a forgotten discount without a credit note.
  // 17.11.2026 (álagspróf lotu 6): „færa reikning á aðra kt" með innsláttarvillu (691299-0089) vistaðist athugasemdalaust
  // á ósenda kröfu — krafan hefði strandað í Payday eða farið á ranga kt. Vista er ALDREI blokkað (regla sala-reikningar);
  // í staðinn rauð athugasemd við reitinn um leið og slegið er inn, og skýr viðvörun eftir vistun.
  function ktVartalaOk(raw) {
    const d = String(raw || '').replace(/\D/g, '');
    if (d.length !== 10) return false;
    const w = [3, 2, 7, 6, 5, 4, 3, 2]; let sum = 0;
    for (let i = 0; i < 8; i++) sum += +d[i] * w[i];
    let c = 11 - (sum % 11); if (c === 11) c = 0;
    return c !== 10 && c === +d[8];
  }
  function ktAthuga(inp) {
    const v = inp && _dlg && _dlg.querySelector('#_se-kt-villa');
    if (!v) return;
    const d = String(inp.value || '').replace(/\D/g, '');
    const villa = d.length === 10 && !ktVartalaOk(d) ? 'Ógild kennitala — vartalan stemmir ekki. Krafan strandar í Payday.'
      : d.length > 10 ? 'Of margir tölustafir í kennitölu.' : '';
    v.textContent = villa; v.style.display = villa ? 'block' : 'none';
  }
  function isUnsentFinal(sale) {
    if (!sale) return false;
    return sale.status === 'final' && !sale.is_credit && !sale.paid_at
      && !sale.invoiced_at && !sale.krafa_sent_at && !sale.dk_invoice_id;
  }
  function isLocked(sale) { return !isDraft(sale) && !isUnsentFinal(sale); }
  // 17.11.2026 (Verkefnalisti 60d00882): EIN heimild um „salan er komin í Payday/DK" — reikningur sem má aldrei breyta
  // sjálfkrafa. 121 (Sótt ✓) les hana héðan í stað þess að endurreikna merkin (audit-ein-heimild-krofur).
  function erIPayday(sale) { return !!sale && !!(sale.invoiced_at || sale.krafa_sent_at || sale.dk_invoice_id); }

  // ÚTGÁFUVÖRN (8d0cbdfa, 16.12.2026): ritillinn og afhendingin (121) skrifa yfir línur, upphæðir og athugasemd sölunnar.
  // Hafi önnur vél breytt einhverju af því síðan salan var opnuð má ekki skrifa yfir það. Aðrir dálkar (samstilling,
  // skjöl, merkingar) mega breytast án þess að vistun stöðvist.
  function fastRod(v) {
    if (Array.isArray(v)) return '[' + v.map(fastRod).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + fastRod(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function utgafa(s) {
    const tala = v => Math.round((+v || 0) * 100);
    return {
      'línur': fastRod((s && s.linur) || []),
      'upphæð': tala(s && s.samtals) + '/' + tala(s && s.afslattur),
      'athugasemd': String((s && s.athugasemdir) || ''),
      'staða': String((s && s.status) || ''),
      'greiðsla': String((s && s.greitt_med) || '') + '/' + !!(s && s.paid_at),
      'viðskiptavinur': [(s && s.customer_nafn) || '', (s && s.customer_id) || '', String((s && s.customer_kt) || '').replace(/\D/g, '')].join('|'),
      'krafa': String(erIPayday(s))
    };
  }
  function breyttirReitir(a, b) { return Object.keys(a).filter(k => a[k] !== b[k]); }

  // ── LEIÐRÉTTING Á LOKUÐUM REIKNINGI (16.11.2026) ──────────────────────────
  // Agnar: „Allt gersamlega læst og ónothæft í real live vinnslu" · „þarf að vera með Claude í hverju einasta atriði".
  // Lokaðan (sendan) reikning var aðeins hægt að leiðrétta með kreditfærslu OG heilli nýrri úttekt („önnur úttekt ársins"):
  // kennitölubreyting á tveimur reikningum tók heilan dag. Nú býr „✏️ Leiðrétta" til ný DRÖG með sömu línum, sömu verðum og
  // sama kúnna. Hann breytir því sem þarf (kennitölu, nafni, línum), klárar söluna og kreditfærir þann gamla með takkanum
  // sem fylgir drögunum. EKKERT er sent, kreditfært eða klárað sjálfkrafa — hvert skref er hans smellur.
  const LEIDR = /Leiðrétting á ([A-Z]{1,2}-?\d{3,})/;
  function maLeidretta(sale) {
    return !!sale && !sale.is_credit && !!sale.num && sale.greitt_med === 'reikningur' && isLocked(sale);
  }
  // 17.12.2026 (580): BREYTINGAHAMUR = verið er að breyta reikningi sem er þegar til: ósendur klár reikningur (breytt á honum sjálfum)
  // eða leiðrétting á sendum (drög/klárað, með „Leiðrétting á R-…" í athugasemd). Rauður rammi + borði svo enginn velkist í vafa.
  function erLeidrettingNote(sale) { return !!sale && !!LEIDR.exec(String(sale.krafa_note || '')); }
  function breytingaHamur(sale) {
    if (!sale || sale.is_credit) return false;
    return isUnsentFinal(sale) || ((isDraft(sale) || isUnsentFinal(sale)) && erLeidrettingNote(sale));
  }
  function leidrettingarRod(sale) {
    return {
      customer_nafn: sale.customer_nafn || '',
      customer_kt: sale.customer_kt || null,
      customer_id: sale.customer_id || null,
      customer_base_id: sale.customer_base_id || null,
      krafa_netfang: sale.krafa_netfang || null,
      starfsmadur: sale.starfsmadur || 'Kassi',
      linur: linurTilVistunar(JSON.parse(JSON.stringify(Array.isArray(sale.linur) ? sale.linur : []))),
      upphaed_an_vsk: sale.upphaed_an_vsk,
      vsk_upphaed: sale.vsk_upphaed,
      afslattur: sale.afslattur || 0,
      samtals: sale.samtals,
      greitt_med: 'reikningur',
      status: 'drog',                 // ALDREI final: hann klárar sjálfur
      source: sale.source || null,
      athugasemdir: sale.athugasemdir || '',
      krafa_note: 'Leiðrétting á ' + sale.num + ' — sami reikningur endurgerður, ekki ný úttekt'
    };
  }
  // 24.12.2026: leiðrétting á sama reikningi sem er þegar til (ekki ógild) er opnuð í stað þess að önnur verði til — sama regla og
  // 580 „Breyta". null = engin til · undefined = leitin brást og notandinn hætti við (ekkert verður til).
  async function leidrettingSemErTil(SB, num) {
    for (;;) {
      let r;
      try { r = await SB.from('solur').select('id,num,status,is_credit,krafa_note').like('krafa_note', 'Leiðrétting á ' + num + '%'); } catch (e) { r = { error: e }; }
      if (r && !r.error) return (r.data || []).filter((x) => !x.is_credit && x.status !== 'void' && (LEIDR.exec(String(x.krafa_note || '')) || [])[1] === num).pop() || null;
      const m = '⚠ Gat ekki athugað hvort leiðrétting á ' + num + ' er þegar til. Ekkert var búið til. Reyna aftur?';
      if (!((window.Confirm && typeof Confirm.show === 'function') ? await Confirm.show(m, { okText: 'Reyna aftur', cancelText: 'Hætta við' }) : window.confirm(m))) return undefined;
    }
  }
  let _leidrIGangi = false;
  async function leidretta(ur369) {
    const SB = getSB();
    if (!SB || !_sale || (ur369 !== true && !maLeidretta(_sale)) || _leidrIGangi) return;
    const fra = _sale;
    _leidrIGangi = true;
    let til; try { til = await leidrettingSemErTil(SB, fra.num); } finally { _leidrIGangi = false; }
    if (til === undefined) return;
    if (til) {
      close();
      try { if (window.Toast && Toast.show) Toast.show('Leiðrétting á ' + fra.num + ' er þegar til — ' + (til.num || '') + ' opnuð'); } catch (_) {}
      await openById(til.id);
      return { id: til.id, num: til.num };
    }
    const msg = 'Breyta ' + fra.num + '?\n\nÞað verða til ný DRÖG með sömu línum, verðum og kúnna í BREYTINGAHAMI (rauður rammi). Þú breytir því sem þarf ' +
      '(línum, magni, afslætti, texta, kennitölu) og ýtir á „Staðfesta breytingu".\n\n' + fra.num + ' stendur óbreyttur þar til þú staðfestir. ' +
      'Við staðfestingu er hann afturkallaður í Payday (ef hann er sendur og ógreiddur), kreditfærður, og nýr reikningur bíður ÓSENDUR í Kröfuyfirliti.';
    let ok;
    if (window.Confirm && typeof Confirm.show === 'function') ok = await Confirm.show(msg, { okText: 'Búa til drög', cancelText: 'Hætta við' });
    else ok = window.confirm(msg);
    if (!ok) return;
    _leidrIGangi = true;
    let ins;
    try { ins = await SB.from('solur').insert(leidrettingarRod(fra)).select('id,num').single(); }
    catch (e) { ins = { error: e }; }
    _leidrIGangi = false;
    if (!ins || ins.error || !ins.data) {
      alert('Drögin urðu ekki til: ' + ((ins && ins.error && ins.error.message) || 'óþekkt villa') + '\n\n' + fra.num + ' er óbreyttur.');
      return;
    }
    close();
    try { if (window.Toast && Toast.show) Toast.show('✓ Drög ' + (ins.data.num || '') + ' — leiðrétting á ' + fra.num); } catch (_) {}
    await openById(ins.data.id);
    return ins.data;
  }
  // 369 „Breyta úttektarreikningi" (2aa4ef23): sama „✏️ Leiðrétta" með staðfestingu notandans, líka þegar gamli reikningurinn
  // er þegar kreditfærður (þá er hann ekki lengur læstur). Skilar nýju drögunum { id, num } eða null. Ekkert sent.
  async function leidrettaById(id) {
    await openById(id);
    if (!_sale || String(_sale.id) !== String(id) || _sale.is_credit || !_sale.num || _sale.greitt_med !== 'reikningur') return null;
    return leidretta(true);
  }

  // ── Open ──────────────────────────────────────────────────────────────────
  async function openById(id) {
    const SB = getSB();
    if (!SB) { alert('Engin gagnabankatenging'); return; }
    const { data, error } = await SB.from('solur').select('*').eq('id', id).single();
    if (error || !data) { alert('Salan fannst ekki: ' + (error?.message || '—')); return; }
    return openWith(data, await bakfaerdNum(SB, data));
  }
  async function openByNum(num) {
    const SB = getSB();
    if (!SB) { alert('Engin gagnabankatenging'); return; }
    const norm = String(num || '').trim();
    if (!norm) return;
    const { data, error } = await SB.from('solur').select('*').eq('num', norm).maybeSingle();
    if (error || !data) { alert('Salan fannst ekki: ' + norm); return; }
    return openWith(data, await bakfaerdNum(SB, data));
  }
  async function openFromJob(jobNum) {
    // Strip -Vn suffix to find parent sale num
    const parent = String(jobNum || '').replace(/-V\d+$/, '');
    return openByNum(parent);
  }

  // Er lokaða salan þegar bakfærð (að hluta eða öllu)? '' = nei · texti = já eða óvíst, og þá helst glugginn læstur.
  async function bakfaerdNum(SB, sale) {
    _klaraNum = '';
    if (!maBreytaInnan(sale)) return '';
    try {
      const lm = LEIDR.exec(String(sale.krafa_note || ''));
      if (lm) {
        const f = await window.BreytaReikningi.forskoda(sale.id);
        const kr = (f.skref || []).find(x => x.id === 'kredit');
        // Röðin kemst ekki áfram (t.d. ógild eða hlutakreditfærð móðir): segja hvers vegna og halda „Kreditfæra" í stað takka sem svarar alltaf nei.
        if ((!kr || !kr.gert) && (f.blockers || []).length) return lm[1] + ' er ekki bakfærður að fullu og röðin getur ekki klárað það: ' + f.blockers.join(' ');
        if (!kr || !kr.gert) { _klaraNum = lm[1]; return lm[1] + ' er ENN óbakfærður þótt þessi hafi komið í staðinn. Ýttu á „Klára bakfærslu á ' + lm[1] + '".'; }
      }
      const [a, b] = await Promise.all([
        SB.from('solur').select('num,status').eq('credit_of', sale.id).eq('is_credit', true),
        SB.from('solur').select('num,status').eq('kredit_a', sale.num).eq('is_credit', true)
      ]);
      if (a.error || b.error) throw (a.error || b.error);
      const k = (a.data || []).concat(b.data || []).find(x => x && x.status !== 'void');
      return k ? 'Þegar bakfærð með ' + (k.num || 'kreditreikningi') + '.' : '';
    } catch (_) { return 'Ekki náðist að athuga hvort hún er þegar bakfærð. Lokaðu og opnaðu aftur til að breyta.'; }
  }
  // Heildarafsláttur sem er hrein prósenta fer á línurnar þegar lokuð sala er opnuð til breytinga, svo hann sjáist á hverri línu og
  // á nýja reikningnum og verði ekki lagður tvisvar á. Aðeins ef samtalan verður NÁKVÆMLEGA sú sama; annars stendur krónutalan.
  function afslatturAlinur(linur, pct, samtals) {
    if (!(pct > 0) || !(pct < 100) || !(linur || []).length || linur.some(l => (+l.discount_pct || 0) > 0)) return null;
    const ny = linur.map(l => Object.assign({}, l, { discount_pct: pct }));
    const t = ny.reduce((a, l) => a + (+l.qty || 0) * (+l.unit_price_ex_vat || 0) * (1 - pct / 100) * (1 + (+l.vsk_pct || 24) / 100), 0);
    return Math.round(t) === Math.round(+samtals || 0) ? ny : null;
  }

  function openWith(sale, bakfaerd) {
    _utgafa = utgafa(sale);
    _innanAth = bakfaerd || ''; _netfSnert = null; _netf = null;
    _innan = maBreytaInnan(sale) && !_innanAth;
    _upphafSamtals = Math.round(+sale.samtals || 0); _upphafKunni = sale.customer_id || null;
    _sale = JSON.parse(JSON.stringify(sale)); // deep clone
    _sale.linur = Array.isArray(_sale.linur) ? _sale.linur : [];
    // 2026-08-21: POS bakes per-line discounts into the net unit price + a
    // " · −N% afsl." desc suffix and drops discount_pct (pos.js bakedLines:171-177).
    // The editor reads discount_pct, so a reopened draft/edit showed Afsl.% = 0 with
    // the net price as if it were full → the discount was invisible AND re-entering
    // it double-applied. Un-bake on load: lift the % back into discount_pct and
    // reconstruct the full unit price. Lines with no suffix (or already carrying a
    // discount_pct) are left untouched.
    _sale.linur = _sale.linur.map(function (l) {
      const pricing = window.PickupCheckout?.pricing;
      if (pricing) return pricing.opnaVerðlínu(l);
      var mm = /\s*·\s*[−-]\s*([\d.,]+)\s*%\s*afsl\.?\s*$/i.exec(String(l.desc || ''));
      if (mm && !(+l.discount_pct)) {
        var d = parseFloat(mm[1].replace(',', '.')) || 0;
        if (d > 0 && d < 100) {
          var net = +l.unit_price_ex_vat || 0;
          return Object.assign({}, l, {
            desc: String(l.desc).slice(0, mm.index),
            discount_pct: d,
            unit_price_ex_vat: Math.round(net / (1 - d / 100) * 100) / 100  // 2 aukastafir → recompute lendir aftur á sömu (nettó) samtölu; heiltölu-námundun drfeatði ~1-2 kr (live-test 2026-08-21)
          });
        }
      }
      return l;
    });
    _linurVidOpnun = _sale.linur.map(l => ({ desc: l.desc, qty: l.qty, unit_price_ex_vat: l.unit_price_ex_vat, vsk_pct: l.vsk_pct }));
    // 2026-07-08 (afsláttar-úttekt): carry the sale-level kr discount into the
    // editor. Before, recomputeTotals ignored `afslattur` and the save omitted
    // it — opening a discounted sale and pressing Vista rewrote samtals at
    // FULL price while the stale afslattur stayed on the row (print ≠ bókhald).
    // Initialize with the discount that ACTUALLY reduces this sale — the gap
    // between the line total and the stored samtals. That covers both gross
    // and legacy ex-VAT afslattur semantics, and lands on 0 for rows that are
    // already inconsistent (so saving them heals them instead of perpetuating
    // the mismatch).
    _afslKr = 0; _afslPct = 0; _afslGrunnur = 0; _linurFjoldiBreytt = false;
    if ((+_sale.afslattur || 0) > 0) {
      let t0 = 0;
      _sale.linur.forEach(l => {
        const q = +l.qty || 0, u = +l.unit_price_ex_vat || 0;
        const d = Math.max(0, Math.min(100, +l.discount_pct || 0));
        const v = (l.vsk_pct == null ? 24 : +l.vsk_pct) || 0;
        t0 += q * u * (1 - d / 100) * (1 + v / 100);
      });
      const gap = Math.round(t0 - (+_sale.samtals || 0));
      _afslKr = Math.max(0, Math.min(Math.round(t0), gap));
      _afslGrunnur = Math.round(t0); _afslPct = pctUr(_afslKr, _afslGrunnur);
    }
    if (_innan && _afslKr > 0) {
      const aL = afslatturAlinur(_sale.linur, _afslPct, _sale.samtals);
      if (aL) { _sale.linur = aL; _sale.afslattur = 0; _afslKr = 0; _afslPct = 0; _afslGrunnur = 0; }
    }
    _origCustomer = {
      nafn: _sale.customer_nafn || '',
      kt: ''  // we'll fill from customer lookup if needed
    };
    _snap = snapOf();   // 2026-09-09: viðmið fyrir „óvistað?"-spurninguna
    buildDialog();
  }

  // Mjór skjár: sjö dálkar klipptust. Lýsingin fær eigin röð og magn, verð, afsláttur og vsk standa merkt undir henni.
  const MJOTT = '@media (max-width:640px){' +
    '#_se-dlg #_se-body div[style*="2fr 1fr 1fr"]{grid-template-columns:1fr!important}' +
    '#_se-dlg #_se-lines thead{display:none}#_se-dlg #_se-lines table,#_se-dlg #_se-lines tbody{display:block}' +
    '#_se-dlg #_se-lines tr[data-i]{display:grid;grid-template-columns:1fr 1.35fr 1fr 1fr 40px;gap:8px 6px;padding:10px 0 12px;border-bottom:1px solid rgba(20,24,34,.14)}' +
    '#_se-dlg #_se-lines tr[data-i]>td{display:block;width:auto!important;padding:0!important;min-width:0}' +
    '#_se-dlg #_se-lines tr[data-i]>td:nth-child(1){grid-column:1/5}#_se-dlg #_se-lines tr[data-i]>td:nth-child(7){grid-column:5;grid-row:1;align-self:center}' +
    '#_se-dlg #_se-lines tr[data-i]>td:nth-child(6){grid-column:1/-1;font-size:14px!important}' +
    '#_se-dlg #_se-lines tr[data-i] input{height:44px;box-sizing:border-box}#_se-dlg #_se-lines tr[data-i]>td:nth-child(7) button{min-width:40px;min-height:44px}' +
    [['2', 'Magn'], ['3', 'Ein. verð'], ['4', 'Afsl %'], ['5', 'VSK %']].map(x => '#_se-dlg #_se-lines tr[data-i]>td:nth-child(' + x[0] + ')::before{content:"' + x[1] + '";display:block;font-size:11px;font-weight:700;color:#4a5363;margin-bottom:3px}').join('') +
    '#_se-dlg #_se-lines tr[data-i] ._se-heild{right:0!important;bottom:-17px!important;line-height:15px!important}}';

  // ── DOM ───────────────────────────────────────────────────────────────────
  function buildDialog() {
    document.getElementById('_se-dlg')?.remove();
    _dlg = document.createElement('div');
    _dlg.id = '_se-dlg';
    _dlg.style.cssText = 'position:fixed;inset:0;z-index:100040;background:rgba(15,23,42,0.6);display:flex;align-items:center;justify-content:center;padding:14px;font-family:inherit';
    _dlg.innerHTML = `
      <div style="background:#fff;border:1px solid #000;border-radius:14px;box-shadow:0 40px 80px -24px rgba(0,0,0,.75),0 2px 6px rgba(0,0,0,.3);width:min(1080px,calc(100vw - 28px));max-height:calc(100vh - 28px);display:flex;flex-direction:column;overflow:hidden">
        <div class="_se-haus" style="position:relative;padding:16px 22px 14px 24px;background:linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%);border-bottom:1px solid #000;color:#fff;display:flex;justify-content:space-between;align-items:center;gap:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.1)">
          <span class="_se-hnod" style="left:7px;top:7px"></span><span class="_se-hnod" style="right:7px;top:7px"></span><span class="_se-hnod" style="left:7px;bottom:7px"></span><span class="_se-hnod" style="right:7px;bottom:7px"></span>
          <div style="min-width:0">
            <div style="font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#c9d0db">Sala · ${esc(_sale.num || 'nýtt')}${_sale.paid_at ? ' · greitt ' + esc(formatDate(_sale.paid_at)) : ''}</div>
            <h2 style="margin:2px 0 0;font-family:'Playfair Display',Georgia,serif;font-size:26px;font-weight:800;letter-spacing:-.01em;line-height:1.05;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.6);display:flex;align-items:center;gap:12px;flex-wrap:wrap">
              <span style="color:#fff">${_innan ? 'Breyta reikningi' : 'Breyta sölu'}</span>
              ${stateBadge()}
            </h2>
            <div style="font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:12px;color:#e3e8ef;margin-top:5px">Stofnað <span style="color:#fff">${esc(formatDate(_sale.created_at))}</span></div>
          </div>
          <button id="_se-x" type="button" aria-label="Loka" style="flex:none;width:40px;height:40px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font-size:18px;cursor:pointer;line-height:1">✕</button>
        </div>
        <div id="_se-body" style="flex:1;overflow-y:auto;padding:14px 16px;background:#e2e6ec;background-image:repeating-linear-gradient(108deg,rgba(255,255,255,.34) 0 1px,transparent 1px 4px),linear-gradient(180deg,#e8ebf0 0%,#dce1e8 100%)"></div>
        <div id="_se-foot" style="padding:12px 16px;border-top:1px solid #000;background:linear-gradient(145deg,#08080a 0%,#26262c 26%,#3a3a41 50%,#19191d 74%,#070709 100%);display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap"></div>
      </div>`;
    _dlg.insertAdjacentHTML('afterbegin', '<style>#_se-dlg ._se-hnod{position:absolute;width:7px;height:7px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f4f6f8 0%,#aab1bb 40%,#3b3f46 100%);box-shadow:0 1px 1px rgba(0,0,0,.7)}#_se-dlg button:hover{filter:brightness(.97)}#_se-dlg ._se-merki{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#2b313c;margin:0 0 8px}' + MJOTT + '</style>');
    document.body.appendChild(_dlg);
    // 17.12.2026: 333 vaktar opna glugga á 700 ms fresti og sér ekki að eitt _se-dlg kom í stað annars (leiðrétting lokar og opnar aftur á < 700 ms):
    // nýi glugginn fékk þá hvorki ramma milli króms né stærð. Sama kall og 410 gerir.
    try { if (window.AppPageZoom && AppPageZoom.endurmeta) AppPageZoom.endurmeta(); } catch (_) {}
    _dlg.querySelector('#_se-x').addEventListener('click', lokaOruggt);
    document.addEventListener('keydown', escHandler);
    renderBody();
    renderFooter();
    renderVerkBadge();
  }

  function escHandler(e) { if (e.key === 'Escape') { e.preventDefault(); lokaOruggt(); } }
  function close() {
    document.removeEventListener('keydown', escHandler);
    _dlg?.remove();
    _dlg = null;
    _sale = null;
    _snap = null;
    _innan = false;
    try { if (window.AppPageZoom && AppPageZoom.endurmeta) AppPageZoom.endurmeta(); } catch (_) {}
  }

  function stateBadge() {
    const plata = (lit, texti) => '<span style="display:inline-flex;align-items:center;gap:6px;height:22px;padding:0 8px;border-radius:3px;border:1px solid rgba(20,24,34,.12);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.12);font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#1f2530;text-shadow:none;vertical-align:middle"><i style="width:6px;height:6px;border-radius:50%;display:inline-block;background:' + lit + '"></i>' + texti + '</span>';
    if (_sale.is_credit) return plata('#c0392b', 'Kreditfærsla');
    if (_innan || breytingaHamur(_sale)) return plata('#b91c1c', 'Breyting');
    if (isDraft(_sale))  return plata('#c98a14', 'Drög');
    return plata('#1f9d57', 'Lokað');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    return String(d.getDate()).padStart(2,'0') + '/' + String(d.getMonth()+1).padStart(2,'0') + '/' + d.getFullYear() +
           ' ' + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
  }

  // 2026-08-24 (Agnar): staðfesting í reikningnum að tækin séu komin á Verkstæði.
  // verkbeiðnir num = <sölunúmer>-V<n>, verklidur = tækin (búin til við sölu/vistun).
  // Aðeins upplýsandi grænn borði; snertir ekki söluna né verkin.
  // 28.12.2026: tækin sem eru á Verkstæði fyrir þessa sölu (heiti + verknúmer), svo „Fjarlægja línu" geti sagt að
  // tækið sjálft verði eftir þar. Línan fór áður hljóðalaust af reikningnum en verkið stóð eftir (mælt R-001686-V1).
  let _verkTaeki = [];
  async function renderVerkBadge() {
    _verkTaeki = [];
    const host = _dlg && _dlg.querySelector('#_se-verk');
    if (!host || !_sale || !_sale.num) return;
    try {
      const SB = getSB(); if (!SB) return;
      const jr = await SB.from('verkbeidnir').select('id,num').or('num.eq.' + _sale.num + ',num.like.' + _sale.num + '-V%').order('num');
      const jobs = (jr && jr.data) || [];
      if (!jobs.length) return;
      const ids = jobs.map(j => j.id);
      const ur = await SB.from('verklidur').select('job_id,size,status,eytt_at,service').in('job_id', ids);
      // 05.11.2026 (R-001262): eydd tæki (status 'eytt') töldust með — „2 tæki“ þegar eitt var á verkstæðinu.
      const units = ((ur && ur.data) || []).filter(u => u && u.status !== 'eytt' && !u.eytt_at);
      if (!_dlg || !_dlg.querySelector('#_se-verk')) return; // closed mid-fetch
      if (!units.length) return; // öll tækin eydd → enginn „0 tæki komin“ borði
      const byJob = {};
      units.forEach(u => { (byJob[u.job_id] = byJob[u.job_id] || []).push(u); });
      _verkTaeki = units.map(u => ({ service: String(u.service || ''), num: (jobs.find(j => j.id === u.job_id) || {}).num || '' }));
      const parts = jobs.filter(j => (byJob[j.id] || []).length).map(j => {
        const us = byJob[j.id] || [];
        const size = (us.find(u => u.size) || {}).size || '';
        const vm = /-V(\d+)$/.exec(j.num || '');
        return 'V' + (vm ? vm[1] : '?') + ': ' + us.length + (size ? '×' + esc(size) : ' stk');
      });
      host.innerHTML =
        '<div style="background:#fff;border:1px solid rgba(20,24,34,.14);border-left:4px solid #1f9d57;border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.08);padding:10px 14px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">'
        + '<div style="font-size:13px;color:#11141c"><b>' + units.length + ' tæki komin á Verkstæði</b>'
        +   '<span style="color:#4a5363;font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:12px"> · ' + parts.join(' · ') + '</span></div>'
        + '<button id="_se-open-verk" type="button" style="height:34px;padding:0 12px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap">Opna á Verkstæði →</button>'
        + '</div>';
      const ob = host.querySelector('#_se-open-verk');
      if (ob) ob.addEventListener('click', function () {
        close();
        try { if (window.App && App.switchView) { App.switchView('workshop'); return; } } catch (_) {}
        try { location.hash = '#workshop'; } catch (_) {}
      });
    } catch (e) { /* informational badge only */ }
  }

  // ── Customer block ────────────────────────────────────────────────────────
  function renderBody() {
    const body = _dlg.querySelector('#_se-body');
    const locked = laest();
    const lockedAttr = locked ? 'disabled' : '';
    const inputStyle = 'width:100%;height:40px;padding:0 12px;border:1px solid rgba(20,24,34,.16);border-radius:8px;font:inherit;font-size:13.5px;box-shadow:inset 0 1px 2px rgba(20,24,34,.08);background:' + (locked ? '#eef0f3' : '#f6f7f9') + ';color:#11141c;box-sizing:border-box;outline:none';

    const lockNote = _innan
      ? '<div style="margin-bottom:10px;padding:10px 13px;background:#fff;border:1px solid rgba(20,24,34,.14);border-left:4px solid #b91c1c;border-radius:10px;font-size:13px;color:#2b313c">Breyttu línum, magni, afslætti, greiðslumáta eða viðskiptavini hér. <b>Bakfæra ' + esc(_sale.num) + ' og gera nýjan</b> neðst klárar bæði í einu, eftir eina staðfestingu.</div>'
      : locked
      ? '<div style="margin-bottom:10px;padding:10px 13px;background:#fff;border:1px solid rgba(20,24,34,.14);border-left:4px solid #c98a14;border-radius:10px;font-size:12.5px;color:#2b313c">Þessi sala er lokuð (' + (_sale.is_credit ? 'kreditfærsla' : 'kláruð') + '). ' + (_innanAth ? esc(_innanAth) + ' ' : '') + (maLeidretta(_sale) ? 'Ýttu á <b>✎ Breyta reikningnum</b>: þá verða til ný drög með sömu línum sem þú breytir. Þegar þú staðfestir breytinguna er þessi reikningur kreditfærður sjálfkrafa.' : _klaraNum ? '' : 'Notaðu kreditfærslu til að breyta.') + '</div>'
      : (isUnsentFinal(_sale)
        ? '<div style="margin-bottom:10px;padding:10px 13px;background:#fff;border:1px solid rgba(20,24,34,.14);border-left:4px solid #1f9d57;border-radius:10px;font-size:12.5px;color:#2b313c">Þessi reikningur er <b>tilbúinn en óSENDUR</b> — óhætt að breyta beint (t.d. bæta við afslætti). Engin kreditfærsla þörf fyrr en hann hefur verið sendur.</div>'
        : '');

    // Drög sem eru leiðrétting á lokuðum reikningi: segja hvaða reikningi, og bjóða kreditfærslu hans héðan.
    // (kláruð leiðrétting með óbakfærðan gamla reikning fær takkann „Klára bakfærslu" í fætinum, sjá _klaraNum)
    const _lm = isDraft(_sale) ? LEIDR.exec(String(_sale.krafa_note || '')) : null;
    const leidrNote = _lm
      ? '<div id="_se-leidr-note" style="margin-bottom:10px;padding:10px 13px;background:#fff;border:1px solid rgba(20,24,34,.14);border-left:4px solid #2c6e9e;border-radius:10px;font-size:12.5px;color:#2b313c;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px">' +
          '<span style="flex:1 1 260px">Þú ert að <b>breyta ' + esc(_lm[1]) + '</b>: línum, magni, afslætti, texta, kennitölu — hverju sem er. Ýttu svo á <b>✔ Staðfesta breytingu</b>: ' + esc(_lm[1]) + ' er þá afturkallaður í Payday (ef sendur og ógreiddur), kreditfærður, og þessi bíður ÓSENDUR í Kröfuyfirliti (ný skýrsla ef hún stemmir ekki). <span id="_se-leidr-stada">' + esc(_lm[1]) + ' er enn í gildi þar til þú staðfestir.</span></span>' +
          '</div>'   // 580: hnappurinn „Kreditfæra R-…“ er farinn — „✔ Staðfesta breytingu“ kreditfærir gamla reikninginn í réttri röð (⋯ › Bakfæra er enn til)
      : '';

    _vegnaL = locked ? 0 : vegnaLengd(_sale.athugasemdir);
    body.innerHTML = `
      ${lockNote}${leidrNote}

      <div style="background:#fff;border:1px solid rgba(20,24,34,.14);border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 6px 16px -10px rgba(0,0,0,.25);padding:12px 14px 14px;margin-bottom:10px">
        <div class="_se-merki">Viðskiptavinur</div>
        <div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px;margin-bottom:10px">
          <div>
            <label style="display:block;font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#4a5363;margin-bottom:4px">Nafn</label>
            <input id="_se-nafn" type="text" value="${esc(_sale.customer_nafn || '')}" ${lockedAttr} style="${inputStyle}">
          </div>
          <div>
            <label style="display:block;font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#4a5363;margin-bottom:4px">Kennitala</label>
            <input id="_se-kt" type="text" placeholder="000000-0000" value="" ${lockedAttr} style="${inputStyle};font-family:monospace" oninput="window.SaleEditor && SaleEditor._ktAthuga && SaleEditor._ktAthuga(this)">
            <div id="_se-kt-villa" style="display:none;margin-top:3px;font-size:11px;font-weight:700;color:#b91c1c"></div>
          </div>
          <div>
            <label style="display:block;font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#4a5363;margin-bottom:4px;display:flex;justify-content:space-between;align-items:center">
              <span>Tengja við</span>
              ${!locked ? '<button id="_se-cust-search" type="button" style="height:24px;padding:0 12px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:11px;font-weight:600;cursor:pointer;white-space:nowrap">Leita</button>' : ''}
            </label>
            <input id="_se-cust-info" type="text" readonly value="${_sale.customer_id ? 'ID ' + _sale.customer_id : '— ekki tengt —'}" style="${inputStyle};background:#f1f5f9;color:#64748b">
          </div>
        </div>
        ${!locked && !_sale.is_credit && window.KrafaNetfang ? '<div id="_se-netfang" style="max-width:520px' + (_sale.greitt_med === 'reikningur' ? '' : ';display:none') + '">' + KrafaNetfang.html('_se-netfang-inp', { input: inputStyle }) + '</div>' : ''}
        ${!locked ? `<div style="max-width:520px;margin-top:10px">
          <label for="_se-vegna" style="display:block;font-size:12.5px;font-weight:700;color:#2b313c;margin-bottom:4px">Vegna</label>
          <textarea id="_se-vegna" rows="1" placeholder="t.d. verkbeiðni 123" style="${inputStyle};height:44px;min-height:44px;padding:11px 12px;resize:vertical;line-height:1.4">${esc(String(_sale.athugasemdir || '').slice(0, _vegnaL).trim())}</textarea>
          <div style="font-size:12.5px;color:#4a5363;margin-top:3px">Prentast á reikninginn og fer með kröfunni.</div>
        </div>` : ''}
      </div>

      <div style="background:#fff;border:1px solid rgba(20,24,34,.14);border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 6px 16px -10px rgba(0,0,0,.25);padding:12px 14px 14px;margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px 0;margin-bottom:10px">
          <div class="_se-merki" style="margin:0 10px 0 0">Línur</div>
          ${_innan ? '<label style="display:flex;align-items:center;gap:8px;margin-left:auto;margin-right:10px;font-size:13px;font-weight:600;color:#2b313c">Greiðslumáti <select id="_se-mati" ' + (_sale.greitt_med === 'reikningur' ? 'disabled title="Send krafa er endurgerð á reikning"' : '') + ' style="height:44px;padding:0 10px;border:1px solid rgba(20,24,34,.3);border-radius:8px;background:#fff;color:#11141c;font:inherit;font-size:13.5px">' +
            [['kort', 'Kort'], ['reidufe', 'Reiðufé'], ['reikningur', 'Á reikning']].map(m => '<option value="' + m[0] + '"' + (_sale.greitt_med === m[0] ? ' selected' : '') + '>' + m[1] + '</option>').join('') + '</select></label>' : ''}
          ${!locked ? '<button id="_se-add-line" type="button" style="height:34px;padding:0 12px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap">+ Bæta við línu</button>' : ''}
        </div>
        <div id="_se-lines"></div>
        <div id="_se-totals" style="margin-top:14px;padding-top:10px;border-top:1px solid #e2e8f0"></div>
      </div>

      <div id="_se-verk"></div>

      <div style="background:#fff;border:1px solid rgba(20,24,34,.14);border-radius:12px;box-shadow:0 1px 2px rgba(0,0,0,.08),0 6px 16px -10px rgba(0,0,0,.25);padding:12px 14px 14px;margin-bottom:10px">
        <div class="_se-merki">Athugasemdir</div>
        <div id="_se-notes-log" style="max-height:140px;overflow:auto;background:#f6f7f9;border:1px solid rgba(20,24,34,.14);border-radius:8px;padding:2px 10px;margin-bottom:8px;display:none"></div>
        ${!locked ? `
        <div style="display:flex;gap:6px">
          <input id="_se-note-new" type="text" placeholder="+ Bæta við athugasemd…" style="flex:1;height:40px;padding:0 12px;border:1px solid rgba(20,24,34,.16);border-radius:8px;font:inherit;font-size:13px;background:#f6f7f9;box-shadow:inset 0 1px 2px rgba(20,24,34,.08)">
          <button id="_se-note-add" type="button" style="height:40px;padding:0 12px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap">Bæta við</button>
        </div>` : ''}
      </div>
    `;

    renderLines();
    renderNotesLog();
    wireBody();
    loadKtIfMissing();
    leidrBordi();
    uppfaeraHam();
  }

  // 580: rauður rammi + borði í breytingahami (sjá breytingaHamur). Kortið er ANNAÐ barn _dlg (á eftir <style>).
  function uppfaeraHam() {
    const kort = _dlg && _dlg.querySelector(':scope > div');
    if (!kort || !_sale) return;
    const ham = _innan || breytingaHamur(_sale);
    kort.style.border = ham ? '4px solid #b91c1c' : '1px solid #000';
    kort.style.boxShadow = ham ? '0 0 0 3px rgba(185,28,28,.4),0 40px 80px -24px rgba(0,0,0,.75)' : '0 40px 80px -24px rgba(0,0,0,.75),0 2px 6px rgba(0,0,0,.3)';
    let b = _dlg.querySelector('#_se-ham');
    if (!ham) { if (b) b.remove(); return; }
    const lm = LEIDR.exec(String(_sale.krafa_note || ''));
    const texti = _innan ? '✎ Breytingahamur · ' + _sale.num + ' stendur óbreyttur þar til þú staðfestir'
      : lm
      ? (isDraft(_sale) ? '✎ Breytingahamur · ný útgáfa af ' + lm[1] + ' · ' + lm[1] + ' gildir þar til þú staðfestir'
                        : '✎ Breytingahamur · ný útgáfa kláruð · eftir að afturkalla og kreditfæra ' + lm[1] + ' — ýttu á Staðfesta')
      : '✎ Breytingahamur · ' + (_sale.num || 'reikningurinn') + ' er ósendur — breytingar vistast beint á honum';
    if (!b) { b = document.createElement('div'); b.id = '_se-ham'; const haus = kort.querySelector('._se-haus'); if (haus) haus.insertAdjacentElement('afterend', b); else kort.insertAdjacentElement('afterbegin', b); }
    b.style.cssText = 'flex:none;background:#b91c1c;color:#fff;padding:7px 16px;font:700 12px/1.3 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase';
    b.textContent = texti;
  }

  // Borðinn á leiðréttingardrögum: takkinn opnar kreditfærslu gamla reikningsins (sama flæði og „Kreditfæra" á lokaðri sölu).
  // Sé hann þegar kreditfærður hverfur takkinn og textinn segir það.
  function leidrBordi() {
    const b = _dlg && _dlg.querySelector('#_se-leidr-kredit');
    if (!b) return;
    const num = b.getAttribute('data-num');
    b.addEventListener('click', () => {
      if (erOvistad() && !confirm('Vistaðu drögin fyrst — óvistaðar breytingar glatast þegar kreditfærslan opnast.\n\nHalda samt áfram?')) return;
      close();
      if (window.kreditFaera) window.kreditFaera(num);
      else if (window.openKreditLookup) window.openKreditLookup();
    });
    const SB = getSB();
    if (!SB) return;
    const sala = _sale;
    Promise.resolve(SB.from('solur').select('num').eq('kredit_a', num).limit(1)).then(r => {
      if (!_dlg || _sale !== sala || !r || r.error || !r.data || !r.data.length) return;
      const st = _dlg.querySelector('#_se-leidr-stada'), k = _dlg.querySelector('#_se-leidr-kredit');
      if (st) st.textContent = num + ' hefur þegar verið kreditfærður (' + (r.data[0].num || '') + ').';
      if (k) k.remove();
    }).catch(() => {});
  }

  // Try to look up the kennitala for this sale's customer. Multiple sources,
  // in order of reliability:
  //   1. `customer_kt` column on the solur row (only present if SQL migration
  //      added the column — graceful fallback if not).
  //   2. `customer_id` lookup against vidskiptavinir / fyrirtaeki.
  //   3. `customer_nafn` lookup as a last resort — handles drafts where kt
  //      was typed but no customer was auto-linked.
  async function loadKtIfMissing() {
    const inp = _dlg && _dlg.querySelector('#_se-kt');
    if (!inp) return;

    // 1) Direct column on solur (may not exist yet)
    if (_sale.customer_kt && !inp.value) {
      const raw = String(_sale.customer_kt).replace(/[^0-9]/g, '');
      inp.value = raw.length === 10 ? raw.slice(0,6) + '-' + raw.slice(6) : raw;
      _origCustomer.kt = raw;
      return;
    }

    const SB = getSB();
    if (!SB) return;

    // 2) Resolve via customer_id — but disambiguate. fyrirtaeki and
    // vidskiptavinir have independent bigserials, so low ids overlap.
    // Pull both rows and pick the one whose nafn matches sale.customer_nafn.
    if (_sale.customer_id) {
      try {
        const [vRes, fRes] = await Promise.all([
          SB.from('vidskiptavinir').select('nafn,kennitala').eq('id', _sale.customer_id).maybeSingle(),
          SB.from('fyrirtaeki').select('nafn,kennitala').eq('id', _sale.customer_id).maybeSingle(),
        ]);
        const v = vRes.data, f = fRes.data;
        const norm = s => String(s || '').trim().toLowerCase();
        const saleNafn = norm(_sale.customer_nafn);
        let kt = '';
        if (saleNafn) {
          if (f && norm(f.nafn) === saleNafn) kt = f.kennitala || '';
          else if (v && norm(v.nafn) === saleNafn) kt = v.kennitala || '';
        }
        // Last-resort: prefer fyrirtaeki (sales-to-fyrirtaeki dominate; the
        // vidskiptavinir branch is mostly walk-ins).
        if (!kt) kt = (f && f.kennitala) || (v && v.kennitala) || '';
        if (kt) {
          if (!inp.value) {
            const raw = String(kt).replace(/[^0-9]/g, '');
            inp.value = raw.length === 10 ? raw.slice(0,6) + '-' + raw.slice(6) : raw;
          }
          _origCustomer.kt = kt;
          return;
        }
      } catch (_) {}
    }

    // 3) Last-resort: lookup by exact name (SAFÍR byggingar ehf. case)
    if (_sale.customer_nafn) {
      try {
        const nafn = _sale.customer_nafn;
        let r = await SB.from('fyrirtaeki').select('id,kennitala').eq('nafn', nafn).maybeSingle();
        let hit = r.data;
        let hitSrc = hit ? 'fyrirtaeki' : null;
        if (!hit) {
          r = await SB.from('vidskiptavinir').select('id,kennitala').eq('nafn', nafn).maybeSingle();
          hit = r.data;
          hitSrc = hit ? 'vidskiptavinir' : null;
        }
        if (hit && hit.kennitala) {
          if (!inp.value) {
            const raw = String(hit.kennitala).replace(/[^0-9]/g, '');
            inp.value = raw.length === 10 ? raw.slice(0,6) + '-' + raw.slice(6) : raw;
          }
          _origCustomer.kt = hit.kennitala;
          // 2026-05-19: ONLY auto-link customer_id if the hit is from
          // fyrirtaeki. solur.customer_id_fkey points to fyrirtaeki(id)
          // so setting it to a vidskiptavinir.id (e.g. Stefán's walk-in
          // row id=27) breaks the FK on the next save. For vidskiptavinir
          // matches we keep customer_id=null and rely on customer_kt /
          // customer_nafn for linkage.
          if (!_sale.customer_id && hitSrc === 'fyrirtaeki') {
            _sale.customer_id = hit.id; _upphafKunni = hit.id;   // sjálfvirk tenging er ekki breyting notandans
          }
        }
      } catch (_) {}
    }
  }

  // ── Lines table ───────────────────────────────────────────────────────────
  function renderLines() {
    const el = _dlg.querySelector('#_se-lines');
    const locked = laest();
    const rows = _sale.linur.map((l, i) => {
      const qty = +l.qty || 0;
      const unit = +l.unit_price_ex_vat || 0;
      const vat = +l.vsk_pct || 24;
      const disc = +l.discount_pct || 0;
      const effUnit = unit * (1 - disc / 100);
      const lineEx = qty * effUnit;
      const lineInc = lineEx * (1 + vat / 100) * heildarhlutfall();
      const lockedAttr = locked ? 'disabled' : '';
      return `
        <tr data-i="${i}">
          <td style="padding:6px 8px;font-size:12px"><input data-f="desc" type="text" value="${esc(l.desc || '')}" ${lockedAttr} style="width:100%;padding:5px 7px;border:1px solid #e2e8f0;border-radius:5px;font:inherit;font-size:12px;background:${locked?'#f8fafc':'#fff'}"></td>
          <td style="padding:6px 8px;font-size:12px;text-align:right;width:64px"><input data-f="qty" type="number" min="0" step="1" value="${qty}" ${lockedAttr} style="width:100%;padding:5px;border:1px solid #e2e8f0;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:${locked?'#f8fafc':'#fff'}"></td>
          <td style="padding:6px 8px;font-size:12px;text-align:right;width:90px"><input data-f="unit_price_ex_vat" type="number" min="0" step="0.01" value="${unit}" ${lockedAttr} style="width:100%;padding:5px;border:1px solid #e2e8f0;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:${locked?'#f8fafc':'#fff'}"></td>
          <td style="position:relative;padding:6px 8px;font-size:12px;text-align:right;width:64px"><input data-f="discount_pct" type="number" min="0" max="100" step="1" value="${disc}" ${lockedAttr} title="Afsláttur % á þessa línu" style="width:100%;padding:5px;border:1px solid #e2e8f0;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:${locked?'#f8fafc':'#fff'}"><div class="_se-heild" style="position:absolute;right:8px;bottom:-6px;font-size:11px;line-height:12px;color:#7c2d12;white-space:nowrap;pointer-events:none"></div></td>
          <td style="padding:6px 8px;font-size:12px;text-align:right;width:54px"><input data-f="vsk_pct" type="number" min="0" max="50" step="1" value="${vat}" ${lockedAttr} style="width:100%;padding:5px;border:1px solid #e2e8f0;border-radius:5px;font:inherit;font-size:12px;text-align:right;background:${locked?'#f8fafc':'#fff'}"></td>
          <td style="padding:6px 8px;font-size:12px;text-align:right;width:100px;font-weight:700;color:#0f172a;white-space:nowrap;font-variant-numeric:tabular-nums">${fmtKr(lineInc)}</td>
          <td style="padding:6px 4px;width:32px;text-align:center">${locked ? '' : '<button data-action="rm" type="button" style="background:none;border:none;color:#dc2626;cursor:pointer;font-size:14px;padding:2px 6px" title="Fjarlægja">✕</button>'}</td>
        </tr>`;
    }).join('');

    el.innerHTML = `
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr style="font-family:&quot;JetBrains Mono&quot;,ui-monospace,monospace;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#4a5363;border-bottom:1px solid rgba(20,24,34,.14)">
            <th style="padding:6px 8px;text-align:left">Lýsing</th>
            <th style="padding:6px 8px;text-align:right">Magn</th>
            <th style="padding:6px 8px;text-align:right">Ein. verð</th>
            <th style="padding:6px 8px;text-align:right">Afsl %</th>
            <th style="padding:6px 8px;text-align:right">VSK %</th>
            <th style="padding:6px 8px;text-align:right">Samtals m/VSK</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="7" style="padding:18px;text-align:center;color:#94a3b8;font-style:italic;font-size:12.5px">Engar línur — bættu við vörum með hnappinum hér að ofan</td></tr>'}</tbody>
      </table>`;

    renderTotals();
    wireLineInputs();
  }

  function recomputeTotals() {
    let ex = 0, vsk = 0;
    _sale.linur.forEach(l => {
      const qty = +l.qty || 0;
      const unit = +l.unit_price_ex_vat || 0;
      const disc = +l.discount_pct || 0;
      const vat = +l.vsk_pct || 24;
      const effUnit = unit * (1 - disc / 100);
      const lineEx = qty * effUnit;
      ex += lineEx;
      vsk += lineEx * (vat / 100);
    });
    // 2026-07-08: apply the sale-level kr discount (gross — off the final
    // price m. vsk, the POS convention) proportionally on ex and vsk, so the
    // saved totals keep matching what SalaInvoice prints (case C). VSK takes
    // the rounding remainder so ex + vsk === total exactly.
    const t0 = ex + vsk;
    const a = Math.max(0, Math.min(Math.round(t0), Math.round(+_afslKr || 0)));
    const total = Math.round(t0) - a;
    const exR = Math.round(ex * (t0 > 0 ? total / t0 : 1));
    return { ex: exR, vsk: total - exR, total, afsl: a, gross: Math.round(t0) };
  }
  // Hlutfallið sem stendur eftir af línunni þegar heildarafslátturinn er farinn af (1 = enginn heildarafsláttur).
  function heildarhlutfall() { const t = recomputeTotals(); return t.gross > 0 ? t.total / t.gross : 1; }
  // 30.12.2026 (Agnar: „og sýna þá afslættina þarna"): heildarafslátturinn stóð aðeins neðst og línurnar sögðu 0 %. Nú segir hver lína
  // hvað hún ber af honum og línuupphæðin er sú sem er greidd, svo línurnar leggjast saman í samtöluna.
  function synaAfslaetti() {
    if (!_dlg || !_sale) return;
    const t = recomputeTotals(), h = heildarhlutfall(), p = t.afsl > 0 ? pctTxt(pctUr(t.afsl, t.gross)) : '';
    _dlg.querySelectorAll('#_se-lines tbody tr[data-i]').forEach(tr => {
      const l = _sale.linur[+tr.dataset.i]; if (!l) return;
      const m = tr.querySelector('._se-heild');
      if (m) { m.textContent = p ? '−' + p + ' % heild' : ''; m.title = p ? 'Heildarafslátturinn neðst nær líka til þessarar línu' : ''; }
      const c = tr.querySelector('td:nth-child(6)'); if (c) c.textContent = fmtKr(recomputeRow(+tr.dataset.i) * h);
    });
    synaMismun();
  }
  // Fóturinn í innan-ham: gamla upphæðin, sú nýja og mismunurinn, uppfært við hverja breytingu.
  function synaMismun() {
    const el = _dlg && _dlg.querySelector('#_se-munur'); if (!el || !_sale) return;
    const ny = recomputeTotals().total, m = ny - _upphafSamtals, breytt = erOvistad();
    el.innerHTML = !breytt ? 'Engu breytt enn. <b>' + esc(_sale.num) + '</b> er ' + fmtKr(_upphafSamtals)
      : esc(_sale.num) + ' ' + fmtKr(_upphafSamtals) + ' → <b>nýr ' + fmtKr(ny) + '</b> · ' + (m === 0 ? 'sama upphæð' : m > 0 ? 'hækkar um ' + fmtKr(m) : 'lækkar um ' + fmtKr(-m));
  }
  function renderTotals() {
    const t = recomputeTotals();
    const el = _dlg.querySelector('#_se-totals');
    const locked = laest();
    const haldaKr = Math.round(t.gross * _afslPct / 100);
    const halda = !locked && _afslPct > 0 && t.gross !== _afslGrunnur && haldaKr !== t.afsl;
    // Sami afsláttur á allar línur í einu. Hann KEMUR Í STAÐ þess sem fyrir er (línu- og heildarafsláttar), leggst ekki ofan á.
    const allarHtml = locked ? '' : `<label style="display:flex;align-items:center;gap:8px;margin-right:auto">Allar línur:
          <input id="_se-allar" type="number" min="0" max="100" step="1" placeholder="%" style="width:64px;height:44px;padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;font-size:13px;text-align:right;background:#fff"> %
          <button type="button" id="_se-allar-set" title="Setur þennan afslátt á hverja línu í stað þess sem fyrir er" style="height:44px;padding:0 14px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:13px;font-weight:600;cursor:pointer">Setja afslátt</button></label>`;
    el.innerHTML = `
      <div style="display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:#2b313c">
        ${allarHtml}<span>${_innan ? 'Heildarafsláttur að auki (kr m. vsk):' : 'Afsláttur (kr m. vsk):'}</span>
        <input id="_se-afsl" type="number" min="0" step="1" value="${t.afsl > 0 ? t.afsl : ''}" placeholder="0" ${locked ? 'disabled' : ''}
          style="width:96px;padding:4px 7px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;font-size:13px;text-align:right;background:#fff">
        <span id="_se-afsl-pct" style="min-width:64px;font-weight:700;color:#11141c">${t.afsl > 0 ? '= ' + pctTxt(pctUr(t.afsl, t.gross)) + ' %' : ''}</span>
      </div>
      ${halda ? `<div id="_se-afsl-vidvorun" style="display:flex;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap;margin-top:8px;padding:8px 10px;border:1px solid #b45309;border-radius:8px;background:#fffbeb;font-size:13px;color:#7c2d12">
        <span>Línurnar breyttust. Afslátturinn var ${pctTxt(_afslPct)} % en er nú ${pctTxt(pctUr(t.afsl, t.gross))} %.</span>
        <button type="button" id="_se-afsl-halda" style="min-height:44px;padding:8px 14px;border:1px solid #000;border-radius:8px;background:linear-gradient(180deg,#3a3a41,#19191d);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer">Halda ${pctTxt(_afslPct)} % (${fmtKr(haldaKr)})</button>
      </div>` : ''}
      <div style="display:flex;justify-content:flex-end;gap:24px;font-size:13px;color:#475569;margin-top:6px">
        <span>Án VSK: <strong id="_se-t-ex">${fmtKr(t.ex)}</strong></span>
        <span>VSK: <strong id="_se-t-vsk">${fmtKr(t.vsk)}</strong></span>
      </div>
      <div style="display:flex;justify-content:flex-end;align-items:baseline;font-family:Playfair Display,Georgia,serif;font-size:22px;font-weight:800;color:#11141c;margin-top:6px">Samtals:&nbsp;<span id="_se-t-total">${fmtKr(t.total)}</span></div>`;
    // Update the summary spans in place on input — a full re-render here
    // would rebuild the input mid-typing and drop focus.
    const inp = el.querySelector('#_se-afsl');
    if (inp && !locked) inp.addEventListener('input', () => {
      _afslKr = Math.max(0, Math.round(+inp.value || 0));
      const t2 = recomputeTotals();
      // Handslegin krónutala er nýr ásetningur: prósentan fylgir henni og viðvörunin hverfur.
      _afslGrunnur = t2.gross; _afslPct = pctUr(t2.afsl, t2.gross);
      const pe = el.querySelector('#_se-afsl-pct'); if (pe) pe.textContent = t2.afsl > 0 ? '= ' + pctTxt(_afslPct) + ' %' : '';
      const ve = el.querySelector('#_se-afsl-vidvorun'); if (ve) ve.remove();
      el.querySelector('#_se-t-ex').textContent = fmtKr(t2.ex);
      el.querySelector('#_se-t-vsk').textContent = fmtKr(t2.vsk);
      el.querySelector('#_se-t-total').textContent = fmtKr(t2.total);
      synaAfslaetti();
    });
    const as = el.querySelector('#_se-allar-set'), ai = el.querySelector('#_se-allar');
    const setjaAllar = () => {
      if (String(ai.value).trim() === '') { ai.focus(); return; }
      const p = Math.max(0, Math.min(100, +ai.value || 0));
      _sale.linur.forEach(l => { l.discount_pct = p; });
      _afslKr = 0; _afslPct = 0; _afslGrunnur = 0;
      renderLines();
    };
    if (as) { as.addEventListener('click', setjaAllar); ai.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); setjaAllar(); } }); }
    synaAfslaetti();
    const hb = el.querySelector('#_se-afsl-halda');
    if (hb) hb.addEventListener('click', () => { _afslKr = haldaKr; _afslGrunnur = t.gross; renderTotals(); });
  }

  // 28.12.2026: magn á grammalínu (t.d. „CO₂ 100 gr. × 22 (samtals)") er skrifað í verkliðinn við móttöku. Breytt magn
  // í ritlinum skilaði sér ekki þangað, svo Verkstæðið sá áfram gamla magnið (mælt á R-001685: reikningur 25, miði 22).
  // Parað eftir vöruheiti og röð verka; stemmi fjöldi lína og verkliða ekki er EKKERT snert.
  // Vistunin bakar línuafslátt í heitið („ · −15% afsl.") og verðið þegar salan ber líka söluafslátt; hér er hann tekinn af.
  const anAfslattar = l => {
    const m = /\s*·\s*[−-]\s*([\d.,]+)\s*%\s*afsl\.?\s*$/i.exec(String((l && l.desc) || '')), d = m ? parseFloat(m[1].replace(',', '.')) || 0 : 0;
    return { desc: m ? String(l.desc).slice(0, m.index) : String((l && l.desc) || ''), verd: (+(l && l.unit_price_ex_vat) || 0) / (d > 0 && d < 100 ? 1 - d / 100 : 1) };
  };
  async function samstillaGrammMagn(verk, SB) {
    const ids = (verk || []).map(v => v.id).filter(Boolean), K = window.Kutar;
    if (!K && typeof window.logProblem === 'function') window.logProblem('samstilla_597_vantar', 'sala ' + ((_sale && _sale.num) || ''));
    if (!ids.length || !_sale || !K) return;
    // Netvörður 28.12.2026: hafi lína bæst við eða farið er pörunin ekki örugg og ekkert er samstillt.
    if (_linurFjoldiBreytt || _linurVidOpnun.length !== (_sale.linur || []).length) return;
    const r = await SB.from('verklidur').select('id,job_id,service,status,parts,eytt_at').in('job_id', ids);
    if (r.error) throw r.error;
    const kutar = K.rada(verk, r.data).map(x => x.u);
    // 29.12.2026: parað við línurnar EINS OG ÞÆR VORU VIÐ OPNUN. Áður var parað eftir breytinguna og þá var aðeins hægt að
    // þekkja EINN breyttan kút: væri þyngd beggja af tveimur skráð í einu samstilltist ekkert (R-001693).
    for (const u of kutar) {
      const i = K.finnaLinu(kutar, _linurVidOpnun, u.id);
      if (i < 0) continue;
      const g = K.gramm(u), lina = _sale.linur[i], q = parseInt(lina && lina.qty, 10) || 0;
      if (q < 1 || q === g.n || anAfslattar(lina).desc !== anAfslattar(_linurVidOpnun[i]).desc) continue;
      const uu = await SB.from('verklidur').update({ service: g.heiti + ' × ' + q + ' (samtals)' }).eq('id', u.id);
      if (uu.error) throw uu.error;
      // Verð verksins (það sem Afgreiðsla sýnir) fylgir magninu: mismunurinn er lagður við, svo byrjunargjald sem
      // var brotið inn í verkið við móttöku helst.
      const v = (verk || []).find(x => x.id === u.job_id);
      const vsk = lina.vsk_pct == null ? 24 : +lina.vsk_pct;
      const munur = Math.round((q - g.n) * anAfslattar(lina).verd * (1 + vsk / 100));
      if (v && munur) {
        const uv = await SB.from('verkbeidnir').update({ verd: (+v.verd || 0) + munur }).eq('id', v.id);
        if (uv.error) throw uv.error;
        v.verd = (+v.verd || 0) + munur;
      }
    }
  }

  // ── Wire events ───────────────────────────────────────────────────────────
  function wireLineInputs() {
    if (laest()) return;
    _dlg.querySelectorAll('#_se-lines tbody tr').forEach(tr => {
      const i = +tr.dataset.i;
      tr.querySelectorAll('input[data-f]').forEach(inp => {
        inp.addEventListener('input', () => {
          const f = inp.dataset.f;
          const v = inp.type === 'number' ? (+inp.value || 0) : inp.value;
          _sale.linur[i][f] = v;
          // Leiga: „2 tæki × 3 dagar“ í heitinu á aðeins við magnið sem það var skrifað fyrir (30.12.2026).
          const lg = f === 'qty' && / · (\d+) tæki × (\d+) dag(?:ur|ar)(?= · −|$)/.exec(_sale.linur[i].desc || '');
          if (lg && lg[1] * lg[2] !== v) {
            _sale.linur[i].desc = _sale.linur[i].desc.replace(lg[0], '');
            const h = tr.querySelector('input[data-f="desc"]'); if (h) h.value = _sale.linur[i].desc;
          }
          renderTotals();   // uppfærir líka línuupphæðirnar (synaAfslaetti)
        });
      });
      const rm = tr.querySelector('button[data-action="rm"]');
      if (rm) rm.addEventListener('click', async () => {
        let msg = 'Fjarlægja "' + (_sale.linur[i].desc || 'línuna') + '"?';
        const heitiL = String(_sale.linur[i].desc || '');
        const aVerkst = heitiL ? _verkTaeki.filter(t => t.service === heitiL || t.service.indexOf(heitiL + ' × ') === 0) : [];
        if (aVerkst.length) msg += '\n\nLínan fer af reikningnum, en tækið er áfram á Verkstæði (' +
          aVerkst.map(t => String(t.num).replace(/^.*-(V\d+)$/, '$1')).filter((v, k, a) => a.indexOf(v) === k).join(', ') +
          '). Eyddu því þar ef það á ekki að vera.';
        const ok = (window.Confirm && Confirm.show) ? await Confirm.show(msg) : window.confirm(msg);
        if (!ok) return;
        _sale.linur.splice(i, 1); _linurFjoldiBreytt = true;
        renderLines();
      });
    });
  }
  function recomputeRow(i) {
    const l = _sale.linur[i];
    const qty = +l.qty || 0;
    const unit = +l.unit_price_ex_vat || 0;
    const disc = +l.discount_pct || 0;
    const vat = +l.vsk_pct || 24;
    const effUnit = unit * (1 - disc / 100);
    return qty * effUnit * (1 + vat / 100);
  }

  // Netfang reikningsins (600). Lifir endurteikningu ritilsins; aðeins það sem er slegið inn vistast (krafa_netfang).
  let _netf = null, _netfSnert = null, _netfTimi = 0;
  function tengjaNetfang() {
    const rot = _dlg.querySelector('#_se-netfang'), fyrra = _netf; _netf = null;
    if (!rot) return;
    _netf = KrafaNetfang.tengja(rot, { snert: _netfSnert, upphaf: _sale.krafa_netfang || '', fyrra });
    rot.querySelector('._kn-inp').addEventListener('input', e => { _netfSnert = e.target.value; });
    if (!fyrra) saekjaNetfang();
    _dlg.querySelector('#_se-kt').addEventListener('input', saekjaNetfang);
  }
  function saekjaNetfang() {
    clearTimeout(_netfTimi);
    _netfTimi = setTimeout(saekjaNetfangNu, 250);
  }
  function saekjaNetfangNu() {
    _netfTimi = 0;
    if (_netf && _dlg && _sale) _netf.saekja({ id: _sale.customer_id, base: _sale.customer_base_id, kt: _dlg.querySelector('#_se-kt').value });
  }
  // Á undan vistun: kennitölu sem var breytt rétt í þessu er flett upp fyrst.
  function netfangKlart() {
    if (!_netf || _sale.greitt_med !== 'reikningur') return null;
    if (_netfTimi) { clearTimeout(_netfTimi); saekjaNetfangNu(); }
    return _netf.tilbuid();
  }
  // Það sem vistast; undefined = reiturinn á ekki við eða var ekki snertur, dálkurinn stendur.
  const netfangTilVistunar = () => _netf && (_netf.breytt() || _netf.annar()) && _sale.greitt_med === 'reikningur' ? _netf.nytt() : undefined;

  function wireBody() {
    const mati = _dlg.querySelector('#_se-mati');
    if (mati) mati.addEventListener('change', () => {
      _sale.greitt_med = mati.value; synaMismun();
      const n = _dlg.querySelector('#_se-netfang'); if (n) n.style.display = mati.value === 'reikningur' ? '' : 'none';
    });
    tengjaNetfang();
    _dlg.querySelectorAll('#_se-nafn,#_se-kt').forEach(i => i.addEventListener('input', synaMismun));
    const addBtn = _dlg.querySelector('#_se-add-line');
    if (addBtn) addBtn.addEventListener('click', addLine);

    const vegna = _dlg.querySelector('#_se-vegna');
    if (vegna) vegna.addEventListener('input', () => { const u = vegnaI(_sale.athugasemdir, _vegnaL, vegna.value); _sale.athugasemdir = u.aths; _vegnaL = u.lengd; renderNotesLog(); synaMismun(); });
    const noteBtn = _dlg.querySelector('#_se-note-add');
    if (noteBtn) noteBtn.addEventListener('click', addNote);
    const noteInp = _dlg.querySelector('#_se-note-new');
    if (noteInp) noteInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); addNote(); }
    });

    const searchBtn = _dlg.querySelector('#_se-cust-search');
    if (searchBtn) searchBtn.addEventListener('click', openCustomerLookup);
  }

  async function addLine() {
    if (window.VorurPicker && typeof window.VorurPicker.open === 'function') {
      window.VorurPicker.open(p => {
        if (!p) return;
        _linurFjoldiBreytt = true;
        _sale.linur.push({
          desc: p.nafn || 'Ný vara',
          qty: 1,
          unit_price_ex_vat: +p.verd_an_vsk || 0,
          vsk_pct: +p.vsk_prosenta || 24,
          discount_pct: 0,
          // 2026-08-19 (Agnar #12): flokkur er geymt „Þjónusta" (stór Þ); gamla
          // === 'þjónusta' (lítið þ) merkti CO₂-þjónustu ranglega sem 'product' og
          // sleppti krefst_verkbeidni, svo ritillinn bjó ekki til verkbeiðni fyrir
          // nýtt tæki. Nú case-insensitive + krefst_verkbeidni sett.
          // 03.11.2026 (Agnar: „bara þjónustuliðir … hleðsla, yfirferð, CO₂ áfylling sem eiga að fá verk inn á
          // Verkstæði"): flokkurinn sagði of mikið — Ársskoðun brunakerfis, Skoðunargjald, Skýrslugerð og
          // CO₂ byrjunargjald eru líka „Þjónusta" og hefðu orðið verk með TMP-raðnúmeri. Merki VÖRUNNAR ræður
          // (vorur.krefst_verkbeidni — sama og pos.js), byrjunargjald aldrei (pos.js 15.10).
          type: /þjónusta/i.test(p.flokkur || '') ? 'service' : 'product',
          product_id: p.id,
          krefst_verkbeidni: p.krefst_verkbeidni === true && !/byrjunargjald/i.test(p.nafn || ''),
          // 16.11.2026: bætt við Í ÞESSARI OPNUN — fær sína verkbeiðni við vistun (verkLinurTilStofnunar).
          // Vinnumerki: fer aldrei í grunninn (linurTilVistunar).
          _ny: true
        });
        renderLines();
      });
      return;
    }
    // Fallback: plain blank line
    _linurFjoldiBreytt = true;
    _sale.linur.push({ desc: '', qty: 1, unit_price_ex_vat: 0, vsk_pct: 24, discount_pct: 0, type: 'product' });
    renderLines();
  }

  // 30.12.2026 (Agnar: „þurfti að setja eftirá Vegna einhvers"): „Vegna"-textinn er línurnar FREMST í athugasemdir, á undan fyrstu innri
  // færslu. Athugasemd úr „+ Bæta við" fær tímastimpil og payday-push klippir allt frá honum (hreinsaNotu), svo hún kemst aldrei á kröfuna.
  // Reiturinn á fremstu `_vegnaL` stafina og skiptir aðeins um þá: aldrei er giskað á skiptinguna á meðan slegið er inn.
  /* vegna:byrjun */
  const INNRI_FAERSLA = /^[ \t]*(?:Kt:|Greiðsla:|Viðbót:|Afsláttur[^:\n]{0,24}:|Ekki afhent:|Drög[ \t]*[—–-][ \t]*bíður|[⚠❗\uFE0F \t]*ÓGREITT[ \t]*[—–:-])|\[(?:Sótt|20\d\d-\d\d-\d\d)/im;
  function vegnaLengd(a) {
    const s = String(a == null ? '' : a), i = s.search(INNRI_FAERSLA);
    return (i < 0 ? s : s.slice(0, i)).trimEnd().length;
  }
  function vegnaI(a, lengd, texti) {
    const hali = String(a == null ? '' : a).slice(lengd);   // óbreyttur, líka línubilið fremst: án þess færi „Kt: …" á kröfuna
    let v = String(texti || '').replace(/^\s*vegna(?::\s*|\s+)/i, '').split('\n').map(x => x.trim()).filter(Boolean).join('\n');   // „vegna" prentast á undan
    if (v && hali && !/^\s/.test(hali)) v += '\n';
    return { aths: v + hali, lengd: v.length };
  }
  function innriLinur(a, lengd) { return String(a == null ? '' : a).slice(lengd).split('\n').filter(l => l.trim() !== ''); }
  function eydaInnri(a, lengd, idx) {
    const v = String(a == null ? '' : a).slice(0, lengd).trimEnd(), cur = innriLinur(a, lengd);
    cur.splice(idx, 1);
    return { aths: v + (cur.length ? '\n' + cur.join('\n') : ''), lengd: v.length };
  }
  /* vegna:endir */

  function addNote() {
    const inp = _dlg.querySelector('#_se-note-new');
    if (!inp) return;
    const txt = (inp.value || '').trim();
    if (!txt) { inp.focus(); return; }
    const now = new Date();
    const stamp = now.getFullYear() + '-' +
                  String(now.getMonth()+1).padStart(2,'0') + '-' +
                  String(now.getDate()).padStart(2,'0') + ' ' +
                  String(now.getHours()).padStart(2,'0') + ':' +
                  String(now.getMinutes()).padStart(2,'0');
    const entry = '[' + stamp + '] ' + txt;
    _sale.athugasemdir = _sale.athugasemdir ? (_sale.athugasemdir + '\n' + entry) : entry;
    inp.value = '';
    renderNotesLog();
  }

  // Each saved athugasemd is one newline-separated line in _sale.athugasemdir
  // (there's no separate comments table/array — see addNote above). Splitting
  // it back out lets us render + delete individual entries while keeping the
  // storage format unchanged.
  function noteLines() {
    return innriLinur(_sale.athugasemdir, _vegnaL);   // „Vegna"-textinn stendur í sínum reit
  }

  function renderNotesLog() {
    const log = _dlg && _dlg.querySelector('#_se-notes-log');
    if (!log) return;
    const locked = laest();
    const lines = noteLines();
    if (!lines.length) { log.style.display = 'none'; log.innerHTML = ''; return; }
    log.style.display = 'block';
    log.innerHTML = lines.map((line, i) => `
      <div class="_se-note-row" data-i="${i}" style="display:flex;align-items:flex-start;gap:8px;padding:6px 0;${i < lines.length - 1 ? 'border-bottom:1px solid #fde68a' : ''}">
        <div style="flex:1;font-size:12.5px;color:#334155;line-height:1.45;white-space:pre-wrap">${esc(line)}</div>
        ${!locked ? `<button type="button" data-action="rm-note" data-i="${i}" title="Eyða athugasemd" style="background:none;border:none;color:#dc2626;cursor:pointer;font-size:13px;font-weight:700;padding:2px 6px;flex-shrink:0;line-height:1">✕</button>` : ''}
      </div>`).join('');
    if (!locked) {
      log.querySelectorAll('button[data-action="rm-note"]').forEach(btn => {
        btn.addEventListener('click', () => removeNote(+btn.dataset.i));
      });
    }
  }

  async function removeNote(idx) {
    const lines = noteLines();
    const msg = 'Eyða athugasemd?\n\n' + (lines[idx] || '');
    const ok = (window.Confirm && Confirm.show) ? await Confirm.show(msg) : window.confirm(msg);
    if (!ok) return;
    const log = _dlg && _dlg.querySelector('#_se-notes-log');
    const row = log && log.querySelector('._se-note-row[data-i="' + idx + '"]');
    const commitRemoval = () => {
      const u = eydaInnri(_sale.athugasemdir, _vegnaL, idx);
      _sale.athugasemdir = u.aths; _vegnaL = u.lengd;
      renderNotesLog();
      if (window.Toast && Toast.show) Toast.show('✓ Athugasemd fjarlægð');
    };
    if (row) {
      row.style.transition = 'opacity .15s ease, transform .15s ease';
      row.style.opacity = '0';
      row.style.transform = 'translateX(8px)';
      setTimeout(commitRemoval, 150);
    } else {
      commitRemoval();
    }
  }

  // ── Customer lookup ───────────────────────────────────────────────────────
  // 2026-06-16: replaced the two stacked native prompt()s (search term + "type
  // the number 1-N" picker) with a themed search-and-click modal — the numbered
  // prompt was near-unusable on the phone (S26) and easy to mis-type.
  function openCustomerLookup() {
    const SB = getSB();
    if (!SB) return;
    const ov = document.createElement('div');
    ov.id = '_se-cl-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100060;display:flex;align-items:flex-start;justify-content:center;padding:40px 12px;backdrop-filter:blur(2px)';
    ov.innerHTML =
      '<div style="background:#fff;border-radius:16px;width:480px;max-width:96vw;max-height:84vh;display:flex;flex-direction:column;box-shadow:0 24px 70px rgba(0,0,0,.3);overflow:hidden">'+
        '<div style="padding:16px 18px;border-bottom:1px solid #eef2f7;display:flex;gap:8px;align-items:center">'+
          '<input id="_se-cl-q" type="text" placeholder="Leita: nafn eða kennitala…" '+
            'style="flex:1;min-width:0;padding:10px 12px;border:1px solid #cbd5e1;border-radius:9px;font:inherit;font-size:14px">'+
          '<button id="_se-cl-go" type="button" style="padding:10px 16px;background:#2563eb;color:#fff;border:none;border-radius:9px;cursor:pointer;font:inherit;font-size:13px;font-weight:700;flex-shrink:0">Leita</button>'+
          '<button id="_se-cl-x" type="button" style="padding:10px 12px;background:#f1f5f9;color:#475569;border:none;border-radius:9px;cursor:pointer;font:inherit;font-size:13px;flex-shrink:0">✕</button>'+
        '</div>'+
        '<div id="_se-cl-res" style="overflow-y:auto;padding:8px;flex:1"><div style="color:#94a3b8;font-size:13px;padding:18px;text-align:center">Sláðu inn leitarorð…</div></div>'+
      '</div>';
    document.body.appendChild(ov);
    const qEl = ov.querySelector('#_se-cl-q');
    const resEl = ov.querySelector('#_se-cl-res');
    function closeOv(){ ov.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e){ if (e.key === 'Escape') closeOv(); }
    document.addEventListener('keydown', onKey);
    ov.addEventListener('click', e => { if (e.target === ov) closeOv(); });
    ov.querySelector('#_se-cl-x').addEventListener('click', closeOv);
    setTimeout(() => { try { qEl.focus(); } catch(_){} }, 30);

    function runSearch(){
      const term = qEl.value.trim();
      if (!term) { resEl.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:18px;text-align:center">Sláðu inn leitarorð…</div>'; return; }
      resEl.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:18px;text-align:center">Leita…</div>';
      const digits = String(term).replace(/[^0-9]/g, '');
      // 30.09.2026 — MÆLT: 1.168/1.168 kennitölur í fyrirtaeki og 179/179 í
      // vidskiptavinir eru vistaðar MEÐ bandstriki. Leitin var `kennitala.ilike.<tölustafir>%`,
      // svo 7+ tölustafir (t.d. heil límd kennitala) fundu ALDREI neitt — og af því að
      // isKt sleppir nafnaleitinni kom enginn varaleikur heldur. Nú er bandstrikinu skotið
      // inn á eftir 6. staf; óstrikaða formið fylgir með til öryggis.
      // Og kennitölu-leit aðeins ef strengurinn lítur út eins og kennitala: „Skúlagata 110 101"
      // á 6 tölustafi en er heimilisfang, ekki kennitala.
      const isKt = digits.length >= 6 && /^[\d\s-]+$/.test(String(term).trim());
      const ktStrik = digits.length > 6 ? digits.slice(0, 6) + '-' + digits.slice(6) : digits;
      const ktOr = `kennitala.ilike.${ktStrik}%,kennitala.ilike.${digits}%`;
      Promise.all([
        isKt ? SB.from('fyrirtaeki').select('id,nafn,kennitala,simi,heimilisfang,afslattur_pct').or(ktOr).limit(8)
             : SB.from('fyrirtaeki').select('id,nafn,kennitala,simi,heimilisfang,afslattur_pct').ilike('nafn', '%'+term+'%').limit(8),
        isKt ? SB.from('vidskiptavinir').select('id,nafn,kennitala,simi,heimilisfang,afslattur_pct').or(ktOr).limit(8)
             : SB.from('vidskiptavinir').select('id,nafn,kennitala,simi,heimilisfang,afslattur_pct').ilike('nafn','%'+term+'%').limit(8)
      ]).then(([fy, vk]) => {
        // 2026-05-19: tag each row with its source table. solur.customer_id_fkey
        // points to fyrirtaeki only, so a vidskiptavinir.id (like Stefán's
        // walk-in row id=27) would violate the FK if assigned. We mark the
        // source on the picker row and use it to decide whether to set
        // customer_id at commit time.
        const fyRows = (fy.data || []).map(r => ({ ...r, _src: 'fyrirtaeki' }));
        const vkRows = (vk.data || []).map(r => ({ ...r, _src: 'vidskiptavinir' }));
        const all = [].concat(fyRows, vkRows);
        if (!all.length) { resEl.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:18px;text-align:center">Engin samsvörun.</div>'; return; }
        resEl.innerHTML = all.map((c, i) =>
          '<button type="button" class="_se-cl-pick" data-i="'+i+'" style="display:block;width:100%;text-align:left;padding:11px 12px;margin:4px 0;border:1px solid #e2e8f0;border-radius:10px;background:#fff;cursor:pointer;font:inherit">'+
            '<div style="font-weight:700;font-size:14px;color:#0f172a">'+esc(c.nafn||'')+(c._src==='vidskiptavinir'?' <span style="font-weight:600;font-size:11px;color:#7c3aed">· einstaklingur</span>':'')+'</div>'+
            '<div style="font-size:12px;color:#64748b;margin-top:2px">'+(c.kennitala?('kt '+esc(c.kennitala)):'')+(c.afslattur_pct?(' · '+c.afslattur_pct+'% afsl.'):'')+(c.heimilisfang?(' · '+esc(c.heimilisfang)):'')+'</div>'+
          '</button>'
        ).join('');
        resEl.querySelectorAll('._se-cl-pick').forEach(btn => {
          btn.addEventListener('click', async () => {
            const picked = all[parseInt(btn.getAttribute('data-i'),10)];
            if (!picked) return;
            _sale.customer_nafn = picked.nafn || '';
            // Only set customer_id when picked row is from fyrirtaeki — the FK
            // constraint on solur.customer_id only allows fyrirtaeki ids. For
            // vidskiptavinir picks (einstaklingar), leave the FK null but keep
            // the name + kt linked via the kt column.
            _sale.customer_id = (picked._src === 'fyrirtaeki') ? picked.id : null;
            _dlg.querySelector('#_se-nafn').value = picked.nafn || '';
            _dlg.querySelector('#_se-kt').value = picked.kennitala || '';
            const idLabel = (picked._src === 'fyrirtaeki') ? ('Fyrirtæki ID ' + picked.id) : ('Einstaklingur ID ' + picked.id);
            _dlg.querySelector('#_se-cust-info').value = idLabel + (picked.afslattur_pct ? ' · ' + picked.afslattur_pct + '% afsl.' : '');
            saekjaNetfang();
            closeOv();
            // Offer to apply discount automatically
            if (picked.afslattur_pct && _sale.linur.length) {
              if (await Confirm.show(picked.nafn + ' hefur ' + picked.afslattur_pct + '% afslátt. Beita á öllum línum?')) {
                _sale.linur.forEach(l => { l.discount_pct = picked.afslattur_pct; });
                renderLines();
              }
            }
          });
        });
      }).catch(() => {
        resEl.innerHTML = '<div style="color:#dc2626;font-size:13px;padding:18px;text-align:center">Villa við leit.</div>';
      });
    }
    ov.querySelector('#_se-cl-go').addEventListener('click', runSearch);
    qEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } });
  }

  // ── ✔ Staðfesta breytingu (580) ───────────────────────────────────────────
  // Forskoðun (ekkert skrifað) → ein staðfesting sem lýsir NÁKVÆMLEGA skrefunum → ritillinn klárar nýju söluna → 580 afturkallar gamla
  // í Payday, kreditfærir hann, athugar skýrsluna og les allt til baka. Bili eitthvað stöðvast röðin og segir hvað var gert og hvað ekki.
  async function stadfestaBreytingu() {
    const BR = window.BreytaReikningi;
    if (!BR || !_sale) { alert('Breyta-einingin (580) hlóðst ekki — endurhladdu síðuna.'); return; }
    if (stadfestaBreytingu._busy) return;
    stadfestaBreytingu._busy = true;
    try {
      const nyId = _sale.id;
      let fo;
      try { fo = await BR.forskoda(nyId, { nySamtals: recomputeTotals().total }); }
      catch (e) { alert('Gat ekki lesið stöðuna — ekkert var gert:\n\n' + ((e && e.message) || e)); return; }
      if (fo.blockers && fo.blockers.length) { alert('Ekki hægt að staðfesta breytinguna:\n\n• ' + fo.blockers.join('\n• ') + '\n\nEkkert var gert.'); return; }
      const ok = (window.Confirm && typeof Confirm.show === 'function')
        ? await Confirm.show(fo.texti, { okText: 'Staðfesta breytingu', cancelText: 'Hætta við' }) : window.confirm(fo.texti);
      if (!ok) return;
      if (isDraft(_sale) || erOvistad()) {
        const r = await commit({ finalize: isDraft(_sale), breyting: true });
        if (!r || !r.ok) return;          // villa eða átök: ritillinn er opinn og sagði hvers vegna — ekkert annað var gert
      } else close();
      await BR.keyraMedGlugga(nyId);
    } finally { stadfestaBreytingu._busy = false; }
  }

  // ── Bakfæra lokaða sölu og gera nýja úr SAMA glugga (30.12.2026) ─────────
  // Röðin: ferskur lestur (útgáfuvörn, Payday, kredit) → EIN staðfesting með öllum skrefum og mismuninum → drög með breytingunum →
  // commit klárar þau → 580 afturkallar (sé krafa), bakfærir gömlu söluna og les til baka. Bili eitthvað eftir að drögin urðu til er
  // glugginn kominn á þau, í breytingaham, og „Staðfesta breytingu" heldur áfram þar sem frá var horfið.
  // Kláruð leiðrétting en gamli reikningurinn óbakfærður (röðin stöðvaðist): haldið áfram úr gögnunum, ekkert nýtt verður til.
  async function klaraBakfaerslu(id, num) {
    const BR = window.BreytaReikningi;
    const f = await BR.forskoda(id).catch(e => ({ blockers: [String((e && e.message) || e)] }));
    if (f.blockers.length) { alert('Ekki hægt að halda áfram með ' + (num || '') + ':\n\n• ' + f.blockers.join('\n• ') + '\n\nEkkert var gert.'); return; }
    const ok = (window.Confirm && typeof Confirm.show === 'function') ? await Confirm.show(f.texti, { okText: 'Halda áfram', cancelText: 'Hætta við' }) : window.confirm(f.texti);
    if (!ok) return;
    if (_sale && String(_sale.id) === String(id)) close();
    await BR.keyraMedGlugga(id);
  }
  async function bakfaeraOgGeraNyjan() {
    const BR = window.BreytaReikningi;
    const SB = getSB();
    if (!BR || !BR.forskodaNyjan || !SB || !_sale || !_innan) { alert('Breyta-einingin (580) hlóðst ekki — endurhladdu síðuna.'); return; }
    if (bakfaeraOgGeraNyjan._busy) return;
    bakfaeraOgGeraNyjan._busy = true;
    let kort = null;
    try {
      const sala = _sale, gamliNum = sala.num, upphafId = String(_upphafKunni || ''), enn = () => _sale === sala && !!_dlg;
      const til = await leidrettingSemErTil(SB, gamliNum);
      if (til === undefined || !enn()) return;
      if (til) {
        const m = '⚠ Leiðrétting á ' + gamliNum + ' er ÞEGAR til: ' + (til.num || '') + ' (' + (til.status === 'final' ? 'kláruð' : 'drög') + '). Opna hana og halda áfram þar?\n\nBreytingarnar í þessum glugga fylgja ekki með.';
        const ja = (window.Confirm && typeof Confirm.show === 'function') ? await Confirm.show(m, { okText: 'Opna ' + (til.num || 'hana'), cancelText: 'Vera hér áfram' }) : window.confirm(m);
        if (!ja) return;
        // Kláruð leiðrétting (bakfærslan brást síðast): röðin heldur áfram úr gögnunum. Drög opnast í ritlinum.
        close();
        if (til.status !== 'final') { await openById(til.id); return; }
        await klaraBakfaerslu(til.id, til.num);
        return;
      }
      if (!erOvistad()) { if (window.Toast && Toast.show) Toast.show('Engu hefur verið breytt á ' + gamliNum + ' enn.'); return; }
      await netfangKlart(); if (!enn()) return;
      if (_netf && sala.greitt_med === 'reikningur' && _netf.villa()) return;
      if (!sala.linur.length) { alert('Nýi reikningurinn hefur engar línur. Notaðu „Aðeins kreditfæra" ef enginn nýr á að koma í staðinn.'); return; }
      const t = recomputeTotals();
      const rod = Object.assign(leidrettingarRod(sala), {
        customer_nafn: _dlg.querySelector('#_se-nafn').value.trim(),
        customer_kt: _dlg.querySelector('#_se-kt').value.replace(/[^0-9]/g, '') || null,
        upphaed_an_vsk: t.ex, vsk_upphaed: t.vsk, afslattur: t.afsl, samtals: t.total, greitt_med: sala.greitt_med
      });
      // Annar viðskiptavinur: gamla tengingin má ekki fylgja, annars hangir nýi reikningurinn á fyrra félaginu. commit finnur staðinn af kt.
      const upphafl = String((_origCustomer && _origCustomer.kt) || '').replace(/[^0-9]/g, '');
      const annarStadur = String(sala.customer_id || '') !== upphafId;
      // Kennitölu BÆTT á félag sem átti enga er ekki nýr viðskiptavinur: tengingin helst.
      if (annarStadur || (upphafl && String(rod.customer_kt || '') !== upphafl)) { rod.customer_base_id = null; rod.krafa_netfang = null; if (!annarStadur) rod.customer_id = null; }
      const nf = netfangTilVistunar(); if (nf !== undefined) rod.krafa_netfang = nf;
      // Gömlu línurnar eiga þegar sín verk á Verkstæði; aðeins það sem bættist við í þessum glugga (_ny) fær nýtt.
      sala.linur.forEach(l => { if (l && l._ny !== true) delete l.krefst_verkbeidni; });
      rod.linur.forEach((l, i) => { if (!(sala.linur[i] && sala.linur[i]._ny === true)) delete l.krefst_verkbeidni; });
      const stadgr = rod.greitt_med !== 'reikningur';
      let fo;
      try { fo = await BR.forskodaNyjan(Object.assign({}, rod, stadgr ? { paid_at: new Date().toISOString() } : {}), gamliNum); }
      catch (e) { alert('Gat ekki lesið stöðuna — ekkert var gert:\n\n' + ((e && e.message) || e)); return; }
      if (!enn()) return;
      if (fo.blockers.length) { alert('Ekki hægt að breyta ' + gamliNum + ':\n\n• ' + fo.blockers.join('\n• ') + '\n\nEkkert var gert.'); return; }
      const annars = breyttirReitir(_utgafa, utgafa(fo.gamall));
      if (annars.length) { alert('⚠ ' + gamliNum + ' breyttist annars staðar meðan hann var opinn (' + annars.join(', ') + ').\n\nEkkert var gert. Lokaðu glugganum og opnaðu söluna aftur.'); return; }
      const texti = fo.texti + (_verkTaeki.length ? '\n\n⚠ ' + _verkTaeki.length + ' tæki á Verkstæði vísa áfram á ' + gamliNum + '.' : '');
      const mynd = snapOf();
      const ok = (window.Confirm && typeof Confirm.show === 'function')
        ? await Confirm.show(texti, { okText: 'Bakfæra og gera nýjan', cancelText: 'Hætta við' }) : window.confirm(texti);
      if (!ok || !enn()) return;
      if (mynd !== snapOf()) { alert('Reikningnum var breytt eftir að staðfestingin opnaðist. Ekkert var gert — ýttu aftur.'); return; }
      // Læst frá staðfestingu þar til vistun lýkur: „Aðeins kreditfæra" myndi annars hitta nýju söluna og „Loka" slíta vistunina í miðju.
      kort = _dlg.querySelector(':scope > div'); kort.inert = true; bakfaeraOgGeraNyjan._vistar = true;
      // Staðfestingin gat staðið opin lengi: allt lesið aftur rétt áður en skrifað er (önnur vél gæti hafa bakfært á meðan).
      let fo2; try { const til2 = await leidrettingSemErTil(SB, gamliNum); if (til2 === undefined) return;
        fo2 = til2 ? { blockers: ['Leiðrétting á ' + gamliNum + ' varð til á meðan: ' + (til2.num || '')] } : await BR.forskodaNyjan(Object.assign({}, rod, stadgr ? { paid_at: new Date().toISOString() } : {}), gamliNum); }
      catch (e) { fo2 = { blockers: [String((e && e.message) || e)] }; }
      if (fo2.blockers.length || breyttirReitir(_utgafa, utgafa(fo2.gamall)).length) { alert('⚠ ' + gamliNum + ' breyttist meðan staðfestingin stóð opin' + (fo2.blockers.length ? ':\n\n• ' + fo2.blockers.join('\n• ') : '.') + '\n\nEkkert var gert. Lokaðu glugganum og opnaðu söluna aftur.'); return; }
      let ins;
      try { ins = await SB.from('solur').insert(rod).select('*').single(); } catch (e) { ins = { error: e }; }
      if (!ins || ins.error || !ins.data) { alert('Nýi reikningurinn varð ekki til: ' + ((ins && ins.error && ins.error.message) || 'óþekkt villa') + '\n\n' + gamliNum + ' er óbreyttur.'); return; }
      if (!enn()) { alert('Glugganum var lokað á meðan. Drögin ' + (ins.data.num || '') + ' urðu til en ' + gamliNum + ' er óbreyttur — opnaðu drögin til að halda áfram.'); return; }
      // Glugginn er nú á nýju drögunum: línurnar með _ny-merkjum haldast svo commit stofni verkin þeirra.
      const linur = sala.linur;
      _sale = Object.assign(JSON.parse(JSON.stringify(ins.data)), { linur, athugasemdir: sala.athugasemdir || '' });
      _utgafa = utgafa(ins.data); _innan = false;
      const nyId = ins.data.id;
      const r = await commit({ finalize: true, breyting: true });
      bakfaeraOgGeraNyjan._vistar = false;
      if (!r || !r.ok) { if (_dlg && _sale) { renderBody(); renderFooter(); } return; }
      await BR.keyraMedGlugga(nyId);
    } finally { bakfaeraOgGeraNyjan._busy = false; bakfaeraOgGeraNyjan._vistar = false; if (kort) kort.inert = false; }
  }

  // ── Footer + actions ──────────────────────────────────────────────────────
  function renderFooter() {
    const f = _dlg.querySelector('#_se-foot');
    const locked = laest();
    let html = '<button id="_se-close" type="button" style="height:40px;padding:0 16px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap">Loka</button>';
    if (_innan) {
      html = '<div id="_se-munur" aria-live="polite" style="flex:1 1 260px;align-self:center;color:#fff;font-size:13.5px;font-variant-numeric:tabular-nums"></div>' + html.replace('height:40px', 'height:44px') +
        '<button id="_se-credit" type="button" title="Bakfærir án þess að gera nýjan reikning" style="height:44px;padding:0 16px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#8f1a14;font:inherit;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap">Aðeins kreditfæra</button>' +
        '<button id="_se-innan" type="button" style="height:44px;padding:0 18px;border-radius:9px;border:1px solid #021a0b;background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(6,51,26,.45);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">Bakfæra ' + esc(_sale.num) + ' og gera nýjan</button>';
    } else if (breytingaHamur(_sale) && erLeidrettingNote(_sale)) {
      // 580: leiðrétting á reikningi — EIN staðfesting klárar nýja, afturkallar gamla í Payday, kreditfærir og lætur skýrslu fylgja.
      if (isDraft(_sale)) html += '<button id="_se-save" type="button" title="Vista drögin án þess að staðfesta" style="height:40px;padding:0 16px;border-radius:9px;border:1px solid #000;background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer">Vista drög</button>';
      html += '<button id="_se-stadfesta" type="button" title="Klárar nýja reikninginn, afturkallar gamla í Payday (ef þarf), kreditfærir hann og athugar skýrsluna. Nýi reikningurinn bíður ÓSENDUR í Kröfuyfirliti." style="height:40px;padding:0 18px;border-radius:9px;border:1px solid #021a0b;background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(0,0,0,.35);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer">✔ Staðfesta breytingu</button>';
    } else if (isDraft(_sale)) {
      html += '<button id="_se-save" type="button" style="height:40px;padding:0 16px;border-radius:9px;border:1px solid #000;background:linear-gradient(180deg,#3d4048 0%,#1c1e23 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">Vista sem drög</button>';
      html += '<button id="_se-finalize" type="button" style="height:40px;padding:0 18px;border-radius:9px;border:1px solid #021a0b;background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(6,51,26,.45);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">Klára sölu</button>';
    } else if (isUnsentFinal(_sale)) {
      // Unsent reikningur → save the changes straight onto it (keeps status final).
      html += '<button id="_se-save" type="button" title="Vista breytingar á þessum óSENDA reikningi (t.d. afsláttur)" style="height:40px;padding:0 18px;border-radius:9px;border:1px solid #021a0b;background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(6,51,26,.45);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">✔ Staðfesta breytingu</button>';
    } else if (_klaraNum && !_sale.is_credit) {
      html += '<button id="_se-klara" type="button" style="height:44px;padding:0 18px;border-radius:9px;border:1px solid #021a0b;background:linear-gradient(145deg,#010d05 0%,#06331a 20%,#0e5a2e 43%,#16783f 53%,#073a1d 74%,#010f06 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 3px 10px rgba(6,51,26,.45);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">Klára bakfærslu á ' + esc(_klaraNum) + '</button>';
    } else if (!_sale.is_credit) {
      if (maLeidretta(_sale)) html += '<button id="_se-leidretta" type="button" title="Býr til ný DRÖG með sömu línum, verðum og kúnna. Þú breytir því sem þarf (t.d. kennitölu) og klárar. Gamli reikningurinn stendur þar til þú kreditfærir hann." style="height:40px;padding:0 16px;border-radius:9px;border:1px solid rgba(20,24,34,.16);background:linear-gradient(180deg,#fdfdfe 0%,#e3e7ee 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14);color:#1f2530;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">✎ Breyta reikningnum</button>';
      html += '<button id="_se-credit" type="button" style="height:40px;padding:0 16px;border-radius:9px;border:1px solid #2a0606;background:linear-gradient(145deg,#2a0606 0%,#7a1511 40%,#a81f18 55%,#5c0f0b 80%,#200404 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap">Kreditfæra</button>';
    }
    f.innerHTML = html;
    uppfaeraHam();
    f.querySelector('#_se-close').addEventListener('click', lokaOruggt);
    const s = f.querySelector('#_se-save'); if (s) s.addEventListener('click', () => commit({ finalize: false, stadfesta: isUnsentFinal(_sale) && !erLeidrettingNote(_sale) }));
    const fin = f.querySelector('#_se-finalize'); if (fin) fin.addEventListener('click', () => commit({ finalize: true }));
    const lr = f.querySelector('#_se-leidretta'); if (lr) lr.addEventListener('click', leidretta);
    const inn = f.querySelector('#_se-innan'); if (inn) inn.addEventListener('click', bakfaeraOgGeraNyjan);
    const kl = f.querySelector('#_se-klara'); if (kl) kl.addEventListener('click', () => { if (_sale) klaraBakfaerslu(_sale.id, _sale.num); });
    synaMismun();
    const stf = f.querySelector('#_se-stadfesta'); if (stf) stf.addEventListener('click', stadfestaBreytingu);
    const cr = f.querySelector('#_se-credit'); if (cr) cr.addEventListener('click', () => {
      // 01.10.2026: close() núllar _sale — númerið lesið FYRST (annars TypeError og kreditleiðin opnaðist aldrei).
      const num = _sale && _sale.num;
      close();
      if (window.kreditFaera) window.kreditFaera(num);
      else if (window.openKreditLookup) window.openKreditLookup();
    });
  }

  // 17.11.2026 (álagspróf lotu 6): tvísmellur á Vista sendi TVÖ samtímis commit() — tvö PATCH, og verkbeiðnaafstemmingin
  // hér að neðan les „hæsta -V<n>" ÁÐUR en hin setur inn, svo tæki-línur gætu fengið tvær verkbeiðnir. Sama vörn og
  // pos.js checkout._busy: önnur vistun á meðan sú fyrri stendur er hunsuð (vistunin sjálf er aldrei blokkuð).
  async function commit(o) {
    if (commit._busy) return;
    commit._busy = true;
    try { return await commitEinu(o); } finally { commit._busy = false; }
  }
  async function commitEinu({ finalize, breyting, stadfesta }) {
    const SB = getSB();
    if (!SB) { alert('Engin gagnabankatenging'); return; }
    const opin = _sale; await netfangKlart(); if (!_dlg || _sale !== opin) return;
    if (_netf && _sale.greitt_med === 'reikningur' && _netf.villa()) return;
    // Sync form fields back to _sale
    const nafn = _dlg.querySelector('#_se-nafn').value.trim();
    const kt = _dlg.querySelector('#_se-kt').value.trim();
    const ktClean = kt.replace(/[^0-9]/g, '');
    // 2026-07-08: SalaInvoice's renderFromSale (case B) ignores BOTH discounts
    // when lines carry discount_pct AND afslattur > 0. If that combo is about
    // to be saved, bake the line discounts into the unit prices (same
    // convention as patch 165's per-line afsláttur) so only the kr discount
    // remains at sale level — prints then go through case C correctly.
    if (Math.round(+_afslKr || 0) > 0 && _sale.linur.some(l => (+l.discount_pct || 0) > 0)) {
      _sale.linur = _sale.linur.map(l => {
        const d = Math.max(0, Math.min(100, +l.discount_pct || 0));
        if (!d) return l;
        const pricing = window.PickupCheckout?.pricing;
        if (pricing) return pricing.vistaVerðlínu(l);
        const nl = { ...l };
        nl.unit_price_ex_vat = Math.round((+l.unit_price_ex_vat || 0) * (1 - d / 100));
        nl.desc = String(l.desc || '') + ' · −' + d + '% afsl.';
        delete nl.discount_pct;
        return nl;
      });
    }
    const t = recomputeTotals();
    const customerChanged = nafn !== (_origCustomer.nafn || '');

    if (finalize && !breyting) {   // 580: „Staðfesta breytingu“ hefur þegar sýnt alla röðina og fengið staðfestingu
      // 2026-05-14: use the non-blocking Confirm.show instead of native
      // confirm() — native confirm freezes the renderer + blocks any
      // browser automation / popups.
      let msg = 'Klára sölu og senda krafa?\n\n' + (nafn || '—') + ' · ' + fmtKr(t.total);
      // 17.12.2026 (Agnar: „viðvörun í … útgáfu reiknings ef þessir reitir eru tómir“): úttektarreikningur án „Vegna“-línu (mánuður og ár
      // skýrslunnar). Aðeins viðvörun — salan er kláruð ef notandinn vill.
      if ((_sale.source === 'uttekt' || _sale.source === 'vinnublad') && !String(_sale.athugasemdir || '').trim()) {
        msg += '\n\n⚠ „Vegna“-línan er tóm. Á úttektarreikningi á að standa mánuðurinn og árið sem skýrslan segir til um, t.d. „ársskoðunar á slökkvitækjum í júlí 2026“. Klárað er samt ef þú velur það — vegna-línan er sett sjálfkrafa þegar reikningur er gerður úr „Klára heimsókn“.';
      }
      let ok;
      if (window.Confirm && typeof Confirm.show === 'function') {
        ok = await Confirm.show(msg, { okText: 'Klára', cancelText: 'Hætta við' });
      } else {
        ok = window.confirm(msg);
      }
      if (!ok) return;
    }

    // Auto-resolve customer_id from kt if we have one but no link yet.
    // ONLY fyrirtaeki ids are valid here — solur.customer_id_fkey enforces
    // fyrirtaeki(id). vidskiptavinir matches keep customer_id=null and rely
    // on customer_kt / customer_nafn for linkage.
    if (ktClean.length === 10 && ktClean !== '9999999999' && !_sale.customer_id) {
      try {
        // 16.12.2026 (1b8bb874): dálkurinn geymir bandstrik — hreinar tölur fundu aldrei neitt. Aðeins einkvæmur
        // lifandi staður; eigi kennitalan fleiri er ekki giskað.
        const r = await SB.from('fyrirtaeki').select('id').eq('kennitala', ktClean.slice(0, 6) + '-' + ktClean.slice(6)).is('deleted_at', null).limit(2);
        if (r.data && r.data.length === 1) _sale.customer_id = r.data[0].id;
      } catch (_) {}
    }

    _sale.customer_nafn = nafn;
    const update = {
      customer_nafn: nafn,
      customer_id: _sale.customer_id || null,
      linur: linurTilVistunar(_sale.linur),
      upphaed_an_vsk: t.ex,
      vsk_upphaed: t.vsk,
      samtals: t.total,
      // 2026-07-08: keep the sale-level discount on the row (was omitted —
      // stale afslattur + full-price samtals made print ≠ bókhald).
      afslattur: t.afsl,
      athugasemdir: _sale.athugasemdir || ''
    };
    const nyttNetfang = netfangTilVistunar();
    if (nyttNetfang !== undefined) update.krafa_netfang = nyttNetfang;
    if (finalize) {
      update.status = 'final';
      // For greitt_sidar drafts, leave paid_at null (still owed); for cash/card finalize sets paid_at
      if (_sale.greitt_med && _sale.greitt_med !== 'greitt_sidar' && _sale.greitt_med !== 'reikningur') {
        update.paid_at = new Date().toISOString();
      }
    }

    // Útgáfuvörn: röðin lesin fersk rétt áður en skrifað er. Ritillinn helst opinn svo ekkert glatist.
    const fersk = await SB.from('solur').select('*').eq('id', _sale.id).maybeSingle();
    if (fersk.error || !fersk.data) { alert('Náði ekki að athuga hvort salan hafi breyst annars staðar — ekkert var vistað. Reyndu aftur.'); return; }
    const annars = breyttirReitir(_utgafa, utgafa(fersk.data));
    if (annars.length) {
      alert('⚠ ' + (_sale.num || 'Salan') + ' breyttist annars staðar meðan hún var opin (' + annars.join(', ') + ').\n\n'
          + 'Ekkert var vistað. Lokaðu ritlinum og opnaðu söluna aftur til að sjá nýju útgáfuna.');
      return;
    }

    // Save sale — try with customer_kt first; if the column doesn't exist on
    // this database yet (no SQL migration), retry without it.
    let r = await SB.from('solur').update({ ...update, customer_kt: ktClean || null }).eq('id', _sale.id);
    if (r.error && /customer_kt/i.test(r.error.message || '')) {
      // Column missing — fall back. customer_id resolution above still keeps
      // the kt linked via the relation.
      r = await SB.from('solur').update(update).eq('id', _sale.id);
    }
    if (r.error) { alert('Villa: ' + r.error.message); return; }
    if (nyttNetfang) _netf.vista();

    // Cascade customer change to linked verkbeidnir (R-NNN-V*)
    // 17.09.2026: supabase .update() kastar ekki — catch-ið hér keyrði aldrei.
    // Áður: salan fékk nýja nafnið en verkbeiðnirnar sátu eftir með það gamla,
    // þögult, og Verkstæðið sýndi rangan kúnna. Nú er villan lesin og sögð.
    if (customerChanged && _sale.num) {
      const casc = await SB.from('verkbeidnir').update({ customer: nafn }).or('num.eq.' + _sale.num + ',num.like.' + _sale.num + '-V%');   // bert númer: tæki úr fyrirtæki (122)
      if (casc && casc.error) {
        console.warn('[sale-editor] verkbeidnir cascade:', casc.error);
        // alert en ekki Toast: ✓-toastið neðar skrifar yfir hann eftir 0 sek.
        alert('Salan vistaðist, EN nafnið uppfærðist ekki á verkbeiðnunum ' + _sale.num + '-V…\n'
            + 'Þær bera enn gamla nafnið á Verkstæði — breyttu því þar handvirkt.\n\n'
            + (casc.error.message || ''));
        try { if (window.logProblem) window.logProblem('sala_verkbeidni_nafn_cascade_failed', _sale.num + ': ' + String(casc.error.message || casc.error).slice(0, 160)); } catch (_) {}
      }
    }

    // 2026-08-19 (Agnar #12): Sölu-ritillinn bjó áður ALDREI til verkbeiðnir — hann
    // skrifaði bara solur.linur. Tæki sem bætt var við í ritlinum EFTIR afgreiðslu
    // skilaði sér því aldrei á Verkstæði. Speglum pos.js: hver tæki-lína fær sína
    // verkbeiðni (num+'-V<n>') + verklidur (gram-based → 1 stk, með qty í service;
    // annars qty stk). Aðeins VIÐBÓT umfram núverandi -V<n>, talið upp frá hæsta
    // svo endurvistun tvítekur ekki. byrjunargjald (Fylgihlutir) verður aldrei tæki.
    if (_sale.num) {
      const vbVillur = [];   // 17.09.2026: safnað svo bilun sjáist, ekki bara í console
      try {
        // Only lines explicitly marked krefst_verkbeidni:true (catalog products)
        // get a verkbeidni — matches pos.js behaviour. Free-text lines like
        // "Útkall/þjónusta" or "Akstur" are not workshop-bound.
        // 16.11.2026: línurnar sem bætt var við í ÞESSARI opnun eru teknar frá og merkið hreinsað
        // STRAX (á undan fyrsta await) — tvísmellur á Vista stofnar þá ekki verkið tvisvar.
        const nyjar = (_sale.linur || []).filter(l => l && l._ny === true);
        nyjar.forEach(l => { delete l._ny; });
        // audit-pagination:ok — verkin einnar sölu (R-NNN-V%), fáein
        const ex = await SB.from('verkbeidnir').select('id,num,phone,pickup,verd').or('num.eq.' + _sale.num + ',num.like.' + _sale.num + '-V%');
        // 17.09.2026: `ex.data || []` faldi lestrarvillu. Misheppnaðist SELECT-ið
        // taldist salan verkbeiðnalaus og lykkjan hér að neðan bjó til -V1, -V2 …
        // OFAN Í þær sem voru þegar til → tvítekin tæki á Verkstæði.
        if (ex && ex.error) throw ex.error;
        const existing = ex.data || [];
        let maxIdx = 0;
        existing.forEach(row => { const m = /-V(\d+)$/.exec(row.num || ''); if (m) maxIdx = Math.max(maxIdx, +m[1]); });
        // Sími og sóknardagur systkinaverks fylgja nýja verkinu (eins og 78 saveNewUnitOnSale) — borðin
        // hópa eftir nafni + síma (78 custKey); símalaust verk lenti annars á öðrum miða en hin verk kúnnans.
        const systkin = existing.find(row => String(row.phone || '').replace(/\D/g, '')) || existing[0] || {};
        const tmpSerial = () => { const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; let s = ''; for (let z = 0; z < 6; z++) s += A[Math.floor(Math.random() * A.length)]; return 'TMP-' + s; };
        // Var: for (k = existing.length; k < taeki.length; k++) — taldi verk á móti MERKTUM línum, en
        // línur úr Sölu eru ómerktar í grunninum, svo viðbót við sölu sem átti verk fékk ekkert (sjá efst).
        const tilStofnunar = verkLinurTilStofnunar(_sale.linur, existing.length, nyjar);
        for (let k = 0; k < tilStofnunar.length; k++) {
          const sl = tilStofnunar[k];
          const gram = /\b\d+\s*(gr?\.?|gramm|ml|litr?)\b/i.test(sl.desc || '');
          const qty = parseInt(sl.qty, 10) || 1;
          const vat = (sl.vsk_pct != null ? +sl.vsk_pct : 24);
          const verd = Math.round((+sl.unit_price_ex_vat || 0) * (gram ? qty : 1) * (1 + vat / 100));
          const job = await SB.from('verkbeidnir').insert({
            num: _sale.num + '-V' + (++maxIdx),
            status: 'received',
            customer: nafn,
            phone: systkin.phone || null,
            pickup: systkin.pickup || null,
            dropoff: new Date().toISOString().slice(0, 10),
            notes: sl.desc,
            verd: verd
          }).select('id').single();
          if (job.error || !job.data) {
            console.warn('[sale-editor] verkbeidni insert:', job.error);
            // 17.09.2026: áður aðeins console — tækið sem var selt skilaði sér
            // aldrei á Verkstæði og ekkert sagði frá því.
            vbVillur.push((sl.desc || 'tæki') + ': ' + ((job.error && job.error.message) || 'verkbeiðni varð ekki til'));
            maxIdx--;   // númerið var tekið frá fyrir röð sem varð ekki til
            continue;
          }
          const count = gram ? 1 : qty;
          const rows = [];
          // 2026-08-24: label tegund+stærð úr vöruheitinu (var „—"/tómt á Verkstæði)
          const pv = (window.parseSvcName ? window.parseSvcName(sl.desc) : null);
          for (let u = 0; u < count; u++) rows.push({
            job_id: job.data.id, serial: tmpSerial(), type: (pv && pv.type) || '—', size: (pv && pv.size) || '', status: 'received',
            service: gram ? (sl.desc + ' × ' + qty + ' (samtals)') : sl.desc
          });
          if (rows.length) {
            // 17.09.2026: .insert() kastar ekki — gamla catch-ið keyrði aldrei og
            // verkbeiðnin varð til TÓM (engir verkliðir) án þess að nokkur sæi það.
            const vl = await SB.from('verklidur').insert(rows);
            if (vl && vl.error) {
              console.warn('[sale-editor] verklidur insert:', vl.error);
              vbVillur.push((sl.desc || 'tæki') + ': verkbeiðnin ' + _sale.num + '-V' + maxIdx + ' varð til en TÓM — ' + (vl.error.message || ''));
            }
          }
        }
        await samstillaGrammMagn(existing, SB);
      } catch (e) {
        console.warn('[sale-editor] verkbeidnir reconcile:', e);
        vbVillur.push(String((e && e.message) || e));
      }
      if (vbVillur.length) {
        alert('Salan vistaðist, EN tækin komust ekki öll á Verkstæði:\n\n• '
            + vbVillur.join('\n• ')
            + '\n\nStofnaðu verkbeiðnina handvirkt á Verkstæði, eða vistaðu söluna aftur.');
        try { if (window.logProblem) window.logProblem('sala_verkbeidni_reconcile_failed', _sale.num + ': ' + vbVillur.join(' | ').slice(0, 300)); } catch (_) {}
      }
    }

    if (window.Toast && Toast.show) {
      // 17.11.2026: vistað er ALDREI blokkað — en ógild kennitala má ekki fara framhjá þeim sem vistar.
      if (ktClean && !ktVartalaOk(ktClean)) Toast.show('⚠ Vistað — en kennitalan ' + kt + ' er EKKI gild (vartalan stemmir ekki). Krafan strandar í Payday — leiðréttu kennitöluna.');
      else Toast.show(finalize ? '✓ Sala kláruð · birtist í Bókhaldi' : '✓ Drög vistuð');
    }
    // 17.11.2026: close() núllar _sale — áður fór 'sale-edited' ALLTAF með id: null, svo enginn hlustandi vissi hvaða sala
    // breyttist (516 SkyrslaSolu þarf það til að spyrja hvort skýrslan stemmi enn). Auðkennið er lesið á undan.
    const _vistadId = _sale && _sale.id;
    // 580: ný skýrsla án spurningar AÐEINS þegar notandinn ýtti á „✔ Staðfesta breytingu" (ósendur reikningur) — „Vista drög" spyr eins og áður.
    const _hamur = !!(stadfesta && _sale && breytingaHamur(_sale));
    close();
    // Refresh open views
    try { window.App && App.refreshAll && App.refreshAll(); } catch (_) {}
    try { window.DB && DB.loadAll && DB.loadAll(); } catch (_) {}
    // `breyting`: 580 sendir atburðinn sjálf eftir að röðin er búin (skýrslan athuguð þar) — annars tvíspyrði 516.
    if (!breyting) { try { document.dispatchEvent(new CustomEvent('sale-edited', { detail: { id: _vistadId, finalize, anSpurningar: _hamur } })); } catch (_) {} }
    return { ok: true, id: _vistadId };
  }

  // ── Public API ────────────────────────────────────────────────────────────
  window.SaleEditor = {
    openById, openByNum, openFromJob, isDraft, isLocked, erIPayday, leidrettaById,
    // hrein föll, birt fyrir tools/test-sala-ritill-verk.cjs
    _verkLinurTilStofnunar: verkLinurTilStofnunar, _linurTilVistunar: linurTilVistunar,
    // 16.11.2026: leiðrétting á lokuðum reikningi — hrein föll birt fyrir test/sala-leidretting.test.cjs
    _maLeidretta: maLeidretta, _leidrettingarRod: leidrettingarRod, _isUnsentFinal: isUnsentFinal, _breytingaHamur: breytingaHamur,
    _maBreytaInnan: maBreytaInnan, _afslatturAlinur: afslatturAlinur,
    _utgafa: utgafa, _breyttirReitir: breyttirReitir,   // 121 (Sótt ✓) notar sömu útgáfuvörn
    // 17.11.2026: vartala kennitölu — athugasemd við reitinn (oninput) og hreint fall fyrir test/nyskraning-klaufi.test.cjs
    _ktAthuga: ktAthuga, _ktVartalaOk: ktVartalaOk
  };
  console.log('[patch-142] sale-editor installed — window.SaleEditor.{openById,openByNum,openFromJob}');
})();
/* === END SALE EDITOR === */
