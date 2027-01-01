#!/usr/bin/env node
/* Eintök — sama skill eða agent á fleiri en einum stað á að segja það sama (Agnar 01.01.2027: „passaðu að allt sé ekki að
 * gleymast hér og þar").
 *
 * Mælt 01.01.2027: plugin-eintökin á claude.ai-aðgangi Agnars voru 3–5 mánaða gömul (sara sagði enn að EYÐA tækjum sem
 * eru ekki á blaðinu og rukka 3.000 kr í akstur), átta agenta-afrit í brunaholf voru frá nóvember og verkefnalista-skillið
 * í kjarna frá ágúst. Enginn vörður bar þau saman.
 *
 * ÞRJÁR TEGUNDIR EINTAKA
 *   1. Afrit í öðru repói (taflan AFRIT). Frumritið ræður, afritið er skrifað upp á nýtt.
 *   2. Plugin á claude.ai (taflan PLUGIN): arnold, charlize, sara, skyrsluleit. Smíðað úr frumritinu hér og sent upp með
 *      SavePlugin-tólinu í lotu; Agnar svarar einni spurningu á hvert plugin. Skyndigeymslu appsins er aldrei breytt.
 *   3. Agenta-afritin í kjarna: kjarni/tools/sync-agents.cjs á þau; hér er hann aðeins kallaður til.
 * Nafn sem er í fleiri en einu repói en hvorki í AFRIT né SER er tilkynnt sem ÓSKRÁÐ, svo nýtt tvítak gleymist ekki.
 *
 *   node tools/eintok.cjs                       staða (skrifar ekkert). Exit 0 = allt í takt, 1 = úrelt, stöðvað eða óskráð,
 *                                               3 = ekkert úrelt en eitthvað ÓMÆLT (repó eða Claude-forritið ekki á vélinni)
 *   node tools/eintok.cjs --sync                skrifar afritin í brunaholf og kjarna (vinnutré, ekkert commit). STÖÐVAR á afriti
 *                                               sem er óvistað, hefur texta sem frumritið hefur aldrei haft, eða á óýtt frumrit
 *   --adeins <nafn>                             aðeins afrit þessa skills eða agents
 *   --sync --yfir --adeins <nafn>               skrifar líka yfir afrit með eigin texta: aðeins eftir að munurinn var lesinn
 *   node tools/eintok.cjs --plugin <mappa> [nafn …]   smíðar plugin-möppur, tilbúnar fyrir SavePlugin
 *   --grein HEAD   les frumritin af HEAD í stað aðalgreinar origin (þegar unnið er á grein)
 *   SL_REPO / BH_REPO / KJ_REPO   önnur mappa fyrir repóin (git worktree)
 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync, spawnSync } = require('child_process');

const SL = process.env.SL_REPO || path.resolve(__dirname, '..');
function adalmappa() {          // worktree (slokkvitaeki-wt-…) → mappan sem aðaleintökin eru í
  try {
    const g = execFileSync('git', ['-C', SL, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
    return path.dirname(path.dirname(g));
  } catch (_) { return path.dirname(SL); }
}
const ROT = adalmappa();
const REPO = {
  slokkvitaeki: { dir: SL, grein: 'origin/master' },
  brunaholf: { dir: process.env.BH_REPO || path.join(ROT, 'brunaholf'), grein: 'origin/main' },
  kjarni: { dir: process.env.KJ_REPO || path.join(ROT, 'kjarni'), grein: 'origin/main' },
};

// Frumrit → afrit. `merki: false` = efni frá þriðja aðila, afritað óbreytt án afrits-línu.
const S = 'slokkvitaeki', B = 'brunaholf', K = 'kjarni';
const AFRIT = [
  ...['black-widow', 'captain-america', 'hawkeye', 'logfraedingur', 'natalie', 'odin', 'spider-man', 'tony-stark']
    .map((nafn) => ({ teg: 'agents', nafn, fra: S, til: [B] })),
  { teg: 'skills', nafn: 'slokkvitaeki-layout', fra: S, til: [B, K] },
  { teg: 'skills', nafn: 'verkefnalisti', fra: S, til: [B, K] },
  { teg: 'skills', nafn: 'google-drive', fra: B, til: [K] },
  { teg: 'skills', nafn: 'graphic-design', fra: S, til: [B, K], merki: false },
  ...['ajour-endpoint-capture', 'cowork-doc-sweep', 'mobile-android-design', 'mobile-design', 'sleek-design-mobile-apps']
    .map((nafn) => ({ teg: 'skills', nafn, fra: S, til: [K], merki: false })),
  ...['brief-to-tasks', 'design-brief', 'design-flow', 'design-review', 'design-tokens', 'frontend-design', 'grill-me', 'information-architecture']
    .map((nafn) => ({ teg: 'skills', nafn, fra: S, til: [B], merki: false })),
];

// Sama nafn, VILJANDI ólíkt efni: hvort repó á sína útgáfu. Aldrei skrifað yfir.
const SER = {
  'skills/deploy': 'hvort repó birtir á sinn hátt', 'skills/add-feature': 'plástrar hér, hub-flipar í brunaholf',
  'skills/simahermir': 'brunaholf vísar hingað', 'skills/screenshot-verify': 'hvort repó á sitt tól',
  'agents/joker': 'hub-striginn og Boss-þemað í brunaholf', 'agents/kodafraedingur': 'reglur hubbsins í brunaholf',
  'agents/kunnaskra': 'tvær þekkingarbækur', 'agents/rukkari': 'heimaskráin er í brunaholf, hér er stuttur spegill',
};

// `sleppa`: kveikjuorð sem eiga við appið sjálft og víkja fyrst þegar lýsingin er of löng (annars duttu milliloft, EI90 o.fl. af).
const PLUGIN = {
  arnold: { hluti: ['SKILL.md', 'references/', 'verkferli/'], vantar: '`scripts/` (þarf repóið og þjónustulykil)',
    sleppa: ['skera að húsinu', 'festa útlit', 'teikningagluggi', 'haka við á teikningu', 'púsla teikningum', 'sameina teikningar',
      'staðsetja slökkvitækin', 'Turbo', '3D', '3D-mynd', 'veggjateikning', 'veggir á teikningu', 'Blender'] },
  charlize: { hluti: [''] }, sara: { hluti: [''] }, skyrsluleit: { hluti: [''] },
};
const ADRIR = { 'design-auditor': 'frá þriðja aðila, ekkert frumrit hjá okkur' };   // önnur plugin í My Uploads sem eru látin í friði
const LYSING_MEST = 1024;   // mesta lengd á `description` í skill

const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const einfalda = (b) => (b.includes(0) ? b : Buffer.from(b.toString('utf8').replace(/\r\n/g, '\n')));
const AFRIT_LINA = /^(---\n[\s\S]*?\n---\n)(?:> (?:⚠️ \*\*(?:Afrit|Plugin-eintak)\*\*|AFRIT — frumrit í)[^\n]*\n(?:\n(?=\n))?)/;
const anMerkis = (t) => t.replace(AFRIT_LINA, '$1');
const medMerki = (t, lina) => t.replace(/^(---\n[\s\S]*?\n---\n)/, (m) => m + lina + '\n');
const iDag = () => { const d = new Date(), t = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${t(d.getMonth() + 1)}-${t(d.getDate())}`; };

// Innri slóð → Buffer, eða null ef repóið eða greinin er ekki á vélinni. Allt lesið í EINU git-kalli (eitt kall á skrá tók
// 25 s, mælt 01.01.2027).
const slodI = (teg, nafn, f) => `.claude/${teg}/${nafn}${teg === 'agents' ? '.md' : '/' + f}`;
function frumrit(repo, teg, nafn, grein, velja = () => true) {
  const { dir } = REPO[repo], g = grein || REPO[repo].grein, rot = slodI(teg, nafn, '');
  let listi;
  try { listi = git(dir, 'ls-tree', '-r', '-z', g, rot).toString('utf8'); } catch (_) { return null; }
  const skrar = listi.split('\0').filter(Boolean).map((l) => {
    const [haus, slod] = l.split('\t');
    return { oid: haus.split(' ')[2], f: teg === 'agents' ? 'SKILL.md' : slod.slice(rot.length) };
  }).filter((x) => velja(x.f));
  const m = new Map();
  if (!skrar.length) return m;
  const ut = execFileSync('git', ['-C', dir, 'cat-file', '--batch'], { input: skrar.map((x) => x.oid).join('\n') + '\n', maxBuffer: 1 << 28 });
  let i = 0;
  for (const x of skrar) {                // hver færsla: „<oid> blob <stærð>\n<innihald>\n“
    const nl = ut.indexOf(10, i), n = Number(ut.toString('latin1', i, nl).split(' ')[2]);
    m.set(x.f, einfalda(ut.subarray(nl + 1, nl + 1 + n)));
    i = nl + 2 + n;
  }
  return m;
}
// Hefur frumritið einhvern tímann sagt nákvæmlega þetta? Sé svo er eintakið aðeins gamalt; annars á það texta sem hvergi er til.
function erGomulUtgafa(repo, teg, nafn, f, grein, b) {
  const { dir } = REPO[repo], slod = slodI(teg, nafn, f);
  const sha = git(dir, 'log', '--format=%H', grein || REPO[repo].grein, '--', slod).toString().split('\n').filter(Boolean);
  if (!sha.length) return false;
  const ut = execFileSync('git', ['-C', dir, 'cat-file', '--batch'], { input: sha.map((x) => `${x}:${slod}`).join('\n') + '\n', maxBuffer: 1 << 28 });
  for (let i = 0; i < ut.length;) {
    const nl = ut.indexOf(10, i), haus = ut.toString('utf8', i, nl);
    if (/ missing$/.test(haus)) { i = nl + 1; continue; }
    const n = Number(haus.split(' ').pop());
    if (eins(einfalda(ut.subarray(nl + 1, nl + 1 + n)), b)) return true;
    i = nl + 2 + n;
  }
  return false;
}
// Ástæða til að skrifa EKKI yfir afrit sjálfkrafa (óháð rýni 01.01.2027: --sync eyddi þegjandi texta sem var aðeins í afritinu).
function hindrun(a, til, fra, nu, grein, yfir) {
  for (const [f, b] of fra) {
    const p = stadur(a.fra, a.teg, a.nafn, f);
    if (!fs.existsSync(p)) continue;
    const t = einfalda(fs.readFileSync(p));
    if (!eins(t, b) && !erGomulUtgafa(a.fra, a.teg, a.nafn, f, grein, t)) return `frumritið ${a.fra}/${slodI(a.teg, a.nafn, f)} á eftir að committa, sameina og ýta`;
  }
  if (git(REPO[til].dir, 'status', '--porcelain', '--', slodI(a.teg, a.nafn, '')).toString().trim()) return 'óvistuð breyting á afritinu';
  if (yfir) return '';
  for (const [f, b] of nu) {
    if (fra.has(f) && !eins(fra.get(f), b) && !erGomulUtgafa(a.fra, a.teg, a.nafn, f, grein, b)) return `afritið hefur texta sem frumritið hefur aldrei haft (${f}): lestu muninn, færðu það sem gildir í frumritið, svo --sync --yfir --adeins ${a.nafn}`;
  }
  return '';
}
const stadur = (repo, teg, nafn, f) => path.join(REPO[repo].dir, '.claude', teg, ...(teg === 'agents' ? [nafn + '.md'] : [nafn, ...f.split('/')]));
function adiski(dir, innan = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory()
    ? (e.name === '__pycache__' ? [] : adiski(path.join(dir, e.name), innan + e.name + '/')) : [innan + e.name]));
}
const eins = (a, b) => (a.includes(0) || b.includes(0) ? a.equals(b) : anMerkis(a.toString('utf8')) === anMerkis(b.toString('utf8')));

function beraSaman(fra, til) {            // hvað er ólíkt milli tveggja korta
  const o = [];
  for (const [f, b] of fra) { if (!til.has(f)) o.push('vantar ' + f); else if (!eins(b, til.get(f))) o.push('ólík ' + f); }
  for (const f of til.keys()) if (!fra.has(f)) o.push('umfram ' + f);
  return o;
}

function afritin(grein, skrifa, yfir, adeins) {
  const ut = [];
  for (const a of AFRIT.filter((x) => !adeins || x.nafn === adeins)) {
    const fra = frumrit(a.fra, a.teg, a.nafn, grein);
    for (const til of a.til) {
      if (!fra) { ut.push({ a, til, stada: 'ÓMÆLT', ath: `${a.fra} (${grein || REPO[a.fra].grein}) er ekki á vélinni` }); continue; }
      if (!fs.existsSync(path.join(REPO[til].dir, '.claude'))) { ut.push({ a, til, stada: 'ÓMÆLT', ath: 'repóið er ekki á vélinni' }); continue; }
      if (!fra.size) { ut.push({ a, til, stada: 'VANTAR FRUMRIT', ath: a.fra }); continue; }
      const nu = new Map();
      const skrar = a.teg === 'agents' ? ['SKILL.md'] : [...new Set([...fra.keys(), ...adiski(path.join(REPO[til].dir, '.claude', a.teg, a.nafn))])];
      for (const f of skrar) { const p = stadur(til, a.teg, a.nafn, f); if (fs.existsSync(p)) nu.set(f, einfalda(fs.readFileSync(p))); }
      const munur = beraSaman(fra, nu), umfram = munur.filter((x) => x.startsWith('umfram '));
      if (!munur.length) { ut.push({ a, til, stada: 'ok', ath: '' }); continue; }
      const stopp = hindrun(a, til, fra, nu, grein, yfir);
      if (skrifa && stopp) { ut.push({ a, til, stada: 'STÖÐVAÐ', ath: stopp }); continue; }
      if (skrifa) {
        for (const [f, b] of fra) {
          const p = stadur(til, a.teg, a.nafn, f);
          fs.mkdirSync(path.dirname(p), { recursive: true });
          const slod = `../${a.fra}/.claude/${a.teg}/${a.nafn}${a.teg === 'agents' ? '.md' : '/SKILL.md'}`;
          fs.writeFileSync(p, f === 'SKILL.md' && a.merki !== false
            ? medMerki(anMerkis(b.toString('utf8')), `> ⚠️ **Afrit** — frumrit í ${slod} (samstillt ${iDag()}). Breyttu þar.`) : b);
        }
        // Skrá sem er aðeins í afritinu er aldrei eytt sjálfkrafa.
        ut.push({ a, til, stada: umfram.length ? 'UMFRAM' : 'SAMSTILLT', ath: umfram.length ? umfram.join(', ') + ': lestu skrána, færðu hana í frumritið eða taktu hana út með git rm' : '' });
      } else ut.push({ a, til, stada: umfram.length === munur.length ? 'UMFRAM' : 'ÚRELT', ath: munur.slice(0, 4).join(', ') + (stopp ? ' · ' + stopp : '') });
    }
  }
  return ut;
}

function oskrad(grein) {
  const hvar = {}, omaelt = [];
  for (const r of Object.keys(REPO)) {
    let listi;
    try { listi = git(REPO[r].dir, 'ls-tree', '-r', '-z', '--name-only', grein || REPO[r].grein, '.claude/agents/', '.claude/skills/').toString('utf8'); } catch (_) { omaelt.push(r); continue; }
    for (const f of listi.split('\0')) {
      const h = f.split('/');
      const k = h[1] === 'agents' && h.length === 3 && h[2].endsWith('.md') ? 'agents/' + h[2].slice(0, -3) : h[1] === 'skills' && h[3] === 'SKILL.md' ? 'skills/' + h[2] : null;
      if (k) (hvar[k] = hvar[k] || []).push(r);
    }
  }
  const skrad = new Map(AFRIT.map((a) => [`${a.teg}/${a.nafn}`, new Set([a.fra, ...a.til])]));
  const nofn = Object.entries(hvar).filter(([k, r]) => {
    if (k.startsWith('agents/')) r = r.filter((x) => x !== K);      // sync-agents.cjs á kjarna-afritin
    return r.length > 1 && !SER[k] && !(skrad.has(k) && r.every((x) => skrad.get(k).has(x)));
  }).map(([k, r]) => `${k} (${r.join(', ')})`);
  return { nofn, omaelt };
}

function styttaLysingu(texti, sleppa = []) {   // description lengri en 1024 stafir: fyrst fara orðin í `sleppa`, svo stytt við kommu eða punkt
  const fm = texti.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) return texti;
  const m = fm[1].match(/^description:[ \t]*([\s\S]*?)(?=\n[A-Za-z][\w-]*:|$(?![\s\S]))/m);
  if (!m) return texti;
  let d = m[1].replace(/^[>|][-+]?\s*/, '').replace(/\s*\n\s*/g, ' ').trim();
  if (/^"[\s\S]*"$/.test(d)) { try { d = JSON.parse(d); } catch (_) { /* ekki JSON-strengur */ } }
  if (d.length <= LYSING_MEST) return texti;
  for (const o of sleppa) d = d.replace(`, ${o},`, ',');
  if (d.length > LYSING_MEST) {
    const k = d.slice(0, LYSING_MEST - 1);
    d = k.slice(0, Math.max(k.lastIndexOf(', '), k.lastIndexOf('. '))) + '.';
  }
  return texti.replace(m[0], () => 'description: ' + JSON.stringify(d));
}
const lysing = (texti) => {
  const m = texti.match(/^description:[ \t]*([\s\S]*?)(?=\n[A-Za-z][\w-]*:|\n---)/m);
  let d = (m ? m[1] : '').trim();
  if (/^"[\s\S]*"$/.test(d)) { try { d = JSON.parse(d); } catch (_) { d = d.slice(1, -1); } }
  return d.replace(/^[>|][-+]?\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 480);
};

