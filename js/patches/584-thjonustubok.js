/* === 584 - THJONUSTUBOK (STAFRAEN) - 21.12.2026 ===
 * Agnar: setja Thjonustubokarformin svo hann geti fyllt ut, vistad/tengt felagi, og prentad
 * aftur ut. Logbundid skjal (HMS 6.038 / byggrgl. 9.4.2), ekki mockup.
 *
 * UTLIT: snidmat (forsida + kerfisupplysingar + thjonustu-/atvikaskra) af samthykktu Valkosti B
 * ur brunaholf-lotunni. A SKJA og i PRENTUN notar thetta appsins EIGID prentkerfi (TilbodHub.vf)
 * svo thjonustubokin litur ut eins og ONNUR skjol ur thessu appi.
 *
 * THRJAR KERFISTEGUNDIR - kodar ur EXISTING taxonomiu (v_thjonusta_stada.kerfi):
 *   brunakerfi   -> 'brunavidvorunarkerfi'  (Brunakerfi)
 *   slokkvikerfi -> 'slokkvikerfi_eldhus'   (Slokkvikerfi - eldhusHAFAkaefikerfi)
 *   udakerfi     -> 'vatnsudakerfi'         (Udakerfi - vatnsudakerfi/sprinkler)
 * Sja sql/2026-12-21_thjonustubok.sql fyrir rokstudning.
 *
 * GOGN: thjonustubok (haus, jsonb kerfisupplysingar) + thjonustubok_faerslur (skrain) +
 * thjonustubok_leidbeiningar (leidbeiningasafn per stodvargerd). Heimilisfang/kennitala eru
 * LESIN af fyrirtaeki, aldrei tvitekin. ALLTAF LEYFA VISTUN.
 *
 * UI: Thjonustubok.takki(fid, teg) a profilnum (500); "Thjonustubaekur" i haus 385/388.
 * API: window.Thjonustubok = { takki, opna, leita, KERFI }
 */
