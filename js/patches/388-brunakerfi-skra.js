/* === BRUNAKERFIS SKOÐUN — sama síða og Slökkvikerfis skoðun, fóðruð brunakerfisgögnum (2026-09-21) ===
 *
 * Agnar 21.09.2026: „Spurning að bæta bara brunaviðvörunarkerfinu inn líka sem þriðji valkosturinn. það kerfi
 * er ekki nægilega gott." → „Brunakerfi yfirlit" (272) fær arftaka á íhlutnum úr 385
 * (window.Thjonustuskra.buaTil). Þessi pappi er AÐEINS gagnamillistykkið; allt útlit og hegðun býr í 385.
 * 272 stendur óbreytt VIÐ HLIÐINA þar til Agnar hefur borið síðurnar saman — ekkert er tekið af.
 *
 * Það sem 272 vantaði og kemur hér (allt mælt í kóðanum 21.09):
 *   • SKIPULAGÐUR skoðunarmánuður: brunakerfi_customers[fid].inspect_month er til hjá 23 af 24 áskrifendum en
 *     272 las hann aldrei — mánaðarsían þar fór eftir mánuði SÍÐUSTU skýrslu.
 *   • Staða eftir gjalddaga (Fram yfir / Þessi mánuður / Framundan) og „Órukkað": skýrsla ársins til en enginn
 *     brunakerfisreikningur á árinu. Engin „gleymst að rukka"-vörn var til fyrir þennan flokk.
 *   • „Í vinnslu" kemur úr brunakerfi_skyrslur (drög ársins) — 272 skrifaði það inn í arsskodun_customers,
 *     þ.e. í gögn SLÖKKVITÆKJANNA (272:380). Þessi síða skrifar aldrei þangað.
 *   • Breið nóta á hverri línu (brunakerfi_customers[fid].notes).
 *
 * LES: customer_documents (doc_type 'brunakerfi' = skýrslur; 'reikningur' + vidskiptategund 'brunakerfi' =
 *      reikningar), brunakerfi_skyrslur (drög/lokið í appinu), solur (source 'brunakerfi'), fyrirtaeki,
 *      AppSettings.brunakerfi_customers (áskriftarlistinn, 147).
 * SKRIFAR: aðeins notes og inspect_month EINS fyrirtækis í einu (AppSettings.save með einum lykli — aldrei
 *      allt kortið, sbr. 153:2598) og les gildið til baka áður en sagt er „vistað".
 * Fyrirtæki með skýrslu en EKKI á áskriftarlistanum sjást sem „Ekki á áskriftarlista"; nóta/mánuður vistast
 *      ekki á þau, því skrifin myndu búa til færslu á listanum og setja þau þögult í þjónustu.
 */