function pluginKort(nafn, grein) {        // það sem á að vera í plugin-eintakinu, án merkislínu
  const m = new Map(), med = (f) => PLUGIN[nafn].hluti.some((h) => f === h || ((h.endsWith('/') || h === '') && f.startsWith(h)));
  for (const [f, b] of frumrit(S, 'skills', nafn, grein, med) || []) {
    m.set(f, f === 'SKILL.md' ? Buffer.from(styttaLysingu(b.toString('utf8'), PLUGIN[nafn].sleppa)) : b);
  }
  return m;
}
function smidaPlugin(nafn, mappa, grein) {
  const kort = pluginKort(nafn, grein);
  if (!kort.size) throw new Error(`skillið ${nafn} finnst ekki á ${grein || REPO[S].grein}`);
  const ut = path.join(mappa, nafn), sha = git(SL, 'rev-parse', '--short', grein || REPO[S].grein).toString().trim();
  if (fs.existsSync(ut)) throw new Error(`${ut} er til; veldu tóma möppu`);
  const lina = `> ⚠️ **Plugin-eintak** af \`.claude/skills/${nafn}/\` í slokkvitaeki-repóinu (${sha}, ${iDag()}). Sé repóið á vélinni `
    + `(t.d. \`C:\\projects\\slokkvitaeki\`) skaltu lesa skrárnar þar, þær eru nýrri. `
    + (PLUGIN[nafn].vantar ? `Hér vantar ${PLUGIN[nafn].vantar}. ` : '')
    + 'Slóðir í `tools/`, `docs/`, `js/`, `netlify/` og `../` eiga við repóið. Breyttu frumritinu, aldrei þessu eintaki.';
  for (const [f, b] of kort) {
    const p = path.join(ut, 'skills', nafn, ...f.split('/'));
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, f === 'SKILL.md' ? medMerki(b.toString('utf8'), lina) : b);
  }
  const d = new Date();
  fs.mkdirSync(path.join(ut, '.claude-plugin'), { recursive: true });
  fs.writeFileSync(path.join(ut, '.claude-plugin', 'plugin.json'), JSON.stringify({
    name: nafn, version: `1.${iDag().replace(/-/g, '')}.${d.getHours() * 100 + d.getMinutes()}`, description: lysing(kort.get('SKILL.md').toString('utf8')),
  }, null, 2) + '\n');
  return { ut, skrar: kort.size, baeti: [...kort.values()].reduce((a, b) => a + b.length, 0) };
}

