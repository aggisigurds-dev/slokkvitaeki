// Published service books are scoped to both the account and its visible sites.
// No internal system notes, payment fields, editing controls or attachment URLs.
async function books(P, {session, acct, sites, syn, leigutaki, showDetails}) {
  const ids = acct?.stillingar?.brunabok_eignir;
  if (!session || !showDetails || !syn.skjol || !syn.kerfi || leigutaki || !Array.isArray(ids)) return {};
  let allowed = sites.filter(s => ids.includes(Number(s.id)) && Number(s.customer_base_id) === Number(session.base_id));
  if (!allowed.length) return {};
  try {
    // A user's assignment or role may have changed since login.
    if (session.uid) {
      const access = await P.sbGet('portal_notendur?active=eq.true&base_id=eq.' + Number(session.base_id) +
        '&id=eq.' + encodeURIComponent(session.uid) + '&select=hlutverk,eignir&limit=1');
      const user = access.ok && (await access.json())[0];
      if (!user || !['stjornandi','eldvarnarfulltrui','skodandi'].includes(user.hlutverk)) return {};
      if (user.eignir?.length) allowed = allowed.filter(s=>user.eignir.map(Number).includes(Number(s.id)));
      if (!allowed.length) return {};
    }
    const r = await P.sbGet('thjonustubok?kerfi=eq.brunavidvorunarkerfi&fyrirtaeki_id=in.(' +
      allowed.map(s=>s.id).join(',') + ')&select=fyrirtaeki_id,thjonustubok_faerslur(dags,lysing,kvittun,eytt)&thjonustubok_faerslur.eytt=eq.false&thjonustubok_faerslur.order=dags.desc');
    if (!r.ok) throw Error('book');
    const out = {};
    for (const row of await r.json()) {
      if (!allowed.some(s=>s.id === row.fyrirtaeki_id)) continue;
      out[row.fyrirtaeki_id] = (row.thjonustubok_faerslur || [])
        .filter(f => f.eytt === false && f.dags && f.lysing?.trim())
        .map(f => ({dags:f.dags, lysing:f.lysing.trim(), kvittun:f.kvittun || ''}));
    }
    return out;
  } catch (_) { return Object.fromEntries(allowed.map(s=>[s.id,'villa'])); }
}
function guard(event, session, acct) {
  const q = event.queryStringParameters || {};
  if (session && (!acct || (q.c && q.c !== acct.slug))) return false;
  if (q.felag && (!session || String(session.base_id) !== q.felag)) return false;
  return true;
}
module.exports = {books, guard};