(() => {
  if (window.__brunakerfiSkraInstalled) return;
  window.__brunakerfiSkraInstalled = true;

  function SB() { return (window.DB && DB.sb) || null; }
  async function fetchAll(mk) {
    if (window.DB && DB.fetchAll) return DB.fetchAll(mk, 1000);
    const out = []; let from = 0;
    for (;;) { const r = await mk(from, from + 999); if (r && r.error) throw r.error; const d = (r && r.data) || []; out.push(...d); if (d.length < 1000) break; from += 1000; }
    return out;
  }
  function driveUrl(id) { return id && String(id).indexOf('sb:') !== 0 ? 'https://brunaholf.netlify.app/api/skjal?id=' + encodeURIComponent(id) : ''; }
  function storageUrl(p) {
    if (!p) return '';
    const base = String(window.SUPABASE_URL || '').replace(/\/+$/, ''); if (!base) return '';
    const s = String(p).replace(/^\/+/, ''); const i = s.indexOf('/'); if (i < 1) return '';
    return base + '/storage/v1/object/public/' + s.slice(0, i) + '/' + s.slice(i + 1).split('/').map(encodeURIComponent).join('/');
  }
  // Sama regla og 272: raunveruleg skýrsla = opnanleg skrá, ekki HTML-rusl úr samningar-bucket.
  function reportUrl(d) {
    const path = String((d && d.storage_path) || '');
    if (/\.html?(\b|$)/i.test(path)) return '';
    const url = storageUrl(path) || driveUrl(d && d.drive_file_id);
    return (!url || url === '#') ? '' : url;
  }
  async function askriftarkort() {
    const AS = window.AppSettings; if (!AS || !AS.path) return {};
    let m = AS.path('brunakerfi_customers');
    if (m == null && AS.load) { try { await AS.load(); } catch (_) {} m = AS.path('brunakerfi_customers'); }
    return m || {};
  }
  const erDags = s => /^\d{4}-\d{2}-\d{2}/.test(String(s || ''));
  let _saekjaAt = 0, _saekjaRows = null, _virdi = null;

  async function saekja() {
    if (_saekjaRows && (Date.now() - _saekjaAt) < 60000) return _saekjaRows;
    if (!SB() && window.DB && DB.tilbuin) await DB.tilbuin();   // kaldræsing
    const sb = SB(); if (!sb) throw new Error('Engin tenging við gagnagrunn');
    const arNu = new Date().getFullYear();
    // 09.10.2026 (Agnar: „sýna einingafjöldann … þessa tölu þarna“ = „66 einingar í kerfinu“ úr haus 274): summa búnaðar
    // (í lagi + ekki í lagi) í NÝJUSTU skýrslu kerfisins, hvaða ár sem er — sama reikniregla og 274 (bun.reduce). Aðeins
    // data->bunadur er sótt, ekki öll skýrslan.
    const [docs, reikn, drog, solur, kort, bunAllt, reiknAllt, parRadir] = await Promise.all([
      fetchAll((a, b) => sb.from('customer_documents').select('id,fyrirtaeki_id,year,drive_file_id,storage_path,doc_date')
        .eq('doc_type', 'brunakerfi').not('fyrirtaeki_id', 'is', null).order('id').range(a, b)),
      fetchAll((a, b) => sb.from('customer_documents').select('id,fyrirtaeki_id,year,doc_date,amount,invoice_number,is_duplicate')
        .eq('doc_type', 'reikningur').eq('vidskiptategund', 'brunakerfi').eq('year', arNu).not('fyrirtaeki_id', 'is', null).order('id').range(a, b)),
      fetchAll((a, b) => sb.from('brunakerfi_skyrslur').select('id,fyrirtaeki_id,year,status,updated_at,verd:data->verd').eq('year', arNu).order('id').range(a, b)),
      fetchAll((a, b) => sb.from('solur').select('id,customer_id,created_at,status,samtals,is_credit,num').eq('source', 'brunakerfi').order('id').range(a, b)),
      askriftarkort(),
      fetchAll((a, b) => sb.from('brunakerfi_skyrslur').select('id,fyrirtaeki_id,year,status,bunadur:data->bunadur').order('year', { ascending: false }).order('id', { ascending: false }).range(a, b)).catch(() => []),
      // 11.12.2026 VIRÐI (Agnar: „setja líka svona fyrir brunakerfisþjónustu eins og virði ársskoðunar“): brunakerfisreikningar
      // ALLRA ára — síðasti reikningur fyrri ára er áætlun kerfisins þar til reikningur ársins kemur.
      fetchAll((a, b) => sb.from('customer_documents').select('id,fyrirtaeki_id,year,doc_date,amount,invoice_number,is_duplicate')
        .eq('doc_type', 'reikningur').eq('vidskiptategund', 'brunakerfi').not('fyrirtaeki_id', 'is', null).order('id').range(a, b)).catch(() => []),
      // 16.12.2026 (Agnar, tilvísunarmyndir: „þrem skynjurum/perum á hverju ári, sem nemur, skýrslu og reikning, og
      // hvort sé staðfest par“): document_pairs.status='klarad' fyrir service_type='brunakerfi' er nákvæmlega
      // sama „staðfest par“-hugtak og 187-inservice-row-reports.js notar fyrir slökkvitækja-úttektir (isKlaradYear).
      fetchAll((a, b) => sb.from('document_pairs').select('fyrirtaeki_id,year,status')
        .eq('service_type', 'brunakerfi').eq('status', 'klarad').not('fyrirtaeki_id', 'is', null).order('id').range(a, b)).catch(() => [])
    ]);
    // VIRÐI KERFIS (m. vsk, sami grunnur og Virði ársþjónustu á Fyrirtæki í þjónustu): raun = allir brunakerfisreikningar ársins
    // (skjöl + sölur appsins, hvert númer einu sinni, kreditnótur dragast frá); annars áætlun = síðasti reikningur fyrri ára;
    // annars „verð vantar". customer_documents.amount og solur.samtals eru bæði m. vsk.
    const nrK = x => String(x == null ? '' : x).replace(/\D/g, '');
    const arAf = x => +x.year || +String(x.doc_date || '').slice(0, 4) || 0;
    // Verð skýrslu ársins m. vsk — sama regla og 274 verdOf (línur × (1 − afsl%) × 1,24 − afsláttur í kr m. vsk).
    function drogVerd(fid) {
      const sk = drog.filter(x => +x.fyrirtaeki_id === fid && x.status !== 'void' && x.verd && Array.isArray(x.verd.linur) && x.verd.linur.length)
        .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0];
      if (!sk) return 0;
      const V = window.BrunakerfiVerd, nm = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; };
      const sum = sk.verd.linur.reduce((t, l) => {
        if (V && V.lina) return t + (+V.lina(l) || 0);
        const a = nm(l && l.afsl), pc = a > 0 ? Math.min(a, 100) : 0;
        return t + nm(l && l.qty) * nm(l && l.price) * (1 - pc / 100);
      }, 0);
      const gross = sum * 1.24; let af = nm(sk.verd.afslattur); if (af < 0) af = 0; if (af > gross) af = gross;
      return Math.round(gross - af);
    }
    function virdiKerfis(fid) {
      const seen = new Set(); let raun = 0, n = 0;
      reiknAllt.forEach(x => {
        if (+x.fyrirtaeki_id !== fid || x.is_duplicate || x.amount == null || arAf(x) !== arNu) return;
        const k = nrK(x.invoice_number) || ('d' + x.id); if (seen.has(k)) return; seen.add(k); raun += +x.amount || 0; n++;
      });
      solur.forEach(x => {
        if (+x.customer_id !== fid || x.status !== 'final' || x.is_credit || x.samtals == null || String(x.created_at || '').slice(0, 4) !== String(arNu)) return;
        const k = nrK(x.num) || ('s' + x.id); if (seen.has(k)) return; seen.add(k); raun += +x.samtals || 0; n++;
      });
      if (n) return { virdi: Math.max(0, Math.round(raun)), heimild: 'raun' };
      // 11.12.2026 (Agnar: „gróf áætlun … reiknast þá líka inn í virði … brunakerfisþjónustu"): handvirk áætlun (560) kemur
      // næst á eftir reikningi ársins; svo síðasti reikningur fyrri ára; verð skýrslu ársins (drög) fyllir AÐEINS „verð vantar"
      // — mælt 11.12: drög ofar fyrri reikningi færðu Center Hótel Klöpp úr reikningi á óklárað drag.
      const hv = window.VirdiAaetlun ? VirdiAaetlun.kr(fid, arNu, 'brunakerfi') : 0;
      if (hv > 0) return { virdi: hv, heimild: 'handvirk' };
      const fyrri = reiknAllt.filter(x => +x.fyrirtaeki_id === fid && !x.is_duplicate && +x.amount > 0 && arAf(x) && arAf(x) < arNu)
        .map(x => ({ d: String(x.doc_date || (arAf(x) + '-01-01')), kr: +x.amount }))
        .concat(solur.filter(x => +x.customer_id === fid && x.status === 'final' && !x.is_credit && +x.samtals > 0 && String(x.created_at || '').slice(0, 4) < String(arNu))
          .map(x => ({ d: String(x.created_at || ''), kr: +x.samtals })))
        .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0))[0];
      if (fyrri) return { virdi: Math.round(fyrri.kr), heimild: 'aaetlun' };
      const dv = drogVerd(fid);
      return dv > 0 ? { virdi: dv, heimild: 'drog' } : { virdi: null, heimild: '' };
    }
    const einMap = {};
    // 16.12.2026: sama hráefni og einMap (bunAllt, allir árgangar), en haldið PER ÁR, ekki aðeins nýjasta —
    // „nemur"-peran á hverju ári þarf sinn eigin einingafjölda, ekki þann nýjasta endurtekinn.
    const nemurRaw = {};
    (bunAllt || []).forEach(s => {
      if (!s || !s.fyrirtaeki_id) return;
      const n = (Array.isArray(s.bunadur) ? s.bunadur : []).reduce((tot, x) => tot + (+(x && x.iLagi) || 0) + (+(x && x.ekki) || 0), 0);
      if (!(n > 0)) return;
      // Sama val og 274: nýjasta árið, og innan ársins LOKASKÝRSLAN fram yfir drög (mælt 09.10: Bílabúð Benna á drög 55 nýrri en lokaskýrslu 66).
      const stig = (+s.year || 0) * 10 + (s.status === 'final' ? 1 : 0), fyrri = einMap[s.fyrirtaeki_id];
      if (!fyrri || stig > fyrri.stig) einMap[s.fyrirtaeki_id] = { n, year: +s.year, status: s.status, stig };
      const y = +s.year; if (!y) return;
      const byAr = (nemurRaw[s.fyrirtaeki_id] = nemurRaw[s.fyrirtaeki_id] || {});
      const arStig = s.status === 'final' ? 1 : 0, fyrriAr = byAr[y];
      if (!fyrriAr || arStig > fyrriAr.stig) byAr[y] = { n, stig: arStig };
    });
    function nemurByYear(fid) {
      const byAr = nemurRaw[fid]; if (!byAr) return {};
      const out = {}; Object.keys(byAr).forEach(y => { out[y] = byAr[y].n; }); return out;
    }
    function arMedReikningur(fid) {
      const set = new Set();
      reiknAllt.forEach(x => { if (+x.fyrirtaeki_id === fid && !x.is_duplicate && x.amount != null) { const y = arAf(x); if (y) set.add(y); } });
      solur.forEach(x => { if (+x.customer_id === fid && x.status === 'final' && !x.is_credit && x.samtals != null) { const y = +String(x.created_at || '').slice(0, 4); if (y) set.add(y); } });
      return [...set];
    }
    const stadfestMap = {};
    (parRadir || []).forEach(x => {
      if (x.fyrirtaeki_id == null || !x.year) return;
      (stadfestMap[x.fyrirtaeki_id] = stadfestMap[x.fyrirtaeki_id] || new Set()).add(+x.year);
    });
    // 25.09.2026 (Agnar: „afhverju er þetta grátt" + „⚠ vistaðist ekki" á Hlíðasmára 15).
    // Áskriftarkortið geymir TVÖ snið: hlut með unit_count/inspect_month/notes, og eldra
    // berskjaldað `true`. Sían hér tók aðeins hluti, svo boolean-færslurnar duttu ÚT —
    // 2 af 28 (188 Húsfélagið Hlíðasmára 15, 585 JM Veitingar). Þær urðu því „Ekki á
    // áskriftarlista", gráar, OG vista() neitaði að vista nótuna á þær (utan_lista).
    // Tómt snið er gilt snið: `true` merkir á listanum, bara án talna.
    const aLista = {};
    Object.keys(kort).forEach(k => {
      const v = kort[k]; if (!v) return;
      aLista[+k] = (typeof v === 'object') ? v : { co_id: +k };
    });
    const ids = [...new Set(docs.map(d => +d.fyrirtaeki_id).concat(Object.keys(aLista).map(Number)).filter(Boolean))];
    const cos = [];
    for (let i = 0; i < ids.length; i += 300) {
      const r = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,postnumer,er_i_thjonustu').in('id', ids.slice(i, i + 300)).is('deleted_at', null);   // 29.12.2026: fjarlægð félög (Three sisters) stóðu á listanum og opnuðust ekki
      if (r.error) throw r.error; cos.push(...(r.data || []));
    }
    const rows = cos.map(c => {
      const a = aLista[c.id] || null;
      const min = docs.filter(d => +d.fyrirtaeki_id === c.id).map(d => ({ d, u: reportUrl(d) })).filter(x => x.u && x.d.year);
      const arSlod = {}; min.forEach(x => { arSlod[+x.d.year] = x.u; });
      const dags = min.map(x => x.d.doc_date).filter(erDags).sort();
      const iAr = min.filter(x => +x.d.year === arNu).map(x => x.d.doc_date).filter(erDags).sort().pop() || (arSlod[arNu] ? arNu + '-01-01' : null);
      const dr = drog.find(x => +x.fyrirtaeki_id === c.id) || null;
      const rk = reikn.filter(x => +x.fyrirtaeki_id === c.id && !x.is_duplicate)[0] || null;
      const sl = solur.filter(x => +x.customer_id === c.id && !x.is_credit && x.status === 'final' && String(x.created_at || '').slice(0, 4) === String(arNu))[0] || null;
      const n = a && +a.unit_count ? +a.unit_count : 0;
      const vk = virdiKerfis(c.id);
      return {
        kerfi_id: c.id, fyrirtaeki_id: c.id, nafn: c.nafn || '', kennitala: c.kennitala || '', heimilisfang: c.heimilisfang || '', postnumer: c.postnumer || '',
        heiti: 'Brunaviðvörunarkerfi', tegund: n ? n + (n === 1 ? ' eining' : ' einingar') : '',
        skodunarmanudur: a && +a.inspect_month >= 1 && +a.inspect_month <= 12 ? +a.inspect_month : null,
        nota: (a && a.notes) || '', i_thjonustu: !!a, utan_lista: !a, i_arsskodun: !!c.er_i_thjonustu, ar_nu: arNu,
        fyrri_adili: null, fyrri_skodun: null,
        sidast_okkar: dags.length ? dags[dags.length - 1] : (a && erDags(a.last_inspected) ? String(a.last_inspected).slice(0, 10) : null),
        ar_med_skyrslu: Object.keys(arSlod).map(Number).sort(), ar_slod: arSlod,
        skodun_id: dr ? dr.id : null, skodun_status: dr ? dr.status : (iAr ? 'final' : null),
        // „Í vinnslu"-hakið (385): in_progress_year = árið sem merkt var, -1 = handvirkt slökkt (sama regla og 153)
        merkt_vinnsla: !!(a && (window.Ar && Ar.iVinnslu ? Ar.iVinnslu(a.in_progress_year, Math.max(0, +String(a.last_inspected || '').slice(0, 4) || 0, ...Object.keys(arSlod).map(Number))) : +a.in_progress_year === arNu)),
        skodad_at: iAr || (dr && dr.status === 'final' ? dr.updated_at : null), skyrsla_at: iAr, send_at: null,
        reikningur_at: rk ? (rk.doc_date || arNu + '-01-01') : sl ? sl.created_at : null,
        // 11.12.2026: ALLIR reikningar ársins (sama tala og virðið), ekki aðeins sá fyrsti — samtalan neðst stemmir þá við Virði-spjaldið
        // 16.12.2026 (Agnar, skjáskot af „–“ í Reikningur-dálkinum: „ég vill sjá einhverjar tölur þarna, annaðhvort það sem
        // stendur núna í skýrslunni sem er ósend … upphæð síðasta árs, eða það sem stendur í áætlaðar tekjur"): vk (virdiKerfis,
        // að ofan) reiknar NÁKVÆMLEGA þessa þrjá valkosti í röð (handvirk áætlun → síðasti reikningur fyrra árs → drög
        // óskilaðrar skýrslu) þegar raunreikningur ársins vantar — en dálkurinn notaði hana AÐEINS fyrir heimild 'raun' og
        // féll annars í eigin (þrengri) rk/sl-athugun, sem henti burt áætluninni sem vk hafði þegar fundið. Notar nú vk.virdi
        // í öllum tilvikum — sama tala og Virði-spjaldið sýnir (virdi/virdi_heimild hér fyrir neðan), engin sér rök tvítekin.
        verd_fast: vk.virdi,
        einingar: einMap[c.id] ? einMap[c.id].n : (n || null), einingar_ar: einMap[c.id] ? einMap[c.id].year : null, einingar_askrift: n || null,
        // 16.12.2026: þrjú ný merki per ár fyrir árs-pillurnar (385 arHtml3) — nemur (bunadur-tala úr skýrslu ársins),
        // hvaða ár bera reikning, og hvaða ár eru „staðfest par" í document_pairs. Aðeins brunaskra-flokkurinn sendir
        // þessi svo slökkvikerfi/úðakerfi (sem lesa ekki ar_nemur) haldi gömlu einnar-peru pillunni óbreyttri.
        ar_nemur: nemurByYear(c.id), ar_med_reikningur: arMedReikningur(c.id), ar_stadfest: [...(stadfestMap[c.id] || [])],
        kostnadur: {}, virdi: vk.virdi, virdi_heimild: vk.heimild
      };
    });
    _saekjaRows = rows;
    _saekjaAt = Date.now();
    // Virði brunakerfisþjónustu ársins: kerfin á áskriftarlistanum (sama og „Kerfi í þjónustu" í 385), búið = skoðað á árinu
    // (sama regla og „Skoðað"-talan í 385). Reiknað hér, ekki í 418, svo Yfirsýnin fái töluna líka þegar síðan er opnuð í síma.
    try {
      const virk = rows.filter(r => r.i_thjonustu), buidR = virk.filter(r => r.skodad_at || r.skyrsla_at);
      const sum = rr => rr.reduce((t, r) => t + (r.virdi != null ? +r.virdi || 0 : 0), 0);
      const total = sum(virk), buid = sum(buidR);
      _virdi = {
        ar: arNu, total, buid, kerfi: virk.length, buidKerfi: buidR.length, eftirKerfi: virk.length - buidR.length,
        raunN: virk.filter(r => r.virdi_heimild === 'raun').length, aaetlunN: virk.filter(r => r.virdi_heimild === 'aaetlun').length,
        handvirkN: virk.filter(r => r.virdi_heimild === 'handvirk').length, drogN: virk.filter(r => r.virdi_heimild === 'drog').length,
        vantar: virk.filter(r => r.virdi == null).length,
        raunKr: virk.filter(r => r.virdi_heimild === 'raun').reduce((t, r) => t + (+r.virdi || 0), 0)
      };
      if (window.YfirsynRond && YfirsynRond.geymaBru) YfirsynRond.geymaBru(_virdi);
    } catch (e) { try { console.warn('[388] virði féll', e && e.message); } catch (_) {} }
    return rows;
  }

  // nota / skodunarmanudur → notes / inspect_month á EINU fyrirtæki. save() skilar true/false og kastar ekki
  // (85-app-settings) — svarið er lesið OG gildið lesið til baka. Djúp-sameiningin getur ekki eytt lyklum,
  // svo tómt er skrifað sem '' / 0, aldrei delete.
  async function vista(rod, patch) {
    _saekjaAt = 0; _saekjaRows = null;
    const AS = window.AppSettings;
    if (!AS || !AS.save || !AS.path) return { ok: false, villa: 'Stillingageymslan (AppSettings) er ekki hlaðin' };
    if (!rod) return { ok: false, villa: 'Röðin fannst ekki' };
    if (rod.utan_lista) return { ok: false, villa: 'Fyrirtækið er ekki á áskriftarlista brunakerfa — bættu því við í „Brunakerfisþjónusta" fyrst' };
    const fid = String(rod.fyrirtaeki_id), sent = {};
    // Sé færslan enn í eldra `true`-sniðinu þarf skrifið að reisa hlutinn, annars
    // ætti djúp-sameiningin við skalara og staðfestingarlesturinn neðar félli.
    const fyrir = (AS.path('brunakerfi_customers') || {})[fid];
    if (fyrir != null && typeof fyrir !== 'object') sent.co_id = +rod.fyrirtaeki_id;
    if ('nota' in patch) sent.notes = patch.nota == null ? '' : String(patch.nota);
    if ('skodunarmanudur' in patch) sent.inspect_month = +patch.skodunarmanudur || 0;
    // co_id eitt og sér er ekki breyting — aðeins snið-uppfærsla.
    if (!Object.keys(sent).filter(k => k !== 'co_id').length) return { ok: false, villa: 'Ekkert til að vista' };
    const svar = await AS.save({ brunakerfi_customers: { [fid]: sent } });
    if (svar === false) return { ok: false, villa: 'Vistun stillinga mistókst (save skilaði false)' };
    const nu = (AS.path('brunakerfi_customers') || {})[fid] || {};
    const stemmir = Object.keys(sent).every(k => String(nu[k] == null ? '' : nu[k]) === String(sent[k]));
    if (!stemmir) { try { console.warn('[388] vistun stemmdi ekki', { fid: fid, sent: sent, nu: nu }); } catch (_) {} }
    return stemmir ? { ok: true } : { ok: false, villa: 'Gildið í stillingunum stemmir ekki við það sem var sent' };
  }

  // „Í vinnslu"-hakið (02.10.2026) → brunakerfi_customers[fid].in_progress_year á EINU fyrirtæki, lesið til baka.
  async function merkjaVinnslu(rod, on) {
    _saekjaAt = 0; _saekjaRows = null;
    const AS = window.AppSettings;
    if (!AS || !AS.save || !AS.path) return { ok: false, villa: 'Stillingageymslan (AppSettings) er ekki hlaðin' };
    if (!rod || rod.utan_lista) return { ok: false, villa: 'Fyrirtækið er ekki á áskriftarlista brunakerfa' };
    const fid = String(rod.fyrirtaeki_id), gildi = on ? +rod.ar_nu : -1, sent = { in_progress_year: gildi };
    const fyrir = (AS.path('brunakerfi_customers') || {})[fid];
    if (fyrir != null && typeof fyrir !== 'object') sent.co_id = +rod.fyrirtaeki_id;
    const svar = await AS.save({ brunakerfi_customers: { [fid]: sent } });
    if (svar === false) return { ok: false, villa: 'Vistun stillinga mistókst (save skilaði false)' };
    const nu = (AS.path('brunakerfi_customers') || {})[fid] || {};
    return +nu.in_progress_year === gildi ? { ok: true } : { ok: false, villa: 'Gildið í stillingunum stemmir ekki við það sem var sent' };
  }

  function opna(rod) {
    const fid = +rod.fyrirtaeki_id;
    // Prófíllinn efst eins og í hinum flokkunum: 386 hýsir vinnusíðuna undir 🚨-flipanum.
    if (window.SlokkvikerfiSkyrsla && window._openCompanySafe) {
      window.__slokkvikerfiOpna = { fid, flipi: 'bru', at: Date.now() };
      return window._openCompanySafe(fid);
    }
    if (window.BrunakerfiFyrirtaeki && BrunakerfiFyrirtaeki.open) {   // vinnusíðan úr 274 (yfirlag; lokast ofan af þessari síðu)
      BrunakerfiFyrirtaeki.open(fid);
      // 274 endurhleður aðeins gamla yfirlitið (272) við lokun — þessi síða hlustar sjálf eftir því að yfirlagið
      // sé falið og sækir þá nýja stöðu (ný skýrsla / reikningsdrög geta hafa orðið til þar inni).
      setTimeout(() => {
        const ov = document.getElementById('_bkc-overlay'); if (!ov) return;
        const mo = new MutationObserver(() => {
          if (ov.style.display === 'none') { mo.disconnect(); try { if (window.BrunakerfiSkra) BrunakerfiSkra.reload(); } catch (_) {} }
        });
        mo.observe(ov, { attributes: true, attributeFilter: ['style'] });
      }, 600);
      return;
    }
    if (window._openCompanySafe) window._openCompanySafe(fid);
  }

  // 418 (Virði brunakerfisþjónustu) les raðirnar héðan — sama sókn og taflan, ekkert sótt tvisvar.
  // endurreikna: 560 kallar eftir að áætlun er vistuð, svo virðið (og yfirsyn_bru á Yfirsýninni) fylgi strax.
  window.BrunakerfiSkraGogn = { rows: () => _saekjaRows, virdi: () => _virdi, endurreikna: () => { _saekjaAt = 0; _saekjaRows = null; return saekja(); } };

  function boot() {
    if (!window.Thjonustuskra || !Thjonustuskra.buaTil) { setTimeout(boot, 300); return; }
    window.BrunakerfiSkra = Thjonustuskra.buaTil({
      key: 'brunaskra', titill: 'Brunakerfis skoðun', takn: '', navEftir: 'brunayfirlit',
      rodTakki: r => (window.ThjSamningur ? ThjSamningur.takki(r.fyrirtaeki_id, 'brk') : ''),
      saekja, vista, opna, merkjaVinnslu, nytt: false, felaSjalfgefid: false, verdHaus: 'Reikningur', verdVsk: 'm. vsk', verdTomt: '—', verdKpi: false, einingar: true,
      skref: [['skodad_at', 'Skoðað'], ['skyrsla_at', 'Skýrsla'], ['reikningur_at', 'Reikningur']],
      tomt: 'Ekkert fyrirtæki er á áskriftarlista brunakerfa og engin brunakerfisskýrsla fannst.'
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  console.log('[patch-388] Brunakerfis skoðun (millistykki) installed');
})();
/* === END BRUNAKERFIS SKOÐUN === */
