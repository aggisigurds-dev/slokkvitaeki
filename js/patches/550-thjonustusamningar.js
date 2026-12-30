/* === ÞJÓNUSTUSAMNINGAR ÚR LISTUNUM (550) — 04.12.2026 ===
   Agnar: „put inside Brunakerfis skoðun so that all these companies get an extra button where we can make
   Þjónustusamning um Brunakerfi and the same for service in Slökkvitæki … a good looking Samning to fill out."

   HVAR (06.12.2026): aðeins á fyrirtækjaprófílnum (500). Listatakkarnir hér fyrir neðan voru teknir út að beiðni Agnars.
          • Brunakerfis skoðun (385/388): takki í hverri röð og á hverju spjaldi.
          • Ársskoðun slökkvitækja (153): takki undir nafni félagsins (tafla, sími, spjöld).
          • Tilboð & samningar (201): vistuð form birtast þar og teljast með „Samningar".
   GÖGN:  formið: app_settings.tilbod_hub (tegundir 'brksamn' og 'slksamn'), eitt form á félag og tegund.
          samningaskráin: thjonustusamningar — röð 'drög' er uppfærð eða stofnuð. Undirritaður (hak) → 'virkur'
          + signed_at. Eldri virk/undirrituð röð sem þetta form á ekki er ALDREI yfirskrifuð.
   04.12.2026: „Staðfest undirritun með tölvupósti“ (hak) → 'virkur' + signed_at + email_confirm; eldri óundirrituð
          röð er aðeins merkt staðfest. 📧 vistar, teiknar PDF og opnar póstgluggann (254, SV-07) — ekkert fer fyrr
          en ýtt er þar.
   TEXTI: samningsorðalagið er tekið óbreytt úr sniðunum í 94. Verð er aldrei fundið upp: tómt = auð lína.
   30.12.2026: opna() sýnir fyrst valgluggann (602, BrunavarnaSamningur.velja): nýi samningurinn um brunavarnaþjónustu eða þessi
          „venjulegi“. opnaVenjulegt() fer beint í formið hér.
   API:   window.ThjSamningur = { opna(fid, 'brk'|'slk'), opnaVenjulegt(fid, k, formId?), takki(fid, 'brk'|'slk'), html(form), adstod }
*/
(() => {
  if (window.ThjSamningur) return;

  // `heiti` fer á skjöl, póst og takka; `merki` er stutta heitið á merkinu í lista Tilboða (aðeins birting).
  const KINDS = {
    brk: {
      teg: 'brksamn', heiti: 'Samningur um brunakerfisþjónustu', merki: 'Brunakerfissamningur', stutt: 'brunakerfi', kerfi: 'brunavidvorunarkerfi',
      tafla: 'Brunakerfi', verktaki: 'Slökkvitæki ehf',
      umfang: 'muni sjá um árlega þjónustu á brunaviðvörunarkerfum og tengdum búnaði.',
      hok: ['brunavidvorun']
    },
    slk: {
      teg: 'slksamn', heiti: 'Samningur um slökkvitækjaþjónustu', merki: 'Slökkvitækjasamningur', stutt: 'slökkvitæki', kerfi: 'slokkvitaeki',
      tafla: 'Slökkvitæki', verktaki: 'Brunahólf Slökkvitæki ehf.',
      umfang: 'annist reglubundna þjónustu, eftirlit og viðhald á þeim brunavarna- og öryggisbúnaði sem samningur þessi tekur til.',
      hok: ['slokkvitaeki']
    }
  };
  const HOK = [
    ['slokkvitaeki', 'Handslökkvitæki'], ['reykskynjarar', 'Reykskynjarar'], ['brunaslongur', 'Brunaslöngur'],
    ['brunavidvorun', 'Brunaviðvörunarkerfi'], ['slokkvikerfi', 'Slökkvikerfi'],
    // 08.12.2026 (Agnar): sex þjónustuliðir til viðbótar. Eldri vistuð form bera ekki lyklana → óhakað.
    ['stigleidsla', 'Stigleiðslur'], ['udakerfi', 'Úðakerfi'], ['neydarlysing', 'Neyðarlýsing'],
    ['reyklugur', 'Brunakerfi / reyklúgur'], ['utljos', 'Útljós / leiðamerkingar'], ['eldvarnaeftirlit', 'Eldvarnaeftirlit']
  ];
  // Liðir sem eiga sér dálk í samningaskránni; hinir fara í umsjon_annad sem texti.
  const HOK_DALKUR = { slokkvitaeki: 1, reykskynjarar: 1 };
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const NETFANG = 'slokkvitaeki@brunaholf.is';
  const NYTT_SNID = 'Brunavarnir';   // raðir samningsins í 602 — þetta form snertir þær aldrei

  const vf = () => (window.TilbodHub && window.TilbodHub.vf) || null;
  const SB = () => (window.DB && window.DB.sb) || null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dags = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  const iDag = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const arSidar = iso => { const m = /^(\d{4})(-\d{2}-\d{2})/.exec(iso || ''); return m ? (+m[1] + 1) + (m[2] === '-02-29' ? '-02-28' : m[2]) : null; };

  // Gildistími er fylltur út sem mánuður og ár (04.12.2026): geymt 'áááá-mm'.
  const manAr = v => { const m = /^(\d{4})-(\d{2})/.exec(String(v || '')); return m && MAN[+m[2] - 1] ? MAN[+m[2] - 1] + ' ' + m[1] : ''; };

  // ───────────────────────────── staða takkanna ─────────────────────────────
  const stada = { brk: new Map(), slk: new Map() };   // fid → 'ok' | 'sent' | 'ostadfest' | 'drog'
  const VAEGI = { ok: 4, sent: 3, ostadfest: 2, drog: 1 };
  let sottAt = 0, saekir = null;

  // Hvaða tegund(ir) röð í samningaskránni tilheyrir.
  function tegundirRadar(r) {
    const t = String(r.thjonusta || ''), a = String(r.umsjon_annad || '');
    if (t === 'Brunakerfi') return ['brk'];
    if (t === 'Slökkvitæki') return ['slk'];
    const ut = [];
    if (/brunavi[ðd]v/i.test(a)) ut.push('brk');
    if (r.umsjon_slokkvitaeki || r.umsjon_reykskynjarar || !ut.length) ut.push('slk');
    return ut;
  }
  function saekjaStodu(thvinga) {
    if (saekir) return saekir;
    if (!thvinga && sottAt && Date.now() - sottAt < 5 * 60e3) return Promise.resolve();
    const sb = SB(); if (!sb) return Promise.resolve();
    saekir = (async () => {
      // Blaðsíðuflett í stað .limit(5000) — PostgREST skilar aldrei fleiri en 1000 í einu kalli (04.12.2026).
      const data = await window.DB.fetchAll((from, to) => sb.from('thjonustusamningar')
        .select('company_id,thjonusta,status,signed_at,email_confirm,umsjon_annad,umsjon_slokkvitaeki,umsjon_reykskynjarar').not('company_id', 'is', null).order('id').range(from, to));
      try { if (window.AppSettings && AppSettings.load) await AppSettings.load(); } catch (_) {}
      const nytt = { brk: new Map(), slk: new Map() };
      (data || []).forEach(r => {
        if (r.status === 'template' || r.status === 'tilbod' || r.status === 'hættur') return;
        const s = (r.signed_at || r.email_confirm) ? 'ok' : r.status === 'drög' ? 'drog' : 'ostadfest';
        tegundirRadar(r).forEach(k => setja(nytt[k], r.company_id, s));
      });
      // „Sent, bíður staðfestingar“ býr á vistaða forminu (sent_at), ekki í samningaskránni.
      const hub = (window.AppSettings && AppSettings.path && AppSettings.path('tilbod_hub')) || [];
      (Array.isArray(hub) ? hub : []).forEach(f => { if (f && KINDS[f.kind] && +f.fid && f.sent_at && !f.undirritadur) setja(nytt[f.kind], f.fid, 'sent');
        else if (f && f.kind === 'bvs' && +f.fid && f.sent_at && !f.undirritadur && window.BrunavarnaSamningur) BrunavarnaSamningur.tegundir(f).forEach(k => setja(nytt[k], f.fid, 'sent')); });
      stada.brk = nytt.brk; stada.slk = nytt.slk; sottAt = Date.now();
      uppfaeraTakka();
    })().catch(e => { console.warn('[550] náði ekki í samningaskrána', e); }).finally(() => { saekir = null; });
    return saekir;
  }
  function setja(kort, fid, s) { if (VAEGI[s] > (VAEGI[kort.get(+fid)] || 0)) kort.set(+fid, s); }
  const MERKI = { ok: 'Samningur ✓', sent: 'Samningur · sent', ostadfest: 'Samningur · óstaðfest', drog: 'Samningur · drög' };
  function merki(fid, k) {
    const s = stada[k].get(+fid);
    return s ? { t: MERKI[s], c: s } : { t: '+ Samningur', c: 'ny' };
  }
  // Lengst komna staðan á félaginu, í orðum (⋯-valmynd prófílsins, 500).
  const STADA_ORD = { ok: 'staðfestur', sent: 'sent', ostadfest: 'óstaðfest', drog: 'drög' };
  const besta = fid => ['brk', 'slk'].map(k => stada[k].get(+fid)).filter(Boolean).sort((a, b) => VAEGI[b] - VAEGI[a])[0];
  // lang = takkinn nefnir þjónustuna (prófíllinn, þar sem tveir geta staðið hlið við hlið).
  const texti = (fid, k, lang) => merki(fid, k).t + (lang ? ' · ' + KINDS[k].stutt : '');
  function takki(fid, k, lang) {
    if (!KINDS[k] || !+fid) return '';
    // 06.12.2026 (Agnar strikaði yfir „+ Samningur" á Staðalistanum: „fjarlægja þetta. Allstaðar"): enginn takki í
    // listunum (Ársskoðun 153, Brunakerfis skoðun 388) á neinum vef eða appi. Prófíllinn (500, lang) heldur sínum.
    if (!lang) return '';
    if (!sottAt) saekjaStodu();
    const m = merki(fid, k);
    return '<button type="button" class="_sm-tk _sm-' + m.c + '" data-thjsamn="' + k + '" data-fid="' + (+fid) + '"' + (lang ? ' data-lang="1"' : '') + ' title="' + esc(KINDS[k].heiti) + ' — fylla út, vista og prenta">' + texti(fid, k, lang) + '</button>';
  }
  function uppfaeraTakka() {
    document.querySelectorAll('button[data-thjsamn]').forEach(b => {
      const m = merki(b.dataset.fid, b.dataset.thjsamn);
      const t = texti(b.dataset.fid, b.dataset.thjsamn, b.dataset.lang);
      if (b.textContent !== t) b.textContent = t;
      const kl = '_sm-tk _sm-' + m.c; if (b.className !== kl) b.className = kl;
    });
  }

  // ───────────────────────────── stílar ─────────────────────────────
  function stilar() {
    if (document.getElementById('_sm-stil')) return;
    const N = ':not(#_sm1):not(#_sm2):not(#_sm3):not(#_sm4)';   // appham blæs annars takkana upp
    const T = 'html body button._sm-tk' + N;
    const M = '#_th-modal ';
    const css = [
      T + '{all:unset;box-sizing:border-box!important;display:inline-flex!important;align-items:center;justify-content:center;width:auto!important;min-width:118px!important;height:26px!important;min-height:26px!important;padding:0 10px!important;margin:3px 0 0!important;border-radius:6px!important;border:1px solid rgba(20,24,34,.22)!important;background:linear-gradient(180deg,#fff 0%,#e9ecf2 55%,#d3d8e1 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14)!important;font:700 11px/1 "IBM Plex Sans",system-ui,sans-serif!important;color:#1b1f27!important;cursor:pointer;white-space:nowrap}',
      T + ':hover{border-color:rgba(20,24,34,.45)!important}',
      T + ':focus-visible{outline:2px solid #b0201b!important;outline-offset:1px}',
      T + '._sm-sent{background:linear-gradient(180deg,#eef4ff,#cfdcf5)!important;border-color:#51689b!important;color:#1c2b52!important}',
      T + '._sm-ostadfest{background:linear-gradient(180deg,#fdf0ee,#f3d3cd)!important;border-color:#a8503f!important;color:#5e1a0f!important}',
      M + '._sm-stadf{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin:0 0 14px;padding:12px 14px;border:2px solid #b98a17;border-radius:12px;background:#fff8e6}',
      M + '._sm-stadf._sm-ja{border-color:#2f7d4a;background:#eefbf1}',
      M + '._sm-stadf ._sm-l{width:190px}',
      M + '._sm-stadf ._sm-stada{flex:1 1 100%;margin:0;font-size:12px;color:#3a4250}',
      T + '._sm-ok{background:linear-gradient(180deg,#eefbf1,#cdeed6)!important;border-color:#4b9a62!important;color:#0f4d25!important}',
      T + '._sm-drog{background:linear-gradient(180deg,#fff8e6,#f6e2ab)!important;border-color:#b98a17!important;color:#5c4204!important}',
      'html[data-viewmode="mobile"] body button._sm-tk' + N + ',body.appmode button._sm-tk' + N + '{height:40px!important;min-height:40px!important;min-width:150px!important;font-size:13px!important}',
      M + '._sm-k{border:1px solid #b9bfca;border-radius:12px;overflow:hidden;margin:0 0 14px;box-shadow:0 6px 16px -8px rgba(10,14,22,.35)}',
      M + '._sm-k>h3{margin:0;padding:11px 16px;font:600 14px/1.2 "IBM Plex Sans",system-ui,sans-serif;color:#f2f4f8;background:linear-gradient(180deg,#3a3d45 0%,#1b1d22 100%);border-bottom:1px solid #000}',
      M + '._sm-in{padding:13px 16px 15px;background:#fff}',
      M + '._sm-g{display:grid;gap:10px;grid-template-columns:repeat(3,minmax(0,1fr))}',
      M + '._sm-g+._sm-g{margin-top:10px}',
      M + '._sm-2{grid-column:span 2}' + M + '._sm-allt{grid-column:1 / -1}',
      M + '._sm-l{display:flex;flex-direction:column;align-items:stretch;min-width:0;font-size:11px;font-weight:700;color:#525b6b}',
      M + '._sm-l input,' + M + '._sm-l select,' + M + '._sm-l textarea{display:block;width:100%;box-sizing:border-box;margin:3px 0 0;padding:9px 11px;min-height:40px;border:1px solid rgba(20,24,34,.16);border-radius:8px;background:#fbfcfd;box-shadow:inset 0 1px 3px rgba(0,0,0,.08);font:400 13px "IBM Plex Sans",system-ui,sans-serif;color:#141822}',
      M + '._sm-l textarea{resize:vertical;line-height:1.5}',
      M + '._sm-l>div>select{min-width:0}',
      M + '._sm-hok{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}',
      M + '._sm-hak{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 13px;border:1px solid rgba(20,24,34,.18);border-radius:8px;background:#fff;font-size:13px;font-weight:600;color:#141822;cursor:pointer}',
      M + '._sm-hak input{width:17px;height:17px;margin:0;flex:none}',
      M + '._sm-hak:has(input:checked){background:#1b1d22;border-color:#000;color:#fff}',
      M + '._sm-hint{margin:8px 0 0;font-size:12px;line-height:1.45;color:#525b6b}',
      '#_th-modal._sm-ov>div>div:first-child{top:-24px!important}#_th-modal._sm-mjo ._sm-g{grid-template-columns:minmax(0,1fr)}#_th-modal._sm-mjo ._sm-2{grid-column:auto}'
    ].join('\n');
    const st = document.createElement('style'); st.id = '_sm-stil'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // ───────────────────────────── verðskrá í viðauka (21.12.2026) ─────────────────────────────
  // Agnar: „kanski óþarflega þétt … taka út sundurliðunina á hverju tæki … hafa það frekar sem viðauka á sér blaðsíðu."
  // Verðskrá sem er skrifuð í Sérákvæði á forminu („Verð — skv. samþykktum kjörum …", fyrirsagnir með „(20% afsláttur):", línur
  // „• Duft 6 kg ABC — 2.710 kr") er lesin hér og prentuð sem VIÐAUKI 1 á síðu 2; samningurinn sjálfur fær aðeins samantekt á kjörum.
  // Ekkert er fundið upp: allt kemur orðrétt úr textanum. Skiljist textinn ekki (lagið er annað) skilar fallið null og
  // Sérákvæði prentast eins og áður. „(Heimild: …)" er innri tilvísun og prentast ekki á skjal til viðskiptavinar.
  function lesaVerdskra(txt) {
    const s = an_heimildar(String(txt || '').replace(/\r/g, ''));
    if (!/^Verð\s*[—–-]/.test(s) || s.indexOf('•') < 0) return null;
    const ut = { inngangur: '', hopar: [], stakar: [], skilmalar: [] };
    let cur = null, linur = 0, m;
    s.split('\n').map(x => x.trim()).filter(Boolean).forEach(l => {
      if (!ut.inngangur && /^Verð\s*[—–-]/.test(l)) { ut.inngangur = l.replace(/\.?:\s*$/, '.'); return; }
      if (/^\(Heimild:/i.test(l)) return;
      if ((m = /^(.+?)\s*\(([^)]*)\):\s*$/.exec(l))) { cur = { heiti: m[1].trim(), kjor: m[2].trim(), linur: [] }; ut.hopar.push(cur); return; }
      if ((m = /^•\s*(.+?)\s+[—–]\s+([\d.]+)\s*kr\.?\s*$/.exec(l)) && cur) { cur.linur.push([m[1].trim(), m[2]]); linur++; return; }
      if ((m = /^(.+?)\s+[—–]\s+([\d.]+)\s*kr\.?\s*$/.exec(l))) {
        const k = /\s*\(([^)]*)\)\s*$/.exec(m[1]);
        ut.stakar.push({ heiti: k ? m[1].slice(0, k.index).trim() : m[1].trim(), kjor: k ? k[1].trim() : '', verd: m[2] }); linur++; cur = null; return;
      }
      if ((m = /^(.+?)\s+[—–]\s+(.+)$/.exec(l)) && !/\.$/.test(m[1])) { ut.stakar.push({ heiti: m[1].trim(), kjor: m[2].trim(), verd: '' }); cur = null; return; }
      ut.skilmalar.push(l); cur = null;
    });
    return (ut.hopar.length && linur >= 5) ? ut : null;
  }

  // Þétta sniðið (án tækjaverða): „Yfirferð: 20% afsláttur" … — prentast sem kjarakassar í stað beins texta.
  // 21.12.2026 (Agnar, Center Hotels-samningar): „mínka stóru bláu kassana til að koma verðunum fyrir af
  // sprinkler, stigaleiðslu og brunakerfum" — kassarnir þurftu að rúma fleiri en 3 flokka og tvær gerðir af
  // kjörum (% af listaverði EÐA tímavinna á föstu taxta sem er UTAN afsláttarhópsins). Fjórar línugerðir núna:
  //   „Fastir liðir (…): Akstur 3.500 kr, …"              → grár borði með nokkrum liðum
  //   „Heiti: NN% afsláttur …"                             → lítill kjarakassi með %-tölu
  //   „Heiti: tímavinna … dagvinna N kr … yfirvinna N kr … akstur N kr" → kassi með þremur tímagjöldum
  //   „Heiti | kjör | NNNN kr"                             → verðlína (heiti vinstri, kjör grátt miðja, kr. hægri)
  // Allt annað fer áfram í skilmálalínur (prentast sem venjulegur texti). Skilar null finnist ekki minnst 2 kort.
  function lesaKjor(txt) {
    const s = an_heimildar(String(txt || '').replace(/\r/g, ''));
    if (!/^Verð\s*[—–-]/.test(s)) return null;
    const ut = { inngangur: '', kort: [], fastir: null, rodir: [], skilmalar: [] };
    let m;
    s.split('\n').map(x => x.trim()).filter(Boolean).forEach(l => {
      if (!ut.inngangur && /^Verð\s*[—–-]/.test(l)) { ut.inngangur = l.replace(/\.?:\s*$/, '.'); return; }
      if (/^\(Heimild:/i.test(l)) return;
      if ((m = /^Fastir\s+li[ðd]ir\s*\(([^)]*)\):\s*(.+)$/i.exec(l))) {
        const linur = m[2].split(',').map(x => { const p = /^(.+?)\s+([\d.]+)\s*kr\.?$/.exec(x.trim()); return p ? [p[1].trim(), p[2]] : null; }).filter(Boolean);
        if (linur.length) { ut.fastir = { kjor: m[1].trim(), linur: linur }; return; }
      }
      if ((m = /^(.+?)\s*\|\s*(.+?)\s*\|\s*([\d.]+)\s*kr\.?$/.exec(l))) { ut.rodir.push({ heiti: m[1].trim(), kjor: m[2].trim(), verd: m[3] }); return; }
      if ((m = /^(.+?):\s*(\d+)\s*%\s*afsláttur\s*(.*)$/i.exec(l))) { ut.kort.push({ tegund: 'pct', heiti: m[1].trim(), pct: m[2], extra: m[3].trim() }); return; }
      if ((m = /^(.+?):\s*tímavinna[^—–-]*[—–-]\s*dagvinna\s+([\d.]+)\s*kr\.?,?\s*yfirvinna\s+([\d.]+)\s*kr\.?,?\s*akstur\s+([\d.]+)\s*kr/i.exec(l))) {
        ut.kort.push({ tegund: 'timi', heiti: m[1].trim(), dagvinna: m[2], yfirvinna: m[3], akstur: m[4] }); return;
      }
      if ((m = /^(.+?):\s*(.*afsláttur.*)$/i.exec(l))) { ut.kort.push({ tegund: 'pct0', heiti: m[1].trim(), txt: m[2].trim() }); return; }
      ut.skilmalar.push(l);
    });
    return ut.kort.length + ut.rodir.length >= 2 ? ut : null;   // 28.12.2026: félag á föstum verðum á aðeins verðlínur, engin %-kort
  }
  // Innri „(Heimild: …)"-tilvísun á aldrei erindi á samning til viðskiptavinar.
  // 30.12.2026: líka þegar hún stendur aftan við texta í sömu línu.
  const an_heimildar = txt => String(txt || '').split('\n').map(l => [l, l.replace(/\s*\(Heimild:(?:[^()]|\([^()]*\))*\)?/gi, '')]).filter(x => x[0] === x[1] || x[1].trim()).map(x => x[1]).join('\n').trim();

  // ───────────────────────────── prentskjal ─────────────────────────────
  // 30.12.2026 (Agnar: „fyndu kanski öll skjöl, skjalagerð í kerfinu og samræmdu útlitið á þeim öllum"): samningurinn fer í Skjalasnið (604)
  // þegar það er virkt. Kallararnir (prentun formsins, listinn í Tilboð & samningar, afritið í 579) fá HTML-streng eins og áður.
  // Gamli smiðurinn stendur óbreyttur til vara: sniðið ekki hlaðið, neyðarrofinn (app_settings.skjalasnid.gamalt) eða nýja smíðin bregst.
  function html(o) {
    const h = vf(); if (!h) return '';
    const S = window.Skjalasnid;
    if (S && S.virkt && S.virkt()) {
      try { return nyttHtml(o, h, S); }
      catch (e) {
        try { console.warn('[550] nýja útlitið brást, gamla útlitið notað', e); } catch (_) {}
        try { if (window.logProblem) window.logProblem('skjalasnid_smidi_brast', 'þjónustusamningur ' + ((o && (o.id || o.fid)) || '') + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }
    }
    return gamlaHtml(o);
  }

  // Gamla útlitið (til 30.12.2026), óbreytt. Orðalag greinanna í nyttHtml er tekið héðan, orð fyrir orð.
  function gamlaHtml(o) {
    const h = vf(); if (!h) return '';
    const K = KINDS[o.kind] || KINDS.slk, t = h.theme(), b = h.branding() || {};
    const c = o.customer || {}, v = o.verktaki || {};
    const autt = n => '<span style="display:inline-block;min-width:' + (n || 120) + 'px;border-bottom:1px solid #334155">&nbsp;</span>';
    const eda = (s, n) => (s && String(s).trim()) ? esc(String(s).trim()) : autt(n);
    const P = 'margin:0 0 4px;font-size:12px;line-height:1.35;color:#0f172a';
    // 21.12.2026 (Agnar, „litasamsetning … línan efst og svona"): fast vörumerkis-appelsínugult (lógó-logninn), óháð
    // rúllandi þema (t.dark) — notað aðeins sem kveikja á greinanúmerinu, ekki á gegnumgangandi liti skjalsins.
    const VORUMERKI_APPELSINA = '#F07A1E';
    const gr = (n, heiti) => '<div style="margin:5px 0 2px;padding-bottom:2px;border-bottom:1px solid #cbd5e1;break-after:avoid;display:flex;align-items:baseline;gap:9px"><span style="font-size:11px;font-weight:800;letter-spacing:.03em;color:' + VORUMERKI_APPELSINA + '">' + n + '. gr.</span><span style="font-size:14px;font-weight:800;color:' + t.dark + '">' + heiti + '</span></div>';
    const adili = (hlutverk, nafn, kt, linur) => '<div style="flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:8px;padding:6px 12px;background:' + t.tint + '">' +
      '<div style="font-size:9.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#64748b">' + hlutverk + '</div>' +
      '<div style="font-size:13.5px;font-weight:800;margin-top:2px">' + eda(nafn, 150) + '</div>' +
      '<div style="font-size:11.5px;line-height:1.5;color:#334155;margin-top:1px">kt. ' + eda(kt, 90) + linur.filter(Boolean).map(x => '<br>' + esc(x)).join('') + '</div></div>';
    const hakLina = k => { const a = !!(o.hok && o.hok[k[0]]); return '<div style="display:flex;align-items:center;gap:8px;font-size:12px;padding:1px 0;color:' + (a ? t.primary : '#64748b') + '"><span style="flex:none;display:inline-block;width:13px;height:13px;border:1.5px solid ' + (a ? t.primary : '#94a3b8') + ';border-radius:3px;font-size:12px;line-height:12px;text-align:center;font-weight:800;color:' + t.primary + '">' + (a ? '✓' : '&nbsp;') + '</span>' + k[1] + '</div>'; };
    const vr = (merki, gildi) => '<tr><td style="padding:6px 10px;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;width:46%">' + merki + '</td><td style="padding:6px 10px;font-size:12.5px;font-weight:700;border-bottom:1px solid #e2e8f0">' + gildi + '</td></tr>';
    const verd = o.verd == null ? null : Number(o.verd);
    // 10.12.2026 (Agnar: „velja hver af okkar starfsfólki er að gera samninginn og undirskriftin komi þar eins og í eldri
    // þjónustusamningnum"): undirritun verktaka (okkar) fær vistuðu undirskriftarmyndina sjálfkrafa — sama og á úttektarskýrslum
    // (UttektUndirritun.fyrir → app_settings.undirskriftir[nafn]). Verkkaupi er áfram handskrifaður (sig tómt).
    const sigFor = n => { try { return (window.UttektUndirritun && UttektUndirritun.fyrir && UttektUndirritun.fyrir(n)) || ''; } catch (_) { return ''; } };
    const undir = (felag, nafn, sig) => '<div style="flex:1;min-width:0"><div style="height:34px' + (sig ? ';display:flex;align-items:flex-end;justify-content:center' : '') + '">' + (sig ? '<img src="' + sig + '" alt="" style="max-height:32px;max-width:92%;object-fit:contain">' : '') + '</div><div style="border-top:1px solid ' + t.dark + ';padding-top:4px;font-size:11px;color:#475569">F.h. ' + eda(felag, 130) +
      (nafn ? '<div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-top:2px">' + esc(nafn) + '</div>' : '') + '</div></div>';
    // Verðskrá í Sérákvæði → samantekt á kjörum í samningnum + Viðauki 1 á sér síðu (sjá lesaVerdskra).
    const vs = lesaVerdskra(o.serakvaedi);
    const kj = vs ? null : lesaKjor(o.serakvaedi);
    const pct = k => { const m2 = /(\d+)\s*%/.exec(k || ''); return m2 ? m2[1] : ''; };
    const kjorChip = txt => '<span style="display:inline-block;padding:3px 11px;border:1px solid ' + t.dark + ';border-radius:12px;font-size:11.5px;font-weight:700;color:' + t.dark + '">' + esc(txt) + '</span>';
    const kjorSamantekt = !vs ? '' : '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 4px">' +
      vs.hopar.concat(vs.stakar).map(x => pct(x.kjor) ? kjorChip(x.heiti + ' −' + pct(x.kjor) + '%') : (/^fast/i.test(x.heiti) ? kjorChip(x.heiti + ' · ' + x.kjor) : '')).join('') + '</div>';
    const hausT = (heiti, kjor) => '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;background:' + t.dark + ';color:#fff;padding:8px 12px;font-size:13px;font-weight:800"><span>' + esc(heiti) + '</span><span style="font-weight:600;font-size:11.5px">' + esc(kjor) + '</span></div>';
    const radT = (a, b) => '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 12px;font-size:12px;border-top:1px solid #e2e8f0"><span>' + esc(a) + '</span><b style="white-space:nowrap">' + (b ? esc(b) + ' kr.' : '') + '</b></div>';
    const kassi = inn => '<div style="border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;break-inside:avoid">' + inn + '</div>';
    // ── kjarakassar (kj-sniðið, 21.12.2026) ───────────────────────────────────
    // Fastir liðir: grár borði, liðir hlið við hlið (ekki kassi — þeir bera engan afslátt, eiga ekki heima í sama
    // sjónræna flokki og %-kortin). Kort: lítill ferningur per %-flokk, eða breiðari kassi fyrir tímavinnu-taxta
    // (stigleiðslur/sprinkler, sem eru UTAN afsláttarhópsins — aldrei prósenta, aldrei í sama kassa og %-kortin).
    const fastirBorði = f => !f ? '' : '<div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin:3px 0 5px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;padding:3px 12px;background:#f8fafc;font-size:11px;font-weight:700">' +
      '<span>Fastir liðir</span><span style="font-weight:600;color:#64748b">' + esc(f.kjor) + '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap">' + f.linur.map((l, i) => '<div style="flex:1 1 30%;display:flex;justify-content:space-between;gap:8px;padding:3px 12px;font-size:11px;' + (i ? 'border-left:1px solid #e2e8f0' : '') + '"><span>' + esc(l[0]) + '</span><b style="white-space:nowrap">' + esc(l[1]) + ' kr.</b></div>').join('') + '</div></div>';
    const kjorKassi = k => k.tegund === 'timi'
      ? '<div style="flex:1 1 170px;min-width:160px;background:' + t.dark + ';color:#fff;border-radius:7px;padding:5px 10px">' +
        '<div style="font-size:9px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;opacity:.75">' + esc(k.heiti) + '</div>' +
        '<div style="font-size:10px;margin-top:1px;line-height:1.35">Dagvinna ' + esc(k.dagvinna) + ' kr · Yfirvinna ' + esc(k.yfirvinna) + ' kr · Akstur ' + esc(k.akstur) + ' kr</div>' +
        '<div style="font-size:8.5px;opacity:.65">tímavinna, ekki í afsláttarhópi</div></div>'
      : '<div style="flex:1 1 84px;min-width:84px;background:' + t.dark + ';color:#fff;border-radius:7px;padding:5px 8px;text-align:center">' +
        '<div style="font-size:8.5px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;opacity:.8">' + esc(k.heiti) + '</div>' +
        (k.tegund === 'pct0'   // kjör án prósentutölu fremst („enginn afsláttur“): textinn sjálfur, aldrei tómt „%“
          ? '<div style="font-size:11px;font-weight:800;line-height:1.3;margin-top:2px">' + esc(k.txt) + '</div></div>'
          : '<div style="font-size:17px;font-weight:800;line-height:1.2">' + esc(k.pct) + '%</div>' +
            '<div style="font-size:8.5px;opacity:.75">afsláttur' + (k.extra ? ' ' + esc(k.extra) : '') + '</div></div>');
    const kjorKassar = kort => !kort.length ? '' : '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:1px 0 4px">' + kort.map(kjorKassi).join('') + '</div>';
    const kjorRodir = rodir => !rodir.length ? '' : '<div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;margin-bottom:6px">' +
      rodir.map((r, i) => '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:3px 12px;font-size:11px;' + (i ? 'border-top:1px solid #e2e8f0' : '') + (i % 2 ? ';background:#f8fafc' : '') + '"><b>' + esc(r.heiti) + '</b><span style="color:#64748b;flex:1;text-align:right">' + esc(r.kjor) + '</span><b style="white-space:nowrap;min-width:78px;text-align:right">' + esc(r.verd) + ' kr.</b></div>').join('') + '</div>';
    const fastir = vs ? vs.hopar.filter(g => /^fast/i.test(g.heiti)) : [];
    const verdTofl = vs ? vs.hopar.filter(g => !/^fast/i.test(g.heiti)) : [];
    const vidauki = !vs ? '' : '<div style="break-before:page;page-break-before:always;padding-top:2px;margin-top:30px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:3px solid ' + t.dark + ';padding-bottom:8px;margin-bottom:12px"><div style="font-size:20px;font-weight:800;color:' + t.dark + '">Viðauki 1 · Verðskrá</div><div style="font-size:11.5px;color:#475569;text-align:right">' + esc(c.nafn || '') + '</div></div>' +
      '<p style="' + P + '">' + esc(vs.inngangur) + '</p>' +
      fastir.map(g => '<div style="margin-bottom:12px">' + kassi(hausT(g.heiti, g.kjor) + '<div style="display:flex;flex-wrap:wrap">' + g.linur.map(l => '<div style="flex:1 1 30%;display:flex;justify-content:space-between;gap:8px;padding:7px 12px;font-size:12px;border-top:1px solid #e2e8f0"><span>' + esc(l[0]) + '</span><b style="white-space:nowrap">' + esc(l[1]) + ' kr.</b></div>').join('') + '</div>') + '</div>').join('') +
      (verdTofl.length ? '<div style="display:grid;grid-template-columns:' + (verdTofl.length > 1 ? '1fr 1fr' : '1fr') + ';gap:14px;margin-bottom:12px;align-items:start">' + verdTofl.map(g => kassi(hausT(g.heiti, g.kjor) + g.linur.map(l => radT(l[0], l[1])).join(''))).join('') + '</div>' : '') +
      (vs.stakar.length ? '<div style="margin-bottom:12px">' + kassi(vs.stakar.map((x, i) => '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:7px 12px;font-size:12px;' + (i ? 'border-top:1px solid #e2e8f0' : '') + '"><span><b>' + esc(x.heiti) + '</b></span><span style="color:#475569;flex:1;text-align:right">' + esc(x.kjor) + '</span>' + (x.verd ? '<b style="white-space:nowrap;min-width:78px;text-align:right">' + esc(x.verd) + ' kr.</b>' : '') + '</div>').join('')) + '</div>' : '') +
      (vs.skilmalar.length ? '<p style="' + P + ';font-weight:700;margin-top:10px">' + vs.skilmalar.map(esc).join('<br>') + '</p>' : '') +
      '<div style="margin-top:14px;font-size:10.5px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:6px">Viðauki 1 með ' + esc(K.heiti.charAt(0).toLowerCase() + K.heiti.slice(1)) + ' milli ' + esc(v.nafn || K.verktaki) + ' og ' + esc(c.nafn || '') + ' · ' + esc(dags(o.date)) + '</div></div>';
    const inner =
      '<div style="text-align:center;margin:0 0 6px"><div style="font-size:16px;font-weight:800;color:' + t.dark + '">' + esc(K.heiti) + '</div></div>' +
      '<div style="display:flex;gap:12px;margin-bottom:4px">' +
        adili('Verktaki', v.nafn, v.kennitala, [v.heimilisfang]) +
        adili('Verkkaupi', c.nafn, c.kennitala, [c.heimilisfang, c.netfang, c.tengilidur ? 'Tengiliður: ' + c.tengilidur : '', c.fnr ? 'Fnr. ' + c.fnr : '']) +
      '</div>' +
      gr(1, 'Umfang') +
      '<p style="' + P + '">' + esc(v.nafn || K.verktaki) + ' og ' + eda(c.nafn, 160) + ' gera með sér þjónustusamning þess efnis að verktaki ' + esc(o.umfang || K.umfang) + (o.stadur ? ' Þjónustustaður: <b>' + esc(o.stadur) + '</b>.' : '') + '</p>' +
      '<div style="margin:2px 0 1px;font-size:12px;font-weight:700">Umsjón með:</div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;column-gap:18px">' + HOK.map(hakLina).join('') + '</div>' +
      (o.annad ? '<p style="' + P + ';margin-top:6px">Annað: ' + esc(o.annad) + '</p>' : '') +
      // 08.12.2026 (Agnar): 2. gr. má sleppa (hak í forminu) — greinarnar á eftir færast þá upp um eitt númer.
      (o.an_2gr ? '' : gr(2, 'Skoðun og verð') +
      '<table style="width:100%;border-collapse:collapse;border-top:1px solid #e2e8f0">' +
        vr('Tíðni þjónustu', eda(o.tidni, 120)) +
        vr('Skoðunarmánuður', o.manudur ? esc(MAN[o.manudur - 1]) : autt(100)) +
        vr('Árlegt verð án vsk', verd == null ? 'kr. ' + autt(90) : h.fmtKr(verd)) +
        (verd == null ? '' : vr('Árlegt verð með 24% vsk', h.fmtKr(Math.round(verd * (1 + h.VSK))))) +
      '</table>') +
      gr(o.an_2gr ? 2 : 3, 'Gildistími samnings og uppsögn') +
      '<p style="' + P + '">Gildistími samnings: frá ' + (manAr(o.gildir_fra) ? '<b>' + manAr(o.gildir_fra) + '</b>' : autt(80)) + (manAr(o.gildir_til) ? ' til og með <b>' + manAr(o.gildir_til) + '</b>' : '') + '. Samningi þessum skal segja upp með minnst ' + eda(o.uppsogn, 70) + ' fyrirvara á netfangið ' + NETFANG + (b.phone ? ' eða í síma ' + esc(b.phone) : '') + '.</p>' +
      (o.serakvaedi ? (vs
        ? gr(o.an_2gr ? 3 : 4, 'Verð og kjör') + '<p style="' + P + '">' + esc(vs.inngangur) + '</p>' + kjorSamantekt +
          '<p style="' + P + ';margin-top:8px">Verð einstakra tækja og þjónustuliða er í <b>Viðauka 1</b> á síðu 2 og er hluti af samningnum.' + (vs.skilmalar.length ? ' ' + esc(vs.skilmalar.join(' ')) : '') + '</p>'
        : kj
        ? gr(o.an_2gr ? 3 : 4, 'Sérákvæði og verðskrá') + '<p style="' + P + '">' + esc(kj.inngangur) + '</p>' +
          fastirBorði(kj.fastir) + kjorKassar(kj.kort) + kjorRodir(kj.rodir) +
          (kj.skilmalar.length ? '<p style="' + P + '">' + kj.skilmalar.map(esc).join('<br>') + '</p>' : '')
        : gr(o.an_2gr ? 3 : 4, 'Sérákvæði') + '<p style="' + P + ';white-space:pre-wrap">' + esc(an_heimildar(o.serakvaedi)) + '</p>') : '') +
      '<div style="break-inside:avoid"><div style="margin-top:6px;font-size:12px">' + esc([o.stadur_undir, dags(o.date)].filter(Boolean).join(', ')) + '</div>' +
        '<div style="display:flex;gap:44px">' + undir(v.nafn, v.undirritar, sigFor(v.undirritar)) + undir(c.nafn, c.undirritar) + '</div>' +
        '<div style="margin-top:6px;padding:5px 12px;border:1px solid #cbd5e1;border-radius:8px;display:flex;align-items:center;gap:9px;font-size:12px"><span style="display:inline-block;width:14px;height:14px;border:1.5px solid ' + t.dark + ';border-radius:3px;text-align:center;line-height:13px;font-weight:800">' + (o.undirritadur ? '✓' : '&nbsp;') + '</span><span><b>Staðfest undirritun með tölvupósti</b> (' + NETFANG + ')' + (o.undirritadur && o.undirritad_dags ? ' · ' + dags(o.undirritad_dags) : '') + '</span></div>' +
        '<div style="margin-top:5px;text-align:center;font-size:11px;font-style:italic;color:#475569">Við leggjum áherslu á persónulega og vandaða þjónustu.</div></div>' +
      vidauki;
    return h.docShell('Þjónustusamningur', dags(o.date), '', inner, h.skjalNafn([K.heiti, c.nafn]), '', true);
  }

  // ───────────────────────────── prentskjal í Skjalasniði (604) ─────────────────────────────
  // snida() í 604 færir HEIL kort milli síðna og skiptir töflu sem stendur beint í korti á línumörkum, en skiptir ekki texta inni í korti.
  // Frjáls texti í Sérákvæði sem er lengri en um þriðjungur síðu fer því í fleiri kort hér (við línuskil, annars setningaskil); orðin og
  // röð þeirra breytast ekki. Verðlínur eru töflur beint í kortum svo löng verðskrá skiptist sjálf á milli síðna.
  const LINA = 90, KORTLINUR = 18;   // um 90 stafir komast í línu korts; mest um 18 línur í korti
  // Jafnar einingum ({ k: áætlaðar línur }) í hópa sem eru mest `max` línur hver og sem jafnastir (enginn einnar línu afgangur).
  function jafna(ein, max) {
    const alls = ein.reduce((a, e) => a + e.k, 0), n = Math.max(1, Math.ceil(alls / max)), mark = alls / n;
    const ut = []; let hopur = [], k = 0;
    ein.forEach(e => {
      if (hopur.length && (k + e.k > max || (k >= mark && ut.length < n - 1))) { ut.push(hopur); hopur = []; k = 0; }
      hopur.push(e); k += e.k;
    });
    if (hopur.length) ut.push(hopur);
    return ut;
  }
  function bitar(txt, hamark) {
    const max = hamark || KORTLINUR, s = String(txt == null ? '' : txt), ein = [];   // eining: { t, nl: ný lína á undan (annars bil), k }
    s.split('\n').forEach((lina, i) => {
      if (lina.length <= max * LINA) { ein.push({ t: lina, nl: i > 0, k: Math.max(1, Math.ceil(lina.length / LINA)) }); return; }
      let b = '', fyrst = true;
      const ut = () => { if (b) { ein.push({ t: b, nl: i > 0 && fyrst, k: b.length / LINA }); fyrst = false; b = ''; } };
      lina.split(/\s+/).filter(Boolean).forEach(w => { if (b && b.length + 1 + w.length > max * LINA) ut(); b = b ? b + ' ' + w : w; if (/[.!?]$/.test(w)) ut(); });
      ut();
    });
    if (ein.reduce((a, e) => a + e.k, 0) <= max) return [s];
    return jafna(ein, max).map(h => h.map((e, i) => (i ? (e.nl ? '\n' : ' ') : '') + e.t).join('').replace(/^(?:[ \t]*\n)+/, '').replace(/(?:\n[ \t]*)+$/, '')).filter(x => x.trim());
  }

  // Aukastílar skjalsins (forskeyti ts-). `un-ts`: snida (604) þekkir undirskrift á því að klasinn BYRJAR á „un" og lætur hana aldrei standa eina á síðu.
  const CSS_NYTT = '.ts-tv b{color:#0b1c3d;font-weight:600}.ts-tv p{white-space:normal}.ts-tv p:last-child{margin-bottom:0}.ts-tv p.ts-pw{white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.ts-um{font-weight:600;color:#0b1c3d;margin:2px 0 4px}.ts-tv p.ts-an{margin:7px 0 0}' +
    '.ts-hok{display:grid;grid-template-columns:repeat(3,1fr);gap:calc(3px + 3px*var(--k)) 18px}.ts-hok>div{display:flex;align-items:center;gap:8px;color:#4a5b7a}.ts-hok>div.a{color:#0b1c3d;font-weight:600}' +
    '.ts-hok i{flex:none;width:15px;height:15px;background:#fff;border:1.5px solid #9aa9c2;border-radius:4px}' +
    '.ts-ch{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 7px}.ts-ch span{border:1px solid #0b2851;border-radius:12px;padding:2px 11px;font-weight:600;font-size:11.5px;color:#0b1c3d;background:#f6faff}' +
    '.ts-fb{border:1px solid #d6e0ef;border-radius:7px;overflow:hidden;margin:0 0 7px}.ts-fb>div:first-child{display:flex;justify-content:space-between;align-items:baseline;padding:4px 12px;background:#f6faff;border-bottom:1px solid #e3ebf6;font-weight:600;color:#0b1c3d}' +
    '.ts-fb>div:first-child span{font-weight:500;color:#4a5b7a}.ts-fl{display:flex;flex-wrap:wrap}.ts-fl>div{flex:1 1 30%;display:flex;justify-content:space-between;gap:8px;padding:5px 12px;color:#26385b}.ts-fl>div+div{border-left:1px solid #e3ebf6}.ts-fl b{white-space:nowrap}' +
    '.ts-kk{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 7px}.ts-kk>div{flex:1 1 84px;min-width:0;text-align:center;background:linear-gradient(180deg,#12396c,#092248);border-bottom:3px solid #ff6702;border-radius:7px;padding:6px 8px 5px}.ts-kk>div.t{flex:2 1 250px}' +
    '.ts-kk small{display:block;font-size:9.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#dbe6f6}.ts-kk b{display:block;font-size:19px;font-weight:700;line-height:1.25;color:#fff}' +
    '.ts-kk b.s{font-size:12px;font-weight:600;line-height:1.35;padding:4px 0 3px}.ts-kk em{display:block;font-style:normal;font-size:10px;color:#dbe6f6}' +
    '.ts-tf{border-top:1px solid #e3ebf6}.tf td.k{text-align:right;color:#4a5b7a}.ts-ef{border-top:1px solid #e3ebf6}' +
    '.ts-li{display:flex;flex-wrap:wrap}.ts-li>div{flex:1 1 30%;display:flex;justify-content:space-between;gap:8px;padding:calc(5px + 3px*var(--k)) 16px;color:#26385b}.ts-li>div+div{border-left:1px solid #e3ebf6}.ts-li b{color:#0b1c3d;font-weight:600;white-space:nowrap}' +
    '.ts-sk{font-weight:600;color:#0b1c3d}.ts-st{color:#26385b;font-weight:500;padding:0 2px 6px}' +
    '.buid main>.un-ts{margin-top:auto}.buid main>.un-ts+.at{margin-top:0}' +
    // Símaforskoðun: snida (604) raðar á síðuna og setur svo body.zoom á skjá undir 780 px. Þá námundast 1 px rammar upp í heilan skjápunkt og
    // efnið hækkar eftir á. Mælt 30.12.2026 (358 px, 37 verðlínur á síðu): 25 px umfram, neðsta verðlínan hvarf undir fótinn. Á mjóum skjá eru
    // línurnar því teiknaðar með skugga (sama hæð, sama lína) og neðanmálslínan fær 10 px borð (með 4 px stóð neðri brún hennar 1,6 skjápunkta
    // undir fætinum á þéttustu síðunni). Prentun og PDF nota óbreyttar reglur sniðsins.
    '@media screen and (max-width:779px){.tf td{border-bottom:0;padding-bottom:calc(4.6px + 3.4px*var(--k));box-shadow:inset 0 -1px 0 #e3ebf6}' +
    '.tf tbody tr:last-child td{padding-bottom:calc(3.6px + 3.4px*var(--k));box-shadow:none}main>.at{padding-bottom:10px}}';
  const STUTT = 20;   // verðtafla með fleiri línum fær alla breiddina (þá getur snida skipt henni); styttri standa tvær hlið við hlið

  function nyttHtml(o, h, S) {
    const K = KINDS[o.kind] || KINDS.slk, b = h.branding() || {};
    const c = o.customer || {}, v = o.verktaki || {};
    const autt = n => '<span class="autt" style="min-width:' + (n || 120) + 'px"></span>';
    const eda = (s, n) => (s && String(s).trim()) ? esc(String(s).trim()) : autt(n);
    const HAK = S.hak().h, p = s => '<p>' + s + '</p>';
    const haus = (n, heiti, frh) => '<div class="kh"><i>' + n + '. gr.</i> <h2>' + heiti + (frh ? ', framhald' : '') + '</h2></div>';
    const grein = (n, heiti, inn, frh) => '<div class="kort">' + haus(n, heiti, frh) + '<div class="tv ts-tv">' + inn + '</div></div>';
    const adili = (hlutverk, nafn, kt, linur) => '<div><div class="eb">' + hlutverk + '</div><b>' + eda(nafn, 150) + '</b><span>kt. ' + eda(kt, 90) + linur.filter(Boolean).map(x => '<br>' + esc(x)).join('') + '</span></div>';
    const verd = o.verd == null ? null : Number(o.verd);
    // Undirskrift starfsmannsins: sama uppfletting og í gamla skjalinu. Aðeins data:-mynd fer á blaðið; PDF-teiknarinn sækir ekkert af netinu.
    const sigFor = n => { try { return (window.UttektUndirritun && UttektUndirritun.fyrir && UttektUndirritun.fyrir(n)) || ''; } catch (_) { return ''; } };
    const verdskra = lesaVerdskra(o.serakvaedi), kjor = verdskra ? null : lesaKjor(o.serakvaedi);
    const pct = k => { const m2 = /(\d+)\s*%/.exec(k || ''); return m2 ? m2[1] : ''; };
    const nSer = o.an_2gr ? 3 : 4;

    const g1 = grein(1, 'Umfang',
      p(esc(v.nafn || K.verktaki) + ' og ' + eda(c.nafn, 160) + ' gera með sér þjónustusamning þess efnis að verktaki ' + esc(o.umfang || K.umfang) + (o.stadur ? ' Þjónustustaður: <b>' + esc(o.stadur) + '</b>.' : '')) +
      '<div class="ts-um">Umsjón með:</div><div class="ts-hok">' + HOK.map(k => { const a = !!(o.hok && o.hok[k[0]]); return '<div' + (a ? ' class="a"' : '') + '>' + (a ? HAK : '<i></i>') + k[1] + '</div>'; }).join('') + '</div>' +
      (o.annad ? '<p class="ts-an">Annað: ' + esc(o.annad) + '</p>' : ''));

    // 2. gr. má sleppa (hak í forminu): greinarnar á eftir færast þá upp um eitt númer.
    const rod = (heiti, gildi) => '<div><span>' + heiti + '</span><b>' + gildi + '</b></div>';
    const g2 = o.an_2gr ? '' : '<div class="kort">' + haus(2, 'Skoðun og verð') + '<div class="gr">' +
      rod('Tíðni þjónustu', eda(o.tidni, 120)) +
      rod('Skoðunarmánuður', o.manudur ? esc(MAN[o.manudur - 1]) : autt(100)) +
      rod('Árlegt verð án vsk', verd == null ? 'kr. ' + autt(90) : h.fmtKr(verd)) +
      (verd == null ? '' : rod('Árlegt verð með 24% vsk', h.fmtKr(Math.round(verd * (1 + h.VSK))))) + '</div></div>';

    const g3 = grein(o.an_2gr ? 2 : 3, 'Gildistími samnings og uppsögn',
      p('Gildistími samnings: frá ' + (manAr(o.gildir_fra) ? '<b>' + manAr(o.gildir_fra) + '</b>' : autt(80)) + (manAr(o.gildir_til) ? ' til og með <b>' + manAr(o.gildir_til) + '</b>' : '') + '. Samningi þessum skal segja upp með minnst ' + eda(o.uppsogn, 70) + ' fyrirvara á netfangið ' + NETFANG + (b.phone ? ' eða í síma ' + esc(b.phone) : '') + '.'));

    // Sérákvæði í þremur sniðum, eins og í gamla skjalinu: verðskrá (samantekt hér, Viðauki 1 á sér síðu), kjarakassar, eða frjáls texti.
    let g4 = '';
    if (o.serakvaedi && verdskra) {
      const flaga = txt => '<span>' + esc(txt) + '</span>';
      g4 = grein(nSer, 'Verð og kjör', p(esc(verdskra.inngangur)) +
        '<div class="ts-ch">' + verdskra.hopar.concat(verdskra.stakar).map(x => pct(x.kjor) ? flaga(x.heiti + ' −' + pct(x.kjor) + '%') : (/^fast/i.test(x.heiti) ? flaga(x.heiti + ' · ' + x.kjor) : '')).join('') + '</div>' +
        p('Verð einstakra tækja og þjónustuliða er í <b>Viðauka 1</b> á síðu 2 og er hluti af samningnum.' + (verdskra.skilmalar.length ? ' ' + esc(verdskra.skilmalar.join(' ')) : '')));
    } else if (o.serakvaedi && kjor) {
      const fastir = !kjor.fastir ? '' : '<div class="ts-fb"><div>Fastir liðir<span>' + esc(kjor.fastir.kjor) + '</span></div><div class="ts-fl">' +
        kjor.fastir.linur.map(l => '<div>' + esc(l[0]) + '<b>' + esc(l[1]) + ' kr.</b></div>').join('') + '</div></div>';
      // %-kassi á flokk; tímavinna á föstum taxta (utan afsláttarhóps) fær breiðari kassa; kjör án prósentu standa sem texti, aldrei tómt „%"
      const kassi = k => k.tegund === 'timi'
        ? '<div class="t"><small>' + esc(k.heiti) + '</small><b class="s">Dagvinna ' + esc(k.dagvinna) + ' kr · Yfirvinna ' + esc(k.yfirvinna) + ' kr · Akstur ' + esc(k.akstur) + ' kr</b><em>tímavinna, ekki í afsláttarhópi</em></div>'
        : '<div><small>' + esc(k.heiti) + '</small>' + (k.tegund === 'pct0' ? '<b class="s">' + esc(k.txt) + '</b>' : '<b>' + esc(k.pct) + '%</b><em>afsláttur' + (k.extra ? ' ' + esc(k.extra) : '') + '</em>') + '</div>';
      const kassar = !kjor.kort.length ? '' : '<div class="ts-kk">' + kjor.kort.map(kassi).join('') + '</div>';
      // verðlínurnar eru tafla BEINT í kortinu: snida skiptir henni á línumörkum ef hún nær ekki á síðuna
      const rodir = !kjor.rodir.length ? '' : '<table class="tf ts-tf"><tbody>' + kjor.rodir.map(r => '<tr><td><b>' + esc(r.heiti) + '</b></td><td class="k">' + esc(r.kjor) + '</td><td class="r"><b>' + esc(r.verd) + ' kr.</b></td></tr>').join('') + '</tbody></table>';
      const skil = kjor.skilmalar.length ? p(kjor.skilmalar.map(esc).join('<br>')) : '';
      g4 = '<div class="kort">' + haus(nSer, 'Sérákvæði og verðskrá') + '<div class="tv ts-tv">' + p(esc(kjor.inngangur)) + fastir + kassar + (rodir ? '' : skil) + '</div>' +
        rodir + (rodir && skil ? '<div class="tv ts-tv ts-ef">' + skil + '</div>' : '') + '</div>';
    } else if (o.serakvaedi) {
      g4 = bitar(an_heimildar(o.serakvaedi)).map((x, i) => grein(nSer, 'Sérákvæði', '<p class="ts-pw">' + esc(x) + '</p>', i > 0)).join('');
    }

    const sig = String(sigFor(v.undirritar) || ''), mynd = /^data:image\//.test(sig) ? sig : '';
    const undir = (felag, nafn, m) => '<div' + (m ? ' class="us"' : '') + '>' + (m ? '<img src="' + esc(m) + '" alt="Undirskrift">' : '') + 'F.h. ' + eda(felag, 130) + (nafn ? ' <b>' + esc(nafn) + '</b>' : '') + '</div>';
    const stadDags = esc([o.stadur_undir, dags(o.date)].filter(Boolean).join(', '));
    const undirritun = '<div class="un-ts">' + (stadDags ? '<div class="ts-st">' + stadDags + '</div>' : '') +
      '<div class="un"><div class="l">' + undir(v.nafn, v.undirritar, mynd) + undir(c.nafn, c.undirritar, '') + '</div>' +
      '<div class="st">' + (o.undirritadur ? HAK : '<i></i>') + '<span><b>Staðfest undirritun með tölvupósti</b> (' + NETFANG + ')' + (o.undirritadur && o.undirritad_dags ? ' · ' + dags(o.undirritad_dags) : '') + '</span></div></div></div>' +
      '<div class="at"><i>Við leggjum áherslu á persónulega og vandaða þjónustu.</i></div>';

    const sidur = [S.sida({ heiti: K.heiti, eb: 'Þjónustusamningur', titill: K.heiti, pilla: dags(o.date), k: 1,
      efni: '<div class="ad">' + adili('Verktaki', v.nafn, v.kennitala, [v.heimilisfang]) +
        adili('Verkkaupi', c.nafn, c.kennitala, [c.heimilisfang, c.netfang, c.tengilidur ? 'Tengiliður: ' + c.tengilidur : '', c.fnr ? 'Fnr. ' + c.fnr : '']) + '</div>' +
        g1 + g2 + g3 + g4 + undirritun })];

    // Viðauki 1 · Verðskrá á sér síðu (aðeins þegar Sérákvæði eru á verðskrárformi).
    if (o.serakvaedi && verdskra) {
      const fastir = verdskra.hopar.filter(g => /^fast/i.test(g.heiti)), toflur = verdskra.hopar.filter(g => !/^fast/i.test(g.heiti));
      const khT = g => '<div class="kh"><h2>' + esc(g.heiti) + '</h2><span class="kx">' + esc(g.kjor) + '</span></div>';
      const tafla = g => '<div class="kort">' + khT(g) + '<table class="tf"><tbody>' + g.linur.map(l => '<tr><td>' + esc(l[0]) + '</td><td class="r"><b>' + (l[1] ? esc(l[1]) + ' kr.' : '') + '</b></td></tr>').join('') + '</tbody></table></div>';
      let tHtml = '';
      for (let i = 0; i < toflur.length; i++) {
        const a = toflur[i], n = toflur[i + 1];
        if (n && a.linur.length <= STUTT && n.linur.length <= STUTT) { tHtml += '<div class="tvo">' + tafla(a) + tafla(n) + '</div>'; i++; }
        else tHtml += tafla(a);
      }
      sidur.push(S.sida({ heiti: 'Viðauki 1 · Verðskrá', eb: 'Þjónustusamningur', titill: 'Viðauki 1 · Verðskrá', haegri: c.nafn ? '<b>' + esc(c.nafn) + '</b>' : '', pilla: dags(o.date), k: 1,
        efni: '<div class="kort"><p class="inn">' + esc(verdskra.inngangur) + '</p></div>' +
          fastir.map(g => '<div class="kort">' + khT(g) + '<div class="ts-li">' + g.linur.map(l => '<div>' + esc(l[0]) + '<b>' + esc(l[1]) + ' kr.</b></div>').join('') + '</div></div>').join('') +
          tHtml +
          (verdskra.stakar.length ? '<div class="kort"><table class="tf"><tbody>' + verdskra.stakar.map(x => '<tr><td><b>' + esc(x.heiti) + '</b></td><td class="k">' + esc(x.kjor) + '</td><td class="r">' + (x.verd ? '<b>' + esc(x.verd) + ' kr.</b>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : '') +
          (verdskra.skilmalar.length ? '<div class="kort"><p class="inn ts-sk">' + verdskra.skilmalar.map(esc).join('<br>') + '</p></div>' : '') +
          '<div class="at">Viðauki 1 með ' + esc(K.heiti.charAt(0).toLowerCase() + K.heiti.slice(1)) + ' milli ' + esc(v.nafn || K.verktaki) + ' og ' + esc(c.nafn || '') + ' · ' + esc(dags(o.date)) + '</div>' }));
    }
    return S.skjal({ titill: h.skjalNafn([K.heiti, c.nafn]), css: CSS_NYTT, sidur: sidur });
  }

  // ───────────────────────────── gögn ─────────────────────────────
  async function nyttForm(fid, k) {
    const K = KINDS[k], h = vf(), b = (h && h.branding()) || {};
    const sb = SB();
    let f = {}, st = {};
    if (sb && fid) {
      const [a, s] = await Promise.all([
        sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,postnumer,netfang,tengilidur').eq('id', fid).maybeSingle(),
        sb.from('v_thjonusta_stada').select('manudur,verd_ar').eq('fyrirtaeki_id', fid).eq('kerfi', K.kerfi).limit(1)
      ]);
      if (a.error) throw a.error;
      f = a.data || {}; st = (s.data && s.data[0]) || {};
    }
    const hok = {}; K.hok.forEach(x => { hok[x] = true; });
    let stadf = null;
    if (sb && fid) {
      const r = await sb.from('thjonustusamningar').select('thjonusta,status,signed_at,email_confirm,umsjon_annad,umsjon_slokkvitaeki,umsjon_reykskynjarar').eq('company_id', fid);
      stadf = (r.data || []).filter(x => x.thjonusta !== NYTT_SNID && x.status !== 'template' && x.status !== 'tilbod' && x.status !== 'hættur' && (x.signed_at || x.email_confirm) && tegundirRadar(x).indexOf(k) >= 0)[0] || null;
    }
    return {
      id: 'K' + k + '-' + fid, type: K.teg, kind: k, fid: +fid, rodId: null, date: iDag(),
      customer: { nafn: f.nafn || '', kennitala: f.kennitala || '', heimilisfang: f.heimilisfang || '', netfang: f.netfang || '', tengilidur: f.tengilidur || '', fnr: '', undirritar: '' },
      verktaki: { nafn: K.verktaki, kennitala: b.kennitala || '600508-0400', heimilisfang: [b.address1, b.address2].filter(Boolean).join(', ') || 'Helluhrauni 10, 220 Hafnarfirði', undirritar: '' },
      umfang: K.umfang, stadur: '', hok: hok, annad: '', an_2gr: true, tidni: 'Árlega', manudur: st.manudur || null,   // 2. gr. er óhökuð sjálfgefið (Agnar 08.12.2026)
      verd: Number(st.verd_ar) > 0 ? Number(st.verd_ar) : null,
      gildir_fra: iDag().slice(0, 7), gildir_til: '', uppsogn: 'tveggja mánaða', serakvaedi: '', stadur_undir: 'Hafnarfirði', undirritadur: !!stadf, undirritad_dags: (stadf && stadf.signed_at) || '', sent_at: '', sent_til: ''
    };
  }

  // ── Raunverð úr sérverði félagsins (21.12.2026) ──────────────────────────────
  // Agnar (Center Hotels-samningar): „reyndu að hafa check við gerð þjónustusamninga að tengjast við sérverð
  // fyrirtækisins eða rekstrarfélagsins … það bætist við þegar merkt er í checkboxinn, það sem er t.d. í
  // rekstrarfélagi profile." Handskrifaðar prósentur í Sérákvæði voru rétt þennan dag en úreldast um leið og
  // einhver breytir afsláttarhópnum (578) eða verðlistanum — RekfServerd.saekja()/reiknaUr() er SAMA vélin sem
  // Sala, úttektir og 578-flipinn nota, svo talan er alltaf sú sem reikningurinn myndi bera.
  // 28.12.2026: gildir um öll rekstrarfélög. Félagið er fundið af staðnum sjálfum (fid) og kennitalan er varaleið;
  // geymt aðeins á meðan formið er opið (teikna() hreinsar) svo nýbreyttur afsláttur komi alltaf á næsta samning.
  var _rfCache = null, _rfCacheKt = null;
  async function felagRekstrarfelag(kt, fid) {
    const sb = SB(); if (!sb) return null;
    try {
      if (+fid) {
        const f = await sb.from('fyrirtaeki').select('customer_base_id').eq('id', +fid).maybeSingle();
        const cb = f.data && f.data.customer_base_id;
        if (cb) { const c = await sb.from('customers_base').select('rekstrarfelag').eq('id', cb).maybeSingle(); if (c.data && c.data.rekstrarfelag) return c.data.rekstrarfelag; }
      }
      const d = String(kt || '').replace(/\D+/g, ''); if (d.length !== 10) return null;
      const fm = [d.slice(0, 6) + '-' + d.slice(6), d];
      const r = await sb.from('customers_base').select('rekstrarfelag').in('kennitala', fm).limit(10);
      const hit = (r.data || []).filter(x => x.rekstrarfelag)[0];
      return hit ? hit.rekstrarfelag : null;
    } catch (_) { return null; }
  }
  // skilar reiknaUr()-niðurstöðunni (sjá 578) fyrir félagið, geymt á meðan formið er opið
  async function serverdFelags(kt, fid) {
    const lyk = String(kt || '') + '|' + (fid || '');
    if (_rfCacheKt === lyk && _rfCache) return _rfCache;
    if (!window.RekfServerd || !window.RekfServerd.saekja) return null;
    const felag = await felagRekstrarfelag(kt, fid);
    if (!felag) return null;
    try {
      const d = await window.RekfServerd.saekja(felag, true);
      if (!d || !d.tier || d.tier.virkt === false) return null;
      const r = window.RekfServerd.reiknaUr(d);
      _rfCache = { r: r, felag: felag }; _rfCacheKt = lyk;
      return _rfCache;
    } catch (_) { return null; }
  }
  // Fyrsta línan Í RÉTTUM FLOKKI (lykli), ekki bara nafn sem "lítur svona út" — annars er hætta á að ótengd vara með
  // svipað nafn (t.d. "Brunaslöngustútur", varahlutur) sé notuð í stað raunverulegu þjónustulínunnar. Mælt 21.12.2026
  // á Center Hotels: nafnaleit ein og sér skilaði 20% stútverði í stað réttu 35%/2.825 kr þjónustulínunnar.
  function fyrstaLinaIFlokki(r, key) { const g = (r.hopar || []).find(x => x.key === key); return g && g.linur && g.linur[0]; }
  // tímavinnutaxtar stigleiðslu/sprinklers standa aðeins sem orðrétt athugasemd á hópnum (utan %-flokka) — lesin hér
  function timiUrAthugasemd(txt, heiti) {
    // Talnamynstrið (\d{1,3}(\.\d{3})*) grípur AÐEINS gilda þúsundaskipta tölu (t.d. "15.870") og stoppar þar —
    // laus punktur sem fylgir á eftir (setningarlok) eða komma (næsta atriði) er ekki hluti af tölunni.
    const n = '(\\d{1,3}(?:\\.\\d{3})*)';
    const m = new RegExp('dagvinna\\s+' + n + '[^\\d]+yfirvinna\\s+' + n + '[^\\d]+akstur\\s+' + n, 'i').exec(String(txt || ''));
    return m ? heiti + ': tímavinna — dagvinna ' + m[1] + ' kr, yfirvinna ' + m[2] + ' kr, akstur ' + m[3] + ' kr' : null;
  }
  // Byggir Sérákvæði-textann (sama snið og lesaKjor/lesaVerdskra skilja) úr því sem er hakað + raunveruleg gögn úr
  // sérverði félagsins. Skilar null finnist enginn afsláttarhópur (þá er ekkert skrifað yfir handskrifaðan texta).
  // 28.12.2026: hvert félag semur ýmist um % eða FAST verð á flokk (félag á föstum verðum fékk áður tómt). Greiðslufrestur er
  // aðeins nefndur standi hann í skilmálum hópsins — áður stóð hér fastur dagafjöldi á samningum allra félaga.
  function byggjaSerakvaedi(hok, kt, felag, r) {
    if (!r || !r.hopur) return null;
    const linur = [], tala = p => String(Math.round(p * 100) / 100).replace('.', ',');
    const krona = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const flokkur = (key, heiti, vidbot) => {
      const f = (r.flokkar || []).find(x => x.key === key); if (!f) return;
      if (f.fast != null) linur.push(heiti + ' | fast verð | ' + krona(f.fast) + ' kr');
      else if (f.pct > 0) linur.push(heiti + ': ' + tala(f.pct) + '% afsláttur' + (vidbot || ''));
    };
    // Akstur, vinna, uppsetning og skýrslugerð: án afsláttar á einni línu, með umsömdu verði sem eigin verðlína
    const fastir = (r.hopar || []).filter(g => g.key === 'fast_service' || g.key === 'akstur_vinna' || g.key === 'vinna').reduce((a, g) => a.concat(g.linur), []);
    const heitiLinu = l => String(l.nafn).replace(/[.\s]+$/, '').replace(/,/g, '');
    const anAfsl = fastir.filter(l => !(l.pct > 0));
    if (anAfsl.length) linur.push('Fastir liðir (enginn afsláttur): ' + anAfsl.map(l => heitiLinu(l) + ' ' + krona(l.verd) + ' kr').join(', '));
    fastir.filter(l => l.pct > 0).forEach(l => linur.push(heitiLinu(l) + ' | umsamið verð | ' + krona(l.verd) + ' kr'));
    if (hok.slokkvitaeki) {
      flokkur('ext_service', 'Yfirferð'); flokkur('ext_refill', 'Hleðsla'); flokkur('hardware_purchase', 'Ný tæki', ' af listaverði');
    }
    if (hok.brunavidvorun || hok.reyklugur) flokkur('brunakerfi', hok.brunavidvorun ? 'Brunaviðvörunarkerfi, skoðun' : 'Brunakerfi / reyklúgur, skoðun');
    if (hok.reykskynjarar) flokkur('detector_service', 'Reykskynjari, yfirferð');
    const ber = key => (r.flokkar || []).some(x => x.key === key && (x.fast != null || x.pct > 0));
    const stig = hok.stigleidsla && !ber('stigleidsla'), uda = hok.udakerfi && !ber('sprinkler');
    if (hok.stigleidsla) flokkur('stigleidsla', 'Stigleiðslur');
    if (hok.udakerfi) flokkur('sprinkler', 'Sprinklerkerfi');
    if (stig || uda) { const l = timiUrAthugasemd(r.athugasemd, stig && uda ? 'Stigleiðslur og sprinklerkerfi' : stig ? 'Stigleiðslur' : 'Sprinklerkerfi'); if (l) linur.push(l); }
    if (hok.brunaslongur) {
      const f = (r.flokkar || []).find(x => x.key === 'hose_service'), lina = fyrstaLinaIFlokki(r, 'hose_service');
      if (f && f.fast == null && f.pct > 0 && lina) linur.push('Brunaslöngur, yfirferð | ' + tala(lina.pct) + '% afsláttur | ' + krona(lina.verd) + ' kr');
      else flokkur('hose_service', 'Brunaslöngur, yfirferð');
    }
    if (!linur.length) return null;
    const frestur = window.RekfServerd.skilmalar(r.athugasemd).greidslufrestur;
    return 'Verð — skv. samþykktum kjörum ' + felag + ', af gildandi verðskrá Brunahólfs Slökkvitækis ehf.:\n' + linur.join('\n') +
      '\nVerð án vsk nema annað sé tekið fram.' + (frestur ? ' Greiðslufrestur ' + frestur + ' dagar.' : '') + '\n(Heimild: sérverð rekstrarfélags, sótt sjálfkrafa ' + iDag() + '.)';
  }

  // Skrifar samningaskrána. Skilar { rodId, athugasemd }.
  async function skraSamning(o, varStadfest) {
    const sb = SB(), K = KINDS[o.kind]; if (!sb || !o.fid) return { rodId: o.rodId, athugasemd: 'Samningaskráin var ekki uppfærð (engin tenging).' };
    const r = await sb.from('thjonustusamningar').select('id,thjonusta,status,signed_at,email_confirm,umsjon_annad,umsjon_slokkvitaeki,umsjon_reykskynjarar').eq('company_id', o.fid);
    if (r.error) throw r.error;
    const minar = (r.data || []).filter(x => x.thjonusta !== NYTT_SNID && x.status !== 'template' && x.status !== 'tilbod' && tegundirRadar(x).indexOf(o.kind) >= 0);
    const rod = minar.find(x => x.id === o.rodId) || minar.find(x => x.status === 'drög') || null;
    if (!rod && minar.length) {
      // Eldri óundirrituð röð: hakið merkir HANA staðfesta, ekkert annað breytist.
      const oStadf = minar.find(x => x.status !== 'hættur' && !x.signed_at && !x.email_confirm);
      if (o.undirritadur && oStadf && !minar.some(x => x.signed_at || x.email_confirm)) {
        const u = await sb.from('thjonustusamningar').update({ signed_at: o.undirritad_dags || iDag(), email_confirm: true }).eq('id', oStadf.id).select('id').single();
        if (u.error) throw u.error;
        return { rodId: oStadf.id, athugasemd: '' };
      }
      return { rodId: null, athugasemd: 'Eldri samningur er þegar skráður á félagið í samningaskránni — hann stendur óbreyttur.' };
    }
    const annad = HOK.filter(x => !HOK_DALKUR[x[0]] && o.hok[x[0]]).map(x => x[1]).concat(o.annad).filter(Boolean).join(' · ');
    const data = {
      company_id: o.fid, company_nafn: o.customer.nafn, kennitala: o.customer.kennitala, heimilisfang: o.customer.heimilisfang,
      thjonusta: K.tafla, tidni_man: 12, umsjon_slokkvitaeki: !!o.hok.slokkvitaeki, umsjon_reykskynjarar: !!o.hok.reykskynjarar, umsjon_annad: annad
    };
    if (o.verd != null && !o.an_2gr) data.upphaed_an_vsk = o.verd;   // án 2. gr. er verðið ekki hluti samningsins
    if (o.undirritadur) { data.status = 'virkur'; data.signed_at = o.undirritad_dags || o.date; data.email_confirm = true; data.next_due = arSidar(data.signed_at); }
    else if (!rod) { data.status = 'drög'; data.notes = 'Fyllt út í samningsforminu (550). Óundirritað.'; }
    else if (varStadfest) { data.status = 'drög'; data.signed_at = null; data.email_confirm = false; }   // hakið tekið af aftur
    const sv = rod ? await sb.from('thjonustusamningar').update(data).eq('id', rod.id).select('id,status').single()
      : await sb.from('thjonustusamningar').insert(data).select('id,status').single();
    if (sv.error) throw sv.error;
    return { rodId: sv.data.id, athugasemd: '' };
  }

  async function vistaForm(f) {
    const h = vf();
    try { if (window.AppSettings && AppSettings.load) await AppSettings.load(); } catch (_) {}
    const arr = h.getHub(); const i = arr.findIndex(x => x.id === f.id); if (i >= 0) arr[i] = f; else arr.unshift(f);
    return h.saveHub(arr);
  }

  // PDF samningsins í pósti (SV-07), base64. 30.12.2026: nýja útlitið er teiknað af Skjalasniði (604). Bregðist það eða taki of langan
  // tíma fer samningurinn út í gamla útlitinu um html2pdf (176) eins og áður, og atvikið er skráð. Sending stöðvast aldrei á útlitinu.
  const innanTima = (lofa, ms) => Promise.race([lofa, new Promise((_, n) => setTimeout(() => n(new Error('PDF-teikning tók of langan tíma')), ms))]);
  async function pdfSamnings(f, skra) {
    const h = vf(), S = window.Skjalasnid;
    if (h && S && S.virkt && S.virkt() && S.pdf) {
      try {
        const nytt = await innanTima(S.pdf(nyttHtml(f, h, S)), 25000);
        if (nytt) return nytt;
        throw new Error('PDF-ið kom tómt.');
      } catch (e) {
        try { console.warn('[550] nýja PDF-útlitið brást, gamla útlitið notað', e); } catch (_) {}
        try { if (window.logProblem) window.logProblem('skjalasnid_pdf_brast', 'þjónustusamningur ' + (f.id || f.fid || '') + ': ' + String((e && e.message) || e).slice(0, 160)); } catch (_) {}
      }
    }
    return CompanyReportEmail.htmlToPdfBase64(gamlaHtml(f).replace(/<div class="no-print"[\s\S]*?<\/div>/, ''), skra);
  }

  // Póstglugginn (254) — notandinn sér viðtakanda og texta og ýtir sjálfur á Senda.
  // `snid` (602): { heiti, skra, til, pdf(), eftir(b64) } — annars formið hér.
  async function senda(f, snid) {
    const h = vf(), K = snid || KINDS[f.kind], c = f.customer || {};
    let til = c.netfang || '';
    if (K.til) til = K.til;   // skrifað á formið: viðtakandinn er valinn
    else try { if (window.Vidtakandi && f.fid) { const v = await Vidtakandi.fyrir({ coId: f.fid, netfang: til }); if (v) til = v.to || ''; } } catch (_) {}
    const skra = K.skra || h.skjalNafn([K.heiti, c.nafn]) + '.pdf';
    let sentTil = '', sidast = '';
    const lofa = ReceiptSender.compose({
      kodi: 'SV-07', title: 'Senda samning — ' + (c.nafn || ''), to: til, subject: K.heiti + ' — ' + (c.nafn || ''),
      bodyText: 'Góðan daginn,\n\nMeðfylgjandi er ' + K.heiti.charAt(0).toLowerCase() + K.heiti.slice(1) + '.\n\nVinsamlegast staðfestið undirritun með því að svara þessum tölvupósti.\n\nKær kveðja,\nBrunahólf Slökkvitæki ehf.\nkt. 600508-0400\nsími 565-4080',
      attachmentChoices: [{ label: skra, checked: true, build: async () => {
        // 602 kemur með sitt eigið PDF (óbreytt, 30 s). Formið hér: nýja útlitið fær 25 s og gamla útlitið sínar 30 s á eftir ef til þarf.
        const teikna = K.pdf ? K.pdf() : pdfSamnings(f, skra);
        const b64 = await Promise.race([teikna, new Promise((_, n) => setTimeout(() => n(new Error('PDF-teikning tók of langan tíma')), K.pdf ? 30000 : 60000))]);
        sidast = b64 || '';
        return b64 ? { filename: skra, content: b64 } : null;
      } }]
    });
    const reitur = document.getElementById('_rs-to'), go = document.getElementById('_rs-go');
    if (go && reitur) go.addEventListener('click', () => { sentTil = (reitur.value || '').trim(); });
    if (!(await lofa)) { h.toast('Ekkert sent — samningurinn er vistaður'); return; }
    f.sent_at = new Date().toISOString(); f.sent_til = sentTil; f.updated_at = f.sent_at;
    if ((await vistaForm(f)) === false) { alert('Pósturinn fór, en ekki tókst að merkja samninginn sendan.'); return; }
    await saekjaStodu(true);
    try { window.TilbodHub.render(); } catch (_) {}
    if (K.eftir) await K.eftir(sidast);
  }

  // ───────────────────────────── formið ─────────────────────────────
  let opnar = false;
  // Valglugginn (602) stendur á undan; sé hann ekki hlaðinn opnast formið hér beint eins og áður.
  function velja(fid, k) { if (window.BrunavarnaSamningur && +fid) return BrunavarnaSamningur.velja(+fid, k); return opna(fid, k); }
  async function opna(fid, k, formId) {
    const h = vf(), K = KINDS[k];
    if (!K) return;
    if (!h) { alert('Tilboð & samningar eru ekki hlaðin — endurhladdu síðuna.'); return; }
    if (opnar) return;
    opnar = true;
    let o;
    try {
      if (window.AppSettings && AppSettings.load) await AppSettings.load();
      const til = h.getHub().find(x => x.type === K.teg && +x.fid === +fid && (!formId || x.id === formId));
      o = til ? JSON.parse(JSON.stringify(til)) : await nyttForm(+fid, k);
    } catch (e) { alert('Náði ekki í gögn félagsins: ' + ((e && e.message) || e)); return; }
    finally { opnar = false; }
    teikna(o);
  }

  // Í appham liggja haus og botnstika appsins (#_app-hdr, #_app-nav, 261) ofan á gluggum: × og fóturinn lentu undir þeim. Glugginn stendur
  // því á milli þeirra (30.12.2026, kom í stað fasts 96 px bils neðst sem sýndi efnið undir fætinum).
  // Öppin á síma eru teiknuð í 980 px breidd: glugginn fær sama zoom og haus appsins (353) svo letrið sé í raunstærð, og breiddarþrepin
  // eru klasar (_sm-mjo < 700, _sm-mid ≤ 980) því @media sér aðeins 980.
  function mork(ov) {
    const H = document.documentElement, z = H.classList.contains('app-krom-zoomed') ? (parseFloat(getComputedStyle(H).getPropertyValue('--app-krom-zoom')) || 1) : 1;
    ov.style.zoom = z === 1 ? '' : String(z);
    ov.classList.add('_sm-ov');   // hausinn festist efst í glugganum, ekki neðan við 24 px fyllingu yfirlagsins
    ov.classList.toggle('_sm-mjo', window.innerWidth / z < 700); ov.classList.toggle('_sm-mid', window.innerWidth / z <= 980);
    const reitur = id => { const e = document.getElementById(id), r = e && e.getBoundingClientRect(); return r && r.height ? r : null; };
    const u = reitur('_app-hdr'), n = reitur('_app-nav');
    if (u && u.top <= 1 && u.bottom > 0) ov.style.top = Math.round(u.bottom / z) + 'px';
    if (n && n.top < window.innerHeight) ov.style.bottom = Math.round((window.innerHeight - n.top) / z) + 'px';
    ov.style.paddingBottom = '0';
  }

  function teikna(o) {
    const h = vf(), K = KINDS[o.kind]; stilar(); _rfCache = null; _rfCacheKt = null;
    const c = o.customer || {}, v = o.verktaki || {};
    // 2. gr. er óhökuð sjálfgefið. Eldra vistað form (án lykilsins) heldur henni aðeins ef það var sent, staðfest eða ber verð.
    const med2gr = o.an_2gr == null ? !!(o.sent_at || o.undirritadur || o.verd != null) : !o.an_2gr;
    const txt = (m, id, g, ph, kl, teg) => '<label class="_sm-l' + (kl ? ' ' + kl : '') + '">' + m + '<input id="' + id + '" type="' + (teg || 'text') + '" value="' + esc(g == null ? '' : g) + '" placeholder="' + esc(ph || '') + '"></label>';
    // 10.12.2026: verktaki (við) er fastur — kennitöluleitin „Fletta upp" (patch 19) átti ekkert erindi á okkar eigin kt.
    // Í stað hennar velur maður starfsmann okkar úr sama lista og Ársskoðun (UttektUndirritun.listi); undirskriftin kemur sjálf.
    const STAFF = (window.UttektUndirritun && Array.isArray(UttektUndirritun.listi) && UttektUndirritun.listi) || ['Agnar Sigurðsson', 'Bjarndís Helenudóttir', 'Brynjar'];
    const vuSelect = (val) => { const opts = STAFF.slice(); if (val && opts.indexOf(val) < 0) opts.unshift(val); return '<label class="_sm-l">Undirritar f.h. verktaka<select id="_sm-vu">' + '<option value="">— veldu —</option>' + opts.map(n => '<option value="' + esc(n) + '"' + (n === val ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>'; };
    const svaedi = (m, id, g, rows, ph) => '<label class="_sm-l _sm-allt">' + m + '<textarea id="' + id + '" rows="' + rows + '" placeholder="' + esc(ph || '') + '">' + esc(g || '') + '</textarea></label>';
    const hak = (id, m, a) => '<label class="_sm-hak"><input type="checkbox" id="' + id + '"' + (a ? ' checked' : '') + '>' + m + '</label>';
    const kafli = (heiti, innihald, id) => '<div class="_sm-k"><h3' + (id ? ' id="' + id + '"' : '') + '>' + heiti + '</h3><div class="_sm-in">' + innihald + '</div></div>';
    // Mánuður + ár í tveimur fellilistum; autt = ekki útfyllt.
    const manArReitur = (merki, id, gildi) => {
      const x = /^(\d{4})-(\d{2})/.exec(String(gildi || '')), ar = x ? +x[1] : 0, man = x ? +x[2] : 0, nu = new Date().getFullYear();
      const arin = []; for (let y = Math.min(ar || nu, nu - 2); y <= Math.max(ar, nu + 10); y++) arin.push(y);
      return '<div class="_sm-l">' + merki + '<div style="display:flex;gap:6px">' +
        '<select id="' + id + '-m" aria-label="' + merki + ' — mánuður" style="flex:1.4"><option value="">Mánuður</option>' + MAN.map((n, i) => '<option value="' + (i + 1) + '"' + (man === i + 1 ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' +
        '<select id="' + id + '-a" aria-label="' + merki + ' — ár" style="flex:1"><option value="">Ár</option>' + arin.map(y => '<option' + (ar === y ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>' +
      '</div></div>';
    };
    const body =
      '<div class="_sm-stadf" id="_sm-stadf">' + hak('_sm-und', 'Staðfest undirritun með tölvupósti', o.undirritadur) + txt('Staðfest dags.', '_sm-ud', o.undirritad_dags, '', '', 'date') +
        '<p class="_sm-stada">' + (o.sent_at ? 'Sent ' + dags(o.sent_at) + (o.sent_til ? ' á ' + esc(o.sent_til) : '') + (o.undirritadur ? '.' : ' — hakaðu við þegar staðfesting berst og ýttu á Vista.') : 'Ekki sent úr forminu enn.') + '</p></div>' +
      kafli('Verkkaupi',
        '<div class="_sm-g">' + txt('Nafn', '_th-nafn', c.nafn, '') + txt('Kennitala', '_th-kt', c.kennitala, '000000-0000') + txt('Heimilisfang', '_th-addr', c.heimilisfang, '') + '</div>' +
        '<div class="_sm-g">' + txt('Netfang', '_sm-netf', c.netfang, '') + txt('Tengiliður', '_sm-teng', c.tengilidur, '') + txt('Fasteignanúmer (valfrjálst)', '_sm-fnr', c.fnr, '') + '</div>') +
      kafli('1. gr. · Umfang',
        '<div class="_sm-hok">' + HOK.map(x => hak('_sm-h-' + x[0], x[1], o.hok && o.hok[x[0]])).join('') + '</div>' +
        '<div class="_sm-g">' + svaedi('Verktaki … (setningin í samningnum)', '_sm-umf', o.umfang, 2, '') + '</div>' +
        '<div class="_sm-g">' + txt('Þjónustustaður (ef annar en heimilisfang)', '_sm-stadur', o.stadur, '', '_sm-2') + txt('Annað', '_sm-annad', o.annad, '') + '</div>') +
      kafli('2. gr. · Skoðun og verð',
        '<div class="_sm-hok">' + hak('_sm-2gr', 'Hafa 2. gr. með í samningnum', med2gr) + '</div>' +
        '<div class="_sm-g" id="_sm-2gr-reitir">' + txt('Tíðni þjónustu', '_sm-tidni', o.tidni, 'Árlega') +
          '<label class="_sm-l">Skoðunarmánuður<select id="_sm-man"><option value="">—</option>' + MAN.map((m, i) => '<option value="' + (i + 1) + '"' + (+o.manudur === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label>' +
          txt('Árlegt verð án vsk (kr.)', '_sm-verd', o.verd == null ? '' : h.grp(o.verd), 'autt = auð lína á blaðinu') + '</div>' +
        '<p class="_sm-hint" id="_sm-vsk"></p>') +
      kafli('3. gr. · Gildistími samnings og uppsögn',
        '<div class="_sm-g">' + manArReitur('Gildir frá', '_sm-fra', o.gildir_fra) + manArReitur('Gildir til (má vera autt)', '_sm-til', o.gildir_til) + txt('Uppsagnarfrestur', '_sm-upps', o.uppsogn, 'tveggja mánaða') + '</div>' +
        '<div class="_sm-g">' + svaedi('Sérákvæði (valfrjálst — prentast sem sér grein aftast)', '_sm-ser', o.serakvaedi, 2, '') + '</div>', '_sm-3gr-h') +
      kafli('Undirritun',
        '<div class="_sm-g">' + txt('Verktaki', '_sm-vnafn', v.nafn, '') + vuSelect(v.undirritar) + '</div>' +
        '<p class="_sm-hint">Veldu starfsmann okkar sem gerir samninginn — undirskriftin hans kemur sjálfkrafa á prentaða samninginn (sama og á úttektarskýrslum).</p>' +
        '<div class="_sm-g">' + txt('Undirritar f.h. verkkaupa', '_sm-cu', c.undirritar, 'Nafn') + txt('Staður', '_sm-su', o.stadur_undir, '') + txt('Dagsetning samnings', '_th-date', o.date, '', '', 'date') + '</div>' +
        '<p class="_sm-hint">Vista sendir ekkert. „Vista og senda“ opnar póstgluggann — ekkert fer fyrr en ýtt er á Senda þar.</p>');

    const m = h.modal(esc(K.heiti), body, h.footBtns);
    const ov = m.ov;
    mork(ov);
    const g = id => ov.querySelector('#' + id);
    const gildi = id => ((g(id) || {}).value || '').trim();
    const manArNu = id => { const m = gildi(id + '-m'), a = gildi(id + '-a'); return m && a ? a + '-' + String(m).padStart(2, '0') : ''; };
    const verdNu = () => { const t = gildi('_sm-verd'); return t === '' ? null : h.pn(t); };
    let breytt = false;
    function reikna() {
      const n = verdNu();
      const med2 = g('_sm-2gr').checked;
      g('_sm-vsk').textContent = !med2 ? '2. gr. prentast ekki á samninginn.' : n == null ? 'Ekkert verð skráð.' : 'Með 24% vsk: ' + h.fmtKr(Math.round(n * (1 + h.VSK))) + ' á ári.';
      g('_sm-2gr-reitir').style.opacity = med2 ? '' : '.45';
      g('_sm-3gr-h').textContent = (med2 ? '3' : '2') + '. gr. · Gildistími samnings og uppsögn';
      g('_sm-ud').disabled = !g('_sm-und').checked;
      g('_sm-stadf').classList.toggle('_sm-ja', g('_sm-und').checked);
    }
    function smida() {
      const hok = {}; HOK.forEach(x => { hok[x[0]] = g('_sm-h-' + x[0]).checked; });
      const nu = new Date().toISOString();
      return {
        id: o.id, type: K.teg, kind: o.kind, fid: o.fid, rodId: o.rodId || null, sent_at: o.sent_at || '', sent_til: o.sent_til || '', created_at: o.created_at || nu, updated_at: nu, date: gildi('_th-date') || iDag(),
        customer: { nafn: gildi('_th-nafn'), kennitala: gildi('_th-kt'), heimilisfang: gildi('_th-addr'), netfang: gildi('_sm-netf'), tengilidur: gildi('_sm-teng'), fnr: gildi('_sm-fnr'), undirritar: gildi('_sm-cu') },
        verktaki: { nafn: gildi('_sm-vnafn'), kennitala: v.kennitala || '', heimilisfang: v.heimilisfang || '', undirritar: gildi('_sm-vu') },
        umfang: gildi('_sm-umf'), stadur: gildi('_sm-stadur'), hok: hok, annad: gildi('_sm-annad'), an_2gr: !g('_sm-2gr').checked, tidni: gildi('_sm-tidni'), manudur: +gildi('_sm-man') || null,
        verd: verdNu(), gildir_fra: manArNu('_sm-fra'), gildir_til: manArNu('_sm-til'), uppsogn: gildi('_sm-upps'), serakvaedi: gildi('_sm-ser'), stadur_undir: gildi('_sm-su'),
        undirritadur: g('_sm-und').checked, undirritad_dags: g('_sm-und').checked ? (gildi('_sm-ud') || iDag()) : '',
        an_vsk: Math.round(verdNu() || 0), vsk: Math.round((verdNu() || 0) * h.VSK), m_vsk: Math.round((verdNu() || 0) * (1 + h.VSK))
      };
    }
    ov.addEventListener('input', () => { breytt = true; reikna(); });
    // 21.12.2026 (Agnar): haka við verðberandi lið → sækja raunverð úr sérverði félagsins/rekstrarfélagsins (578) og
    // bæta því í Sérákvæði. Aðeins á AÐ-HAKA (ekki af-haka — ekkert er fjarlægt sjálfkrafa), og aðeins skrifað yfir
    // eldri texta sem lotan sjálf bjó til (ber "sérverð rekstrarfélags" merkið) eða sé reiturinn auður.
    const VERD_HOK = { slokkvitaeki: 1, brunavidvorun: 1, reyklugur: 1, reykskynjarar: 1, stigleidsla: 1, udakerfi: 1, brunaslongur: 1 };
    async function sraekjaVerd() {
      const kt = gildi('_th-kt'); if (!kt && !o.fid) return;
      const d = await serverdFelags(kt, o.fid);
      if (!d) return; // enginn afsláttarhópur fannst — ekkert skrifað, handskrifaður texti ósnertur
      const hok = {}; HOK.forEach(x => { hok[x[0]] = g('_sm-h-' + x[0]).checked; });
      const nytt = byggjaSerakvaedi(hok, kt, d.felag, d.r);
      if (!nytt) return;
      const ser = g('_sm-ser'), gamalt = (ser.value || '').trim();
      if (gamalt && gamalt !== nytt && !/sérverð rekstrarfélags/i.test(gamalt)) {
        if (!confirm('Sérákvæði-reiturinn er þegar fylltur út með öðrum texta.\n\nSkipta út fyrir raunverð úr sérverði „' + d.felag + '"?')) return;
      }
      ser.value = nytt; breytt = true; reikna();
      try { h.toast('✓ Verð sótt úr sérverði „' + d.felag + '"'); } catch (_) {}
    }
    ov.addEventListener('change', e => {
      breytt = true;
      if (e.target.id === '_sm-und' && e.target.checked && !g('_sm-ud').value) g('_sm-ud').value = iDag();
      if (e.target.id === '_sm-verd') { const n = verdNu(); e.target.value = n == null ? '' : h.grp(n); }
      if (e.target.checked && VERD_HOK[e.target.id.replace('_sm-h-', '')] && e.target.id.indexOf('_sm-h-') === 0) sraekjaVerd();
      reikna();
    });
    ov.addEventListener('click', e => {
      const x = e.target.closest && e.target.closest('#_th-x, #_th-cancel');
      if (x && breytt && !confirm('Loka án þess að vista samninginn?')) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    g('_th-print').onclick = () => h.printDoc(html(smida()));
    // Formið er bundið við prófílinn sem það var opnað af. Veljist annar staður í leitinni færi samningur hans á skráningu þessa (30.12.2026).
    let valinn = null; if (g('_th-nafn')) g('_th-nafn').addEventListener('fl:valinn', e => { valinn = e.detail || null; });
    // Vistar formið og samningaskrána. Skilar { f, athugasemd } eða null.
    async function vista() {
      const f = smida();
      if (+o.fid && valinn && +valinn.id && +valinn.id !== +o.fid && f.customer.nafn === String(valinn.nafn).trim()) { alert('Þessi samningur var opnaður af öðrum prófíl. Opnaðu prófíl „' + valinn.nafn + '“ og gerðu samninginn þar.'); return null; }
      if (!f.customer.nafn) { alert('Sláðu inn nafn verkkaupa.'); return null; }
      for (const [id, merki] of [['_sm-fra', 'Gildir frá'], ['_sm-til', 'Gildir til']]) if (!!gildi(id + '-m') !== !!gildi(id + '-a')) { alert(merki + ': veldu bæði mánuð og ár.'); return null; }
      if (f.gildir_fra && f.gildir_til && f.gildir_til < f.gildir_fra) { alert('„Gildir til“ er á undan „Gildir frá“.'); return null; }
      const sk = await skraSamning(f, !!(o.undirritadur && o.rodId));
      f.rodId = sk.rodId;
      if ((await vistaForm(f)) === false) { alert('Vistun formsins tókst ekki — reyndu aftur.'); return null; }
      o = f; breytt = false;
      return { f: f, athugasemd: sk.athugasemd };
    }
    const sendaTk = document.createElement('button');
    sendaTk.type = 'button'; sendaTk.id = '_sm-send'; sendaTk.textContent = '📧 Vista og senda';
    sendaTk.style.cssText = 'padding:10px 14px;border:1px solid #1b1d22;border-radius:8px;background:linear-gradient(180deg,#3a3d45,#1b1d22);color:#fff;cursor:pointer;font:inherit;font-size:13px;font-weight:700';
    g('_th-save').parentNode.insertBefore(sendaTk, g('_th-save'));
    g('_th-save').parentNode.style.flexWrap = 'wrap';
    g('_th-save').onclick = async () => {
      const hn = g('_th-save'); if (hn.disabled || sendaTk.disabled) return; hn.disabled = true;   // Vista og Senda deila lás
      try {
        const sv = await vista(); if (!sv) return;
        m.close();
        await saekjaStodu(true);
        try { window.TilbodHub.render(); } catch (_) {}
        h.toast(sv.athugasemd ? '✓ Formið vistað. ' + sv.athugasemd : (sv.f.undirritadur ? '✓ Staðfestur samningur skráður' : '✓ Samningurinn vistaður'));
      } catch (e) { alert('Vistun tókst ekki: ' + ((e && e.message) || e)); }
      finally { if (hn.isConnected) hn.disabled = false; }
    };
    sendaTk.onclick = async () => {
      if (sendaTk.disabled || g('_th-save').disabled) return;
      if (!(window.ReceiptSender && ReceiptSender.compose) || !(window.CompanyReportEmail && CompanyReportEmail.htmlToPdfBase64)) { alert('Póstglugginn er ekki hlaðinn — endurhladdu síðuna.'); return; }
      sendaTk.disabled = true;
      try {
        const sv = await vista(); if (!sv) return;
        m.close();
        await saekjaStodu(true);
        await senda(sv.f);
      } catch (e) { alert('Ekki tókst að opna sendingu: ' + ((e && e.message) || e)); }
      finally { if (sendaTk.isConnected) sendaTk.disabled = false; }
    };
    reikna();
  }

  // Einn hlustari í gripfasa: smellur á takkann opnar formið en ekki fyrirtækið undir röðinni.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-thjsamn]');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    velja(+b.dataset.fid, b.dataset.thjsamn);
  }, true);

  let skrad = false, tilr = 0;
  function skra() {
    if (skrad) return;
    const T = window.TilbodHub;
    if (!T || !T.skra || !T.vf) { if (tilr++ < 40) setTimeout(skra, 300); return; }
    skrad = true;
    Object.keys(KINDS).forEach(k => {
      const K = KINDS[k];
      T.skra(K.teg, {
        label: K.heiti, merki: K.merki, stutt: 'Samningar', plata: 'gull', flokkur: 'samningur',
        takki: K.heiti, titill: K.heiti + ' — útfyllanlegt form',
        opna: f => { if (f && f.fid) return opna(f.fid, k, f.id); segjaListann(k); }, html: html,
        undir: f => (f.undirritadur ? 'Staðfestur ✓' : f.sent_at ? 'Sent, bíður staðfestingar' : 'Drög') + ((f.customer && f.customer.heimilisfang) ? ' · ' + f.customer.heimilisfang : '')
      });
    });
  }
  // „Nýtt“ úr Tilboð & samningar hefur ekkert félag: autt form af réttri tegund.
  async function segjaListann(k) {
    try { const o = await nyttForm(0, k); o.id = 'K' + k + '-' + Date.now(); teikna(o); }
    catch (e) { alert('Formið opnaðist ekki: ' + ((e && e.message) || e)); }
  }

  stilar();
  skra();
  window.ThjSamningur = { opna: velja, opnaVenjulegt: opna, takki: takki, stada: fid => STADA_ORD[besta(fid)] || '', html: html,
    adstod: { stilar: stilar, mork: mork, vistaForm: vistaForm, saekjaStodu: saekjaStodu, senda: senda, serverdFelags: serverdFelags, byggjaSerakvaedi: byggjaSerakvaedi, lesaKjor: lesaKjor, lesaVerdskra: lesaVerdskra } };
})();
