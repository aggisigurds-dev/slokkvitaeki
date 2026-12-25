// Playwright úr luna-bridge, hvar sem möppan er á vélinni (LUNA_BRIDGE ræður). 24.12.2026: ellefu skriftur bentu á C:/projects sem er
// aðeins til á heimatölvunni og féllu á skrifstofunni.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const rot = [process.env.LUNA_BRIDGE, path.join(os.homedir(), 'luna-bridge'), 'C:/projects/luna-bridge'].filter(Boolean)
  .find((p) => fs.existsSync(path.join(p, 'node_modules', 'playwright')));
if (!rot) throw new Error('Playwright fannst ekki: settu LUNA_BRIDGE á möppuna luna-bridge (npm install þar).');
module.exports = require(path.join(rot, 'node_modules', 'playwright'));
