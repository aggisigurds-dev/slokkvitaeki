/* === SAMNINGUR UM BRUNAVARNAÞJÓNUSTU (602) — 30.12.2026 ===
   Agnar: „þessi geti tekið yfir flest, en kanski þegar maður ætlar að gera þjónustusamning að komi gluggi með þessum og venjulegum,
   og svona smá tól sem hjálpar manni að gera þjónustusamninginn, og aðlaga eftir þörfum."

   VAL:    BrunavarnaSamningur.velja(fid) — gluggi með nýja samningnum og þeim venjulega (550), og vistuðum samningum félagsins.
   FORMIÐ: opna(fid, formId?) — hakað við búnaðinn, samningurinn sést verða til við hliðina (flipi í síma).
   TÓLIN:  „Finna búnaðinn" les nýjustu brunakerfisskýrslu (brunakerfi_skyrslur), virk tæki (uttaeki) og þjónustur (v_thjonusta_stada) ·
           „Breyta orðalagi" · „Bæta við lið" · „Sækja sérverð félagsins" (578 um 550) · „Sækja PDF" · „Setja á prófíl" (111).
   GÖGN:   app_settings.tilbod_hub, tegund 'bvsamn' (mörg form á félag, hvert með eigið auðkenni). Samningaskráin: thjonustusamningar með
           thjonusta = 'Brunavarnir'; form uppfærir AÐEINS röðina sem það stofnaði sjálft.
   SKJAL:  html(form) er heilt skjal sem stillir þéttleikann sjálft (snida): ein A4-síða ef hægt er, annars færast heilir kaflar á næstu síðu.
           pdfUr(html) teiknar sama skjal í PDF með texta sem má leita í. Prentglugginn (201) prentar það beint.
   SENDIR EKKERT: „Vista og senda" opnar póstgluggann (254, SV-07) um 550. */
