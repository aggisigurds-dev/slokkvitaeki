#!/usr/bin/env node
/* Agenta-bendlar — gerir agenta repóanna kallanlega úr hvaða möppu sem lota er ræst í.
 *
 * Claude Code finnur agenta verkefnis aðeins með því að ganga UPP frá ræsimöppu lotunnar. Lota sem er
 * ræst utan repósins sér því bara ~/.claude/agents (mælt 02.12.2026: 3 af 37 sáust og `arnold` féll).
 * Þetta tól skrifar BENDIL fyrir hvern agent þangað: sama nafn, lýsing og tól, en fyrirmælin eru
 * „lestu heimaskrána". Efnið er aldrei afritað, svo ekkert rekur í sundur.
 *
 * SKIPANIR (04.12.2026): skill sem ber línuna `<!-- skipun-alls-stadar -->` í SKILL.md fær líka bendil, í
 * ~/.claude/skills/<nafn>/SKILL.md, svo `/<nafn>` virki úr hvaða möppu sem er (t.d. /landsspitalinn, /krofuyfirlit, /ajour).
 * Í úttakinu bera skipanir skástrik fremst.
 *
 *   node tools/agenta-bendlar.cjs             staða (skrifar ekkert; exit 1 ef eitthvað vantar eða er úrelt)
 *   node tools/agenta-bendlar.cjs --sync      skrifar og uppfærir bendla
 *   node tools/agenta-bendlar.cjs --hreinsa   eyðir eigin bendlum sem eiga ekki lengur heimaskrá
 *   --yfirtaka   með --sync: handgerð skrá með sama nafni fer í ~/.claude/agenta-bendlar-afrit/ og bendill í staðinn
 *   --thogult    ekkert úttak nema eitthvað hafi breyst (fyrir hooka)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const MERKI = '<!-- agenta-bendill';
const SYSTUR = ['brunaholf', 'kjarni'];
const SKIPUN = '<!-- skipun-alls-stadar -->';

// Worktree (slokkvitaeki-wt-…) hverfur þegar lotu lýkur; bendill verður að vísa á aðaleintakið.
function adalrot() {
  const her = path.resolve(__dirname, '..');
  try {
    const g = execFileSync('git', ['-C', her, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (g && path.basename(g) === '.git') return path.resolve(path.dirname(g));
  } catch (_) { /* eldra git eða ekki git: nota möppuna sem tólið liggur í */ }
  return her;
}

