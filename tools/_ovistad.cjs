'use strict';
/* Skrár sem verðir eiga EKKI að lesa af því þær eru ekki hluti af kóðanum (24.12.2026):
 *   · .claude/worktrees — gömul heil afrit af repóinu sem lotur skilja eftir í aðalmöppunni,
 *   · tmp_*             — einnota skriftur sem eru ekki í git (vistuð tmp_-skrá er lesin eins og hver önnur).
 * Hvort tveggja er aðeins til á einni vél, svo vörðurinn varð rauður þar en grænn í CI.
 * Svari git ekki er engu tmp_ sleppt: vörður má verða of strangur, ekki blindur. */
const path = require('path');
const { execFileSync } = require('child_process');

function ovistad(rot) {
  let vistud = null;
  try { vistud = new Set(execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '--', 'tmp_*', '*/tmp_*'], { cwd: rot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean)); } catch (_) {}
  return (rel) => {
    const r = String(rel).split(path.sep).join('/');
    if (/(^|\/)\.claude\/worktrees(\/|$)/.test(r)) return true;
    return !!vistud && /(^|\/)tmp_[^/]*$/.test(r) && !vistud.has(r);
  };
}
module.exports = { ovistad };
