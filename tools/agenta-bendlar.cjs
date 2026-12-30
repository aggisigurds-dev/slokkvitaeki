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
 *
 * NÝJASTA ÚTGÁFAN OG GRUNNURINN (24.12.2026): aðaleintak repós er oft á annarri grein eða á eftir (mælt: slokkvitaeki
 * 128 commit, kjarni 277), svo agent las gamla heimaskrá og það sem honum var kennt náði ekki til hans. Bendillinn segir
 * honum því að bera skrána saman við aðalgrein origin fyrst. Hann ber líka SQL-tólið undir nafninu sem það hefur í
 * desktop-lotum (sjá TENGI) og lestrarleið úr skel fyrir agenta sem eiga ekkert SQL-tól.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const MERKI = '<!-- agenta-bendill';
const SYSTUR = ['brunaholf', 'kjarni'];
const SKIPUN = '<!-- skipun-alls-stadar -->';
// Supabase-tengingin á claude.ai: í desktop-lotum heita tólin eftir auðkenni hennar, ekki mcp__supabase__*. Þetta er
// auðkenni tengingar, ekki lykill. Agent fær aðeins tól sem heimaskráin hans telur þegar upp, undir hinu nafninu.
const TENGI = 'mcp__791f9379-5c5f-4ae2-b169-d7927e3740b8__';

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

// Nýjasta útgáfa skránna (slóðir miðaðar við rót repósins) á aðalgrein origin, allar í einu kalli. Aðaleintakið á disknum er oft á annarri grein, og
// kveikjuorð sem agent fékk náðu þess vegna ekki í bendilinn (mælt 25.12.2026). Án git eða greinar: autt, diskurinn ræður.
function nyjastar(rot, grein, skrar) {
  const ut = new Map();
  if (!grein || !skrar.length) return ut;
  try {
    const b = execFileSync('git', ['-C', rot, 'cat-file', '--batch'],
      { input: skrar.map((f) => `${grein}:${f}`).join('\n') + '\n', stdio: ['pipe', 'pipe', 'ignore'], maxBuffer: 64 << 20 });
    let i = 0;
    for (const f of skrar) {
      const lok = b.indexOf(10, i), haus = b.toString('utf8', i, lok).split(' ');
      i = lok + 1;
      if (haus[1] !== 'blob') continue; // „… missing“: skráin er ekki á greininni
      ut.set(f, b.toString('utf8', i, i + Number(haus[2])));
      i += Number(haus[2]) + 1;
    }
  } catch (_) { return new Map(); }
  return ut;
}

// Skrár undir möppu á aðalgrein origin. Nýr agent er kominn á aðalgreinina löngu áður en aðaleintakið á disknum er uppfært
// (mælt 26.12.2026: kjarni 316 commit á eftir), og án þessa fékk hann engan bendil. Án git eða greinar: autt.
function aGrein(rot, grein, mappa) {
  if (!grein) return [];
  try {
    return execFileSync('git', ['-C', rot, '-c', 'core.quotepath=false', 'ls-tree', '-r', '--name-only', grein, '--', mappa],
      { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 << 20 }).toString().split('\n').filter(Boolean);
  } catch (_) { return []; }
}

const aDisk = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir) : []);

function lesa(skra, texti) {
  const txt = (texti ?? fs.readFileSync(skra, 'utf8')).replace(/^﻿/, '').replace(/\r\n/g, '\n');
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
    if (!fs.existsSync(r)) continue;
    const dir = path.join(r, '.claude', 'agents');
    const grein = adalgrein(r);
    const disk = new Set(aDisk(dir));
    const skrar = [...new Set([...disk, ...aGrein(r, grein, '.claude/agents/').map((x) => x.slice('.claude/agents/'.length))])]
      .filter((x) => x.endsWith('.md') && !x.includes('/')).sort();
    const nytt = nyjastar(r, grein, skrar.map((f) => '.claude/agents/' + f));
    for (const f of skrar) {
      const skra = path.resolve(dir, f);
      if (!disk.has(f) && !nytt.has('.claude/agents/' + f)) continue;
      const a = lesa(skra, nytt.get('.claude/agents/' + f));
      if (!a || a.afrit) continue;
      if (!agentar.has(a.nafn)) agentar.set(a.nafn, { fm: a.fm, heim: [] });
      agentar.get(a.nafn).heim.push({ repo: path.basename(path.resolve(r)), skra, rot: path.resolve(r), grein, innan: '.claude/agents/' + f, vantar: !disk.has(f) });
    }
  }
  return agentar;
}

