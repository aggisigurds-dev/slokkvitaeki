// Bendlar agentanna (tools/agenta-bendlar.cjs): nýjasta útgáfa heimaskrár, SQL-tól desktop-lota og lestur úr grunninum.
// 24.12.2026: sérfræðingar lásu gamla heimaskrá (aðalmappan 128 commit á eftir) og fengu ekkert SQL-tól.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { bendill, tolalina, TENGI } = require('../tools/agenta-bendlar.cjs');

const heim = (auka) => Object.assign({ repo: 'slokkvitaeki', skra: 'C:\\p\\slokkvitaeki\\.claude\\agents\\x.md',
  rot: 'C:\\p\\slokkvitaeki', grein: 'origin/master', innan: '.claude/agents/x.md' }, auka);
const agent = (tools, h) => ({ fm: 'name: x\ndescription: prófun\ntools: ' + tools, heim: h || [heim()] });

test('mcp__supabase__X fær líka nafnið sem tólið ber í desktop-lotum, en aðeins þau tól sem heimaskráin telur', () => {
  assert.equal(tolalina('Bash, Read, mcp__supabase__execute_sql'),
    `Bash, Read, mcp__supabase__execute_sql, ${TENGI}execute_sql`);
  const bada = tolalina('Read, mcp__Supabase__execute_sql, mcp__supabase__execute_sql');
  assert.equal(bada.split(TENGI + 'execute_sql').length, 2, 'hvert tól aðeins einu sinni');
  assert.equal(tolalina('Bash, Read, Edit'), 'Bash, Read, Edit', 'agent án SQL-tóls fær ekkert nýtt');
  assert.equal(tolalina('Bash, Grep'), 'Bash, Grep, Read', 'Read er alltaf með');
});

test('bendillinn ber heimaskrána saman við aðalgrein origin og lætur hana ráða', () => {
  const t = bendill('x', agent('Bash, Read'));
  assert.match(t, /diff --stat origin\/master -- \.claude\/agents\/x\.md/);
  assert.match(t, /MSYS_NO_PATHCONV=1 git -C "C:\/p\/slokkvitaeki" show origin\/master:\.claude\/agents\/x\.md/);
  assert.match(t, /óvistuð viðbót/);
});

test('hver heimaskrá notar aðalgrein síns repós, og óþekkt aðalgrein fellir ekki bendilinn', () => {
  const t = bendill('x', agent('Bash, Read', [heim(), heim({ repo: 'brunaholf', rot: 'C:\\p\\brunaholf', grein: 'origin/main' })]));
  assert.match(t, /"C:\/p\/brunaholf" show origin\/main:/);
  const an = bendill('x', agent('Bash, Read', [heim({ grein: null })]));
  assert.doesNotMatch(an, /null/);
  assert.match(an, /Þessi skrá er bendill/);
});

test('lestrarleiðin er GET með innskráningu og ber engan lykil', () => {
  const t = bendill('x', agent('Bash, Read'));
  const blokk = /```bash\n([\s\S]*?)\n```/.exec(t)[1];
  assert.match(blokk, /--require \.\/tools\/_sb-preload\.cjs/);
  assert.doesNotMatch(blokk, /method|POST|PATCH|DELETE/);
  assert.doesNotMatch(blokk, /eyJ[A-Za-z0-9_-]{10,}|sb_publishable_[A-Za-z0-9]{6,}/);
  const js = /-e '([\s\S]*?)' "/.exec(blokk)[1];
  assert.doesNotThrow(() => new Function('process', 'require', 'fetch', js));
});

