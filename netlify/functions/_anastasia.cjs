// _anastasia.cjs — heili Anastasiu (12.12.2026): flokkun pósts frá viðskiptavinum, hvað liggur á, og kennsla Agnars.
//
// Agnar 12.12.2026: „lærir að þekkja hvað liggur á að svara, að ég geti kennt hvernig eigi að svara, hvaða verkferli fari
// í gang við hvern flokk … einbeitir sér aðeins að svörum til viðskiptavina."
//
// HREIN FÖLL efst (prófuð í test/anastasia.test.cjs, engin nettenging). Flokkarnir, mynstrin og kennslan eru GÖGN í
// anastasia_flokkar / anastasia_kennsla / anastasia_ekki_kunnar: nýr flokkur er ný röð, ekki nýr kóði.
// Neðst: kennslaFyrirPost(e) sem drögin (postur-jafnodum, /api/anastasia) kalla á svo kennslan skili sér í svörin.
'use strict';

// Agnar 13.12.2026: „Við þurfum ekki að svara frá brunaholf@brunaholf.is … erum bara að svara fyrir Slökkvitæki ehf."
// Anastasia les því aðeins hólf Slökkvitækis; Brunaholf@ og bokhald@brunaholf eru ekki hennar.
const HOLF = ['eldklar@eldklar.is', 'bokhald@eldklar.is', 'slokkvitaeki@brunaholf.is'];
const UNDIRSKRIFT = 'Kveðja,\nSlökkvitæki ehf\nslokkvitaeki@brunaholf.is';
// Uppsetning hvers svars (fyrirmynd Agnars 13.12.2026): ávarp · kjarni · punktar · hvað fylgir · undirskrift.
const SNID = 'Svarið er stutt: 1) ein eða tvær setningar sem svara spurningunni beint, 2) séu atriðin fleiri en eitt koma þau sem punktalisti, hver lína byrjar á „• “ (mest 5), 3) ein lína um hvað fylgir með ef eitthvað fylgir. Enginn inngangur og engar afsakanir.';
const OKKAR_LEN = /@(brunaholf\.is|eldklar\.is)$/i;
const SJALFVIRKT = /(^|[._+-])(no-?reply|do-?not-?reply|noreply|mailer-daemon|postmaster|notifications?|newsletter|frettabref|news|info-noreply|bounce)([._+-]|@)|@(.*\.)?(zendesk\.com|atlassian\.net|mailchimp\.com|sendgrid\.net)$/i;
const SJALFV_EFNI = /^\s*(automatic reply|sjálfvirkt svar|sjalfvirkt svar|ekki hægt að afhenda|undeliverable|delivery status|out of office|accepted:|declined:|takk fyrir að hafa samband|við höfum móttekið)/i;
// Reikningur, pöntun eða yfirlit TIL okkar frá birgja — ekki erindi frá kúnna.
const BIRGIR_EFNI = /(^reikningur [\w-]+ frá |sölureikningur|solureikningur|söluafhending|sölupöntun|reikningur frá|reikningsyfirlit sent|uppgjörsskýrsl|^invoice \d|^reikningur \d+\s*$|kreditreikningur|verðbreytingar á|hefur veitt þér aðgang|security alert|öryggisviðvörun)/i;
const FRETTABREF = /(brást við í gegnum gmail|reacted to your message|fréttabréf|frettabref|unsubscribe|afskrá þig|afskráning|view in browser|black friday|cyber monday|jólagjöf|jólatilboð|desembertilboð|tilboð mánaðarins|þjónustukönnun|viðhorfskönnun|könnun)/i;
const SOLUMENNSKA = /(hugmynd að nýrri vefsíðu|stuttur fundur\?|hver sér um markaðsmálin|introduction from|introduction meeting|reyndur undirverktaki|viltu senda jólakveðju|auglýsing í|urgent inquiry|quotation on|we are a (leading )?manufacturer)/i;

const lag = (t) => String(t == null ? '' : t).toLowerCase();
const netfang = (t) => lag(t).trim().replace(/\+[^@]*@/, '@');   // gjaldkeri+123@x.is → gjaldkeri@x.is
const len = (t) => { const m = /@([^@\s>]+)$/.exec(netfang(t)); return m ? m[1] : ''; };
const efniKjarni = (t) => lag(t).replace(/^(\s*(re|fw|fwd|sv|vs|aw|svar)\s*:\s*)+/i, '').replace(/\s+/g, ' ').trim();

