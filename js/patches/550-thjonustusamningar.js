/* === ÞJÓNUSTUSAMNINGAR ÚR LISTUNUM (550) — 04.12.2026 ===
   Agnar: „put inside Brunakerfis skoðun so that all these companies get an extra button where we can make
   Þjónustusamning um Brunakerfi and the same for service in Slökkvitæki … a good looking Samning to fill out."

   HVAR:  • Brunakerfis skoðun (385/388): takki í hverri röð og á hverju spjaldi.
          • Ársskoðun slökkvitækja (153): takki undir nafni félagsins (tafla, sími, spjöld).
          • Tilboð & samningar (201): vistuð form birtast þar og teljast með „Samningar".
   GÖGN:  formið: app_settings.tilbod_hub (tegundir 'brksamn' og 'slksamn'), eitt form á félag og tegund.
          samningaskráin: thjonustusamningar — röð 'drög' er uppfærð eða stofnuð. Undirritaður (hak) → 'virkur'
          + signed_at. Eldri virk/undirrituð röð sem þetta form á ekki er ALDREI yfirskrifuð.
   TEXTI: samningsorðalagið er tekið óbreytt úr sniðunum í 94. Verð er aldrei fundið upp: tómt = auð lína.
   API:   window.ThjSamningur = { opna(fid, 'brk'|'slk'), takki(fid, 'brk'|'slk'), html(form) }
*/
(() => {
  if (window.ThjSamningur) return;

  const KINDS = {
    brk: {
      teg: 'brksamn', heiti: 'Samningur um brunakerfisþjónustu', stutt: 'brunakerfi', kerfi: 'brunavidvorunarkerfi',
      tafla: 'Brunakerfi', verktaki: 'Slökkvitæki ehf',
      umfang: 'muni sjá um árlega þjónustu á brunaviðvörunarkerfum og tengdum búnaði.',
      hok: ['brunavidvorun']
    },
    slk: {
      teg: 'slksamn', heiti: 'Samningur um slökkvitækjaþjónustu', stutt: 'slökkvitæki', kerfi: 'slokkvitaeki',
      tafla: 'Slökkvitæki', verktaki: 'Brunahólf Slökkvitæki ehf.',
      umfang: 'annist reglubundna þjónustu, eftirlit og viðhald á þeim brunavarna- og öryggisbúnaði sem samningur þessi tekur til.',
      hok: ['slokkvitaeki']
    }
  };
  const HOK = [
    ['slokkvitaeki', 'Handslökkvitæki'], ['reykskynjarar', 'Reykskynjarar'], ['brunaslongur', 'Brunaslöngur'],
    ['brunavidvorun', 'Brunaviðvörunarkerfi'], ['slokkvikerfi', 'Slökkvikerfi']
  ];
  const MAN = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
  const NETFANG = 'slokkvitaeki@brunaholf.is';

  const vf = () => (window.TilbodHub && window.TilbodHub.vf) || null;
  const SB = () => (window.DB && window.DB.sb) || null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dags = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  const iDag = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const arSidar = iso => { const m = /^(\d{4})(-\d{2}-\d{2})/.exec(iso || ''); return m ? (+m[1] + 1) + (m[2] === '-02-29' ? '-02-28' : m[2]) : null; };

  // ───────────────────────────── staða takkanna ─────────────────────────────
  const stada = { brk: new Map(), slk: new Map() };   // fid → 'virkur' | 'drog'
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
      const { data, error } = await sb.from('thjonustusamningar')
        .select('company_id,thjonusta,status,umsjon_annad,umsjon_slokkvitaeki,umsjon_reykskynjarar').not('company_id', 'is', null).limit(5000);
      if (error) throw error;
      const nytt = { brk: new Map(), slk: new Map() };
      (data || []).forEach(r => {
        if (r.status === 'template' || r.status === 'tilbod' || r.status === 'hættur') return;
        const s = r.status === 'drög' ? 'drog' : 'virkur';
        tegundirRadar(r).forEach(k => { if (nytt[k].get(+r.company_id) !== 'virkur') nytt[k].set(+r.company_id, s); });
      });
      stada.brk = nytt.brk; stada.slk = nytt.slk; sottAt = Date.now();
      uppfaeraTakka();
    })().catch(e => { console.warn('[550] náði ekki í samningaskrána', e); }).finally(() => { saekir = null; });
    return saekir;
  }
  function merki(fid, k) {
    const s = stada[k].get(+fid);
    return s === 'virkur' ? { t: 'Samningur ✓', c: 'virkur' } : s === 'drog' ? { t: 'Samningur · drög', c: 'drog' } : { t: '+ Samningur', c: 'ny' };
  }
  // lang = takkinn nefnir þjónustuna (prófíllinn, þar sem tveir geta staðið hlið við hlið).
  const texti = (fid, k, lang) => merki(fid, k).t + (lang ? ' · ' + KINDS[k].stutt : '');
  function takki(fid, k, lang) {
    if (!KINDS[k] || !+fid) return '';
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
      T + '._sm-virkur{background:linear-gradient(180deg,#eefbf1,#cdeed6)!important;border-color:#4b9a62!important;color:#0f4d25!important}',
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
      M + '._sm-hok{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}',
      M + '._sm-hak{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 13px;border:1px solid rgba(20,24,34,.18);border-radius:8px;background:#fff;font-size:13px;font-weight:600;color:#141822;cursor:pointer}',
      M + '._sm-hak input{width:17px;height:17px;margin:0;flex:none}',
      M + '._sm-hak:has(input:checked){background:#1b1d22;border-color:#000;color:#fff}',
      M + '._sm-hint{margin:8px 0 0;font-size:12px;line-height:1.45;color:#525b6b}',
      '@media (max-width:700px){' + M + '._sm-g{grid-template-columns:minmax(0,1fr)}' + M + '._sm-2{grid-column:auto}}'
    ].join('\n');
    const st = document.createElement('style'); st.id = '_sm-stil'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // ───────────────────────────── prentskjal ─────────────────────────────
  function html(o) {
    const h = vf(); if (!h) return '';
    const K = KINDS[o.kind] || KINDS.slk, t = h.theme(), b = h.branding() || {};
    const c = o.customer || {}, v = o.verktaki || {};
    const autt = n => '<span style="display:inline-block;min-width:' + (n || 120) + 'px;border-bottom:1px solid #334155">&nbsp;</span>';
    const eda = (s, n) => (s && String(s).trim()) ? esc(String(s).trim()) : autt(n);
    const P = 'margin:0 0 8px;font-size:12.5px;line-height:1.6;color:#0f172a';
    const gr = (n, heiti) => '<div style="margin:15px 0 7px;padding-bottom:4px;border-bottom:1px solid #cbd5e1;font-size:11.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:' + t.dark + ';break-after:avoid">' + n + '. gr. · ' + heiti + '</div>';
    const adili = (hlutverk, nafn, kt, linur) => '<div style="flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:8px;padding:10px 13px">' +
      '<div style="font-size:9.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#64748b">' + hlutverk + '</div>' +
      '<div style="font-size:14px;font-weight:800;margin-top:3px">' + eda(nafn, 150) + '</div>' +
      '<div style="font-size:11.5px;line-height:1.65;color:#334155;margin-top:2px">kt. ' + eda(kt, 90) + linur.filter(Boolean).map(x => '<br>' + esc(x)).join('') + '</div></div>';
    const hakLina = k => { const a = !!(o.hok && o.hok[k[0]]); return '<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;padding:3px 0;color:' + (a ? '#0f172a' : '#64748b') + '"><span style="display:inline-block;width:13px;height:13px;border:1.5px solid ' + (a ? t.dark : '#94a3b8') + ';border-radius:3px;font-size:12px;line-height:12px;text-align:center;font-weight:800">' + (a ? '✓' : '&nbsp;') + '</span>' + k[1] + '</div>'; };
    const vr = (merki, gildi) => '<tr><td style="padding:6px 10px;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;width:46%">' + merki + '</td><td style="padding:6px 10px;font-size:12.5px;font-weight:700;border-bottom:1px solid #e2e8f0">' + gildi + '</td></tr>';
    const verd = o.verd == null ? null : Number(o.verd);
    const undir = (felag, nafn) => '<div style="flex:1;min-width:0"><div style="height:46px"></div><div style="border-top:1px solid ' + t.dark + ';padding-top:6px;font-size:11px;color:#475569">F.h. ' + eda(felag, 130) +
      (nafn ? '<div style="font-size:12.5px;font-weight:700;color:#0f172a;margin-top:2px">' + esc(nafn) + '</div>' : '') + '</div></div>';
    const inner =
      '<div style="text-align:center;margin:2px 0 14px"><div style="font-size:21px;font-weight:800;color:' + t.dark + '">' + esc(K.heiti) + '</div></div>' +
      '<div style="display:flex;gap:12px;margin-bottom:6px">' +
        adili('Verktaki', v.nafn, v.kennitala, [v.heimilisfang]) +
        adili('Verkkaupi', c.nafn, c.kennitala, [c.heimilisfang, c.netfang, c.tengilidur ? 'Tengiliður: ' + c.tengilidur : '', c.fnr ? 'Fnr. ' + c.fnr : '']) +
      '</div>' +
      gr(1, 'Umfang') +
      '<p style="' + P + '">' + esc(v.nafn || K.verktaki) + ' og ' + eda(c.nafn, 160) + ' gera með sér þjónustusamning þess efnis að verktaki ' + esc(o.umfang || K.umfang) + (o.stadur ? ' Þjónustustaður: <b>' + esc(o.stadur) + '</b>.' : '') + '</p>' +
      '<div style="margin:4px 0 2px;font-size:12px;font-weight:700">Umsjón með:</div><div style="display:grid;grid-template-columns:1fr 1fr;column-gap:24px">' + HOK.map(hakLina).join('') + '</div>' +
      (o.annad ? '<p style="' + P + ';margin-top:6px">Annað: ' + esc(o.annad) + '</p>' : '') +
      gr(2, 'Skoðun og verð') +
      '<table style="width:100%;border-collapse:collapse;border-top:1px solid #e2e8f0">' +
        vr('Tíðni þjónustu', eda(o.tidni, 120)) +
        vr('Skoðunarmánuður', o.manudur ? esc(MAN[o.manudur - 1]) : autt(100)) +
        vr('Árlegt verð án vsk', verd == null ? 'kr. ' + autt(90) : h.fmtKr(verd)) +
        (verd == null ? '' : vr('Árlegt verð með 24% vsk', h.fmtKr(Math.round(verd * (1 + h.VSK))))) +
      '</table>' +
      gr(3, 'Gildistími og uppsögn') +
      '<p style="' + P + '">Samningurinn gildir frá og með ' + (o.gildir_fra ? '<b>' + dags(o.gildir_fra) + '</b>' : autt(80)) + '. Samningi þessum skal segja upp með minnst ' + eda(o.uppsogn, 70) + ' fyrirvara á netfangið ' + NETFANG + (b.phone ? ' eða í síma ' + esc(b.phone) : '') + '.</p>' +
      (o.serakvaedi ? gr(4, 'Sérákvæði') + '<p style="' + P + ';white-space:pre-wrap">' + esc(o.serakvaedi) + '</p>' : '') +
      '<div style="break-inside:avoid"><div style="margin-top:20px;font-size:12px">' + esc([o.stadur_undir, dags(o.date)].filter(Boolean).join(', ')) + '</div>' +
        '<div style="display:flex;gap:44px">' + undir(v.nafn, v.undirritar) + undir(c.nafn, c.undirritar) + '</div>' +
        '<div style="margin-top:16px;text-align:center;font-size:11.5px;font-style:italic;color:#475569">Við leggjum áherslu á persónulega og vandaða þjónustu.</div></div>';
    return h.docShell('Þjónustusamningur', dags(o.date), '', inner, h.skjalNafn([K.heiti, c.nafn]), '');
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
    return {
      id: 'K' + k + '-' + fid, type: K.teg, kind: k, fid: +fid, rodId: null, date: iDag(),
      customer: { nafn: f.nafn || '', kennitala: f.kennitala || '', heimilisfang: f.heimilisfang || '', netfang: f.netfang || '', tengilidur: f.tengilidur || '', fnr: '', undirritar: '' },
      verktaki: { nafn: K.verktaki, kennitala: b.kennitala || '600508-0400', heimilisfang: [b.address1, b.address2].filter(Boolean).join(', ') || 'Helluhrauni 10, 220 Hafnarfirði', undirritar: '' },
      umfang: K.umfang, stadur: '', hok: hok, annad: '', tidni: 'Árlega', manudur: st.manudur || null,
      verd: Number(st.verd_ar) > 0 ? Number(st.verd_ar) : null,
      gildir_fra: iDag(), uppsogn: 'tveggja mánaða', serakvaedi: '', stadur_undir: 'Hafnarfirði', undirritadur: false, undirritad_dags: ''
    };
  }

  // Skrifar samningaskrána. Skilar { rodId, athugasemd }.
  async function skraSamning(o) {
    const sb = SB(), K = KINDS[o.kind]; if (!sb || !o.fid) return { rodId: o.rodId, athugasemd: 'Samningaskráin var ekki uppfærð (engin tenging).' };
    const r = await sb.from('thjonustusamningar').select('id,thjonusta,status,signed_at,umsjon_annad,umsjon_slokkvitaeki,umsjon_reykskynjarar').eq('company_id', o.fid);
    if (r.error) throw r.error;
    const minar = (r.data || []).filter(x => x.status !== 'template' && x.status !== 'tilbod' && tegundirRadar(x).indexOf(o.kind) >= 0);
    const rod = minar.find(x => x.id === o.rodId) || minar.find(x => x.status === 'drög') || null;
    if (!rod && minar.length) return { rodId: null, athugasemd: 'Eldri samningur er þegar skráður á félagið í samningaskránni — hann stendur óbreyttur.' };
    const annad = [o.hok.brunaslongur && 'Brunaslöngur', o.hok.brunavidvorun && 'Brunaviðvörunarkerfi', o.hok.slokkvikerfi && 'Slökkvikerfi', o.annad].filter(Boolean).join(' · ');
    const data = {
      company_id: o.fid, company_nafn: o.customer.nafn, kennitala: o.customer.kennitala, heimilisfang: o.customer.heimilisfang,
      thjonusta: K.tafla, tidni_man: 12, umsjon_slokkvitaeki: !!o.hok.slokkvitaeki, umsjon_reykskynjarar: !!o.hok.reykskynjarar, umsjon_annad: annad
    };
    if (o.verd != null) data.upphaed_an_vsk = o.verd;
    if (o.undirritadur) { data.status = 'virkur'; data.signed_at = o.undirritad_dags || o.date; data.next_due = arSidar(data.signed_at); }
    else if (!rod) { data.status = 'drög'; data.notes = 'Fyllt út í samningsforminu (550). Óundirritað.'; }
    const sv = rod ? await sb.from('thjonustusamningar').update(data).eq('id', rod.id).select('id,status').single()
      : await sb.from('thjonustusamningar').insert(data).select('id,status').single();
    if (sv.error) throw sv.error;
    return { rodId: sv.data.id, athugasemd: '' };
  }

  // ───────────────────────────── formið ─────────────────────────────
  let opnar = false;
  async function opna(fid, k) {
    const h = vf(), K = KINDS[k];
    if (!K) return;
    if (!h) { alert('Tilboð & samningar eru ekki hlaðin — endurhladdu síðuna.'); return; }
    if (opnar) return;
    opnar = true;
    let o;
    try {
      if (window.AppSettings && AppSettings.load) await AppSettings.load();
      const til = h.getHub().find(x => x.type === K.teg && +x.fid === +fid);
      o = til ? JSON.parse(JSON.stringify(til)) : await nyttForm(+fid, k);
    } catch (e) { alert('Náði ekki í gögn félagsins: ' + ((e && e.message) || e)); return; }
    finally { opnar = false; }
    teikna(o);
  }

  function teikna(o) {
    const h = vf(), K = KINDS[o.kind]; stilar();
    const c = o.customer || {}, v = o.verktaki || {};
    const txt = (m, id, g, ph, kl, teg) => '<label class="_sm-l' + (kl ? ' ' + kl : '') + '">' + m + '<input id="' + id + '" type="' + (teg || 'text') + '" value="' + esc(g == null ? '' : g) + '" placeholder="' + esc(ph || '') + '"></label>';
    const svaedi = (m, id, g, rows, ph) => '<label class="_sm-l _sm-allt">' + m + '<textarea id="' + id + '" rows="' + rows + '" placeholder="' + esc(ph || '') + '">' + esc(g || '') + '</textarea></label>';
    const hak = (id, m, a) => '<label class="_sm-hak"><input type="checkbox" id="' + id + '"' + (a ? ' checked' : '') + '>' + m + '</label>';
    const kafli = (heiti, innihald) => '<div class="_sm-k"><h3>' + heiti + '</h3><div class="_sm-in">' + innihald + '</div></div>';
    const body =
      kafli('Verkkaupi',
        '<div class="_sm-g">' + txt('Nafn', '_th-nafn', c.nafn, '') + txt('Kennitala', '_th-kt', c.kennitala, '000000-0000') + txt('Heimilisfang', '_th-addr', c.heimilisfang, '') + '</div>' +
        '<div class="_sm-g">' + txt('Netfang', '_sm-netf', c.netfang, '') + txt('Tengiliður', '_sm-teng', c.tengilidur, '') + txt('Fasteignanúmer (valfrjálst)', '_sm-fnr', c.fnr, '') + '</div>') +
      kafli('1. gr. · Umfang',
        '<div class="_sm-hok">' + HOK.map(x => hak('_sm-h-' + x[0], x[1], o.hok && o.hok[x[0]])).join('') + '</div>' +
        '<div class="_sm-g">' + svaedi('Verktaki … (setningin í samningnum)', '_sm-umf', o.umfang, 2, '') + '</div>' +
        '<div class="_sm-g">' + txt('Þjónustustaður (ef annar en heimilisfang)', '_sm-stadur', o.stadur, '', '_sm-2') + txt('Annað', '_sm-annad', o.annad, '') + '</div>') +
      kafli('2. gr. · Skoðun og verð',
        '<div class="_sm-g">' + txt('Tíðni þjónustu', '_sm-tidni', o.tidni, 'Árlega') +
          '<label class="_sm-l">Skoðunarmánuður<select id="_sm-man"><option value="">—</option>' + MAN.map((m, i) => '<option value="' + (i + 1) + '"' + (+o.manudur === i + 1 ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label>' +
          txt('Árlegt verð án vsk (kr.)', '_sm-verd', o.verd == null ? '' : h.grp(o.verd), 'autt = auð lína á blaðinu') + '</div>' +
        '<p class="_sm-hint" id="_sm-vsk"></p>') +
      kafli('3. gr. · Gildistími og uppsögn',
        '<div class="_sm-g">' + txt('Gildir frá', '_sm-fra', o.gildir_fra, '', '', 'date') + txt('Uppsagnarfrestur', '_sm-upps', o.uppsogn, 'tveggja mánaða') + '<span></span></div>' +
        '<div class="_sm-g">' + svaedi('Sérákvæði (valfrjálst — prentast sem 4. gr.)', '_sm-ser', o.serakvaedi, 2, '') + '</div>') +
      kafli('Undirritun',
        '<div class="_sm-g">' + txt('Verktaki', '_sm-vnafn', v.nafn, '') + txt('Kennitala verktaka', '_sm-vkt', v.kennitala, '') + txt('Undirritar f.h. verktaka', '_sm-vu', v.undirritar, 'Nafn') + '</div>' +
        '<div class="_sm-g">' + txt('Undirritar f.h. verkkaupa', '_sm-cu', c.undirritar, 'Nafn') + txt('Staður', '_sm-su', o.stadur_undir, '') + txt('Dagsetning samnings', '_th-date', o.date, '', '', 'date') + '</div>' +
        '<div class="_sm-g" style="align-items:end"><div>' + hak('_sm-und', 'Samningurinn er undirritaður', o.undirritadur) + '</div>' + txt('Undirritaður dags.', '_sm-ud', o.undirritad_dags, '', '', 'date') + '<span></span></div>' +
        '<p class="_sm-hint">Vistun sendir ekkert til viðskiptavinarins. Óhakaður samningur geymist sem drög.</p>');

    const m = h.modal(esc(K.heiti), body, h.footBtns);
    const ov = m.ov;
    // Í síma og appham situr botnstikan ofan á glugganum — fóturinn (Loka · Prenta · Vista) lyftist upp fyrir hana.
    if (window.innerWidth < 700 || document.body.classList.contains('appmode') || document.documentElement.dataset.viewmode === 'mobile') ov.style.paddingBottom = '96px';
    const g = id => ov.querySelector('#' + id);
    const gildi = id => ((g(id) || {}).value || '').trim();
    const verdNu = () => { const t = gildi('_sm-verd'); return t === '' ? null : h.pn(t); };
    let breytt = false;
    function reikna() {
      const n = verdNu();
      g('_sm-vsk').textContent = n == null ? 'Ekkert verð skráð.' : 'Með 24% vsk: ' + h.fmtKr(Math.round(n * (1 + h.VSK))) + ' á ári.';
      g('_sm-ud').disabled = !g('_sm-und').checked;
    }
    function smida() {
      const hok = {}; HOK.forEach(x => { hok[x[0]] = g('_sm-h-' + x[0]).checked; });
      const nu = new Date().toISOString();
      return {
        id: o.id, type: K.teg, kind: o.kind, fid: o.fid, rodId: o.rodId || null, created_at: o.created_at || nu, updated_at: nu, date: gildi('_th-date') || iDag(),
        customer: { nafn: gildi('_th-nafn'), kennitala: gildi('_th-kt'), heimilisfang: gildi('_th-addr'), netfang: gildi('_sm-netf'), tengilidur: gildi('_sm-teng'), fnr: gildi('_sm-fnr'), undirritar: gildi('_sm-cu') },
        verktaki: { nafn: gildi('_sm-vnafn'), kennitala: gildi('_sm-vkt'), heimilisfang: v.heimilisfang || '', undirritar: gildi('_sm-vu') },
        umfang: gildi('_sm-umf'), stadur: gildi('_sm-stadur'), hok: hok, annad: gildi('_sm-annad'), tidni: gildi('_sm-tidni'), manudur: +gildi('_sm-man') || null,
        verd: verdNu(), gildir_fra: gildi('_sm-fra'), uppsogn: gildi('_sm-upps'), serakvaedi: gildi('_sm-ser'), stadur_undir: gildi('_sm-su'),
        undirritadur: g('_sm-und').checked, undirritad_dags: g('_sm-und').checked ? (gildi('_sm-ud') || iDag()) : '',
        an_vsk: Math.round(verdNu() || 0), vsk: Math.round((verdNu() || 0) * h.VSK), m_vsk: Math.round((verdNu() || 0) * (1 + h.VSK))
      };
    }
    ov.addEventListener('input', () => { breytt = true; reikna(); });
    ov.addEventListener('change', e => {
      breytt = true;
      if (e.target.id === '_sm-und' && e.target.checked && !g('_sm-ud').value) g('_sm-ud').value = iDag();
      if (e.target.id === '_sm-verd') { const n = verdNu(); e.target.value = n == null ? '' : h.grp(n); }
      reikna();
    });
    ov.addEventListener('click', e => {
      const x = e.target.closest && e.target.closest('#_th-x, #_th-cancel');
      if (x && breytt && !confirm('Loka án þess að vista samninginn?')) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
    g('_th-print').onclick = () => h.printDoc(html(smida()));
    g('_th-save').onclick = async () => {
      const hn = g('_th-save'); if (hn.disabled) return; hn.disabled = true;
      try {
        const f = smida();
        if (!f.customer.nafn) { alert('Sláðu inn nafn verkkaupa.'); return; }
        const sk = await skraSamning(f);
        f.rodId = sk.rodId;
        const arr = h.getHub(); const i = arr.findIndex(x => x.id === f.id); if (i >= 0) arr[i] = f; else arr.unshift(f);
        if ((await h.saveHub(arr)) === false) { alert('Vistun formsins tókst ekki — reyndu aftur.'); return; }
        o = f; breytt = false; m.close();
        await saekjaStodu(true);
        try { window.TilbodHub.render(); } catch (_) {}
        h.toast(sk.athugasemd ? '✓ Formið vistað. ' + sk.athugasemd : (f.undirritadur ? '✓ Undirritaður samningur skráður' : '✓ Samningurinn vistaður sem drög'));
      } catch (e) { alert('Vistun tókst ekki: ' + ((e && e.message) || e)); }
      finally { if (hn.isConnected) hn.disabled = false; }
    };
    reikna();
  }

  // Einn hlustari í gripfasa: smellur á takkann opnar formið en ekki fyrirtækið undir röðinni.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-thjsamn]');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    opna(+b.dataset.fid, b.dataset.thjsamn);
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
        label: K.heiti, stutt: 'Samningar', plata: 'gull', flokkur: 'samningur',
        takki: K.heiti, titill: K.heiti + ' — útfyllanlegt form',
        opna: f => { if (f && f.fid) return opna(f.fid, k); segjaListann(k); }, html: html,
        undir: f => (f.undirritadur ? 'Undirritaður' : 'Drög') + ((f.customer && f.customer.heimilisfang) ? ' · ' + f.customer.heimilisfang : '')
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
  window.ThjSamningur = { opna: opna, takki: takki, html: html };
})();
