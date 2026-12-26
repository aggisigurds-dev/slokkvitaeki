/* === VINNUSAMANTEKT (489) — 29.10.2026 ==========================================================
 *
 * Agnar 29.10.2026: „Hve margar villur … hvað er ógreitt … hve mörg ný fyrirtæki … hve margar úttektir eftir …" —
 * og um útlitið: „Ég held bara á þjónustuborðinu. Bara hjá Agnari eins og er. Nokkuð áberandi með þó nokkur ljósa
 * indicators eftir alvarleika" · „Helst að allt linkist á viðeigandi staði til að vinna hlutina á. Að ég geti breytt
 * öllu. Hent út. Bætt við texta á litlar punktalínur".
 *
 * HVAÐ ÞETTA ER: ein samantekt efst á Þjónustuborði (368) — lína á hvert atriði sem Agnar þarf að vita, með ljósi eftir
 * alvarleika (rautt · gult · grænt · stál = upplýsing · grátt = ekki mælt). Allt er talið upp á nýtt úr gagnagrunninum
 * þegar borðið opnast (skyndiminni 5 mín.; ↻ sækir aftur). Þessi skrá á GÖGNIN, reglurnar um alvarleika og teikninguna;
 * 368 á aðeins innsetninguna (vsHtml), smellina (vs-*) og Fela/Skýring-kerfið sem hér er endurnýtt.
 *
 * ALLT LINKAST: hver lína opnar staðinn þar sem hluturinn er unninn — ham á borðinu (data-t5="mode"), síðu í appinu
 * (App.switchView) eða Brunahólf (nýr flipi). Tenglarnir eru í MAEL[].slod og auðvelt að breyta.
 *
 * HENDA ÚT OG BÆTA VIÐ TEXTA: sama kerfi og annað á borðinu — „Fela" og „Skýring" á hverri línu, geymt í
 * thjonustubord_falid undir lyklinum yfirlit:mael:<id>, samstillt á allar vélar, aldrei eytt („N falin · Sýna").
 * Skýringin birtist sem lítil punktalína undir línunni; hver lína í henni verður eigin punktur.
 *
 * ALVARLEIKI — reglurnar eru hér, ekki dreifðar: sjá `sev` í hverri mælingu. Þröskuldarnir eru viljandi grófir og
 * standa í þröskuldum efst (THR) svo hægt sé að stilla þá án þess að leita.
 *
 * ÓMÆLT ER EKKI SAMA OG Í LAGI: mælist atriði ekki (villa, vantar tengingu) fær það grátt ljós og villuna sem texta —
 * aldrei grænt. Ein mæling sem bilar fellir ekki hinar.
 * ========================================================================================== */