// Tilvitnaður þráður neðan við nýja textann má ekki ráða flokkun („On … wrote:", „Þann … skrifaði", „-----Original").
function nyrTexti(t) {
  const s = String(t == null ? '' : t);
  const m = /(\bOn [\s\S]{5,160}?\bwrote:|(?:^|\n)\s*(?:From|Frá):[^\n]{3,140}\n\s*(?:Sent|Sendt|Dags|Date):|(?:^|\n)\s*>\s|(?:^|\n)\s*(?:Sent from|Sent with|Get Outlook for|Sent frá)\b|\bÞann [^\n]{5,80} skrifaði|-{3,}\s*Original message|-{3,}\s*Forwarded message|\bFrom: [^\n]{3,80}\bSent: |\b(mán|þri|mið|fim|fös|lau|sun)\.?, \d{1,2}\. [a-zþæöáéíóúý]{3,4}\.? \d{4} kl\. )/i.exec(s);
  return (m && m.index > 0 ? s.slice(0, m.index) : s).trim();
}

const STARFSMANNAMAL = /(launaseð|launase[dð]l|greiðslu launa|uppsagnarfrest|orlofs|skilagrein|christmas bonus|jólabónus|entitlements|payslip|salary|ráðningarsamning|veikindavottorð)/i;
// Lén í menginu nær líka yfir undirlén þess: „teya.com" á við info.teya.com.
function lenIMengi(l, mengi) {
  let x = String(l || '');
  while (x && x.indexOf('.') > 0) { if (mengi.has(x)) return true; x = x.slice(x.indexOf('.') + 1); }
  return false;
}

// Skilar ástæðu (streng) ef pósturinn er EKKI erindi frá viðskiptavini, annars null.
function ekkiKunni(e, ekkiSet) {
  const nf = netfang(e && e.sender_email), l = len(nf), efni = String((e && e.subject) || '');
  if (!nf) return 'enginn sendandi';
  if (OKKAR_LEN.test(nf)) return 'innanhúss';
  if (ekkiSet && (ekkiSet.has(nf) || lenIMengi(l, ekkiSet))) return 'kennt: ekki kúnni';
  // Starfsmannamál (laun, orlof, uppsögn) eru aldrei erindi frá kúnna og eiga ekki heima á borði sem allir sjá.
  if (STARFSMANNAMAL.test(efni)) return 'starfsmannamál';
  if (SJALFVIRKT.test(nf) || SJALFV_EFNI.test(efni)) return 'sjálfvirkt';
  if (BIRGIR_EFNI.test(efni)) return 'reikningur eða tilkynning til okkar';
  // Aðeins NÝI textinn: tilvitnaður þráður („… reacted to your message“) má ekki fela ítrekun kúnna (28.12.2026).
  const texti = efni + ' ' + nyrTexti((e && (e.body_preview || e.snippet)) || '').slice(0, 600);
  if (FRETTABREF.test(texti)) return 'fréttabréf eða auglýsing';
  if (SOLUMENNSKA.test(texti)) return 'sölumennska';
  return null;
}

const TIMASTADFESTING = /(works (well|perfectly)|hentar (bara )?(vel|fínt)|passar (bara )?(vel|fínt))/i;
const BEIDNI = /(ef hægt|hægt væri|væri (mjög |líka |bara )?gott|mögulegt|þarf að|þurfum|geti þið|geturðu|uppfær|(hætt|hættur|hætti) með netfang|(nýtt|nýja|nýtt er) netfang|breytt netfang|would be (great|good|nice)|getið þið|gætuð|gætir þú|vinsamlegast|sendið|senda mér|sendu mér|vantar|óska eftir|hvenær|hvernig|hvaða|hver |can you|could you|please send)/i;