function skyndigeymslur() {               // appið sækir plugin-in hingað; aðeins lesið
  const r = process.env.CLAUDE_RPM || path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Claude', 'rpm');
  const ut = [];
  const leita = (d, dypt) => {
    if (!fs.existsSync(d)) return;
    if (fs.existsSync(path.join(d, 'manifest.json'))) { ut.push(d); return; }
    if (dypt < 3) for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) leita(path.join(d, e.name), dypt + 1);
  };
  leita(r, 0);
  return ut;
}
function plugin(grein) {
  const ut = [], geymslur = skyndigeymslur(), onnur = new Set();
  for (const nafn of Object.keys(PLUGIN)) {
    let fannst = false;
    for (const g of geymslur) {
      let listi = [];
      try { listi = JSON.parse(fs.readFileSync(path.join(g, 'manifest.json'), 'utf8')).plugins || []; } catch (_) { /* ólæsilegt yfirlit */ }
      for (const p of listi) if (p.isOwnUpload && !PLUGIN[p.name]) onnur.add(p.name);
      for (const p of listi.filter((x) => x.isOwnUpload && x.name === nafn)) {
        fannst = true;
        const dir = path.join(g, p.id, 'skills', nafn), nu = new Map(adiski(dir).map((f) => [f, einfalda(fs.readFileSync(path.join(dir, ...f.split('/'))))]));
        const kort = pluginKort(nafn, grein);
        if (!kort.size) { ut.push({ nafn, stada: 'ÓMÆLT', ath: 'frumritið er ekki á vélinni' }); continue; }
        const munur = beraSaman(kort, nu);
        ut.push({ nafn, stada: munur.length ? 'ÚRELT' : 'ok', ath: `sent upp ${String(p.updatedAt).slice(0, 10)}${munur.length ? ' · ' + munur.length + ' skrár: ' + munur.slice(0, 3).join(', ') : ''}` });
      }
    }
    if (!fannst) ut.push({ nafn, stada: 'ÓMÆLT', ath: 'finnst ekki í Claude-forritinu á þessari vél' });
  }
  for (const nafn of onnur) ut.push({ nafn, stada: ADRIR[nafn] ? 'ekki okkar' : 'ÓSKRÁÐ', ath: ADRIR[nafn] || 'settu í PLUGIN eða ADRIR í tools/eintok.cjs' });
  return ut;
}