function lesa(skra) {
  const txt = fs.readFileSync(skra, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(txt);
  if (!m) return null;
  const nafn = (/^name:\s*["']?([A-Za-z0-9_-]+)["']?\s*$/m.exec(m[1]) || [])[1];
  if (!nafn) return null;
  return { nafn, fm: m[1], afrit: /\*\*Afrit\*\*/.test(txt.slice(m[0].length, m[0].length + 400)) };
}

function heimaskrar() {
  const rot = adalrot();
  const agentar = new Map();
  for (const r of [rot, ...SYSTUR.map((s) => path.join(rot, '..', s))]) {
    const dir = path.join(r, '.claude', 'agents');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
      const skra = path.resolve(dir, f);
      const a = lesa(skra);
      if (!a || a.afrit) continue;
      if (!agentar.has(a.nafn)) agentar.set(a.nafn, { fm: a.fm, heim: [] });
      agentar.get(a.nafn).heim.push({ repo: path.basename(path.resolve(r)), skra });
    }
  }
  return agentar;
}

// Skills sem eiga að vera kallanleg sem /<nafn> alls staðar: aðeins þau sem bera SKIPUN-merkið.
function skipanir() {
  const rot = adalrot();
  const m = new Map();
  for (const r of [rot, ...SYSTUR.map((s) => path.join(rot, '..', s))]) {
    const dir = path.join(r, '.claude', 'skills');
    if (!fs.existsSync(dir)) continue;
    for (const d of fs.readdirSync(dir).sort()) {
      const skra = path.resolve(dir, d, 'SKILL.md');
      if (!fs.existsSync(skra) || !fs.readFileSync(skra, 'utf8').includes(SKIPUN)) continue;
      const s = lesa(skra);
      if (s && !m.has(s.nafn)) m.set(s.nafn, { fm: s.fm, skra, repo: path.basename(path.resolve(r)) });
    }
  }
  return m;
}

function skipunarbendill(nafn, s) {
  return [
    '---', s.fm, '---',
    `${MERKI} · skipun · búinn til af slokkvitaeki/tools/agenta-bendlar.cjs · breyttu heimaskránni, aldrei þessari skrá -->`,
    '',
    `Skipunin \`/${nafn}\` á heima í repóinu \`${s.repo}\`. Þessi skrá er bendill: fyrirmælin standa í heimaskránni.`,
    '',
    'Fyrsta verk, á undan öllu öðru: lestu heimaskrána ALLA með Read-tólinu og fylgdu henni. Verkið er textinn sem fylgdi skipuninni.',
    '',
    `- ${s.skra}`,
    '',
    'Slóðir sem heimaskráin nefnir (tools/…, docs/…, netlify/…, ../<önnur skipun>/SKILL.md) eru miðaðar við hana og rót þess repós.',
    'Finnist heimaskráin ekki: segðu það í fyrstu línu svarsins og haltu ekki áfram eftir minni.',
    '',
  ].join('\n');
}

function bendill(nafn, a) {
  const fm = a.fm.replace(/^tools:[ \t]*(\S.*)$/m, (l, t) => (/\bRead\b/.test(t) ? l : `tools: ${t.trim()}, Read`));
  const lestu = 'Fyrsta verk, á undan öllu öðru: lestu heimaskrána ALLA með Read-tólinu og fylgdu henni sem þínum eigin '
    + 'fyrirmælum (persóna, reglur, rútínur, mörk).';
  const margar = ' Agentinn á heimaskrá í fleiri en einu repói: lestu þá sem á við repóið sem verkið snýst um, og allar ef það er óljóst.';
  return [
    '---', fm, '---',
    `${MERKI} · búinn til af slokkvitaeki/tools/agenta-bendlar.cjs · breyttu heimaskránni, aldrei þessari skrá -->`,
    '',
    `Þú ert agentinn \`${nafn}\`. Þessi skrá er bendill: fyrirmæli þín standa í heimaskránni.`,
    '',
    lestu + (a.heim.length > 1 ? margar : ''),
    '',
    a.heim.map((h) => `- ${h.repo}: ${h.skra}`).join('\n'),
    '',
    'Slóðir sem heimaskráin nefnir (tools/…, docs/…, js/…) eru miðaðar við rót þess repós; keyrðu skipanir þaðan.',
    'Finnist heimaskráin ekki: segðu það í fyrstu línu svarsins og haltu ekki áfram eftir minni.',
    '',
  ].join('\n');
}

function samstilla({ skrifa = false, hreinsa = false, yfirtaka = false } = {}) {
  const cfg = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  const mark = path.join(cfg, 'agents');
  const heim = heimaskrar();
  if (!heim.size) throw new Error('engin heimaskrá fannst — ekkert gert');
  const st = { ok: [], nytt: [], uppfaert: [], vantar: [], urelt: [], handgert: [], munadarlaust: [], eytt: [] };
  if (skrifa) fs.mkdirSync(mark, { recursive: true });
  for (const [nafn, a] of heim) {
    const p = path.join(mark, nafn + '.md');
    const vil = bendill(nafn, a);
    const er = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (er === vil) { st.ok.push(nafn); continue; }
    if (er !== null && !er.includes(MERKI)) {
      if (!(skrifa && yfirtaka)) { st.handgert.push(nafn); continue; }
      const afr = path.join(cfg, 'agenta-bendlar-afrit');
      fs.mkdirSync(afr, { recursive: true });
      fs.copyFileSync(p, path.join(afr, nafn + '.md'));
    }
    if (!skrifa) { (er === null ? st.vantar : st.urelt).push(nafn); continue; }
    fs.writeFileSync(p, vil);
    (er === null ? st.nytt : st.uppfaert).push(nafn);
  }
  if (fs.existsSync(mark)) {
    for (const f of fs.readdirSync(mark).filter((x) => x.endsWith('.md'))) {
      const nafn = f.slice(0, -3);
      const p = path.join(mark, f);
      if (heim.has(nafn) || !fs.readFileSync(p, 'utf8').includes(MERKI)) continue;
      if (hreinsa) { fs.unlinkSync(p); st.eytt.push(nafn); } else st.munadarlaust.push(nafn);
    }
  }
  // Skipanir: sama regla og um agenta, en skill er mappa með SKILL.md.
  const sk = skipanir();
  const skmark = path.join(cfg, 'skills');
  for (const [nafn, s] of sk) {
    const p = path.join(skmark, nafn, 'SKILL.md');
    const vil = skipunarbendill(nafn, s);
    const er = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (er === vil) { st.ok.push('/' + nafn); continue; }
    if (er !== null && !er.includes(MERKI)) {
      if (!(skrifa && yfirtaka)) { st.handgert.push('/' + nafn); continue; }
      const afr = path.join(cfg, 'agenta-bendlar-afrit', 'skills', nafn);
      fs.mkdirSync(afr, { recursive: true });
      fs.copyFileSync(p, path.join(afr, 'SKILL.md'));
    }
    if (!skrifa) { (er === null ? st.vantar : st.urelt).push('/' + nafn); continue; }
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, vil);
    (er === null ? st.nytt : st.uppfaert).push('/' + nafn);
  }
  if (fs.existsSync(skmark)) {
    for (const d of fs.readdirSync(skmark)) {
      const p = path.join(skmark, d, 'SKILL.md');
      if (sk.has(d) || !fs.existsSync(p) || !fs.readFileSync(p, 'utf8').includes(MERKI)) continue;
      if (!hreinsa) { st.munadarlaust.push('/' + d); continue; }
      fs.unlinkSync(p);
      try { fs.rmdirSync(path.dirname(p)); } catch (_) { /* annað í möppunni: látið vera */ }
      st.eytt.push('/' + d);
    }
  }
  return { mark, fjoldi: heim.size, skipanir: sk.size, st };
}

if (require.main === module) {
  const arg = process.argv.slice(2);
  const thogult = arg.includes('--thogult');
  const skrifa = arg.includes('--sync');
  let r;
  try {
    r = samstilla({ skrifa, hreinsa: arg.includes('--hreinsa'), yfirtaka: arg.includes('--yfirtaka') });
  } catch (e) {
    if (!thogult) console.error('agenta-bendlar: ' + e.message);
    process.exit(thogult ? 0 : 2);
  }
  const { st } = r;
  const lina = (heiti, l, nofn = true) => (l.length ? `  ${heiti}: ${l.length}${nofn ? ' (' + l.join(', ') + ')' : ''}` : null);
  if (!thogult || st.nytt.length + st.uppfaert.length + st.eytt.length) {
    console.log([
      `Agenta-bendlar → ${r.mark} (${r.fjoldi} agentar með heimaskrá, ${r.skipanir} skipanir)`,
      lina('í lagi', st.ok, false), lina('nýir', st.nytt), lina('uppfærðir', st.uppfaert), lina('vantar', st.vantar),
      lina('úreltir', st.urelt), lina('handgerðir, ósnertir', st.handgert), lina('munaðarlausir', st.munadarlaust),
      lina('eytt', st.eytt),
    ].filter(Boolean).join('\n'));
  }
  process.exit(!skrifa && (st.vantar.length || st.urelt.length || st.munadarlaust.length) ? 1 : 0);
}

module.exports = { samstilla };