// Flokkun: hvert orð úr monstur.ord sem finnst gefur stig (tvöfalt í efnislínu). Jafnt → lægri `rod` vinnur.
function flokka(e, flokkar) {
  const efni = efniKjarni(e && e.subject), texti = lag(nyrTexti((e && (e.body_preview || e.snippet)) || '')).slice(0, 1500);
  // Stutt þakkar-/staðfestingarskeyti án spurningar eða beiðni ræður flokknum af TEXTANUM einum: efnislína eldri
  // þráðar („Gjaldþrotaskipti“, „Brunakerfisskýrsla“) á ekki að gera „takk“ að greiðslu- eða skýrslumáli.
  const takk = (flokkar || []).find((f) => f.svara === false && f.virkur !== false);
  if (takk && !/\?/.test(texti) && !BEIDNI.test(texti)) {
    const ord = (takk.monstur && Array.isArray(takk.monstur.ord)) ? takk.monstur.ord : [];
    const fann = texti.length <= 220 ? ord.map((o) => lag(o).trim()).filter((k) => k && texti.indexOf(k) >= 0) : [];
    // Stakt „Takk“ (≤ 40 stafir) og staðfesting á tíma („hentar bara fínt“, „works well“) allt að 500 stöfum.
    if (!fann.length && texti.trim().length <= 40 && /^\s*(takk|þakka|þökk|thanks|thank you)\b/.test(texti)) fann.push('takk');
    if (!fann.length && texti.length <= 500) { const m = TIMASTADFESTING.exec(texti); if (m) fann.push(m[0]); }
    if (fann.length) return { flokkur: takk.lykill, ord: fann.slice(0, 4), stig: 9 };
  }
  let best = null;
  for (const f of (flokkar || [])) {
    if (f.virkur === false || f.lykill === 'annad') continue;
    const ord = (f.monstur && Array.isArray(f.monstur.ord)) ? f.monstur.ord : [];
    let stig = 0; const fann = [];
    for (const o of ord) {
      const k = lag(o).trim(); if (!k) continue;
      const iEfni = efni.indexOf(k) >= 0, iTexta = texti.indexOf(k) >= 0;
      if (iEfni || iTexta) { stig += (iEfni ? 2 : 0) + (iTexta ? 1 : 0); fann.push(k); }
    }
    if (!stig) continue;
    // „Takk" vinnur aðeins þegar skeytið er stutt og ekkert annað er beðið um.
    if (f.svara === false && (texti.length > 220 || /\?/.test(texti) || BEIDNI.test(texti))) continue;
    if (!best || stig > best.stig || (stig === best.stig && Number(f.rod || 100) < Number(best.f.rod || 100))) best = { f, stig, fann };
  }
  if (!best) return { flokkur: 'annad', ord: [], stig: 0 };
  return { flokkur: best.f.lykill, ord: best.fann.slice(0, 4), stig: best.stig };
}

const GRUNNSTIG = { strax: 90, i_dag: 60, venjulegt: 35, ma_bida: 5 };
const BRAD = /(áríðandi|aríðandi|sem fyrst|sem allra fyrst|strax|í dag|fyrir helgi|fyrir hádegi|urgent|asap|as soon as possible|liggur á|bráðvantar|fyrir \d{1,2}\. ?(des|jan|feb|mar|apr|maí|jún|júl|ágú|sep|okt|nóv))/i;
const ITREKUN = /(ítrek|ætlaði bara að fylgja|fylgja þessu eftir|varstu komin|hef ekki fengið svar|ekkert svar|bíð enn|enn að bíða|any update|following up|follow up|reminder)/i;
const merkiFyrir = (s) => s >= 90 ? 'strax' : s >= 60 ? 'i_dag' : s >= 30 ? 'venjulegt' : 'ma_bida';
const MERKI_HEITI = { strax: 'Strax', i_dag: 'Fljótt', venjulegt: 'Í vikunni', ma_bida: 'Má bíða' };

// Hvað liggur á: grunnstig flokksins + bráðaorð + ítrekun + fleiri skeyti í þræði + biðtími + þekktur kúnni.
function liggurA(e, f, opt) {
  const o = opt || {};
  // Netföng og slóðir telja ekki: „strax“ í stinastrax@… gerði þakkarpóst að bráðamáli (mælt 28.12.2026).
  const texti = (String((e && e.subject) || '') + ' ' + nyrTexti((e && (e.body_preview || e.snippet)) || '').slice(0, 1200)).replace(/\S+@\S+|https?:\/\/\S+/g, ' ');
  let stig = GRUNNSTIG[(o.handvirkt) || (f && f.liggur_a) || 'venjulegt'] || 35;
  const ast = [];
  if (f && f.heiti) ast.push('flokkur: ' + f.heiti);
  if (BRAD.test(texti)) { stig += 20; ast.push('kúnninn segir að það liggi á'); }
  if (ITREKUN.test(texti)) { stig += 25; ast.push('kúnninn ítrekar'); }
  const fj = Number(o.fjoldi || 1);
  if (fj > 1) { stig += Math.min(20, (fj - 1) * 10); ast.push(fj + ' skeyti ósvöruð í þræðinum'); }
  // Almanaksdagar (Ísland = UTC): skeyti frá 23.11. er 20 daga gamalt 13.12., ekki „19 d“ vegna klukkutíma.
  const dagar = Math.max(0, (Math.floor((o.nu || Date.now()) / 86400000) - Math.floor(new Date(e && e.received_at).getTime() / 86400000)) || 0);
  // Bið ein og sér lyftir erindi ekki í „Strax": til þess þarf kvörtun, bráðaorð eða ítrekun (mælt 13.12.2026: 38 af 119 „Strax").
  if (dagar >= 1) { stig += Math.min(16, dagar * 2); ast.push('beðið í ' + dagar + (dagar === 1 ? ' dag' : ' daga')); }
  if (o.kunni) { stig += 5; ast.push('þekktur viðskiptavinur'); }
  if (f && f.svara === false) stig = Math.min(stig, 25);
  const merki = merkiFyrir(stig);
  return { stig, merki, heiti: MERKI_HEITI[merki], astaedur: ast, dagar };
}