// sync-agents.cjs les aðalmöppurnar á diski, ekki origin. Séu agentarnir þar á eftir, óvistaðir eða óýttir færi rangur texti í kjarna.
function adalmoppurOlikar() {
  return [S, B].filter((r) => {
    try { return !!git(path.join(ROT, r), 'diff', '--name-only', REPO[r].grein, '--', '.claude/agents').toString().trim(); } catch (_) { return true; }
  });
}
function kjarnaAgentar(skrifa) {
  const t = path.join(REPO[K].dir, 'tools', 'sync-agents.cjs');
  if (!fs.existsSync(t)) return { stada: 'ÓMÆLT', ath: 'kjarni er ekki á vélinni' };
  if (skrifa) {
    if (git(REPO[K].dir, 'status', '--porcelain', '--', '.claude/agents').toString().trim()) return { stada: 'STÖÐVAÐ', ath: 'óvistuð breyting í kjarni/.claude/agents' };
    const o = adalmoppurOlikar();
    if (o.length) return { stada: 'STÖÐVAÐ', ath: `agentarnir í aðalmöppu ${o.join(' og ')} eru ekki eins og á GitHub: git pull --ff-only þar fyrst` };
    spawnSync(process.execPath, [t, '--sync'], { encoding: 'utf8' });
  }
  const r = spawnSync(process.execPath, [t, '--check'], { encoding: 'utf8' });
  const rek = (r.stdout || '').split('\n').filter((l) => /^(úrelt|vantar|munaðarlaust|árekstur)\s/.test(l)).map((l) => l.replace(/\s+/g, ' ').trim());
  return { stada: r.status === 0 ? 'ok' : 'ÚRELT', ath: rek.join(' · ') };
}

