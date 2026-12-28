/* === REPORT FACTS SYNC v1 (2026-07-16) ===
 *
 * Kerfislæg lagfæring (samþykkt af Agnari): þegar úttektarskýrsla er búin til
 * í appinu (patch 168 — líka flæðið á eftir „✓ Klára heimsókn", patch 165, sem
 * býr skýrsluna til gegnum 168) flæða tækjatölurnar BEINT inn í kerfið.
 * Áður var app-gerða skýrslan aðeins vistuð sem Supabase-bucket viðhengi og
 * facts-pípan las bara Drive-PDF — prófílar/listar héldu gömlum tölum
 * (Grillvagninn: 7 tæki í kerfinu, 21 í ferskri skýrslu).
 *
 * window.ReportFactsSync.sync(coId, counts, dateInfo) gerir, best-effort
 * (villa má ALDREI stöðva vistun skýrslunnar — ALLTAF LEYFA VISTUN):
 *   1. Upsert `arsskodun_report_facts` (PK fyrirtaeki_id) með 9-bucket
 *      equipment jsonb — aldrei niðurfærsla (nýtt report_year >= núverandi).
 *   2. Samræmir `uttaeki` við skýrslutölurnar (INSERT vantar sem AER-raðir,
 *      DELETE aðeins AER-umframraðir sem eru ekki 'loaned'/í verkstæðisferli).
 *   3. Uppfærir arsskodun_customers blobbið (last_year_inspected +
 *      inspect_month) gegnum AppSettings deep-merge — handvirkar yfirskriftir
 *      (inspect_month_manual / equipment_manual) vinna áfram.
 *   4. Skráir eina röð í override_log (field 'report_sync') svo rekjanlegt sé.
 *
 * computePlan() er HREINT fall (engin DB) svo hægt sé að einingaprófa
 * samræmingar-planið í node: (núverandi raðir + skýrslutölur) → {inserts, deleteIds}.
 */