// Kennslan sem á við einn flokk: almennar reglur fyrst, svo reglur flokksins. Nýjasta síðast (hún ræður ef þær stangast á).
function kennslaTexti(kennsla, flokkur, hamark) {
  const l = (kennsla || []).filter((k) => k.virk !== false && (!k.flokkur || k.flokkur === flokkur))
    .sort((a, b) => (a.flokkur ? 1 : 0) - (b.flokkur ? 1 : 0) || String(a.kennt_at || '').localeCompare(String(b.kennt_at || '')));
  let t = l.map((k) => '- ' + String(k.regla || '').replace(/\s+/g, ' ').trim()).filter((x) => x.length > 2).join('\n');
  const h = hamark || 1800;
  if (t.length > h) t = t.slice(t.length - h).replace(/^[^\n]*\n/, '');   // nýjustu reglurnar halda sér
  return t;
}

// Fasta uppsetningin: sama ávarp, punktar með „• “, ein undirskrift. Innihaldinu er ekki breytt.
function svarSnid(texti) {
  let l = String(texti == null ? '' : texti).replace(/\r/g, '').split('\n').map((x) => x.replace(/[ \t]+$/, ''));
  while (l.length && !l[0].trim()) l.shift();
  // Ávarp efst (ein lína sem endar á kommu eða er hrein kveðja) víkur fyrir fasta ávarpinu.
  if (l.length && /^(góðan dag(inn)?|góðan og blessaðan daginn|sæl(l|ir|ar)?|hæ(hæ)?|halló|komdu sæl(l)?|komið þið sæl|blessuð|blessaður|daginn)\b[^.!?]{0,40}[,!.]?$/i.test(l[0].trim())) l.shift();
  // Undirskrift neðst: frá síðustu kveðjulínu í síðustu 8 línunum og út.
  for (let i = l.length - 1; i >= Math.max(0, l.length - 8); i--) {
    if (/^(með (bestu |vinsemd og )?kveðju|bestu kveðjur|kær kveðja|kærar kveðjur|kveðja|kv\.?|mbk\.?|virðingarfyllst)[,.]?$/i.test(l[i].trim())) { l = l.slice(0, i); break; }
  }
  l = l.map((x) => x.replace(/^\s*[-*–]\s+/, '• ').replace(/^\s*•\s*/, '• '));
  const kjarni = l.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return 'Góðan daginn,\n\n' + (kjarni ? kjarni + '\n\n' : '') + UNDIRSKRIFT;
}

// Skýrslan sem fylgir reikningi (reglan frá sara-organizer 17.12.2026): 1) parið í document_pairs (skýrsla pöruð við reikningsskjalið),
// 2) annars nákvæmlega EIN óafrituð úttektarskýrsla með skrá á sama STAÐ (fyrirtaeki_id) og sama ári, 3) annars engin.
// Aldrei „sú næsta eftir dagsetningu“ og aldrei skýrsla annars staðar á sama grunni (rekstrarfélag með marga staði).
function veljaSkyrslu({ par, skyrslur, fid, ar }) {
  const nothaef = (x) => !!x && x.is_duplicate !== true && !!(x.storage_path || x.drive_file_id);
  if (nothaef(par) && (!fid || Number(par.fyrirtaeki_id) === Number(fid))) return { skjal: par, adferd: 'par' };
  if (!fid) return null;
  const l = (skyrslur || []).filter((x) => nothaef(x) && Number(x.fyrirtaeki_id) === Number(fid) && Number(x.year) === Number(ar));
  return l.length === 1 ? { skjal: l[0], adferd: 'eina' } : null;
}