function saekja() {                       // gamalt origin/master myndi skrifa eldri texta yfir nýrri
  for (const [r, x] of Object.entries(REPO)) {
    if (!fs.existsSync(x.dir)) continue;
    try { execFileSync('git', ['-C', x.dir, 'fetch', '-q', 'origin'], { timeout: 45000, stdio: 'ignore' }); } catch (_) { console.log(`⚠ náði ekki að sækja ${r} af GitHub; miðað er við síðustu sókn`); }
  }
}

function main() {
  const a = process.argv.slice(2), gi = a.indexOf('--grein'), grein = gi >= 0 ? a.splice(gi, 2)[1] : null;
  const yi = a.indexOf('--yfir'), yfir = yi >= 0 && !!a.splice(yi, 1);
  const ai = a.indexOf('--adeins'), adeins = ai >= 0 ? a.splice(ai, 2)[1] : null;
  if (ai >= 0 && !AFRIT.some((x) => x.nafn === adeins)) { console.error(`--adeins ${adeins || ''}: ekki í töflunni AFRIT`); process.exit(2); }
  if (yfir && !adeins) { console.error('--yfir þarf --adeins <nafn>: eitt afrit í einu, eftir lestur'); process.exit(2); }
  if (a.length && !grein && (a[0] === '--plugin' || a[0] === '--sync')) saekja();
  if (a[0] === '--plugin') {
    if (!a[1]) { console.error('vantar möppu: --plugin <mappa> [nafn …]'); process.exit(2); }
    for (const n of a.length > 2 ? a.slice(2) : Object.keys(PLUGIN)) {
      if (!PLUGIN[n]) { console.error(`óþekkt plugin: ${n} (þekkt: ${Object.keys(PLUGIN).join(', ')})`); process.exit(2); }
      const r = smidaPlugin(n, path.resolve(a[1]), grein);
      console.log(`${n}: ${r.skrar} skrár, ${Math.round(r.baeti / 1024)} kB → ${r.ut}`);
    }
    return;
  }
  if (a.length && a[0] !== '--sync') { console.error('þekki ekki rofann ' + a[0]); process.exit(2); }
  const skrifa = a[0] === '--sync', r = afritin(grein, skrifa, yfir, adeins);
  const kj = adeins ? null : kjarnaAgentar(skrifa), pl = adeins ? [] : plugin(grein), os_ = adeins ? { nofn: [], omaelt: [] } : oskrad(grein);
  for (const x of r.filter((x) => x.stada !== 'ok')) console.log(`${x.stada.padEnd(10)} ${x.a.teg}/${x.a.nafn}: ${x.a.fra} → ${x.til}${x.ath ? '  (' + x.ath + ')' : ''}`);
  console.log(`Afrit milli repóa: ${r.filter((x) => x.stada === 'ok' || x.stada === 'SAMSTILLT').length} af ${r.length} í takt`);
  if (kj) console.log(`Agentar í kjarna: ${kj.stada}${kj.ath ? '  (' + kj.ath + ')' : ''}${grein || process.env.BH_REPO || process.env.SL_REPO ? '  (borið við aðalmöppurnar, ekki vinnugreinina)' : ''}`);
  for (const p of pl) console.log(`Plugin ${p.nafn}: ${p.stada}  (${p.ath})`);
  for (const o of os_.nofn) console.log(`ÓSKRÁÐ     ${o}: settu í AFRIT eða SER í tools/eintok.cjs`);
  for (const o of os_.omaelt) console.log(`ÓMÆLT      ${o}: repóið er ekki á vélinni, tvítök þar sjást ekki`);
  if (kj) console.log('Bendlarnir í ~/.claude eru mældir með node tools/agenta-bendlar.cjs');
  const stodur = [...r.map((x) => x.stada), ...(kj ? [kj.stada] : []), ...pl.map((x) => x.stada), ...os_.nofn.map(() => 'ÓSKRÁÐ'), ...os_.omaelt.map(() => 'ÓMÆLT')];
  const vont = ['ÚRELT', 'UMFRAM', 'STÖÐVAÐ', 'VANTAR FRUMRIT', 'ÓSKRÁÐ'];
  process.exit(stodur.some((x) => vont.includes(x)) ? 1 : stodur.includes('ÓMÆLT') ? 3 : 0);
}

module.exports = { AFRIT, SER, PLUGIN, LYSING_MEST, anMerkis, medMerki, styttaLysingu, lysing, beraSaman, pluginKort, smidaPlugin };
if (require.main === module) main();