(() => {
  if (window.__reportFactsSyncInstalled) return;
  window.__reportFactsSyncInstalled = true;

  const STORAGE_KEY = 'arsskodun_customers';

  // 9-bucket orðaforðinn (sami og patch 153 eq-ritillinn + arsskodun_report_facts).
  const BUCKETS = ['lettvatn', 'duft2', 'duft6_12', 'co2_2', 'co2_5',
                   'brunaslongur', 'reykskynjarar', 'eldvarnarteppi', 'annad'];

  // Patch 168 notar sína eigin lykla — varpað yfir í buckets.
  const KEY_168 = {
    lettvatn: 'lettvatn', duft_small: 'duft2', duft_big: 'duft6_12',
    co2_small: 'co2_2', co2_big: 'co2_5', slang: 'brunaslongur',
    reyk: 'reykskynjarar', teppi: 'eldvarnarteppi'
  };

  // Bucket → (type, size) fyrir NÝJAR uttaeki-raðir. annad er ALDREI snert.
  const BUCKET_ROW = {
    lettvatn:       { type: 'Léttvatn',       size: '6 L' },
    duft6_12:       { type: 'ABC Duft',       size: '6 kg' },
    duft2:          { type: 'ABC Duft',       size: '2 kg' },
    co2_5:          { type: 'CO2',            size: '5 kg' },
    co2_2:          { type: 'CO2',            size: '2 kg' },
    brunaslongur:   { type: 'Brunaslanga',    size: null },
    reykskynjarar:  { type: 'Reykskynjari',   size: null },
    eldvarnarteppi: { type: 'Eldvarnarteppi', size: null }
  };
  const RECON_BUCKETS = Object.keys(BUCKET_ROW); // 8 — annad utan samræmingar

  // Normalisera counts: tekur bæði 168-lykla og bucket-lykla; 'x'/null/'' → 0.
  function normalizeCounts(counts) {
    const out = {};
    BUCKETS.forEach(b => { out[b] = 0; });
    Object.keys(counts || {}).forEach(k => {
      const b = KEY_168[k] || (BUCKETS.indexOf(k) >= 0 ? k : null);
      if (!b) return;
      const raw = counts[k];
      const n = (raw === 'x' || raw == null || raw === '') ? 0 : parseInt(raw, 10);
      out[b] += (isNaN(n) || n < 0) ? 0 : n;
    });
    return out;
  }

  // Sama flokkun og 153/168 (categoryOf/categorize) — röð skiptir máli
  // (Eldvarnarteppi ber 'eldvarn' svo teppi er prófað á undan almennu eldvarn).
  function bucketOf(u) {
    const t = String((u && u.type) || '').toLowerCase();
    const s = String((u && u.size) || '').toLowerCase();
    const sizeNum = parseFloat(s.replace(',', '.')) || 0;
    if (/léttv|lettv|abf|froð|frod/.test(t)) return 'lettvatn';
    if (/\bduft\b|\babc\b|\bpfc\b/.test(t)) return sizeNum <= 3 ? 'duft2' : 'duft6_12';
    if (/co2|co₂|co_?2|kolsyr|kolsýr/.test(t)) return sizeNum <= 3 ? 'co2_2' : 'co2_5';
    // Slönguskápur telst með brunaslöngum (spec 2026-07-16).
    if (/brunaslang|brunaslöng|brunaslong|slang|slöng|hose/.test(t)) return 'brunaslongur';
    if (/reykskynj|smoke/.test(t)) return 'reykskynjarar';
    if (/teppi|blanket|eldvarn/.test(t)) return 'eldvarnarteppi';
    return 'annad';
  }

  // Sömu „ekki-í-notkun" stöður og 168 fetchUnits — þær teljast ekki með.
  function normStatus(st) {
    const c = String(st == null ? '' : st).toLowerCase();
    if (c === 'onytt' || c === 'ónýtt') return 'onytt';
    if (/geymsl/.test(c)) return 'geymsla';
    if (c === 'urelt' || c === 'úrelt') return 'urelt';
    if (/vinnsl/.test(c)) return 'i_vinnslu';
    return c || 'active';
  }
  const NONBILL = { onytt: 1, geymsla: 1, urelt: 1, i_vinnslu: 1 };

  function serialFor(dateIso, coId, bucket, n) {
    const d = String(dateIso || '').replace(/-/g, '').slice(2, 8) || '000000';
    return 'AER' + d + '-' + coId + '-' + bucket + '-' + n;
  }

  // ── HREINT samræmingar-plan (einingaprófanlegt) ──────────────────────────
  // rows: núverandi uttaeki-raðir félagsins ({id,serial,type,size,status,custody_status})
  // bucketCounts: normaliseraðar skýrslutölur. opts: {coId, client, dateIso, nextIso, year}
  // → { inserts:[uttaeki-röð...], deleteIds:[id...], detail:{bucket:{have,want,add,del}} }
  function computePlan(rows, bucketCounts, opts) {
    const o = opts || {};
    const byBucket = {};
    RECON_BUCKETS.forEach(b => { byBucket[b] = []; });
    (rows || []).forEach(u => {
      if (NONBILL[normStatus(u.status)]) return;
      const b = bucketOf(u);
      if (byBucket[b]) byBucket[b].push(u); // annad → hunsað
    });
    const inserts = [], deleteIds = [], detail = {};
    RECON_BUCKETS.forEach(b => {
      const have = byBucket[b].length;
      const want = Math.max(0, +bucketCounts[b] || 0);
      let add = 0, del = 0;
      if (want > have) {
        add = want - have;
        const spec = BUCKET_ROW[b];
        for (let i = 1; i <= add; i++) {
          inserts.push({
            serial: serialFor(o.dateIso, o.coId, b, have + i),
            type: spec.type, size: spec.size,
            // 2026-09-08: raðirnar báru AÐEINS nafnið. Nýtt tæki varð þar með
            // munaðarlaust (fyrirtaeki_id NULL) og hvarf úr hverri talningu sem
            // telur á auðkenni — sama gat og audit-fk-join ver.
            fyrirtaeki_id: o.coId,
            client: o.client, location: '',
            status: 'active',
            last_insp: o.dateIso, next_insp: o.nextIso,
            notes: 'Auto: samræmt við úttektarskýrslu ' + (o.year || '')
          });
        }
      } else if (have > want) {
        // Eyðum AÐEINS AER-sjálfgerðum umframröðum sem eru ekki á verkstæði
        // (status 'loaned' / custody_status sett) — og aldrei niður fyrir want.
        const candidates = byBucket[b].filter(u =>
          /^AER/.test(String(u.serial || '')) &&
          normStatus(u.status) !== 'loaned' &&
          u.custody_status == null);
        del = Math.min(have - want, candidates.length);
        for (let i = 0; i < del; i++) deleteIds.push(candidates[i].id);
      }
      detail[b] = { have, want, add, del };
    });
    return { inserts, deleteIds, detail };
  }

  function isoPlus1y(iso) {
    const d = new Date(iso);
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  }

  // ── Aðal-inngangur: kallað úr patch 168 eftir að skýrsla er vistuð ───────
  // counts = ctx.counts úr 168 (168-lyklar) eða bucket-lyklar.
  // dateInfo = { year, month(1-12) }.
  async function sync(coId, counts, dateInfo) {
    const summary = { facts: false, inserts: 0, deletes: 0, blob: false, skipped: null };
    try {
      const sb = window.DB && window.DB.sb;
      if (!sb || !coId) return summary;
      const now = new Date();
      const year = Math.max(2000, +(dateInfo && dateInfo.year) || now.getFullYear());
      let month = +(dateInfo && dateInfo.month) || (now.getMonth() + 1);
      if (month < 1 || month > 12) month = now.getMonth() + 1;
      // Skýrsludagur: í dag ef yfirstandandi mánuður, annars 1. dags mánaðarins.
      const cm = (now.getFullYear() === year && (now.getMonth() + 1) === month);
      const dateIso = cm ? now.toISOString().slice(0, 10)
        : year + '-' + String(month).padStart(2, '0') + '-01';
      const eq = normalizeCounts(counts);

      // 1. arsskodun_report_facts — les fyrst, aldrei niðurfærsla.
      // 18.09.2026 (óskoðaður lestur → rangt skrif): .select() kastar ekki, svo
      // brostin fyrirspurn skilaði `data:null` sem las nákvæmlega eins og „engin
      // facts-röð er til". Þá duttu BÁÐAR varnirnar hér að neðan þegjandi úr
      // sambandi: niðurfærslu-vörnin (eldri skýrsla mátti þá yfirskrifa nýrri) og
      // `annad`-yfirfærslan — og `annad` lifir HVERGI nema í þessari röð, því
      // 168-skýrslan býr það ekki til, svo upsert ofan í misheppnaðan lestur
      // hefði núllað það endanlega. Villan er nú munuð og skrifinu sleppt.
      let existingFacts = null, factsLesVilla = null;
      try {
        const r = await sb.from('arsskodun_report_facts')
          .select('fyrirtaeki_id,report_year,inspect_month,equipment,total_devices')
          .eq('fyrirtaeki_id', coId).maybeSingle();
        if (r && r.error) factsLesVilla = r.error;
        else existingFacts = (r && r.data) || null;
      } catch (e) { factsLesVilla = e; }
      if (existingFacts && +existingFacts.report_year > year) {
        // Eldri skýrsla en það sem þegar er skráð — snertum EKKERT.
        summary.skipped = 'older_report';
        return summary;
      }
      // annad kemur ekki úr 168-skýrslunni — höldum fyrra facts-gildi.
      if (existingFacts && existingFacts.equipment && +existingFacts.equipment.annad > 0 && !eq.annad) {
        eq.annad = +existingFacts.equipment.annad;
      }
      const total = BUCKETS.reduce((s, b) => s + (+eq[b] || 0), 0);
      // 18.09.2026: `summary.facts` fór hvergi nema í console.log — sync() er
      // fire-and-forget úr 168 og enginn les skilagildið. Mistækist þetta skrif
      // hélt kerfið því ÁFRAM gömlu tækjatölunum (Ársskoðun, prófíll, listar,
      // reikningsgrunnur) á meðan skýrslan sem notandinn var að vista sýndi þær
      // nýju — og ekkert sagði frá. Vistun skýrslunnar má aldrei stöðvast, svo
      // hér er sagt frá án þess að grípa fram fyrir hendurnar á neinu.
      if (factsLesVilla) {
        summary.skipped = summary.skipped || 'facts_lestur_brast';
        const m = String((factsLesVilla && factsLesVilla.message) || factsLesVilla).slice(0, 160);
        console.warn('[270] arsskodun_report_facts lestur brást — tækjatölur EKKI skrifaðar (vörn gegn niðurfærslu):', m);
        try { if (window.logProblem) window.logProblem('report_facts_lestur_brast', 'co ' + coId + ' ár ' + year + ': ' + m); } catch (_) {}
        try {
          if (window.Toast && Toast.show) Toast.show('⚠ Náði ekki að lesa fyrri tækjatölur — tölur skýrslunnar (' + year + ') fóru EKKI inn í kerfið. Skýrslan sjálf er vistuð; opnaðu hana og vistaðu aftur.');
        } catch (_) {}
      } else {
        try {
          const up = await sb.from('arsskodun_report_facts').upsert({
            fyrirtaeki_id: coId,
            report_year: year,
            inspect_month: month,
            total_devices: total,
            parse_ok: true,
            equipment: eq
          }, { onConflict: 'fyrirtaeki_id' });
          if (up && up.error) throw up.error;
          summary.facts = true;
        } catch (e) {
          summary.facts = false;
          const m = String((e && e.message) || e).slice(0, 160);
          console.warn('[270] arsskodun_report_facts upsert brást:', m);
          try { if (window.logProblem) window.logProblem('report_facts_upsert_failed', 'co ' + coId + ' ár ' + year + ': ' + m); } catch (_) {}
          try {
            if (window.Toast && Toast.show) Toast.show('⚠ Tækjatölur skýrslunnar (' + year + ') vistuðust EKKI í kerfið — það sýnir áfram eldri tölur. Skýrslan sjálf er vistuð; opnaðu hana og vistaðu aftur.');
          } catch (_) {}
        }
      }

      // 2. Samræma uttaeki.
      // 2026-09-08: taldi ÁÐUR aðeins á `client = fyrirtaeki.nafn`. Nafnið getur
      // verið staðnað (endurnefnt félag, eða tæki stofnað með gamla nafninu í
      // minni — mælt á fid 1570 sama dag). Þá vantaldist `have`, og þetta fall
      // BJÓ TIL tæki fyrir mismuninn: sjálfvirk tvítök. Talið er nú á
      // `fyrirtaeki_id` og nafnið er AÐEINS varaleið fyrir raðir sem bera engan
      // fyrirtaeki_id — svo systkinastaður með sama nafni dragist aldrei inn.
      let oldTotal = null;
      try {
        // 18.09.2026 (vörður lestur→innsetning): ÞESSI lestur er saklaus — bregðist
        // hann verður `nafn` tómt og allur samræmingar-kaflinn (líka .insert hér
        // fyrir neðan) er hoppaður yfir, svo engin röð verður til. Lesturinn sem
        // gat búið til tvítök er `saekja()` rétt fyrir neðan.
        const c = await sb.from('fyrirtaeki').select('id,nafn').eq('id', coId).maybeSingle();
        const nafn = c && c.data && c.data.nafn;
        if (nafn) {
          const VELJA = 'id,serial,type,size,status,custody_status,fyrirtaeki_id';
          const saekja = async (byggja) => {
            let ut = [], from = 0; const page = 1000;
            while (true) {
              const r = await byggja().range(from, from + page - 1);
              // 18.09.2026: hér stóð `if (r.error || !r.data) break;`. Brostin
              // fyrirspurn skilaði því TÓMUM lista sem las eins og „félagið á engin
              // tæki" — computePlan bjó þá til nýtt tæki fyrir HVERT tæki í
              // skýrslunni: fullkomið tvítak á tækjaskránni og tvítekin lína á
              // reikningi (tæki eru FJÖLDI). Villan stöðvar nú samræminguna.
              if (r.error) throw r.error;
              if (!r.data) break;
              ut = ut.concat(r.data);
              if (r.data.length < page) break;
              from += page;
            }
            return ut;
          };
          const medId = await saekja(() => sb.from('uttaeki').select(VELJA).eq('fyrirtaeki_id', coId));
          const munadarlaus = await saekja(() => sb.from('uttaeki').select(VELJA).eq('client', nafn).is('fyrirtaeki_id', null));
          const seen = new Set(medId.map(u => u.id));
          let rows = medId.concat(munadarlaus.filter(u => !seen.has(u.id)));
          oldTotal = rows.filter(u => !NONBILL[normStatus(u.status)]).length;
          const plan = computePlan(rows, eq, {
            coId, client: nafn, dateIso, nextIso: isoPlus1y(dateIso), year
          });
          if (plan.inserts.length) {
            const ins = await sb.from('uttaeki').insert(plan.inserts);
            if (!ins.error) summary.inserts = plan.inserts.length;
            // 21.09.2026 (úttekt): ins.error / del.error voru lesin en þeim HENT — tækja-
            // skráin stemmdi þá ekki við skýrsluna og það sást hvergi. Nú skráð og sagt
            // frá með sama mynstri og facts-upsert hér að ofan. Ekki kastað: override_log
            // og vistun skýrslunnar halda áfram (ALLTAF LEYFA VISTUN).
            else {
              const m = String(ins.error.message || ins.error).slice(0, 160);
              console.warn('[270] uttaeki insert brást:', m);
              try { if (window.logProblem) window.logProblem('report_sync_uttaeki_insert_failed', 'co ' + coId + ' ár ' + year + ' (' + plan.inserts.length + ' tæki): ' + m); } catch (_) {}
              try { if (window.Toast && Toast.show) Toast.show('⚠ ' + plan.inserts.length + ' tæki úr skýrslunni (' + year + ') bættust EKKI í tækjaskrána. Skýrslan sjálf er vistuð; opnaðu hana og vistaðu aftur.'); } catch (_) {}
            }
          }
          if (plan.deleteIds.length) {
            const del = await sb.from('uttaeki').delete().in('id', plan.deleteIds);
            if (!del.error) summary.deletes = plan.deleteIds.length;
            else {
              const m = String(del.error.message || del.error).slice(0, 160);
              console.warn('[270] uttaeki delete brást:', m);
              try { if (window.logProblem) window.logProblem('report_sync_uttaeki_delete_failed', 'co ' + coId + ' ár ' + year + ' (' + plan.deleteIds.length + ' tæki): ' + m); } catch (_) {}
              try { if (window.Toast && Toast.show) Toast.show('⚠ ' + plan.deleteIds.length + ' umframtæki (' + year + ') fóru EKKI úr tækjaskránni — hún sýnir áfram fleiri tæki en skýrslan. Skýrslan sjálf er vistuð; opnaðu hana og vistaðu aftur.'); } catch (_) {}
            }
          }
        }
        // 4. override_log — ein rekjanleikaröð (best-effort).
        // 17.09.2026: „best-effort" stendur og ENGIN skilaboð fara til notandans
        // — þessi röð er SAGAN, ekki staðan; tækjaskráin sjálf er þegar vistuð
        // hér að ofan og engin tala verður röng þótt línan vanti. En .insert()
        // kastar ekki, svo catch-ið var dautt: villan er nú lesin og skráð, því
        // rekjanleikinn er einmitt það sem maður saknar eftir á.
        const ol = await sb.from('override_log').insert({
          co_id: coId,
          co_nafn: (c && c.data && c.data.nafn) || null,
          field: 'report_sync',
          old_value: oldTotal == null ? null : String(oldTotal),
          new_value: String(total),
          page: 'uttekt'
        });
        if (ol && ol.error) {
          console.warn('[270] override_log', ol.error);
          try { if (window.logProblem) window.logProblem('report_sync_override_log_failed', 'co ' + coId + ': ' + String(ol.error.message || ol.error).slice(0, 160)); } catch (_) {}
        }
      } catch (e) {
        // 18.09.2026: lestrarvilla hér þýðir „ég veit ekki hvaða tæki eru til" —
        // ekki „engin tæki til". Samræmingunni er því sleppt (engin röð búin til)
        // og það skráð; annars sæist hvergi að tækjaskráin var ekki uppfærð.
        // Vistun skýrslunnar heldur áfram eins og áður (ALLTAF LEYFA VISTUN).
        summary.skipped = summary.skipped || 'uttaeki_lestur_brast';
        console.warn('[270] uttaeki-samræming stöðvuð:', (e && e.message) || e);
        try { if (window.logProblem) window.logProblem('report_sync_uttaeki_read_failed', 'co ' + coId + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }

      // 3. arsskodun_customers blob — deep-merge (sama race-örugga mynstur og
      //    153 ⚡-ritlarnir). Handvirkar yfirskriftir vinna áfram.
      try {
        if (window.AppSettings && AppSettings.save) {
          const arsMap = (AppSettings.path && AppSettings.path(STORAGE_KEY)) || {};
          const rec = arsMap[String(coId)] || {};
          const patch = {};
          const curYr = +rec.last_year_inspected || 0;
          // Áramót (24.12.2026): skýrsla vistuð í janúar á úttekt sem hófst í fyrra lokar henni ekki á nýja árið. Hún bíður reiknings
          // og `maybeComplete` lokar henni þá á árið sem hún hófst (266 verkAr).
          const verk = (window.ArsWorkflow && ArsWorkflow.verkAr) ? ArsWorkflow.verkAr(coId) : now.getFullYear();
          if (verk < now.getFullYear()) summary.verkAr = verk;
          else if (year >= curYr) patch.last_year_inspected = year;
          // inspect_month_manual = handvirk yfirskrift notanda — vinnur alltaf.
          // (equipment_manual varðar tækjatölur í blobbi, sem hér er ekki skrifað í.)
          if (!rec.inspect_month_manual) patch.inspect_month = month;
          if (Object.keys(patch).length) {
            const ok = await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: patch } });
            summary.blob = !!ok;
          }
        }
      } catch (_) {}

      try {
        if (window.CustomerBrief && CustomerBrief.invalidate) CustomerBrief.invalidate(coId);
      } catch (_) {}
      // Skýrsla ársins nývistuð → athuga hvort reikningurinn sé líka kominn og
      // loka þá heimsóknar-hringnum (afhaka bláa ✓, öll skref græn).
      try { await maybeComplete(coId, summary.verkAr || year, { report: true }); } catch (_) {}
      console.log('[report-facts-sync]', coId, summary);
      return summary;
    } catch (e) {
      // Má ALDREI stöðva vistun skýrslunnar.
      console.warn('[report-facts-sync] villa (hunsað):', e && e.message || e);
      return summary;
    }
  }

  // ── maybeComplete (2026-07-16): lokar heimsóknar-hringnum ────────────────
  // Þegar BÆÐI úttektarskýrsla ársins er til OG reikningur ársins er kominn
  // (krafan á Kröfu yfirliti) á staðan á „Fyrirtæki í þjónustu" að fara
  // SJÁLFKRAFA úr bláa „Í vinnslu" hakinu í grænt „Skoðað <ár>":
  //   - last_year_inspected = year (max-vinnur, aldrei lækkað)
  //   - field_inspected_year = 0 (afhakar handvirka ✓-togglinn úr 153)
  //   - steps_<ár> öll fjögur græn (svo ÞjónustuVerkstæði 190 sýnir „Búið")
  // Kallað úr 165 finalizeVisit (hint {invoice:true}) og úr sync() hér að ofan
  // (skýrslu-leiðin, hint {report:true}). Best-effort — stöðvar ALDREI vistun.
  //
  // hasComplete(coId, year, hints) er hreint mat (les aðeins úr köllurum gefnum
  // gögnum) svo það sé einingaprófanlegt í node.
  function hasComplete(rec, atts, year, hints) {
    const h = hints || {};
    const steps = (rec && rec['steps_' + year]) || {};
    function attHas(kind) {
      return (atts || []).some(f => {
        let y = (f.year && String(f.year) !== '0') ? String(f.year) : null;
        if (!y) { const m = String(f.name || '').match(/\b(20[2-3][0-9])\b/); y = m ? m[1] : null; }
        if (y !== String(year)) return false;
        let k = (f.kind === 'skyrsla' || f.kind === 'reikningur') ? f.kind : null;
        if (!k) {
          const n = String(f.name || '').toLowerCase();
          k = /reikning|\br-?\d/.test(n) ? 'reikningur'
            : (/úttekt|uttekt|skýrsl|skyrsl/.test(n) ? 'skyrsla' : null);
        }
        return k === kind;
      });
    }
    const report = !!h.report || !!steps.skyrsla || attHas('skyrsla');
    const invoice = !!h.invoice || !!steps.reikningur || attHas('reikningur');
    return { report, invoice, both: report && invoice };
  }

  async function maybeComplete(coId, year, hints) {
    const out = { report: false, invoice: false, completed: false };
    try {
      if (!coId || !(window.AppSettings && AppSettings.path && AppSettings.save)) return out;
      const curYear = new Date().getFullYear();
      year = +year || curYear;
      const rec = (AppSettings.path(STORAGE_KEY) || {})[String(coId)] || {};
      let atts = [];
      try {
        atts = (window.CompanyAttachments && CompanyAttachments.list &&
                CompanyAttachments.list(coId)) || [];
      } catch (_) {}
      const st = hasComplete(rec, atts, year, hints);
      out.report = st.report; out.invoice = st.invoice;
      const sb = window.DB && window.DB.sb;
      // Skýrslu-hlið: arsskodun_report_facts (sync() skrifar hana) sem vara-sönnun.
      if (!out.report && sb) {
        try {
          const r = await sb.from('arsskodun_report_facts')
            .select('report_year').eq('fyrirtaeki_id', coId).maybeSingle();
          if (r && r.data && +r.data.report_year >= year) out.report = true;
        } catch (_) {}
      }
      // Reiknings-hlið: customer_documents ársins eftir kt (Kröfuyfirlit/Drive-leiðin).
      if (out.report && !out.invoice && sb) {
        try {
          const c = await sb.from('fyrirtaeki').select('kennitala').eq('id', coId).maybeSingle();
          const kt = String((c && c.data && c.data.kennitala) || '').replace(/\D/g, '');
          if (kt.length >= 10) {
            const b = await sb.from('customers_base').select('id').eq('kennitala', kt).limit(5);
            const bIds = ((b && b.data) || []).map(x => x.id);
            if (bIds.length) {
              // Rekstrarfélög (sama base, margir þjónustu-staðir): reikningur
              // VERÐUR að vera bundinn ÞESSUM stað (fyrirtaeki_id=coId) — annars
              // kveikir reikningur eins staðar 'greitt/búið' á ÖLLUM stöðunum og
              // stað sem á eftir að rukka/skoða lítur búinn út. Á stökum stað er
              // base-leitin í lagi (enginn systkinastaður til að ruglast á).
              let multiloc = false;
              try {
                const sc = await sb.from('fyrirtaeki').select('id')
                  .in('customer_base_id', bIds).eq('er_i_thjonustu', true)
                  .is('deleted_at', null).limit(3);
                multiloc = ((sc && sc.data) || []).length > 1;
              } catch (_) {}
              let q = sb.from('customer_documents').select('id')
                .eq('doc_type', 'reikningur').eq('year', year).in('customer_base_id', bIds);
              if (multiloc) q = q.eq('fyrirtaeki_id', coId);
              const d = await q.limit(1);
              if (d && d.data && d.data.length) out.invoice = true;
            }
          }
        } catch (_) {}
      }
      if (!(out.report && out.invoice)) return out;

      // Bæði til → grænt. AÐEINS þessi færsla skrifuð (deep-merge, race-örugg —
      // sama mynstur og 153 _ars-tu-toggle 2026-07-15). Aldrei lækkað; handvirkar
      // yfirskriftir (inspect_month_manual o.fl.) ósnertar.
      const patch = {};
      const curLast = +rec.last_year_inspected || 0;
      if (year > curLast) patch.last_year_inspected = year;
      if (year >= curYear && +rec.field_inspected_year) patch.field_inspected_year = 0;
      if (year === curYear) {
        patch['steps_' + year] = Object.assign({}, rec['steps_' + year] || {},
          { uttekt: true, skyrsla: true, send: true, reikningur: true });
      }
      // Auto-staðfesta tækjalistann (sama skrif og handvirki „✅ Staðfesta lista"
      // takkinn í patch 224: localStorage sk_ut_lock_<coId>). Idempotent —
      // sleppt ef listinn er þegar staðfestur. Afturkræft eins og áður:
      // smellur á græna borðann opnar listann aftur.
      let listAuto = false;
      try {
        const lk = 'sk_ut_lock_' + coId;
        if (localStorage.getItem(lk) !== '1') {
          localStorage.setItem(lk, '1');
          listAuto = true;
          const w = document.querySelector('.ut-list[data-uw-co="' + coId + '"]');
          if (w) w.classList.add('locked');
          // Speglar líka „Tækjalisti staðfestur"-skrefið á ÞjónustuVerkstæðið
          // (190) svo sjálfvirka læsingin sjáist þar eins og handvirk (224).
          try { if (window.UttektTaeki && UttektTaeki.markListiStadfest) UttektTaeki.markListiStadfest(coId, true, year); } catch (_) {}
          if (window.UttektTaeki && UttektTaeki.rerender) UttektTaeki.rerender(coId);
        }
      } catch (_) {}
      if (Object.keys(patch).length) {
        // Skilagildið er vísvitandi ólesið: AppSettings.save ER saveVordud — hún
        // setur misheppnað skrif sjálf í biðröð, segir notandanum frá og reynir
        // aftur. Tvöföld tilkynning hér væri hávaði (18.09.2026).
        await AppSettings.save({ [STORAGE_KEY]: { [String(coId)]: patch } });
        // 18.09.2026: sama og report_sync-röðin ofar í skránni — .insert() kastar
        // ekki, svo catch-ið var dautt og rekjanleikaröðin gat horfið án þess að
        // nokkurs staðar sæist. Staðan sjálf er þegar vistuð hér að ofan, svo
        // ekkert er sagt við notandann; villan fer í annálinn.
        const ol = sb ? await sb.from('override_log').insert({
          co_id: coId, field: 'visit_complete',
          old_value: 'field:' + (+rec.field_inspected_year || 0) + ' last:' + curLast,
          new_value: 'lokid ' + year + ' (skyrsla+reikningur)' +
            (listAuto ? ' + listi_stadfestur_auto' : ''),
          page: 'uttekt'
        }) : null;
        if (ol && ol.error) {
          console.warn('[270] override_log (visit_complete)', ol.error);
          try { if (window.logProblem) window.logProblem('visit_complete_override_log_failed', 'co ' + coId + ' ár ' + year + ': ' + String(ol.error.message || ol.error).slice(0, 160)); } catch (_) {}
        }
        try { if (window.CustomerBrief && CustomerBrief.invalidate) CustomerBrief.invalidate(coId); } catch (_) {}
        console.log('[report-facts-sync] visit complete', coId, year);
      }
      out.completed = true;
      return out;
    } catch (e) {
      console.warn('[report-facts-sync] maybeComplete villa (hunsað):', e && e.message || e);
      return out;
    }
  }

  window.ReportFactsSync = { sync, maybeComplete, hasComplete, computePlan, normalizeCounts, bucketOf,
    _BUCKET_ROW: BUCKET_ROW, _BUCKETS: BUCKETS };
  console.log('[patch-270] Report facts sync installed');
})();
/* === END REPORT FACTS SYNC v1 === */
