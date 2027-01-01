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
