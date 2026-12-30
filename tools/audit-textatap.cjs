#!/usr/bin/env node
/* Öryggisnet — TEXTI MÁ ALDREI TÝNAST (Agnar, 09.09.2026):
 *   „það þarf að fara yfir allar síðurnar, page, undirflokka.
 *    enginn texti má nokkurntíma tínast"
 *
 * Tveir raunverulegir gallar sama dag týndu texta sem notandinn hafði slegið
 * inn. Hvorugur gaf villu; báðir litu út fyrir að virka. Þessi vörður er til
 * svo hvorugur geti laumast inn aftur.
 *
 * ── A. ÓSKILGREINT `SB` Í VISTUNARKALLI ───────────────────────────────────
 * `js/patches/175-rekstrarfelog.js` kallaði `SB.from('fyrirtaeki').update(...)`
 * í scope-i þar sem `SB` var hvergi lýst — einu `SB`-lýsingarnar í skránni voru
 * viðfangsnöfn og breytur inni í SYSTKINAFÖLLUM. Skráin er í strict-ham, svo
 * hvert kall kastaði ReferenceError sem lenti beint í `catch { console.warn }`.
 * Ferðanótan á rekstrarfélögum fór ALDREI í gagnagrunninn — og enginn sá það,
 * því textinn stóð á skjánum þar til síðan var endurteiknuð.
 *
 * ── B. MJÓ FYRIRSPURN SKRIFAR YFIR BREIÐAN LISTA ──────────────────────────
 * `js/patches/114-unified-pos-search.js` sótti 10 súlur úr `fyrirtaeki` og gerði
 * `Companies.list = fy`. `Companies.load()` sækir `select('*')` — 32 súlur.
 * Eftir harða endurhleðslu vann forsóknin kapphlaupið, svo `c.banner_note` var
 * `undefined` þegar spjaldið teiknaðist og athugasemdin birtist TÓM þótt hún
 * stæði óhreyfð í grunninum. Sama gilti um plan_note, review_note, ovisst o.fl.
 * Ekkert eyddist — það SÁST bara ekki, sem er jafn dýrt.
 *
 * Báðar prófanir eru STATÍSKAR (enginn gagnagrunnur, ekkert net) og keyra á
 * sekúndubroti. GRUNNLÍNA = 0 í báðum: hvert nýtt tilvik er raunveruleg
 * afturför og á að lagast áður en ýtt er.
 */
const fs = require('fs');
const path = require('path');

const ROT = path.join(__dirname, '..');
const MOPPUR = ['js', 'js/patches'];

function jsSkrar() {
  const ut = [];
  for (const m of MOPPUR) {
    const d = path.join(ROT, m);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (!f.endsWith('.js')) continue;
      const p = path.join(d, f);
      if (fs.statSync(p).isFile()) ut.push(path.join(m, f).replace(/\\/g, '/'));
    }
  }
  return ut;
}

