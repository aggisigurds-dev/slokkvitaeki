/* Hvar er systur-repóið (brunaholf) á þessari vél? Ein leit fyrir alla verði (28.12.2026).
 * Röð: umhverfisbreyta (BRUNAHOLF_ROOT) → við hliðina (vélarnar og CI) → .sister → við hlið AÐALrepósins þegar keyrt er úr
 * git-hliðartré (.git er þá skrá sem vísar í <aðalrepó>/.git/worktrees/<nafn>). Finnist ekkert: ../<nafn>, sem er þá ekki til. */
const fs = require('fs');
const path = require('path');

function adalrepo(rot) {
  try {
    const m = /^gitdir:\s*(.+?)\s*$/m.exec(fs.readFileSync(path.join(rot, '.git'), 'utf8'));   // mappa í aðalrepói → EISDIR → null
    const i = m ? path.resolve(rot, m[1]) : '';
    return path.basename(path.dirname(i)) === 'worktrees' ? path.resolve(i, '..', '..', '..') : null;
  } catch (_) { return null; }
}

function finnaSystur(nafn, rot, env = process.env) {
  const adal = adalrepo(rot);
  const vid = path.join(rot, '..', nafn);
  return [env[nafn.toUpperCase() + '_ROOT'], vid, path.join(rot, '.sister', nafn), adal && path.join(adal, '..', nafn)]
    .filter(Boolean).find((p) => fs.existsSync(path.join(p, 'docs'))) || vid;
}
module.exports = { finnaSystur, adalrepo };
