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
