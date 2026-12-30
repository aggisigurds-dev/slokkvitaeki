/* Systur-repóið (brunaholf) finnst líka úr git-hliðartré (28.12.2026).
 * Hliðartré liggja í _vinnuskjol/wt/, ekki við hliðina á brunaholf. audit-agentar leitaði aðeins í ../brunaholf og sagði því
 * tíu heilbrigða vísa dauða í hverju hliðartré. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { finnaSystur } = require('../tools/_systur.cjs');

function uppsetning() {
  const rot = fs.mkdtempSync(path.join(os.tmpdir(), 'systur-'));
  const d = (...p) => { const s = path.join(rot, ...p); fs.mkdirSync(s, { recursive: true }); return s; };
  const adal = d('repo', 'slokkvitaeki'), bh = d('repo', 'brunaholf'), tre = d('annad', 'wt', 'sl-x');
  d('repo', 'brunaholf', 'docs');
  const gitdir = d('repo', 'slokkvitaeki', '.git', 'worktrees', 'sl-x');
  fs.writeFileSync(path.join(tre, '.git'), 'gitdir: ' + gitdir.replace(/\\/g, '/') + '\n');
  return { rot, adal, bh, tre, d };
}
const eins = (a, b) => assert.strictEqual(path.resolve(a), path.resolve(b));

test('aðalrepó: systirin við hliðina', () => { const u = uppsetning(); eins(finnaSystur('brunaholf', u.adal, {}), u.bh); });

test('hliðartré: systirin finnst við hlið aðalrepósins', () => { const u = uppsetning(); eins(finnaSystur('brunaholf', u.tre, {}), u.bh); });

test('BRUNAHOLF_ROOT og systir við hlið hliðartrésins ganga fyrir', () => {
  const u = uppsetning();
  const naer = path.dirname(u.d('annad', 'wt', 'brunaholf', 'docs')); eins(finnaSystur('brunaholf', u.tre, {}), naer);
  const env = path.dirname(u.d('env-bh', 'docs')); eins(finnaSystur('brunaholf', u.tre, { BRUNAHOLF_ROOT: env }), env);
});

test('engin systir: skilar ../brunaholf (sem er ekki til), kastar ekki', () => {
  const u = uppsetning(); fs.rmSync(u.bh, { recursive: true });
  eins(finnaSystur('brunaholf', u.tre, {}), path.join(u.tre, '..', 'brunaholf'));
});

test('audit-agentar og agent.cjs nota sömu leit', () => {
  for (const f of ['audit-agentar.cjs', 'agent.cjs']) assert.match(fs.readFileSync(path.join(__dirname, '..', 'tools', f), 'utf8'), /require\('\.\/_systur\.cjs'\)/, f);
});