(() => {
  if (window.BrunavarnaSamningur) return;

  const TEG = 'bvsamn', KIND = 'bvs', TAFLA = 'Brunavarnir', HEITI = 'Samningur um brunavarnaþjónustu';
  // Agnar 30.12.2026: „Þetta er samt frekar í raun bara heildarsamningsform, á við um allt." NAFN er heiti formsins í viðmótinu
  // (valgluggi, takki, listi); HEITI er titillinn á blaðinu sjálfu og breytist ekki: samningar bera hann sem þegar eru farnir út.
  const NAFN = 'Heildarsamningur';
  const NETFANG = 'slokkvitaeki@brunaholf.is', SIMI = '565-4080', VERKTAKI = 'Brunahólf Slökkvitæki ehf.';
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const UPPSOGN = ['1 mánuður', '2 mánuðir', '3 mánuðir', '6 mánuðir', '12 mánuðir'];

  // Liðirnir: [lykill, heiti, lýsing]. `skra` er heitið í samningaskránni (550 les „Brunaviðvörunarkerfi" sem brunakerfissamning).
  const FLOKKAR = [
    { id: 'brk', heiti: 'Brunakerfisþjónusta', skra: 'Brunaviðvörunarkerfi', d: ['M10.268 21a2 2 0 0 0 3.464 0', 'M22 8c0-2.3-.8-4.3-2-6', 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326', 'M4 2C2.8 3.7 2 5.7 2 8'], lidir: [
      ['stj', 'Stjórnborð', 'Spenna, rásir, brunaboð og viðvörunarljós prófuð'], ['var', 'Varaafl', 'Rafhlöður mældar'], ['bod', 'Boðbúnaður', 'Úthringing prófuð'],
      ['rey', 'Reykskynjarar', 'Virkni prófuð'], ['sto', 'Stokkaskynjarar', 'Virkni prófuð'], ['hit', 'Hitaskynjarar', 'Virkni prófuð'], ['sog', 'Reyksogsstöð', 'Virkni prófuð'],
      ['han', 'Handboðar', 'Virkni prófuð'], ['bjo', 'Bjöllur og sírenur', 'Virkni prófuð og hljóðstyrkur mældur'], ['los', 'Reyklosun', 'Stýring á reyklúgum prófuð'],
      ['afl', 'Hurðaaflæsingar', 'Aflæsing við brunaboð prófuð'], ['seg', 'Segullæsingar', 'Losun við brunaboð prófuð'], ['hse', 'Hurðaseglar', 'Losun við brunaboð prófuð'], ['sty', 'Stýrieiningar', 'Inn- og útgangsmerki prófuð']] },
    { id: 'slk', heiti: 'Slökkvitækjaþjónusta', d: ['M15 6.5V3a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3.5', 'M9 18h8', 'M18 3h-3', 'M11 3a6 6 0 0 0-6 6v11', 'M5 13h4', 'M17 10a4 4 0 0 0-8 0v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2Z'], lidir: [
      ['slt', 'Handslökkvitæki', 'Yfirferð og vottun, hleðsla þegar þarf'], ['slo', 'Brunaslöngur', 'Prófun á fullum þrýstingi og vottun'], ['rsk', 'Stakir reykskynjarar', 'Virkni prófuð'], ['tep', 'Eldvarnateppi', 'Ástand yfirfarið']] },
    { id: 'sti', heiti: 'Stigleiðsla', skra: 'Stigleiðslur', d: ['M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', 'M10 6h4', 'M10 10h4', 'M10 14h4', 'M10 18h4'], lidir: [
      ['sti', 'Inntak, lögn og úttök', 'Ástand, merkingar og aðgengi yfirfarið']],
      tilb: [['s_inn', 'Inntak', 'Merking, skilti, aðgengi, tengi og tæmingarloki'], ['s_log', 'Lögn', 'Ryð, leki, festingar og brunaþétting'], ['s_utt', 'Úttök', 'Hvert úttak yfirfarið og skráð'], ['s_thu', 'Þurr lögn', 'Tóm og tæmd, frostvörn í lagi']] },
    { id: 'uda', heiti: 'Úðakerfi (sprinkler)', skra: 'Úðakerfi', d: ['M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z', 'M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97'], lidir: [
      ['uda', 'Eftirlit og viðhald', 'Kerfið yfirfarið og prófað samkvæmt ÍST EN 12845 og byggingarreglugerð, eftir gerð þess og búnaði']],
      // Sundurliðun: sömu orð og í skoðunarforminu (553 UDA_ATRIDI), svo samningur og skýrsla tali sama mál.
      tilb: [['u_stu', 'Úðastútar', 'Sýnilegt ástand, ekkert hindrar úðadreifingu'], ['u_lag', 'Lagnir og upphengi', 'Ryð, leki, festingar'], ['u_vat', 'Vatnsveita', 'Þrýstingur og rennsli'],
        ['u_lok', 'Lokar', 'Aðallokar opnir, læstir eða vaktaðir'], ['u_vid', 'Viðvörunarbúnaður', 'Vatnsklukka og flæðirofar prófaðir'], ['u_dae', 'Dæla', 'Ræsing, flæði og þrýstingur'],
        ['u_mae', 'Þrýstimælar', 'Lesnir og skráðir'], ['u_fro', 'Frostvörn', 'Hitastig í dæluhúsi og lögnum'], ['u_mer', 'Þjónustubók og merkingar', 'Merkingar, aðgengi og þjónustubók']] },
    { id: 'skv', heiti: 'Slökkvikerfi', skra: 'Slökkvikerfi', d: ['M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z'], lidir: [
      ['skv', 'Kerfi og búnaður', 'Ástand og virkni yfirfarin']],
      tilb: [['k_hyl', 'Slökkvimiðill og hylki', 'Hylkjaþrýstingur, hæðarmæling og þrýstiprófunartími hylkja'], ['k_dre', 'Dreifilögn og stútar', 'Dreifilögn, dreifistútar, tengigrein og festingar'],
        ['k_slo', 'Slöngur og lokar', 'Þrýstislöngur, stýrislöngur og deililokar'], ['k_afh', 'Afhleyping', 'Handvirk og sjálfvirk afhleyping, handboðar og bræðivör'], ['k_sto', 'Stjórnstöð og vöktun', 'Stjórnstöð og fjarvöktun, boð um bruna og bilun']] },
    { id: 'ney', heiti: 'Neyðarlýsing og útljós', d: ['M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5', 'M9 18h6', 'M10 22h4'], lidir: [
      ['ney', 'Neyðarlýsing', 'Virkni og rafhlöður prófaðar'], ['utl', 'Útljós og leiðamerkingar', 'Virkni og sýnileiki yfirfarin']] },
    { id: 'eft', heiti: 'Eldvarnaeftirlit', skra: 'Eldvarnaeftirlit', d: ['M9 2h6v4H9z', 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2', 'M9 14l2 2 4-4'], lidir: [
      ['eft', 'Eftirlit með eldvörnum', 'Eldvarnir hússins yfirfarnar']] }
  ];
  const SKRA_LIDA = { slo: 'Brunaslöngur', tep: 'Eldvarnateppi', ney: 'Neyðarlýsing', utl: 'Útljós / leiðamerkingar' };   // liðir sem eru nefndir einir og sér í samningaskránni

  const alla = F => F.lidir.concat(F.tilb || []);   // hakanlegir liðir flokksins: þeir föstu og sundurliðunin
  // Hök venjulega samningsins (550) → liðir hér. Sérverð félagsins er lesið eftir þeim, og prófið gætir þess að ekkert hak vanti.
  const idar = (fl, an) => alla(FLOKKAR.find(F => F.id === fl)).map(l => l[0]).filter(x => x !== an);
  // Reyklosun ein og sér: sérverðið kallar hana „Brunakerfi / reyklúgur"; samningaskráin (skraning) skrifar áfram „Brunaviðvörunarkerfi" því 550 les það orð.
  const VENJ = { slokkvitaeki: ['slt'], reykskynjarar: ['rsk'], brunaslongur: ['slo'], brunavidvorun: idar('brk', 'los'), slokkvikerfi: idar('skv'), stigleidsla: idar('sti'), udakerfi: idar('uda'),
    neydarlysing: ['ney'], reyklugur: ['los'], utljos: ['utl'], eldvarnaeftirlit: ['eft'] };
  const hokUr = lidir => { const h = {}; Object.keys(VENJ).forEach(k => { h[k] = VENJ[k].some(id => !!(lidir && lidir[id])); }); return h; };
  const TIDNIR = ['Árlega', 'Tvisvar á ári', 'Ársfjórðungslega', 'Mánaðarlega'];   // texti á samningnum; samningaskráin (tidni_man) er ósnert
  const vf = () => (window.TilbodHub && window.TilbodHub.vf) || null;
  // Skjalið án skriftunnar sinnar: forskoðun og PDF kalla sjálf á snida(). Keyrði hún líka þar færðust kaflar af síðu sem var verið að teikna.
  const anSkriftu = t => t.replace(/<script>[\s\S]*<\/script>/, '');
  const SB = () => (window.DB && window.DB.sb) || null;
  const A = () => (window.ThjSamningur && window.ThjSamningur.adstod) || {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = n => String(n).padStart(2, '0');
  const iDag = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const dags = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  const manAr = v => { const m = /^(\d{4})-(\d{2})/.exec(String(v || '')); return m && MAN[+m[2] - 1] ? MAN[+m[2] - 1] + ' ' + m[1] : ''; };
  const kr = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr.';
  const toast = t => { try { vf().toast(t); } catch (_) {} };

  // ───────────────────────────── tilbúin ákvæði ─────────────────────────────
  // Orðalagið er úr eldri samningum (503 og 550). Verð kemur aðeins úr verðlista; annars stendur hornklofi sem verður að fylla út áður en
  // samningurinn fer út. x = { customer, lidir, date, verd(id), visitala }.
  const thoknun = (v, hver) => 'Þóknun ' + (v > 0 ? kr(v) : '[upphæð] kr.') + ' án vsk.' + (hver ? ' hver skoðun.' : '');
  const AKV = [
    { id: 'skodanir', heiti: 'Skoðanir úðakerfis', texti: x => ['Ársfjórðungsskoðun, fjórum sinnum á ári. ' + thoknun(x.verd('sp-q'), true), 'Ársskoðun, einu sinni á ári. ' + thoknun(x.verd('sp-a')),
      'Mánaðarleg skoðun í samræmi við reglur HMS, átta sinnum á ári. Framkvæmd af húseiganda.'].join('\n') },
    { id: 'akstur', heiti: 'Akstur', texti: x => { const v = hokUr(x.lidir).udakerfi ? x.verd('sp-akstur') : null; return 'Akstur við skoðun og prófun, í hvert skipti ' + (v > 0 ? kr(v) : '[upphæð] kr.') + ' án vsk.'; } },
    { id: 'visitala', heiti: 'Byggingarvísitala', texti: x => 'Þóknun er uppfærð miðað við byggingarvísitölu dags. ' + dags(x.date) + '. Byggingarvísitala við undirskrift er ' +
      (x.visitala && x.visitala.texti ? x.visitala.texti + ' stig (' + x.visitala.manudur + ', grunnur 2021 = 100).' : '[gildi] stig.') },
    { id: 'reikn', heiti: 'Reikningar sendir á', texti: x => 'Reikningar skulu sendir á: ' + ([(x.customer || {}).nafn, (x.customer || {}).heimilisfang].map(t => String(t || '').trim()).filter(Boolean).join(', ') || '[nafn og heimilisfang]') + '.' },
    { id: 'lagf', heiti: 'Lagfæringar og skýrsluskil', texti: x => 'Ef þörf er á lagfæringum skal verktaki senda verkkaupa skýrslu yfir það sem þarfnast viðgerðar.' +
      (hokUr(x.lidir).udakerfi ? ' Afrit af skoðunarskýrslu er fært inn á gagnagrunn Slökkviliðs höfuðborgarsvæðisins hverju sinni.' : '') },
    { id: 'frestur', heiti: 'Greiðslufrestur', texti: () => 'Verð án vsk nema annað sé tekið fram. Greiðslufrestur [fjöldi] dagar.' }
  ];
  const akvaediTexti = (id, x) => { const a = AKV.find(y => y.id === id); return a ? a.texti(x || {}) : ''; };
  const baetaVid = (txt, nytt) => { const t = String(txt || '').replace(/\s+$/, ''); return t.indexOf(nytt) >= 0 ? String(txt || '') : (t ? t + '\n' : '') + nytt; };
  // Hornklofi sem enginn fyllti út. Stöðvar PDF, prentun, prófíl og sendingu; Vista er aldrei stöðvuð.
  function ofyllt(o) {
    o = o || {};
    const t = [o.serakvaedi, o.inngangur].concat(o.abyrgd_vt || [], o.abyrgd_vk || [], Object.keys(o.ord || {}).map(k => o.ord[k]), (o.auka || []).reduce((a, x) => a.concat(x.heiti, x.lysing), [])).join('\n');
    return (t.match(/\[[^\[\]\n]{0,60}\]/g) || []).filter((x, i, a) => a.indexOf(x) === i);
  }
  const OFYLLT_TXT = of => 'Fylltu fyrst út það sem stendur í hornklofum: ' + of.join(' ') + '\n\nSkrifaðu rétta gildið í staðinn; klofarnir sjálfir eiga líka að fara. Samningurinn fer ekki út með ófylltum reit. Vista virkar áfram.';
  // Spurt áður en samningur fer út um aðra leið en formið: „Prenta PDF" á listanum í Tilboð & samningar (201 printForm).
  function maUt(f) { const of = ofyllt(f); if (!of.length) return true; window.alert(OFYLLT_TXT(of)); return false; }
  // „Sækja sérverð félagsins" skiptir aðeins út sínum eigin bálki (frá „Verð — skv. samþykktum kjörum" að „(Heimild: sérverð rekstrarfélags …)").
  // Ákvæði og annar texti standa; sé enginn eldri bálkur fer sérverðið fremst. Engu er eytt.
  function setjaServerd(nu, t) {
    const L = String(nu || '').split('\n'), a = L.findIndex(l => /^Verð — skv\. samþykktum kjörum/.test(l)), b = L.findIndex(l => /\(Heimild: sérverð rekstrarfélags/.test(l));
    if (a >= 0 && b >= a) return L.slice(0, a).concat(String(t).split('\n'), L.slice(b + 1)).join('\n').trim();
    const fyrir = String(nu || '').trim(); return t + (fyrir ? '\n' + fyrir : '');
  }

  // ───────────────────────────── búnaður lesinn úr kerfinu ─────────────────────────────
  // Nýjasta brunakerfisskýrsla → liðir. Aðeins það sem var talið (í lagi + ekki í lagi > 0) og er ekki falið.
  const UR_SKYRSLU = [[/^stjórnst/i, 'stj'], [/^rafhl/i, 'var'], [/^boðb/i, 'bod'], [/^reykskynj/i, 'rey'], [/^hitaskynj/i, 'hit'], [/^handbo/i, 'han'], [/^bjöll/i, 'bjo'],
    [/stokkaskynj/i, 'sto'], [/reyksog/i, 'sog'], [/reyklosun|reyklúg/i, 'los'], [/hurðaaflæs/i, 'afl'], [/segull/i, 'seg'], [/hurðasegl/i, 'hse'], [/stýriein/i, 'sty']];
  function urSkyrslu(data) {
    const ut = {}; if (!data || typeof data !== 'object') return ut;
    (Array.isArray(data.bunadur) ? data.bunadur : []).forEach(b => {
      if (!b || b.hidden || !((Number(b.iLagi) || 0) + (Number(b.ekki) || 0) > 0)) return;
      const h = UR_SKYRSLU.find(x => x[0].test(String(b.label || ''))); if (h) ut[h[1]] = (Number(b.iLagi) || 0) + (Number(b.ekki) || 0);
    });
    if (data.reyklosun === 'ok' || data.reyklosun === 'fail') ut.los = ut.los || 1;
    return ut;
  }
  // Virk tæki → fjöldi eftir tegund (tegundin ræður, óþekkt tæki teljast ekki).
  function urTaekjum(radir) {
    const ut = {};
    (radir || []).forEach(r => {
      const t = String((r && r.type) || ''), k = /reykskynj/i.test(t) ? 'rsk' : /slang/i.test(t) ? 'slo' : /teppi/i.test(t) ? 'tep' : /léttvatn|duft|co[₂2]|kolsýr|froð|slökkvit/i.test(t) ? 'slt' : '';
      if (k) ut[k] = (ut[k] || 0) + 1;
    });
    return ut;
  }
  const KERFI = { stigleidsla: 'sti', vatnsudakerfi: 'uda', slokkvikerfi_eldhus: 'skv', neydarlysing: 'ney', utljos: 'utl' };
  // Skilar { lidir, fundid: [texti] }. Þjónusta sem er skráð hætt telst ekki með; villa í einni heimild stöðvar ekki hinar.
  async function finnaBunad(fid) {
    const sb = SB(); if (!sb || !+fid) return { lidir: {}, fundid: [] };
    const tomt = { data: null };
    const [s, u, t] = await Promise.all([
      sb.from('brunakerfi_skyrslur').select('year,data').eq('fyrirtaeki_id', fid).order('year', { ascending: false }).order('updated_at', { ascending: false }).limit(1).then(r => r, () => tomt),
      sb.from('uttaeki').select('type').eq('fyrirtaeki_id', fid).or('status.is.null,status.not.in.("urelt","onytt")').limit(1000).then(r => r, () => tomt),
      sb.from('v_thjonusta_stada').select('kerfi,i_thjonustu').eq('fyrirtaeki_id', fid).then(r => r, () => tomt)
    ]);
    if (s.error && u.error && t.error) throw s.error;
    const thj = {}; (t.data || []).forEach(x => { thj[x.kerfi] = !!x.i_thjonustu; });
    const lidir = {}, fundid = [], sk = (s.data || [])[0];
    const brk = sk && thj.brunavidvorunarkerfi !== false ? urSkyrslu(sk.data) : {};
    const n = Object.keys(brk).length;
    if (n) { Object.keys(brk).forEach(k => { lidir[k] = 1; }); fundid.push('brunakerfisskýrsla ' + sk.year); }
    else if (thj.brunavidvorunarkerfi) { ['stj', 'var', 'rey', 'han', 'bjo'].forEach(k => { lidir[k] = 1; }); fundid.push('brunakerfi í þjónustu, engin skýrsla (grunnliðir hakaðir)'); }
    if (thj.slokkvitaeki !== false) {
      const tk = urTaekjum(u.data), ord = { slt: ['slökkvitæki', 'slökkvitæki'], slo: ['brunaslanga', 'brunaslöngur'], rsk: ['stakur reykskynjari', 'stakir reykskynjarar'], tep: ['eldvarnateppi', 'eldvarnateppi'] };
      Object.keys(ord).forEach(k => { if (tk[k]) { lidir[k] = 1; fundid.push(tk[k] + ' ' + ord[k][tk[k] === 1 || (tk[k] % 10 === 1 && tk[k] % 100 !== 11) ? 0 : 1]); } });
      if (thj.slokkvitaeki && !Object.keys(tk).length) { lidir.slt = 1; fundid.push('slökkvitæki í þjónustu'); }
    }
    const heiti = { stigleidsla: 'stigleiðsla', vatnsudakerfi: 'úðakerfi', slokkvikerfi_eldhus: 'slökkvikerfi', neydarlysing: 'neyðarlýsing', utljos: 'útljós' };
    Object.keys(KERFI).forEach(k => { if (thj[k]) { lidir[KERFI[k]] = 1; fundid.push(heiti[k]); } });
    return { lidir: lidir, fundid: fundid };
  }

  // ───────────────────────────── skjalið ─────────────────────────────
  const LOGO = 'data:image/webp;base64,UklGRngHAABXRUJQVlA4TGwHAAAv80ElEE+ikJEkqebsjuL8IfZ+CDNt27jf+PPtqjCSZKj9BCP/6FhGkaQGYhUwEhIH5+D8/yIBBywKIBugKGweWQug+j7k/C8kDoRci5BrEQqVFPCSUkkBP8ABawkAAKi+2+8ETGkYhmEMljJYzFt+AIAHwzAdAhhuwM/Q32+h0PBCMNxYwCHIttn8vb8jRMQEkF3B+KFLsG23baONkDCpTFzS3VVAWU5xwf53ZEIiIh+ckzaK6P8EWLO1LYgkCaLoknBaUowa+Hjd0bf/HVXI96Hgsf9F9H8CaPD/4P/B/4P/f9SvzVfcrbNfcBlkX3AjgOmXmwUAmH+1LS+c/WKbXMD0i81HYH49rAvep5T8Z4nmGUoQu+sZiGcyDmKvZV5zQX22/03cMzC/AmYrkP9H4bisf5GgeTLXPMbVPEJLaGn7tkH3ZDhlyd7Zp2fcZtazD0bxlTb75Bhom/Vrw1gAePvcjFuB6VPEeIDtqVlD+/s+0ZCQ7TPjOtz0yGFMIPvE3EFH1yMaFcg8LyvobHuzYlj4/bgY123RmzAwxIfFOOi+7k3SSG61a1xm0730rFgPCWe9KQqOr3kJxCfFergiBvLAA5keFOsh6bgvq4LtyOwPU9ai58R6uCpRlrkjlit3RyowT4n1kHhyNVKnmPessj4k1kPqmXrYFA33jFgPye/1w+Hu2NU594rmPDa+nHMuRnshG51zcTWNrIf0LwqK14nLx8+ub2aZCw7Jx3ZxmQnVeV7i+eyWCg7zxzawHgQXsaJUzN4mQewOoi/4O3yLECfRG+JQESD23/ZPgZBck/gpUCVvTxUTpMmqeZC0sc2u+jQBzekW7AmHPdsKFJNViwkNvT3NnqC5KU1B0lP8gI2qYrN/Cvq3J+iS1dkTGm8niQW6s9G4A9Exs0d8V8uqYVptqO3WTtAmq/GroHm2Z/gF9aSwANlnpkHEo1acAnGjDQPYCfrZyDackWy7HzT8LTJOyDCIiKFUSlLwjVaMgNAyiDacMzfbSwtEyRRkM4rnF9joZIOibUQj2NC0GIHDWX+3IjRNAgPCz8wxgkeFmA8UPbfZMICExqFup9NgbZPQONZlQiPLNLFQ6eAVD90yFygW22ajETQvdR7nTW2a+6olCI8pXiJ70EHzhdtk3ADEmh1nNlcqpiaTMsyGC5WCAjeSj2mq8Rol+zkVlXAlxAoDwmNiaw4P6ikL36FcQzKK/NWRQrrUUjEWGhlmiy3DJ/jxf/9fRv74d9eS5RuRphCmpFMqIsRk+XAnGUyzkqYQpqzjK5zQI7FNG8zlvkdZ4queK0WWD8xb/rq/NWCPFpnlypfC2qgEw1930shHS5B1xG6x9Ydi0sqa43JcGTTWoz8iz9VF5tqQ5WOTFehoLGS4ul2tGCB/7InKPLlXjHHvVODqpPBzlEQ/dX9kS5NiuXZXwJGXeSD2hB0rzQDw9hxliiztDXG9U3BH/3qprZtkoUng+qRnQfSJ2DJ02SoH2M4wGZb3xglMi8bhXFbg9JYiGfE1dj2qB9k0c6zZGyNgGkFi4ap3L+Etd8bOH/pBNo0W7l9maT6XtfHQnypIdr1bAW+JPWH3NwWkSlKCb+N5AP8TpZNY95lzQdMmTsJ6WTpvid1iwlcFcK1xSQWxyToCfwHjfMEJu+YtsUVI0eiCmV3RoBbEdyR+Cs7ZBZfKW2KLgBriVQOxwXRDdo/TdsxbYouAOuKg4Rss9+NXwfi8JbYIqKVVozRwt2PDmbvlLbFFQDVxUYC9TRtugLfEFgFTv2kka7i75HADnCG2CKippLHcJRpP1m1kiC0Cpj8oKdwkB03yYXFf5y7ddnsmtggouNFI7hKJUp9IIRiuDF2adRoTWwaUzBViMATq0gr5ytV9WnVxhilrFK0U4voEI9jRpUXmuX+2yzOxexRtSB+GVFwHosD1aZJFwdQlcu0csWeUPShkhmo83aow1e3UpySzgtynWbs5U6JwqY6YoWtOtysUWzVjRCv6NG/liX0T2pEGYqX7JCgTn44VQPbIeIxiqTLUKcraPDMbFN6o4JT+AqQAcvYvuxUMg0zFntGreQtHbC1Uk5biBd4aAApRgXYX3jLQ+s1sBd2ijBszGxTeaIn4AotS0y4sCkCeQ/AZyr1YcAumEWpIS+4KZkhRpW0v6CHmKF6ibF1qyfMVOI2Iy6Aoi0yYN6EtKYnsNWKr1KcwKusv5kwtcyAlkeVrcGozvftkyqDIOACwsRxFD6QksnyVvbQg0yle2vzpGNl/4Cl+EDmSkibDl+GlQbHcK04t8t4zoscbphEIOekoRZaei4NaWblfJutl0zmyTEi3r0hFKbL8ZByUyHLH2Exab8O9YwtM3eSU8nYUvxjWPBvvpBEMd43ZkUZxzKPIEzU5pR0Gtc/JT8vLsvabxD+NmF0SlGD5678kXioWEk+iN4l/6phdkqTF8F8kXireJP4RkbxBSNAcSkr9IvFUt5J4vsyIdzfnAqDQPEUe5f6aEhUAlP1iebD5Yb8LsXr3dtxWNPh/8P/g/8H/v8kC';
  const LETUR = 'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap';
  const HAK = '<svg class="hak" viewBox="0 0 16 16"><rect width="16" height="16" rx="4.5" fill="#ff6702"/><path d="M4.3 8.4l2.5 2.5 4.9-5.5" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // --k: þéttleiki (0 = samþykkta sniðið frá 28.12.2026, hærra = rýmra) · --z: stærð þegar fátt er á blaðinu. snida() velur bæði.
  const CSS = '@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'body{font:400 12px/1.35 Poppins,system-ui,sans-serif;color:#0b1c3d;background:#e9f0fa}h1,h2,h3,p,ul{margin:0}' +
    '.sida{--k:0;--z:1;width:210mm;height:296.8mm;margin:0 auto;display:flex;flex-direction:column;overflow:hidden;background:#e9f0fa;break-after:page}.sida:last-child{break-after:auto}' +
    'header{height:66px;flex:none;padding:0 40px;display:flex;align-items:center;justify-content:space-between;color:#fff;background:linear-gradient(180deg,#12396c,#0b2851 55%,#081e41);border-bottom:4px solid #ff6702}' +
    '.m{display:flex;align-items:center;gap:14px}.m img{display:block;height:44px;margin-left:-8px}.m span{border-left:1px solid rgba(255,255,255,.28);padding-left:14px;font-size:15px;font-weight:500;color:#dbe6f6}' +
    '.pi{border:1px solid rgba(255,138,31,.65);background:rgba(255,103,2,.16);color:#ffd9c0;border-radius:6px;padding:4px 12px;font-weight:600;font-size:12px;letter-spacing:.06em}' +
    '.ti{flex:none;background:#fff;border-bottom:1px solid #cdd9ea;padding:9px 40px 9px;display:flex;justify-content:space-between;align-items:flex-end}' +
    '.eb{font-weight:600;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:#b34105}h1{font-size:27px;line-height:1.15;font-weight:700;letter-spacing:-.01em}' +
    'main{flex:1;min-height:0;padding:calc(9px + 7px*var(--k)) 40px 9px;display:flex;flex-direction:column;gap:calc(7px + 7px*var(--k))}main>*{flex:none;zoom:var(--z)}.buid main>.un{margin-top:auto}' +
    '.kort,.ad>div{background:#fff;border:1px solid #cdd9ea;border-top:4px solid #ff6702;border-radius:8px;box-shadow:0 1px 3px rgba(8,30,65,.07)}' +
    '.ad{display:flex;gap:12px}.ad>div{flex:1;min-width:0;padding:calc(8px + 4px*var(--k)) 16px calc(9px + 4px*var(--k));overflow-wrap:anywhere}.ad b{display:block;font-size:15px;font-weight:700;line-height:1.3}.ad span{color:#3d4f70}' +
    '.kh{display:flex;align-items:center;gap:11px;background:#f6faff;border-bottom:1px solid #e3ebf6;border-radius:5px 5px 0 0;padding:calc(6px + 2px*var(--k)) 16px}' +
    '.kh i{font-style:normal;font-weight:600;font-size:12px;color:#fff;background:linear-gradient(180deg,#12396c,#092248);border-bottom:2px solid #ff6702;border-radius:5px;padding:2px 9px 1px;white-space:nowrap}.kh h2{font-size:15.5px;font-weight:700}' +
    '.tv{padding:8px 16px 12px}.tv p{margin-bottom:7px;color:#26385b;white-space:pre-line}.tveir{display:grid;grid-template-columns:1.17fr 1fr;grid-auto-flow:column}.tveir h3{grid-column:1/-1}' +
    '.hr{display:grid;gap:10px}.fl+.hr{margin-top:10px}.n2,.n4{grid-template-columns:1.17fr 1fr}.n3{grid-template-columns:1.2fr 1fr 1.27fr}.n5,.n6{grid-template-columns:repeat(3,1fr)}' +
    '.fl{border:1px solid #d6e0ef;border-radius:7px;overflow:hidden;padding-bottom:4px;align-content:start}' +
    'h3{display:flex;align-items:center;gap:9px;margin-bottom:4px;padding:6px 12px;font-size:13.5px;font-weight:600;color:#fff;background:linear-gradient(180deg,#12396c,#0a244a)}h3 svg{flex:none;width:17px;height:17px;fill:none;stroke:#ff8a1f;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.li{display:flex;gap:10px;padding:calc(2.4px + 4px*var(--k)) 12px;align-items:flex-start}.li>div{min-width:0;overflow-wrap:anywhere}.hak{flex:none;width:15px;height:15px;margin-top:1px}.li b{display:block;font-weight:600;font-size:12.5px;line-height:1.3}.li span{display:block;color:#4a5b7a;line-height:1.25}' +
    '.ab{display:grid;grid-template-columns:432px 1fr;padding:calc(8px + 5px*var(--k)) 0 calc(10px + 5px*var(--k))}.ab>div{padding:0 4px 0 16px;min-width:0}.ab>div+div{border-left:1px solid #e3ebf6}ul{padding-left:14px;color:#26385b;letter-spacing:-.02em}li{margin-bottom:calc(3px*max(var(--k),0))}li::marker{color:#ff6702}' +
    '.drog{padding:7px 12px;border:2px solid #c62828;border-radius:8px;background:#fdecea;color:#8a1c1c;font-weight:600;font-size:12px}.gi{display:grid;padding:calc(8px + 5px*var(--k)) 0 calc(10px + 5px*var(--k))}.gi>div{padding:0 22px 0 16px}.gi4>div{padding:0 14px 0 14px}.gi>div+div{border-left:1px solid #e3ebf6}.gi span{color:#4a5b7a;display:block}.gi b{font-weight:600;font-size:13.5px}.gi .fs{white-space:nowrap}.gi em{font-style:normal;color:#4a5b7a;font-size:12px}' +
    '.vs{padding:calc(8px + 5px*var(--k)) 16px calc(10px + 5px*var(--k));color:#26385b}.vs p{white-space:pre-line;overflow-wrap:anywhere}.vs p+*,.vs .va+*{margin-top:6px}.va{display:flex;gap:26px}.va span{color:#4a5b7a;display:block}.va b{font-weight:600;font-size:13.5px;color:#0b1c3d}' +
    '.vr{columns:2;column-gap:26px}.vr div{display:flex;gap:10px;justify-content:space-between;break-inside:avoid;border-bottom:1px solid #e3ebf6;padding:2.5px 0}.vr div>*{min-width:0;overflow-wrap:anywhere}.vr b{font-weight:600;color:#0b1c3d;text-align:right}.vr .vh{color:#b34105;font-weight:600;border-bottom-color:#ff6702}' +
    '.un{background:#fff;border:1px solid #cdd9ea;border-radius:8px;padding:calc(56px + 8px*var(--k)) 16px calc(9px + 5px*var(--k))}.un .l{display:flex;gap:36px}.un .l>div{flex:1;min-width:0;overflow-wrap:anywhere;border-top:1.5px solid #0b1c3d;padding-top:4px;color:#4a5b7a}.un .l b{display:block;color:#0b1c3d;font-weight:600;font-size:13px}' +
    '.us{position:relative}.us img{position:absolute;left:0;bottom:calc(100% - 3px);height:54px;width:auto}.st{margin-top:8px;display:flex;align-items:center;gap:10px;background:#f6faff;border:1px solid #d6e0ef;border-radius:7px;padding:6px 12px}.st i{flex:none;width:15px;height:15px;background:#fff;border:1.5px solid #0b2851;border-radius:4px}.st b{font-weight:600}' +
    'footer{flex:none;height:12px;background:linear-gradient(180deg,#0b2851,#081e41);border-top:3px solid #ff6702}.autt{display:inline-block;min-width:110px;border-bottom:1px solid #4a5b7a}' +
    '@media screen{.sida+.sida{margin-top:14px}}@media print{body{zoom:1!important}}';

  // Keyrir INNI í skjalinu (líka á prent- og PDF-ramma): verður að vera sjálfbært fall. Má keyra aftur. Skilar fjölda síðna.
  function snida(d) {
    var w = d.defaultView, sidur = [].slice.call(d.querySelectorAll('.sida')), fyrsta = sidur[0]; if (!fyrsta) return 0;
    d.body.style.zoom = '';
    var adal = fyrsta.querySelector('main');
    sidur.slice(1).forEach(function (s) { var m = s.querySelector('main'); while (m.firstElementChild) adal.appendChild(m.firstElementChild); s.parentNode.removeChild(s); });
    [].slice.call(adal.querySelectorAll('.kort.frh')).forEach(function (f) { var u = f.previousElementSibling, t = u && u.querySelector('.tv'), ft = f.querySelector('.tv'); if (t && ft) while (ft.firstElementChild) t.appendChild(ft.firstElementChild); f.parentNode.removeChild(f); });
    function setja(s, k, z) { s.classList.remove('buid'); s.style.setProperty('--k', k); s.style.setProperty('--z', z); }
    function laust(s) {
      var m = s.querySelector('main'), e = m.lastElementChild; if (!e) return 1;
      return m.getBoundingClientRect().bottom - parseFloat(w.getComputedStyle(m).paddingBottom) - e.getBoundingClientRect().bottom + 0.5;
    }
    // hæsta gildi á bilinu sem kemst fyrir; null ef ekki einu sinni lægsta gildið gerir það
    function haest(s, lagt, hatt, stilla) {
      stilla(lagt); if (laust(s) < 0) return null;
      var a = lagt, b = hatt; stilla(b); if (laust(s) >= 0) return b;
      for (var i = 0; i < 9; i++) { var c = (a + b) / 2; stilla(c); if (laust(s) >= 0) a = c; else b = c; }
      stilla(a); return a;
    }
    function fylla(s, lagt, hatt, ein) {
      var k = haest(s, lagt, hatt, function (x) { setja(s, x.toFixed(3), 1); });
      if (k === null) return ein && haest(s, 0.92, 1, function (z) { setja(s, lagt, z.toFixed(3)); }) !== null;   // munar litlu: letrið minnkar um mest 8 %
      if (k >= hatt && ein) haest(s, 1, 1.22, function (z) { setja(s, hatt, z.toFixed(3)); });
      if (ein) s.classList.add('buid'); return true;
    }
    // Grein með flokkum (1. gr.) má skiptast milli síðna á flokkamörkum. Annars færðist hún öll á næstu síðu og sú fyrri stóð nær auð,
    // og grein sem var hærri en heil síða klipptist. Skilar false ef ekki einu sinni fyrsti flokkurinn kemst fyrir.
    function skipta(s, k, nm) {
      var tv = k && k.className.indexOf('kort') === 0 ? k.querySelector('.tv') : null; if (!tv) return false;
      var lagm = tv.firstElementChild && tv.firstElementChild.tagName === 'P' ? 2 : 1; if (tv.children.length < lagm + 1) return false;   // framhaldsgrein ber enga inngangslínu
      var f = k.cloneNode(true), ft = f.querySelector('.tv'), h = f.querySelector('.kh h2'); while (ft.firstChild) ft.removeChild(ft.firstChild);
      f.className = 'kort frh'; if (h && !/, framhald$/.test(h.textContent)) h.textContent += ', framhald';
      nm.insertBefore(f, nm.firstChild);
      while (laust(s) < 0 && tv.children.length > lagm) ft.insertBefore(tv.lastElementChild, ft.firstChild);
      if (laust(s) >= 0) return true;
      while (ft.firstElementChild) tv.appendChild(ft.firstElementChild); nm.removeChild(f); return false;
    }
    var allar = [fyrsta];
    if (!fylla(fyrsta, -0.5, 1.6, true)) {
      for (var i = 0; i < allar.length && allar.length < 12; i++) {
        var s = allar[i], m = s.querySelector('main'), ny = null, nm = null; setja(s, 0, 1);
        while (laust(s) < 0) {
          var einn = m.children.length < 2;
          if (!ny) { ny = fyrsta.cloneNode(true); var t = ny.querySelector('.ti'); if (t) t.parentNode.removeChild(t); nm = ny.querySelector('main'); while (nm.firstChild) nm.removeChild(nm.firstChild); s.parentNode.insertBefore(ny, s.nextSibling); allar.push(ny); }
          if (skipta(s, m.lastElementChild, nm)) break;
          if (einn) break;
          nm.insertBefore(m.lastElementChild, nm.firstChild);
        }
        if (ny && !nm.children.length) { ny.parentNode.removeChild(ny); allar.pop(); ny = nm = null; }
        // undirskriftin stendur aldrei ein á síðu
        if (nm && nm.children.length === 1 && nm.firstElementChild.className === 'un' && m.children.length > 1) nm.insertBefore(m.lastElementChild, nm.firstChild);
        fylla(s, -0.5, 0.9, false);
      }
    }
    allar.forEach(function (s, i) { var p = s.querySelector('.pi'); if (p) p.textContent = p.getAttribute('data-d') + (allar.length > 1 ? ' · síða ' + (i + 1) + ' af ' + allar.length : ''); });
    if (w.innerWidth && w.innerWidth < 780 && w.matchMedia && w.matchMedia('screen').matches) d.body.style.zoom = String(w.innerWidth / 794);
    return allar.length;
  }

  const hefur = (o, id) => !!(o.lidir && o.lidir[id]);
  const lidirFlokks = (o, F) => alla(F).filter(x => hefur(o, x[0])).map(x => [x[1], o.ord && o.ord[x[0]] != null ? o.ord[x[0]] : x[2]])
    .concat((o.auka || []).filter(x => x && x.fl === F.id && String(x.heiti || '').trim()).map(x => [x.heiti, x.lysing || '']));
  const sjalfgefinInngangur = o => 'Verktaki sinnir þessari þjónustu' + ((o.customer && o.customer.heimilisfang) ? '. Þjónustustaður er ' + String(o.customer.heimilisfang).trim() + '.' : ' fyrir verkkaupa.');
  function sjalfgefinAbyrgd(o) {
    return {
      vt: ['Skoðar og prófar búnaðinn í 1. gr. á réttum tíma.', 'Skilar skýrslu eftir hverja skoðun.'].concat(hefur(o, 'slt') ? ['Metur ástand og aldur slökkvitækja og endurnýjar þau eftir þörfum.'] : [],
        hefur(o, 'rey') || hefur(o, 'rsk') ? ['Prófar virkni reykskynjara og endurnýjar þá sem standast ekki prófun.'] : []),
      vk: ['Fylgist með búnaðinum milli skoðana og lætur vita um bilanir.', 'Veitir aðgang að öllum rýmum á skoðunardegi.']
    };
  }
  // Sérákvæði í sama sniði og 550 skilur → verðlínur; annars venjulegur texti. „(Heimild: …)" prentast aldrei.
  function verdlinur(txt) {
    txt = String(txt || '').split('\n').map(l => [l, l.replace(/\s*\(Heimild:(?:[^()]|\([^()]*\))*\)?/gi, '')]).filter(x => x[0] === x[1] || x[1].trim()).map(x => x[1]).join('\n').trim();
    const a = A(), hreint = txt;
    const vs = a.lesaVerdskra ? a.lesaVerdskra(txt) : null, kj = !vs && a.lesaKjor ? a.lesaKjor(txt) : null, L = [];
    if (vs) {
      vs.hopar.forEach(g => { L.push([g.heiti + (g.kjor ? ' (' + g.kjor + ')' : '')]); g.linur.forEach(l => L.push([l[0], l[1] + ' kr.'])); });
      vs.stakar.forEach(x => L.push([x.heiti + (x.verd && x.kjor ? ' (' + x.kjor + ')' : ''), x.verd ? x.verd + ' kr.' : x.kjor]));
      return { inngangur: vs.inngangur, linur: L, eftir: vs.skilmalar.join('\n') };
    }
    if (kj) {
      if (kj.fastir) kj.fastir.linur.forEach(l => L.push([l[0], l[1] + ' kr.']));
      kj.kort.forEach(k => { if (k.tegund === 'timi') [['dagvinna', k.dagvinna], ['yfirvinna', k.yfirvinna], ['akstur', k.akstur]].forEach(t => L.push([k.heiti + ', ' + t[0], t[1] + ' kr.'])); else L.push([k.heiti, k.tegund === 'pct' ? k.pct + '% afsláttur' + (k.extra ? ' ' + k.extra : '') : k.txt]); });
      kj.rodir.forEach(r => L.push([r.heiti + (r.kjor ? ' (' + r.kjor + ')' : ''), r.verd + ' kr.']));
      return { inngangur: kj.inngangur, linur: L, eftir: kj.skilmalar.join('\n') };
    }
    return { inngangur: hreint, linur: [], eftir: '' };
  }

  // Stýritákn (t.d. línuskil úr Word) og hálf tákn eru ólögleg í SVG og felldu PDF-ið.
  const html = o => skjal(o).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ' ').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
  const heilt = (s, mest) => { s = String(s || ''); return s.length <= mest ? s.replace(/ /g, '\u00a0') : s; };   // stutt gildi brotna ekki milli lína
  function skjal(o) {
    o = o || {};
    const c = o.customer || {}, v = o.verktaki || {}, ab = sjalfgefinAbyrgd(o), autt = '<span class="autt">&nbsp;</span>', eftir = ofyllt(o);
    const eda = s => String(s == null ? '' : s).trim() ? esc(String(s).trim()) : autt;
    const listi = a => '<ul>' + (a || []).map(x => String(x).trim()).filter(Boolean).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    let nr = 0;
    const kort = (heiti, inn) => '<div class="kort"><div class="kh"><i>' + (++nr) + '. gr.</i> <h2>' + heiti + '</h2></div>' + inn + '</div>';
    const flokkar = FLOKKAR.map(F => ({ F: F, l: lidirFlokks(o, F) })).filter(x => x.l.length);
    const flokkur = (x, tveir) => '<section class="fl' + (tveir ? ' tveir" style="grid-template-rows:auto repeat(' + Math.ceil(x.l.length / 2) + ',auto)' : '') + '"><h3><svg viewBox="0 0 24 24">' + x.F.d.map(p => '<path d="' + p + '"/>').join('') + '</svg>' + esc(x.F.heiti) + '</h3>' +
      x.l.map(l => '<div class="li">' + HAK + '<div><b>' + esc(l[0]) + '</b> ' + (String(l[1] || '').trim() ? '<span>' + esc(l[1]) + '</span>' : '') + '</div></div>').join('') + '</section>';
    const stor = flokkar.filter(x => x.F.id === 'brk' || x.l.length > 4), litlir = flokkar.filter(x => stor.indexOf(x) < 0);
    const listar = stor.map(x => flokkur(x, true)).join('') + (litlir.length ? '<div class="hr n' + Math.min(litlir.length, 6) + '">' + litlir.map(x => flokkur(x, litlir.length === 1 && x.l.length > 1)).join('') + '</div>' : '');
    const verd = Number(o.verd) > 0 ? Number(o.verd) : null, vl = verdlinur(o.serakvaedi), medVerd = verd != null || vl.inngangur || vl.linur.length || vl.eftir;
    const tid = String(o.tidni || '').trim().toLowerCase(), man = MAN[+o.manudur - 1], skodun = [tid, man ? 'í ' + man : ''].filter(Boolean).join(', ');
    const reitir = [
      '<span>Samningurinn gildir ' + (manAr(o.gildir_til) ? 'frá og til' : 'frá') + '</span> <b>' + (heilt(manAr(o.gildir_fra), 20) || autt) + (manAr(o.gildir_til) ? '\u00a0– ' + heilt(manAr(o.gildir_til), 20) : '') + '</b>',
      '<span>Uppsagnarfrestur er</span> <b>' + eda(heilt(String(o.uppsogn == null ? '' : o.uppsogn).trim(), 14)) + '</b>',
      skodun ? '<span>Skoðun fer fram</span> <b' + (tid && man ? '' : ' class="fs"') + '>' + esc(skodun) + '</b>' : '',
      '<span>Uppsögn berist á</span> <b class="fs">' + NETFANG + '</b> <em>eða í síma</em> <b class="fs">' + SIMI + '</b>'].filter(Boolean);
    let sig = ''; try { sig = (v.undirritar && window.UttektUndirritun && UttektUndirritun.fyrir && UttektUndirritun.fyrir(v.undirritar)) || ''; } catch (_) {}
    if (!/^data:image\//.test(sig)) sig = '';
    const h = vf(), titill = h && h.skjalNafn ? h.skjalNafn([HEITI, c.nafn]) : HEITI + (c.nafn ? ' - ' + c.nafn : '');
    return '<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>' + esc(titill) + '</title><link href="' + LETUR.replace(/&/g, '&amp;') + '" rel="stylesheet"><style>' + CSS + '</style></head><body><div class="sida">' +
      '<header><div class="m"><img src="' + LOGO + '" alt="Brunahólf"><span>Slökkvitæki ehf.</span></div><div class="pi" data-d="' + esc(dags(o.date)) + '">' + esc(dags(o.date)) + '</div></header>' +
      '<div class="ti"><div><div class="eb">Þjónustusamningur</div><h1>' + HEITI + '</h1></div></div><main>' +
      (eftir.length ? '<div class="drog">Drög. Eftir að fylla út: ' + esc(eftir.join(' ')) + '</div>' : '') +   // hver leið sem kallar html() (afrit 579, listinn) fær skjal sem segir sjálft að það sé ófyllt
      '<div class="ad"><div><div class="eb">Verktaki</div><b>' + esc(v.nafn || VERKTAKI) + '</b><span>kt. ' + esc(v.kennitala || '600508-0400') + '<br>' + esc(v.heimilisfang || 'Helluhrauni 10, 220 Hafnarfirði') + '</span></div>' +
      '<div><div class="eb">Verkkaupi</div><b>' + eda(c.nafn) + '</b><span>kt. ' + eda(c.kennitala) + (c.heimilisfang ? '<br>' + esc(c.heimilisfang) : '') + (c.tengilidur ? '<br>Tengiliður: ' + esc(c.tengilidur) : '') + '</span></div></div>' +
      kort('Þjónusta sem samningurinn nær yfir', '<div class="tv"><p>' + esc(String(o.inngangur || '').trim() || sjalfgefinInngangur(o)) + '</p>' + listar + '</div>') +
      kort('Ábyrgð', '<div class="ab"><div><div class="eb">Verktaki</div>' + listi(o.abyrgd_vt || ab.vt) + '</div><div><div class="eb">Verkkaupi</div>' + listi(o.abyrgd_vk || ab.vk) + '</div></div>') +
      (medVerd ? kort('Verð og sérákvæði', '<div class="vs">' + (verd != null ? '<div class="va"><div><span>Árlegt verð án vsk</span><b>' + kr(verd) + '</b></div><div><span>Með 24% vsk</span><b>' + kr(verd * 1.24) + '</b></div></div>' : '') +
        (vl.inngangur ? '<p>' + esc(vl.inngangur) + '</p>' : '') + (vl.linur.length ? '<div class="vr">' + vl.linur.map(l => l.length === 1 ? '<div class="vh">' + esc(l[0]) + '</div>' : '<div><span>' + esc(l[0]) + '</span><b>' + esc(heilt(l[1], 24)) + '</b></div>').join('') + '</div>' : '') +
        (vl.eftir ? '<p>' + esc(vl.eftir) + '</p>' : '') + '</div>') : '') +
      kort('Gildistími og uppsögn', '<div class="gi' + (reitir.length > 3 ? ' gi4' : '') + '" style="grid-template-columns:repeat(' + (reitir.length - 1) + ',auto) 1fr">' + reitir.map(x => '<div>' + x + '</div>').join('') + '</div>') +
      '<div class="un"><div class="l"><div class="us">' + (sig ? '<img src="' + sig + '" alt="Undirskrift">' : '') + 'F.h. ' + esc(v.nafn || VERKTAKI) + (v.undirritar ? ' <b>' + esc(v.undirritar) + '</b>' : '') + '</div>' +
      '<div>F.h. ' + eda(c.nafn) + (c.undirritar ? ' <b>' + esc(c.undirritar) + '</b>' : '') + '</div></div>' +
      '<div class="st">' + (o.undirritadur ? HAK : '<i></i>') + '<span><b>Staðfest undirritun með tölvupósti</b> (' + NETFANG + ')' + (o.undirritadur && o.undirritad_dags ? ' · ' + dags(o.undirritad_dags) : '') + '</span></div></div>' +
      '</main><footer></footer></div><script>(function(){var s=' + snida.toString() + ',f=function(){s(document)};f();try{Promise.all(["400","500","600","700"].map(function(w){return document.fonts.load(w+" 12px Poppins","Þjónusta")})).then(f,f)}catch(e){}addEventListener("load",f)})()<\/script></body></html>';
  }

  // ───────────────────────────── PDF ─────────────────────────────
  // Skjalið sjálft er teiknað (SVG foreignObject → mynd í þrefaldri upplausn) svo PDF-ið er eins og blaðið á skjánum, og ósýnilegur texti lagður
  // yfir svo leita megi í því og afrita. Leturskrár verða að vera innfelldar: mynd úr SVG sækir ekkert af netinu.
  let leturP = null, jspdfP = null, leturHle = 0, leturSkrad = 0;
  const b64 = blob => new Promise((ok, nei) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = nei; r.readAsDataURL(blob); });
  // Letursókn sem svarar aldrei má ekki halda skjalinu (mælt 30.12.2026: reikningur beið í 45 sek. eftir letri sem kom ekki).
  // Eftir 8 sek. er kerfisletur notað, eins og þegar sóknin bregst. Næstu tvær mínútur bíður ekkert skjal aftur (reikningar sendir í runu
  // biðu annars 8 sek. hver); eftir það er reynt á ný. Sókn sem bregst strax kostar enga bið og næsta skjal reynir þá strax aftur.
  const LETUR_BID = 8000, LETUR_HLE = 120000;
  // Skjalið fer út í kerfisletri og það sést í villuskránni, mest einu sinni á tveimur mínútum: tegundin ein, ekkert efni skjalsins.
  const leturBrast = bid => { if (Date.now() < leturSkrad) return; leturSkrad = Date.now() + LETUR_HLE; try { if (window.logProblem) window.logProblem('skjalasnid_letur_brast', bid ? 'tímamörk' : 'villa'); } catch (_) {} };
  const medBid = (p, ms) => new Promise((ok, nei) => { const t = setTimeout(() => nei(Object.assign(new Error('letrið svaraði ekki á ' + ms / 1000 + ' sek.'), { bid: true })), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); nei(e); }); });
  function leturInnfellt() {
    if (leturP) return leturP;
    if (Date.now() < leturHle) return Promise.resolve('');
    leturP = medBid((async () => {
      const r = await fetch(LETUR); if (!r.ok) throw new Error('letur ' + r.status);
      const blokkir = (await r.text()).split('@font-face').slice(1).filter(b => /U\+0000|U\+0100/.test(b)).map(b => '@font-face' + b.slice(0, b.indexOf('}') + 1));
      return (await Promise.all(blokkir.map(async b => {
        const m = /url\(([^)]+)\)/.exec(b), s = await fetch(m[1].replace(/["']/g, '')); if (!s.ok) throw new Error('letur ' + s.status);
        return b.replace(m[1], await b64(await s.blob()));
      }))).join('');
    })(), LETUR_BID).catch(e => { leturP = null; if (e && e.bid) leturHle = Date.now() + LETUR_HLE; leturBrast(!!(e && e.bid)); console.warn('[602] letrið náðist ekki, kerfisletur notað', e); return ''; });
    return leturP;
  }
  function jspdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve();
    if (jspdfP) return jspdfP;
    jspdfP = new Promise((ok, nei) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload = () => ok(); s.onerror = () => { jspdfP = null; nei(new Error('Gat ekki hlaðið PDF-einingunni.')); }; document.head.appendChild(s); });
    return jspdfP;
  }
  // Texti sem lendir utan við blaðið eða kortið sitt: hann sæist hvorki á prenti né í PDF. Skilar bútunum.
  function klippt(d) {
    const ut = [];
    d.querySelectorAll('.sida').forEach(s => {
      const haegri = s.getBoundingClientRect().right, nedst = s.querySelector('footer').getBoundingClientRect().top, g = d.createTreeWalker(s.querySelector('main'), 4); let t;
      while ((t = g.nextNode())) {
        if (!t.nodeValue.trim()) continue;
        const k = (t.parentElement.closest('.fl,.kort,.un,.ad>div,.drog') || s).getBoundingClientRect().right, r = d.createRange(); r.selectNodeContents(t);
        if ([].some.call(r.getClientRects(), q => q.bottom > nedst + 1 || q.right > Math.min(k, haegri) + 1)) ut.push(t.nodeValue.trim().slice(0, 60));
      }
    });
    return ut;
  }
  const OF_LANGT = 'Textinn kemst ekki allur á blaðið. Styttu Sérákvæði eða viðbótarliði.';
  // Skjalið í földum ramma í A4-breidd. `fn(d)` fær það sniðið; texti sem klippist stöðvar prentun, PDF og sendingu.
  async function iRamma(txt, letur, fn) {
    const fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1; fr.style.cssText = 'position:fixed;left:-9000px;top:0;width:794px;height:1123px;border:0';
    try {
      await new Promise((ok, nei) => { fr.onload = ok; setTimeout(() => nei(new Error('Skjalið hlóðst ekki.')), 15000); fr.srcdoc = anSkriftu(txt).replace(/<link [^>]*>/, () => '<style>' + letur + '</style>'); document.body.appendChild(fr); });
      const d = fr.contentDocument;
      try { await Promise.all(['400', '500', '600', '700'].map(w => d.fonts.load(w + ' 12px Poppins', 'Þjónusta'))); } catch (_) {}
      snida(d);
      const kl = klippt(d); if (kl.length) throw new Error(OF_LANGT + '\n\nFyrsti textinn sem dettur út: „' + kl[0] + '“');
      return fn ? await fn(d) : true;
    } finally { fr.remove(); }
  }
  async function pdfUr(txt) {
    const [letur] = await Promise.all([leturInnfellt(), jspdf()]);
    return iRamma(txt, letur, pdfAfSkjali);
  }
  // `o` (604 Skjalasnið): { hvad: 'Skjalið', tom: villutexti, skali: 3, gaedi: 0.92 } fyrir önnur skjöl en samninginn. Síða með data-pdf-texti="les" fær AÐEINS
  // lestextann (.les, [data-les]) í textalagið; það sem er merkt data-pdf="nei" fer aldrei í það.
  async function pdfAfSkjali(d, o) {
    o = o || {};
    const stilar = [].map.call(d.querySelectorAll('style'), s => s.textContent).join('\n').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    // Hver síða fer í sinni stefnu: upprétt (794 × 1123 px) eða langsnið (klasinn ls á síðunni, 1123 × 794 px; Skjalasnid.sida({ ls: true })).
    const sidur = [].slice.call(d.querySelectorAll('.sida')), S = o.skali || 3, mm = 210 / 793.7, erLs = x => /(^|\s)ls(\s|$)/.test(x.className);
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: sidur.length && erLs(sidur[0]) ? 'landscape' : 'portrait', compress: true });
    doc.setProperties({ title: d.title, author: 'Brunahólf Slökkvitæki ehf.' });
    if (!sidur.length || sidur.some(x => !x.querySelector('main').children.length)) throw new Error(o.tom || 'Síða í samningnum er tóm. Endurhladdu síðuna og reyndu aftur.');
    for (let i = 0; i < sidur.length; i++) {
      const ls = /(^|\s)ls(\s|$)/.test(sidur[i].className), B = ls ? 1123 : 794, H = ls ? 794 : 1123;
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + B * S + '" height="' + H * S + '" viewBox="0 0 ' + B + ' ' + H + '"><foreignObject x="0" y="0" width="' + B + '" height="' + H + '"><body xmlns="http://www.w3.org/1999/xhtml"><style>' + stilar + '</style>' + new XMLSerializer().serializeToString(sidur[i]) + '</body></foreignObject></svg>';
      const mynd = new Image(); mynd.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await mynd.decode();
      await new Promise(ok => setTimeout(ok, 120));   // innfellt letur í SVG-mynd er tilbúið rétt á eftir decode()
      const cv = document.createElement('canvas'); cv.width = B * S; cv.height = H * S; const cx = cv.getContext('2d');
      cx.fillStyle = '#e9f0fa'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(mynd, 0, 0, cv.width, cv.height);
      const px = cx.getImageData(400 * S, 30 * S, 1, 1).data;   // hausinn er dökkblár: annað þýðir að ekkert teiknaðist
      if (!(px[0] < 60 && px[2] > 40 && px[2] < 140)) throw new Error((o.hvad ? o.hvad + ' teiknaðist autt.' : 'Samningurinn teiknaðist auður.') + ' Endurhladdu síðuna og reyndu aftur.');
      if (i) doc.addPage('a4', ls ? 'landscape' : 'portrait');
      doc.addImage(cv.toDataURL('image/jpeg', o.gaedi || 0.92), 'JPEG', 0, 0, ls ? 297 : 210, ls ? 210 : 297, undefined, 'FAST');
      const fra = sidur[i].getBoundingClientRect(), gongu = d.createTreeWalker(sidur[i], 4), les = sidur[i].getAttribute('data-pdf-texti') === 'les'; let n;
      while ((n = gongu.nextNode())) {
        const t = n.nodeValue; if (!t.trim()) continue;
        if (les ? !n.parentElement.closest('.les,[data-les]') : n.parentElement.closest('[data-pdf="nei"]')) continue;
        const st = d.defaultView.getComputedStyle(n.parentElement), px0 = parseFloat(st.fontSize) || 12, re = /\S+/g; let m, lina = null; const linur = [];
        while ((m = re.exec(t))) {
          const g = d.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = g.getClientRects()[0]; if (!r) continue;
          if (lina && Math.abs(lina.y - r.bottom) < 3) lina.t += ' ' + m[0]; else linur.push(lina = { t: m[0], x: r.left, y: r.bottom });
        }
        doc.setFontSize(px0 * 0.75);
        linur.forEach(l => doc.text(l.t.replace(/–/g, '-').replace(/₂/g, '2'), (l.x - fra.left) * mm, (l.y - fra.top - px0 * 0.3) * mm, { renderingMode: 'invisible' }));
      }
    }
    return String(doc.output('datauristring')).split(',')[1];
  }
  const skjalNafn = f => vf().skjalNafn([HEITI, (f.customer || {}).nafn, dags(f.date)]) + '.pdf';
  const skra64 = (b, nafn) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new File([u], nafn, { type: 'application/pdf' }); };
  async function aProfil(f, b) {
    if (!+f.fid || !window.CompanyAttachments || !CompanyAttachments.upload) return null;
    return CompanyAttachments.upload(f.fid, skra64(b, skjalNafn(f)), { kind: 'samningur', year: String(f.date || iDag()).slice(0, 4), extra: { samningsform: f.id, samn_tegundir: tegundir(f).concat(FLOKKAR.some(F => F.id === 'skv' && lidirFlokks(f, F).length) ? ['skv'] : []) } });
  }

  // ───────────────────────────── skráning ─────────────────────────────
  // Hvaða samninga (550: brk/slk) þetta form nær yfir — stýrir merkinu á ⋯-valmynd prófílsins.
  const tegundir = o => { const ut = FLOKKAR.filter(F => (F.id === 'brk' || F.id === 'slk') && lidirFlokks(o, F).length).map(F => F.id); return ut.length ? ut : ['slk']; };
  function skraning(o) {
    const c = o.customer || {}, annad = [];
    FLOKKAR.forEach(F => { if (F.skra && lidirFlokks(o, F).length) annad.push(F.skra); F.lidir.forEach(l => { if (SKRA_LIDA[l[0]] && hefur(o, l[0])) annad.push(SKRA_LIDA[l[0]]); }); });
    const d = { company_id: +o.fid, company_nafn: c.nafn, kennitala: c.kennitala, heimilisfang: c.heimilisfang, thjonusta: TAFLA, tidni_man: 12, umsjon_slokkvitaeki: hefur(o, 'slt'), umsjon_reykskynjarar: hefur(o, 'rsk'), umsjon_annad: annad.join(' · ') };
    if (Number(o.verd) > 0) d.upphaed_an_vsk = Number(o.verd);
    return d;
  }
  async function skra(o, varStadfest) {
    const sb = SB(); if (!sb || !+o.fid) return o.rodId || null;
    const d = skraning(o), DROG = { status: 'drög', signed_at: null, email_confirm: false };
    if (o.undirritadur) { const m = /^(\d{4})(-\d{2}-\d{2})/.exec(o.undirritad_dags || o.date); Object.assign(d, { status: 'virkur', signed_at: m[0], email_confirm: true, next_due: (+m[1] + 1) + (m[2] === '-02-29' ? '-02-28' : m[2]) }); }
    else if (varStadfest) Object.assign(d, DROG);
    if (o.rodId) {
      const r = await sb.from('thjonustusamningar').update(d).eq('id', o.rodId).eq('thjonusta', TAFLA).select('id').maybeSingle();
      if (r.error) throw r.error; if (r.data) return r.data.id;
    }
    const n = await sb.from('thjonustusamningar').insert(Object.assign({ notes: 'Fyllt út í samningsforminu (602).' }, DROG, d)).select('id').single();
    if (n.error) throw n.error; return n.data.id;
  }
  const nyttId = fid => 'Kbvs-' + (+fid || 0) + '-' + Date.now().toString(36);
  // `o` er formið sem er opið í glugganum.
  async function vista(f, o) {
    // Vistaður samningur annars staðar stendur óbreyttur; þessi verður nýr (sama regla og vörnin í 579, svo auðkennin haldist í hendur).
    // Sami staður með leiðréttu nafni eða öðrum greiðanda er sami samningurinn: annars stæðu tveir virkir eftir.
    const gamalt = vf().getHub().find(x => x && x.id === f.id), T = window.TilbodAfrit;
    if (gamalt && !(+f.fid && +gamalt.fid === +f.fid) && T && T.annarKunni && T.annarKunni(gamalt.customer, f.customer)) Object.assign(f, { id: nyttId(f.fid), rodId: null, sent_at: '', sent_til: '', created_at: f.updated_at });
    f.rodId = await skra(f, !!(o.undirritadur && f.rodId));
    // Skráningin er komin. Bregðist formið hér á eftir notar næsta tilraun SÖMU röð í stað þess að stofna annan samning.
    ['id', 'rodId', 'undirritadur', 'sent_at', 'sent_til', 'created_at'].forEach(k => { o[k] = f[k]; });
    if ((await A().vistaForm(f)) === false) throw new Error('formið vistaðist ekki. Ýttu aftur.');
    return f;
  }

  async function nyttForm(fid) {
    const sb = SB(); let f = {};
    if (sb && +fid) { const r = await sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,netfang,tengilidur').eq('id', fid).maybeSingle(); if (r.error) throw r.error; f = r.data || {}; }
    // Innskráður starfsmaður undirritar; sé hann ekki á listanum er valið autt og undirskrift annars manns fer aldrei sjálfkrafa á samning.
    let minn = '';
    try { const st = await Promise.race([Promise.resolve(window.__hubNotandiP), new Promise(ok => setTimeout(ok, 1500))]), n = String((st && st.authed && st.user && st.user.nafn) || '').trim(); minn = starfsfolk().find(x => n && (x === n || (x.split(' ')[0] === n.split(' ')[0]))) || ''; } catch (_) {}
    return {
      id: nyttId(fid), type: TEG, kind: KIND, fid: +fid || 0, rodId: null, date: iDag(),
      customer: { nafn: f.nafn || '', kennitala: f.kennitala || '', heimilisfang: f.heimilisfang || '', netfang: f.netfang || '', tengilidur: f.tengilidur || '', undirritar: '' },
      verktaki: { nafn: VERKTAKI, kennitala: '600508-0400', heimilisfang: 'Helluhrauni 10, 220 Hafnarfirði', undirritar: minn },
      lidir: {}, ord: {}, auka: [], inngangur: '', abyrgd_vt: null, abyrgd_vk: null, manudur: null, tidni: '', verd: null, serakvaedi: '',
      gildir_fra: iDag().slice(0, 7), gildir_til: '', uppsogn: '12 mánuðir', undirritadur: false, undirritad_dags: '', sent_at: '', sent_til: ''
    };
  }
  const starfsfolk = () => (window.UttektUndirritun && Array.isArray(UttektUndirritun.listi) && UttektUndirritun.listi) || ['Agnar Sigurðsson', 'Bjarndís Helenudóttir', 'Brynjar'];

  // ───────────────────────────── útlit gluggans ─────────────────────────────
  function stilar() {
    if (A().stilar) A().stilar();
    if (document.getElementById('_bv-stil')) return;
    const M = '#_th-modal ', T = M + 'button._bv-t:not(#_bv1):not(#_bv2)', SIMI_ = 'html[data-viewmode="mobile"] ', N7 = '#_th-modal._sm-mjo ', N9 = '#_th-modal._sm-mid ';   // breiddarþrepin: mork() í 550
    const css = [
      T + '{all:unset;box-sizing:border-box!important;display:inline-flex!important;align-items:center;justify-content:center;gap:7px;min-height:44px!important;padding:0 14px!important;border:1px solid rgba(20,24,34,.28)!important;border-radius:8px!important;background:linear-gradient(180deg,#fff,#e9ecf2 55%,#d3d8e1)!important;font:600 13.5px/1.2 "IBM Plex Sans",system-ui,sans-serif!important;color:#1b1f27!important;cursor:pointer;text-align:center}',
      T + ':hover{border-color:rgba(20,24,34,.55)!important}' + T + ':focus-visible{outline:3px solid #ff8a1f!important;outline-offset:1px}' + T + '[disabled]{opacity:.55;cursor:default}',
      T + '._bv-a{background:linear-gradient(180deg,#3a3d45,#1b1d22)!important;border-color:#000!important;color:#fff!important}',
      T + '._bv-g{background:linear-gradient(180deg,#d8431f,#a82a10)!important;border-color:#7c1d09!important;color:#fff!important}',
      M + '._bv-tvo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,456px);gap:18px;align-items:start}',
      M + '._bv-syn{position:sticky;top:48px;border:1px solid #b9bfca;border-radius:12px;overflow:hidden;background:#dfe4ec}',
      M + '._bv-synh{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 12px;background:linear-gradient(180deg,#3a3d45,#1b1d22);color:#f2f4f8;font:600 13px/1.3 "IBM Plex Sans",system-ui,sans-serif}' + M + '._bv-synh span{flex:1 1 110px}',
      M + '._bv-rammi{position:relative;overflow:auto;max-height:calc(100vh - 210px);padding:10px}' + M + '._bv-kassi{position:relative;overflow:hidden;box-shadow:0 2px 12px rgba(10,14,22,.25)}' + M + '._bv-kassi iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0;pointer-events:none;background:#e9f0fa}',
      M + '._bv-tol{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}' + M + '._bv-fann{margin:0 0 12px;padding:9px 12px;border-left:4px solid #ff6702;background:#fff6ee;font-size:13px;line-height:1.45;color:#3a2a1c;border-radius:0 8px 8px 0}',
      M + '._bv-fl{border:1px solid #cfd5df;border-radius:10px;margin:0 0 10px;overflow:hidden}' + M + '._bv-fl>h4{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0;padding:0 4px 0 12px;min-height:44px;background:#eef1f6;font:600 13.5px/1.2 "IBM Plex Sans",system-ui,sans-serif;color:#141822}',
      M + '._bv-fl>h4 button._bv-allt:not(#_bv1){all:unset;box-sizing:border-box;min-height:44px;min-width:64px;padding:0 10px;display:inline-flex;align-items:center;justify-content:center;font:600 12.5px/1 "IBM Plex Sans",system-ui,sans-serif;color:#8a2a10;cursor:pointer}' + M + '._bv-allt:focus-visible{outline:2px solid #ff8a1f}',
      M + '._bv-li{display:grid;grid-template-columns:repeat(auto-fill,minmax(178px,1fr));gap:6px;padding:8px}',
      M + '._bv-h{display:flex;align-items:center;gap:9px;min-height:44px;padding:4px 10px;border:1px solid #d5dae3;border-radius:8px;background:#fff;font:500 13.5px/1.25 "IBM Plex Sans",system-ui,sans-serif;color:#141822;cursor:pointer;min-width:0;overflow-wrap:break-word}' + M + '._bv-h input{flex:none;width:19px;height:19px;margin:0;accent-color:#e25500}',
      M + '._bv-h._bv-ja{border-color:#e25500;background:#fff4ea;font-weight:600}' + M + '._bv-ordin{display:grid;gap:8px;padding:0 8px 10px}' + M + '._bv-fl>h4 ._bv-hn{display:flex;flex-wrap:wrap;justify-content:flex-end}' + M + '._bv-sund{border-top:1px dashed #cfd5df;background:#f6f7fa}' +
        M + '._bv-akv{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0 0}' + M + '._bv-akv>span{flex:0 0 100%;font:600 12.5px/1.2 "IBM Plex Sans",system-ui,sans-serif;color:#3a4250}' + M + '._bv-aukal{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 44px;gap:6px;align-items:end;padding:0 8px 8px}',
      M + 'details._bv-d{border:1px solid #b9bfca;border-radius:12px;margin:0 0 14px;background:#fff}' + M + 'details._bv-d>summary{display:flex;align-items:center;gap:8px;min-height:46px;padding:8px 16px;font:600 14px/1.3 "IBM Plex Sans",system-ui,sans-serif;color:#141822;cursor:pointer;list-style:none}' + M + 'details._bv-d>summary::after{content:"Breyta";margin-left:auto;font-size:12.5px;color:#8a2a10}' + M + 'details._bv-d[open]>summary::after{content:"Loka"}' + M + 'details._bv-d>summary small{font-weight:400;font-size:12.5px;color:#525b6b;min-width:0;overflow-wrap:anywhere}' + M + 'details._bv-d>div{padding:2px 16px 15px}',
      M + '._bv-flip{display:none}',
      N9 + '._bv-tvo{grid-template-columns:minmax(0,1fr)}' + N9 + '._bv-flip{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 12px}' + N9 + '._bv-syn{position:static}' + N9 + '._bv-rammi{max-height:none;padding:6px}' + N9 + '._bv-tvo:not(._bv-sja)>._bv-syn,' + N9 + '._bv-tvo._bv-sja>._bv-form{display:none}',
      N7 + '._bv-li{grid-template-columns:1fr 1fr;padding:6px;gap:5px}' + N7 + '._sm-l input,' + N7 + '._sm-l select,' + N7 + '._sm-l textarea{font-size:16px!important;min-height:44px}' + N7 + '._bv-aukal{grid-template-columns:minmax(0,1fr) 44px}' + N7 + '._bv-aukal>label:nth-child(2){grid-row:2;grid-column:1/-1}' +
        N7 + '._bv-gluggi>div:nth-child(2){padding:14px 12px!important}' + N7 + '._bv-gluggi>div:last-child{padding:10px 12px!important}' + N7 + '._bv-form ._sm-in{padding:10px 8px 12px}' + N7 + '._bv-h{padding:4px 6px;gap:7px;font-size:13px}' + N7 + '._bv-synh span{flex:1 1 100%}' + N7 + '._bv-mynd{aspect-ratio:240/70}',
      SIMI_ + M + '._sm-l input,' + SIMI_ + M + '._sm-l select,' + SIMI_ + M + '._sm-l textarea{font-size:16px!important}',
      M + '._bv-val{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px}' + M + '._bv-kort{display:flex;flex-direction:column;gap:9px;padding:14px;border:1px solid #b9bfca;border-radius:12px;background:#fff}' + M + '._bv-kort._bv-nyr{border:2px solid #e25500}',
      M + '._bv-kort h3{margin:0;font:700 16px/1.25 "IBM Plex Sans",system-ui,sans-serif;color:#141822}' + M + '._bv-kort p{margin:0;font-size:13.5px;line-height:1.45;color:#3a4250;flex:1}' + M + '._bv-kort>div{display:flex;flex-wrap:wrap;gap:8px}' + M + '._bv-kort>div button{flex:1 1 120px}',
      M + '._bv-gluggi>div:last-child{border-radius:0}',
      M + '._bv-mynd{aspect-ratio:240/104;height:auto;border-radius:8px;border:1px solid #cdd9ea;overflow:hidden;background:#e9f0fa;display:block;width:100%;box-sizing:border-box}',
      M + '._bv-vist{margin:16px 0 0}' + M + '._bv-vist h4{margin:0 0 6px;font:600 13.5px/1.2 "IBM Plex Sans",system-ui,sans-serif;color:#141822}' + M + '._bv-rod{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid #e2e6ed;font-size:13.5px;line-height:1.35;color:#141822}' + M + '._bv-rod span{flex:1;min-width:0}' + M + '._bv-rod small{display:block;font-size:12.5px;color:#525b6b}'
    ].join('\n');
    const st = document.createElement('style'); st.id = '_bv-stil'; st.textContent = css; (document.head || document.documentElement).appendChild(st);
  }
  const mork = ov => { if (A().mork) A().mork(ov); ov.firstElementChild.classList.add('_bv-gluggi'); };   // á milli hauss og botnstiku appsins (550)

  // ───────────────────────────── valglugginn ─────────────────────────────
  const MYND_NY = '<svg class="_bv-mynd" viewBox="0 0 240 112" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="240" height="112" fill="#e9f0fa"/><rect width="240" height="16" fill="#0b2851"/><rect y="16" width="240" height="2" fill="#ff6702"/><rect x="12" y="6" width="44" height="4" rx="2" fill="#fff"/><rect x="12" y="25" width="118" height="7" rx="2" fill="#0b1c3d"/><rect x="12" y="38" width="105" height="18" rx="2" fill="#fff" stroke="#cdd9ea"/><rect x="123" y="38" width="105" height="18" rx="2" fill="#fff" stroke="#cdd9ea"/><rect x="12" y="62" width="216" height="60" rx="2" fill="#fff" stroke="#cdd9ea"/><rect x="18" y="67" width="204" height="8" rx="2" fill="#12396c"/>' +
    [0, 1, 2].map(i => [22, 126].map(x => '<rect x="' + x + '" y="' + (80 + i * 10) + '" width="6" height="6" rx="1.5" fill="#ff6702"/><rect x="' + (x + 11) + '" y="' + (81.5 + i * 10) + '" width="' + (70 - i * 9) + '" height="3" rx="1.5" fill="#7f8ca6"/>').join('')).join('') + '</svg>';
  const MYND_VENJ = '<svg class="_bv-mynd" viewBox="0 0 240 112" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="240" height="112" fill="#fff"/><rect width="36" height="4" fill="#F07A1E"/><rect x="36" width="204" height="4" fill="#1b1b1b"/><rect x="12" y="12" width="52" height="7" rx="2" fill="#1b1b1b"/><rect x="188" y="12" width="40" height="7" rx="2" fill="#C0341D"/><rect x="12" y="25" width="216" height="1.5" fill="#C0341D"/><rect x="12" y="33" width="105" height="16" rx="2" fill="#fbeee7" stroke="#cbd5e1"/><rect x="123" y="33" width="105" height="16" rx="2" fill="#fbeee7" stroke="#cbd5e1"/>' +
    [58, 65, 72, 84, 91, 98, 105].map((y, i) => '<rect x="12" y="' + y + '" width="' + [200, 214, 150, 206, 214, 180, 120][i] + '" height="3" rx="1.5" fill="#a9b2c0"/>').join('') + '</svg>';
  const stadaTexti = f => f.undirritadur ? 'Staðfestur' + (f.undirritad_dags ? ' ' + dags(f.undirritad_dags) : '') : f.sent_at ? 'Sent ' + dags(f.sent_at) + ', bíður staðfestingar' : 'Drög, ekki sent';
  let opnar = false;
  async function velja(fid) {
    const h = vf(), S = window.ThjSamningur; if (!h || !S) { alert('Tilboð & samningar eru ekki hlaðin — endurhladdu síðuna.'); return; }
    if (!+fid) return opna(0);
    if (opnar) return; opnar = true;
    let vistad = [], nafn = '';
    try {
      if (window.AppSettings && AppSettings.load) await AppSettings.load();
      vistad = h.getHub().filter(f => f && +f.fid === +fid && [TEG, 'slksamn', 'brksamn'].indexOf(f.type) >= 0);
      const co = ((window.Companies && Companies.list) || []).find(x => +x.id === +fid); nafn = (co && co.nafn) || (vistad[0] && vistad[0].customer && vistad[0].customer.nafn) || '';
    } catch (e) { alert('Náði ekki í samninga félagsins: ' + ((e && e.message) || e)); return; } finally { opnar = false; }
    stilar();
    const heiti = { bvsamn: NAFN, slksamn: 'Venjulegur, slökkvitæki', brksamn: 'Venjulegur, brunakerfi' };
    const nyjast = f => String(f.updated_at || f.sent_at || f.date || '');
    vistad.sort((a, b) => nyjast(b).localeCompare(nyjast(a)));
    const m = h.modal('Nýr þjónustusamningur',
      (nafn ? '<p style="margin:0 0 12px;font-size:14px;color:#3a4250">Fyrir <b style="color:#141822">' + esc(nafn) + '</b></p>' : '') +
      '<div class="_bv-val"><div class="_bv-kort _bv-nyr">' + MYND_NY + '<h3>' + NAFN + '</h3><p>' + HEITI + '. Á við um alla þjónustu á einu blaði: brunakerfi, slökkvitæki, stigleiðslur, úðakerfi, slökkvikerfi, neyðarlýsingu og eldvarnaeftirlit. Búnaðurinn er sóttur úr skýrslum og tækjaskrá.</p><div><button type="button" class="_bv-t _bv-g" data-bv="nyr">Velja þennan</button></div></div>' +
      '<div class="_bv-kort">' + MYND_VENJ + '<h3>Venjulegur samningur</h3><p>Eldra formið. Ein þjónusta í hverjum samningi: slökkvitæki eða brunakerfi.</p><div><button type="button" class="_bv-t" data-bv="slk">Slökkvitæki</button><button type="button" class="_bv-t" data-bv="brk">Brunakerfi</button></div></div></div>' +
      (vistad.length ? '<div class="_bv-vist"><h4>Vistaðir samningar</h4>' + vistad.map((f, i) => '<div class="_bv-rod"><span>' + heiti[f.type] + '<small>' + esc(dags(f.date)) + ' · ' + esc(stadaTexti(f)) + '</small></span><button type="button" class="_bv-t" data-vist="' + i + '">Opna</button></div>').join('') + '</div>' : ''),
      '<button id="_th-cancel" type="button" class="_bv-t">Loka</button>');
    mork(m.ov);
    m.ov.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-bv],[data-vist]'); if (!b) return;
      m.close();
      if (b.dataset.vist != null) { const f = vistad[+b.dataset.vist]; return f.type === TEG ? opna(fid, f.id) : S.opnaVenjulegt(fid, f.kind, f.id); }
      return b.dataset.bv === 'nyr' ? opna(fid) : S.opnaVenjulegt(fid, b.dataset.bv);
    });
  }

  // ───────────────────────────── eyðublaðið ─────────────────────────────
  async function opna(fid, formId) {
    const h = vf(); if (!h || !A().vistaForm) { alert('Tilboð & samningar eru ekki hlaðin — endurhladdu síðuna.'); return; }
    if (opnar) return; opnar = true;
    try {
      if (window.AppSettings && AppSettings.load) await AppSettings.load();
      const til = formId ? h.getHub().find(x => x.id === formId && x.type === TEG) : null;
      if (formId && !til) { alert('Samningurinn fannst ekki lengur.'); return; }
      const o = til ? JSON.parse(JSON.stringify(til)) : await nyttForm(+fid || 0);
      let fann = null; if (!til && o.fid) { try { fann = await finnaBunad(o.fid); o.lidir = fann.lidir; } catch (e) { console.warn('[602] búnaður', e); } }
      teikna(o, fann);
    } catch (e) { alert('Náði ekki í gögn félagsins: ' + ((e && e.message) || e)); }
    finally { opnar = false; }
  }

  function teikna(o, fann, skilabod) {
    const h = vf(); stilar();
    const c = o.customer || {}, v = o.verktaki || {};
    const lidir = Object.assign({}, o.lidir), ord = Object.assign({}, o.ord), auka = (o.auka || []).map(x => Object.assign({}, x));
    let breytt = !!skilabod, eiginNetf = !!o.netf_eigin, medOrd = Object.keys(ord).length > 0;
    const txt = (m, id, g, ph, teg) => '<label class="_sm-l">' + m + '<input id="' + id + '" type="' + (teg || 'text') + '" value="' + esc(g == null ? '' : g) + '" placeholder="' + esc(ph || '') + '"></label>';
    const svaedi = (m, id, g, rows, ph) => '<label class="_sm-l _sm-allt">' + m + '<textarea id="' + id + '" rows="' + rows + '" placeholder="' + esc(ph || '') + '">' + esc(g || '') + '</textarea></label>';
    const val = (m, id, g, kostir) => '<label class="_sm-l">' + m + '<select id="' + id + '">' + kostir.map(k => '<option value="' + esc(k[0]) + '"' + (String(k[0]) === String(g == null ? '' : g) ? ' selected' : '') + '>' + esc(k[1]) + '</option>').join('') + '</select></label>';
    const manAr2 = (m, id, g) => {
      const x = /^(\d{4})-(\d{2})/.exec(String(g || '')), ar = x ? +x[1] : 0, nu = new Date().getFullYear(), arin = []; for (let y = Math.min(ar || nu, nu - 2); y <= Math.max(ar, nu + 10); y++) arin.push(y);
      return '<div class="_sm-l">' + m + '<div style="display:flex;gap:6px"><select id="' + id + '-m" aria-label="' + m + ', mánuður" style="flex:1.4"><option value="">Mánuður</option>' + MAN.map((n, i) => '<option value="' + (i + 1) + '"' + (x && +x[2] === i + 1 ? ' selected' : '') + '>' + n + '</option>').join('') + '</select><select id="' + id + '-a" aria-label="' + m + ', ár" style="flex:1"><option value="">Ár</option>' + arin.map(y => '<option' + (ar === y ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></div></div>';
    };
    const kafli = (heiti, inn) => '<div class="_sm-k"><h3>' + heiti + '</h3><div class="_sm-in">' + inn + '</div></div>';
    const felling = (heiti, undir, inn, opid, id) => '<details class="_bv-d"' + (opid ? ' open' : '') + '><summary><span>' + heiti + (undir != null ? ' <small' + (id ? ' id="' + id + '"' : '') + '>' + esc(undir) + '</small>' : '') + '</span></summary><div>' + inn + '</div></details>';
    const folk = starfsfolk().slice(); if (v.undirritar && folk.indexOf(v.undirritar) < 0) folk.unshift(v.undirritar);
    const upps = UPPSOGN.slice(); if (o.uppsogn && upps.indexOf(o.uppsogn) < 0) upps.unshift(o.uppsogn);
    const tidn = TIDNIR.slice(); if (o.tidni && tidn.indexOf(o.tidni) < 0) tidn.unshift(o.tidni);
    const ab = sjalfgefinAbyrgd(o);
    const body =
      '<div class="_bv-flip"><button type="button" class="_bv-t _bv-a" data-flip="form">Fylla út</button><button type="button" class="_bv-t" data-flip="sja">Sjá samninginn</button></div>' +
      '<div class="_bv-tvo"><div class="_bv-form">' +
      (o.sent_at ? '<p class="_bv-fann">Sent ' + dags(o.sent_at) + (o.sent_til ? ' á ' + esc(o.sent_til) : '') + (o.undirritadur ? '. Staðfest.' : '. Hakaðu við „Staðfest" neðst þegar svar berst.') + '</p>' : '') +
      felling('Viðskiptavinur', [c.nafn, c.heimilisfang].filter(Boolean).join(' · ') || 'ekki valinn',
        '<div class="_sm-g">' + txt('Nafn', '_th-nafn', c.nafn, 'Leita að félagi') + txt('Kennitala', '_th-kt', c.kennitala, '000000-0000') + txt('Heimilisfang', '_th-addr', c.heimilisfang) + '</div><div class="_sm-g">' + txt('Tengiliður á samningnum', '_bv-teng', c.tengilidur) + txt('Netfang', '_bv-netf', c.netfang) + txt('Undirritar f.h. verkkaupa', '_bv-cu', c.undirritar, 'má vera autt') + '</div>', !c.nafn, '_bv-hver') +
      kafli('Búnaðurinn sem við sjáum um', '<div class="_bv-tol"><button type="button" class="_bv-t _bv-a" data-tol="finna">Finna búnaðinn</button><button type="button" class="_bv-t" data-tol="ord">Breyta orðalagi</button><button type="button" class="_bv-t" data-tol="auka">Bæta við lið</button><button type="button" class="_bv-t" data-tol="hreinsa">Taka öll hök af</button></div><p class="_bv-fann" id="_bv-fann" role="status" hidden></p><div id="_bv-fl"></div>') +
      kafli('Gildistími', '<div class="_sm-g">' + manAr2('Gildir frá', '_bv-fra', o.gildir_fra) + manAr2('Gildir til (má vera autt)', '_bv-til', o.gildir_til) + val('Uppsagnarfrestur', '_bv-upps', o.uppsogn, upps.map(x => [x, x])) + '</div>') +
      felling('Verð og sérákvæði', 'má sleppa', '<div class="_sm-g">' + txt('Árlegt verð án vsk (kr.)', '_bv-verd', o.verd == null ? '' : h.grp(o.verd), 'autt = ekki á samningnum') + val('Skoðunarmánuður', '_bv-man', o.manudur, [['', 'ekki á samningnum']].concat(MAN.map((n, i) => [i + 1, n]))) + val('Tíðni þjónustu', '_bv-tid', o.tidni, [['', 'ekki á samningnum']].concat(tidn.map(x => [x, x]))) + '</div><div class="_sm-g">' + svaedi('Sérákvæði', '_bv-ser', o.serakvaedi, 5, 'Prentast sem sér grein') + '</div>' +
        '<div class="_bv-akv"><span>Tilbúin ákvæði, bætast aftast í Sérákvæði</span>' + AKV.map(a => '<button type="button" class="_bv-t" data-akv="' + a.id + '">' + esc(a.heiti) + '</button>').join('') + '</div><div class="_bv-tol" style="margin:10px 0 0"><button type="button" class="_bv-t" data-tol="serverd">Sækja sérverð félagsins</button></div>', !!(o.verd || o.serakvaedi || o.manudur || o.tidni)) +
      felling('Texti samningsins', 'setningin í 1. gr. og ábyrgð', '<div class="_sm-g">' + svaedi('Setningin fremst í 1. gr.', '_bv-inn', o.inngangur || sjalfgefinInngangur(o), 2) + '</div><div class="_sm-g" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">' +
        svaedi('Verktaki (ein lína á atriði)', '_bv-vt', (o.abyrgd_vt || ab.vt).join('\n'), 6).replace(' _sm-allt', '') + svaedi('Verkkaupi (ein lína á atriði)', '_bv-vk', (o.abyrgd_vk || ab.vk).join('\n'), 6).replace(' _sm-allt', '') + '</div><div class="_bv-tol" style="margin:10px 0 0"><button type="button" class="_bv-t" data-tol="textar">Setja upphaflega textann aftur</button></div>', !!(o.inngangur || o.abyrgd_vt || o.abyrgd_vk)) +
      kafli('Undirritun', '<div class="_sm-g">' + val('Undirritar f.h. okkar', '_bv-vu', v.undirritar, [['', 'veldu']].concat(folk.map(n => [n, n]))) + txt('Dagsetning samnings', '_th-date', o.date, '', 'date') + '</div><div class="_sm-g"><label class="_bv-h' + (o.undirritadur ? ' _bv-ja' : '') + '"><input type="checkbox" id="_bv-und"' + (o.undirritadur ? ' checked' : '') + '>Staðfest með tölvupósti</label>' + txt('Staðfest dags.', '_bv-ud', o.undirritad_dags, '', 'date') + '</div><p class="_sm-hint">Undirskrift starfsmannsins kemur sjálf á samninginn.</p>') +
      '</div><div class="_bv-syn"><div class="_bv-synh"><span id="_bv-fjs" role="status">Samningurinn</span><button type="button" class="_bv-t" data-tol="pdf">Sækja PDF</button><button type="button" class="_bv-t" data-tol="profill">Setja á prófíl</button></div><div class="_bv-rammi"><div class="_bv-kassi"><iframe title="Samningurinn eins og hann prentast" tabindex="-1"></iframe></div></div></div></div>';
    const m = h.modal(esc(HEITI), body, '<button id="_th-cancel" type="button" class="_bv-t">Loka</button><button id="_th-print" type="button" class="_bv-t">Prenta</button><button id="_th-save" type="button" class="_bv-t _bv-a">Vista</button><button id="_bv-send" type="button" class="_bv-t _bv-g">Vista og senda</button>');
    const ov = m.ov, g = id => ov.querySelector('#' + id), gildi = id => ((g(id) || {}).value || '').trim(), tvo = ov.querySelector('._bv-tvo');
    ov.firstElementChild.style.maxWidth = '1240px'; g('_th-save').parentNode.style.flexWrap = 'wrap'; g('_th-save').parentNode.classList.add('_bv-foturg');
    mork(ov);

    const synaFann = t => { const p = g('_bv-fann'); p.hidden = !t; p.textContent = t || ''; };
    const fannTexti = r => r && r.fundid.length ? 'Fann í kerfinu: ' + r.fundid.join(' · ') + '. Farðu yfir hökin.' : 'Enginn búnaður er skráður á staðinn. Hakaðu við það sem á að vera á samningnum.';
    // Sundurliðunin (tilbúnir liðir) er falin þar til beðið er um hana; hún opnast sjálf á samningi sem ber slíka liði.
    const sund = {}; FLOKKAR.forEach(F => { if ((F.tilb || []).some(l => lidir[l[0]])) sund[F.id] = true; });
    function teiknaFlokka() {
      const rot = g('_bv-fl'), aftur = window.Stodugt && Stodugt.vernda ? Stodugt.vernda(rot) : null;
      const hak = l => '<label class="_bv-h' + (lidir[l[0]] ? ' _bv-ja' : '') + '"><input type="checkbox" data-lid="' + l[0] + '"' + (lidir[l[0]] ? ' checked' : '') + '>' + esc(l[1]) + '</label>';
      rot.innerHTML = FLOKKAR.map(F => {
        const tilb = F.tilb || [], valdirT = tilb.filter(l => lidir[l[0]]).length;
        const valdir = alla(F).filter(l => lidir[l[0]]), au = auka.map((x, i) => [x, i]).filter(x => x[0].fl === F.id);
        return '<div class="_bv-fl"><h4><span>' + esc(F.heiti) + '</span><span class="_bv-hn">' +
          (tilb.length ? '<button type="button" class="_bv-allt" data-sund="' + F.id + '" aria-expanded="' + (sund[F.id] ? 'true' : 'false') + '">' + (sund[F.id] ? 'Fela sundurliðun' : 'Sundurliða' + (valdirT ? ' (' + valdirT + ' valdir)' : '')) + '</button>' : '') +
          (F.lidir.length > 1 ? '<button type="button" class="_bv-allt" data-allt="' + F.id + '">' + (F.lidir.every(l => lidir[l[0]]) ? 'Ekkert' : 'Allt') + '</button>' : '') + '</span></h4><div class="_bv-li">' + F.lidir.map(hak).join('') + '</div>' +
          (sund[F.id] ? '<div class="_bv-li _bv-sund">' + tilb.map(hak).join('') + '</div>' : '') +
          (medOrd && valdir.length ? '<div class="_bv-ordin">' + valdir.map(l => '<label class="_sm-l">' + esc(l[1]) + '<input type="text" data-ord="' + l[0] + '" value="' + esc(ord[l[0]] != null ? ord[l[0]] : l[2]) + '"></label>').join('') + '</div>' : '') +
          au.map(x => '<div class="_bv-aukal"><label class="_sm-l">Liður<input type="text" data-auka="' + x[1] + '" data-r="heiti" value="' + esc(x[0].heiti) + '"></label><label class="_sm-l">Hvað er gert<input type="text" data-auka="' + x[1] + '" data-r="lysing" value="' + esc(x[0].lysing) + '"></label><button type="button" class="_bv-t" data-aukaut="' + x[1] + '" aria-label="Taka liðinn út" style="padding:0!important">×</button></div>').join('') + '</div>';
      }).join('');
      if (aftur) aftur();
    }
    // Ábyrgð og 1. gr. fylgja hökunum þar til textanum er breytt með höndum.
    const upphafl = () => { const f = { lidir: lidir, customer: { heimilisfang: gildi('_th-addr') } }, a = sjalfgefinAbyrgd(f); return { inn: sjalfgefinInngangur(f), vt: a.vt.join('\n'), vk: a.vk.join('\n') }; };
    const eigin = { inn: !!o.inngangur, vt: !!o.abyrgd_vt, vk: !!o.abyrgd_vk };
    const REITIR = { inn: '_bv-inn', vt: '_bv-vt', vk: '_bv-vk' };
    const fylgja = () => { const u = upphafl(); Object.keys(REITIR).forEach(k => { if (!eigin[k]) g(REITIR[k]).value = u[k]; }); };
    const manNu = id => { const a = gildi(id + '-m'), b = gildi(id + '-a'); return a && b ? b + '-' + p2(a) : ''; };
    const linur = id => gildi(id).split('\n').map(x => x.trim()).filter(Boolean);
    function smida() {
      const nu = new Date().toISOString(), hr = {}, hord = {}; Object.keys(lidir).forEach(k => { if (lidir[k]) { hr[k] = 1; if (ord[k] != null) hord[k] = ord[k]; } });
      const vt = gildi('_bv-verd'), verd = vt === '' ? null : h.pn(vt), und = g('_bv-und').checked;
      return {
        id: o.id, type: TEG, kind: KIND, fid: o.fid, rodId: o.rodId || null, sent_at: o.sent_at || '', sent_til: o.sent_til || '', created_at: o.created_at || nu, updated_at: nu, date: gildi('_th-date') || iDag(),
        customer: { nafn: gildi('_th-nafn'), kennitala: gildi('_th-kt'), heimilisfang: gildi('_th-addr'), netfang: gildi('_bv-netf'), tengilidur: gildi('_bv-teng'), undirritar: gildi('_bv-cu') },
        verktaki: Object.assign({}, v, { undirritar: gildi('_bv-vu') }), lidir: hr, ord: hord, auka: auka.filter(x => String(x.heiti || '').trim()).map(x => ({ fl: x.fl, heiti: x.heiti.trim(), lysing: String(x.lysing || '').trim() })),
        netf_eigin: eiginNetf && !!gildi('_bv-netf'), inngangur: eigin.inn ? gildi('_bv-inn') : '', abyrgd_vt: eigin.vt ? linur('_bv-vt') : null, abyrgd_vk: eigin.vk ? linur('_bv-vk') : null,
        manudur: +gildi('_bv-man') || null, tidni: gildi('_bv-tid'), verd: verd, serakvaedi: gildi('_bv-ser'), gildir_fra: manNu('_bv-fra'), gildir_til: manNu('_bv-til'), uppsogn: gildi('_bv-upps'),
        undirritadur: und, undirritad_dags: und ? (gildi('_bv-ud') || iDag()) : '', an_vsk: Math.round(verd || 0), vsk: Math.round((verd || 0) * h.VSK), m_vsk: Math.round((verd || 0) * (1 + h.VSK))
      };
    }

    // ── forskoðun: sama skjal og prentast, uppfært á staðnum svo ekkert blikki ──
    const fr = ov.querySelector('._bv-kassi iframe'), kassi = ov.querySelector('._bv-kassi'); let ramP = null, tim = null;
    const rammi = () => ramP || (ramP = new Promise(ok => { fr.style.width = '794px'; fr.style.height = '1123px'; fr.onload = () => ok(fr.contentDocument); fr.srcdoc = anSkriftu(html(smida())); }).then(async d => { snidaSyn(d); try { await Promise.all(['400', '500', '600', '700'].map(w => d.fonts.load(w + ' 12px Poppins', 'Þjónusta'))); } catch (_) {} return d; }));
    function snidaSyn(d) {
      const br = kassi.parentNode.clientWidth - (ov.classList.contains('_sm-mid') ? 12 : 20); if (br < 60) return;
      const n = snida(d), hh = n * 1123 + (n - 1) * 14, s = br / 794;
      fr.style.height = hh + 'px'; fr.style.transform = 'scale(' + s + ')'; kassi.style.width = br + 'px'; kassi.style.height = Math.round(hh * s) + 'px';
      const of = klippt(d).length > 0, vantar = ofyllt(smida()), fj = g('_bv-fjs'); fj.style.color = of || vantar.length ? '#ffb38a' : ''; fj.textContent = of ? OF_LANGT : vantar.length ? 'Eftir að fylla út: ' + vantar.join(' ') : n === 1 ? 'Kemst á eina síðu' : 'Nær yfir ' + n + ' síður';
    }
    async function syna() {
      if (!ov.isConnected || kassi.parentNode.clientWidth < 60) return;
      const d = await rammi(); if (!ov.isConnected || !d || !d.body) return;
      d.body.innerHTML = new DOMParser().parseFromString(anSkriftu(html(smida())), 'text/html').body.innerHTML; snidaSyn(d);
    }
    const synaBratt = () => { clearTimeout(tim); tim = setTimeout(() => syna().catch(e => console.warn('[602] forskoðun', e)), 250); };
    const staerd = () => { if (!ov.isConnected) window.removeEventListener('resize', staerd); else { mork(ov); synaBratt(); } }; window.addEventListener('resize', staerd);
    const breyting = () => { breytt = true; synaBratt(); };

    // ── tólin ──
    async function finna(sjalf) {
      if (!o.fid) { synaFann('Veldu viðskiptavin fyrst, þá finn ég búnaðinn.'); return; }
      const r = sjalf || await finnaBunad(o.fid); if (!sjalf && r.fundid.length) { Object.keys(lidir).forEach(k => delete lidir[k]); Object.assign(lidir, r.lidir); teiknaFlokka(); fylgja(); breyting(); }
      synaFann(fannTexti(r));
    }
    async function serverd() {
      const a = A(), d = a.serverdFelags ? await a.serverdFelags(gildi('_th-kt'), o.fid) : null;
      const hok = hokUr(lidir);
      const t = d ? a.byggjaSerakvaedi(hok, gildi('_th-kt'), d.felag, d.r) : null; if (!t) { alert('Ekkert sérverð er skráð á félagið fyrir það sem er hakað.'); return; }
      const ser = g('_bv-ser'); ser.value = setjaServerd(ser.value, t); breyting(); toast('Verð sótt úr sérverði „' + d.felag + '"');
    }
    async function akv(id) {
      const S = window.SprinklerSamningur || {}; let vis = null;
      if (id === 'visitala' && S.visitala) { try { vis = await Promise.race([S.visitala(), new Promise(ok => setTimeout(() => ok(null), 5000))]); } catch (_) {} }   // nýjasta birta gildi Hagstofu; náist það ekki stendur hornklofi
      const t = akvaediTexti(id, { customer: { nafn: gildi('_th-nafn'), heimilisfang: gildi('_th-addr') }, lidir: lidir, date: gildi('_th-date') || iDag(), verd: x => (S.verd ? S.verd(x) : null), visitala: vis });
      const s = g('_bv-ser'), fyrir = s.value, nytt = baetaVid(fyrir, t);
      if (nytt === fyrir) { toast('Ákvæðið er þegar í Sérákvæðum'); return; }
      s.value = nytt; s.closest('details').open = true; breyting();
      const i = nytt.indexOf('[', nytt.length - t.length), j = i >= 0 ? nytt.indexOf(']', i) : -1;
      if (j > i) { s.focus(); s.setSelectionRange(i, j + 1); toast('Bætt við. Fylltu út ' + nytt.slice(i, j + 1)); } else toast('Bætt við Sérákvæði');
    }
    // Ófylltur hornklofi fer aldrei til viðskiptavinar. Vista er aldrei stöðvuð.
    function utHaeft(f) {
      const of = ofyllt(f); if (!of.length) return true;
      alert(OFYLLT_TXT(of));
      const s = g('_bv-ser'), i = s.value.indexOf(of[0]); if (i >= 0) { s.closest('details').open = true; s.focus(); s.setSelectionRange(i, i + of[0].length); }
      return false;
    }
    function gild(f) {
      if (!f.customer.nafn) { alert('Veldu viðskiptavin.'); return false; }
      if (!FLOKKAR.some(F => lidirFlokks(f, F).length)) { alert('Hakaðu við að minnsta kosti einn lið.'); return false; }
      for (const [id, n] of [['_bv-fra', 'Gildir frá'], ['_bv-til', 'Gildir til']]) if (!!gildi(id + '-m') !== !!gildi(id + '-a')) { alert(n + ': veldu bæði mánuð og ár.'); return false; }
      if (f.gildir_fra && f.gildir_til && f.gildir_til < f.gildir_fra) { alert('„Gildir til" er á undan „Gildir frá".'); return false; }
      return true;
    }
    const TOL = {
      finna: async () => { if (await samaFelag()) await finna(); }, serverd: async () => { if (await samaFelag()) await serverd(); },
      ord: () => { medOrd = !medOrd; teiknaFlokka(); },
      auka: () => { const fl = (FLOKKAR.find(F => alla(F).some(l => lidir[l[0]])) || FLOKKAR[0]).id; auka.push({ fl: fl, heiti: '', lysing: '' }); teiknaFlokka(); const i = ov.querySelector('[data-auka="' + (auka.length - 1) + '"]'); if (i) i.focus(); },
      hreinsa: () => { Object.keys(lidir).forEach(k => delete lidir[k]); teiknaFlokka(); fylgja(); synaFann(''); breyting(); },
      textar: () => { Object.keys(eigin).forEach(k => { eigin[k] = false; }); fylgja(); breyting(); },
      pdf: async () => { if (!(await samaFelag())) return; const f = smida(); if (!gild(f) || !utHaeft(f)) return; const u = URL.createObjectURL(skra64(await pdfUr(html(f)), skjalNafn(f))), a = document.createElement('a'); a.href = u; a.download = skjalNafn(f); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); },
      profill: async () => {
        if (!(await samaFelag())) return; const f = smida(); if (!gild(f) || !utHaeft(f)) return; if (!f.fid) { alert('Samningurinn er ekki tengdur við fyrirtæki í kerfinu.'); return; }
        if ((CompanyAttachments.list(f.fid) || []).some(x => x.name === skjalNafn(f)) && !confirm('Samningur með þessu nafni er þegar á prófílnum. Bæta öðru eintaki við?')) return;
        if (await aProfil(f, await pdfUr(html(f)))) toast('Samningurinn er kominn á prófílinn');
      }
    };
    // Einn lás á alla takkana: Vista og strax á eftir Senda skráði samninginn tvisvar meðan fyrri vistunin var í gangi.
    let upptekid = false;
    async function medan(b, fn) {
      if (upptekid) return; upptekid = true;
      const takkar = [].slice.call(ov.querySelectorAll('[data-tol],#_th-print,#_th-save,#_bv-send')); takkar.forEach(x => { x.disabled = true; });
      try { await fn(); } catch (e) { alert('Tókst ekki: ' + ((e && e.message) || e)); } finally { upptekid = false; takkar.forEach(x => { x.disabled = false; }); }
    }

    // ── atburðir ──
    ov.addEventListener('click', e => {
      const ut = e.target === ov || (e.target.closest && e.target.closest('#_th-x, #_th-cancel'));
      if (ut && breytt && !confirm('Loka án þess að vista samninginn?')) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    ov.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.dataset.tol) medan(b, TOL[b.dataset.tol]);
      else if (b.dataset.flip) { const sja = b.dataset.flip === 'sja'; tvo.classList.toggle('_bv-sja', sja); ov.querySelectorAll('[data-flip]').forEach(x => x.classList.toggle('_bv-a', x === b)); if (sja) syna(); }
      else if (b.dataset.akv) medan(b, () => akv(b.dataset.akv));
      else if (b.dataset.sund) { sund[b.dataset.sund] = !sund[b.dataset.sund]; teiknaFlokka(); }
      else if (b.dataset.allt) { const F = FLOKKAR.find(x => x.id === b.dataset.allt), allt = F.lidir.every(l => lidir[l[0]]); if (allt) alla(F).forEach(l => { delete lidir[l[0]]; }); else F.lidir.forEach(l => { lidir[l[0]] = 1; }); teiknaFlokka(); fylgja(); breyting(); }
      else if (b.dataset.aukaut != null) { auka.splice(+b.dataset.aukaut, 1); teiknaFlokka(); breyting(); }
    });
    ov.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.ord) ord[t.dataset.ord] = t.value;
      else if (t.dataset.auka != null) auka[+t.dataset.auka][t.dataset.r] = t.value;
      Object.keys(REITIR).forEach(k => { if (t.id === REITIR[k]) eigin[k] = true; });
      if (t.id === '_th-addr') fylgja();
      if (t.id === '_bv-netf') eiginNetf = true;   // skrifað með höndum: viðtakandinn er valinn. Annars ræður Vidtakandi (381).
      if (t.id === '_th-nafn' || t.id === '_th-addr') g('_bv-hver').textContent = [gildi('_th-nafn'), gildi('_th-addr')].filter(Boolean).join(' · ') || 'ekki valinn';
      breyting();
    });
    ov.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.lid) { if (t.checked) lidir[t.dataset.lid] = 1; else delete lidir[t.dataset.lid]; t.parentNode.classList.toggle('_bv-ja', t.checked); if (medOrd) teiknaFlokka(); fylgja(); }
      if (t.id === '_bv-und') { t.parentNode.classList.toggle('_bv-ja', t.checked); if (t.checked && !g('_bv-ud').value) g('_bv-ud').value = iDag(); }
      if (t.id === '_bv-verd') { const n = gildi('_bv-verd'); t.value = n === '' ? '' : h.grp(h.pn(n)); }
      if (t.id === '_th-kt' || t.id === '_th-nafn') setTimeout(() => samaFelag().catch(e => console.warn('[602] félagið', e)), 0);   // leitin (377) fyllir reitina hvern á eftir öðrum
      breyting();
    });
    // ── félagið ──
    // Formið er bundið við EINN stað. Veljist annað félag byrjar nýr samningur: auðkenni, skráning, netfang, búnaður, verð og staðfesting fylgja
    // aldrei á milli félaga. Allt sem vistar, prentar eða sendir bíður eftir samaFelag(); false = formið var teiknað upp á nýtt fyrir annað félag.
    const ktt = x => String(x || '').replace(/\D+/g, '');
    let bundid = { nafn: String(c.nafn || '').trim(), kt: ktt(c.kennitala), addr: String(c.heimilisfang || '').trim() }, valinn = null, rodin = Promise.resolve(true);
    g('_th-nafn').addEventListener('fl:valinn', e => { valinn = e.detail || null; });
    const samaFelag = () => (rodin = rodin.catch(() => true).then(r => r && ov.isConnected ? tengja() : false));
    async function tengja() {
      for (;;) {
        let val = valinn, r; valinn = null;
        if (val && String(val.nafn).trim() !== gildi('_th-nafn')) val = null;   // skrifað yfir valið með höndum
        try { r = await bera(val); } catch (e) { valinn = valinn || val; throw e; }
        if (r !== 'aftur') return r;
      }
    }
    // Var öðru félagi valið á meðan flett var upp? 'aftur' = bera það nýja; true = verið að skrifa í reitinn, change-atburðurinn kemur á eftir.
    function breyttist(nu) {
      if (valinn) return 'aftur';
      if (gildi('_th-nafn') === nu.nafn && ktt(gildi('_th-kt')) === nu.kt) return null;
      return document.activeElement === g('_th-nafn') || document.activeElement === g('_th-kt') ? true : 'aftur';
    }
    async function bera(val) {
      const sb = SB(), nafn = gildi('_th-nafn'), kt = ktt(gildi('_th-kt')), varTengt = !!(+o.fid || bundid.kt.length === 10), sidasta = { nafn: nafn, kt: kt, addr: gildi('_th-addr') };
      if (!nafn || (!val && nafn === bundid.nafn && kt === bundid.kt)) return true;
      if (!sb) throw new Error('engin tenging við gagnagrunn');
      let nyr = val ? +val.id || 0 : 0;
      if (val && !nyr && bundid.kt.length === 10 && ktt(val.kt) === bundid.kt) return true;   // lögheitið á sömu kennitölu, sami staður
      if (!val) {
        const r = await sb.from('fyrirtaeki').select('id,kennitala').eq('nafn', nafn).is('deleted_at', null).limit(50); if (r.error) throw r.error;
        const st = breyttist(sidasta); if (st) return st;
        const l = r.data || [], m = l.filter(x => ktt(x.kennitala) === kt);
        if (+o.fid && l.some(x => +x.id === +o.fid)) return true;
        const x = m.length === 1 ? m[0] : l.length === 1 && (kt.length !== 10 || kt === bundid.kt) ? l[0] : null;
        if (x) nyr = +x.id;
        else if (varTengt && !l.length && (nafn === bundid.nafn || (kt.length === 10 && kt === bundid.kt))) return true;   // nafn eða kennitala löguð á samningnum
      }
      if (nyr && nyr === +o.fid) return true;
      if (!varTengt) return tengjaAutt(nyr, sidasta);
      if (!nyr && +o.fid && confirm('Á samningurinn áfram að vera á prófíl „' + bundid.nafn + '“ með „' + nafn + '“ sem verkkaupa?\n\nVeldu Hætta við ef hann er fyrir annað félag.')) { bundid = sidasta; return true; }
      return skipta(nyr, val, sidasta);
    }
    // Fyrsta félagið á autt form: það sem er þegar fyllt út stendur.
    async function tengjaAutt(nyr, nu) {
      if (nyr) {
        const r = await SB().from('fyrirtaeki').select('id,kennitala,heimilisfang,netfang,tengilidur').eq('id', nyr).maybeSingle(); if (r.error) throw r.error;
        const x = r.data; if (!x) throw new Error('félagið fannst ekki');
        o.fid = +x.id;
        [['_th-kt', x.kennitala], ['_th-addr', x.heimilisfang], ['_bv-netf', x.netfang], ['_bv-teng', x.tengilidur]].forEach(y => { if (!gildi(y[0]) && y[1]) g(y[0]).value = y[1]; });
        fylgja(); synaBratt(); if (!Object.keys(lidir).length) finna().catch(e => console.warn('[602] búnaður', e));
      }
      bundid = { nafn: nu.nafn, kt: ktt(gildi('_th-kt')), addr: gildi('_th-addr') }; return true;
    }
    async function skipta(nyr, val, nu) {
      const n = await nyttForm(nyr), eldra = smida(); let fannst = null;
      if (nyr) { try { fannst = await finnaBunad(nyr); n.lidir = fannst.lidir; } catch (e) { console.warn('[602] búnaður', e); } }
      else {
        const addr = val ? String(val.addr || '').trim() : nu.addr;
        n.customer = { nafn: nu.nafn, kennitala: nu.kt !== bundid.kt ? gildi('_th-kt') : '', heimilisfang: addr !== bundid.addr ? addr : '', netfang: '', tengilidur: '', undirritar: '' };
      }
      n.date = eldra.date; n.verktaki = eldra.verktaki;   // aðeins okkar hlið: gildistími, ábyrgð, liðir og verð voru samin við hitt félagið
      if (!ov.isConnected) return false;
      const st = breyttist(nu); if (st) return st;
      m.close(); teikna(n, fannst, 'Nýr samningur fyrir „' + n.customer.nafn + '“.' + (o.created_at ? ' Sá sem var vistaður fyrir „' + bundid.nafn + '“ er óbreyttur.' : ''));
      return false;
    }

    g('_th-print').onclick = () => medan(g('_th-print'), async () => { if (!(await samaFelag())) return; const f = smida(); if (!gild(f) || !utHaeft(f)) return; const t = html(f); await iRamma(t, await leturInnfellt()); h.printDoc(t); });
    async function vistaNu() {
      if (!(await samaFelag())) return null;
      const f = smida(); if (!gild(f)) return null;
      if (!f.fid && !confirm('Samningurinn er ekki tengdur við fyrirtæki í kerfinu og fer því ekki á prófíl. Vista samt?')) return null;
      await vista(f, o); o = f; breytt = false; return f;
    }
    g('_th-save').onclick = () => medan(g('_th-save'), async () => { const f = await vistaNu(); if (!f) return; m.close(); await A().saekjaStodu(true); try { TilbodHub.render(); } catch (_) {} toast(f.undirritadur ? 'Staðfestur samningur skráður' : 'Samningurinn vistaður'); });
    g('_bv-send').onclick = () => medan(g('_bv-send'), async () => {
      if (!(window.ReceiptSender && ReceiptSender.compose)) { alert('Póstglugginn er ekki hlaðinn — endurhladdu síðuna.'); return; }
      if (!(await samaFelag()) || !utHaeft(smida())) return;
      const f = await vistaNu(); if (!f) return; m.close(); await A().saekjaStodu(true);
      // PDF-ið sem fór til viðskiptavinar fer líka á prófílinn hans.
      await A().senda(f, { heiti: HEITI, skra: skjalNafn(f), til: f.netf_eigin ? f.customer.netfang : '', pdf: () => pdfUr(html(f)), eftir: async b => { if (b && f.fid && await aProfil(f, b)) toast('Samningurinn er líka kominn á prófílinn'); } });
    });
    teiknaFlokka(); fylgja(); if (fann || skilabod) synaFann([skilabod, fann ? fannTexti(fann) : ''].filter(Boolean).join(' ')); syna().catch(() => {});
  }

  // ───────────────────────────── tengt við Tilboð & samningar ─────────────────────────────
  let tilr = 0;
  (function skraTegund() {
    const T = window.TilbodHub; if (!T || !T.skra || !T.vf) { if (tilr++ < 40) setTimeout(skraTegund, 300); return; }
    T.skra(TEG, {
      maUt: maUt, label: HEITI, merki: NAFN, stutt: 'Samningar', plata: 'gull', flokkur: 'samningur', takki: NAFN, fremst: true, titill: NAFN + ': ' + HEITI + ', á við um alla þjónustu á einu blaði',
      opna: f => (f && f.id ? opna(f.fid, f.id) : opna(0)), html: html, undir: f => stadaTexti(f) + ((f.customer && f.customer.heimilisfang) ? ' · ' + f.customer.heimilisfang : '')
    });
  })();
  window.BrunavarnaSamningur = { nafn: NAFN, velja: velja, opna: opna, html: html, pdfUr: pdfUr, snida: snida, klippt: klippt,
    // 604 Skjalasnið: útlitið og PDF-teiknarinn eru hér og eru sótt héðan, svo öll skjöl kerfisins beri sama útlit.
    utlit: { LOGO: LOGO, CSS: CSS, LETUR: LETUR, HAK: HAK }, pdfAfSkjali: pdfAfSkjali, leturInnfellt: leturInnfellt, jspdfHlada: jspdf, anSkriftu: anSkriftu, vista: vista, urSkyrslu: urSkyrslu, urTaekjum: urTaekjum, finnaBunad: finnaBunad, skraning: skraning, tegundir: tegundir, flokkar: FLOKKAR,
    venj: VENJ, hokUr: hokUr, tidnir: TIDNIR, akvaedi: AKV.map(a => ({ id: a.id, heiti: a.heiti })), akvaediTexti: akvaediTexti, baetaVid: baetaVid, ofyllt: ofyllt, maUt: maUt, setjaServerd: setjaServerd };
})();
