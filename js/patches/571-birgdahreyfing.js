/* === BIRGÐAHREYFING (571, 16.12.2026, verk ed8d1469) — allar birgðabreytingar úr appinu skráðar ======================
 *
 * Birgdahreyfing.magn({ vara_id, nytt, fyrir })     innslegin eða talin tala (þjónninn hafnar ef staðan breyttist)
 * Birgdahreyfing.magn({ vara_id, breyting, stada })  ± Nota (lagt ofan á stöðuna á þjóninum)
 *   + tegund: 'leidretting' | 'talning', skyring
 *
 * Skrifin fara um POST /api/birgdir (netlify/functions/birgdir.cjs) sem skráir hreyfinguna í vorur_hreyfingar —
 * hún sést í „Saga" á vörunni. Náist ekki í fallið er skrifað beint í vorur eins og áður (birgðaskráning má aldrei
 * stöðvast út af sögunni) og saga:false sagt frá því. Árekstur (409) og höfnun (400) skrifa EKKERT.
 * ================================================================================================================== */
(() => {
  if (window.Birgdahreyfing) return;
  const API = '/api/birgdir';

  // Sama regla og í birgdir.cjs: frádráttur stöðvast við 0 nema staðan sé þegar neikvæð; viðbót vinnur upp halla.
  function beita(nu, d) {
    const b = nu == null ? 0 : Number(nu);
    let n = b + d;
    if (d < 0 && b >= 0) n = Math.max(0, n);
    return Math.round(n);
  }

  async function beint(o) {
    const sb = window.DB && window.DB.sb;
    if (!sb) return { ok: false, villa: 'Ekki tengt gagnagrunni' };
    const nytt = o.breyting != null ? beita(o.stada, o.breyting) : o.nytt;
    const r = await sb.from('vorur').update({ birgdir: nytt }).eq('id', o.vara_id).select('id,birgdir').maybeSingle();
    if (r.error || !r.data) return { ok: false, villa: (r.error && r.error.message) || 'engin röð uppfærð' };
    return { ok: true, birgdir: r.data.birgdir == null ? null : Number(r.data.birgdir), saga: false };
  }

  async function magn(o) {
    const gogn = { action: 'magn', vara_id: o.vara_id, tegund: o.tegund || 'leidretting', skyring: o.skyring || null };
    if (o.breyting != null) gogn.breyting = o.breyting;
    else { gogn.nytt = o.nytt; if (o.fyrir !== undefined) gogn.fyrir = o.fyrir; }
    let res = null, d = null;
    try {
      res = await fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(gogn) });
      d = await res.json().catch(() => null);
    } catch (_) { res = null; }
    if (res && res.ok && d && d.ok) return { ok: true, birgdir: d.birgdir == null ? null : Number(d.birgdir), saga: !d.hreyfing_villa, hreyfing: d.hreyfing || null };
    if (res && (res.status === 409 || res.status === 400)) {
      return { ok: false, arekstur: res.status === 409, birgdir: d ? d.birgdir : undefined, villa: (d && d.error) || 'Hafnað' };
    }
    return beint(o);
  }

  window.Birgdahreyfing = { magn, beita };
})();