// Fjarlægir strengi, sniðmát, regex-líkindi og athugasemdir svo svigatalning og
// leit að nöfnum lendi ekki í texta. Gróft en nógu nákvæmt fyrir þessar skrár —
// og villur í átt að ÖRYGGI: strengur sem hverfur getur ekki búið til falskt hak.
function hreinsa(linur) {
  const ut = [];
  let iBlokk = false;
  for (let l of linur) {
    if (iBlokk) { const e = l.indexOf('*/'); if (e < 0) { ut.push(''); continue; } l = l.slice(e + 2); iBlokk = false; }
    let b = l.indexOf('/*');
    while (b >= 0) {
      const e = l.indexOf('*/', b + 2);
      if (e < 0) { l = l.slice(0, b); iBlokk = true; break; }
      l = l.slice(0, b) + l.slice(e + 2); b = l.indexOf('/*');
    }
    l = l.replace(/\\./g, '')
         .replace(/'(?:[^'\\]|\\.)*'/g, "''")
         .replace(/"(?:[^"\\]|\\.)*"/g, '""')
         .replace(/`(?:[^`\\]|\\.)*`/g, '``');
    const c = l.indexOf('//');
    if (c >= 0) l = l.slice(0, c);
    ut.push(l);
  }
  return ut;
}

// ── A ─────────────────────────────────────────────────────────────────────
// Fyrir hvert `<nafn>.from(` finnum við hvort `<nafn>` sé í gildi þar.
//
// `var` og viðföng gilda í FALLINU, `let`/`const`/`catch` í BLOKKINNI. Skráin er lesin tákn fyrir tákn og haldið
// er utan um stafla af opnum föllum; fall fer af staflanum þegar slaufusvigi LÍKAMANS lokast.
//
// 24.12.2026: áður var lesið línu fyrir línu og lokað fall stóð áfram á staflanum þar til næsta fall opnaðist. `var SB`
// sem kom á eftir innra falli (175 getBruIndex: `function rec(id){…}` og svo `var SB=…`) skráðist þá á DAUÐA fallið og
// hvarf með því, og vörðurinn sagði réttan kóða bilaðan. 175-gallinn sjálfur (09.09.2026, lýsingarnar í SYSTKINA-föllum)
// sést áfram: systkinið er farið af staflanum þegar kallið kemur. Próf: test/vordur-textatap.test.cjs.
const NOFN = ['SB', 'sb'];
const EKKI_ADFERD = new Set(['if', 'for', 'while', 'switch', 'catch', 'with', 'function', 'return', 'await', 'typeof']);

function oskilgreindITexta(texti) {
  const hrar = texti.split(/\r?\n/);
  const t = hreinsa(hrar).join('\n');
  const gloss = new Set();                       // window.SB = ... → hnattrænt
  for (const m of t.matchAll(/window\.(SB|sb)\s*=/g)) gloss.add(m[1]);

  const lokaSviga = (i) => { let d = 0; for (; i < t.length; i++) { if (t[i] === '(') d++; else if (t[i] === ')' && !--d) return i; } return t.length; };
  const opnaSviga = (i) => { let d = 0; for (; i >= 0; i--) { if (t[i] === ')') d++; else if (t[i] === '(' && !--d) return i; } return 0; };
  const nofnI = (vidfong) => new Set(NOFN.filter((n) => new RegExp('(?:^|[^\\w.$])' + n + '(?![\\w$])').test(vidfong)));

  // likami: 0 = beðið eftir `{` líkamans · 1 = líkaminn opinn · -1 = ör-fall án slaufusviga (gildir út setninguna)
  const foll = [{ dypt: -1, likami: 1, vars: new Set() }];
  const blokk = [];                              // { nafn, dypt } — let/const/catch
  const brot = [];
  let dypt = 0, m;
  const TAKN = /\bfunction\b|=>|[{};]|\bvar\s+(?:SB|sb)\b|\b(?:let|const)\s+(?:SB|sb)\b|\bcatch\s*\(\s*(?:SB|sb)\s*\)|(?<![\w.$])(?:SB|sb)\s*\.\s*from\s*\(|(?<![\w.$])[A-Za-z_$][\w$]*(?=\s*\([^(){}]*\)\s*\{)/g;
  while ((m = TAKN.exec(t))) {
    const k = m[0];
    const nafn = (k.match(/\b(SB|sb)\b/) || [])[1];
    if (k === 'function') {
      const o = t.indexOf('(', m.index); if (o < 0) continue;
      const l = lokaSviga(o);
      foll.push({ dypt, likami: 0, vars: nofnI(t.slice(o, l + 1)) });
      TAKN.lastIndex = l + 1;                    // afbyggð viðföng ({ a, sb }) eru ekki líkaminn
    } else if (k === '=>') {
      let e = m.index - 1; while (e >= 0 && /\s/.test(t[e])) e--;
      const vidfong = t[e] === ')' ? t.slice(opnaSviga(e), e + 1) : (t.slice(0, e + 1).match(/[\w$]+$/) || [''])[0];
      foll.push({ dypt, likami: /^\s*\{/.test(t.slice(m.index + 2, m.index + 60)) ? 0 : -1, vars: nofnI(vidfong) });
    } else if (k === '{') {
      const f = foll[foll.length - 1]; if (f.likami === 0) f.likami = 1;
      dypt++;
    } else if (k === '}') {
      dypt--;
      while (blokk.length && blokk[blokk.length - 1].dypt > dypt) blokk.pop();
      while (foll.length > 1 && (foll[foll.length - 1].dypt > dypt || (foll[foll.length - 1].dypt === dypt && foll[foll.length - 1].likami === 1))) foll.pop();
    } else if (k === ';') {
      while (foll.length > 1 && foll[foll.length - 1].likami === -1 && foll[foll.length - 1].dypt >= dypt) foll.pop();
    } else if (/^var\b/.test(k)) {
      for (let i = foll.length - 1; i >= 0; i--) if (foll[i].likami === 1) { foll[i].vars.add(nafn); break; }
    } else if (/^(?:let|const)\b/.test(k)) {
      blokk.push({ nafn, dypt });
    } else if (/^catch\b/.test(k)) {
      blokk.push({ nafn, dypt });
    } else if (/from\s*\($/.test(k)) {
      if (gloss.has(nafn) || blokk.some((v) => v.nafn === nafn) || foll.some((f) => f.vars.has(nafn))) continue;
      const lina = t.slice(0, m.index).split('\n').length;
      brot.push({ lina, texti: hrar[lina - 1].trim().slice(0, 96) });
    } else if (!EKKI_ADFERD.has(k)) {            // aðferð í hlut: `saekja(sb) { … }`
      const o = t.indexOf('(', m.index), l = lokaSviga(o);
      foll.push({ dypt, likami: 0, vars: nofnI(t.slice(o, l + 1)) });
      TAKN.lastIndex = l + 1;
    }
  }
  return brot;
}
const oskilgreindKoll = (skra) => oskilgreindITexta(fs.readFileSync(path.join(ROT, skra), 'utf8'));

// ── B ─────────────────────────────────────────────────────────────────────
// Skrá sem BÆÐI sækir fyrirtaeki/vidskiptavinir með TALDAR súlur OG skrifar
// beint í sameiginlega listann er grunsamleg. Sameining (Object.assign) telst
// lækning: þá geta breiðu súlurnar ekki horfið.
const LISTAR = [
  { eign: /\bCompanies\.list\s*=/, tafla: 'fyrirtaeki' },
  { eign: /\bVidskiptavinir\.list\s*=/, tafla: 'vidskiptavinir' },
];

function mjottYfirBreitt(skra) {
  const texti = fs.readFileSync(path.join(ROT, skra), 'utf8');
  const brot = [];
  for (const { eign, tafla } of LISTAR) {
    if (!eign.test(texti)) continue;
    // Úthreinsun: `.filter(` skilar mjórri RÖÐ, ekki mjórri SÚLU — það er eyðing.
    const eignir = texti.split(/\r?\n/)
      .map((l, i) => ({ l, i }))
      .filter(x => eign.test(x.l) && !/\.filter\s*\(/.test(x.l));
    if (!eignir.length) continue;
    const rx = new RegExp("from\\(\\s*['\"]" + tafla + "['\"]\\s*\\)\\s*[\\s\\S]{0,40}?\\.select\\(\\s*['\"]([^'\"]*)['\"]", 'g');
    let m;
    while ((m = rx.exec(texti))) {
      const sulur = m[1].trim();
      if (sulur === '*') continue;                       // breitt — í lagi
      if (/Object\.assign/.test(texti)) continue;        // sameinar — í lagi
      // Staks-röð uppfletting getur ekki mjókkað listann — hún fyllir hann aldrei.
      // (Fyrsta útgáfa flaggaði þremur slíkum í 00-legacy ranglega.)
      const hali = texti.slice(m.index, m.index + 260);
      if (/\.(?:eq|maybeSingle|single|limit|gte|lte|gt|lt|in|or|ilike|like|neq)\s*\(/.test(hali) && !/\.order\s*\(|fetchAll/.test(hali)) continue;
      brot.push({
        lina: texti.slice(0, m.index).split(/\r?\n/).length,
        tafla,
        sulur: sulur.split(',').length,
        texti: sulur.slice(0, 70),
      });
    }
  }
  return brot;
}

module.exports = { oskilgreindITexta };
if (require.main !== module) return;

// ── Keyrsla ───────────────────────────────────────────────────────────────
const skrar = jsSkrar();
const aBrot = [];
const bBrot = [];
for (const s of skrar) {
  try {
    oskilgreindKoll(s).forEach(x => aBrot.push({ skra: s, ...x }));
    mjottYfirBreitt(s).forEach(x => bBrot.push({ skra: s, ...x }));
  } catch (e) {
    console.error('Gat ekki lesið ' + s + ': ' + e.message);
  }
}

if (aBrot.length) {
  console.log('\nA. ÓSKILGREINT SB/sb Í .from()-KALLI — kastar ReferenceError í strict-ham:');
  aBrot.forEach(b => console.log('   ' + b.skra + ':' + b.lina + '  ' + b.texti));
}
if (bBrot.length) {
  console.log('\nB. MJÓ FYRIRSPURN SKRIFAR YFIR SAMEIGINLEGAN LISTA — súlur hverfa úr minni:');
  bBrot.forEach(b => console.log('   ' + b.skra + ':' + b.lina + '  ' + b.tafla + ' með aðeins ' + b.sulur + ' súlur: ' + b.texti));
}

const alls = aBrot.length + bBrot.length;
if (alls) {
  console.log('\n❌ TEXTATAP MÖGULEGT — ' + alls + ' tilvik (grunnlína 0). Sjá skýringar efst í tools/audit-textatap.cjs.');
  process.exit(1);
}
console.log('✅ GRÆNT textatap: ' + skrar.length + ' skrár — ekkert óskilgreint SB í .from(), enginn mjór listi yfir breiðan.');
