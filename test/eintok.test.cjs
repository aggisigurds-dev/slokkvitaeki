// tools/eintok.cjs: afrit milli repóa og plugin-eintökin á claude.ai (01.01.2027).
// Plugin-in voru 3–5 mánaða gömul og sögðu öfugt við gildandi reglu, af því ekkert bar þau saman við repóið.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const E = require('../tools/eintok.cjs');
const SKILLS = path.join(__dirname, '..', '.claude', 'skills');

test('afrits- og plugin-merki breyta ekki samanburðinum, en önnur breyting sést', () => {
  const t = '---\nname: x\ndescription: y\n---\n\n# X\ntexti\n';
  for (const lina of ['> ⚠️ **Afrit** — frumrit í ../a/b.md (samstillt 2026-12-17). Breyttu þar.', '> ⚠️ **Plugin-eintak** af `.claude/skills/x/`.']) {
    assert.equal(E.anMerkis(E.medMerki(t, lina)), t);
  }
  const k = (s) => new Map([['SKILL.md', Buffer.from(s)]]);
  assert.deepEqual(E.beraSaman(k(t), k(E.medMerki(t, '> ⚠️ **Afrit** — z'))), []);
  assert.deepEqual(E.beraSaman(k(t), k(t.replace('texti', 'annað'))), ['ólík SKILL.md']);
  assert.deepEqual(E.beraSaman(new Map([...k(t), ['references/a.md', Buffer.from('a')]]), k(t)), ['vantar references/a.md']);
  assert.deepEqual(E.beraSaman(k(t), new Map([...k(t), ['gamalt.md', Buffer.from('a')]])), ['umfram gamalt.md']);
});

test('tilvitnun í texta sem byrjar á > er ekki étin með merkinu', () => {
  const t = '---\nname: x\n---\n> Charlize: lestu fyrst\n\n# X\n';
  assert.equal(E.anMerkis(t), t);
  assert.equal(E.anMerkis(E.medMerki(t, '> ⚠️ **Afrit** — z')), t);
});

test('lýsing lengri en 1024 stafir er stytt við kommu og restin af skránni er óbreytt', () => {
  const ord = Array.from({ length: 200 }, (_, i) => 'kveikjuorð' + i).join(', ');
  for (const haus of [`description: >-\n  Arnold „sér" um: ${ord}.`, `description: Arnold „sér" um: ${ord}.`]) {
    const t = `---\nname: x\n${haus}\ntools: Read\n---\n\n# X\n$& texti\n`;
    const s = E.styttaLysingu(t), m = /^description: (".*")$/m.exec(s);
    const d = JSON.parse(m[1]);
    assert.ok(d.length <= E.LYSING_MEST && d.length > 900, 'lengd ' + d.length);
    assert.match(d, /^Arnold „sér" um: kveikjuorð0, .*kveikjuorð\d+\.$/);
    assert.ok(s.startsWith('---\nname: x\ndescription: "') && s.endsWith('\ntools: Read\n---\n\n# X\n$& texti\n'));
  }
  const stutt = '---\nname: x\ndescription: stutt\n---\nt\n';
  assert.equal(E.styttaLysingu(stutt), stutt);
});

test('arnold: appsorðin víkja fyrst, svo orðin sem spurt er um úti í bæ haldast í lýsingunni', () => {
  const d = JSON.parse(/^description: (".*")$/m.exec(E.pluginKort('arnold', 'HEAD').get('SKILL.md').toString('utf8'))[1]);
  assert.ok(d.length <= E.LYSING_MEST, 'lengd ' + d.length);
  for (const o of ['milliloft', 'EI90', 'lofthæð', 'brunahólf', 'innkeyrsluhurð', 'breyta húsinu', 'neyðarlýsing']) assert.ok(d.includes(o), o);
  assert.ok(!E.lysing(E.pluginKort('charlize', 'HEAD').get('SKILL.md').toString('utf8')).includes('\\'), 'skástrik í lýsingu');
});

// Allt hér á eftir keyrir tólið á gervirepóum í tímabundinni möppu.
const { execFileSync, spawnSync } = require('node:child_process');
function gervirepo(t) {
  const m = fs.mkdtempSync(path.join(os.tmpdir(), 'eintok-repo-'));
  t.after(() => fs.rmSync(m, { recursive: true, force: true }));
  const g = (r, ...a) => execFileSync('git', ['-C', path.join(m, r), '-c', 'user.name=p', '-c', 'user.email=p@p.test', '-c', 'core.autocrlf=false', ...a], { stdio: ['ignore', 'pipe', 'ignore'] });
  const skra = (r, n = 'SKILL.md') => path.join(m, r, '.claude', 'skills', 'verkefnalisti', n);
  const skrifa = (r, texti, n) => { fs.mkdirSync(path.dirname(skra(r, n)), { recursive: true }); fs.writeFileSync(skra(r, n), texti); };
  const vista = (r) => { g(r, 'add', '-A'); g(r, 'commit', '-qm', 'x'); };
  for (const r of ['sl', 'bh']) { fs.mkdirSync(path.join(m, r)); g(r, 'init', '-q'); }
  const allt = (...a) => {
    const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'eintok.cjs'), ...a, '--grein', 'HEAD'], { encoding: 'utf8',
      env: { ...process.env, SL_REPO: path.join(m, 'sl'), BH_REPO: path.join(m, 'bh'), KJ_REPO: path.join(m, 'ekki-til'), CLAUDE_RPM: path.join(m, 'ekki-til') } });
    return { kodi: r.status, lina: (r.stdout.split('\n').find((l) => l.includes('skills/verkefnalisti: slokkvitaeki → brunaholf')) || 'ok').trim(), allt: r.stdout + r.stderr };
  };
  return { m, skra, skrifa, vista, allt, keyra: (...a) => allt(...a, '--adeins', 'verkefnalisti') };
}
const T = (s) => `---\nname: verkefnalisti\ndescription: x\n---\n\n# X\n${s}\n`;