test('lýsing og kveikjuorð koma af aðalgrein origin þótt aðaleintakið sé á eldri grein', (t) => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
  const { nyjastar, lesa } = require('../tools/agenta-bendlar.cjs');
  const rot = fs.mkdtempSync(path.join(os.tmpdir(), 'bendlar-')), dir = path.join(rot, '.claude', 'agents');
  t.after(() => fs.rmSync(rot, { recursive: true, force: true }));
  const git = (...x) => execFileSync('git', ['-C', rot, '-c', 'user.name=p', '-c', 'user.email=p@p', '-c', 'core.autocrlf=false', ...x], { stdio: ['ignore', 'pipe', 'ignore'] });
  const skrifa = (n, d) => fs.writeFileSync(path.join(dir, n), `---\nname: ${n.slice(0, -3)}\ndescription: ${d}\ntools: Read\n---\ntexti þ\n`);
  fs.mkdirSync(dir, { recursive: true }); git('init', '-q');
  skrifa('a.md', 'ný lýsing: milliloft'); skrifa('b.md', 'óbreytt'); git('add', '-A'); git('commit', '-qm', 'nýtt');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  skrifa('a.md', 'gömul lýsing'); skrifa('c.md', 'aðeins á diski');
  const A = '.claude/agents/', n = nyjastar(rot, 'origin/main', [A + 'a.md', A + 'b.md', A + 'c.md']);
  assert.match(lesa(path.join(dir, 'a.md'), n.get(A + 'a.md')).fm, /ný lýsing: milliloft/);
  assert.match(lesa(path.join(dir, 'b.md'), n.get(A + 'b.md')).fm, /óbreytt/);
  assert.equal(n.has(A + 'c.md'), false, 'skrá sem er ekki á greininni kemur af diskinum');
  assert.match(lesa(path.join(dir, 'c.md'), n.get(A + 'c.md')).fm, /aðeins á diski/);
  assert.equal(nyjastar(rot, null, [A + 'a.md']).size, 0);
  assert.equal(nyjastar(rot, 'origin/ekki-til', [A + 'a.md']).size, 0);
});

test('bendill skipunar ber alla möppu skillarinnar saman við aðalgreinina', () => {
  const { skipunarbendill } = require('../tools/agenta-bendlar.cjs');
  const s = { fm: 'name: x\ndescription: p', skra: 'C:\\p\\slokkvitaeki\\.claude\\skills\\x\\SKILL.md', repo: 'slokkvitaeki', rot: 'C:\\p\\slokkvitaeki', grein: 'origin/master', innan: '.claude/skills/x' };
  const t = skipunarbendill('x', s);
  assert.match(t, /git -C "C:\/p\/slokkvitaeki" diff --stat origin\/master -- \.claude\/skills\/x`/);
  assert.match(t, /show origin\/master:\.claude\/skills\/x\/<skrá>/);
  assert.doesNotMatch(skipunarbendill('x', { ...s, grein: null }), /null|diff --stat/);
});

test('agent og skipun sem eru aðeins á aðalgreininni fá bendil sem les þau með git', (t) => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { execFileSync } = require('node:child_process');
  const { aGrein, skipunarbendill } = require('../tools/agenta-bendlar.cjs');
  const rot = fs.mkdtempSync(path.join(os.tmpdir(), 'bendlar-')), dir = path.join(rot, '.claude', 'agents');
  t.after(() => fs.rmSync(rot, { recursive: true, force: true }));
  const git = (...x) => execFileSync('git', ['-C', rot, '-c', 'user.name=p', '-c', 'user.email=p@p', ...x], { stdio: ['ignore', 'pipe', 'ignore'] });
  fs.mkdirSync(dir, { recursive: true }); git('init', '-q');
  fs.writeFileSync(path.join(dir, 'nyr.md'), '---\nname: nyr\n---\n'); git('add', '-A'); git('commit', '-qm', 'nýr');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD'); fs.rmSync(path.join(dir, 'nyr.md'));
  assert.deepEqual(aGrein(rot, 'origin/main', '.claude/agents/'), ['.claude/agents/nyr.md']);
  assert.deepEqual(aGrein(rot, null, '.claude/agents/'), []);
  assert.deepEqual(aGrein(rot, 'origin/ekki-til', '.claude/agents/'), []);

  const b = bendill('x', agent('Bash, Read', [heim({ vantar: true })]));
  assert.match(b, /- slokkvitaeki: `MSYS_NO_PATHCONV=1 git -C "C:\/p\/slokkvitaeki" show origin\/master:\.claude\/agents\/x\.md`/);
  assert.doesNotMatch(b, /diff --stat|C:\\p\\slokkvitaeki\\\.claude/, 'engin slóð í skrá sem er ekki til');
  const s = skipunarbendill('x', { fm: 'name: x', skra: 'C:\\p\\k\\x', repo: 'k', rot: 'C:\\p\\k', grein: 'origin/main', innan: '.claude/skills/x', vantar: true });
  assert.match(s, /show origin\/main:\.claude\/skills\/x\/SKILL\.md`/);
  assert.doesNotMatch(bendill('x', agent('Bash, Read')), /aðeins á aðalgreininni/);
});
