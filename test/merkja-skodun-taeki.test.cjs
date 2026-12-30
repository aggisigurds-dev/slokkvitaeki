// Próf: „Merkja skoðun“ á fyrirtækjaprófílnum (00-legacy) — verkefni 9c190ea1.
//   node --test test/merkja-skodun-taeki.test.cjs
// Það sem má ALDREI bila: takkinn setur aðeins skoðunardagsetningar, á tæki þessa staðar sem eru í notkun.
//   · úrelt, ónýt og tæki í geymslu lifna ekki við og staða tækis er aldrei skrifuð;
//   · tæki samnefnds félags fá ekki dagsetningu.
// Gögnin eru tilbúin (repóið er opið).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', 'patches', '00-legacy.js'), 'utf8');
const FALL = /async function merkjaSkodud\(sb, coId, nafn, dags, naest\)\{[\s\S]*?\n  \}\n/.exec(SRC);

// Gervitafla sem beitir síunum í alvöru, eins og þjónninn.
function hermdur(taeki) {
  const SB = { from() {
    const siur = []; let gogn = null;
    const k = {
      update(g) { gogn = g; return k; },
      eq(a, b) { siur.push((u) => u[a] === b); return k; },
      is(a, b) { siur.push((u) => (u[a] === undefined ? null : u[a]) === b); return k; },
      or(s) {
        const m = /^status\.is\.null,status\.not\.in\.\(([^)]*)\)$/.exec(s);
        assert.ok(m, 'óvænt or-sía: ' + s);
        const ut = m[1].split(',').map((x) => x.replace(/"/g, ''));
        siur.push((u) => u.status == null || !ut.includes(u.status));
        return k;
      },
      then(res, rej) { taeki.filter((u) => siur.every((f) => f(u))).forEach((u) => Object.assign(u, gogn)); return Promise.resolve({ error: null }).then(res, rej); },
    };
    return k;
  } };
  return SB;
}

test('aðeins dagsetningar, aðeins tæki staðarins í notkun', async () => {
  assert.ok(FALL, '00-legacy skilgreinir merkjaSkodud');
  const merkja = vm.runInNewContext('(' + FALL[0] + ')');
  const T = (id, status, fid, client) => ({ id, status, fyrirtaeki_id: fid, client, last_insp: null, next_insp: null });
  const taeki = [
    T(1, 'active', 7, 'Prófun'), T(2, 'loaned', 7, 'Prófun'), T(3, 'urelt', 7, 'Prófun'), T(4, 'onytt', 7, 'Prófun'),
    T(5, 'geymsla', 7, 'Prófun'), T(6, 'ok', null, 'Prófun'), T(7, 'active', 8, 'Prófun'), T(8, 'urelt', null, 'Prófun'),
  ];
  const adur = taeki.map((u) => u.status);
  const r = await merkja(hermdur(taeki), 7, 'Prófun', '2026-11-01', '2027-11-01');
  assert.strictEqual(r.error, null);
  assert.deepStrictEqual(taeki.filter((u) => u.last_insp === '2026-11-01').map((u) => u.id), [1, 2, 6]);
  assert.deepStrictEqual(taeki.map((u) => u.status), adur, 'staða tækis er aldrei skrifuð');
});

test('takkinn notar fallið og skrifar hvergi status á öll tæki félags', () => {
  assert.match(SRC, /await merkjaSkodud\(window\.DB\.sb, coId, co\.nafn, today, next\)/);
  assert.doesNotMatch(SRC, /update\(\{last_insp:[^}]*status:'active'\}\)\.eq\('client'/);
});