test('gamalt afrit er samstillt, líka með CRLF, og stendur þá í takt', (t) => {
  const G = gervirepo(t);
  G.skrifa('sl', T('eitt')); G.vista('sl');
  G.skrifa('bh', E.medMerki(T('eitt'), '> ⚠️ **Afrit** — z').replace(/\n/g, '\r\n')); G.vista('bh');
  assert.equal(G.keyra().lina, 'ok');
  G.skrifa('sl', T('tvö')); G.vista('sl');
  assert.match(G.keyra().lina, /^ÚRELT/);
  assert.match(G.keyra('--sync').lina, /^SAMSTILLT/);
  assert.match(fs.readFileSync(G.skra('bh'), 'utf8'), /\*\*Afrit\*\*[\s\S]*tvö/);
  assert.equal(G.keyra().lina, 'ok');
});

test('--sync skrifar ALDREI yfir texta sem er aðeins í afritinu, né óvistaða breytingu, né úr óýttu frumriti', (t) => {
  const G = gervirepo(t), efni = () => fs.readFileSync(G.skra('bh'), 'utf8');
  G.skrifa('sl', T('eitt')); G.vista('sl'); G.skrifa('sl', T('tvö')); G.vista('sl');
  G.skrifa('bh', T('eitt\nregla sem er hvergi annars staðar')); G.vista('bh');
  let r = G.keyra('--sync');
  assert.match(r.lina, /^STÖÐVAÐ.*aldrei haft/); assert.equal(r.kodi, 1); assert.match(efni(), /hvergi annars staðar/);
  assert.equal(G.allt('--sync', '--yfir').kodi, 2); assert.match(efni(), /hvergi annars staðar/);   // --yfir aðeins á eitt í einu
  assert.match(G.keyra('--sync', '--yfir').lina, /^SAMSTILLT/);            // eftir lestur
  G.vista('bh'); G.skrifa('sl', T('þrjú')); G.vista('sl');
  G.skrifa('bh', T('tvö\nóvistað'));
  r = G.keyra('--sync', '--yfir');
  assert.match(r.lina, /^STÖÐVAÐ.*óvistuð/); assert.match(efni(), /óvistað/);
  G.skrifa('bh', T('tvö')); G.vista('bh'); G.skrifa('sl', T('fjögur, ekki vistað'));
  r = G.keyra('--sync');
  assert.match(r.lina, /^STÖÐVAÐ.*á eftir að committa/); assert.match(efni(), /tvö/);
});

test('umfram skrá í afriti er hvorki eytt né talin í takt', (t) => {
  const G = gervirepo(t);
  G.skrifa('sl', T('eitt')); G.vista('sl');
  G.skrifa('bh', T('eitt')); G.skrifa('bh', 'gamalt\n', 'gamalt.md'); G.vista('bh');
  for (const a of [[], ['--sync'], []]) { const r = G.keyra(...a); assert.match(r.lina, /^UMFRAM.*gamalt\.md/); assert.equal(r.kodi, 1); }
  assert.ok(fs.existsSync(G.skra('bh', 'gamalt.md')));
});