(() => {
  if (window.Thjonustubok) return;

  const KERFI = {
    brunakerfi:   { kerfi: 'brunavidvorunarkerfi', heiti: 'Brunakerfi',   stutt: 'brunakerfi',   bunadur: [['Reyksogskerfi',''],['Slökkvikerfi',''],['Spennugjafar','']] },
    slokkvikerfi: { kerfi: 'slokkvikerfi_eldhus',  heiti: 'Slökkvikerfi', stutt: 'slökkvikerfi', bunadur: [] },
    udakerfi:     { kerfi: 'vatnsudakerfi',        heiti: 'Úðakerfi',     stutt: 'úðakerfi',     bunadur: [] }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SB = () => (window.DB && window.DB.sb) || null;
  const vf = () => (window.TilbodHub && window.TilbodHub.vf) || null;
  const iDag = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const dmy = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  const nyId = () => 'ny-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);

  // ───────── gagnalag ─────────
  async function saekjaBok(fid, teg) {
    const sb = SB(), K = KERFI[teg]; if (!sb || !K || !fid) throw new Error('Vantar tengingu eða félag');
    const [f, b] = await Promise.all([
      sb.from('fyrirtaeki').select('id,nafn,kennitala,heimilisfang,postnumer,netfang,tengilidur').eq('id', fid).maybeSingle(),
      sb.from('thjonustubok').select('*').eq('fyrirtaeki_id', fid).eq('kerfi', K.kerfi).maybeSingle()
    ]);
    if (f.error) throw f.error;
    if (b.error) throw b.error;
    const nyKerfisuppl = K.bunadur.length ? { annar_bunadur: K.bunadur.map(([t]) => ({ tegund: t, fjoldi: '', ath: '' })) } : {};
    const bok = b.data || { id: null, fyrirtaeki_id: +fid, kerfi: K.kerfi, kerfisupplysingar: nyKerfisuppl, athugasemdir: '' };
    let faerslur = [];
    if (bok.id) {
      const r = await sb.from('thjonustubok_faerslur').select('*').eq('bok_id', bok.id).eq('eytt', false).order('dags', { ascending: true }).order('id', { ascending: true });
      if (r.error) throw r.error;
      faerslur = r.data || [];
    }
    return { fyrirtaeki: f.data || { id: +fid, nafn: '' }, bok, faerslur };
  }

  async function vistaHaus(bok) {
    const sb = SB(); if (!sb) throw new Error('Vantar tengingu við gagnagrunn');
    const data = { fyrirtaeki_id: bok.fyrirtaeki_id, kerfi: bok.kerfi, kerfisupplysingar: bok.kerfisupplysingar || {}, athugasemdir: bok.athugasemdir || '', updated_at: new Date().toISOString() };
    const sv = await sb.from('thjonustubok').upsert(data, { onConflict: 'fyrirtaeki_id,kerfi' }).select('id').single();
    if (sv.error) throw sv.error;
    return sv.data.id;
  }

  // Vistar/uppfærir línur, merkir eyddar sem `eytt` (mjúk eyðing — engin DELETE-heimild).
  async function vistaFaerslur(bokId, faerslur, eyddar) {
    const sb = SB(); if (!sb) throw new Error('Vantar tengingu við gagnagrunn');
    for (const id of (eyddar || [])) {
      if (String(id).startsWith('ny-')) continue;
      const u = await sb.from('thjonustubok_faerslur').update({ eytt: true }).eq('id', id);
      if (u.error) throw u.error;
    }
    for (const r of faerslur) {
      const data = { bok_id: bokId, dags: r.dags || iDag(), lysing: r.lysing || '', kvittun: r.kvittun || '', updated_at: new Date().toISOString() };
      if (r.id && !String(r.id).startsWith('ny-')) {
        const u = await sb.from('thjonustubok_faerslur').update(data).eq('id', r.id);
        if (u.error) throw u.error;
      } else {
        const ins = await sb.from('thjonustubok_faerslur').insert(data).select('id').single();
        if (ins.error) throw ins.error;
        r.id = ins.data.id;
      }
    }
  }

  async function saekjaLeidbeiningu(stodvargerd) {
    const sb = SB(); if (!sb || !stodvargerd || !stodvargerd.trim()) return null;
    try {
      const r = await sb.from('thjonustubok_leidbeiningar').select('*').ilike('stodvargerd', stodvargerd.trim()).maybeSingle();
      if (r.error) return null;
      return r.data || null;
    } catch (_) { return null; }
  }
  async function vistaLeidbeiningu(o) {
    const sb = SB(); if (!sb) throw new Error('Vantar tengingu við gagnagrunn');
    const sv = await sb.from('thjonustubok_leidbeiningar').upsert(o, { onConflict: 'stodvargerd' }).select('id').single();
    if (sv.error) throw sv.error;
    return sv.data.id;
  }

  // ───────── takkinn (prófíll) ─────────
  function takki(fid, teg) {
    const K = KERFI[teg]; if (!K || !+fid) return '';
    return '<button type="button" class="_tb-tk" data-thbok="' + teg + '" data-fid="' + (+fid) + '" title="' +
      esc('Þjónustubók — ' + K.heiti + ' — opna, fylla út og prenta') + '">📘 Þjónustubók · ' + esc(K.stutt) + '</button>';
  }

  function stilar() {
    if (document.getElementById('_tb-stil')) return;
    const N = ':not(#_sm1):not(#_sm2):not(#_sm3):not(#_sm4)';
    const T = 'html body button._tb-tk' + N;
    const M = '#_th-modal ';   // sama íðauðkenni og modal() setur sjálft — sjá 550
    const css = [
      T + '{all:unset;box-sizing:border-box!important;display:inline-flex!important;align-items:center;justify-content:center;width:auto!important;min-width:132px!important;height:26px!important;min-height:26px!important;padding:0 10px!important;margin:3px 0 0!important;border-radius:6px!important;border:1px solid #2c4a63!important;background:linear-gradient(180deg,#eef6fb 0%,#cfe3f0 55%,#aecbdd 100%)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(0,0,0,.14)!important;font:700 11px/1 "IBM Plex Sans",system-ui,sans-serif!important;color:#0f2f44!important;cursor:pointer;white-space:nowrap}',
      T + ':hover{border-color:#1b3a52!important}',
      T + ':focus-visible{outline:2px solid #0f2f44!important;outline-offset:1px}',
      'html[data-viewmode="mobile"] body button._tb-tk' + N + ',body.appmode button._tb-tk' + N + '{height:40px!important;min-height:40px!important;min-width:160px!important;font-size:13px!important}',
      M + '{font:13px "IBM Plex Sans",system-ui,sans-serif;color:#141822}',
      M + '._tb-k{border:1px solid #b9bfca;border-radius:12px;overflow:hidden;margin:0 0 14px;box-shadow:0 6px 16px -8px rgba(10,14,22,.35)}',
      M + '._tb-k>h3{margin:0;padding:11px 16px;font:600 14px/1.2 "IBM Plex Sans",system-ui,sans-serif;color:#f2f4f8;background:linear-gradient(180deg,#3a3d45 0%,#1b1d22 100%);border-bottom:1px solid #000}',
      M + '._tb-in{padding:13px 16px 15px;background:#fff}',
      M + '._tb-g{display:grid;gap:10px;grid-template-columns:repeat(3,minmax(0,1fr))}',
      M + '._tb-g+._tb-g{margin-top:10px}',
      M + '._tb-2{grid-column:span 2}' + M + '._tb-allt{grid-column:1 / -1}',
      M + '._tb-l{display:flex;flex-direction:column;align-items:stretch;min-width:0;font-size:11px;font-weight:700;color:#525b6b}',
      M + '._tb-l input,' + M + '._tb-l select,' + M + '._tb-l textarea{display:block;width:100%;box-sizing:border-box;margin:3px 0 0;padding:9px 11px;min-height:40px;border:1px solid rgba(20,24,34,.16);border-radius:8px;background:#fbfcfd;box-shadow:inset 0 1px 3px rgba(0,0,0,.08);font:400 13px "IBM Plex Sans",system-ui,sans-serif;color:#141822}',
      M + '._tb-l textarea{resize:vertical;line-height:1.5}',
      M + '._tb-hint{margin:8px 0 0;font-size:12px;line-height:1.45;color:#525b6b}',
      M + ' table._tb-tbl{width:100%;border-collapse:collapse;border:1px solid #d8dde6;border-radius:6px;overflow:hidden}',
      M + ' table._tb-tbl th{background:#1b1d22;color:#fff;text-align:left;font-size:10.5px;font-weight:700;letter-spacing:.03em;padding:7px 8px}',
      M + ' table._tb-tbl td{border-top:1px solid #e5e8ee;padding:4px 6px;vertical-align:middle}',
      M + ' table._tb-tbl tbody tr:nth-child(even){background:#f7f8fa}',
      M + ' table._tb-tbl input,' + M + ' table._tb-tbl textarea{width:100%;box-sizing:border-box;border:1px solid #d8dde6;border-radius:5px;padding:6px 7px;font:400 12.5px "IBM Plex Sans",system-ui,sans-serif;background:#fff}',
      M + ' table._tb-tbl textarea{resize:vertical;min-height:34px}',
      M + ' ._tb-rm{border:none;background:#fde8e6;color:#9c2b20;border-radius:5px;width:26px;height:26px;cursor:pointer;font-weight:800}',
      M + ' ._tb-add{margin-top:8px;border:1px dashed #94a3b8;background:#f8fafc;color:#334155;border-radius:7px;padding:7px 12px;cursor:pointer;font:600 12px "IBM Plex Sans",system-ui,sans-serif}',
      M + ' ._tb-leid{background:#fffaf0;border:1px solid #e9d8a6;border-radius:8px;padding:11px 13px}',
      M + ' ._tb-leid h4{margin:0 0 6px;font-size:12.5px;color:#7a5600}',
      M + ' ._tb-leid pre{white-space:pre-wrap;font:400 12.5px/1.55 "IBM Plex Sans",system-ui,sans-serif;margin:0 0 10px;color:#141822}',
      '@media (max-width:700px){' + M + '._tb-g{grid-template-columns:minmax(0,1fr)}' + M + '._tb-2{grid-column:auto}}'
    ].join('\n');
    const st = document.createElement('style'); st.id = '_tb-stil'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // ───────── prentskjal ─────────
  // ÁKVÖRÐUN 21.12.2026 (Agnar, eftir margar umferðir hönnunar með Joker í brunaholf-lotu
  // — Valkostur A/B/C, docs/design-boss/pages/thjonustubok-*mockup.html): þjónustubókin
  // notar EKKI appsins almenna Brunastál-prentkerfi (h.docShell/h.theme — rautt/appelsínugult,
  // Arial). Hún fær SITT EIGIÐ útlit hér, sama navy/appelsínugult/Poppins og samþykkta
  // mockupið, byggt beint sem heilt HTML-skjal og sent óbreytt í h.printDoc(html) (sem tekur
  // hvaða HTML-streng sem er — docShell er AÐEINS einn mögulegur innihaldsgjafi, ekki krafa).
  // Breyttu þessu útliti aldrei í átt að Brunastál aftur nema Agnar biðji sérstaklega um það.
  function prentHtml(fyrirtaeki, bok, faerslur) {
    const h = vf(); if (!h) return '';
    const K = KERFI[Object.keys(KERFI).find(k => KERFI[k].kerfi === bok.kerfi)] || KERFI.brunakerfi;
    const b = h.branding() || {};
    const ku = bok.kerfisupplysingar || {};
    const logo = (b.logo_url || '').trim();
    const stodvar = (ku.stodvar || []).filter(s => s && (s.nr || s.stjornstod || s.slaufur || s.model || s.stadsetning));
    const bunadur = (ku.annar_bunadur || []).filter(x => x && (x.tegund || x.fjoldi || x.ath));
    const NAVY = '#222f47', NAVY_DEEP = '#18213a', ORANGE = '#ff4001', MIST = '#f0f2f7', INK = '#1b2338', MUTED = '#515d78', LINE = '#d5dae6';
    const fTable = (heiti, cols, rows) => !rows.length ? '' :
      '<div class="tb-h">' + esc(heiti) + '</div>' +
      '<table class="tb-tbl"><thead><tr>' + cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const stodvarHtml = fTable('Stöðvar', ['Nr. stöðvar', 'Stjórnstöð/undirstöð', 'Fjöldi slaufa', 'Model heiti', 'Staðsetning'],
      stodvar.map(s => [s.nr, s.stjornstod, s.slaufur, s.model, s.stadsetning]));
    const bunadurHtml = fTable('Annar búnaður', ['Tegund', 'Fjöldi', 'Athugasemdir'], bunadur.map(x => [x.tegund, x.fjoldi, x.ath]));
    const leidHtml = ku._leidbeining ? '<div class="tb-leid">' +
      '<div class="tb-leid-t">Notkunarleiðbeining — ' + esc(ku._leidbeining.stodvargerd || '') + '</div>' +
      (ku._leidbeining.virkja_hnappa ? '<div class="tb-leid-h">Virkja hnappa á stöð</div><div class="tb-leid-p">' + esc(ku._leidbeining.virkja_hnappa) + '</div>' : '') +
      (ku._leidbeining.vidbrogd_eld ? '<div class="tb-leid-h">Viðbrögð við eldástandi</div><div class="tb-leid-p">' + esc(ku._leidbeining.vidbrogd_eld) + '</div>' : '') +
      (ku._leidbeining.vidbrogd_bilun ? '<div class="tb-leid-h">Viðbrögð við bilunarástandi</div><div class="tb-leid-p">' + esc(ku._leidbeining.vidbrogd_bilun) + '</div>' : '') +
      '</div>' : '';
    const auduRadir = Math.max(0, 6 - (faerslur || []).length);
    const faerslurHtml = '<table class="tb-tbl tb-log"><thead><tr><th>Dags.</th><th>Viðvörun / þjónusta</th><th>Kvittun</th></tr></thead><tbody>' +
      (faerslur || []).map(r => '<tr><td>' + esc(dmy(r.dags)) + '</td><td class="tb-wrap">' + esc(r.lysing) + '</td><td>' + esc(r.kvittun) + '</td></tr>').join('') +
      Array.from({ length: auduRadir }).map(() => '<tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>').join('') + '</tbody></table>';
    const headLogo = logo ? '<img src="' + esc(logo) + '" alt="" class="tb-logo">' : '<div class="tb-wordmark">' + esc(b.company_name || 'Brunahólf') + '</div>';
    const SIMI = b.phone || '565 4080', NEYD = '860 8087';   // neyðarnúmer: ekki í branding(), sama fasta gildi og samþykktu PDF-sniðmátin Agnars.
    // ───── Síða 1: forsíðukápa (eins og samþykkt mockup — stórt ÞJÓNUSTUBÓK + raunverulegt heimilisfang úr kerfinu, ekki auð lína) ─────
    const coverHtml = '<div class="sheet tb-page">' +
      '<div class="tb-cover-top">' + headLogo + '<div class="tb-cover-sub">SLÖKKVITÆKI EHF.</div></div>' +
      '<div class="tb-cover-rule"></div>' +
      '<div class="tb-cover-navy">' +
      '<div class="tb-cover-deco"><svg viewBox="0 0 400 480" xmlns="http://www.w3.org/2000/svg"><g stroke="#fff" stroke-width="1.6" fill="none"><rect x="20" y="20" width="200" height="140"/><rect x="240" y="20" width="140" height="90"/><rect x="20" y="180" width="360" height="160"/><line x1="20" y1="360" x2="380" y2="360"/></g></svg></div>' +
      '<div class="tb-cover-h">ÞJÓNUSTUBÓK</div><div class="tb-cover-h2">' + esc(K.heiti) + '</div><div class="tb-cover-hrule"></div>' +
      '<div class="tb-cover-field"><div class="tb-cover-flbl">Heimilisfang</div><div class="tb-cover-flval">' + esc(ku.stadur_kerfis || fyrirtaeki.heimilisfang || '&nbsp;') + '</div></div>' +
      '<div class="tb-cover-bottom"><div class="tb-cover-contacts">' +
      '<div class="tb-cc"><span class="tb-cclbl sim">Sími Brunahólfs</span><span class="tb-ccval">' + esc(SIMI) + '</span></div>' +
      '<div class="tb-ccdiv"></div>' +
      '<div class="tb-cc"><span class="tb-cclbl ney">Neyðarnúmer</span><span class="tb-ccval">' + esc(NEYD) + '</span></div>' +
      '</div><div class="tb-cover-site">brunaholf.is</div></div>' +
      '</div></div>';
    // ───── Síða 2: Athugasemdir (auðar línur + sami tengiliðakassi og á pappírsþjónustubókum í dag) ─────
    const athugHtml = '<div class="sheet tb-page tb-note">' +
      headLogo.replace('tb-logo', 'tb-logo tb-logo-sm') + '<div class="tb-note-h">Athugasemdir</div><div class="tb-note-rule"></div>' +
      '<div class="tb-note-lines">' + Array.from({ length: 9 }).map(() => '<div class="tb-note-ln"></div>').join('') + '</div>' +
      '<div class="tb-note-box"><div class="tb-note-boxt">Brunahólf – ' + esc(K.stutt) + 'þjónusta</div>' +
      '<div class="tb-note-cols"><div><span class="tb-lbl">Sími</span><div class="tb-val">' + esc(SIMI) + '</div></div><div><span class="tb-lbl">Neyðarnúmer</span><div class="tb-val">' + esc(NEYD) + '</div></div></div></div>' +
      '<div class="tb-note-foot"><span>Brunahólf · Slökkvitæki ehf.</span><span>brunaholf.is</span></div>' +
      '</div>';
    const kontaktLina = [b.address1 ? esc(b.address1) + (b.address2 ? ', ' + esc(b.address2) : '') : '', b.phone ? 'Sími ' + esc(b.phone) : '', b.email ? esc(b.email) : '', b.kennitala ? 'kt. ' + esc(b.kennitala) : ''].filter(Boolean).join(' · ');
    const haus = '<div class="tb-badge-row"><div class="tb-badge">ÞJÓNUSTUBÓK · ' + esc(K.heiti.toUpperCase()) + '</div><div class="tb-date">' + esc(dmy(bok.updated_at) || '') + '</div></div>';
    const inner =
      '<div class="tb-block">' +
      '<div class="tb-l">Fyrirtæki</div>' +
      '<div class="tb-v2">' + esc(fyrirtaeki.nafn || '—') + '</div>' +
      '<div class="tb-sub">' + (fyrirtaeki.kennitala ? 'kt. ' + esc(fyrirtaeki.kennitala) : '') + (fyrirtaeki.heimilisfang ? (fyrirtaeki.kennitala ? ' · ' : '') + esc(fyrirtaeki.heimilisfang) : '') + '</div></div>' +
      '<div class="tb-block">' +
      '<div class="tb-l">Kerfisupplýsingar</div>' +
      '<table class="tb-kv"><tbody>' +
      '<tr><td>Þjónustuaðili</td><td><strong>' + esc(ku.thjonustuadili || b.company_name || 'Slökkvitæki ehf') + '</strong>' + (ku.simi1 ? ' · sími ' + esc(ku.simi1) : '') + (ku.simi2 ? ' / ' + esc(ku.simi2) : '') + '</td></tr>' +
      (ku.fjargaesla ? '<tr><td>Fjargæsla</td><td>' + esc(ku.fjargaesla) + '</td></tr>' : '') +
      '<tr><td>Staður kerfis</td><td>' + esc(ku.stadur_kerfis || fyrirtaeki.heimilisfang || '') + '</td></tr>' +
      '</tbody></table></div>' +
      stodvarHtml + bunadurHtml +
      (ku.adrar_upplysingar ? '<div class="tb-frjals">' + esc(ku.adrar_upplysingar) + '</div>' : '') +
      leidHtml +
      '<div class="tb-h" style="margin-top:20px">Þjónustu- og atvikaskrá</div>' +
      '<div class="tb-sub" style="margin-bottom:6px">Orsök allra boða er stjórnstöð kerfisins gerir viðvart um, ástæður þjónustuheimsóknar, staðfesting reglubundins eftirlits og önnur atriði sem varða öryggi kerfisins.</div>' +
      faerslurHtml;
    const html = '<!DOCTYPE html><html lang="is"><head><meta charset="utf-8"><title>' + esc(h.skjalNafn(['Þjónustubók', K.heiti, fyrirtaeki.nafn])) + '</title>' +
      '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
      '<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">' +
      '<style>' +
      ':root{--navy:' + NAVY + ';--navy-deep:' + NAVY_DEEP + ';--orange:' + ORANGE + ';--mist:' + MIST + ';--ink:' + INK + ';--muted:' + MUTED + ';--line:' + LINE + '}' +
      '*{box-sizing:border-box}@page{size:A4;margin:0}html,body{margin:0;background:#8c8678;font-family:"Poppins",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink)}' +
      '.sheet{max-width:184mm;margin:18px auto;background:#fff;padding:0;box-shadow:0 18px 50px -14px rgba(0,0,0,.45)}' +
      // Forsíðukápa + Athugasemdir-síða eru EIGIN full-A4 blöð (eins og samþykkt mockup), hvort með
      // page-break-after svo þau fari hvort á sína prentsíðu; efnis-"sheet"-ið flæðir svo frjálst áfram.
      '.tb-page{width:210mm;min-height:297mm;max-width:none;padding:0;margin:18px auto;display:flex;flex-direction:column}' +
      '.tb-cover-top{padding:16mm 14mm 10mm;text-align:center}.tb-logo{height:62px;width:auto}.tb-wordmark{font-size:30px;font-weight:800;color:var(--navy)}' +
      '.tb-cover-sub{margin-top:8px;font-weight:700;font-size:12px;letter-spacing:.22em;color:var(--navy)}' +
      '.tb-cover-rule{height:5px;background:var(--orange)}' +
      '.tb-cover-navy{position:relative;flex:1;background:linear-gradient(165deg,var(--navy) 0%,var(--navy-deep) 100%);padding:16mm 14mm 10mm;display:flex;flex-direction:column;overflow:hidden}' +
      '.tb-cover-deco{position:absolute;inset:0;opacity:.14;pointer-events:none}.tb-cover-deco svg{position:absolute;right:-6%;top:6%;width:62%;height:70%}' +
      '.tb-cover-h{position:relative;z-index:1;color:#fff;font-weight:800;font-size:32px;letter-spacing:.01em;margin:0}' +
      '.tb-cover-h2{position:relative;z-index:1;color:#dce3f0;font-weight:500;font-size:17px;margin:6px 0 0}' +
      '.tb-cover-hrule{position:relative;z-index:1;width:56px;height:3px;background:var(--orange);margin:14px 0 22px;border-radius:2px}' +
      '.tb-cover-field{position:relative;z-index:1;background:#fff;border-radius:10px;padding:16px 18px 18px;box-shadow:0 10px 26px -12px rgba(0,0,0,.5)}' +
      '.tb-cover-flbl{font-size:12px;font-weight:700;color:var(--navy)}.tb-cover-flval{margin-top:8px;padding-bottom:8px;border-bottom:1px solid #c7cdda;font-size:14px;font-weight:600;color:var(--ink);min-height:1.3em}' +
      '.tb-cover-bottom{position:relative;z-index:1;margin-top:auto}.tb-cover-contacts{display:flex;gap:28px;padding-top:4px}' +
      '.tb-cc{display:flex;flex-direction:column;gap:2px}.tb-cclbl{font-size:10px;font-weight:500}.tb-cclbl.sim{color:#c7cedf}.tb-cclbl.ney{color:var(--orange)}' +
      '.tb-ccval{font-size:18px;font-weight:800;color:#fff}.tb-ccdiv{width:1px;align-self:stretch;background:rgba(255,255,255,.25)}' +
      '.tb-cover-site{margin-top:14px;color:#fff;font-weight:700;font-size:13px}' +
      // tb-page er flex-column (align-items:stretch sjálfgefið) — logóið er beinn flex-liður hér
      // (ólíkt tb-cover-top sem er ekki flex), svo það ÞARF align-self:flex-start annars teygist
      // það út í fulla breidd flex-foreldris og aflagast (sama ljóta "teigt"-vandamál og í mockup-unum).
      '.tb-note{padding:14mm 14mm 12mm}.tb-logo-sm{height:34px;align-self:flex-start}' +
      '.tb-note-h{font-size:20px;font-weight:700;color:var(--navy);margin:12px 0 0}.tb-note-rule{width:44px;height:4px;background:var(--orange);margin:9px 0 24px;border-radius:2px}' +
      '.tb-note-lines{flex:1}.tb-note-ln{height:30px;border-bottom:1px solid var(--line)}' +
      '.tb-note-box{margin-top:18px;background:var(--mist);border-left:4px solid var(--orange);border-radius:0 6px 6px 0;padding:13px 16px}' +
      '.tb-note-boxt{font-weight:700;font-size:12.5px;color:var(--navy);margin-bottom:10px}.tb-note-cols{display:flex;gap:40px}' +
      '.tb-lbl{font-size:10px;color:var(--muted);font-weight:500}.tb-val{font-size:14px;color:var(--navy);font-weight:700;margin-top:2px}' +
      '.tb-note-foot{margin-top:14px;padding-top:10px;border-top:1px solid var(--line);display:flex;justify-content:space-between;font-size:9.5px;color:var(--muted);font-weight:500}' +
      '.tb-badge-row{display:flex;justify-content:space-between;align-items:center;background:var(--navy);padding:9px 12mm}' +
      '.tb-badge{display:inline-block;color:#fff;font-weight:800;font-size:11px;letter-spacing:.08em}' +
      '.tb-date{color:#c7cedf;font-size:11px;font-weight:600}' +
      '.tb-pad{padding:0 12mm}' +
      '.tb-block{padding:10px 12mm;border-bottom:1px solid var(--line)}' +
      '.tb-l{font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}' +
      '.tb-v2{font-size:15px;font-weight:700;margin-top:3px;color:var(--navy)}' +
      '.tb-sub{font-size:11px;color:var(--muted);margin-top:2px}' +
      '.tb-kv{width:100%;margin-top:6px}.tb-kv td{font-size:12.5px;padding:2px 0;vertical-align:top}.tb-kv td:first-child{color:var(--muted);width:150px;font-size:11.5px}' +
      '.tb-h{margin:0 12mm 7px;padding-top:10px;font-size:12px;font-weight:800;color:var(--navy);text-transform:uppercase;letter-spacing:.04em}' +
      '.tb-tbl{width:calc(100% - 24mm);margin:0 12mm 4px;border-collapse:collapse;border:1px solid var(--line);border-radius:4px;overflow:hidden}' +
      '.tb-tbl th{background:var(--navy);color:#fff;text-align:left;font-size:10px;font-weight:700;letter-spacing:.03em;padding:7px 8px}' +
      '.tb-tbl td{border-top:1px solid var(--line);padding:6px 8px;font-size:12px}' +
      '.tb-tbl tbody tr:nth-child(even){background:var(--mist)}.tb-wrap{white-space:pre-wrap}' +
      '.tb-log td{height:26px}' +
      '.tb-frjals{margin:10px 12mm;font-size:12px;white-space:pre-wrap;padding:10px 12px;background:var(--mist);border-left:3px solid var(--orange);border-radius:0 6px 6px 0}' +
      '.tb-leid{margin:10px 12mm;padding:11px 13px;background:#fffaf0;border:1px solid #e9d8a6;border-radius:8px}' +
      '.tb-leid-t{font-weight:800;font-size:12.5px;margin-bottom:6px;color:#7a5600}' +
      '.tb-leid-h{font-size:11.5px;font-weight:700;margin-top:8px}.tb-leid-p{font-size:12px;white-space:pre-wrap}' +
      '.tb-foot{display:flex;justify-content:space-between;padding:10px 12mm 14mm;font-size:9.5px;color:var(--muted);border-top:1px solid var(--line);margin-top:10px}' +
      '.tb-contact{padding:8px 12mm 2px;font-size:10.5px;color:var(--muted);text-align:center}' +
      '.no-print{text-align:center;margin:16px 0}.btn{padding:9px 18px;border-radius:8px;border:none;cursor:pointer;font-size:13px;font-weight:700;background:var(--navy);color:#fff}' +
      '@media print{html,body{background:#fff}.sheet{margin:0;max-width:none;box-shadow:none}.tb-page{break-after:page;margin:0}.no-print{display:none!important}}' +
      '</style></head><body>' +
      coverHtml + athugHtml +
      '<div class="sheet">' +
      haus + inner +
      '<div class="tb-contact">' + kontaktLina + '</div>' +
      '<div class="tb-foot"><span>Brunahólf · Slökkvitæki ehf.</span><span>brunaholf.is</span></div>' +
      '<div class="no-print"><button class="btn" onclick="window.print()">🖨 Prenta / vista PDF</button></div>' +
      '</div></body></html>';
    return html;
  }

  // ───────── ritillinn ─────────
  let opnarNuna = false;
  async function opna(fid, teg) {
    const h = vf(), K = KERFI[teg];
    if (!K) return;
    if (!h) { alert('Grunnform skjala eru ekki hlaðin — endurhladdu síðuna.'); return; }
    if (opnarNuna) return;
    opnarNuna = true;
    let gogn;
    try { gogn = await saekjaBok(fid, teg); }
    catch (e) { opnarNuna = false; alert('Náði ekki í þjónustubókina: ' + ((e && e.message) || e)); return; }
    opnarNuna = false;
    teikna(h, K, gogn);
  }

  function teikna(h, K, gogn) {
    stilar();
    const fyrirtaeki = gogn.fyrirtaeki, bok = gogn.bok;
    const ku = Object.assign({ thjonustuadili: '', simi1: '', simi2: '', fjargaesla: '', stadur_kerfis: fyrirtaeki.heimilisfang || '', stodvar: [], annar_bunadur: [], adrar_upplysingar: '' }, bok.kerfisupplysingar || {});
    if (!ku.stodvar.length) ku.stodvar = [{ nr: '1', stjornstod: '', slaufur: '', model: '', stadsetning: '' }];
    const state = { faerslur: (gogn.faerslur || []).map(r => Object.assign({}, r)), eyddar: [], leidbeining: null };
    if (!state.faerslur.length) state.faerslur.push({ id: nyId(), dags: '', lysing: '', kvittun: '' });

    const txt = (m, id, g, ph, kl, teg2) => '<label class="_tb-l' + (kl ? ' ' + kl : '') + '">' + m + '<input id="' + id + '" type="' + (teg2 || 'text') + '" value="' + esc(g == null ? '' : g) + '" placeholder="' + esc(ph || '') + '"></label>';
    const svaedi = (m, id, g, rows, ph, kl) => '<label class="_tb-l' + (kl ? ' ' + kl : '') + '">' + m + '<textarea id="' + id + '" rows="' + rows + '" placeholder="' + esc(ph || '') + '">' + esc(g || '') + '</textarea></label>';
    const kafli = (heiti, innihald, id) => '<div class="_tb-k"' + (id ? ' id="' + id + '"' : '') + '><h3>' + heiti + '</h3><div class="_tb-in">' + innihald + '</div></div>';

    function stodvarRodHtml(s, i) {
      return '<tr data-i="' + i + '">' +
        '<td style="width:70px"><input data-stf="nr" value="' + esc(s.nr || '') + '"></td>' +
        '<td><input data-stf="stjornstod" value="' + esc(s.stjornstod || '') + '" placeholder="Stjórnstöð / undirstöð"></td>' +
        '<td style="width:90px"><input data-stf="slaufur" value="' + esc(s.slaufur || '') + '" placeholder="Fjöldi slaufa"></td>' +
        '<td><input data-stf="model" value="' + esc(s.model || '') + '" placeholder="Model heiti"></td>' +
        '<td><input data-stf="stadsetning" value="' + esc(s.stadsetning || '') + '" placeholder="Staðsetning"></td>' +
        '<td style="width:30px"><button type="button" class="_tb-rm" data-rm-st="' + i + '" aria-label="Eyða stöð">✕</button></td></tr>';
    }
    function bunadurRodHtml(x, i) {
      return '<tr data-i="' + i + '">' +
        '<td><input data-bnf="tegund" value="' + esc(x.tegund || '') + '" placeholder="Tegund"></td>' +
        '<td style="width:90px"><input data-bnf="fjoldi" value="' + esc(x.fjoldi || '') + '"></td>' +
        '<td><input data-bnf="ath" value="' + esc(x.ath || '') + '" placeholder="Athugasemdir"></td>' +
        '<td style="width:30px"><button type="button" class="_tb-rm" data-rm-bn="' + i + '" aria-label="Eyða línu">✕</button></td></tr>';
    }
    function faerslaRodHtml(r, i) {
      return '<tr data-i="' + i + '">' +
        '<td style="width:120px"><input data-ff="dags" type="date" value="' + esc(r.dags || '') + '"></td>' +
        '<td><textarea data-ff="lysing" rows="1">' + esc(r.lysing || '') + '</textarea></td>' +
        '<td style="width:140px"><input data-ff="kvittun" value="' + esc(r.kvittun || '') + '" placeholder="Hver"></td>' +
        '<td style="width:30px"><button type="button" class="_tb-rm" data-rm-f="' + i + '" aria-label="Eyða línu">✕</button></td></tr>';
    }
    function leidbeiningHtml() {
      const model = (ku.stodvar[0] && ku.stodvar[0].model) || '';
      if (!model.trim()) return '<p class="_tb-hint">Fylltu út „Model heiti" á fyrstu stöðinni hér fyrir ofan til að tengja notkunarleiðbeiningu fyrir þá stöðvargerð.</p>';
      if (state.leidbeining === null) { saekjaLeidbeiningu(model).then(l => { state.leidbeining = l || false; endurteikna(); }); return '<p class="_tb-hint">Leita að leiðbeiningu fyrir „' + esc(model) + '" …</p>'; }
      if (!state.leidbeining) return '<p class="_tb-hint">Engin leiðbeining skráð enn fyrir „' + esc(model) + '".</p>' +
        '<button type="button" class="_tb-add" id="_tb-leid-ny">＋ Bæta við leiðbeiningu fyrir þessa stöðvargerð</button>';
      const l = state.leidbeining;
      return '<div class="_tb-leid"><h4>' + esc(l.stodvargerd) + (l.framleidandi ? ' · ' + esc(l.framleidandi) : '') + '</h4>' +
        (l.virkja_hnappa ? '<b style="font-size:11.5px">Virkja hnappa á stöð</b><pre>' + esc(l.virkja_hnappa) + '</pre>' : '') +
        (l.vidbrogd_eld ? '<b style="font-size:11.5px">Viðbrögð við eldástandi</b><pre>' + esc(l.vidbrogd_eld) + '</pre>' : '') +
        (l.vidbrogd_bilun ? '<b style="font-size:11.5px">Viðbrögð við bilunarástandi</b><pre>' + esc(l.vidbrogd_bilun) + '</pre>' : '') +
        '<button type="button" class="_tb-add" id="_tb-leid-breyta">✎ Breyta leiðbeiningu</button></div>';
    }
    function leidbeiningFormHtml(fyrir) {
      const model = (ku.stodvar[0] && ku.stodvar[0].model) || '';
      const l = fyrir || { stodvargerd: model, framleidandi: '', virkja_hnappa: '', vidbrogd_eld: '', vidbrogd_bilun: '', heimild: '' };
      return '<div class="_tb-g">' + txt('Stöðvargerð', '_tb-l-stod', l.stodvargerd, 't.d. Junior – Global Fire') + txt('Framleiðandi', '_tb-l-fra', l.framleidandi, '') + '</div>' +
        '<div class="_tb-g">' + svaedi('Virkja hnappa á stöð', '_tb-l-virkja', l.virkja_hnappa, 2, '', '_tb-allt') + '</div>' +
        '<div class="_tb-g">' + svaedi('Viðbrögð við eldástandi', '_tb-l-eld', l.vidbrogd_eld, 4, '', '_tb-allt') + '</div>' +
        '<div class="_tb-g">' + svaedi('Viðbrögð við bilunarástandi', '_tb-l-bilun', l.vidbrogd_bilun, 4, '', '_tb-allt') + '</div>' +
        '<div class="_tb-g">' + svaedi('Heimild (hvaðan efnið kemur)', '_tb-l-heimild', l.heimild, 2, 't.d. ljósmynd af bók framleiðanda, dags.', '_tb-allt') + '</div>' +
        '<button type="button" class="_tb-add" id="_tb-leid-vista">💾 Vista leiðbeiningu</button> <button type="button" class="_tb-add" id="_tb-leid-hætta">Hætta við</button>';
    }

    let leidModus = 'syna';
    const body =
      kafli('Fyrirtæki',
        '<div class="_tb-g"><div class="_tb-l">Nafn<div style="margin-top:3px;padding:9px 11px;border:1px solid #e5e8ee;border-radius:8px;background:#f7f8fa;font-weight:700">' + esc(fyrirtaeki.nafn || '—') + '</div></div>' +
        '<div class="_tb-l">Kennitala<div style="margin-top:3px;padding:9px 11px;border:1px solid #e5e8ee;border-radius:8px;background:#f7f8fa">' + esc(fyrirtaeki.kennitala || '—') + '</div></div>' +
        '<div class="_tb-l _tb-2">Heimilisfang<div style="margin-top:3px;padding:9px 11px;border:1px solid #e5e8ee;border-radius:8px;background:#f7f8fa">' + esc(fyrirtaeki.heimilisfang || '—') + '</div></div></div>' +
        '<p class="_tb-hint">Lesið af fyrirtækjaskránni — breytt í „Breyta" á prófílnum, ekki hér.</p>') +
      kafli('Upplýsingar um kerfið',
        '<div class="_tb-g">' + txt('Þjónustuaðili', '_tb-thj', ku.thjonustuadili, 'Slökkvitæki ehf') + txt('Sími', '_tb-s1', ku.simi1, '') + txt('Sími 2', '_tb-s2', ku.simi2, '') + '</div>' +
        '<div class="_tb-g">' + txt('Fjargæsla', '_tb-fg', ku.fjargaesla, '') + txt('Staður kerfis', '_tb-stk', ku.stadur_kerfis, '', '_tb-2') + '</div>' +
        '<div style="margin-top:14px;overflow:auto"><table class="_tb-tbl" id="_tb-stodvar-tbl"><thead><tr><th>Nr. stöðvar</th><th>Stjórnstöð / undirstöð</th><th>Fjöldi slaufa</th><th>Model heiti</th><th>Staðsetning</th><th></th></tr></thead><tbody id="_tb-stodvar-body">' +
          ku.stodvar.map(stodvarRodHtml).join('') + '</tbody></table><button type="button" class="_tb-add" id="_tb-stodvar-add">＋ Bæta við stöð</button></div>' +
        '<div style="margin-top:16px;overflow:auto"><table class="_tb-tbl" id="_tb-bunadur-tbl"><thead><tr><th>Annar búnaður — Tegund</th><th>Fjöldi</th><th>Athugasemdir</th><th></th></tr></thead><tbody id="_tb-bunadur-body">' +
          ku.annar_bunadur.map(bunadurRodHtml).join('') + '</tbody></table><button type="button" class="_tb-add" id="_tb-bunadur-add">＋ Bæta við línu</button></div>' +
        '<div class="_tb-g" style="margin-top:14px">' + svaedi('Aðrar upplýsingar', '_tb-adrar', ku.adrar_upplysingar, 3, '', '_tb-allt') + '</div>') +
      kafli('Notkunarleiðbeining stöðvar', '<div id="_tb-leid-rot">' + leidbeiningHtml() + '</div>', '_tb-leid-k') +
      kafli('Þjónustu- og atvikaskrá',
        '<p class="_tb-hint">Orsök allra boða er stjórnstöð kerfisins gerir viðvart um, ástæður þjónustuheimsóknar, staðfesting reglubundins eftirlits og önnur atriði sem varða öryggi kerfisins.</p>' +
        '<div style="overflow:auto"><table class="_tb-tbl" id="_tb-faerslur-tbl"><thead><tr><th style="width:120px">Dags.</th><th>Viðvörun / þjónusta</th><th style="width:140px">Kvittun</th><th></th></tr></thead><tbody id="_tb-faerslur-body">' +
          state.faerslur.map(faerslaRodHtml).join('') + '</tbody></table><button type="button" class="_tb-add" id="_tb-faerslur-add">＋ Bæta við línu</button></div>');

    // Fótur endurnýtir h.footBtns (_th-cancel/_th-print/_th-save) — SAMA auðkenni og modal() vírar sjálft
    // upp fyrir Loka; eigin "_tb-cancel" id hér væri dautt, nákvæmlega eins og 550 gerir það.
    const foot = h.footBtns;

    const m = h.modal('📘 Þjónustubók — ' + esc(K.heiti), body, foot);
    const ov = m.ov;
    if (window.innerWidth < 700 || document.body.classList.contains('appmode') || document.documentElement.dataset.viewmode === 'mobile') ov.style.paddingBottom = '96px';
    const g = id => ov.querySelector('#' + id);

    function endurteikna() {
      const rot = g('_tb-leid-rot'); if (rot) rot.innerHTML = leidModus === 'breyta' ? leidbeiningFormHtml(state.leidbeining || null) : leidbeiningHtml();
      tengjaLeidbeining();
    }
    function tengjaLeidbeining() {
      const ny = g('_tb-leid-ny'); if (ny) ny.onclick = () => { leidModus = 'breyta'; endurteikna(); };
      const breyta = g('_tb-leid-breyta'); if (breyta) breyta.onclick = () => { leidModus = 'breyta'; endurteikna(); };
      const haetta = g('_tb-leid-hætta'); if (haetta) haetta.onclick = () => { leidModus = 'syna'; endurteikna(); };
      const vista = g('_tb-leid-vista');
      if (vista) vista.onclick = async () => {
        const stod = (g('_tb-l-stod') || {}).value || ''; if (!stod.trim()) { alert('Sláðu inn stöðvargerð (t.d. „Junior – Global Fire").'); return; }
        vista.disabled = true;
        try {
          await vistaLeidbeiningu({ stodvargerd: stod.trim(), framleidandi: (g('_tb-l-fra') || {}).value || '', virkja_hnappa: (g('_tb-l-virkja') || {}).value || '', vidbrogd_eld: (g('_tb-l-eld') || {}).value || '', vidbrogd_bilun: (g('_tb-l-bilun') || {}).value || '', heimild: (g('_tb-l-heimild') || {}).value || '' });
          state.leidbeining = await saekjaLeidbeiningu(stod); leidModus = 'syna'; endurteikna();
          h.toast('✓ Leiðbeining vistuð');
        } catch (e) { alert('Vistun tókst ekki: ' + ((e && e.message) || e)); } finally { vista.disabled = false; }
      };
    }
    tengjaLeidbeining();

    ov.addEventListener('click', e => {
      const rmSt = e.target.closest('[data-rm-st]'); if (rmSt) { ku.stodvar.splice(+rmSt.dataset.rmSt, 1); if (!ku.stodvar.length) ku.stodvar.push({ nr: '1', stjornstod: '', slaufur: '', model: '', stadsetning: '' }); g('_tb-stodvar-body').innerHTML = ku.stodvar.map(stodvarRodHtml).join(''); return; }
      const rmBn = e.target.closest('[data-rm-bn]'); if (rmBn) { ku.annar_bunadur.splice(+rmBn.dataset.rmBn, 1); g('_tb-bunadur-body').innerHTML = ku.annar_bunadur.map(bunadurRodHtml).join(''); return; }
      const rmF = e.target.closest('[data-rm-f]'); if (rmF) { const i = +rmF.dataset.rmF; const row = state.faerslur[i]; if (row && row.id) state.eyddar.push(row.id); state.faerslur.splice(i, 1); if (!state.faerslur.length) state.faerslur.push({ id: nyId(), dags: '', lysing: '', kvittun: '' }); g('_tb-faerslur-body').innerHTML = state.faerslur.map(faerslaRodHtml).join(''); return; }
      if (e.target.id === '_tb-stodvar-add') { ku.stodvar.push({ nr: String(ku.stodvar.length + 1), stjornstod: '', slaufur: '', model: '', stadsetning: '' }); g('_tb-stodvar-body').innerHTML = ku.stodvar.map(stodvarRodHtml).join(''); return; }
      if (e.target.id === '_tb-bunadur-add') { ku.annar_bunadur.push({ tegund: '', fjoldi: '', ath: '' }); g('_tb-bunadur-body').innerHTML = ku.annar_bunadur.map(bunadurRodHtml).join(''); return; }
      if (e.target.id === '_tb-faerslur-add') {
        state.faerslur.push({ id: nyId(), dags: iDag(), lysing: '', kvittun: '' });
        g('_tb-faerslur-body').innerHTML = state.faerslur.map(faerslaRodHtml).join('');
        const rows = g('_tb-faerslur-body').querySelectorAll('tr'); const last = rows[rows.length - 1]; const inp = last && last.querySelector('[data-ff="lysing"]'); if (inp) inp.focus();
        return;
      }
    });
    ov.addEventListener('input', e => {
      const stf = e.target.closest('[data-stf]'); if (stf) { const i = +stf.closest('tr').dataset.i; ku.stodvar[i][stf.dataset.stf] = e.target.value; if (stf.dataset.stf === 'model' && i === 0) { state.leidbeining = null; leidModus = 'syna'; endurteikna(); } return; }
      const bnf = e.target.closest('[data-bnf]'); if (bnf) { const i = +bnf.closest('tr').dataset.i; ku.annar_bunadur[i][bnf.dataset.bnf] = e.target.value; return; }
      const ff = e.target.closest('[data-ff]'); if (ff) { const i = +ff.closest('tr').dataset.i; state.faerslur[i][ff.dataset.ff] = e.target.value; return; }
    });

    function lesaHaus() {
      ku.thjonustuadili = (g('_tb-thj') || {}).value || ''; ku.simi1 = (g('_tb-s1') || {}).value || ''; ku.simi2 = (g('_tb-s2') || {}).value || '';
      ku.fjargaesla = (g('_tb-fg') || {}).value || ''; ku.stadur_kerfis = (g('_tb-stk') || {}).value || ''; ku.adrar_upplysingar = (g('_tb-adrar') || {}).value || '';
      if (state.leidbeining) ku._leidbeining = state.leidbeining;
    }
    g('_th-print').onclick = () => { lesaHaus(); h.printDoc(prentHtml(fyrirtaeki, Object.assign({}, bok, { kerfisupplysingar: ku }), state.faerslur)); };
    g('_th-save').onclick = async () => {
      const btn = g('_th-save'); if (btn.disabled) return; btn.disabled = true;
      try {
        lesaHaus();
        bok.kerfisupplysingar = ku;
        const bokId = await vistaHaus(bok);
        bok.id = bokId;
        await vistaFaerslur(bokId, state.faerslur, state.eyddar);
        state.eyddar = [];
        h.toast('✓ Þjónustubókin vistuð');
      } catch (e) { alert('Vistun tókst ekki: ' + ((e && e.message) || e)); } finally { btn.disabled = false; }
    };
  }

  // ───────── leitarglugginn (listasíður) ─────────
  let leitarOpinn = false;
  async function leita(teg) {
    const h = vf(), K = KERFI[teg];
    if (!K) return;
    if (!h) { alert('Grunnform skjala eru ekki hlaðin — endurhladdu síðuna.'); return; }
    if (leitarOpinn) return; leitarOpinn = true;
    stilar();
    const body = '<label class="_tb-l">Leita að fyrirtæki<input id="_tb-leit-inp" type="text" placeholder="Sláðu inn nafn fyrirtækis" autocomplete="off"></label>' +
      '<div id="_tb-leit-nidur" style="margin-top:10px;max-height:44vh;overflow:auto"></div>';
    const m = h.modal('📘 Opna þjónustubók — ' + esc(K.heiti), body, '<button id="_th-cancel" type="button" style="padding:10px 16px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;font:inherit;font-size:13px;color:#475569">Loka</button>');
    leitarOpinn = false;
    const ov = m.ov;
    const inp = ov.querySelector('#_tb-leit-inp'); const nidur = ov.querySelector('#_tb-leit-nidur');
    let t = null;
    inp.addEventListener('input', () => {
      clearTimeout(t);
      const q = inp.value.trim();
      if (q.length < 2) { nidur.innerHTML = ''; return; }
      t = setTimeout(async () => {
        const sb = SB(); if (!sb) return;
        try {
          const r = await sb.from('fyrirtaeki').select('id,nafn,heimilisfang').ilike('nafn', '%' + q + '%').order('nafn').limit(20);
          if (r.error) { nidur.innerHTML = '<p class="_tb-hint">Leit tókst ekki: ' + esc(r.error.message) + '</p>'; return; }
          const rows = r.data || [];
          nidur.innerHTML = rows.length ? rows.map(x => '<button type="button" class="_tb-leit-row" data-fid="' + x.id + '" style="display:block;width:100%;text-align:left;border:1px solid #e5e8ee;border-radius:8px;padding:8px 11px;margin-top:6px;background:#fff;cursor:pointer;font:inherit"><b>' + esc(x.nafn) + '</b>' + (x.heimilisfang ? '<br><small style="color:#64748b">' + esc(x.heimilisfang) + '</small>' : '') + '</button>').join('') : '<p class="_tb-hint">Ekkert fyrirtæki fannst.</p>';
        } catch (e) { nidur.innerHTML = '<p class="_tb-hint">Leit tókst ekki.</p>'; }
      }, 250);
    });
    nidur.addEventListener('click', e => { const b = e.target.closest('[data-fid]'); if (!b) return; m.close(); opna(+b.dataset.fid, teg); });
    inp.focus();
  }

  // Einn hlustari í gripfasa: smellur á takkann opnar bókina en ekki fyrirtækið undir röðinni.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button[data-thbok]');
    if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    opna(+b.dataset.fid, b.dataset.thbok);
  }, true);

  stilar();
  window.Thjonustubok = { takki, opna, leita, KERFI };
  console.log('[patch-584] Þjónustubók uppsett');
})();
/* === END ÞJÓNUSTUBÓK === */