// Skills sem eiga að vera kallanleg sem /<nafn> alls staðar: aðeins þau sem bera SKIPUN-merkið.
function skipanir() {
  const rot = adalrot();
  const m = new Map();
  for (const r of [rot, ...SYSTUR.map((s) => path.join(rot, '..', s))]) {
    if (!fs.existsSync(r)) continue;
    const dir = path.join(r, '.claude', 'skills');
    const grein = adalgrein(r);
    const disk = new Set(aDisk(dir).filter((d) => fs.existsSync(path.join(dir, d, 'SKILL.md'))));
    const til = [...new Set([...disk, ...aGrein(r, grein, '.claude/skills/').map((x) => x.split('/')).filter((x) => x.length === 4 && x[3] === 'SKILL.md').map((x) => x[2])])].sort();
    const nytt = nyjastar(r, grein, til.map((d) => `.claude/skills/${d}/SKILL.md`));
    for (const d of til) {
      const skra = path.resolve(dir, d, 'SKILL.md');
      if (!disk.has(d) && !nytt.has(`.claude/skills/${d}/SKILL.md`)) continue;
      const texti = nytt.get(`.claude/skills/${d}/SKILL.md`) ?? fs.readFileSync(skra, 'utf8');
      if (!texti.includes(SKIPUN)) continue;
      const s = lesa(skra, texti);
      if (s && !m.has(s.nafn)) m.set(s.nafn, { fm: s.fm, skra, repo: path.basename(path.resolve(r)), rot: path.resolve(r), grein, innan: '.claude/skills/' + d, vantar: !disk.has(d) });
    }
  }
  return m;
}

// Sama vörn og hjá agentunum, á allri möppunni: skill vísar oft á verkferli/ og references/ við hliðina á sér.
function nyjastaSkipun(s) {
  if (!s.grein) return [];
  const rot = s.rot.split('\\').join('/');
  return ['', 'Mappan hér að ofan getur verið á eldri útgáfu. Athugaðu það fyrst; skrárnar sem eru taldar upp lestu þá af aðalgreininni '
    + '(óvistuð viðbót í möppunni gildir líka):', '',
  `- \`git -C "${rot}" diff --stat ${s.grein} -- ${s.innan}\``,
  `- \`MSYS_NO_PATHCONV=1 git -C "${rot}" show ${s.grein}:${s.innan}/<skrá>\``];
}

// Heimaskrá sem er aðeins á aðalgreininni: slóð í möppuna fyndi ekkert, svo bendillinn gefur skipunina sem les hana.
const heimalina = (h, skra) => (h.vantar ? `\`MSYS_NO_PATHCONV=1 git -C "${h.rot.split('\\').join('/')}" show ${h.grein}:${skra}\` `
  + '(aðeins á aðalgreininni, mappan á þessari vél er eldri: keyrðu skipunina í Bash í stað Read)' : h.skra);

function skipunarbendill(nafn, s) {
  return [
    '---', s.fm, '---',
    `${MERKI} · skipun · búinn til af slokkvitaeki/tools/agenta-bendlar.cjs · breyttu heimaskránni, aldrei þessari skrá -->`,
    '',
    `Skipunin \`/${nafn}\` á heima í repóinu \`${s.repo}\`. Þessi skrá er bendill: fyrirmælin standa í heimaskránni.`,
    '',
    'Fyrsta verk, á undan öllu öðru: lestu heimaskrána ALLA með Read-tólinu og fylgdu henni. Verkið er textinn sem fylgdi skipuninni.',
    '',
    `- ${heimalina(s, s.innan + '/SKILL.md')}`,
    ...nyjastaSkipun(s),
    '',
    'Slóðir sem heimaskráin nefnir (tools/…, docs/…, netlify/…, ../<önnur skipun>/SKILL.md) eru miðaðar við hana og rót þess repós.',
    'Finnist heimaskráin ekki: segðu það í fyrstu línu svarsins og haltu ekki áfram eftir minni.',
    '',
  ].join('\n');
}