test('vanti repó, grein eða Claude-forritið er það ÓMÆLT, hvorki hrun né grænt', (t) => {
  const G = gervirepo(t);
  G.skrifa('sl', T('eitt')); G.vista('sl'); fs.rmSync(path.join(G.m, 'bh'), { recursive: true, force: true });
  const r = G.allt();
  assert.match(r.lina, /^ÓMÆLT/); assert.match(r.allt, /Plugin sara: ÓMÆLT/); assert.match(r.allt, /ÓMÆLT +kjarni/);
  assert.notEqual(r.kodi, 0); assert.doesNotMatch(r.allt, /at .*eintok\.cjs:\d+/);
});

test('hvert plugin er smíðað heilt úr frumritinu: skrár, útgáfa og merki', (t) => {
  const m = fs.mkdtempSync(path.join(os.tmpdir(), 'eintok-'));
  t.after(() => fs.rmSync(m, { recursive: true, force: true }));
  for (const nafn of Object.keys(E.PLUGIN)) {
    const r = E.smidaPlugin(nafn, m, 'HEAD');
    const pj = JSON.parse(fs.readFileSync(path.join(r.ut, '.claude-plugin', 'plugin.json'), 'utf8'));
    assert.equal(pj.name, nafn);
    assert.match(pj.version, /^1\.\d{8}\.(0|[1-9]\d{0,3})$/);
    assert.ok(pj.description.length > 40 && pj.description.length <= 480);
    const skill = fs.readFileSync(path.join(r.ut, 'skills', nafn, 'SKILL.md'), 'utf8');
    assert.match(skill, /^---\n[\s\S]*?\n---\n> ⚠️ \*\*Plugin-eintak\*\*/);
    assert.match(skill, new RegExp(`^name: "?${nafn}"?$`, 'm'));
    assert.ok(E.lysing(skill).length > 40);
    assert.ok(!fs.existsSync(path.join(r.ut, 'skills', nafn, 'scripts')) || nafn === 'charlize' || nafn === 'sara');
  }
  assert.throws(() => E.smidaPlugin('sara', m, 'HEAD'), /er til/);
});

test('arnold: hver skrá í references/ og verkferli/ sem forsíðan nefnir er í plugin-eintakinu', () => {
  const kort = E.pluginKort('arnold', 'HEAD');
  const nefndar = [...new Set(kort.get('SKILL.md').toString('utf8').match(/(?<![\w/.])(?:references|verkferli)\/[\w-]+\.(?:md|json)/g))];
  assert.ok(nefndar.length > 20, 'fann aðeins ' + nefndar.length);
  assert.deepEqual(nefndar.filter((f) => !kort.has(f)), []);
  assert.ok(![...kort.keys()].some((f) => f.startsWith('scripts/')));
});

test('enginn lykill, tákn eða lykilorð er í því sem fer upp', () => {
  const LYKILL = /eyJ[A-Za-z0-9_-]{20,}|\bsbp_[a-z0-9]{20,}|\bnfp_[A-Za-z0-9]{20,}|\bgh[pousr]_[A-Za-z0-9]{20,}|AIza[\w-]{30,}|sb_secret_\w+|\bsk-[A-Za-z0-9-]{20,}|hub_user=[^<\s`'"]{12,}/;
  for (const nafn of Object.keys(E.PLUGIN)) for (const [f, b] of E.pluginKort(nafn, 'HEAD')) assert.doesNotMatch(b.toString('utf8'), LYKILL, `${nafn}/${f}`);
});

test('ekkert skill er bæði skráð sem afrit og sem sjálfstæð útgáfa, og frumritin eru til', () => {
  for (const a of E.AFRIT) {
    assert.ok(!E.SER[`${a.teg}/${a.nafn}`], a.nafn);
    assert.ok(!a.til.includes(a.fra), a.nafn);
    if (a.fra !== 'slokkvitaeki') continue;
    assert.ok(fs.existsSync(a.teg === 'agents' ? path.join(SKILLS, '..', 'agents', a.nafn + '.md') : path.join(SKILLS, a.nafn, 'SKILL.md')), a.nafn);
  }
});
