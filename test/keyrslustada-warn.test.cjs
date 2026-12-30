// Staðan „warn" í keyrsluskránni = keyrslan gekk en eitthvað bíður (t.d. afritið með skrár eftir). Hún á að sjást gul:
// ekki græn, svo biðin gleymist ekki, og ekki rauð eins og bilun.
const test = require('node:test');
const assert = require('node:assert');
process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://supabase.test';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'prof';
const { keyrslulitur, KEYRSLUR } = require('../netlify/functions/kerfisyfirlit.cjs')._prof;

const fyrir = (klst) => new Date(Date.now() - klst * 3600e3).toISOString();
const afrit = KEYRSLUR.find((k) => k.job === 'storage-backup');

test('warn og warning eru gul, success og ok græn, villa rauð', () => {
  assert.strictEqual(keyrslulitur(afrit, { stada: 'warn', sidast: fyrir(2) }), 'or');
  assert.strictEqual(keyrslulitur(afrit, { stada: 'warning', sidast: fyrir(2) }), 'or');
  assert.strictEqual(keyrslulitur(afrit, { stada: 'success', sidast: fyrir(2) }), 'gr');
  assert.strictEqual(keyrslulitur(afrit, { stada: 'ok', sidast: fyrir(2) }), 'gr');
  assert.strictEqual(keyrslulitur(afrit, { stada: 'error', sidast: fyrir(2) }), 'rd');
});

test('aldurinn ræður áfram: gömul keyrsla verður gul og svo rauð, líka þótt hún segi warn', () => {
  assert.strictEqual(keyrslulitur(afrit, { stada: 'success', sidast: fyrir(afrit.max + 5) }), 'or');
  assert.strictEqual(keyrslulitur(afrit, { stada: 'warn', sidast: fyrir(afrit.max * 3 + 5) }), 'rd');
  assert.strictEqual(keyrslulitur(afrit, null), 'gy');
});
