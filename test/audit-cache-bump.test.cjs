/* tools/audit-cache-bump.cjs á gervirepói: stök skrift → RAUTT, búntuð → GULT, nýtt merki → GRÆNT.
 *   node --test test/audit-cache-bump.test.cjs
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { maela, skriftur } = require('../tools/audit-cache-bump.cjs');

const HTML = (a, b, c) => [
  '<script src="/js/stok.js?v=' + a + '"></script>',
  '<script defer src="/js/b1.js?v=' + b + '"></script>',
  '<!-- <script defer src="/js/svaefd.js?v=1"></script> -->',
  '<script defer src="/js/b2.js?v=' + c + '"></script>'
].join('\n') + '\n';

test('hópunin er sú sama og í build-dist: defer-skil gera skrift staka, athugasemdir eru ógagnsæjar', () => {
  assert.deepStrictEqual(skriftur(HTML('a1', 'a1', 'a1')).map((s) => [s.skra, s.stok]),
    [['js/stok.js', true], ['js/b1.js', false], ['js/b2.js', false]]);
});

test('breyting eftir merki: stök RAUTT, búntuð GULT — og nýtt merki GRÆNT', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-bump-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...a) => execFileSync('git', ['-c', 'user.name=prof', '-c', 'user.email=prof@example.invalid', '-c', 'core.autocrlf=false', ...a], { cwd: dir, stdio: 'ignore' });
  const skrifa = (p, s) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); };
  git('init', '-q');
  skrifa('index.html', HTML('a1', 'a1', 'a1'));
  for (const f of ['stok', 'b1', 'b2']) skrifa('js/' + f + '.js', '1;\n');
  git('add', '-A'); git('commit', '-qm', 'upphaf');
  assert.deepStrictEqual([maela(dir).raud.length, maela(dir).gul.length], [0, 0]);

  // óvistuð breyting án nýs merkis
  skrifa('js/stok.js', '2;\n');
  assert.strictEqual(maela(dir).raud.length, 1, 'óvistuð breyting á stakri skrift');

  git('commit', '-qam', 'breyti stakri');
  skrifa('js/b1.js', '2;\n'); git('commit', '-qam', 'breyti búntaðri');
  let r = maela(dir);
  assert.deepStrictEqual([r.raud.length, r.gul.length], [1, 1]);
  assert.match(r.raud[0], /^js\/stok\.js/);
  assert.match(r.gul[0], /^js\/b1\.js/);

  skrifa('index.html', HTML('a2', 'a2', 'a1'));
  assert.deepStrictEqual([maela(dir).raud.length, maela(dir).gul.length], [0, 0], 'nýtt óvistað merki dugar');
  git('commit', '-qam', 'ný merki');
  r = maela(dir);
  assert.deepStrictEqual([r.raud.length, r.gul.length], [0, 0]);
});