(() => {
  if (window.__vinnusamantekt489) return;
  window.__vinnusamantekt489 = true;

  const EIGANDI = 'Agnar';                               // sést aðeins þar til fleiri fá hana
  const BH = 'https://brunaholf.netlify.app';
  const SKYNDI = 5 * 60 * 1000;
  const HOLF = ['eldklar@eldklar.is', 'bokhald@eldklar.is'];
  // 10.11.2026: þriðja hólfið í Tölvupóstum (448). Það er Microsoft 365 og email_digest fær aðeins INNHÓLFIÐ þaðan — sendur póstur
  // sést ekki, svo „svarað" er ómælanlegt. Bréfin eru því talin sér og sýnd sem upplýsing, aldrei sem ósvöruð.
  const HOLF_AN_SENT = ['slokkvitaeki@brunaholf.is'];
  const FELLT_LYKILL = 'vinnusamantekt.fellt';
  // Þröskuldar alvarleika — stilla hér.
  const THR = {
    krofuAldurAthuga: 45, krofuAldurAlv: 90,            // dagar frá stofnun ógreiddrar sendrar kröfu
    osentAldurAlv: 30,                                   // ósend krafa eldri en þetta = rautt
    postAthuga: 10, postAlv: 30, postAldurAthuga: 2, postAldurAlv: 5,
    samtAthuga: 20, samtAlv: 150, claudeAldurAthuga: 5, claudeAldurAlv: 14,
    utrunnidAlv: 30, skyrslurAthuga: 20, tekjurAthuga: 0.8, tekjurAlv: 0.6,
    osentBhAlv: 5e6, nyjarVillurAlv: 5,
    artifactAldurAthuga: 30                              // dagar — listi í artifact eldri en þetta telst líklega úreltur
  };

  const sb = () => (window.DB && DB.sb) || null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const tal = n => Math.round(Number(n) || 0).toLocaleString('is-IS').replace(/,/g, '.');
  const kr = n => (n < 0 ? '−' : '') + tal(Math.abs(n)) + ' kr';
  const mkr = n => Math.abs(n) >= 1e6 ? (n < 0 ? '−' : '') + (Math.abs(n) / 1e6).toFixed(1).replace('.', ',') + ' m.kr' : kr(n);
  const dags = d => { d = new Date(d); return isNaN(d.getTime()) ? '' : pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); };
  const klst = d => pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
  const dagarSidan = iso => Math.floor((Date.now() - Date.parse(iso)) / 864e5);
  const pst = (a, b) => (b ? (a >= b ? '+' : '−') + (Math.abs(a - b) / b * 100).toFixed(1).replace('.', ',') + ' %' : '');
  // Allt í UTC: Ísland er á UTC allt árið, og skil mánaða og vikna mega ekki færast eftir tímabelti tölvunnar sem opnar borðið.
  const manudur = (af = 0) => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + af, 1)); };
  const vika = (af = 0) => { const d = new Date(), x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7) + af * 7); return x; };
  const isoDags = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  // Anon-lykillinn fær TÓMT svar (ekki villu) úr RLS-varinni töflu — tómt svar úr töflu sem á aldrei að vera tóm er mæling sem mistókst, ekki núll.
  const kraefst = (l, tafla) => { if (!l || !l.length) throw new Error('engar raðir lesnar úr ' + tafla + ' — vantar líklega aðgang'); return l; };
  const synt = (a, v) => ({ sev: 'upp', tala: a, undir: v || '', punktar: [] });

  // hopOpin: hvaða mælar eru opnir (18.11.2026). null = aldrei valið → sjálfgefið opnast þeir sem bera rautt.
  const S = { res: null, at: null, loading: false, villa: null, fellt: null, bara: null, opna: {}, hopOpin: null };
  const HOP_LYKILL = 'vinnusamantekt.maelar';
  const notify = () => { try { if (window.Bord368 && Bord368.render) Bord368.render(); } catch (_) {} };

  /* ── UPP EÐA NIÐUR (18.11.2026) — Agnar: „hafa líka þarna í kössunum nýtt í dag hvort talan fer upp eða niður“ ──────
   * Mælingarnar áttu enga sögu: hver heimsókn sá aðeins töluna núna. Eftir hverja mælingu fara tölur dagsins á
   * /api/vinnusamantekt-saga (ein röð á mælingu á dag, RLS-læst tafla) og svarið ber viðmiðin: nýjasta gildi FYRRI dags
   * og fyrsta gildi dagsins. Borin er saman FYRSTA TALAN í birtingarstrengnum („11 · 8,3 m.kr“ → 11, „2,0 m.kr“ → 2,0) —
   * sama tala og augað les fyrst. Örin er hlutlaus á lit: upp er gott í tekjum en vont í ósendum kröfum. */
  const SAGA = { fyrri: {}, fyrst: {}, iDag: null, sentAt: 0, sentLykill: '' };
  // Íslenskt snið: punktur er þúsundaskil, komma aukastafir. „1.206.643 kr“ → 1206643 · „438 af 646“ → 438.
  // UPPHÆÐ ER BORIN SAMAN Í KRÓNUM: mkr() skrifar „950.000 kr“ undir milljón en „1,2 m.kr“ yfir henni, svo sama mæling
  // skiptir um einingu milli daga — án umreiknings hefði 1,2 verið borið saman við 950000 (rýni 18.11.2026). `g` er því
  // grunngildið (krónur ef eining er til), `studull` segir í hvaða einingu talan er SÝND. kr()/mkr() nota Unicode-mínus.
  function talaGildi(tala) {
    const m = String(tala == null ? '' : tala).replace(/[−–]/g, '-').match(/(-?\d{1,3}(?:\.\d{3})+|-?\d+)(?:,(\d+))?\s*(m\.kr|þ\.kr|kr|%)?/);
    if (!m) return null;
    const ein = m[3] || '', studull = ein === 'm.kr' ? 1e6 : ein === 'þ.kr' ? 1e3 : 1;
    const g = Number(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2] : '')) * studull;
    return Number.isFinite(g) ? { g: Math.round(g * 1000) / 1000, aukast: m[2] ? m[2].length : 0, ein, studull } : null;
  }
  const fraTexti = dags => { const gaer = new Date(Date.now() - 864e5).toISOString().slice(0, 10); return dags === gaer ? 'frá í gær' : 'frá ' + String(dags).slice(8, 10) + '.' + String(dags).slice(5, 7) + '.'; };
  // Breyting mælingar frá viðmiði, eða null ef ekkert viðmið er til (fyrsta mæling fyrsta dags, eða tala sem er ekki tala).
  // Breytingin er sýnd í einingu núgildis („▲ 0,3 m.kr“); upphæðarbreyting sem hyrfi í námundun („0,0 m.kr“) í krónum.
  const is = (n, a) => n.toLocaleString('de-DE', { minimumFractionDigits: a, maximumFractionDigits: a });
  function breyting(id, tala) {
    const nu = talaGildi(tala); if (!nu) return null;
    const f = SAGA.fyrri[id], idag = SAGA.fyrst[id];
    let vid, fra;
    if (f && Number.isFinite(f.gildi)) { vid = f.gildi; fra = fraTexti(f.dags); }
    else if (idag != null && Number.isFinite(idag)) { vid = idag; fra = 'í dag'; }
    else return null;
    const d = Math.round((nu.g - vid) * 1000) / 1000, att = d > 0 ? 'upp' : d < 0 ? 'nidur' : 'eins';
    const syn = Math.abs(d) / nu.studull, peningar = nu.ein === 'm.kr' || nu.ein === 'þ.kr' || nu.ein === 'kr';
    const hverfur = peningar && nu.studull > 1 && Number(syn.toFixed(nu.aukast)) === 0;
    const abs = hverfur ? is(Math.round(Math.abs(d)), 0) + ' kr' : is(syn, nu.aukast) + (nu.ein ? ' ' + nu.ein : '');
    const stutt = att === 'eins' ? '' : (att === 'upp' ? '▲ ' : '▼ ') + abs;
    return { d, att, fra, stutt, texti: att === 'eins' ? 'óbreytt ' + fra : stutt + ' ' + fra };
  }
  const breytingHtml = (id, tala, klasi) => {
    const b = breyting(id, tala), t = b && (klasi === 'vs-d' ? b.stutt : b.texti);
    return t ? '<span class="' + klasi + '" data-att="' + b.att + '" title="' + esc(b.att === 'eins' ? 'Óbreytt ' + b.fra : (b.att === 'upp' ? 'Hækkaði um ' : 'Lækkaði um ') + b.stutt.slice(2) + ' ' + b.fra) + '">' + esc(t) + '</span>' : '';
  };
  // Tölur dagsins á þjóninn. Sama tala fer aftur aðeins á 10 mín. fresti; breytt tala fer strax. Bili kallið (401, net)
  // sýna mælarnir töluna eina eins og áður — sagan má aldrei fella samantektina.
  async function sagaSenda() {
    const res = S.res; if (!res) return;
    const l = MAEL.map(m => { const r = res[m.id], t = r && r.sev !== 'oma' ? talaGildi(r.tala) : null; return t ? { id: m.id, gildi: t.g, tala: String(r.tala).slice(0, 80), sev: r.sev } : null; }).filter(Boolean);
    if (!l.length) return;
    const lykill = l.map(x => x.id + '=' + x.gildi).join('|');
    if (lykill === SAGA.sentLykill && Date.now() - SAGA.sentAt < 10 * 60000) return;
    SAGA.sentLykill = lykill; SAGA.sentAt = Date.now();
    try {
      const r = await fetch('/api/vinnusamantekt-saga', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ maelingar: l }) });
      if (!r.ok) return;
      const j = await r.json();
      if (j && j.ok) { SAGA.fyrri = j.fyrri || {}; SAGA.fyrst = j.fyrst || {}; SAGA.iDag = j.i_dag || null; notify(); }
    } catch (_) {}
  }

  const bhGet = async slod => {
    const r = await fetch(BH + slod, { cache: 'no-store' });
    if (!r.ok) throw new Error(slod + ' svaraði ' + r.status);
    return r.json();
  };
  const fyrirspurn = async p => { const r = await p; if (r.error) throw r.error; return r.data || []; };
  const telja = async p => { const r = await p; if (r.error) throw r.error; return r.count || 0; };
  // PostgREST sker allt í 1000 röðum án viðvörunar (vörðurinn audit-pagination) — fyrirspurnir sem geta farið yfir 1000 raðir fara um DB.fetchAll
  // með einkvæmri röðun og .range(), eins og aðrir patchar.

  /* ── sameiginleg gögn: sótt einu sinni í hverri hleðslu og deilt milli mælinga ───────────────── */
  async function saekjaGogn(c) {
    const g = {};
    const verk = {
      solur: () => DB.fetchAll((a, b) => c.from('solur').select('id,samtals,upphaed_an_vsk,credit_of,created_at,paid_at,krafa_sent_at,dk_invoice_id,vidskiptategund,status,is_credit,hidden,greitt_med,linur')
        .gte('created_at', manudur(-1).toISOString()).neq('status', 'void').order('id').range(a, b)),
      // Bakfærðar sölur: kreditnóta á bakfærða sölu telst ekki (sama regla og netlify/functions/_tekjur.cjs, lota 4 17.11.2026).
      solurVoid: () => DB.fetchAll((a, b) => c.from('solur').select('id').eq('status', 'void').order('id').range(a, b)),
      // EIN SKILGREINING (Agnar 15.11.2026: „Ein skilgreining fyrst"): sömu sýnir og Tony (506), combo-yfirlit og verðirnir.
      // Mæling Natalie 15.11.2026: eigin útreikningur hér taldi kreditfærða frumreikninga sem útistandandi — 19 „ósendar"
      // voru 3 sendanlegar, 46 „ógreiddar" voru 32 í innheimtu + 5 á bið (hitt kreditfært eða fellt í Payday).
      krofurOsendar: () => DB.fetchAll((a, b) => c.from('v_krafa_ekki_send').select('num,samtals,dagar,kreditfaerdur,gengid_inn,payday_stada,i_bid')
        .order('num').range(a, b)),
      krofurOgreiddar: () => DB.fetchAll((a, b) => c.from('v_krafa_ogreidd').select('id,samtals,dagar,flokkur').order('id').range(a, b)),
      greitt: () => DB.fetchAll((a, b) => c.from('solur').select('samtals,paid_at,is_credit,status,greitt_med').gte('paid_at', vika(-1).toISOString()).order('id').range(a, b)),
      bhGreitt: () => bhGet('/api/krofu-greidslur?n=20'),
      slokkvitaekiVorur: () => fyrirspurn(c.from('vorur').select('id').eq('flokkur', 'Slökkvitæki')),
      plan: () => DB.fetchAll((a, b) => c.from('v_uttektarplan').select('man,stada').order('fid').order('man').range(a, b)),
      postur: () => saekjaPost(c),
      posturAnSent: () => fyrirspurn(c.from('email_digest').select('id,received_at')
        .in('account', HOLF_AN_SENT).eq('folder', 'INBOX').gte('received_at', vika(-1).toISOString()).limit(1000)),
      bord: () => telja(c.from('thjonustubeidni').select('id', { count: 'exact', head: true }).is('deleted_at', null).is('archived_at', null).or('status.is.null,status.neq.lokad')),
      villur: () => bhGet('/api/villur?dagar=14&allt=1&limit=200'),   // villur er RLS-varin án anon-reglna — aðeins þetta fall les hana
      nyFyrirtaeki: () => fyrirspurn(c.from('fyrirtaeki').select('id,er_i_thjonustu').gte('created_at', manudur().toISOString()).is('deleted_at', null).limit(1000)),
      bunadargr: async () => {
        const [n, m, v] = await Promise.all([
          telja(c.from('bunadargreining').select('id', { count: 'exact', head: true }).is('fjarlaegt_at', null)),
          telja(c.from('bunadargreining').select('id', { count: 'exact', head: true }).is('fjarlaegt_at', null).not('skyrsla', 'is', null)),
          fyrirspurn(c.from('bunadargreining_verk').select('status').limit(1000))
        ]);
        return { n, medSkyrslu: m, verk: v };
      },
      redder: () => fyrirspurn(c.from('redder_invoices').select('dagsetning,m_vsk').gte('dagsetning', isoDags(vika(-1))).limit(500)),
      nyirStadir: () => bhGet('/api/worksites?year=combined'),   // líðandi ár og í fyrra: með einu ári teldist hver verkstaður nýr í janúar (first er fyrsta færsla innan ársins)
      // 11.11.2026: staða verkferlisins „Sannreyna fyrirtæki" (skill sannreyna-fyrirtaeki) — keyrslur skráðar á þjón.
      verkferliKeyrslur: async () => { const r = await fyrirspurn(c.from('app_settings').select('s:settings->verkferli_keyrslur').limit(1)); return (r[0] && r[0].s) || {}; },
      sannreyna: async () => { const r = await fyrirspurn(c.from('app_settings').select('s:settings->sannreyna_fyrirtaeki').limit(1)); return (r[0] && r[0].s) || {}; },
      // 24.12.2026: `brast` = Kröfu yfirlit las ekki allt og talan yrði röng; línurnar segja þá „Náði ekki að mæla“ og fara ekki í söguna.
      kyb: async () => { const d = await bhGet('/api/krofu-yfirlit-bru'); if ((d.brast || []).length) throw new Error('Kröfu yfirlit las ekki ' + d.brast.join(', ')); return d; },
      fjarmal: () => bhGet('/api/fjarmal-yfirlit'),
      nlsh: () => bhGet('/api/nlsh-dashboard'),
      heilsa: () => bhGet('/api/kerfisheilsa'),
      veidin: () => bhGet('/api/veidin?tolur=1'),
      verkefni: () => DB.fetchAll((a, b) => c.from('verkefnalisti').select('status,assigned_agent,flag,priority').order('id').range(a, b)),
      artifactListar: () => fyrirspurn(c.from('artifact_listar').select('url,titill,tegund,dags,fjoldi_opin,fjoldi_claude,fjoldi_agnar,athugasemd,skrad_at').limit(100))
    };
    await Promise.all(Object.keys(verk).map(async k => {
      try { g[k] = { ok: true, v: await verk[k]() }; } catch (e) { g[k] = { ok: false, villa: (e && (e.message || e.details)) || String(e) }; }
    }));
    return g;
  }

  // Póstur: bréf í tveimur hólfum frá síðustu viku og áfram; svarað = útsendur póstur í sama Gmail-þræði á eftir.
  async function saekjaPost(c) {
    const inn = await fyrirspurn(c.from('email_digest').select('id,message_id,thread_id,received_at,is_question')
      .in('account', HOLF).eq('folder', 'INBOX').gte('received_at', vika(-1).toISOString()).limit(1000));
    const thraedir = [...new Set(inn.map(m => m.thread_id).filter(Boolean))];
    const sent = new Map();
    for (let i = 0; i < thraedir.length; i += 100) {
      const s = await fyrirspurn(c.from('email_digest').select('thread_id,received_at').eq('folder', 'SENT').in('thread_id', thraedir.slice(i, i + 100)));
      s.forEach(x => { const f = sent.get(x.thread_id); if (!f || Date.parse(x.received_at) > Date.parse(f)) sent.set(x.thread_id, x.received_at); });
    }
    const ids = inn.map(m => m.message_id).filter(Boolean), afgreitt = new Set();
    for (let i = 0; i < ids.length; i += 100) {
      const [h, a] = await Promise.all([
        fyrirspurn(c.from('reikninga_postur_hidden').select('message_id').in('message_id', ids.slice(i, i + 100))),
        fyrirspurn(c.from('reikninga_postur_activity').select('message_id').in('message_id', ids.slice(i, i + 100)))
      ]);
      h.concat(a).forEach(x => afgreitt.add(x.message_id));
    }
    return inn.map(m => Object.assign({}, m, {
      svarad: !!(m.thread_id && sent.get(m.thread_id) && Date.parse(sent.get(m.thread_id)) > Date.parse(m.received_at)) || afgreitt.has(m.message_id)
    }));
  }

  /* ── mælingarnar — hver skilar { sev, tala, undir, punktar[] } ────────────────────────────── */
  const erKredit = r => r.is_credit === true;
  // 17.11.2026 (lota 4): `lokid` var fjarlægt í 3bc9aab4 en tekjumælingin kallaði enn á það → ReferenceError og flísin
  // sýndi villu. Nú sama skilgreining og Tekjur/Bókhald/Ráðgjafinn (netlify/functions/_tekjur.cjs): final-sölur ÁN VSK,
  // kreditnótur (neikvæðar) DRAGAST FRÁ, bakfært og drög úti, kreditnóta á bakfærða sölu ekki talin. Fjöldi = reikningar.
  const lokid = r => r.status === 'final';
  function tekjurManadar(rows, voidRows) {
    const mb = manudur().getTime(), r = { nu: { all: 0, uttekt: 0, bud: 0, annad: 0, n: 0, nu: 0, nb: 0 }, fyrri: { all: 0, uttekt: 0, bud: 0, annad: 0, n: 0, nu: 0, nb: 0 } };
    const bakf = new Set((voidRows || []).map(x => String(x.id)));
    rows.filter(x => lokid(x) && !(x.credit_of != null && bakf.has(String(x.credit_of)))).forEach(x => {
      const m = Date.parse(x.created_at) >= mb ? r.nu : r.fyrri, k = x.vidskiptategund === 'uttekt' ? 'uttekt' : x.vidskiptategund === 'bud' ? 'bud' : 'annad', v = Number(x.upphaed_an_vsk) || 0;
      m.all += v; m[k] += v;
      if (!erKredit(x) && x.credit_of == null) { m.n++; if (k === 'uttekt') m.nu++; if (k === 'bud') m.nb++; }
    });
    return r;
  }
  function taekiManadar(rows, vorur) {
    const mb = manudur().getTime(), sl = new Set(vorur.map(x => String(x.id)));
    const t = { nu: { nytt: 0, hladid: 0, yfirfarid: 0 }, fyrri: { nytt: 0, hladid: 0, yfirfarid: 0 } };
    rows.filter(r => !erKredit(r)).forEach(x => {
      const m = Date.parse(x.created_at) >= mb ? t.nu : t.fyrri;
      (Array.isArray(x.linur) ? x.linur : []).forEach(l => {
        const d = String(l.desc || l.l || ''), q = Number(l.qty != null ? l.qty : l.n) || 0, pid = l.product_id != null ? String(l.product_id) : '';
        if (/reykskynj|brunaslang|slöngu/i.test(d)) return;
        if (!/(duft|léttvatn|co2|co₂|froð|abf|abc|kolsýru|slökkvitæki)/i.test(d) && !sl.has(pid)) return;
        if (/^nýtt/i.test(d) || sl.has(pid)) m.nytt += q;
        else if (/(hleðsla|helðsla|hledsla|áfylling)/i.test(d)) m.hladid += q;
        else if (/yfirfer/i.test(d)) m.yfirfarid += q;
      });
    });
    return t;
  }
  const hluti = () => { const n = new Date(); return (n.getUTCDate() - 1 + 0.5) / new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 0)).getUTCDate(); };   // hlutfall mánaðar liðið

  const MAEL = [
    /* ── Peningar ── */
    { id: 'tekjur', hopur: 'Peningar', heiti: 'Tekjur án VSK · mánuður á móti síðasta', slod: { view: 'income', t: 'Tekjur' }, maela: g => {
      const t = tekjurManadar(kraefst(g.solur.v, 'solur'), g.solurVoid && g.solurVoid.ok ? g.solurVoid.v : []), n = t.nu, f = t.fyrri, dagur = new Date().getUTCDate();
      const spa = n.all / hluti(), hlutf = f.all ? spa / f.all : 1;
      const sev = dagur < 8 ? 'upp' : hlutf < THR.tekjurAlv ? 'alv' : hlutf < THR.tekjurAthuga ? 'athuga' : 'ok';
      // 10.11.2026: undirtextinn bar hráa mánaðartölu saman við HEILAN síðasta mánuð („−86,8 %" á 10. degi) þótt ljósið dæmi eftir
      // framreiknaðri spá. Nú segir textinn það sama og ljósið; fyrstu vikuna er engin spá sýnd (of lítið liðið af mánuðinum).
      const dagarAlls = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 0)).getUTCDate();
      const undir = dagur < 8
        ? 'dagur ' + dagur + ' af ' + dagarAlls + ' · of snemmt að spá · síðasti mánuður ' + mkr(f.all)
        : 'stefnir í ' + mkr(spa) + ' · ' + pst(spa, f.all) + ' miðað við síðasta mánuð (' + mkr(f.all) + ')';
      return { sev, tala: mkr(n.all), undir, punktar: [
        'dagur ' + dagur + ' af ' + dagarAlls + ' · spáin er salan hingað til framreiknuð á allan mánuðinn',
        'úttektir ' + mkr(n.uttekt) + ' · ' + n.nu + ' reikningar (síðast ' + mkr(f.uttekt) + ')',
        'búð ' + mkr(n.bud) + ' · ' + n.nb + ' reikningar (síðast ' + mkr(f.bud) + ')',
        'annað ' + mkr(n.annad) + ' (síðast ' + mkr(f.annad) + ')',
        'sala með vsk, ekki greiðslur · drög ekki talin'] };
    } },
    { id: 'greitt', hopur: 'Peningar', heiti: 'Greitt til okkar í vikunni', slod: { ham: 'krofur', t: 'Kröfur' }, maela: g => {
      const v0 = vika().getTime(), v1 = vika(-1).getTime();
      const sl = g.greitt.v.filter(r => r.greitt_med === 'reikningur' && r.status !== 'void' && !erKredit(r) && r.paid_at);
      const nu = sl.filter(r => Date.parse(r.paid_at) >= v0), fy = sl.filter(r => Date.parse(r.paid_at) >= v1 && Date.parse(r.paid_at) < v0);
      const s = a => a.reduce((x, r) => x + (Number(r.samtals) || 0), 0);
      let bn = [], bf = [], bhNota = '';
      if (g.bhGreitt.ok) {
        // /api/krofu-greidslur: síðustu 20 greiðslur sem Payday skráir (invoices er RLS-varin fyrir anon-lykilinn).
        const pd = (g.bhGreitt.v.rows || []).filter(r => r.greidsla_date);
        bn = pd.filter(r => r.greidsla_date >= isoDags(vika())); bf = pd.filter(r => r.greidsla_date >= isoDags(vika(-1)) && r.greidsla_date < isoDags(vika()));
      } else bhNota = 'Brunahólf ekki talið (' + g.bhGreitt.villa + ')';
      const b = a => a.reduce((x, r) => x + (Number(r.upphaed_total) || 0), 0);
      const nuS = s(nu) + b(bn), fyS = s(fy) + b(bf);
      return { sev: 'upp', tala: mkr(nuS), undir: nu.length + bn.length + ' greiðslur · síðasta vika ' + mkr(fyS), punktar: [
        'Slökkvitæki ' + mkr(s(nu)) + ' · ' + nu.length + ' (síðast ' + mkr(s(fy)) + ' · ' + fy.length + ')',
        'Brunahólf ' + mkr(b(bn)) + ' · ' + bn.length + ' (síðast ' + mkr(b(bf)) + ' · ' + bf.length + ')'].concat(bhNota ? [bhNota] : []) };
    } },
    // Ósendar: aðeins þær sem MÁ senda (sama regla og v_krafa_ekki_send_adgerd) eru taldar; hitt er nefnt í punktum svo ekkert hverfi.
    { id: 'osend_sl', hopur: 'Peningar', heiti: 'Ósendar kröfur · Slökkvitæki', slod: { ham: 'krofur', t: 'Kröfur' }, maela: g => {
      const allar = g.krofurOsendar.v, sum = a => a.reduce((x, r) => x + (Number(r.samtals) || 0), 0);
      const fellt = r => r.payday_stada === 'CANCELLED' || r.payday_stada === 'CREDIT';
      const l = allar.filter(r => !r.kreditfaerdur && !r.gengid_inn && !fellt(r) && !r.i_bid);
      const bid = allar.filter(r => !r.kreditfaerdur && !r.gengid_inn && !fellt(r) && r.i_bid);
      const uti = allar.filter(r => r.kreditfaerdur || fellt(r)), inn = allar.filter(r => !r.kreditfaerdur && !fellt(r) && r.gengid_inn);
      const s = sum(l), elst = l.reduce((a, r) => Math.max(a, Number(r.dagar) || 0), 0);
      // 16.11.2026: punkturinn „N ósend kreditskjöl (ekki í Payday)" fór út — 32 / −3,7 m.kr, en 29 þeirra þurfti aldrei að
      // senda (16 á frumreikninga sem fóru aldrei út, 13 kreditfærð beint í Payday). Ósannreynt fer ekki á skjáinn.
      const punktar = [];
      if (bid.length) punktar.push(bid.length + ' á bið (⏸) · ' + mkr(sum(bid)) + ' — ekki sent að ákvörðun');
      if (inn.length) punktar.push(inn.length + ' gengið inn (sótt í verslun) · ' + mkr(sum(inn)));
      if (uti.length) punktar.push(uti.length + ' kreditfærðar eða felldar í Payday · ' + mkr(sum(uti)) + ' — ekki taldar');
      return { sev: !l.length ? 'ok' : elst > THR.osentAldurAlv ? 'alv' : 'athuga', tala: l.length + ' · ' + mkr(s), undir: l.length ? 'tilbúnar til sendingar · elsta ' + elst + ' d.' : 'ekkert bíður sendingar',
        punktar };
    } },
    // Ógreiddar: v_krafa_ogreidd. Talan = í innheimtu; á bið og útilokaðar sér. Aldur frá sendingu (sýnin), ekki frá stofnun.
    { id: 'ogr_sl', hopur: 'Peningar', heiti: 'Ógreiddar sendar kröfur · Slökkvitæki', slod: { ham: 'krofur', t: 'Kröfur' }, maela: g => {
      const allar = g.krofurOgreiddar.v, sum = a => a.reduce((x, r) => x + (Number(r.samtals) || 0), 0);
      const l = allar.filter(r => r.flokkur === 'innheimta'), bid = allar.filter(r => r.flokkur === 'a_bid');
      const uti = allar.filter(r => r.flokkur === 'kreditfaert' || r.flokkur === 'payday_fellt');
      const s = sum(l), elst = l.reduce((a, r) => Math.max(a, Number(r.dagar) || 0), 0);
      const gamlar = l.filter(r => (Number(r.dagar) || 0) > THR.krofuAldurAthuga);
      const punktar = [gamlar.length + ' eldri en ' + THR.krofuAldurAthuga + ' daga · ' + mkr(sum(gamlar))];
      if (bid.length) punktar.push(bid.length + ' á bið (⏸) · ' + mkr(sum(bid)) + ' — ekki innheimtumál');
      if (uti.length) punktar.push(uti.length + ' kreditfærðar eða felldar í Payday · ' + mkr(sum(uti)) + ' — ekki taldar');
      return { sev: elst > THR.krofuAldurAlv ? 'alv' : elst > THR.krofuAldurAthuga ? 'athuga' : 'ok', tala: l.length + ' · ' + mkr(s), undir: 'í innheimtu · elsta ' + elst + ' d. frá sendingu',
        punktar };
    } },
    { id: 'osend_bh', hopur: 'Peningar', heiti: 'Ósendar kröfur · Brunahólf', slod: { url: BH + '/fjarmalyfirlit.html', t: 'Fjármála-yfirlit' }, maela: g => {
      const t = g.kyb.v.tier2 || {}, n = t.n || 0, s = t.total || 0;
      const faldar = (g.kyb.v.tier2.debtors || []).reduce((a, d) => a + (d.invoices || []).filter(i => i.hidden).length, 0);
      return { sev: !n ? 'ok' : s > THR.osentBhAlv ? 'alv' : 'athuga', tala: n + ' · ' + mkr(s), undir: 'drög og Payday-drög úr Kröfu yfirliti',
        punktar: faldar ? [faldar + ' faldar raðir í Kröfu yfirliti eru ekki taldar — á eftir að yfirfara'] : [] };
    } },
    { id: 'ogr_bh', hopur: 'Peningar', heiti: 'Ógreitt · Brunahólf (Payday)', slod: { url: BH + '/fjarmalyfirlit.html', t: 'Fjármála-yfirlit' }, maela: g => {
      const t = g.kyb.v.tier1 || {};
      return { sev: (t.n || 0) ? 'athuga' : 'ok', tala: (t.n || 0) + ' · ' + mkr(t.total || 0), undir: 'reikningar í Payday og kröfur í banka', punktar: [] };
    } },
    /* ── Vinna ── */
    { id: 'uttektir', hopur: 'Vinna', heiti: 'Úttektir í mánuðinum', slod: { view: 'companies', t: 'Fyrirtæki og Ársskoðun' }, maela: g => {
      const man = new Date().getUTCMonth() + 1, l = kraefst(g.plan.v, 'v_uttektarplan').filter(r => r.man === man);
      const buid = l.filter(r => r.stada === 'merkt_buid').length, eftir = l.filter(r => r.stada === 'thessi_manudur').length, alls = buid + eftir;
      const dagarEftir = new Date(Date.UTC(new Date().getUTCFullYear(), man, 0)).getUTCDate() - new Date().getUTCDate();
      const sev = !eftir ? 'ok' : dagarEftir <= 3 ? 'alv' : (alls && buid / alls < hluti() - 0.15) ? 'athuga' : 'ok';
      return { sev, tala: eftir + ' eftir', undir: buid + ' af ' + alls + ' búnar · ' + dagarEftir + ' dagar eftir af mánuðinum', punktar: [] };
    } },
    { id: 'utrunnid', hopur: 'Vinna', heiti: 'Úttektir útrunnar úr fyrri mánuðum', slod: { view: 'companies', t: 'Fyrirtæki og Ársskoðun' }, maela: g => {
      const n = kraefst(g.plan.v, 'v_uttektarplan').filter(r => r.stada === 'utrunnid').length;
      return { sev: n > THR.utrunnidAlv ? 'alv' : n ? 'athuga' : 'ok', tala: String(n), undir: 'í plani en ekki merktar búnar', punktar: [] };
    } },
    { id: 'skyrslur', hopur: 'Vinna', heiti: 'Skýrslur í vinnslu', slod: { ham: 'skyrslur', t: 'Skýrslur' }, maela: g => {
      const t = g.fjarmal.v.skyrslur_i_vinnslu || {};
      return { sev: (t.n || 0) > THR.skyrslurAthuga ? 'athuga' : 'upp', tala: (t.n || 0) + ' · ' + mkr(t.kr || 0), undir: 'úr Fjármála-yfirliti', punktar: [] };
    } },
    { id: 'taeki', hopur: 'Vinna', heiti: 'Tæki · ný, hlaðin, yfirfarin', slod: { view: 'income', t: 'Tekjur' }, maela: g => {
      const t = taekiManadar(kraefst(g.solur.v, 'solur'), g.slokkvitaekiVorur.ok ? g.slokkvitaekiVorur.v : []), n = t.nu, f = t.fyrri;
      return { sev: 'upp', tala: n.nytt + ' ný · ' + n.hladid + ' hlaðin · ' + n.yfirfarid + ' yfirfarin', undir: 'síðasta mánuði ' + f.nytt + ' · ' + f.hladid + ' · ' + f.yfirfarid,
        punktar: ['slökkvitæki eingöngu · flokkað eftir texta á línum reikninga', 'ný ' + pst(n.nytt, f.nytt) + ' · hlaðin ' + pst(n.hladid, f.hladid) + ' · yfirfarin ' + pst(n.yfirfarid, f.yfirfarid)] };
    } },
    { id: 'timavinna', hopur: 'Vinna', heiti: 'Verðmæti tímavinnu · Brunahólf', slod: { url: BH + '/fjarmalyfirlit.html', t: 'Fjármála-yfirlit' }, maela: g => {
      const t = g.fjarmal.v.timavera_manudur || {}, top = (t.list || []).slice(0, 3);
      return { sev: 'upp', tala: mkr(t.kr || 0), undir: tal(t.klst || 0) + ' klst í mánuðinum (taxti ' + tal(g.fjarmal.v.taxti_mvsk) + ' kr/klst)', punktar: top.map(x => x.label + ' ' + mkr(x.kr)) };
    } },
    { id: 'ajour', hopur: 'Vinna', heiti: 'Ajour · Landspítali uppsafnað í mánuðinum', slod: { url: BH + '/nlsh.html', t: 'NLSH-mælaborð' }, maela: g => {
      const m = g.nlsh.v.byMonth || [], a = m[m.length - 1] || {}, b = m[m.length - 2] || {};
      return { sev: 'upp', tala: mkr(a.revenue_m_vsk || 0), undir: (a.holes || 0) + ' göt · ' + tal(a.hours || 0) + ' klst · síðast ' + mkr(b.revenue_m_vsk || 0),
        punktar: ['áætlun úr Ajour og Tímaveru, ekki reikningur · alls ' + mkr((g.nlsh.v.totals || {}).revenue_m_vsk || 0)] };
    } },
    { id: 'redder', hopur: 'Vinna', heiti: 'Redder-reikningar í vikunni', slod: { url: BH + '/', t: 'Brunahólf · Efniskostnaður' }, maela: g => {
      const v0 = isoDags(vika()), l = g.redder.v, nu = l.filter(r => r.dagsetning >= v0), fy = l.filter(r => r.dagsetning < v0);
      return { sev: 'upp', tala: String(nu.length), undir: 'síðasta vika ' + fy.length + (fy.length ? ' · ' + mkr(fy.reduce((a, r) => a + (Number(r.m_vsk) || 0), 0)) : ''), punktar: [] };
    } },
    /* ── Fólk og póstur ── */
    { id: 'postur', hopur: 'Fólk og póstur', heiti: 'Ósvaraður póstur', slod: { ham: 'tolvupostar', t: 'Tölvupóstar' }, maela: g => {
      const v0 = vika().getTime(), l = g.postur.v.filter(m => !m.svarad), nu = l.filter(m => Date.parse(m.received_at) >= v0), fy = l.filter(m => Date.parse(m.received_at) < v0);
      const bar = g.postur.v.filter(m => Date.parse(m.received_at) >= v0).length, barFy = g.postur.v.filter(m => Date.parse(m.received_at) < v0).length;
      const elst = nu.concat(fy).reduce((a, m) => Math.max(a, dagarSidan(m.received_at)), 0);
      const sev = nu.length >= THR.postAlv || elst > THR.postAldurAlv ? 'alv' : nu.length >= THR.postAthuga || elst > THR.postAldurAthuga ? 'athuga' : 'ok';
      const punktar = [nu.filter(m => m.is_question).length + ' spurningar í vikunni · elsti ósvaraði ' + elst + ' d.', 'eldklar@ og bokhald@ · sjálfvirkur póstur er með'];
      // Hólf án sends pósts í kerfinu: talið sér, aldrei „ósvarað" (bilun í þeirri sókn fellir ekki mælinguna).
      // Tómt svar er EKKI núll: aðgangsreglan á email_digest hleypir vafranum (anon) aðeins í eldklar-hólfin (mælt 10.11.2026), svo
      // tómt þýðir „fékk ekki að lesa" þar til regla fyrir hólfið er komin. Þá birtist talan sjálfkrafa.
      const an = g.posturAnSent && g.posturAnSent.ok ? g.posturAnSent.v : null;
      if (an && an.length) punktar.push(HOLF_AN_SENT.join(', ') + ': ' + an.filter(m => Date.parse(m.received_at) >= v0).length + ' bréf bárust í vikunni · svör þaðan sjást ekki í kerfinu og eru því ótalin hér');
      else punktar.push(HOLF_AN_SENT.join(', ') + ': ekki mælt — vafrinn fær ekki að lesa hólfið (aðgangsregla vantar)');
      return { sev, tala: nu.length + ' þessa viku', undir: 'af ' + bar + ' sem bárust · síðasta vika ' + fy.length + ' af ' + barFy, punktar };
    } },
    { id: 'samthykki', hopur: 'Fólk og póstur', heiti: 'Bíður samþykkis hjá þér', slod: { ham: 'samthykkja', t: 'Samþykkja' }, live: () => {
      const s = samt(); if (!s) return null;
      const n = s.tilbuid + s.spurn;
      return { sev: n >= THR.samtAlv ? 'alv' : n >= THR.samtAthuga ? 'athuga' : 'ok', tala: String(n), undir: s.tilbuid + ' tilbúin · ' + s.spurn + ' spurningar', punktar: [] };
    } },
    { id: 'claude', hopur: 'Fólk og póstur', heiti: 'Hjá Claude eftir samþykki', slod: { ham: 'samthykkja', t: 'Samþykkja' }, live: () => {
      const s = samt(); if (!s) return null;
      return { sev: s.claude && s.eldst > THR.claudeAldurAlv ? 'alv' : s.claude && s.eldst > THR.claudeAldurAthuga ? 'athuga' : 'ok', tala: String(s.claude), undir: s.claude ? 'elsta ' + s.eldst + ' d. gamalt' : 'ekkert bíður', punktar: [] };
    } },
    { id: 'bord', hopur: 'Fólk og póstur', heiti: 'Mál á borðinu', slod: { ham: 'thjonusta', t: 'Master og mitt borð' }, maela: g => synt(String(g.bord.v), 'ekki eytt, ekki í geymslu, ekki lokað') },
    /* ── Fyrirtæki ── */
    { id: 'nyfyrirtaeki', hopur: 'Fyrirtæki', heiti: 'Ný fyrirtæki í þjónustu í mánuðinum', slod: { view: 'companies', t: 'Fyrirtæki' }, maela: async (g, c) => {
      const n = g.nyFyrirtaeki.v, ithj = n.filter(x => x.er_i_thjonustu), ids = ithj.map(x => x.id);
      let heimsaekja = ids.length, punktur = '';
      if (ids.length) {
        const pl = await fyrirspurn(c.from('v_uttektarplan').select('fid,stada').in('fid', ids));
        const buin = new Set(pl.filter(r => r.stada === 'merkt_buid' || r.stada === 'tekid_ut').map(r => r.fid));
        heimsaekja = ids.filter(i => !buin.has(i)).length;
        punktur = heimsaekja + ' af ' + ids.length + ' sem eru í þjónustu eiga eftir að fá heimsókn (ekki merkt búin í plani)';
      }
      // 31.10.2026 (Agnar: „Ný fyrirtæki, eiga bara telja ný í þjónustu"): talan taldi ÖLL ný
      // félög mánaðarins — líka þau sem eru bara stofnuð í skrána (lausasala, kt-uppfletting)
      // og verða aldrei í þjónustu. Það var helmingur í október (42 → 21). Talan telur nú
      // aðeins þau sem eru í þjónustu; hin eru nefnd í undirlínunni svo sían sjáist, ekki feld.
      const utan = n.length - ithj.length;
      return { sev: heimsaekja ? 'athuga' : 'upp', tala: ithj.length + ' ný', undir: heimsaekja + ' á eftir að heimsækja' + (utan ? ' · ' + utan + ' ný utan þjónustu ekki talin' : ''), punktar: punktur ? [punktur] : [] };
    } },
    { id: 'bunadargr', hopur: 'Fyrirtæki', heiti: 'Búnaðargreiningar', slod: { view: 'companies', t: 'Fyrirtæki' }, maela: g => {
      const b = g.bunadargr.v, st = x => b.verk.filter(r => r.status === x).length;
      return { sev: st('villa') ? 'athuga' : 'upp', tala: b.n + ' til', undir: b.medSkyrslu + ' með skýrslu · verk: ' + st('lokid') + ' lokið · ' + st('villa') + ' með villu · ' + st('afturkallad') + ' afturkölluð', punktar: [] };
    } },
    { id: 'nyirstadir', hopur: 'Fyrirtæki', heiti: 'Nýir verkstaðir í Tímaveru', slod: { url: BH + '/', t: 'Brunahólf · Verkstaðir' }, maela: g => {
      // Nýr = fyrsta færsla í Tímaveru síðustu 14 daga. Ótengdur = enginn kúnni skráður á verkstaðinn (mapped_customers).
      const fra = isoDags(new Date(Date.now() - 14 * 864e5)), l = (g.nyirStadir.v.worksites || []).filter(w => w.first >= fra);
      const otengdir = l.filter(w => !w.mapped_customers || !w.mapped_customers.length);
      return { sev: otengdir.length ? 'athuga' : 'ok', tala: String(l.length), undir: otengdir.length ? otengdir.length + ' án kúnna tengdan · fyrsta færsla síðustu 14 daga' : 'allir tengdir kúnna',
        punktar: l.slice(0, 5).map(w => w.project + ' · ' + tal(w.hours) + ' klst · fyrst ' + dags(w.first) + ((w.mapped_customers || []).length ? '' : ' · án kúnna')) };
    } },
    /* 11.11.2026 (Agnar: „skrá þetta verkferli niður sem Sannreyna fyrirtæki box … svo ég geti síðar beðið um að keyra
     * þetta ferli í gang fyrir önnur fyrirtæki"). Ferlið sjálft er skill `sannreyna-fyrirtaeki` (.claude/skills); boxið
     * sýnir stöðu síðustu keyrslu úr app_settings.sannreyna_fyrirtaeki.keyrslur og minnir á hvernig það er ræst. */
    { id: 'sannreyna', hopur: 'Fyrirtæki', heiti: 'Sannreyna fyrirtæki', slod: { view: 'arsskodun', t: 'Fyrirtæki í þjónustu' }, maela: g => {
      const k = Object.values((g.sannreyna.v || {}).keyrslur || {}).sort((a, b) => String(b.dags || '').localeCompare(String(a.dags || '')));
      const profin = 'Sjö próf per félag: kt við nafn og heimilisfang · kt við skýrslu · geopunktur · húsmynd · tækjalisti við skýrslu/reikning · netfang og samskipti · enn starfandi';
      const raesa = 'Ræst með því að biðja Claude: „sannreyna fyrirtæki" og nefna listann eða félögin';
      if (!k.length) return { sev: 'upp', tala: 'engin keyrsla', undir: 'verkferli skráð · ekkert keyrt enn', punktar: [profin, raesa] };
      const s = k[0], eftir = Math.max(0, (+s.alls || 0) - (+s.buid || 0));
      return { sev: (+s.fravik || 0) ? 'athuga' : eftir ? 'upp' : 'ok', tala: (+s.buid || 0) + ' af ' + (+s.alls || 0),
        undir: (s.heiti || 'keyrsla') + ' · ' + (+s.fravik || 0) + ' með frávik · síðast ' + dags(s.dags),
        punktar: [profin, raesa].concat(k.slice(1, 4).map(x => ({ feitt: x.heiti || 'keyrsla', texti: ' · ' + (+x.buid || 0) + ' af ' + (+x.alls || 0) + ' · ' + dags(x.dags) }))) };
    } },
    /* 11.11.2026 (Agnar: „ef þú manst eftir fleiri svona góðum verkferlum sem væri gott að hafa tilbúið þarna"): EITT box
     * sem telur upp verkferlin sem eru þegar til sem skill eða agent, með orðinu sem ræsir þau. Aðeins skrá — engin mæling,
     * ekkert ljós í talningunni (sev 'upp'), og nýtt verkferli bætist við sem ein lína hér um leið og skillið er til. */
    { id: 'verkferli', hopur: 'Fyrirtæki', heiti: 'Verkferli tilbúin til keyrslu', maela: g => {
      // [lykill í app_settings.verkferli_keyrslur, heiti, orðin sem ræsa, hvað það gerir, tillaga að tíðni, dagar milli keyrslna (0 = eftir þörf)]
      const F = [
        ['bord-uppfaersla', 'Uppfæra Þjónustuborðið', 'uppfæra borðið', 'svör unnin, leyst mál lokuð með sönnun', 'daglega', 1],
        ['reikningalota', 'Reikningalota', 'reikningalota', 'hvað er tilbúið að senda, tengingar, drög', 'vikulega', 7],
        ['lotu-uttekt', 'Lotuúttekt', 'lotuúttekt', 'lotur lesnar, endurmældar, skráðar í Charlize', 'vikulega', 7],
        ['agenta-samstilling', 'Agenta-samstilling', 'samstilla agentana', 'allir agentar uppfærðir á móti Charlize', 'á tveggja vikna fresti', 14],
        ['rannsoknarhamur', 'Rannsóknarhamur', 'rannsóknarhamur', 'órukkað, ósvarað, gleymdar skoðanir', 'mánaðarlega', 30],
        ['uttekt-audit', 'Samræmi ársins', 'stemmir árið', 'tækjalisti = skýrsla = reikningur per félag', 'mánaðarlega', 30],
        ['rekstrarfelog-parun', 'Rekstrarfélög', 'para eftir magni', 'skýrsla við reikning per stað á sömu kt', 'mánaðarlega', 30],
        ['gata-manadarlok', 'Mánaðarlok gata', 'loka mánuðinum', 'Landspítali og Heklureitur í Gerð reikninga', 'mánaðarlega, 1.–5.', 31],
        ['lista-uttekt', 'Listaúttekt', 'listaúttekt', 'allir listar, mælingar og tól í eina skrá', 'mánaðarlega', 30],
        ['allsherjar-uttekt', 'Allsherjar úttekt', 'allsherjar úttekt', 'allt kerfið mælt, lagfæringar endurmældar', 'ársfjórðungslega', 90],
        ['sannreyna-fyrirtaeki', 'Sannreyna fyrirtæki', 'sannreyna fyrirtæki', 'sjö próf per félag á lista', 'þegar listi er valinn', 0],
        ['profa-fyrir-birtingu', 'Prófa fyrir birtingu', 'prófa fyrir birtingu', 'skylduhlið á undan hverju [deploy]', 'við hverja birtingu', 0],
        ['stadfesting-brunalokana', 'Staðfesting brunalokana', 'staðfesting brunalokana', 'skjal til verkkaupa úr Eyðublöðum', 'eftir beiðni', 0]
      ];
      // Síðasta keyrsla er skráð á þjón af verkferlinu sjálfu (lokaskref hvers skills). Sókn sem bilar → engar dagsetningar, boxið stendur samt.
      let k = {}; try { k = (g.verkferliKeyrslur && g.verkferliKeyrslur.ok !== false && g.verkferliKeyrslur.v) || {}; } catch (_) { k = {}; }
      const nu = Date.now(); let komid = 0;
      const punktar = F.map(x => {
        const s = k[x[0]] && k[x[0]].sidast, t = s ? Date.parse(s) : NaN, d = isNaN(t) ? null : Math.floor((nu - t) / 864e5);
        const of = d != null && x[5] > 0 && d > x[5]; if (of) komid++;
        // 11.11.2026 (Agnar: „feitletra heitin á keyrslunum"): punktur má vera { feitt, texti } — radHtml feitletrar heitið.
        return { feitt: x[1], texti: ' · „' + x[2] + '" · ' + x[3] + ' · ' + x[4] + ' · ' + (d == null ? 'aldrei keyrt' : 'síðast ' + dags(s) + (of ? ' — KOMINN TÍMI' : '')) };
      });
      return { sev: komid ? 'athuga' : 'upp', tala: F.length + ' ferli', undir: komid ? komid + ' komin á tíma · ræst með því að segja orðin við Claude' : 'ræst með því að segja orðin við Claude', punktar };
    } },
    /* ── Hunt og verkefni — „Veiðin" úr Jarvis (grunnlína 30/07/2026) og stóri verkefnalistinn ── */
    { id: 'hunt_skyrslur', hopur: 'Hunt og verkefni', heiti: 'Hunt · staðir með 2026-skýrslu', slod: { url: BH + '/veidin.html', t: 'Veiðin' }, maela: g => {
      const n = g.veidin.v.nuna || {}, b = g.veidin.v.baseline || {}, d = (n.stadir_med_2026_skyrslu || 0) - (b.stadir_med_2026_skyrslu || 0);
      return { sev: 'upp', tala: (n.stadir_med_2026_skyrslu || 0) + ' af ' + (n.stadir_i_thjonustu || 0), undir: (d >= 0 ? '+' : '−') + Math.abs(d) + ' frá grunnlínu ' + dags(b.dags), punktar: [
        (n.skyrslur_2026 || 0) + ' skýrslur 2026 · ' + (n.skyrslur_2026_reviewed || 0) + ' yfirfarnar (grunnlína ' + (b.skyrslur_2026_reviewed || 0) + ')'] };
    } },
    { id: 'hunt_engin', hopur: 'Hunt og verkefni', heiti: 'Hunt · staðir án skýrslu 2025–26', slod: { url: BH + '/veidin.html', t: 'Veiðin' }, maela: g => {
      const n = (g.veidin.v.nuna || {}).engin_skyrsla_25_26 || 0, b = (g.veidin.v.baseline || {}).engin_skyrsla_25_26 || 0;
      return { sev: n > b / 2 ? 'athuga' : n ? 'ok' : 'ok', tala: String(n), undir: 'grunnlína ' + b + ' · ' + (n - b >= 0 ? '+' : '−') + Math.abs(n - b), punktar: [] };
    } },
    { id: 'hunt_gleymd', hopur: 'Hunt og verkefni', heiti: 'Hunt · gleymd félög og rukkuð án skýrslu', slod: { url: BH + '/veidin.html', t: 'Veiðin' }, maela: g => {
      const n = g.veidin.v.nuna || {}, b = g.veidin.v.baseline || {}, vex = (n.gleymd_felog || 0) > (b.gleymd_felog || 0) || (n.rukkud_an_skyrslu || 0) > (b.rukkud_an_skyrslu || 0);
      return { sev: (n.gleymd_felog || 0) > 2 * (b.gleymd_felog || 1) ? 'alv' : vex ? 'athuga' : 'ok', tala: (n.gleymd_felog || 0) + ' · ' + (n.rukkud_an_skyrslu || 0),
        undir: 'gleymd félög · rukkuð án skýrslu — grunnlína ' + (b.gleymd_felog || 0) + ' · ' + (b.rukkud_an_skyrslu || 0), punktar: [(n.amber_felog || 0) + ' amber félög (grunnlína ' + (b.amber_felog || 0) + ')'] };
    } },
    { id: 'hunt_bundle', hopur: 'Hunt og verkefni', heiti: 'Hunt · búnt: reikning og skýrslu vantar', slod: { url: BH + '/veidin.html', t: 'Veiðin' }, maela: g => {
      const n = g.veidin.v.nuna || {}, b = g.veidin.v.baseline || {};
      return { sev: (n.bundle_skyrsla_vantar || 0) > (b.bundle_skyrsla_vantar || 0) ? 'athuga' : 'ok', tala: (n.bundle_reikn_vantar || 0) + ' · ' + (n.bundle_skyrsla_vantar || 0), undir: 'reikning vantar · skýrslu vantar — grunnlína ' + (b.bundle_reikn_vantar || 0) + ' · ' + (b.bundle_skyrsla_vantar || 0), punktar: [] };
    } },
    { id: 'hunt_listar', hopur: 'Hunt og verkefni', heiti: 'Hunt · listar til yfirferðar', slod: { url: BH + '/veidin.html', t: 'Veiðin' }, maela: g => {
      const n = g.veidin.v.nuna || {};
      return { sev: 'upp', tala: String((n.systkini_kt || 0) + (n.blob_graen_an_skyrslu || 0) + (n.hud_buid_vs_skyrsla || 0) + (n.drive_tvitok || 0) + (n.skjol_an_ars || 0)), undir: 'atriði í fimm listum á Jarvis', punktar: [
        'systkini-kt ' + (n.systkini_kt || 0) + ' · blob-græn án skýrslu ' + (n.blob_graen_an_skyrslu || 0) + ' · HUD búið án skýrslu ' + (n.hud_buid_vs_skyrsla || 0),
        'Drive-tvítök ' + (n.drive_tvitok || 0) + ' · skjöl án árs ' + (n.skjol_an_ars || 0)] };
    } },
    { id: 'verkefnalisti', hopur: 'Hunt og verkefni', heiti: 'Stóri verkefnalistinn', slod: { url: BH + '/verkefnalisti.html', t: 'Verkefnalisti' }, maela: g => {
      const l = kraefst(g.verkefni.v, 'verkefnalisti'), opin = l.filter(x => x.status === 'beidni' || x.status === 'i_yfirferd'), flag = opin.filter(x => x.flag && String(x.flag) !== 'false' && String(x.flag) !== '0');
      const per = {}; opin.forEach(x => { const a = x.assigned_agent || 'enginn'; per[a] = (per[a] || 0) + 1; });
      const st = k => l.filter(x => x.status === k).length;
      return { sev: flag.length ? 'athuga' : 'upp', tala: opin.length + ' opin', undir: st('beidni') + ' beiðnir · ' + st('i_yfirferd') + ' í yfirferð · ' + st('klarad') + ' klárað · ' + st('sleppt') + ' sleppt',
        punktar: [flag.length + ' opin með flaggi', Object.keys(per).sort((a, b) => per[b] - per[a]).slice(0, 4).map(k => k + ' ' + per[k]).join(' · ')] };
    } },
    // Verkefnalistar sem búa í claude.ai-artifacts. Artifacts eru kyrrstæð: Claude les þau og skrifar tölurnar í artifact_listar,
    // þær uppfærast ekki sjálfar — því ber hver listi dagsetningu sína og línan segir hvenær var síðast lesið.
    // 29.10.2026: listarnir 16 voru sameinaðir í EINN („Sameinaður verkefnalisti“, atriði sannreynd gegn gögnum); gömlu raðirnar
    // eru tegund „annad“ og teljast ekki. Kyrrstæðar skýrslur (tegund „skyrsla“) eru ekki taldar með: þær endurtaka Samþykkja
    // og stóra listann og myndu tvítelja.
    { id: 'artifact_listar', hopur: 'Hunt og verkefni', heiti: 'Sameinaður verkefnalisti (artifacts)', slod: { url: 'https://claude.ai/artifact/5BF2JMXa8uvjJwLW7t6R1y', t: 'Sameinaður verkefnalisti' }, maela: g => {
      const l = kraefst(g.artifactListar.v, 'artifact_listar'), lista = l.filter(x => x.tegund === 'verkefnalisti'), skyr = l.filter(x => x.tegund === 'skyrsla');
      const sum = (a, k) => a.reduce((s, x) => s + (Number(x[k]) || 0), 0), opin = x => Number(x.fjoldi_opin) || 0;
      const gamlir = lista.filter(x => x.dags && dagarSidan(x.dags) > THR.artifactAldurAthuga);
      const lesid = l.reduce((a, x) => (x.skrad_at && x.skrad_at > a ? x.skrad_at : a), '');
      const linur = lista.slice().sort((a, b) => opin(b) - opin(a)).reduce((acc, x) => {
        acc.push(x.titill + ' ' + opin(x) + ' opin' + (x.fjoldi_claude != null ? ' (Claude ' + x.fjoldi_claude + ' · Agnar ' + (x.fjoldi_agnar || 0) + ')' : '') + ' · ' + (x.dags ? dags(x.dags) : 'án dags.'));
        if (x.athugasemd) acc.push(x.athugasemd);
        return acc;
      }, []);
      return { sev: 'upp', tala: sum(lista, 'fjoldi_opin') + ' opin',
        undir: lista.length + (lista.length === 1 ? ' listi' : ' listar') + ' · Claude ' + sum(lista, 'fjoldi_claude') + ' · Agnar ' + sum(lista, 'fjoldi_agnar') + (gamlir.length ? ' · ' + sum(gamlir, 'fjoldi_opin') + ' í listum eldri en ' + THR.artifactAldurAthuga + ' d' : ''),
        punktar: linur.concat(skyr.length ? ['Kyrrstæðar skýrslur, ekki taldar með: ' + skyr.map(x => x.titill + ' ' + opin(x)).join(' · ')] : [], ['Lesið úr listanum ' + (lesid ? dags(lesid) : '—') + ' — tölurnar uppfærast ekki sjálfar']) };
    } },
    /* ── Kerfi ── */
    { id: 'tengingar', hopur: 'Kerfi', heiti: 'Tengingar í lagi', slod: { url: BH + '/kerfisheilsa.html', t: 'Kerfisheilsa' }, maela: g => {
      const c = g.heilsa.v.counts || {}, alls = Object.keys(c).reduce((a, k) => a + (Number(c[k]) || 0), 0), g1 = c.graent || 0, rautt = c.rautt || 0, gult = c.gult || 0, graat = c.graat || 0;
      return { sev: rautt ? 'alv' : gult ? 'athuga' : 'ok', tala: g1 + ' af ' + alls, undir: [rautt && rautt + ' rauðar', gult && gult + ' gul', graat && graat + ' gráar'].filter(Boolean).join(' · ') || 'allt grænt',
        punktar: (g.heilsa.v.services || []).filter(x => x.status !== 'graent').map(x => x.heiti + ' — ' + (x.detail || x.status)) };
    } },
    { id: 'villur', hopur: 'Kerfi', heiti: 'Villur í kerfinu í vikunni', slod: { url: BH + '/kerfisheilsa.html', t: 'Kerfisheilsa' }, maela: g => {
      // /api/villur (service role): villur er RLS-varin án anon-reglna og má ekki lesa gegnum anon-lykilinn.
      // 18.11.2026: aðeins ÓLEYSTAR villur telja og lita ljósið. Áður taldi mælingin allt sem sást í vikunni, líka villur sem
      // voru lagaðar og merktar leystar — fjórar voru lagaðar 18.11 og talan stóð samt í 28 og ljósið rautt. Komi villa
      // aftur opnar /api/villur hana sjálft (leyst_at núllast), svo lagfæring sem heldur ekki sést strax aftur.
      const v0 = vika().getTime(), l = g.villur.v.villur || [], iViku = l.filter(x => Date.parse(x.sidast_at) >= v0);
      const nu = iViku.filter(x => !x.leyst_at), ny = nu.filter(x => Date.parse(x.fyrst_at) >= v0), lagad = iViku.length - nu.length;
      return { sev: ny.length >= THR.nyjarVillurAlv ? 'alv' : (ny.length || nu.length) ? 'athuga' : 'ok', tala: nu.length + ' ólíkar', undir: ny.length + (ny.length === 1 ? ' ný' : ' nýjar') + (lagad ? ' · ' + lagad + (lagad === 1 ? ' löguð' : ' lagaðar') + ' í vikunni' : '') + ' · síðasta vika ' + (l.length - iViku.length) + ' · óleystar alls ' + ((g.villur.v.counts || {}).opnar != null ? g.villur.v.counts.opnar : l.filter(x => !x.leyst_at).length),
        punktar: nu.slice(0, 4).map(x => x.skilabod + ' · ' + x.fjoldi + ' alls frá ' + dags(x.fyrst_at)).concat(['talan geymir heildarfjölda og síðasta dag, ekki fjölda í vikunni']) };
    } }
  ];

  // Lifandi talning úr Samþykkja-rýminu (368) — sama tala og á hamahnappinum, aldrei önnur.
  function samt() {
    const SA = window.Samthykkja;
    if (!SA || !SA.loaded || !SA.loaded()) return null;
    const t = { tilbuid: 0, spurn: 0, claude: 0, eldst: 0 };   // eldst = dagar frá svari Agnars (updated_at), ekki frá stofnun málsins
    try {
      // 19.11.2026: mál í snooze eru ekki á listanum og mega ekki telja hér heldur — annars sagði spjaldið „4 bíða samþykkis"
      // þegar borðið sýndi 3. (Snooze-skrifið hækkar líka updated_at, svo `eldst` núllaðist og alvarleikinn féll.)
      SA.listi().filter(r => !(SA.erSnoozad && SA.erSnoozad(r)))
        .forEach(r => { const h = SA.hluti(r); if (h === 0) t.tilbuid++; else if (h === 1) t.spurn++; else if (h === 2) { t.claude++; t.eldst = Math.max(t.eldst, dagarSidan(r.updated_at || r.created_at)); } });
    } catch (_) { return null; }
    return t;
  }

  /* ── hleðsla ─────────────────────────────────────────────────────────────────────── */
  async function load(neydd) {
    if (S.loading) return;
    if (!neydd && S.at && Date.now() - S.at < SKYNDI) return;
    const c = sb();
    if (!c) { S.villa = 'Engin tenging við gagnagrunn'; return; }
    S.loading = true; S.villa = null; notify();
    try {
      const g = await saekjaGogn(c), res = {};
      // Sókn sem mistókst skilar hlut þar sem .ok er false og .v kastar villunni — mæling sem þarf hana fær grátt ljós,
      // mæling sem getur verið án hennar (t.d. Brunahólfs-greiðslur) les .ok og heldur áfram.
      const gg = new Proxy(g, { get: (o, k) => { const x = o[k]; return (x && x.ok === false) ? { ok: false, villa: x.villa, get v() { throw new Error(k + ': ' + x.villa); } } : x; } });
      await Promise.all(MAEL.filter(m => m.maela).map(async m => {
        try { res[m.id] = await m.maela(gg, c); }
        catch (e) { res[m.id] = { sev: 'oma', tala: '—', undir: 'Náði ekki að mæla: ' + ((e && (e.message || e.details)) || e), punktar: [] }; }
      }));
      S.res = res;
      sagaSenda();   // upp/niður-sagan — ekki beðið eftir henni
    } catch (e) { S.villa = (e && e.message) || String(e); }
    // S.at er líka sett þegar sókn bilar: annars kallaði hver teikning á nýja sókn og þær mynduðu lykkju.
    S.at = Date.now(); S.loading = false; notify();
  }

  /* ── teikning ───────────────────────────────────────────────────────────────────── */
  const SEV = { alv: ['Alvarlegt', 3], athuga: ['Athuga', 2], ok: ['Í lagi', 1], upp: ['Upplýsing', 0], oma: ['Ekki mælt', -1] };
  const CSS = '<style>' +
    '.vs{margin:0 0 14px;padding:0}.vs-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:11px 14px;border-bottom:1px solid var(--rule)}' +
    /* 18.11.2026 (Agnar: „stækkaðu fyrirsagnirnar, kaflaheitin, átta mig illa á á hvaða flokki er kveikt"): haus og
     * kaflaheiti í Playfair eins og aðrir titlar borðsins, og opni mælirinn ber gullramma svo sést hverju er kveikt á. */
    '.vs-h h2{margin:0;font-family:var(--disp);font-size:19px;font-weight:700;letter-spacing:-.01em;text-transform:none;text-shadow:0 1px 0 #fff}.vs-sum{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:13.5px;font-weight:600}' +
    '.vs-sum span{display:inline-flex;align-items:center;gap:6px}.vs-mute{color:var(--mute);font-weight:400}' +
    // 18.11.2026 (Agnar, með skjáskot af auðum flötum: „geturðu raðað þessu eitthvað betur“): hóparnir voru grid-reitir, svo
    // hver röð teygðist í hæð hæsta hóps (1.318 px) og „Kerfi“ sat einn á eigin röð — samantektin var 1.751 px á 1920 px skjá.
    // Nú flæða RAÐIRNAR í dálka eins og í blaði: dálkarnir fyllast jafnt (1.054 px, mælt). Röð brotnar aldrei og fyrirsögn
    // hóps fylgir alltaf fyrstu röð sinni; hópur má halda áfram efst í næsta dálki. Á síma er dálkurinn einn eins og áður.
    '.vs-grid{columns:330px;column-gap:0;column-rule:1px solid var(--rule2)}' +
    '.vs-g{padding:10px 14px 12px;border-bottom:1px solid var(--rule2);min-width:0}.vs-g>h3{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:0 0 5px;border-bottom:1px solid var(--rule);font-family:var(--disp);font-size:18px;font-weight:700;letter-spacing:-.01em;text-transform:none;color:var(--ink);text-shadow:0 1px 0 #fff;break-after:avoid;-webkit-column-break-after:avoid}' +
    '.vs-g>h3::before{content:"";flex:0 0 auto;width:10px;height:10px;border-radius:50%;background:var(--gside);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 0 0 1px rgba(122,90,18,.5)}' +
    '.vs-r{display:grid;grid-template-columns:18px minmax(0,1fr);gap:2px 9px;padding:7px 0;border-top:1px dashed var(--rule2);break-inside:avoid;-webkit-column-break-inside:avoid;page-break-inside:avoid}.vs-r:first-of-type{border-top:0}' +
    '.vs-led{--c:#a39a88;display:inline-block;width:13px;height:13px;margin-top:3px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),var(--c) 55%);box-shadow:0 0 0 1px rgba(0,0,0,.32)}' +
    '.vs-led[data-sev="alv"]{--c:#d0301c;box-shadow:0 0 0 1px rgba(0,0,0,.32),0 0 9px #d0301c}.vs-led[data-sev="athuga"]{--c:#e0a100;box-shadow:0 0 0 1px rgba(0,0,0,.32),0 0 8px #e0a100}.vs-led[data-sev="ok"]{--c:#2f9e57;box-shadow:0 0 0 1px rgba(0,0,0,.32),0 0 7px #2f9e57}.vs-led[data-sev="upp"]{--c:#6b88ad}.vs-sum .vs-led{margin-top:0}' +
    '.vs-l1{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px}.vs-t{all:unset;cursor:pointer;font-size:14px;font-weight:600;color:var(--ink);border-bottom:1px solid var(--edge)}.vs-t:hover,.vs-t:focus-visible{border-bottom-color:var(--ink);outline:0}' +
    '.vs-n{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;margin-left:auto;text-align:right}.vs-w{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}' +
    '.vs-r[data-sev="alv"] .vs-w{color:#b3220f}.vs-r[data-sev="athuga"] .vs-w{color:#8a6500}.vs-u{grid-column:2;font-size:13px;color:var(--ink2)}' +
    '.vs-p{grid-column:2;margin:1px 0 0;padding:0 0 0 14px;list-style:disc;font-size:12.5px;color:var(--mute)}.vs-p li{margin:1px 0}.vs-p li>strong{font-weight:700;color:var(--ink)}.vs-p .skyr{display:inline}' +
    '.vs-a{grid-column:2;font-size:12.5px;color:var(--mute)}.vs-r.falid{opacity:.6}.vs-tomt{padding:12px 14px;color:var(--mute);font-size:14px}.vs-f{padding:6px 14px 10px}' +
    '.vs-tog{all:unset;cursor:pointer;padding:0 8px;font-size:14px;color:var(--mute)}.vs-tog:focus-visible{outline:2px solid var(--ink)}' +
    '.vs-p li.vs-meira{list-style:none;margin:3px 0 0 -14px}.vs-fl{all:unset;cursor:pointer;font-size:12.5px;font-weight:700;color:var(--ink2);border-bottom:1px solid var(--edge)}.vs-fl:hover,.vs-fl:focus-visible{color:var(--ink);border-bottom-color:var(--ink)}' +
    /* 18.11.2026 — MÆLARNIR: einn mælir á hóp í stað 29 lína í einni röð. Spjaldið er smellanlegt og opnar sinn hóp. */
    '.vs-mb{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,228px),1fr));gap:10px;padding:12px 14px}' +
    '.vs-mc{all:unset;box-sizing:border-box;cursor:pointer;display:flex;flex-direction:column;gap:5px;padding:11px 13px;background:var(--panel);border:1px solid var(--rule);border-top:3px solid var(--edge2);border-radius:4px;box-shadow:inset 0 1px 0 #fff,0 1px 2px rgba(22,21,19,.1)}' +
    '.vs-mc[data-sev="alv"]{border-top-color:#b5522a}.vs-mc[data-sev="athuga"]{border-top-color:#b8892e}' +
    '.vs-mc:hover{filter:brightness(1.02)}.vs-mc:focus-visible{outline:2px solid var(--g6);outline-offset:2px}' +
    '.vs-mch{display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:13px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--ink2)}' +
    '.vs-mc[aria-expanded="true"]{background:var(--panel);box-shadow:inset 0 0 0 2px #c9a54a,inset 0 1px 0 #fff,0 1px 2px rgba(22,21,19,.14),0 6px 10px -6px rgba(22,21,19,.22)}' +
    '.vs-mc[aria-expanded="true"] .vs-mch{color:var(--ink)}' +
    '.vs-mc[aria-expanded="false"]{background:var(--strip)}' +
    '.vs-mc[aria-expanded="false"] .vs-mcn{color:var(--ink2)}' +
    '.vs-mcx b{font-weight:700;color:#6d5010}' +
    '.vs-mcs{margin-left:auto;font-weight:700;letter-spacing:.08em}' +
    '.vs-mc[data-sev="alv"] .vs-mcs{color:#8d2f12}.vs-mc[data-sev="athuga"] .vs-mcs{color:#6d5010}' +
    '.vs-mcn{font-family:var(--disp);font-size:26px;font-weight:800;line-height:1;letter-spacing:-.02em;color:var(--ink);font-variant-numeric:lining-nums tabular-nums}' +
    '.vs-mcd{font-family:var(--mono);font-size:12.5px;font-weight:700;letter-spacing:.04em;color:var(--ink)}.vs-mcd[data-att="eins"]{font-weight:400;color:var(--mute)}' +
    '.vs-d{margin-left:7px;font-size:12px;font-weight:700;color:var(--ink2);white-space:nowrap}' +
    '.vs-mcu{font-size:13px;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.vs-mcx{font-family:var(--mono);font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}' +
    '@media (max-width:760px){.vs-n{margin-left:0;flex-basis:auto}.vs-l1{flex-wrap:nowrap}.vs-t{flex:1 1 auto;min-width:0}.vs-w{display:none}.vs-r[data-sev="alv"] .vs-n,.vs-r[data-sev="athuga"] .vs-n{font-size:15px}}</style>';

  // Á síma (≤ 760 px) eru raðirnar samanbrotnar: ljós, heiti, tala og ein lína — punktarnir og Fela/Skýring opnast með ▸.
  // Á breiðum skjá er allt opið. Opnun lifir endurteikningu (S.opna) — annars lokaðist röðin í hvert sinn sem borðið teiknast.
  const mjor = () => { try { return !!(window.matchMedia && matchMedia('(max-width: 760px)').matches); } catch (_) { return false; } };

  // 18.11.2026: langur punktalisti hélt heilum dálki uppi (Verkferli: 13 ferli = 727 px af 1.318). Á breiðum skjá sjást
  // fyrstu PUNKTAR_SYNDIR og hnappur opnar hina — sami rofi og samanbrotið á síma (S.opna), svo opnun lifir endurteikningu.
  const PUNKTA_HAMARK = 6, PUNKTAR_SYNDIR = 4;
  function radHtml(m, r, falinn, mj) {
    const sv = SEV[r.sev] || SEV.oma, api = window.Bord368 && Bord368.felaApi;
    const f = { l: 'yfirlit:mael:' + m.id, e: 'yfirlit', d: m.heiti, falinn: !!falinn };
    const s = m.slod || {};
    const tengill = s.ham ? '<button type="button" class="vs-t" data-t5="mode" data-mode="' + esc(s.ham) + '" title="Opna ' + esc(s.t) + ' — þar sem þetta er unnið">' + esc(m.heiti) + ' ›</button>'
      : s.view ? '<button type="button" class="vs-t" data-t5="vs-opna" data-v="' + esc(s.view) + '" title="Opna ' + esc(s.t) + ' — þar sem þetta er unnið">' + esc(m.heiti) + ' ›</button>'
      : !s.url ? '<span class="vs-t">' + esc(m.heiti) + '</span>'   // 11.11.2026: skrárbox án áfangastaðar (Verkferli) — enginn tengill sem leiðir ekkert
      : '<a class="vs-t" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" title="Opna ' + esc(s.t) + ' (nýr flipi)">' + esc(m.heiti) + ' ↗</a>';
    const skyr = api ? api.skyrLina(f) : '';
    // Opinn skýringarritill heldur röðinni opinni — annars hyrfi textinn sem verið er að skrifa.
    const opin = !mj || S.opna[m.id] === true || /skyrrit/.test(skyr);
    const efni = (r.punktar && r.punktar.length) || skyr;
    const pk = r.punktar || [], langt = !mj && pk.length > PUNKTA_HAMARK, klippt = langt && S.opna[m.id] !== true;
    const meira = langt ? '<li class="vs-meira"><button type="button" class="vs-fl" data-t5="vs-rad" data-id="' + esc(m.id) + '" aria-expanded="' + !klippt + '">' +
      (klippt ? '▸ Sýna alla ' + pk.length : '▾ Sýna færri') + '</button></li>' : '';
    const tog = mj ? '<button type="button" class="vs-tog" data-t5="vs-rad" data-id="' + esc(m.id) + '" aria-expanded="' + opin + '" aria-label="' + (opin ? 'Fela' : 'Sýna') + ' smáatriði og aðgerðir" title="' + (opin ? 'Fela' : 'Sýna') + ' smáatriði, Fela og Skýring">' + (opin ? '▾' : '▸') + '</button>' : '';
    return '<div class="vs-r' + (falinn ? ' falid' : '') + '" data-sev="' + r.sev + '">' +
      '<span class="vs-led" data-sev="' + r.sev + '" role="img" aria-label="' + sv[0] + '" title="' + sv[0] + '"></span>' +
      '<div class="vs-l1">' + tengill + ((r.sev === 'alv' || r.sev === 'athuga') ? '<span class="vs-w">' + sv[0] + '</span>' : '') + '<span class="vs-n">' + esc(r.tala) + breytingHtml(m.id, r.tala, 'vs-d') + '</span>' + tog + '</div>' +
      (r.undir ? '<div class="vs-u">' + esc(r.undir) + '</div>' : '') +
      (opin ? (efni ? '<ul class="vs-p">' + (klippt ? pk.slice(0, PUNKTAR_SYNDIR) : pk).map(p => '<li>' + (p && typeof p === 'object' ? '<strong>' + esc(p.feitt) + '</strong>' + esc(p.texti || '') : esc(p)) + '</li>').join('') + meira + (skyr ? '<li>' + skyr + '</li>' : '') + '</ul>' : '') +
        '<div class="vs-a">' + (api ? api.felaTakki(f).replace(/^ · /, '') : '') + '</div>' : '') + '</div>';
  }

  function html(n) {
    if (n !== EIGANDI) return '';
    const api = window.Bord368 && Bord368.felaApi, mj = mjor();
    // Samanbrotið er viðmótsval — geymt með Vidmot (472, eitt val fyrir allar vélar), aldrei í localStorage.
    if (S.fellt == null) { try { S.fellt = !!(window.Vidmot && Vidmot.lesaTaeki && Vidmot.lesaTaeki(FELLT_LYKILL, false)); } catch (_) { S.fellt = false; } }
    if (!S.at || Date.now() - S.at > SKYNDI) load();
    const lifandi = {}; MAEL.filter(m => m.live).forEach(m => { try { lifandi[m.id] = m.live(); } catch (_) { lifandi[m.id] = null; } });
    const rod = MAEL.map(m => {
      let r = m.live ? lifandi[m.id] : (S.res && S.res[m.id]);
      if (!r) r = { sev: 'oma', tala: '…', undir: S.loading || m.live ? 'Sæki…' : 'Ekki mælt enn', punktar: [] };
      return { m, r, falid: !!(api && api.erFalid('yfirlit:mael:' + m.id)) };
    });
    const synd = rod.filter(x => !x.falid), falin = rod.filter(x => x.falid);
    const tel = k => synd.filter(x => x.r.sev === k).length;
    // „Bara rautt og gult": sjálfgefið á síma, þar sem 26 línur eru langt skrun. Ljósin í hausnum telja alltaf allt.
    const bara = S.bara == null ? mj : S.bara;
    const vis = bara ? synd.filter(x => x.r.sev === 'alv' || x.r.sev === 'athuga' || x.r.sev === 'oma') : synd;
    const sum = '<div class="vs-sum" role="status">' + ['alv', 'athuga', 'ok'].map(k => '<span><span class="vs-led" data-sev="' + k + '" aria-hidden="true"></span>' + tel(k) + ' ' + SEV[k][0].toLowerCase() + '</span>').join('') +
      (tel('oma') ? '<span class="vs-mute">' + tel('oma') + ' ekki mælt</span>' : '') + '</div>';
    const haus = '<header class="vs-h"><h2>Vinnusamantekt</h2>' + sum + '<span class="vs-mute">' + (S.loading ? 'mæli…' : S.at ? 'mælt kl. ' + klst(new Date(S.at)) : '') + '</span><span class="grow"></span>' +
      '<button type="button" class="btn iv sm" data-t5="vs-sia" aria-pressed="' + bara + '" title="Sýna aðeins það sem er rautt eða gult">' + (bara ? 'Sýna allt' : 'Bara rautt og gult') + '</button>' +
      '<button type="button" class="btn iv sm" data-t5="vs-endurhlada"' + (S.loading ? ' disabled' : '') + ' title="Telja allt upp á nýtt úr gagnagrunninum">↻ Endurmæla</button>' +
      '<button type="button" class="btn iv sm tog" data-t5="vs-fella" aria-expanded="' + !S.fellt + '" aria-label="' + (S.fellt ? 'Opna' : 'Fella saman') + ' vinnusamantekt">' + (S.fellt ? '▾' : '▴') + '</button></header>';
    if (S.fellt) return CSS + '<section class="panel vs" aria-label="Vinnusamantekt">' + haus + '</section>';
    /* 18.11.2026 — MÆLARNIR. Áður lágu allar 29 mælingarnar í einni flatri röð undir kaflaheitum og sjö rauðar hrópuðu
     * samtímis. Nú ber hver hópur EINN mæli: versta ljósið í hópnum, talninguna, tölu efstu mælingarinnar og heiti
     * hennar. Smellur opnar hópinn og þá birtast línurnar óbreyttar fyrir neðan (sama radHtml, sama Fela og Skýring).
     * Sjálfgefið eru þeir mælar opnir sem bera rautt — hitt er saman brotið þar til smellt er. Valið vistast á þjóni
     * (Vidmot, HOP_LYKILL) svo það er eins á öllum vélum. Mælarnir telja ALLT sem er sýnt, líka það sem „Bara rautt
     * og gult" felur, svo talan á spjaldinu lýgur ekki þótt sían sé á. */
    const hopar = [];
    synd.forEach(x => { let h = hopar.find(y => y.n === x.m.hopur); if (!h) hopar.push(h = { n: x.m.hopur, l: [] }); h.l.push(x); });
    const ROD_SEV = { alv: 3, athuga: 2, oma: 1, upp: 0, ok: 0 };
    hopar.forEach(h => {
      h.alv = h.l.filter(x => x.r.sev === 'alv').length;
      h.ath = h.l.filter(x => x.r.sev === 'athuga').length;
      h.sev = h.l.reduce((a, x) => ((ROD_SEV[x.r.sev] || 0) > (ROD_SEV[a] || 0) ? x.r.sev : a), 'ok');
      h.adal = h.l.find(x => x.r.sev === 'alv') || h.l.find(x => x.r.sev === 'athuga') || h.l[0];
    });
    // Sjálfgefna valið má EKKI reiknast á fyrstu teikningu: þá er ekkert mælt enn, enginn hópur ber rautt og allir
    // mælar hefðu læst sér lokaðir (mælt 18.11.2026). Það er því aðeins fest þegar mælingarnar eru komnar (S.res).
    const sjalfgefid = hopar.filter(h => h.alv).map(h => h.n);
    if (S.hopOpin == null) {
      let vistad = null;
      try { vistad = (window.Vidmot && Vidmot.lesaTaeki) ? Vidmot.lesaTaeki(HOP_LYKILL, null) : null; } catch (_) { vistad = null; }
      if (Array.isArray(vistad)) S.hopOpin = vistad.map(String);
      else if (S.res) S.hopOpin = sjalfgefid;
    }
    const opnirNu = Array.isArray(S.hopOpin) ? S.hopOpin : sjalfgefid;
    S._sjalfg = opnirNu;
    const opinn = h => opnirNu.indexOf(h.n) >= 0;
    const maelar = hopar.length ? '<div class="vs-mb">' + hopar.map(h => {
      const a = h.adal;
      const hreyf = h.l.map(x => breyting(x.m.id, x.r.tala)).filter(Boolean), upp = hreyf.filter(b => b.att === 'upp').length, nid = hreyf.filter(b => b.att === 'nidur').length;
      const hreyfT = (upp || nid) ? ' · ' + [upp ? upp + ' ▲' : '', nid ? nid + ' ▼' : ''].filter(Boolean).join(' ') : '';
      const telja = [h.alv ? h.alv + ' alvarlegt' : '', h.ath ? h.ath + ' athuga' : ''].filter(Boolean).join(' · ') || 'ekkert rautt';
      return '<button type="button" class="vs-mc" data-sev="' + h.sev + '" data-t5="vs-hop" data-h="' + esc(h.n) + '" aria-expanded="' + opinn(h) + '" title="' + (opinn(h) ? 'Fela' : 'Sýna') + ' mælingarnar í ' + esc(h.n) + '">' +
        '<span class="vs-mch">' + esc(h.n) + '<span class="vs-mcs">' + esc(telja) + '</span></span>' +
        '<span class="vs-mcn">' + esc(a ? a.r.tala : '—') + '</span>' +
        (a ? breytingHtml(a.m.id, a.r.tala, 'vs-mcd') : '') +
        (a ? '<span class="vs-mcu">' + esc(a.m.heiti) + '</span>' : '') +
        '<span class="vs-mcx">' + (opinn(h)
          ? '<b>Opið</b> · ' + h.l.length + (h.l.length === 1 ? ' mæling' : ' mælingar') + esc(hreyfT) + ' ▴'
          : h.l.length + (h.l.length === 1 ? ' mæling' : ' mælingar') + esc(hreyfT) + ' · opna ▾') + '</span>' +
      '</button>';
    }).join('') + '</div>' : '';
    const opnir = hopar.filter(opinn);
    const flokkar = opnir.map(h => {
      const l = bara ? h.l.filter(x => x.r.sev === 'alv' || x.r.sev === 'athuga' || x.r.sev === 'oma') : h.l;
      if (!l.length) return '<section class="vs-g" aria-label="' + esc(h.n) + '"><h3>' + esc(h.n) + '</h3><p class="vs-tomt" style="padding:4px 0">Ekkert rautt eða gult í þessum mæli · <button type="button" class="fela" data-t5="vs-sia">Sýna allt</button></p></section>';
      return '<section class="vs-g" aria-label="' + esc(h.n) + '"><h3>' + esc(h.n) + '</h3>' + l.map(x => radHtml(x.m, x.r, false, mj)).join('') + '</section>';
    }).join('');
    const faldarHtml = falin.length && api ? '<div class="vs-f">' + api.falinHtml('vs', falin.length, () => falin.map(x => radHtml(x.m, x.r, true, mj)).join('')) + '</div>' : '';
    return CSS + '<section class="panel vs" aria-label="Vinnusamantekt">' + haus +
      (S.villa ? '<p class="err" style="margin:8px 14px">Náði ekki að mæla: ' + esc(S.villa) + '</p>' : '') +
      (hopar.length ? maelar : '<p class="vs-tomt">Allt er falið — opnaðu „N falin“ hér að neðan til að sýna aftur.</p>') +
      (flokkar ? '<div class="vs-grid">' + flokkar + '</div>' : '') + faldarHtml + '</section>';
  }

  // Smellir sem 368 sendir hingað (data-t5="vs-*"). Skilar true ef smellurinn var okkar.
  function smellur(el) {
    const a = el && el.dataset && el.dataset.t5;
    if (!a || a.indexOf('vs-') !== 0) return false;
    if (a === 'vs-endurhlada') { load(true); return true; }
    if (a === 'vs-fella') { S.fellt = !S.fellt; try { if (window.Vidmot && Vidmot.setjaTaeki) Vidmot.setjaTaeki(FELLT_LYKILL, S.fellt); } catch (_) {} notify(); return true; }
    if (a === 'vs-sia') { S.bara = !(S.bara == null ? mjor() : S.bara); notify(); return true; }
    if (a === 'vs-rad') { const id = el.dataset.id; S.opna[id] = !S.opna[id]; notify(); return true; }
    // 18.11.2026: mælir opnaður eða falinn. Valið er viðmótsval og fer á þjóninn (Vidmot) — eins á öllum vélum.
    if (a === 'vs-hop') {
      const h = String(el.dataset.h || '');
      if (!Array.isArray(S.hopOpin)) S.hopOpin = (S._sjalfg || []).slice();
      const i = S.hopOpin.indexOf(h);
      if (i >= 0) S.hopOpin.splice(i, 1); else S.hopOpin.push(h);
      try { if (window.Vidmot && Vidmot.setjaTaeki) Vidmot.setjaTaeki(HOP_LYKILL, S.hopOpin.slice()); } catch (_) {}
      notify(); return true;
    }
    if (a === 'vs-opna') { try { if (window.App && App.switchView) App.switchView(el.dataset.v); } catch (_) {} return true; }
    return false;
  }

  window.Vinnusamantekt = { html, load, smellur, S, MAEL, THR, EIGANDI, SAGA, talaGildi, breyting, version: '2026-11-18b' };
})();