// Aðalgrein origin í repói („origin/master“, „origin/main“) samkvæmt git; null ef hún er óþekkt.
function adalgrein(rot) {
  const git = (...x) => execFileSync('git', ['-C', rot, ...x], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  try { return git('symbolic-ref', '--short', 'refs/remotes/origin/HEAD') || null; } catch (_) { /* origin/HEAD ósett */ }
  for (const g of ['origin/main', 'origin/master']) {
    try { git('rev-parse', '--verify', '--quiet', g); return g; } catch (_) { /* næsta */ }
  }
  return null;
}

// Tólalína bendils: Read er alltaf með, og hvert mcp__supabase__X fær líka nafnið sem það ber í desktop-lotum.
function tolalina(t) {
  const l = t.split(',').map((x) => x.trim()).filter(Boolean);
  if (!l.includes('Read')) l.push('Read');
  for (const x of [...l]) {
    const m = /^mcp__supabase__(\w+)$/i.exec(x);
    if (m && !l.includes(TENGI + m[1])) l.push(TENGI + m[1]);
  }
  return l.join(', ');
}

// Hvernig agentinn fær nýjustu útgáfu heimaskrár sinnar þótt aðaleintakið sé á annarri grein eða á eftir.
function nyjasta(heim) {
  // MSYS_NO_PATHCONV: annars breytir Git Bash „origin/main:.claude/…“ í Windows-slóð og git show fellur.
  const linur = heim.filter((h) => h.grein && !h.vantar).map((h) => {
    const rot = h.rot.split('\\').join('/');
    return `- ${h.repo}: \`git -C "${rot}" diff --stat ${h.grein} -- ${h.innan}\` `
      + `og ef það er ekki tómt \`MSYS_NO_PATHCONV=1 git -C "${rot}" show ${h.grein}:${h.innan}\``;
  });
  if (!linur.length) return [];
  return ['', 'Mappan hér að ofan getur verið á eldri útgáfu. Berðu heimaskrána saman við aðalgreinina áður en þú vinnur eftir '
    + 'henni. Sé munur ræður útgáfan á aðalgreininni, en óvistuð viðbót í möppunni gildir líka:', '', ...linur];
}

// Lestur úr grunninum fyrir agent sem fær ekkert SQL-tól í lotunni. Aðeins GET; táknið kemur úr _sb-preload.cjs.
function grunnlestur() {
  const rot = adalrot();
  return ['', 'Gagnagrunnurinn: hafir þú SQL-tól notar þú það. Annars LESTU hann úr Bash (aðeins GET, mest 1000 raðir í kalli; '
    + 'skrifaðu aldrei út lykil, tákn eða köku). Skiptu um slóðina í lokin:', '', '```bash',
  `cd "${rot.split(path.sep).join('/')}" && node --require ./tools/_sb-preload.cjs -e 'const k=(require("fs").readFileSync("js/config.js","utf8")`
    + `.match(/eyJ[\\w-]+\\.[\\w-]+\\.[\\w-]+|sb_publishable_[\\w-]+/)||[])[0];fetch("https://osfdzskyvisifcwyjkuk.supabase.co/rest/v1/"+process.argv[1],`
    + `{headers:{apikey:k,Authorization:"Bearer "+k}}).then(async r=>console.log(r.status,await r.text()))' "verkefnalisti?select=id,title,status&limit=3"`,
  '```'];
}

function bendill(nafn, a) {
  const fm = a.fm.replace(/^tools:[ \t]*(\S.*)$/m, (l, t) => `tools: ${tolalina(t)}`);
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
    a.heim.map((h) => `- ${h.repo}: ${heimalina(h, h.innan)}`).join('\n'),
    ...nyjasta(a.heim),
    ...grunnlestur(),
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

module.exports = { aGrein, samstilla, bendill, skipunarbendill, tolalina, nyjastar, lesa, TENGI };