// solur.customer_id er YFIRLEITT fyrirtaeki_id, en 25 POS-raðir maí–ágúst 2026 bera id úr vidskiptavinir (Charlize C#4927, natalie 28.12.2026).
// Staðurinn er því aðeins notaður ef kt hans er sú sama og kt sölunnar; annars er hann óþekktur (fid = null) og aðeins parið ræður.
function stadurSolu(sala, fyrirtaeki) {
  const tolur = (t) => String(t == null ? '' : t).replace(/\D/g, '');
  const kt = tolur(sala && sala.customer_kt);
  if (!sala || !sala.customer_id || !fyrirtaeki || Number(fyrirtaeki.id) !== Number(sala.customer_id)) return null;
  return kt.length === 10 && tolur(fyrirtaeki.kennitala) === kt ? Number(sala.customer_id) : null;
}

// Svarað? SENT-skeyti seinna en pósturinn, í sama þræði eða til sama sendanda með sama efniskjarna.
function svarad(e, sent) {
  const nf = netfang(e.sender_email), kj = efniKjarni(e.subject), t0 = new Date(e.received_at).getTime();
  for (const s of (sent || [])) {
    if (new Date(s.received_at).getTime() <= t0) continue;
    if (e.thread_id && s.thread_id && e.thread_id === s.thread_id) return true;
    const til = lag(s.to_addresses).replace(/\+[^@\s,;>]*@/g, '@');
    if (nf && til.indexOf(nf) >= 0 && (efniKjarni(s.subject) === kj || !kj)) return true;
  }
  return false;
}

/* ── gagnalestur (þjónustulykill) ─────────────────────────────────────────────────────────────────────────── */
async function lesa(P, qs) { const r = await P.sbGet(qs); if (!r.ok) throw new Error('Supabase ' + r.status + ': ' + (await r.text()).slice(0, 160)); return r.json(); }

// Fyrir drögin: { flokkur, heiti, kennsla, svarsnid, verkferli } fyrir einn póst. Bregst aldrei — án kennslu er betra en engin drög.
async function kennslaFyrirPost(e) {
  try {
    const P = require('./_portal.cjs');
    const [flokkar, kennsla, yfir] = await Promise.all([
      lesa(P, 'anastasia_flokkar?select=lykill,heiti,rod,liggur_a,svara,monstur,verkferli,svarsnid,virkur&virkur=is.true&order=rod'),
      lesa(P, 'anastasia_kennsla?select=flokkur,regla,kennt_at,virk&virk=is.true&order=kennt_at'),
      e && e.id ? lesa(P, 'anastasia_postar?select=flokkur&digest_id=eq.' + Number(e.id) + '&limit=1') : Promise.resolve([]),
    ]);
    const lyk = (yfir[0] && yfir[0].flokkur) || flokka(e, flokkar).flokkur;
    const f = flokkar.find((x) => x.lykill === lyk) || null;
    return { flokkur: lyk, heiti: f ? f.heiti : '', kennsla: kennslaTexti(kennsla, lyk), svarsnid: SNID + ((f && f.svarsnid) ? ' Í þessum flokki: ' + f.svarsnid : ''), verkferli: (f && f.verkferli) || [] };
  } catch (_) { return { flokkur: null, heiti: '', kennsla: '', svarsnid: '', verkferli: [] }; }
}

// Netföng á drögum sem Agnar á eftir að staðfesta (gogn.agiskun að frádregnum agiskun_stadfest). Þjónninn sendir ekki fyrr en listinn er tómur.
function ostadfest(g) {
  const l = (x) => String((x && x.netfang) || x || '').toLowerCase(), buid = new Set([].concat((g && g.agiskun_stadfest) || []).map(l));
  return [].concat((g && g.agiskun) || []).map(l).filter((x) => x && !buid.has(x));
}

module.exports = { HOLF, UNDIRSKRIFT, SNID, ostadfest, svarSnid, veljaSkyrslu, stadurSolu, lag, netfang, len, lenIMengi, efniKjarni, nyrTexti, ekkiKunni, flokka, liggurA, kennslaTexti, svarad, kennslaFyrirPost, lesa, MERKI_HEITI, GRUNNSTIG };
